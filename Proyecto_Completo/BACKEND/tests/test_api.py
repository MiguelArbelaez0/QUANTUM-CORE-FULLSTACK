from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from prisma.errors import PrismaError, RecordNotFoundError, UniqueViolationError

from app import create_app
from controllers.transaccion_controller import validar
from models import transaccion_model

VALID = {"codigo": "T001", "tipo": "CREDITO", "monto": 1200, "impacto": 1.25}
BASE = "/api/transacciones/"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173")
    return create_app({"TESTING": True}).test_client()


@pytest.fixture
def store(monkeypatch):
    rows = {}
    next_id = 0

    def record(data):
        return SimpleNamespace(model_dump=lambda: dict(data))

    def create(data):
        nonlocal next_id
        if any(r["codigo"] == data["codigo"] for r in rows.values()):
            raise UniqueViolationError({})
        next_id += 1
        rows[next_id] = dict(data, id=next_id)
        return record(rows[next_id])

    def update(where, data):
        if where["id"] not in rows:
            return None
        rows[where["id"]] = dict(data, id=where["id"])
        return record(rows[where["id"]])

    def delete(where):
        result = rows.pop(where["id"], None)
        return record(result) if result else None

    table = SimpleNamespace(
        find_many=lambda **_: [record(r) for r in reversed(list(rows.values()))],
        find_unique=lambda where: record(rows[where["id"]])
        if where["id"] in rows
        else None,
        create=create,
        update=update,
        delete=delete,
    )
    monkeypatch.setattr(
        transaccion_model, "get_db", lambda: SimpleNamespace(transaccion=table)
    )
    return rows


def test_crud_and_consecutive_balances(client, store):
    assert client.get(BASE).json == []
    created = client.post(BASE, json=VALID)
    assert created.status_code == 201
    path = BASE + str(created.json["id"])
    assert client.get(path).json == dict(VALID, id=1)
    assert client.post(BASE, json=VALID).status_code == 409
    assert (
        client.put(path, json=dict(VALID, tipo="DEBITO", monto=500)).status_code == 200
    )
    assert client.get(BASE).json[0]["monto"] == 500
    assert client.delete(path).status_code == 200
    assert client.get(BASE).json == []
    for method in ("get", "delete"):
        assert getattr(client, method)(path).status_code == 404
    assert client.put(path, json=VALID).status_code == 404


@pytest.mark.parametrize(
    "payload",
    [
        None,
        [],
        "invalid",
        {},
        {**VALID, "id": 1},
        {**VALID, "fecha": "bad-date"},
        {**VALID, "codigo": None},
        {**VALID, "codigo": " "},
        {**VALID, "codigo": "x" * 192},
        {**VALID, "tipo": None},
        {**VALID, "tipo": []},
        {**VALID, "tipo": "OTHER"},
        {**VALID, "monto": -1},
        {**VALID, "monto": 1.5},
        {**VALID, "monto": True},
        {**VALID, "monto": "10"},
        {**VALID, "monto": None},
        {**VALID, "monto": 2147483648},
        {**VALID, "impacto": "1"},
        {**VALID, "impacto": False},
        {**VALID, "impacto": None},
        {**VALID, "impacto": float("nan")},
        {**VALID, "impacto": float("inf")},
        {**VALID, "impacto": 10**400},
    ],
)
def test_invalid_payload_never_writes(client, store, payload):
    for method, path in (("post", BASE), ("put", BASE + "1")):
        response = getattr(client, method)(path, json=payload)
        assert response.status_code in (400, 415)
        assert "error" in response.json
    assert store == {}


@pytest.mark.parametrize("monto", [0, 2147483647])
def test_money_boundaries(client, store, monto):
    assert client.post(BASE, json=dict(VALID, monto=monto)).status_code == 201


def test_http_errors_and_headers(client, store):
    assert client.get("/health").json == {"status": "ok"}
    for path in ("/missing", BASE + "abc", BASE + "-1"):
        assert client.get(path).status_code == 404
        assert "error" in client.get(path).json
    assert client.patch(BASE).status_code == 405
    assert (
        client.post(BASE, data="{", content_type="application/json").status_code == 400
    )
    assert (
        client.post(BASE, data="x" * 17000, content_type="application/json").status_code
        == 413
    )
    assert client.get("/health").headers["X-Content-Type-Options"] == "nosniff"
    assert (
        "Access-Control-Allow-Origin"
        not in client.get(BASE, headers={"Origin": "https://untrusted.example"}).headers
    )


@pytest.mark.parametrize(
    "error,status",
    [
        (PrismaError("secret mysql url"), 503),
        (RuntimeError("secret password"), 500),
        (RecordNotFoundError({}), 404),
        (UniqueViolationError({}), 409),
    ],
)
def test_sanitized_database_errors(client, monkeypatch, error, status):
    monkeypatch.setattr(transaccion_model, "obtener_todas", Mock(side_effect=error))
    result = client.get(BASE)
    assert result.status_code == status
    assert "secret" not in result.get_data(as_text=True)


def test_cors(client, store):
    assert (
        client.get(BASE, headers={"Origin": "http://localhost:5173"}).headers[
            "Access-Control-Allow-Origin"
        ]
        == "http://localhost:5173"
    )


def test_validation_does_not_mutate_input():
    payload = dict(VALID, codigo=" T001 ")
    assert validar(payload)["codigo"] == "T001"
    assert payload["codigo"] == " T001 "
