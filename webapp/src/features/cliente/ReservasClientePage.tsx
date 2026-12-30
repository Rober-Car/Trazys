import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import { formatearFechaLocal, inicioDeHoy } from "../../data/models/fecha";
import {
  construirSesionesVisiblesCliente,
  type SesionCliente,
  type SesionVisibleCliente,
} from "../../data/models/reservaCliente";
import {
  MENSAJE_CARGA_RESERVA_CLIENTE,
  MENSAJE_CANCELAR_CLIENTE,
  MENSAJE_RESERVAR_CLIENTE,
  cancelarReservaSesion,
  listarReservasCliente,
  listarServiciosContratadosCliente,
  listarSesionesServicioCliente,
  reservarSesion,
} from "../../data/repositories/reservaClienteRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

type VistaReservas =
  | "cargando"
  | "no-vinculado"
  | "no-activo"
  | "sin-servicios"
  | "sin-sesiones"
  | "error"
  | "lista";

export function ReservasClientePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<VistaReservas>(
    baseDatos ? "cargando" : "error",
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(
    baseDatos ? null : MENSAJE_CONFIGURACION,
  );
  const [sesiones, setSesiones] = useState<SesionVisibleCliente[]>([]);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [operandoId, setOperandoId] = useState<number | null>(null);
  const [sesionCancelar, setSesionCancelar] =
    useState<SesionVisibleCliente | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!usuario || usuario.rol !== "CLIENTE" || !baseDatos) {
      return;
    }
    let cancelado = false;
    void (async () => {
      try {
        if (clienteId === null || !negocioId) {
          if (!cancelado) {
            setVista("no-vinculado");
          }
          return;
        }
        const resultadoPerfil = await obtenerPerfilCliente(
          baseDatos,
          usuario.uid,
          clienteId,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoPerfil.ok) {
          setErrorCarga(
            resultadoPerfil.mensaje ?? MENSAJE_CARGA_RESERVA_CLIENTE,
          );
          setVista("error");
          return;
        }
        const perfil = resultadoPerfil.perfil;
        if (!perfil || !perfil.vinculado) {
          setVista("no-vinculado");
          return;
        }
        if (perfil.estado !== "ACTIVO") {
          setVista("no-activo");
          return;
        }
        if (perfil.serviciosContratados.length === 0) {
          setVista("sin-servicios");
          return;
        }
        const resultadoServicios = await listarServiciosContratadosCliente(
          baseDatos,
          negocioId,
          perfil.serviciosContratados,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoServicios.ok) {
          setErrorCarga(
            resultadoServicios.mensaje ?? MENSAJE_CARGA_RESERVA_CLIENTE,
          );
          setVista("error");
          return;
        }
        const actividades = resultadoServicios.servicios ?? [];
        if (actividades.length === 0) {
          setVista("sin-servicios");
          return;
        }
        const resultadoReservas = await listarReservasCliente(
          baseDatos,
          negocioId,
          clienteId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoReservas.ok) {
          setErrorCarga(
            resultadoReservas.mensaje ?? MENSAJE_CARGA_RESERVA_CLIENTE,
          );
          setVista("error");
          return;
        }
        const sesionesCargadas: Array<{
          sesion: SesionCliente;
          nombreServicio: string;
        }> = [];
        for (const actividad of actividades) {
          const resultadoSesiones = await listarSesionesServicioCliente(
            baseDatos,
            negocioId,
            actividad.idServicio,
          );
          if (cancelado) {
            return;
          }
          if (!resultadoSesiones.ok) {
            setErrorCarga(
              resultadoSesiones.mensaje ?? MENSAJE_CARGA_RESERVA_CLIENTE,
            );
            setVista("error");
            return;
          }
          for (const sesion of resultadoSesiones.sesiones ?? []) {
            sesionesCargadas.push({
              sesion,
              nombreServicio: actividad.nombre,
            });
          }
        }
        if (cancelado) {
          return;
        }
        const visibles = construirSesionesVisiblesCliente(
          sesionesCargadas,
          resultadoReservas.reservas ?? [],
        );
        setSesiones(visibles);
        setVista(visibles.length === 0 ? "sin-sesiones" : "lista");
      } catch {
        if (!cancelado) {
          setErrorCarga(MENSAJE_CARGA_RESERVA_CLIENTE);
          setVista("error");
        }
      }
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

  async function manejarReservar(sesion: SesionVisibleCliente) {
    if (operandoId !== null || !servicios.disponible) {
      return;
    }
    setOperandoId(sesion.idSesion);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await reservarSesion(
        servicios.app,
        sesion.idSesion,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_RESERVAR_CLIENTE);
        return;
      }
      setMensajeExito("Reserva realizada correctamente.");
      recargar();
    } catch {
      setMensajeError(MENSAJE_RESERVAR_CLIENTE);
    } finally {
      setOperandoId(null);
    }
  }

  async function confirmarCancelacion() {
    if (operandoId !== null || !servicios.disponible || !sesionCancelar) {
      return;
    }
    const sesion = sesionCancelar;
    setOperandoId(sesion.idSesion);
    setSesionCancelar(null);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await cancelarReservaSesion(
        servicios.app,
        sesion.idSesion,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_CANCELAR_CLIENTE);
        return;
      }
      setMensajeExito("Reserva cancelada correctamente.");
      recargar();
    } catch {
      setMensajeError(MENSAJE_CANCELAR_CLIENTE);
    } finally {
      setOperandoId(null);
    }
  }

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-reservas-cliente"
        aria-labelledby="titulo-reservas-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-reservas-cliente">{t("Reservas")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar las reservas.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-reservas-cliente"
      aria-labelledby="titulo-reservas-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-reservas-cliente">{t("Reservas")}</h1>
        <p>
          {t(
            "Sesiones de hoy de tus actividades contratadas. Reserva o cancela tu plaza.",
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
            {t("Cargando reservas…")}
          </p>
        </div>
      )}

      {vista === "no-vinculado" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para reservar sesiones.",
            )}
          </p>
        </div>
      )}

      {vista === "no-activo" && (
        <div className="tarjeta-centro">
          <h2>{t("Cuenta no activa")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Tu cuenta no está activa; consulta con la administración de tu centro.",
            )}
          </p>
        </div>
      )}

      {vista === "sin-servicios" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin actividades contratadas")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No tienes actividades activas contratadas en este momento.",
            )}
          </p>
        </div>
      )}

      {vista === "sin-sesiones" && (
        <div className="tarjeta-centro">
          <h2>{t("No hay sesiones para hoy")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No hay sesiones programadas para hoy en tus actividades contratadas.",
            )}
          </p>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={recargar}
            >
              {t("Actualizar")}
            </button>
          </div>
        </div>
      )}

      {vista === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCarga ?? MENSAJE_CARGA_RESERVA_CLIENTE)}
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

      {vista === "lista" && (
        <>
          <p className="tarjeta-centro__descripcion">
            {t("Hoy, {fecha}", {
              fecha: formatearFechaLocal(inicioDeHoy()),
            })}
          </p>
          <ul className="lista-reservas-cliente">
            {sesiones.map((sesion) => {
              const operando = operandoId === sesion.idSesion;
              return (
                <li
                  key={sesion.idSesion}
                  className={`reserva-cliente${
                    sesion.reservada
                      ? " reserva-cliente--reservada"
                      : ""
                  }`}
                >
                  <div className="reserva-cliente__cabecera">
                    <div>
                      <h3>{sesion.nombreServicio}</h3>
                      <p className="reserva-cliente__meta">
                        {sesion.hora} ·{" "}
                        {t("{minutos} min", {
                          minutos: sesion.duracionMinutos,
                        })}
                      </p>
                    </div>
                    {sesion.reservada && (
                      <span className="etiqueta-reserva">
                        {t("Reservada")}
                      </span>
                    )}
                  </div>

                  {sesion.estado === "COMPLETA" ? (
                    <p className="reserva-cliente__completa">
                      {t("Completa")}
                    </p>
                  ) : (
                    <p className="reserva-cliente__meta">
                      {Math.max(0, sesion.plazasDisponibles) === 1
                        ? t("1 plaza disponible")
                        : t("{cantidad} plazas disponibles", {
                            cantidad: Math.max(
                              0,
                              sesion.plazasDisponibles,
                            ),
                          })}
                    </p>
                  )}

                  <div className="cliente__acciones">
                    {sesion.reservada ? (
                      <>
                        <Link
                          className="boton boton--secundario"
                          to={`/cliente/reservas/asistentes/${sesion.idSesion}`}
                        >
                          {t("Ver asistentes")}
                        </Link>
                        <button
                          type="button"
                          className="boton boton--peligro"
                          onClick={() => setSesionCancelar(sesion)}
                          disabled={operandoId !== null}
                        >
                          {operando
                            ? t("Cancelando…")
                            : t("Cancelar reserva")}
                        </button>
                      </>
                    ) : sesion.estado === "COMPLETA" ? null : sesion.reservable ? (
                      <button
                        type="button"
                        className="boton boton--primario"
                        onClick={() => void manejarReservar(sesion)}
                        disabled={operandoId !== null}
                      >
                        {operando ? t("Reservando…") : t("Reservar")}
                      </button>
                    ) : (
                      <>
                        <p className="reserva-cliente__meta">
                          {t("Las reservas se abren a las {hora}", {
                            hora: sesion.horaDesdeReserva ?? "",
                          })}
                        </p>
                        <button
                          type="button"
                          className="boton boton--primario"
                          disabled
                        >
                          {t("Reservar")}
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {sesionCancelar && (
        <DialogoConfirmacion
          titulo="Cancelar reserva"
          mensaje={t(
            "¿Seguro que quieres cancelar tu reserva de «{servicio}» a las {hora}?",
            {
              servicio: sesionCancelar.nombreServicio,
              hora: sesionCancelar.hora ?? "",
            },
          )}
          textoConfirmar="Cancelar reserva"
          textoOcupado="Cancelando…"
          peligro
          ocupado={operandoId !== null}
          onConfirmar={() => void confirmarCancelacion()}
          onCancelar={() => setSesionCancelar(null)}
        />
      )}
    </section>
  );
}
