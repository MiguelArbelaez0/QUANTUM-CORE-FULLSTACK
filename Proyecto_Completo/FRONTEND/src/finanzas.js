export function estadisticasDe(transacciones) {
  let creditos = 0n;
  let debitos = 0n;
  for (const { monto, tipo } of transacciones) {
    if (!Number.isInteger(monto) || monto < 0 || monto > 2147483647) {
      throw new Error("Monto inválido recibido del servidor");
    }
    if (tipo === "CREDITO") creditos += BigInt(monto);
    if (tipo === "DEBITO") debitos += BigInt(monto);
  }
  return { total: transacciones.length, creditos, debitos, saldoNeto: creditos - debitos };
}
export const formatearMoneda = (valor) => new Intl.NumberFormat("es-CO", {
  style: "currency", currency: "COP", maximumFractionDigits: 0,
}).format(valor);

export function datosDe(form) {
  const codigo = String(form.codigo ?? "").trim();
  const monto = Number(form.monto);
  const impacto = Number(form.impacto);
  if (!codigo || codigo.length > 191) throw new Error("El código debe tener entre 1 y 191 caracteres");
  if (String(form.monto).trim() === "" || !Number.isInteger(monto) || monto < 0 || monto > 2147483647) {
    throw new Error("El monto debe ser un entero entre 0 y 2147483647 COP");
  }
  if (String(form.impacto).trim() === "" || !Number.isFinite(impacto)) throw new Error("El impacto debe ser un número finito");
  return { codigo, tipo: form.tipo, monto, impacto };
}
