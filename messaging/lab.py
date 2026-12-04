"""Start an isolated, single-organization CRYPT4 Matrix lab on loopback."""
import os
from pathlib import Path
import secrets
import subprocess
import sys

import yaml


def initialize(directory, port):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    config_path = directory / "homeserver.yaml"
    if config_path.exists():
        raise SystemExit("Configuration exists. Use the same port with 'serve' to reopen the lab.")
    configuration = {
        "server_name": "crypt4.test",
        "public_baseurl": f"http://127.0.0.1:{port}/",
        "pid_file": str(directory / "synapse.pid"),
        "listeners": [{
            "port": port, "type": "http", "tls": False, "bind_addresses": ["127.0.0.1"],
            "resources": [{"names": ["client"]}],
        }],
        "database": {"name": "sqlite3", "args": {"database": str(directory / "homeserver.db")}},
        "media_store_path": str(directory / "media"),
        "signing_key_path": str(directory / "signing.key"),
        "report_stats": False,
        "enable_registration": False,
        "registration_shared_secret": secrets.token_urlsafe(48),
        "macaroon_secret_key": secrets.token_urlsafe(48),
        "federation_domain_whitelist": [],
        "trusted_key_servers": [],
        "suppress_key_server_warning": True,
        "enable_room_list_search": False,
        "encryption_enabled_by_default_for_room_type": "all",
        "url_preview_enabled": False,
        "modules": [{"module": "crypt4_policy.RestrictedRooms", "config": {}}],
    }
    with config_path.open("x", encoding="utf-8") as stream:
        yaml.safe_dump(configuration, stream)
    subprocess.run([sys.executable, "-m", "synapse.app.homeserver",
                    "-c", str(config_path), "--generate-keys"], check=True)


def main():
    if len(sys.argv) != 4 or sys.argv[1] not in {"init", "serve"}:
        raise SystemExit("Usage: python messaging/lab.py (init|serve) data-directory port")
    action, folder, port_text = sys.argv[1:]
    port = int(port_text)
    if not 1024 <= port <= 65535:
        raise SystemExit("Port must be between 1024 and 65535")
    os.umask(0o077)
    directory = Path(folder).resolve()
    os.environ["PYTHONPATH"] = str(Path(__file__).resolve().parent)
    if action == "init":
        initialize(directory, port)
        return
    config_path = directory / "homeserver.yaml"
    with config_path.open(encoding="utf-8") as stream:
        config = yaml.safe_load(stream)
    listeners = config.get("listeners", [])
    if len(listeners) != 1 or listeners[0].get("port") != port or listeners[0].get("bind_addresses") != ["127.0.0.1"]:
        raise SystemExit("The Matrix lab must listen on the configured loopback port")
    os.execv(sys.executable, [sys.executable, "-m", "synapse.app.homeserver", "-c", str(config_path)])


if __name__ == "__main__":
    main()
