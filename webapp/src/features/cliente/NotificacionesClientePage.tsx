import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoDenuncia } from "../../components/DialogoDenuncia";
import type { MotivoDenuncia } from "../../data/models/denuncia";
import { formatearFechaHoraLocal } from "../../data/models/notificacion";
import type { NotificacionBuzon } from "../../data/models/notificacionCliente";
import {
  activarPushWeb,
  desactivarPushWeb,
  leerTokenPushLocal,
  pushWebConfigurado,
} from "../../data/firebase/pushWeb";
import { crearDenuncia } from "../../data/repositories/denunciaRepository";
import {
  MENSAJE_ACCION_NOTIFICACION_CLIENTE,
  MENSAJE_CARGA_NOTIFICACIONES_CLIENTE,
  eliminarNotificacionCliente,
  listarNotificacionesCliente,
  marcarNotificacionClienteLeida,
} from "../../data/repositories/notificacionClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function NotificacionesClientePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<
    "cargando" | "no-vinculado" | "error" | "datos"
  >(baseDatos ? "cargando" : "error");
  const [notificaciones, setNotificaciones] = useState<
    NotificacionBuzon[]
  >([]);
  const [errorCarga, setErrorCarga] = useState<string | null>(
    baseDatos ? null : MENSAJE_CONFIGURACION,
  );
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [operandoId, setOperandoId] = useState<string | null>(null);
  const [notificacionADenunciar, setNotificacionADenunciar] =
    useState<NotificacionBuzon | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [pushDisponible] = useState(() => pushWebConfigurado());
  const [pushActivo, setPushActivo] = useState(
    () => leerTokenPushLocal() !== null,
  );
  const [operandoPush, setOperandoPush] = useState(false);
  const [mensajePush, setMensajePush] = useState<string | null>(null);

  useEffect(() => {
    if (!usuario || usuario.rol !== "CLIENTE" || !baseDatos) {
      return;
    }
    let cancelado = false;
    void (async () => {
      if (clienteId === null || !negocioId) {
        if (!cancelado) {
          setVista("no-vinculado");
        }
        return;
      }
      const resultado = await listarNotificacionesCliente(
        baseDatos,
        negocioId,
        clienteId,
      ).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_NOTIFICACIONES_CLIENTE,
        notificaciones: [] as NotificacionBuzon[],
      }));
      if (cancelado) {
        return;
      }
      if (!resultado.ok || !resultado.notificaciones) {
        setErrorCarga(
          resultado.mensaje ?? MENSAJE_CARGA_NOTIFICACIONES_CLIENTE,
        );
        setVista("error");
        return;
      }
      setNotificaciones(resultado.notificaciones);
      setVista("datos");
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, recarga]);

  function recargar() {
    setErrorCarga(null);
    setVista("cargando");
    setRecarga((valor) => valor + 1);
  }

  async function activarAvisosPush() {
    if (
      operandoPush ||
      !servicios.disponible ||
      !baseDatos ||
      clienteId === null
    ) {
      return;
    }
    setOperandoPush(true);
    setMensajePush(null);
    try {
      const resultado = await activarPushWeb(
        servicios.app,
        baseDatos,
        servicios.configuracion,
        clienteId,
      );
      if (!resultado.ok) {
        setMensajePush(
          resultado.mensaje ?? "No se han podido activar los avisos push.",
        );
        return;
      }
      setPushActivo(true);
      setMensajePush("Avisos push activados en este navegador.");
    } catch {
      setMensajePush("No se han podido activar los avisos push.");
    } finally {
      setOperandoPush(false);
    }
  }

  async function desactivarAvisosPush() {
    if (
      operandoPush ||
      !baseDatos ||
      clienteId === null
    ) {
      return;
    }
    setOperandoPush(true);
    setMensajePush(null);
    try {
      const resultado = await desactivarPushWeb(baseDatos, clienteId);
      if (!resultado.ok) {
        setMensajePush(
          resultado.mensaje ?? "No se han podido desactivar los avisos push.",
        );
        return;
      }
      setPushActivo(false);
      setMensajePush("Avisos push desactivados en este navegador.");
    } catch {
      setMensajePush("No se han podido desactivar los avisos push.");
    } finally {
      setOperandoPush(false);
    }
  }

  async function marcarLeida(notificacion: NotificacionBuzon) {
    if (operandoId !== null || !baseDatos || notificacion.leida) {
      return;
    }
    setOperandoId(notificacion.id);
    setMensajeError(null);
    try {
      const resultado = await marcarNotificacionClienteLeida(
        baseDatos,
        notificacion.id,
      );
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ?? MENSAJE_ACCION_NOTIFICACION_CLIENTE,
        );
        return;
      }
      setNotificaciones((anteriores) =>
        anteriores.map((elemento) =>
          elemento.id === notificacion.id
            ? {
                ...elemento,
                leida: true,
                fechaLeida: Date.now(),
              }
            : elemento,
        ),
      );
    } catch {
      setMensajeError(MENSAJE_ACCION_NOTIFICACION_CLIENTE);
    } finally {
      setOperandoId(null);
    }
  }

  async function enviarDenunciaNotificacion(
    motivo: MotivoDenuncia,
    descripcion: string | null,
  ) {
    if (
      !baseDatos ||
      !usuario ||
      !negocioId ||
      !notificacionADenunciar
    ) {
      return {
        ok: false,
        mensaje: "No se ha podido enviar la denuncia.",
      };
    }
    const resultado = await crearDenuncia(
      baseDatos,
      negocioId,
      usuario.uid,
      "NOTIFICACION",
      notificacionADenunciar.notificacionId,
      negocioId,
      motivo,
      descripcion,
    );
    if (resultado.ok) {
      setMensajeExito("Denuncia enviada. Gracias por tu colaboración.");
      setMensajeError(null);
    }
    return resultado;
  }

  async function eliminar(notificacion: NotificacionBuzon) {
    if (operandoId !== null || !baseDatos) {
      return;
    }
    setOperandoId(notificacion.id);
    setMensajeError(null);
    try {
      const resultado = await eliminarNotificacionCliente(
        baseDatos,
        notificacion.id,
      );
      if (!resultado.ok) {
        setMensajeError(
          resultado.mensaje ?? MENSAJE_ACCION_NOTIFICACION_CLIENTE,
        );
        return;
      }
      setNotificaciones((anteriores) =>
        anteriores.filter((elemento) => elemento.id !== notificacion.id),
      );
    } catch {
      setMensajeError(MENSAJE_ACCION_NOTIFICACION_CLIENTE);
    } finally {
      setOperandoId(null);
    }
  }

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-notificaciones-cliente"
        aria-labelledby="titulo-notificaciones-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-notificaciones-cliente">{t("Notificaciones")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar tus notificaciones.")}
        </div>
      </section>
    );
  }

  const noLeidas = notificaciones.filter(
    (notificacion) => !notificacion.leida,
  ).length;

  return (
    <section
      className="pagina-centro pagina-notificaciones-cliente"
      aria-labelledby="titulo-notificaciones-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-notificaciones-cliente">{t("Notificaciones")}</h1>
        <p>
          {t(
            "Consulta tus avisos y marca como leídos los que ya hayas visto.",
          )}
        </p>
      </header>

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

      {vista === "cargando" && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando notificaciones…")}
          </p>
        </div>
      )}

      {vista === "no-vinculado" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para recibir notificaciones.",
            )}
          </p>
        </div>
      )}

      {vista === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCarga ?? MENSAJE_CARGA_NOTIFICACIONES_CLIENTE)}
          </div>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={recargar}
            >
              {t("Reintentar")}
            </button>
          </div>
        </div>
      )}

      {clienteId !== null && (
        <div className="tarjeta-centro">
          <h2>{t("Avisos push en este navegador")}</h2>
          {!pushDisponible ? (
            <p className="tarjeta-centro__descripcion">
              {t(
                "Los avisos push web no están configurados. El buzón sigue funcionando normalmente.",
              )}
            </p>
          ) : (
            <p className="tarjeta-centro__descripcion">
              {pushActivo
                ? t("Este navegador recibirá avisos push del centro.")
                : t(
                    "Activa los avisos push para recibir avisos en este navegador.",
                  )}
            </p>
          )}
          {mensajePush && (
            <div className="alerta alerta--aviso" role="status">
              {t(mensajePush)}
            </div>
          )}
          {pushDisponible && (
            <div className="acciones-formulario">
              {pushActivo ? (
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => void desactivarAvisosPush()}
                  disabled={operandoPush}
                >
                  {operandoPush
                    ? t("Actualizando…")
                    : t("Desactivar avisos push")}
                </button>
              ) : (
                <button
                  type="button"
                  className="boton boton--primario"
                  onClick={() => void activarAvisosPush()}
                  disabled={operandoPush}
                >
                  {operandoPush
                    ? t("Activando…")
                    : t("Activar avisos push")}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {vista === "datos" && (
        <>
          {notificaciones.length === 0 ? (
            <div className="tarjeta-centro">
              <h2>{t("No tienes notificaciones")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t(
                  "Cuando tu centro te envíe un aviso aparecerá aquí.",
                )}
              </p>
            </div>
          ) : (
            <>
              <p className="tarjeta-centro__descripcion">
                {noLeidas === 0
                  ? t("Todas tus notificaciones están leídas.")
                  : noLeidas === 1
                    ? t("1 notificación sin leer.")
                    : t("{cantidad} notificaciones sin leer.", {
                        cantidad: noLeidas,
                      })}
              </p>
              <ul className="lista-notificaciones-cliente">
                {notificaciones.map((notificacion) => (
                  <li
                    key={notificacion.id}
                    className={`notificacion-cliente${
                      notificacion.leida
                        ? ""
                        : " notificacion-cliente--no-leida"
                    }`}
                  >
                    <div className="notificacion-cliente__cabecera">
                      <h3>{notificacion.titulo}</h3>
                      {!notificacion.leida && (
                        <span className="etiqueta-no-leida">
                          {t("Sin leer")}
                        </span>
                      )}
                    </div>
                    <p className="notificacion-cliente__mensaje">
                      {notificacion.mensaje}
                    </p>
                    <p className="notificacion-cliente__fecha">
                      {formatearFechaHoraLocal(notificacion.fechaEnvio)}
                    </p>
                    <div className="cliente__acciones">
                      {!notificacion.leida && (
                        <button
                          type="button"
                          className="boton boton--primario"
                          onClick={() => void marcarLeida(notificacion)}
                          disabled={operandoId !== null}
                        >
                          {operandoId === notificacion.id
                            ? t("Marcando…")
                            : t("Marcar como leída")}
                        </button>
                      )}
                      {notificacion.origen === "MANUAL" && (
                        <button
                          type="button"
                          className="boton boton--secundario"
                          onClick={() => {
                            setMensajeExito(null);
                            setMensajeError(null);
                            setNotificacionADenunciar(notificacion);
                          }}
                          disabled={operandoId !== null}
                        >
                          {t("Denunciar")}
                        </button>
                      )}
                      <button
                        type="button"
                        className="boton boton--peligro"
                        onClick={() => void eliminar(notificacion)}
                        disabled={operandoId !== null}
                      >
                        {t("Eliminar")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {notificacionADenunciar && (
        <DialogoDenuncia
          titulo="Denunciar notificación"
          onCerrar={() => setNotificacionADenunciar(null)}
          onEnviar={enviarDenunciaNotificacion}
        />
      )}
    </section>
  );
}
