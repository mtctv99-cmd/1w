"""Real isolated Axum HTTP smoke: fetch manifest and one authoritative chunk.
Run cargo build && python3 tests/chunk_http_smoke.py (never uses player saves).
"""
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.request

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen(
        [str(root / "target/debug/tu-tien-sandbox"), "--port", str(port)],
        cwd=root,
        env={**os.environ, "GAME_SAVE_PATH": str(Path(temp) / "test.json")},
    )
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        base = f"http://127.0.0.1:{port}"

        def get(path):
            with opener.open(base + path, timeout=2) as response:
                return response.read()

        for _ in range(30):
            try:
                state = json.loads(get("/api/state"))
                break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError("Axum failed to start")
        index = json.loads(get("/chunks/index.json"))
        interest = state["chunk_interest"]
        zone = next(z for z in index["zones"] if z["zone_id"] == interest["zone_id"])
        current = interest["current"]
        entry = next(
            c for c in zone["chunks"]
            if (c["cx"], c["cy"]) == (current["cx"], current["cy"])
        )
        data = get("/chunks/" + entry["path"])
        assert len(data) == entry["bytes"]
        assert hashlib.sha256(data).hexdigest() == entry["sha256"]
        assert json.loads(data)["zone_id"] == state["world_id"]
        print("PASS native real HTTP: requested manifest and only authoritative current chunk", entry["path"], len(data), "bytes")
    finally:
        process.terminate()
        process.wait(timeout=5)
