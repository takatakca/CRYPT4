"""Provision two disposable lab users and verify the Matrix client exchange."""
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

HERE = Path(__file__).resolve().parent


def main():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    with TemporaryDirectory(prefix="crypt4-e2ee-") as temporary:
        directory = Path(temporary)
        lab = [sys.executable, str(HERE / "lab.py")]
        subprocess.run([*lab, "init", str(directory), str(port)], check=True)
        with (directory / "server.log").open("w+", encoding="utf-8") as log:
            server = subprocess.Popen([*lab, "serve", str(directory), str(port)], stdout=log, stderr=log)
            try:
                opener = build_opener(ProxyHandler({}))
                for _ in range(50):
                    if server.poll() is not None:
                        log.seek(0)
                        raise RuntimeError("\n".join(log.read().splitlines()[-25:]))
                    try:
                        with opener.open(origin + "/_matrix/client/versions", timeout=1):
                            break
                    except URLError:
                        time.sleep(0.2)
                else:
                    raise RuntimeError("Matrix lab did not start")

                accounts = []
                for name in ("alice", "bob", "charlie"):
                    password = secrets.token_urlsafe(32)
                    password_file = directory / f"{name}.password"
                    password_file.write_text(password, encoding="utf-8")
                    register = Path(sys.executable).with_name("register_new_matrix_user")
                    subprocess.run([
                        str(register), "-c", str(directory / "homeserver.yaml"),
                        "-u", name, "--password-file", str(password_file), "--no-admin", origin,
                    ], check=True, timeout=10)
                    password_file.unlink()
                    accounts.append({"name": name, "password": password})
                subprocess.run(
                    ["node", str(HERE / "smoke.mjs")],
                    input=json.dumps(accounts), text=True, check=True, timeout=65,
                    env={**os.environ, "CRYPT4_MATRIX_LAB_URL": origin},
                )
            finally:
                server.terminate()
                try:
                    server.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait(timeout=5)


if __name__ == "__main__":
    main()
