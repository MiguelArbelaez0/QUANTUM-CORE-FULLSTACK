import { useCallback, useEffect, useMemo, useState } from "react";
import { obtenerTransacciones, crearTransaccion, actualizarTransaccion, eliminarTransaccion } from "./api/transacciones";
import { datosDe, estadisticasDe, formatearMoneda } from "./finanzas";
import { useModal } from "./useModal";

const EMPTY_FORM = { codigo: "", tipo: "CREDITO", monto: "", impacto: "" };

function App() {
  const [transacciones, setTransacciones] = useState([]);
  const [formulario, setFormulario] = useState(EMPTY_FORM);
  const [editandoId, setEditandoId] = useState(null);
  const [transaccionEditando, setTransaccionEditando] = useState(null);
  const [transaccionEliminando, setTransaccionEliminando] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [conectado, setConectado] = useState(false);

  const cargarTransacciones = useCallback(async (signal) => {
    setCargando(true);
    try {
      const lista = await obtenerTransacciones(signal);
      estadisticasDe(lista); // Validate money before storing server data.
      setTransacciones(lista);
      setConectado(true);
      return true;
    } catch (err) {
      if (signal?.aborted) return false;
      setConectado(false);
      setError("No se pudo actualizar el listado. " + err.message);
      return false;
    } finally {
      if (!signal?.aborted) setCargando(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    cargarTransacciones(controller.signal);
    return () => controller.abort();
  }, [cargarTransacciones]);

  const estadisticas = useMemo(() => estadisticasDe(transacciones), [transacciones]);
  const cambiarCampo = ({ target: { name, value } }) => {
    setFormulario((actual) => ({ ...actual, [name]: value }));
    setError(""); setMensaje("");
  };
  const cambiarCampoEdicion = ({ target: { name, value } }) => {
    setTransaccionEditando((actual) => ({ ...actual, [name]: value }));
    setError("");
  };
  const guardarTransaccion = async (event) => {
    event.preventDefault();
    if (guardando) return;
    try {
      const datos = datosDe(formulario);
      setGuardando(true); setError(""); setMensaje("");
      await crearTransaccion(datos);
      setFormulario(EMPTY_FORM);
      setMensaje("Transacción creada correctamente.");
      await cargarTransacciones();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  };
  const abrirModalEditar = (transaccion) => {
    setTransaccionEditando({ ...transaccion }); setEditandoId(transaccion.id);
    setError(""); setMensaje("");
  };
  const cancelarEdicion = useCallback(() => {
    setTransaccionEditando(null); setEditandoId(null); setError("");
  }, []);
  const confirmarEdicion = async (event) => {
    event.preventDefault();
    if (guardando) return;
    try {
      const datos = datosDe(transaccionEditando);
      setGuardando(true); setError(""); setMensaje("");
      await actualizarTransaccion(editandoId, datos);
      setTransaccionEditando(null); setEditandoId(null);
      setMensaje("Transacción actualizada correctamente.");
      await cargarTransacciones();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  };
  const abrirModalEliminar = (transaccion) => {
    setTransaccionEliminando(transaccion); setError(""); setMensaje("");
  };
  const cancelarEliminacion = useCallback(() => setTransaccionEliminando(null), []);
  const confirmarEliminacion = async () => {
    if (eliminando) return;
    try {
      setEliminando(true); setError(""); setMensaje("");
      await eliminarTransaccion(transaccionEliminando.id);
      setTransaccionEliminando(null);
      setMensaje("Transacción eliminada correctamente.");
      await cargarTransacciones();
    } catch (err) { setError(err.message); }
    finally { setEliminando(false); }
  };
  useModal(Boolean(transaccionEditando), cancelarEdicion, guardando);
  useModal(Boolean(transaccionEliminando), cancelarEliminacion, eliminando);
  return (
    <div className="app-shell">

      {/* =========================
          HEADER
      ========================= */}

      <header className="topbar">

        <div className="brand">

          <div className="brand-logo">
            Q
          </div>

          <div>
            <h1>QUANTUM CORE</h1>

            <p>
              Gestión de transacciones empresariales
            </p>
          </div>

        </div>

        <div className="system-status">
          <span className="status-dot"></span>
          <span role="status">{cargando ? "Consultando API" : conectado ? "API conectada" : "Sin conexión"}</span>
        </div>

      </header>

      <main className="dashboard">

        {/* =========================
            BIENVENIDA
        ========================= */}

        <section className="welcome">

          <span className="section-label">
            PANEL DE CONTROL
          </span>

          <h2>
            Gestión de transacciones
          </h2>

          <p>
            Administra, consulta y controla las
            operaciones registradas en Quantum Core.
          </p>

        </section>

        {/* =========================
            ESTADISTICAS
        ========================= */}

        <section className="stats-grid">

          {/* TOTAL TRANSACCIONES */}

          <article className="stat-card">

            <div className="stat-icon blue">
              ▣
            </div>

            <div>

              <span>
                Total de transacciones
              </span>

              <strong>
                {estadisticas.total}
              </strong>

            </div>

          </article>

          {/* TOTAL CREDITOS */}

          <article className="stat-card">

            <div className="stat-icon green">
              $
            </div>

            <div>

              <span>
                Total créditos
              </span>

              <strong>
                {formatearMoneda(
                  estadisticas.creditos
                )}
              </strong>

            </div>

          </article>

          {/* TOTAL DEBITOS */}

          <article className="stat-card">

            <div className="stat-icon red">
              −
            </div>

            <div>

              <span>
                Total débitos
              </span>

              <strong>
                {formatearMoneda(
                  estadisticas.debitos
                )}
              </strong>

            </div>

          </article>

          {/* SALDO NETO */}

          <article className="stat-card">

            <div className="stat-icon blue">
              $
            </div>

            <div>

              <span>
                Saldo neto
              </span>

              <strong>
                {formatearMoneda(
                  estadisticas.saldoNeto
                )}
              </strong>

            </div>

          </article>

        </section>

        {/* =========================
            CREAR TRANSACCION
        ========================= */}

        <section className="panel">

          <div className="panel-header">

            <div>

              <span className="section-label">
                NUEVO REGISTRO
              </span>

              <h3>
                Registrar transacción
              </h3>

            </div>

          </div>

          <form onSubmit={guardarTransaccion}>

            <div className="form-grid">

              <div className="field">

                <label htmlFor="codigo">
                  Código
                </label>

                <input
                  id="codigo"
                  name="codigo" required maxLength={191}
                  type="text"
                  placeholder="Ej. T009"
                  value={formulario.codigo}
                  onChange={cambiarCampo}
                />

              </div>

              <div className="field">

                <label htmlFor="tipo">
                  Tipo de transacción
                </label>

                <select
                  id="tipo"
                  name="tipo"
                  value={formulario.tipo}
                  onChange={cambiarCampo}
                >

                  <option value="CREDITO">
                    CRÉDITO
                  </option>

                  <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                  <option value="DEBITO">
                    DÉBITO
                  </option>

                </select>

              </div>

              <div className="field">

                <label htmlFor="monto">
                  Monto
                </label>

                <input
                  id="monto"
                  name="monto" required step="1" max="2147483647"
                  type="number"
                  min="0"
                  placeholder="Ej. 100000"
                  value={formulario.monto}
                  onChange={cambiarCampo}
                />

              </div>

              <div className="field">

                <label htmlFor="impacto">
                  Impacto
                </label>

                <input
                  id="impacto"
                  name="impacto" required step="any"
                  type="number"
                  placeholder="Ej. 10 o -5"
                  value={formulario.impacto}
                  onChange={cambiarCampo}
                />

              </div>

            </div>

            {error && (
              <div role="alert" className="error-message">
                {error}
              </div>
            )}

            {mensaje && (
              <div role="status" className="success-message">
                {mensaje}
              </div>
            )}

            <div className="form-actions">

              <button
                className="btn-primary"
                type="submit"
                disabled={guardando}
              >

                {guardando
                  ? "Guardando..."
                  : "Crear transacción"}

              </button>

            </div>

          </form>

        </section>

        {/* =========================
            TABLA
        ========================= */}

        <section className="panel">

          <div className="panel-header">

            <div>

              <span className="section-label">
                REGISTROS
              </span>

              <h3>
                Transacciones
              </h3>

            </div>

            <span className="record-count">
              {transacciones.length} registros
              <button type="button" className="btn-secondary" disabled={cargando || guardando || eliminando} onClick={() => { setError(""); cargarTransacciones(); }}>Actualizar</button>
            </span>

          </div>

          {cargando ? (

            <div className="empty-state">

              <div className="loader"></div>

              <p>
                Cargando transacciones...
              </p>

            </div>

          ) : !conectado ? (
            <div className="empty-state"><h4>Listado sin actualizar</h4><p>Revisa la conexión y pulsa Actualizar. Los indicadores conservan la última consulta correcta.</p></div>
          ) : transacciones.length === 0 ? (

            <div className="empty-state">

              <div className="empty-icon">
                ▣
              </div>

              <h4>
                No hay transacciones
              </h4>

              <p>
                Registra la primera transacción
                utilizando el formulario.
              </p>

            </div>

          ) : (

            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Transacciones; desplaza horizontalmente para ver las acciones">

              <table>

                <thead>

                  <tr>
                    <th>ID</th>
                    <th>CÓDIGO</th>
                    <th>TIPO</th>
                    <th>MONTO</th>
                    <th>IMPACTO</th>
                    <th>ACCIONES</th>
                  </tr>

                </thead>

                <tbody>

                  {transacciones.map(
                    (transaccion) => {

                      const id =
                        transaccion.id ??
                        transaccion.ID ??
                        transaccion.Id;

                      const tipo =
                        String(
                          transaccion.tipo || ""
                        ).toUpperCase();

                      const impacto =
                        Number(
                          transaccion.impacto || 0
                        );

                      return (

                        <tr key={id}>

                          <td className="id-cell">
                            #{id}
                          </td>

                          <td>
                            <strong>
                              {transaccion.codigo}
                            </strong>
                          </td>

                          <td>

                            <span
                              className={`badge ${
                                tipo === "CREDITO"
                                  ? "badge-credit"
                                  : "badge-debit"
                              }`}
                            >
                              {tipo}
                            </span>

                          </td>

                          <td className="amount">
                            {formatearMoneda(
                              transaccion.monto
                            )}
                          </td>

                          <td>

                            <span
                              className={
                                impacto >= 0
                                  ? "impact-positive"
                                  : "impact-negative"
                              }
                            >
                              {impacto >= 0
                                ? "+"
                                : ""}
                              {impacto}
                            </span>

                          </td>

                          <td>

                            <div className="actions">

                              <button
                                type="button"
                                disabled={guardando || eliminando || cargando} className="action-edit"
                                onClick={() =>
                                  abrirModalEditar(
                                    transaccion
                                  )
                                }
                              >
                                Editar
                              </button>

                              <button
                                type="button"
                                disabled={guardando || eliminando || cargando} className="action-delete"
                                onClick={() =>
                                  abrirModalEliminar(
                                    transaccion
                                  )
                                }
                              >
                                Eliminar
                              </button>

                            </div>

                          </td>

                        </tr>

                      );
                    }
                  )}

                </tbody>

              </table>

            </div>

          )}

        </section>

      </main>

      {/* =========================
          MODAL EDITAR
      ========================= */}

      {transaccionEditando && (

        <div
          className="modal-overlay"
          onMouseDown={(event) => {

            if (
              event.target === event.currentTarget &&
              !guardando
            ) {
              cancelarEdicion();
            }

          }}
        >

          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-editar-titulo"
          >

            <div className="modal-header">

              <div>

                <span className="section-label">
                  ACTUALIZACIÓN
                </span>

                <h3 id="modal-editar-titulo">
                  Editar transacción
                </h3>

                <p>
                  Modifica los datos de la
                  transacción y confirma los cambios.
                </p>

              </div>

              <button
                type="button"
                className="modal-close"
                onClick={cancelarEdicion}
                disabled={guardando}
                aria-label="Cerrar"
              >
                ×
              </button>

            </div>

            <form
              className="modal-form"
              onSubmit={confirmarEdicion}
            >

              <div className="form-grid">

                <div className="field">

                  <label htmlFor="editar-codigo">
                    Código
                  </label>

                  <input
                    id="editar-codigo"
                    name="codigo" required maxLength={191}
                    type="text"
                    value={
                      transaccionEditando.codigo ?? ""
                    }
                    onChange={cambiarCampoEdicion}
                    disabled={guardando}
                  />

                </div>

                <div className="field">

                  <label htmlFor="editar-tipo">
                    Tipo de transacción
                  </label>

                  <select
                    id="editar-tipo"
                    name="tipo"
                    value={
                      String(
                        transaccionEditando.tipo ||
                          "CREDITO"
                      ).toUpperCase()
                    }
                    onChange={cambiarCampoEdicion}
                    disabled={guardando}
                  >

                    <option value="CREDITO">
                      CRÉDITO
                    </option>

                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                  <option value="DEBITO">
                      DÉBITO
                    </option>

                  </select>

                </div>

                <div className="field">

                  <label htmlFor="editar-monto">
                    Monto
                  </label>

                  <input
                    id="editar-monto"
                    name="monto" required step="1" max="2147483647"
                    type="number"
                    min="0"
                    value={
                      transaccionEditando.monto ?? ""
                    }
                    onChange={cambiarCampoEdicion}
                    disabled={guardando}
                  />

                </div>

                <div className="field">

                  <label htmlFor="editar-impacto">
                    Impacto
                  </label>

                  <input
                    id="editar-impacto"
                    name="impacto" required step="any"
                    type="number"
                    value={
                      transaccionEditando.impacto ?? ""
                    }
                    onChange={cambiarCampoEdicion}
                    disabled={guardando}
                  />

                </div>

              </div>

              {error && (
                <div role="alert" className="error-message modal-message">
                  {error}
                </div>
              )}

              <div className="modal-actions">

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={cancelarEdicion}
                  disabled={guardando}
                >
                  Cancelar edición
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={guardando}
                >
                  {guardando
                    ? "Guardando..."
                    : "Confirmar edición"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* =========================
          MODAL ELIMINAR
      ========================= */}

      {transaccionEliminando && (

        <div
          className="modal-overlay"
          onMouseDown={(event) => {

            if (
              event.target === event.currentTarget &&
              !eliminando
            ) {
              cancelarEliminacion();
            }

          }}
        >

          <div
            className="modal modal-delete"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-eliminar-titulo"
          >

            <div className="delete-icon">
              !
            </div>

            <div className="delete-content">

              <h3 id="modal-eliminar-titulo">
                ¿Eliminar transacción?
              </h3>

              <p>
                ¿Seguro que quieres eliminar esta
                transacción? Esta acción no se puede
                deshacer.
              </p>

              {error && <div role="alert" className="error-message">{error}</div>}
              <div className="delete-preview">

                <div>

                  <span>
                    Código
                  </span>

                  <strong>
                    {transaccionEliminando.codigo}
                  </strong>

                </div>

                <div>

                  <span>
                    Tipo
                  </span>

                  <strong>
                    {String(
                      transaccionEliminando.tipo ||
                        ""
                    ).toUpperCase()}
                  </strong>

                </div>

                <div>

                  <span>
                    Monto
                  </span>

                  <strong>
                    {formatearMoneda(
                      transaccionEliminando.monto
                    )}
                  </strong>

                </div>

              </div>

            </div>

            <div className="modal-actions">

              <button
                type="button"
                className="btn-secondary"
                onClick={cancelarEliminacion}
                disabled={eliminando}
              >
                No, cancelar
              </button>

              <button
                type="button"
                className="btn-danger"
                onClick={confirmarEliminacion}
                disabled={eliminando}
              >
                {eliminando
                  ? "Eliminando..."
                  : "Sí, eliminar"}
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}

export default App;