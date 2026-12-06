from db import get_db


def obtener_todas():
    return get_db().transaccion.find_many(order={"id": "desc"})


def obtener_por_id(id):
    return get_db().transaccion.find_unique(where={"id": id})


def crear(datos):
    return get_db().transaccion.create(data=datos)


def actualizar(id, datos):
    return get_db().transaccion.update(where={"id": id}, data=datos)


def eliminar(id):
    return get_db().transaccion.delete(where={"id": id})
