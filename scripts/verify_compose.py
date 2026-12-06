"""Verify an isolated Compose stack. Never starts Docker Desktop or uses an existing database.

Creates a fresh random Compose project with loopback ports and a private config.
Exit 2 means Docker is unavailable; exit 1 means an executed check failed.
"""

import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]


def verify():
    project = "quantum-core-check-" + secrets.token_hex(6)
    passwords = [secrets.token_hex(32), secrets.token_hex(32)]
    env = dict(
        os.environ, QUANTUM_DB_PASSWORD=passwords[0], QUANTUM_ROOT_PASSWORD=passwords[1]
    )
    checks = []
    created = False
    compose = None

    def run(args, timeout=60):
        result = subprocess.run(
            args,
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
        if result.returncode:
            # Never echo full config/env, even on an unexpected CLI error.
            error = result.stderr or result.stdout
            for password in passwords:
                error = error.replace(password, "[REDACTED]")
            raise RuntimeError(error[-3000:].strip() or "Command failed")
        return result.stdout

    def http(path="", method="GET", data=None, expected=200):
        req = Request(
            f"http://127.0.0.1:{ports['frontend']}/api/transacciones/{path}",
            method=method,
            data=json.dumps(data).encode() if data is not None else None,
            headers={"Content-Type": "application/json"},
        )
        try:
            response = urlopen(req, timeout=15)
        except HTTPError as error:
            response = error
        with response:
            status = response.code
            value = json.load(response)
        if status != expected:
            raise RuntimeError(
                f"HTTP check failed: expected {expected}, received {status}"
            )
        return value

    def wait_for_data():
        for _ in range(60):
            try:
                return http()
            except (OSError, URLError, RuntimeError, ValueError):
                time.sleep(1)
        raise RuntimeError("Stack did not become ready")

    try:
        try:
            run(["docker", "info", "--format", "{{.ServerVersion}}"], timeout=15)
        except (RuntimeError, subprocess.TimeoutExpired):
            print(
                json.dumps(
                    {"status": "blocked_engine_unavailable", "tests_executed": 0}
                )
            )
            return 2

        # Refuse any pre-existing resource bearing this random project label.
        for resource in ("container", "volume", "network"):
            found = run(
                [
                    "docker",
                    resource,
                    "ls",
                    "-q",
                    "--filter",
                    f"label=com.docker.compose.project={project}",
                ]
            )
            if found.strip():
                raise RuntimeError("Project label already exists; refusing to proceed")

        config = json.loads(
            run(
                [
                    "docker",
                    "compose",
                    "-f",
                    str(ROOT / "compose.yaml"),
                    "config",
                    "--format",
                    "json",
                ]
            )
        )
        if set(config["services"]) != {"mysql", "migrate", "api", "frontend"}:
            raise RuntimeError("Unexpected Compose services")
        config["name"] = project
        ports = {}
        for name in ("mysql", "api", "frontend"):
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                ports[name] = sock.getsockname()[1]
            target = {"mysql": 3306, "api": 5000, "frontend": 8080}[name]
            config["services"][name]["ports"] = [
                {
                    "target": target,
                    "published": str(ports[name]),
                    "host_ip": "127.0.0.1",
                    "protocol": "tcp",
                }
            ]
        config["services"]["api"]["environment"]["CORS_ORIGINS"] = (
            f"http://127.0.0.1:{ports['frontend']}"
        )
        # Preserve container-side variable expansion when parsing the config again.
        config["services"]["mysql"]["healthcheck"]["test"] = [
            "CMD-SHELL",
            'MYSQL_PWD="$$MYSQL_PASSWORD" mysql -h 127.0.0.1 -u quantum -D quantum_core_test -e "SELECT 1"',
        ]
        for kind in ("volumes", "networks"):
            for name, resource in config.get(kind, {}).items():
                if resource.get("external"):
                    raise RuntimeError("External resource refused")
                resource["name"] = f"{project}_{name}"
        for service in config["services"].values():
            if service.get("privileged") or service.get("network_mode"):
                raise RuntimeError("Host/privileged configuration refused")
            for mount in service.get("volumes", []):
                if mount.get("type") != "volume" or mount.get(
                    "source"
                ) not in config.get("volumes", {}):
                    raise RuntimeError("Shared/bind mount refused")
            if "container_name" in service:
                raise RuntimeError("Explicit container names refused")

        with tempfile.TemporaryDirectory(
            prefix=".audit-compose-", dir=ROOT
        ) as temporary:
            private_config = Path(temporary) / "compose.private.json"
            private_config.write_text(json.dumps(config), encoding="utf-8")
            private_config.chmod(0o600)
            compose = ["docker", "compose", "-p", project, "-f", str(private_config)]
            try:
                run(compose + ["config", "--quiet"])
                created = True  # Partial up also needs cleanup.
                run(compose + ["up", "--build", "-d"], timeout=1200)
                if wait_for_data() != []:
                    raise RuntimeError("Fresh isolated database is not empty")
                checks.append("fresh_stack_and_schema")

                rows = []
                for i, (kind, amount) in enumerate(
                    [("CREDITO", 12345), ("DEBITO", 345), ("TRANSFERENCIA", 999)]
                ):
                    body = {
                        "codigo": f"{project}-{i}",
                        "tipo": kind,
                        "monto": amount,
                        "impacto": -0.25,
                    }
                    row = http(method="POST", data=body, expected=201)
                    rows.append(row)
                    if http(str(row["id"])) != row:
                        raise RuntimeError("Created record differs on read")
                    http(method="POST", data=body, expected=409)
                http(method="POST", data={**body, "monto": -1}, expected=400)
                body = {key: value for key, value in rows[0].items() if key != "id"}
                body["monto"] = 13000
                rows[0] = http(str(rows[0]["id"]), method="PUT", data=body)
                actual = http()
                balance = sum(r["monto"] for r in actual if r["tipo"] == "CREDITO")
                balance -= sum(r["monto"] for r in actual if r["tipo"] == "DEBITO")
                if balance != 12655:
                    raise RuntimeError("Unexpected financial balance")
                checks.append("http_crud_validation_and_balances")

                run(compose + ["restart", "mysql", "api", "frontend"], timeout=180)
                actual = wait_for_data()
                if sorted(actual, key=lambda r: r["id"]) != sorted(
                    rows, key=lambda r: r["id"]
                ):
                    raise RuntimeError("Data changed after service restart")
                checks.append("mysql_api_frontend_restart_persistence")
                for row in rows:
                    http(str(row["id"]), method="DELETE")
                    http(str(row["id"]), expected=404)
                if http() != []:
                    raise RuntimeError("Test records remain")
                checks.append("http_delete_and_empty_state")
            finally:
                if created:
                    # Unique project was verified absent before creation. No prune,
                    # no external database access, and no shared/external volumes.
                    run(compose + ["down", "--volumes"], timeout=180)
                    created = False
                    checks.append("isolated_resource_cleanup")
        print(json.dumps({"status": "passed", "checks": checks}))
        return 0
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as error:
        # Diagnostics deliberately omit raw subprocess arguments/configuration.
        print(
            json.dumps(
                {
                    "status": "failed",
                    "project": project,
                    "checks": checks,
                    "error_type": type(error).__name__,
                    "cleanup_pending": created,
                }
            )
        )
        return 1


if __name__ == "__main__":
    raise SystemExit(verify())
