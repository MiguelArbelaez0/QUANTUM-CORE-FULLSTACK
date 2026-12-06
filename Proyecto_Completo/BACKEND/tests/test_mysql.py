"""Opt-in real Prisma/MySQL test. Uses only records created by this test."""

import os
import uuid
from urllib.parse import urlparse

import pytest

from app import create_app

pytestmark = pytest.mark.integration


def test_real_mysql_crud():
    if os.getenv("QUANTUM_INTEGRATION") != "1":
        pytest.skip("Set QUANTUM_INTEGRATION=1 with an isolated MySQL")
    url = urlparse(os.environ["DATABASE_URL"])
    assert url.hostname in ("127.0.0.1", "localhost")
    assert url.port == 3318 and url.path == "/quantum_core_test"
    client = create_app({"TESTING": True}).test_client()
    base = "/api/transacciones/"
    prefix = "qa-" + uuid.uuid4().hex
    ids = []
    try:
        for i, (tipo, monto) in enumerate(
            [("CREDITO", 2147483647), ("DEBITO", 17), ("TRANSFERENCIA", 500)]
        ):
            payload = {
                "codigo": f"{prefix}-{i}",
                "tipo": tipo,
                "monto": monto,
                "impacto": -1.25,
            }
            response = client.post(base, json=payload)
            assert response.status_code == 201, response.json
            ids.append(response.json["id"])
            assert client.get(base + str(ids[-1])).json == dict(payload, id=ids[-1])
            assert client.post(base, json=payload).status_code == 409
        # New app / new client connections read persisted data.
        another = create_app({"TESTING": True}).test_client()
        own = [r for r in another.get(base).json if r["id"] in ids]
        credit = sum(r["monto"] for r in own if r["tipo"] == "CREDITO")
        debit = sum(r["monto"] for r in own if r["tipo"] == "DEBITO")
        assert credit - debit == 2147483630
        changed = {
            "codigo": f"{prefix}-0",
            "tipo": "CREDITO",
            "monto": 100,
            "impacto": 0.1,
        }
        assert client.put(base + str(ids[0]), json=changed).status_code == 200
        assert another.get(base + str(ids[0])).json["monto"] == 100
        # Unique constraint on update, not only creation.
        assert (
            client.put(
                base + str(ids[0]), json=dict(changed, codigo=f"{prefix}-1")
            ).status_code
            == 409
        )
        for id in ids:
            path = base + str(id)
            assert client.delete(path).status_code == 200
            assert client.get(path).status_code == 404
            assert client.delete(path).status_code == 404
            assert client.put(path, json=changed).status_code == 404
        ids.clear()
    finally:
        for id in ids:
            client.delete(base + str(id))


def test_disconnected_database_returns_json_503(monkeypatch):
    if os.getenv("QUANTUM_INTEGRATION") != "1":
        pytest.skip("Opt-in real engine test")
    monkeypatch.setenv(
        "DATABASE_URL",
        "mysql://invalid:invalid@127.0.0.1:1/quantum_core_test?connect_timeout=1",
    )
    client = create_app({"TESTING": True}).test_client()
    response = client.get("/api/transacciones/")
    assert response.status_code == 503
    assert response.json == {"error": "Base de datos no disponible"}
