"""Ephemeral loopback API for the frontend's live integration test."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from werkzeug.serving import make_server
from backend.app import create_app

server = make_server("127.0.0.1", 0, create_app(), threaded=True)
print(f"http://127.0.0.1:{server.server_port}", flush=True)
server.serve_forever()
