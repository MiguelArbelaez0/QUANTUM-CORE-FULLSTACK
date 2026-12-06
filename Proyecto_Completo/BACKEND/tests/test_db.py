from unittest.mock import Mock

import pytest
from flask import g

import db
from app import create_app


def test_lazy_connection_reuse_and_cleanup(monkeypatch):
    client = Mock()
    client.is_connected.return_value = True
    factory = Mock(return_value=client)
    monkeypatch.setattr(db, "Prisma", factory)
    app = create_app({"TESTING": True})
    factory.assert_not_called()
    with app.app_context():
        assert db.get_db() is client
        assert db.get_db() is client
        client.connect.assert_called_once()
    client.disconnect.assert_called_once()


def test_failed_connection_is_not_reused(monkeypatch):
    client = Mock()
    client.connect.side_effect = RuntimeError("failed")
    client.is_connected.return_value = False
    monkeypatch.setattr(db, "Prisma", Mock(return_value=client))
    with create_app({"TESTING": True}).app_context():
        with pytest.raises(RuntimeError):
            db.get_db()
        db.close_db()
        assert "db" not in g
    client.disconnect.assert_not_called()
