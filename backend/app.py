"""JSON API only; the Search Tree Visualizer is hosted separately."""

import json
import os
from pathlib import Path
import subprocess
from threading import BoundedSemaphore

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException


def validate_input(data):
    """Validate independently of browser checks and the shared C++ adapter."""
    if not isinstance(data, dict):
        raise ValueError("Expected a JSON object with n, adjacency, and colors.")
    n = data.get("n")
    if type(n) is not int or not 1 <= n <= 32:
        raise ValueError("Vertex count must be an integer from 1 to 32.")
    adjacency = data.get("adjacency")
    if not isinstance(adjacency, list) or len(adjacency) != n:
        raise ValueError("Adjacency must be an n by n array.")
    for row in adjacency:
        if not isinstance(row, list) or len(row) != n:
            raise ValueError("Adjacency must be an n by n array.")
        if any(type(edge) is not int or edge not in (0, 1) for edge in row):
            raise ValueError("Adjacency entries must be integers 0 or 1.")
    colors = data.get("colors")
    if not isinstance(colors, list) or len(colors) != n:
        raise ValueError("Colors must contain exactly n entries.")
    if any(type(color) is not int or not 0 <= color <= 3 for color in colors):
        raise ValueError("Colors must be integers from 0 to 3.")
    for i in range(n):
        if adjacency[i][i] != 0:
            raise ValueError("Self-loops are not allowed.")
        for j in range(i + 1, n):
            if adjacency[i][j] != adjacency[j][i]:
                raise ValueError("Expected a simple undirected graph.")
            if adjacency[i][j] and colors[i] != 0 and colors[i] == colors[j]:
                raise ValueError("Initial coloring has a conflicting edge.")
    values = [n] + [edge for row in adjacency for edge in row] + colors
    return " ".join(str(value) for value in values) + "\n"


def create_app(config=None):
    app = Flask(__name__, static_folder=None)
    executable = "solver.exe" if os.name == "nt" else "solver"
    app.config.update(
        MAX_CONTENT_LENGTH=32 * 1024,
        SOLVER_EXECUTABLE=os.environ.get(
            "SOLVER_EXECUTABLE", str(Path(__file__).parent / "build" / executable)
        ),
        SOLVER_TIMEOUT_SECONDS=10,
        MAX_RESULT_BYTES=8 * 1024 * 1024,
        MAX_CONCURRENT_SOLVES=2,
        ALLOWED_ORIGINS=[origin.strip() for origin in os.environ.get(
            "ALLOWED_ORIGINS", "http://127.0.0.1:5174,http://localhost:5174,null"
        ).split(",")],
    )
    if config:
        app.config.update(config)
    slots = BoundedSemaphore(app.config["MAX_CONCURRENT_SOLVES"])

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    @app.before_request
    def check_origin():
        origin = request.headers.get("Origin")
        if origin and origin not in app.config["ALLOWED_ORIGINS"]:
            return jsonify(error="This frontend origin is not allowed by the backend."), 403

    @app.after_request
    def allow_frontend(response):
        origin = request.headers.get("Origin")
        if origin in app.config["ALLOWED_ORIGINS"]:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.vary.add("Origin")
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.route("/api/solve", methods=["POST", "OPTIONS"])
    def solve():
        if request.method == "OPTIONS":
            return "", 204
        if not request.is_json:
            return jsonify(error="Send application/json."), 415
        try:
            wire_input = validate_input(request.get_json())
        except ValueError as error:
            return jsonify(error=str(error)), 400
        if not slots.acquire(blocking=False):
            return jsonify(error="Backend is busy. Try again after a running solve finishes."), 503
        try:
            # No shell, command interpolation, or user-selected executable.
            # run() kills and reaps the process when the timeout expires.
            completed = subprocess.run(
                [str(Path(app.config["SOLVER_EXECUTABLE"]).resolve())],
                input=wire_input.encode("ascii"), capture_output=True,
                timeout=app.config["SOLVER_TIMEOUT_SECONDS"], check=False,
            )
            if completed.returncode == 3:
                return jsonify(error="Native memory or result limit exceeded. Try a smaller search."), 422
            if completed.returncode != 0:
                return jsonify(error="Native computation failed. Check the executable and try a smaller search."), 502
            if len(completed.stdout) > app.config["MAX_RESULT_BYTES"]:
                return jsonify(error="Native result exceeds the response limit."), 502
            try:
                result = json.loads(completed.stdout)
            except (ValueError, UnicodeError):
                return jsonify(error="Native executable returned invalid JSON."), 502
            if (not isinstance(result, dict) or result.get("version") != 1
                    or type(result.get("colorable")) is not bool
                    or result.get("n") != request.json["n"]
                    or not isinstance(result.get("nodes"), list) or not result["nodes"]
                    or not isinstance(result.get("solutionPath"), list)
                    or type(result.get("traceCount")) is not int
                    or "solution" not in result):
                return jsonify(error="Native executable returned an incompatible result."), 502
            return jsonify(result)
        except subprocess.TimeoutExpired:
            return jsonify(error="Computation timed out after the backend time limit. Try a smaller search."), 504
        except OSError:
            return jsonify(error="Could not start the native executable. Compile backend/build/solver first."), 503
        finally:
            slots.release()

    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=5000)
