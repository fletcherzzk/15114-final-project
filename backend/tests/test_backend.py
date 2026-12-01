"""Run from the repository root: python -m unittest discover -s backend/tests -v."""

import copy
import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

from backend.app import create_app, validate_input


BACKTRACKING = {
    "n": 5,
    "adjacency": [[0, 0, 1, 0, 1], [0, 0, 0, 1, 0], [1, 0, 0, 1, 1],
                  [0, 1, 1, 0, 1], [1, 0, 1, 1, 0]],
    "colors": [0] * 5,
}
CLIQUE = {
    "n": 4,
    "adjacency": [[int(i != j) for j in range(4)] for i in range(4)],
    "colors": [0] * 4,
}


def large_search():
    # Isolated vertices followed by K4: many accepted assignments, no solution.
    n = 32
    return {"n": n, "adjacency": [
        [int(i >= 28 and j >= 28 and i != j) for j in range(n)] for i in range(n)
    ], "colors": [0] * n}


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True})
        self.client = self.app.test_client()
        self.executable = self.app.config["SOLVER_EXECUTABLE"]
        self.assertTrue(Path(self.executable).is_file(), "Compile the native executable first.")

    def native(self, data):
        return subprocess.run([self.executable], input=validate_input(data),
                              text=True, capture_output=True, timeout=15)

    def test_native_and_api_examples_have_exact_history(self):
        for data, count, colorable in [(BACKTRACKING, 9, True), (CLIQUE, 4, False)]:
            with self.subTest(n=data["n"]):
                before = copy.deepcopy(data)
                native = self.native(data)
                self.assertEqual(native.returncode, 0, native.stderr)
                result = json.loads(native.stdout)
                response = self.client.post("/api/solve", json=data)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json, result)
                self.assertEqual(result["traceCount"], count)
                self.assertEqual(len(result["nodes"]), count + 1)
                self.assertEqual(result["colorable"], colorable)
                self.assertEqual(result["solutionPath"], [0, 6, 7, 8, 9] if colorable else [])
                self.assertEqual(result["solution"], [1, 2, 2, 1, 3] if colorable else None)
                self.assertEqual(data, before)

    def test_custom_inputs_and_immediate_outcomes(self):
        inputs = [
            {"n": 1, "adjacency": [[0]], "colors": [0]},
            {"n": 2, "adjacency": [[0, 1], [1, 0]], "colors": [3, 2]},
            {"n": 4, "adjacency": [[0, 1, 1, 1], [1, 0, 0, 0],
                                     [1, 0, 0, 0], [1, 0, 0, 0]], "colors": [0, 1, 2, 3]},
            {"n": 32, "adjacency": [[int(abs(i - j) == 1) for j in range(32)]
                                     for i in range(32)], "colors": [0] * 31 + [2]},
        ]
        for data in inputs:
            with self.subTest(n=data["n"]):
                response = self.client.post("/api/solve", json=data)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json, json.loads(self.native(data).stdout))
                if data["n"] != 32:
                    self.assertEqual(response.json["traceCount"], 0)
                    self.assertEqual(response.json["colorable"], data["n"] != 4)

    def test_invalid_inputs_are_rejected_before_subprocess(self):
        invalid = [None, [], {}, {**CLIQUE, "n": True}, {**CLIQUE, "n": 33},
                   {**CLIQUE, "n": 4.0}, {**CLIQUE, "adjacency": []},
                   {**CLIQUE, "colors": [0]}, {**CLIQUE, "colors": [True, 0, 0, 0]},
                   {**CLIQUE, "colors": [4, 0, 0, 0]}, {**CLIQUE, "colors": [1, 1, 0, 0]}]
        for value in (True, 2, 0.5, "1"):
            data = copy.deepcopy(CLIQUE)
            data["adjacency"][0][1] = value
            invalid.append(data)
        for i, j in ((0, 0), (0, 1)):
            data = copy.deepcopy(CLIQUE)
            data["adjacency"][i][j] = 1 if i == j else 0
            invalid.append(data)
        with patch("backend.app.subprocess.run") as run:
            for data in invalid:
                response = self.client.post("/api/solve", data=json.dumps(data), content_type="application/json")
                self.assertEqual(response.status_code, 400, data)
                self.assertIn("error", response.json)
            run.assert_not_called()

    def test_http_errors_cors_and_no_frontend_serving(self):
        for path in ("/", "/index.html", "/static/tree-view.js"):
            self.assertEqual(self.client.get(path).status_code, 404)
        for kwargs, status in [({"data": "broken", "content_type": "application/json"}, 400),
                               ({"data": "{}"}, 415),
                               ({"data": " " * 32769, "content_type": "application/json"}, 413)]:
            response = self.client.post("/api/solve", **kwargs)
            self.assertEqual(response.status_code, status)
            self.assertIn("error", response.json)
        origin = "http://127.0.0.1:5174"
        response = self.client.options("/api/solve", headers={
            "Origin": origin, "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type"})
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], origin)
        self.assertEqual(response.headers["Access-Control-Allow-Headers"], "Content-Type")
        response = self.client.post("/api/solve", json={}, headers={"Origin": origin})
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], origin)
        response = self.client.post("/api/solve", json=BACKTRACKING, headers={"Origin": "https://unknown.example"})
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("Access-Control-Allow-Origin", response.headers)

    def test_execution_failures_and_slot_release(self):
        cases = [
            (FileNotFoundError(), 503), (subprocess.TimeoutExpired("solver", 10), 504),
            (subprocess.CompletedProcess([], 1, b"", b"crash"), 502),
            (subprocess.CompletedProcess([], 3, b"", b"memory limit"), 422),
            (subprocess.CompletedProcess([], 0, b"broken", b""), 502),
            (subprocess.CompletedProcess([], 0, b"{}", b""), 502),
            (subprocess.CompletedProcess([], 0, b"x" * (8 * 1024 * 1024 + 1), b""), 502),
        ]
        for outcome, status in cases:
            with self.subTest(status=status):
                options = {"side_effect": outcome} if isinstance(outcome, Exception) else {"return_value": outcome}
                with patch("backend.app.subprocess.run", **options):
                    response = self.client.post("/api/solve", json=BACKTRACKING)
                self.assertEqual(response.status_code, status)
                self.assertIn("error", response.json)
        self.assertEqual(self.client.post("/api/solve", json=BACKTRACKING).status_code, 200)

    def test_busy_backend_rejects_extra_work(self):
        app = create_app({"TESTING": True, "MAX_CONCURRENT_SOLVES": 1})
        def while_busy(*args, **kwargs):
            response = app.test_client().post("/api/solve", json=BACKTRACKING)
            self.assertEqual(response.status_code, 503)
            self.assertIn("busy", response.json["error"])
            return subprocess.CompletedProcess([], 1, b"", b"")
        with patch("backend.app.subprocess.run", side_effect=while_busy) as run:
            app.test_client().post("/api/solve", json=BACKTRACKING)
            self.assertEqual(run.call_count, 1)

    def test_real_timeout_kills_child_and_next_run_succeeds(self):
        self.app.config["SOLVER_TIMEOUT_SECONDS"] = 0.001
        response = self.client.post("/api/solve", json=large_search())
        self.assertEqual(response.status_code, 504)
        self.app.config["SOLVER_TIMEOUT_SECONDS"] = 10
        self.assertEqual(self.client.post("/api/solve", json=BACKTRACKING).status_code, 200)

    def test_real_native_memory_limit_is_graceful(self):
        native = self.native(large_search())
        self.assertEqual(native.returncode, 3, native.stderr)
        self.assertIn("memory limit", native.stderr)
        response = self.client.post("/api/solve", json=large_search())
        self.assertEqual(response.status_code, 422)
        self.assertIn("limit exceeded", response.json["error"])

    def test_native_rejects_malformed_wire_and_conflicting_colors(self):
        for wire in ("33\n", "2 0\n", "1 0 0 trailing\n", "2 0 1 1 0 1 1\n"):
            native = subprocess.run([self.executable], input=wire, text=True, capture_output=True, timeout=5)
            self.assertEqual(native.returncode, 2, wire)

    def test_real_native_response_limit(self):
        n = 13
        data = {"n": n, "adjacency": [
            [int(i >= 9 and j >= 9 and i != j) for j in range(n)] for i in range(n)
        ], "colors": [0] * n}
        native = self.native(data)
        self.assertEqual(native.returncode, 3, native.stderr)
        self.assertIn("response limit", native.stderr)
        response = self.client.post("/api/solve", json=data)
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
