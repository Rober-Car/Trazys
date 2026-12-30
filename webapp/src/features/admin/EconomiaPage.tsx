import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import type { Actividad } from "../../data/models/actividad";
import type { Cliente } from "../../data/models/cliente";
import {
  fechaActualMs,
  formatearFechaLocal,
  parsearFechaLocalInput,
} from "../../data/models/fecha";
import {
  compararGastosDescendente,
  type DatosGasto,
  type Gasto,
} from "../../data/models/gasto";
import {
  etiquetaEstadoMovimiento,
  etiquetaMetodoPago,
  filtrarMovimientos,
  formatearImporteMovimiento,
  nombreClienteMovimiento,
  resumenEconomia,
  type DatosMovimiento,
  type FiltroEstadoMovimiento,
  type Movimiento,
} from "../../data/models/movimiento";
import {
  MENSAJE_CARGA_ACTIVIDADES,
  listarActividades,
} from "../../data/repositories/actividadRepository";
import {
  MENSAJE_CARGA_CLIENTES,
  listarClientes,
} from "../../data/repositories/clienteRepository";
import {
  MENSAJE_CARGA_GASTOS,
  actualizarGasto,
  crearGasto,
  eliminarGasto,
  listarGastos,
} from "../../data/repositories/gastoRepository";
import {
  MENSAJE_CARGA_MOVIMIENTOS,
  MENSAJE_ELIMINAR_MOVIMIENTO,
  MENSAJE_GUARDAR_MOVIMIENTO,
  actualizarMovimiento,
  crearMovimiento,
  eliminarMovimiento,
  listarMovimientos,
} from "../../data/repositories/movimientoRepository";
import { GastoFormulario } from "./GastoFormulario";
import { MovimientoFormulario } from "./MovimientoFormulario";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

const FILTROS: ReadonlyArray<{
  valor: FiltroEstadoMovimiento;
  etiqueta: string;
}> = [
  { valor: "TODOS", etiqueta: "Todos" },
  { valor: "PENDIENTE", etiqueta: "Pendientes" },
  { valor: "PAGADO", etiqueta: "Pagados" },
];

type ConfirmacionEliminar =
  | { tipo: "movimiento"; movimiento: Movimiento }
  | { tipo: "gasto"; gasto: Gasto };

function finDeDiaLocal(valor: string): number | null {
  const inicio = parsearFechaLocalInput(valor);
  if (inicio === null) {
    return null;
  }
  const fecha = new Date(inicio);
  return (
    new Date(
      fecha.getFullYear(),
      fecha.getMonth(),
      fecha.getDate() + 1,
    ).getTime() - 1
  );
}

export function EconomiaPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorSecundario, setErrorSecundario] = useState<string | null>(
    null,
  );
  const [reintento, setReintento] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] =
    useState<FiltroEstadoMovimiento>("TODOS");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [movimientoFormulario, setMovimientoFormulario] = useState<
    Movimiento | "nuevo" | null
  >(null);
  const [gastoFormulario, setGastoFormulario] = useState<
    Gasto | "nuevo" | null
  >(null);
  const [guardandoMovimiento, setGuardandoMovimiento] = useState(false);
  const [guardandoGasto, setGuardandoGasto] = useState(false);
  const [confirmacion, setConfirmacion] =
    useState<ConfirmacionEliminar | null>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      listarMovimientos(baseDatos, negocioId),
      listarActividades(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_ACTIVIDADES,
        actividades: [] as Actividad[],
      })),
      listarClientes(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_CLIENTES,
        clientes: [] as Cliente[],
      })),
      listarGastos(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_GASTOS,
        gastos: [] as Gasto[],
      })),
    ]).then(
      ([
        resultadoMovimientos,
        resultadoActividades,
        resultadoClientes,
        resultadoGastos,
      ]) => {
        if (cancelado) {
          return;
        }
        setCargando(false);
        if (resultadoActividades.ok && resultadoActividades.actividades) {
          setActividades(resultadoActividades.actividades);
        } else {
          setActividades([]);
        }
        if (resultadoClientes.ok && resultadoClientes.clientes) {
          setClientes(resultadoClientes.clientes);
        } else {
          setClientes([]);
        }
        if (resultadoGastos.ok && resultadoGastos.gastos) {
          setGastos(resultadoGastos.gastos);
        } else {
          setGastos([]);
        }
        const avisos = [
          !resultadoActividades.ok
            ? (resultadoActividades.mensaje ??
              MENSAJE_CARGA_ACTIVIDADES)
            : null,
          !resultadoClientes.ok
            ? (resultadoClientes.mensaje ?? MENSAJE_CARGA_CLIENTES)
            : null,
          !resultadoGastos.ok
            ? (resultadoGastos.mensaje ?? MENSAJE_CARGA_GASTOS)
            : null,
        ].filter((aviso): aviso is string => aviso !== null);
        setErrorSecundario(
          avisos.length > 0
            ? `Algunos datos auxiliares no se han cargado: ${avisos[0]}`
            : null,
        );
        if (
          resultadoMovimientos.ok &&
          resultadoMovimientos.movimientos
        ) {
          setMovimientos(resultadoMovimientos.movimientos);
          setErrorCarga(null);
          return;
        }
        setErrorCarga(
          resultadoMovimientos.mensaje ?? MENSAJE_CARGA_MOVIMIENTOS,
        );
      },
    );
    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);
  const desdeMs =
    fechaDesde.trim() === "" ? null : parsearFechaLocalInput(fechaDesde);
  const hastaMs =
    fechaHasta.trim() === "" ? null : finDeDiaLocal(fechaHasta);
  const rangoInvalido =
    desdeMs !== null && hastaMs !== null && desdeMs > hastaMs;
  const filtrados = rangoInvalido
    ? []
    : filtrarMovimientos(
        movimientos,
        busqueda,
        filtroEstado,
        desdeMs,
        hastaMs,
      );
  const resumen = resumenEconomia(movimientos);
  const gastosOrdenados = [...gastos].sort(compararGastosDescendente);
  const totalGastos = gastos.reduce(
    (total, gasto) => total + gasto.importe,
    0,
  );
  const balance = resumen.total - totalGastos;
  const actividadesPorId = new Map(
    actividades.map((actividad) => [
      actividad.idServicio,
      actividad.nombre,
    ]),
  );

  function recargar() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function manejarReintento() {
    recargar();
  }

  function nombresServicios(movimiento: Movimiento): string {
    if (movimiento.servicios.length === 0) {
      return t("Sin servicio asociado");
    }
    return movimiento.servicios
      .map(
        (idServicio) =>
          actividadesPorId.get(idServicio) ??
          t("Actividad #{id}", { id: idServicio }),
      )
      .join(" + ");
  }

  async function manejarGuardarMovimiento(datos: DatosMovimiento) {
    if (
      guardandoMovimiento ||
      !baseDatos ||
      !negocioId ||
      movimientoFormulario === null
    ) {
      return;
    }
    setGuardandoMovimiento(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      if (movimientoFormulario === "nuevo") {
        const cliente = clientes.find(
          (elemento) => elemento.idCliente === datos.idCliente,
        );
        if (!cliente) {
          setMensajeError("Selecciona un cliente válido.");
          return;
        }
        const resultado = await crearMovimiento(
          baseDatos,
          negocioId,
          cliente,
          datos,
        );
        if (!resultado.ok) {
          setMensajeError(
            resultado.mensaje ?? MENSAJE_GUARDAR_MOVIMIENTO,
          );
          return;
        }
        setMovimientoFormulario(null);
        setMensajeExito("Movimiento creado correctamente.");
      } else {
        const resultado = await actualizarMovimiento(
          baseDatos,
          negocioId,
          movimientoFormulario,
          datos,
        );
        if (!resultado.ok) {
          setMensajeError(
            resultado.mensaje ?? MENSAJE_GUARDAR_MOVIMIENTO,
          );
          return;
        }
        setMovimientoFormulario(null);
        setMensajeExito("Movimiento actualizado correctamente.");
      }
      recargar();
    } catch {
      setMensajeError(MENSAJE_GUARDAR_MOVIMIENTO);
    } finally {
      setGuardandoMovimiento(false);
    }
  }

  async function cambiarEstadoMovimiento(
    movimiento: Movimiento,
    nuevoEstado: "PENDIENTE" | "PAGADO",
  ) {
    if (guardandoMovimiento || !baseDatos || !negocioId) {
      return;
    }
    setGuardandoMovimiento(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await actualizarMovimiento(
        baseDatos,
        negocioId,
        movimiento,
        {
          idCliente: movimiento.idCliente,
          servicios: movimiento.servicios,
          fechaInicio: movimiento.fechaInicio,
          fechaFin: movimiento.fechaFin,
          precioFinal: movimiento.precioFinal,
          estado: nuevoEstado,
          fechaPago:
            nuevoEstado === "PAGADO"
              ? (movimiento.fechaPago ?? fechaActualMs())
              : null,
          metodoPago:
            nuevoEstado === "PAGADO" ? movimiento.metodoPago : null,
          observaciones: movimiento.observaciones,
        },
      );
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ?? MENSAJE_GUARDAR_MOVIMIENTO,
        );
        return;
      }
      setMensajeExito(
        nuevoEstado === "PAGADO"
          ? "Movimiento marcado como pagado."
          : "Movimiento marcado como pendiente.",
      );
      recargar();
    } catch {
      setMensajeError(MENSAJE_GUARDAR_MOVIMIENTO);
    } finally {
      setGuardandoMovimiento(false);
    }
  }

  async function manejarGuardarGasto(datos: DatosGasto) {
    if (
      guardandoGasto ||
      !baseDatos ||
      !negocioId ||
      gastoFormulario === null
    ) {
      return;
    }
    setGuardandoGasto(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado =
        gastoFormulario === "nuevo"
          ? await crearGasto(baseDatos, negocioId, datos)
          : await actualizarGasto(
              baseDatos,
              negocioId,
              gastoFormulario,
              datos,
            );
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ?? "No se ha podido guardar el gasto.",
        );
        return;
      }
      setGastoFormulario(null);
      setMensajeExito(
        gastoFormulario === "nuevo"
          ? "Gasto creado correctamente."
          : "Gasto actualizado correctamente.",
      );
      recargar();
    } catch {
      setMensajeError("No se ha podido guardar el gasto.");
    } finally {
      setGuardandoGasto(false);
    }
  }

  async function confirmarEliminacion() {
    if (eliminando || !baseDatos || !negocioId || !confirmacion) {
      return;
    }
    setEliminando(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado =
        confirmacion.tipo === "movimiento"
          ? await eliminarMovimiento(
              baseDatos,
              negocioId,
              confirmacion.movimiento,
            )
          : await eliminarGasto(baseDatos, confirmacion.gasto);
      setConfirmacion(null);
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ??
            (confirmacion.tipo === "movimiento"
              ? MENSAJE_ELIMINAR_MOVIMIENTO
              : "No se ha podido eliminar el gasto."),
        );
        return;
      }
      setMensajeExito(
        confirmacion.tipo === "movimiento"
          ? "Movimiento eliminado correctamente."
          : "Gasto eliminado correctamente.",
      );
      recargar();
    } catch {
      setConfirmacion(null);
      setMensajeError(
        confirmacion.tipo === "movimiento"
          ? MENSAJE_ELIMINAR_MOVIMIENTO
          : "No se ha podido eliminar el gasto.",
      );
    } finally {
      setEliminando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-economia"
        aria-labelledby="titulo-economia"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-economia">{t("Economía")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar la economía.")}
        </div>
      </section>
    );
  }

  const dialogoEliminar = confirmacion
    ? confirmacion.tipo === "movimiento"
      ? {
          titulo: "Eliminar movimiento",
          mensaje: `¿Seguro que quieres eliminar el movimiento de «${nombreClienteMovimiento(confirmacion.movimiento)}»? Esta acción no se puede deshacer.`,
        }
      : {
          titulo: "Eliminar gasto",
          mensaje: `¿Seguro que quieres eliminar el gasto «${confirmacion.gasto.concepto}»? Esta acción no se puede deshacer.`,
        }
    : null;

  return (
    <section
      className="pagina-centro pagina-economia"
      aria-labelledby="titulo-economia"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-economia">{t("Economía")}</h1>
        <p>
          {t(
            "Gestiona los movimientos económicos y los gastos de tu centro.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes gestionar la economía todavía. Primero debes crear tu centro para poder registrar movimientos.",
            )}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null && cargando && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando economía…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargando && errorVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorVisible)}
          </div>
          {baseDatos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={manejarReintento}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {negocioId !== null && !cargando && !errorVisible && (
        <>
          {mensajeExito && (
            <div className="alerta alerta--exito" role="status">
              {t(mensajeExito)}
            </div>
          )}
          {mensajeError && (
            <div className="alerta alerta--error" role="alert">
              {t(mensajeError)}
            </div>
          )}
          <div className="alerta alerta--aviso" role="status">
            {t(
              "Los cambios se guardan en Firestore. La app Android los verá al sincronizar; Room no se actualiza en caliente.",
            )}
          </div>
          {errorSecundario && (
            <div className="alerta alerta--aviso" role="status">
              {t(errorSecundario)}
            </div>
          )}

          <div className="economia-resumen">
            <div className="economia-resumen__tarjeta">
              <span>{t("Movimientos")}</span>
              <strong>{resumen.cantidad}</strong>
            </div>
            <div className="economia-resumen__tarjeta">
              <span>{t("Total")}</span>
              <strong>{formatearImporteMovimiento(resumen.total)}</strong>
            </div>
            <div className="economia-resumen__tarjeta economia-resumen__tarjeta--cobrado">
              <span>{t("Cobrado")}</span>
              <strong>{formatearImporteMovimiento(resumen.cobrado)}</strong>
            </div>
            <div className="economia-resumen__tarjeta economia-resumen__tarjeta--pendiente">
              <span>{t("Pendiente")}</span>
              <strong>{formatearImporteMovimiento(resumen.pendiente)}</strong>
            </div>
            <div className="economia-resumen__tarjeta">
              <span>{t("Gastos")}</span>
              <strong>{formatearImporteMovimiento(totalGastos)}</strong>
            </div>
            <div className="economia-resumen__tarjeta">
              <span>{t("Balance")}</span>
              <strong>{formatearImporteMovimiento(balance)}</strong>
            </div>
          </div>

          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => {
                setMensajeError(null);
                setMensajeExito(null);
                setMovimientoFormulario("nuevo");
              }}
              disabled={guardandoMovimiento}
            >
              {t("Nuevo movimiento")}
            </button>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => {
                setMensajeError(null);
                setMensajeExito(null);
                setGastoFormulario("nuevo");
              }}
              disabled={guardandoGasto}
            >
              {t("Nuevo gasto")}
            </button>
          </div>

          {movimientoFormulario !== null && (
            <MovimientoFormulario
              key={
                movimientoFormulario === "nuevo"
                  ? "nuevo-movimiento"
                  : movimientoFormulario.idMovimiento
              }
              clientes={clientes}
              actividades={actividades}
              movimiento={
                movimientoFormulario === "nuevo"
                  ? null
                  : movimientoFormulario
              }
              guardando={guardandoMovimiento}
              onGuardar={(datos) => void manejarGuardarMovimiento(datos)}
              onCancelar={() => setMovimientoFormulario(null)}
            />
          )}

          {gastoFormulario !== null && (
            <GastoFormulario
              key={
                gastoFormulario === "nuevo"
                  ? "nuevo-gasto"
                  : gastoFormulario.idGasto
              }
              gasto={
                gastoFormulario === "nuevo" ? null : gastoFormulario
              }
              guardando={guardandoGasto}
              onGuardar={(datos) => void manejarGuardarGasto(datos)}
              onCancelar={() => setGastoFormulario(null)}
            />
          )}

          <div className="tarjeta-centro">
            <div className="economia-filtros">
              <div className="campo economia-busqueda">
                <label
                  className="campo__etiqueta"
                  htmlFor="economia-busqueda"
                >
                  {t("Buscar")}
                </label>
                <input
                  id="economia-busqueda"
                  type="search"
                  className="campo__control"
                  placeholder={t(
                    "Cliente, DNI, observaciones o servicio",
                  )}
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                />
              </div>
              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="economia-desde"
                >
                  {t("Desde")}
                </label>
                <input
                  id="economia-desde"
                  type="date"
                  className="campo__control"
                  value={fechaDesde}
                  onChange={(evento) => setFechaDesde(evento.target.value)}
                />
              </div>
              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="economia-hasta"
                >
                  {t("Hasta")}
                </label>
                <input
                  id="economia-hasta"
                  type="date"
                  className="campo__control"
                  value={fechaHasta}
                  onChange={(evento) => setFechaHasta(evento.target.value)}
                />
              </div>
            </div>

            <div
              className="clientes-filtros"
              role="group"
              aria-label={t("Filtrar por estado del movimiento")}
            >
              {FILTROS.map(({ valor, etiqueta }) => (
                <button
                  key={valor}
                  type="button"
                  className={`filtro-chip${
                    filtroEstado === valor ? " filtro-chip--activo" : ""
                  }`}
                  aria-pressed={filtroEstado === valor}
                  onClick={() => setFiltroEstado(valor)}
                >
                  {t(etiqueta)}
                </button>
              ))}
              {(busqueda !== "" ||
                fechaDesde !== "" ||
                fechaHasta !== "") && (
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => {
                    setBusqueda("");
                    setFechaDesde("");
                    setFechaHasta("");
                  }}
                >
                  {t("Limpiar filtros")}
                </button>
              )}
            </div>

            {rangoInvalido && (
              <div className="alerta alerta--error" role="alert">
                {t(
                  'La fecha "Desde" no puede ser posterior a "Hasta".',
                )}
              </div>
            )}
          </div>

          {movimientos.length === 0 && (
            <div className="tarjeta-centro">
              <h2>{t("Todavía no hay movimientos")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t("Pulsa «Nuevo movimiento» para registrar el primero.")}
              </p>
            </div>
          )}

          {movimientos.length > 0 &&
            !rangoInvalido &&
            filtrados.length === 0 && (
              <div className="tarjeta-centro">
                <p className="tarjeta-centro__descripcion">
                  {t(
                    "No se encontraron movimientos con los filtros aplicados.",
                  )}
                </p>
              </div>
            )}

          {filtrados.length > 0 && (
            <ul className="lista-movimientos">
              {filtrados.map((movimiento) => (
                <li
                  key={movimiento.idMovimiento}
                  className={`movimiento movimiento--${movimiento.estado.toLowerCase()}`}
                >
                  <div className="movimiento__cabecera">
                    <div>
                      <h3>{nombreClienteMovimiento(movimiento)}</h3>
                      {movimiento.dniCliente.trim() !== "" && (
                        <p className="movimiento__dni">
                          {t("DNI:")} {movimiento.dniCliente}
                        </p>
                      )}
                    </div>
                    <span
                      className={`etiqueta-movimiento etiqueta-movimiento--${movimiento.estado.toLowerCase()}`}
                    >
                      {t(etiquetaEstadoMovimiento(movimiento.estado))}
                    </span>
                  </div>
                  <dl className="movimiento__datos">
                    <div>
                      <dt>{t("Servicios")}</dt>
                      <dd>{nombresServicios(movimiento)}</dd>
                    </div>
                    <div>
                      <dt>{t("Periodo")}</dt>
                      <dd>
                        {formatearFechaLocal(movimiento.fechaInicio)} –{" "}
                        {formatearFechaLocal(movimiento.fechaFin)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Importe")}</dt>
                      <dd className="movimiento__importe">
                        {formatearImporteMovimiento(
                          movimiento.precioFinal,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Pago")}</dt>
                      <dd>
                        {movimiento.estado === "PAGADO"
                          ? movimiento.fechaPago !== null
                            ? `${formatearFechaLocal(movimiento.fechaPago)} · ${t(etiquetaMetodoPago(movimiento.metodoPago))}`
                            : t(etiquetaMetodoPago(movimiento.metodoPago))
                          : t("Pendiente de cobro")}
                      </dd>
                    </div>
                  </dl>
                  {movimiento.observaciones && (
                    <p className="movimiento__observaciones">
                      {movimiento.observaciones}
                    </p>
                  )}
                  <div className="cliente__acciones">
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() => {
                        setMensajeError(null);
                        setMensajeExito(null);
                        setMovimientoFormulario(movimiento);
                      }}
                      disabled={guardandoMovimiento}
                    >
                      {t("Editar")}
                    </button>
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() =>
                        void cambiarEstadoMovimiento(
                          movimiento,
                          movimiento.estado === "PAGADO"
                            ? "PENDIENTE"
                            : "PAGADO",
                        )
                      }
                      disabled={guardandoMovimiento}
                    >
                      {movimiento.estado === "PAGADO"
                        ? t("Marcar pendiente")
                        : t("Marcar pagado")}
                    </button>
                    <button
                      type="button"
                      className="boton boton--peligro"
                      onClick={() =>
                        setConfirmacion({
                          tipo: "movimiento",
                          movimiento,
                        })
                      }
                      disabled={guardandoMovimiento}
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <section
            className="tarjeta-centro"
            aria-labelledby="titulo-gastos"
          >
            <h2 id="titulo-gastos">{t("Gastos")}</h2>
            {gastosOrdenados.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("No hay gastos registrados.")}
              </p>
            ) : (
              <ul className="lista-movimientos">
                {gastosOrdenados.map((gasto) => (
                  <li
                    key={gasto.idGasto}
                    className="movimiento movimiento--pendiente"
                  >
                    <div className="movimiento__cabecera">
                      <div>
                        <h3>{gasto.concepto}</h3>
                        <p className="movimiento__dni">
                          {formatearFechaLocal(gasto.fecha)}
                        </p>
                      </div>
                      <span className="movimiento__importe">
                        -{formatearImporteMovimiento(gasto.importe)}
                      </span>
                    </div>
                    {gasto.observaciones && (
                      <p className="movimiento__observaciones">
                        {gasto.observaciones}
                      </p>
                    )}
                    <div className="cliente__acciones">
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={() => {
                          setMensajeError(null);
                          setMensajeExito(null);
                          setGastoFormulario(gasto);
                        }}
                        disabled={guardandoGasto}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="boton boton--peligro"
                        onClick={() =>
                          setConfirmacion({ tipo: "gasto", gasto })
                        }
                        disabled={guardandoGasto}
                      >
                        Eliminar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {dialogoEliminar && confirmacion && (
        <DialogoConfirmacion
          titulo={dialogoEliminar.titulo}
          mensaje={dialogoEliminar.mensaje}
          textoConfirmar="Eliminar"
          textoOcupado="Eliminando…"
          peligro
          ocupado={eliminando}
          onConfirmar={() => void confirmarEliminacion()}
          onCancelar={() => setConfirmacion(null)}
        />
      )}
    </section>
  );
}
