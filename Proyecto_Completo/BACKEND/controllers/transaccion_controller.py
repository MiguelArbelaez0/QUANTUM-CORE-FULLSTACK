import math

from models import transaccion_model


class InvalidTransaction(ValueError):
    pass


FIELDS = {"codigo", "tipo", "monto", "impacto"}


def validar(datos):
    if not isinstance(datos, dict) or set(datos) != FIELDS:
        raise InvalidTransaction("Envía exactamente código, tipo, monto e impacto")
    codigo = datos["codigo"]
    if not isinstance(codigo, str) or not 1 <= len(codigo.strip()) <= 191:
        raise InvalidTransaction("El código debe tener entre 1 y 191 caracteres")
    if datos["tipo"] not in ("CREDITO", "DEBITO", "TRANSFERENCIA"):
        raise InvalidTransaction("Tipo de transacción inválido")
    # Preserve the existing Prisma Int / whole COP contract. Never round money.
    monto = datos["monto"]
    if type(monto) is not int or not 0 <= monto <= 2147483647:
        raise InvalidTransaction("El monto debe ser un entero entre 0 y 2147483647 COP")
    impacto = datos["impacto"]
    if (
        type(impacto) not in (int, float)
        or not -1.7976931348623157e308 <= impacto <= 1.7976931348623157e308
        or not math.isfinite(impacto)
    ):
        raise InvalidTransaction("El impacto debe ser un número finito")
    return {**datos, "codigo": codigo.strip()}


def listar_transacciones():
    return [t.model_dump() for t in transaccion_model.obtener_todas()], 200


def obtener_transaccion(id):
    transaccion = transaccion_model.obtener_por_id(id)
    if transaccion is None:
        return {"error": "Transacción no encontrada"}, 404
    return transaccion.model_dump(), 200


def crear_transaccion(datos):
    return transaccion_model.crear(validar(datos)).model_dump(), 201


def actualizar_transaccion(id, datos):
    actualizada = transaccion_model.actualizar(id, validar(datos))
    if actualizada is None:
        return {"error": "Transacción no encontrada"}, 404
    return actualizada.model_dump(), 200


def eliminar_transaccion(id):
    eliminada = transaccion_model.eliminar(id)
    if eliminada is None:
        return {"error": "Transacción no encontrada"}, 404
    return {"mensaje": "Transacción eliminada"}, 200
