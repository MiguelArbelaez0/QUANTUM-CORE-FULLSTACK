const BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api/transacciones").replace(/\/$/, "");

async function request(path = "/", options = {}) {
  const response = await fetch(BASE_URL + path, { ...options, signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => { throw new Error("Respuesta inválida del servidor"); });
  if (!response.ok) throw new Error(data.error || "No fue posible completar la operación");
  return data;
}
export const obtenerTransacciones = async (signal) => {
  const data = await request("/", { signal });
  if (!Array.isArray(data)) throw new Error("Listado inválido del servidor");
  return data;
};
const write = (method, path, datos) => request(path, {
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos),
});
export const crearTransaccion = (datos) => write("POST", "/", datos);
export const actualizarTransaccion = (id, datos) => write("PUT", "/" + id, datos);
export const eliminarTransaccion = (id) => request("/" + id, { method: "DELETE" });
