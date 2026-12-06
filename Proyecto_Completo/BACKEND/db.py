"""A synchronous Prisma client per request; never connect during import."""

from datetime import timedelta

from flask import g
from prisma import Prisma


def get_db():
    if "db" not in g:
        client = Prisma(
            connect_timeout=timedelta(seconds=2),
            http={"timeout": 1.0, "trust_env": False},
        )
        g.db = client
        client.connect()
    return g.db


def close_db(_error=None):
    client = g.pop("db", None)
    if client is not None and client.is_connected():
        client.disconnect(timeout=timedelta(seconds=2))
