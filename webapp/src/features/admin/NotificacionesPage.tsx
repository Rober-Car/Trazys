import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import { parsearFechaLocalInput } from "../../data/models/fecha";
import {
  descripcionDestinoNotificacion,
  esCancelableNotificacion,
  esRetirableNotificacion,
  etiquetaFiltroTipo,
  etiquetaTipoNotificacion,
  fechaRelevanteNotificacion,
  filtrarNotificaciones,
  formatearFechaHoraLocal,
  textoLecturaNotificacion,
  type FiltroTipoNotificacion,
  type LecturaNotificacion,
  type NotificacionAdmin,
} from "../../data/models/notificacion";
import {
  MENSAJE_CANCELAR_NOTIFICACION,
  MENSAJE_CARGA_NOTIFICACIONES,
  MENSAJE_RETIRAR_NOTIFICACION,
  cancelarNotificacion,
  listarLecturasNotificaciones,
  listarNotificaciones,
  retirarNotificacion,
} from "../../data/repositories/notificacionRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

const FILTROS: ReadonlyArray<FiltroTipoNotificacion> = [
  "TODOS",
  "INDIVIDUALES",
  "GRUPALES",
  "AUTOMATICAS",
];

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

interface ConfirmacionNotificacion {
  tipo: "cancelar" | "retirar";
  notificacion: NotificacionAdmin;
}

export function NotificacionesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const location = useLocation();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [notificaciones, setNotificaciones] = useState<
    NotificacionAdmin[]
  >([]);
  const [lecturas, setLecturas] = useState<
    Record<string, LecturaNotificacion>
  >({});
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [filtroTipo, setFiltroTipo] =
    useState<FiltroTipoNotificacion>("TODOS");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [mensajeExito, setMensajeExito] = useState<string | null>(
    () =>
      (location.state as { mensajeExito?: string } | null)
        ?.mensajeExito ?? null,
  );
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] =
    useState<ConfirmacionNotificacion | null>(null);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      listarNotificaciones(baseDatos, negocioId),
      listarLecturasNotificaciones(baseDatos, negocioId),
    ]).then(([resultado, lectura]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      setLecturas(lectura);
      if (resultado.ok && resultado.notificaciones) {
        setNotificaciones(resultado.notificaciones);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CARGA_NOTIFICACIONES);
    });
    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);
  const desdeMs = fechaDesde.trim() === "" ? null : parsearFechaLocalInput(fechaDesde);
  const hastaMs = fechaHasta.trim() === "" ? null : finDeDiaLocal(fechaHasta);
  const filtradas = filtrarNotificaciones(
    notificaciones,
    filtroTipo,
    desdeMs,
    hastaMs,
  );

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function abrirConfirmacion(
    tipo: "cancelar" | "retirar",
    notificacion: NotificacionAdmin,
  ) {
    setMensajeError(null);
    setMensajeExito(null);
    setConfirmacion({ tipo, notificacion });
  }

  function cerrarConfirmacion() {
    if (!procesando) {
      setConfirmacion(null);
    }
  }

  async function confirmarAccion() {
    if (!confirmacion || procesando || !baseDatos) {
      return;
    }
    const { tipo, notificacion } = confirmacion;
    setProcesando(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado =
        tipo === "cancelar"
          ? await cancelarNotificacion(baseDatos, notificacion.id)
          : await retirarNotificacion(baseDatos, notificacion.id);
      setConfirmacion(null);
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ??
            (tipo === "cancelar"
              ? MENSAJE_CANCELAR_NOTIFICACION
              : MENSAJE_RETIRAR_NOTIFICACION),
        );
        return;
      }
      if (tipo === "cancelar") {
        setNotificaciones((anteriores) =>
          anteriores.map((elemento) =>
            elemento.id === notificacion.id
              ? { ...elemento, estado: "CANCELADA" }
              : elemento,
          ),
        );
        setMensajeExito(
          t("Se ha cancelado «{titulo}».", {
            titulo: notificacion.titulo,
          }),
        );
      } else {
        setNotificaciones((anteriores) =>
          anteriores.filter(
            (elemento) => elemento.id !== notificacion.id,
          ),
        );
        setMensajeExito(
          t("Se ha eliminado «{titulo}».", {
            titulo: notificacion.titulo,
          }),
        );
      }
    } catch {
      setConfirmacion(null);
      setMensajeError(
        tipo === "cancelar"
          ? MENSAJE_CANCELAR_NOTIFICACION
          : MENSAJE_RETIRAR_NOTIFICACION,
      );
    } finally {
      setProcesando(false);
    }
  }

  const dialogo = confirmacion
    ? confirmacion.tipo === "cancelar"
      ? {
          titulo: t("Cancelar notificación"),
          mensaje: t(
            "¿Seguro que quieres cancelar «{titulo}»? No se enviará cuando llegue la fecha programada.",
            { titulo: confirmacion.notificacion.titulo },
          ),
          textoConfirmar: "Cancelar notificación",
          textoOcupado: "Cancelando…",
        }
      : {
          titulo: t("Eliminar notificación"),
          mensaje: t(
            "¿Eliminar «{titulo}»? Dejará de estar disponible en la gestión del centro y la acción es permanente.",
            { titulo: confirmacion.notificacion.titulo },
          ),
          textoConfirmar: "Eliminar",
          textoOcupado: "Eliminando…",
        }
    : null;

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-notificaciones"
        aria-labelledby="titulo-notificaciones"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-notificaciones">{t("Notificaciones")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las notificaciones.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-notificaciones"
      aria-labelledby="titulo-notificaciones"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-notificaciones">{t("Notificaciones")}</h1>
        <p>
          {t(
            "Consulta los avisos enviados y crea notificaciones para tus clientes.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes gestionar notificaciones todavía. Primero debes crear tu centro para poder enviar avisos a tus clientes.",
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
            {t("Cargando notificaciones…")}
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

          <div className="notificaciones-cabecera">
            <div
              className="clientes-filtros"
              role="group"
              aria-label={t("Filtrar por tipo de notificación")}
            >
              {FILTROS.map((filtro) => (
                <button
                  key={filtro}
                  type="button"
                  className={`filtro-chip${
                    filtroTipo === filtro ? " filtro-chip--activo" : ""
                  }`}
                  aria-pressed={filtroTipo === filtro}
                  onClick={() => setFiltroTipo(filtro)}
                >
                  {t(etiquetaFiltroTipo(filtro))}
                </button>
              ))}
            </div>
            <div className="clientes-cabecera__acciones">
              <Link
                className="boton boton--secundario"
                to="/admin/notificaciones/configuracion"
              >
                {t("Configuración")}
              </Link>
              <Link
                className="boton boton--primario"
                to="/admin/notificaciones/nueva"
              >
                {t("Nueva notificación")}
              </Link>
            </div>
          </div>

          <div className="notificaciones-fechas">
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="notificaciones-desde"
              >
                {t("Desde")}
              </label>
              <input
                id="notificaciones-desde"
                type="date"
                className="campo__control"
                value={fechaDesde}
                onChange={(evento) => setFechaDesde(evento.target.value)}
              />
            </div>
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="notificaciones-hasta"
              >
                {t("Hasta")}
              </label>
              <input
                id="notificaciones-hasta"
                type="date"
                className="campo__control"
                value={fechaHasta}
                onChange={(evento) => setFechaHasta(evento.target.value)}
              />
            </div>
            {(fechaDesde !== "" || fechaHasta !== "") && (
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => {
                  setFechaDesde("");
                  setFechaHasta("");
                }}
              >
                {t("Limpiar fechas")}
              </button>
            )}
          </div>

          {notificaciones.length === 0 && (
            <div className="tarjeta-centro">
              <h2>{t("No hay notificaciones enviadas")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t(
                  "Pulsa «Nueva notificación» para crear la primera.",
                )}
              </p>
            </div>
          )}

          {notificaciones.length > 0 && filtradas.length === 0 && (
            <div className="tarjeta-centro">
              <p className="tarjeta-centro__descripcion">
                {t(
                  "No hay notificaciones que coincidan con los filtros.",
                )}
              </p>
            </div>
          )}

          {filtradas.length > 0 && (
            <ul className="lista-notificaciones">
              {filtradas.map((notificacion) => {
                const lectura = lecturas[notificacion.id];
                const cancelable = esCancelableNotificacion(notificacion);
                const retirable = esRetirableNotificacion(
                  notificacion.estado,
                );
                return (
                  <li
                    key={notificacion.id}
                    className="notificacion"
                  >
                    <div className="notificacion__cabecera">
                      <h3>{notificacion.titulo}</h3>
                      <span
                        className={`etiqueta-notificacion etiqueta-notificacion--${notificacion.estado.toLowerCase()}`}
                      >
                        {t(notificacion.estado)}
                      </span>
                    </div>
                    {notificacion.mensaje.trim() !== "" && (
                      <p className="notificacion__mensaje">
                        {notificacion.mensaje}
                      </p>
                    )}
                    <p className="notificacion__meta">
                      {t(etiquetaTipoNotificacion(notificacion.tipo))} ·{" "}
                      {t(descripcionDestinoNotificacion(notificacion))} ·{" "}
                      {formatearFechaHoraLocal(
                        fechaRelevanteNotificacion(notificacion),
                      )}
                    </p>
                    {lectura && lectura.total > 0 && (
                      <p
                        className={`notificacion__lectura${
                          lectura.leidas >= lectura.total
                            ? " notificacion__lectura--completa"
                            : ""
                        }`}
                      >
                        {t(textoLecturaNotificacion(lectura))}
                      </p>
                    )}
                    {(cancelable || retirable) && (
                      <div className="cliente__acciones">
                        {cancelable && (
                          <button
                            type="button"
                            className="boton boton--advertencia"
                            onClick={() =>
                              abrirConfirmacion("cancelar", notificacion)
                            }
                            disabled={procesando}
                          >
                            {t("Cancelar")}
                          </button>
                        )}
                        {retirable && (
                          <button
                            type="button"
                            className="boton boton--peligro"
                            onClick={() =>
                              abrirConfirmacion("retirar", notificacion)
                            }
                            disabled={procesando}
                          >
                            {t("Eliminar")}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {dialogo && confirmacion && (
        <DialogoConfirmacion
          titulo={dialogo.titulo}
          mensaje={dialogo.mensaje}
          textoConfirmar={dialogo.textoConfirmar}
          textoOcupado={dialogo.textoOcupado}
          peligro
          ocupado={procesando}
          onConfirmar={() => void confirmarAccion()}
          onCancelar={cerrarConfirmacion}
        />
      )}
    </section>
  );
}
