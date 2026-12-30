import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  configuracionPorDefecto,
  type ConfiguracionNotificaciones,
} from "../../data/models/notificacion";
import {
  MENSAJE_CONFIG_NOTIFICACIONES,
  guardarConfiguracion,
  obtenerConfiguracion,
} from "../../data/repositories/notificacionRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function ConfiguracionNotificacionesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [configuracion, setConfiguracion] =
    useState<ConfiguracionNotificaciones>(configuracionPorDefecto);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void obtenerConfiguracion(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultado.ok && resultado.configuracion) {
        setConfiguracion(resultado.configuracion);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CONFIG_NOTIFICACIONES);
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

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function cambiar(
    cambio: Partial<ConfiguracionNotificaciones>,
  ) {
    setConfiguracion((anterior) => ({ ...anterior, ...cambio }));
    setMensajeError(null);
    setMensajeExito(null);
  }

  async function manejarGuardar() {
    if (guardando || !baseDatos || !negocioId) {
      return;
    }
    setGuardando(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await guardarConfiguracion(
        baseDatos,
        negocioId,
        configuracion,
      );
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ?? MENSAJE_CONFIG_NOTIFICACIONES,
        );
        return;
      }
      setMensajeExito("Configuración guardada correctamente.");
    } catch {
      setMensajeError(MENSAJE_CONFIG_NOTIFICACIONES);
    } finally {
      setGuardando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-notificaciones"
        aria-labelledby="titulo-config-notificaciones"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-config-notificaciones">
            {t("Configuración de notificaciones")}
          </h1>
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
      aria-labelledby="titulo-config-notificaciones"
    >
      <Link className="enlace-volver" to="/admin/notificaciones">
        {t("← Volver a notificaciones")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Notificaciones")}</p>
        <h1 id="titulo-config-notificaciones">
          {t("Configuración de notificaciones")}
        </h1>
        <p>
          {t(
            "Activa o desactiva los avisos automáticos preconfigurados del centro.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Primero debes crear tu centro para configurar las notificaciones.",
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
            {t("Cargando configuración…")}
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
        <div className="tarjeta-centro">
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

          <div className="config-notificaciones">
            <label className="config-notificacion">
              <span>
                <strong>{t("Notificaciones de morosidad")}</strong>
                <small>
                  {t(
                    "Aviso al cliente cuando entra en morosidad por fecha.",
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                className="interruptor"
                checked={configuracion.morosidadActiva}
                onChange={(evento) =>
                  cambiar({ morosidadActiva: evento.target.checked })
                }
                disabled={guardando}
              />
            </label>

            <label className="config-notificacion">
              <span>
                <strong>{t("Recordatorio de morosidad")}</strong>
                <small>
                  {t(
                    "Aviso cada 24 horas mientras siga en morosidad por fecha.",
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                className="interruptor"
                checked={configuracion.recordatorioHoras > 0}
                onChange={(evento) =>
                  cambiar({
                    recordatorioHoras: evento.target.checked ? 24 : 0,
                  })
                }
                disabled={guardando}
              />
            </label>

            <label className="config-notificacion">
              <span>
                <strong>{t("Baja confirmada")}</strong>
                <small>
                  {t("Aviso al cliente cuando se confirma su baja.")}
                </small>
              </span>
              <input
                type="checkbox"
                className="interruptor"
                checked={configuracion.bajaConfirmadaActiva}
                onChange={(evento) =>
                  cambiar({
                    bajaConfirmadaActiva: evento.target.checked,
                  })
                }
                disabled={guardando}
              />
            </label>

            <label className="config-notificacion">
              <span>
                <strong>{t("Baja rechazada")}</strong>
                <small>
                  {t(
                    "Aviso al cliente cuando se rechaza su solicitud de baja.",
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                className="interruptor"
                checked={configuracion.bajaRechazadaActiva}
                onChange={(evento) =>
                  cambiar({
                    bajaRechazadaActiva: evento.target.checked,
                  })
                }
                disabled={guardando}
              />
            </label>

            <label className="config-notificacion">
              <span>
                <strong>{t("Cambio de horario")}</strong>
                <small>
                  {t(
                    "Aviso al cliente cuando cambia el horario del centro.",
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                className="interruptor"
                checked={configuracion.cambioHorarioActiva}
                onChange={(evento) =>
                  cambiar({
                    cambioHorarioActiva: evento.target.checked,
                  })
                }
                disabled={guardando}
              />
            </label>
          </div>

          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => void manejarGuardar()}
              disabled={guardando}
              aria-busy={guardando}
            >
              {guardando
                ? t("Guardando…")
                : t("Guardar configuración")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
