import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import type { Actividad } from "../../data/models/actividad";
import { formatearFechaLocal, inicioDeHoy } from "../../data/models/fecha";
import {
  compararSesiones,
  type DatosEdicionSesion,
  type DatosProgramacion,
  type Sesion,
} from "../../data/models/sesion";
import {
  MENSAJE_CARGA_ACTIVIDADES,
  listarActividades,
} from "../../data/repositories/actividadRepository";
import {
  MENSAJE_ACTUALIZAR_SESION,
  MENSAJE_CARGA_SESIONES,
  MENSAJE_GENERAR_SESIONES,
  actualizarSesion,
  contarReservasSesion,
  generarSesionesActividad,
  listarSesionesActividad,
} from "../../data/repositories/sesionRepository";
import { EditarSesionForm } from "./EditarSesionForm";
import { ProgramarSesionesForm } from "./ProgramarSesionesForm";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function SesionesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const [parametros] = useSearchParams();

  const [servicioId, setServicioId] = useState<number | null>(() => {
    const valor = Number(parametros.get("servicio"));
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  });

  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [cargandoActividades, setCargandoActividades] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorActividades, setErrorActividades] = useState<string | null>(
    null,
  );
  const [reintentoActividades, setReintentoActividades] = useState(0);

  const [sesiones, setSesiones] = useState<Sesion[]>([]);
  const [cargandoSesiones, setCargandoSesiones] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorSesiones, setErrorSesiones] = useState<string | null>(null);
  const [reintentoSesiones, setReintentoSesiones] = useState(0);

  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [generando, setGenerando] = useState(false);

  const [sesionEditar, setSesionEditar] = useState<Sesion | null>(null);
  const [inscritosEdicion, setInscritosEdicion] = useState(0);
  const [cargandoInscritos, setCargandoInscritos] = useState(false);
  const [guardandoSesion, setGuardandoSesion] = useState(false);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }

    let cancelado = false;
    void listarActividades(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargandoActividades(false);
      const lista = resultado.actividades;
      if (resultado.ok && lista) {
        setActividades(lista);
        setErrorActividades(null);
        setServicioId((actual) => {
          if (
            actual !== null &&
            lista.some((actividad) => actividad.idServicio === actual)
          ) {
            return actual;
          }
          return lista[0]?.idServicio ?? null;
        });
        return;
      }
      setErrorActividades(resultado.mensaje ?? MENSAJE_CARGA_ACTIVIDADES);
    });

    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintentoActividades]);

  useEffect(() => {
    if (
      !esAdmin ||
      negocioId === null ||
      !baseDatos ||
      servicioId === null
    ) {
      return;
    }

    let cancelado = false;
    void listarSesionesActividad(
      baseDatos,
      negocioId,
      servicioId,
    ).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargandoSesiones(false);
      if (resultado.ok && resultado.sesiones) {
        setSesiones(resultado.sesiones);
        setErrorSesiones(null);
        return;
      }
      setErrorSesiones(resultado.mensaje ?? MENSAJE_CARGA_SESIONES);
    });

    return () => {
      cancelado = true;
    };
  }, [
    esAdmin,
    negocioId,
    baseDatos,
    servicioId,
    reintentoSesiones,
  ]);

  const idSesionEditando = sesionEditar?.idSesion ?? null;

  useEffect(() => {
    if (
      idSesionEditando === null ||
      negocioId === null ||
      !baseDatos
    ) {
      return;
    }
    let cancelado = false;
    void contarReservasSesion(baseDatos, negocioId, idSesionEditando)
      .then((cantidad) => {
        if (cancelado) {
          return;
        }
        setCargandoInscritos(false);
        if (cantidad !== null) {
          setInscritosEdicion(cantidad);
        }
      })
      .catch(() => {
        if (!cancelado) {
          setCargandoInscritos(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [idSesionEditando, negocioId, baseDatos]);

  const actividadSeleccionada =
    actividades.find(
      (actividad) => actividad.idServicio === servicioId,
    ) ?? null;
  const errorActividadesVisible =
    errorActividades ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  function limpiarMensajes() {
    setMensajeError(null);
    setMensajeExito(null);
  }

  function manejarReintentoActividades() {
    setErrorActividades(null);
    setCargandoActividades(true);
    setReintentoActividades((valor) => valor + 1);
  }

  function manejarReintentoSesiones() {
    setErrorSesiones(null);
    setCargandoSesiones(true);
    setReintentoSesiones((valor) => valor + 1);
  }

  function seleccionarActividad(valor: string) {
    const id = Number(valor);
    if (!Number.isInteger(id)) {
      return;
    }
    limpiarMensajes();
    setServicioId(id);
    setSesiones([]);
    setErrorSesiones(null);
    setCargandoSesiones(true);
    setSesionEditar(null);
    setCargandoInscritos(false);
  }

  async function manejarGenerar(datos: DatosProgramacion) {
    if (
      generando ||
      !baseDatos ||
      !negocioId ||
      !actividadSeleccionada
    ) {
      return;
    }
    limpiarMensajes();
    setGenerando(true);
    try {
      const resultado = await generarSesionesActividad(
        baseDatos,
        negocioId,
        actividadSeleccionada,
        datos,
      );
      if (!resultado.ok || !resultado.sesiones) {
        setMensajeError(resultado.mensaje ?? MENSAJE_GENERAR_SESIONES);
        setErrorSesiones(null);
        setCargandoSesiones(true);
        setReintentoSesiones((valor) => valor + 1);
        return;
      }
      const nuevas = resultado.sesiones;
      const inicio = inicioDeHoy();
      setSesiones((anteriores) =>
        [
          ...anteriores.filter((sesion) => sesion.fecha < inicio),
          ...nuevas,
        ].sort(compararSesiones),
      );
      setSesionEditar(null);
      setMensajeExito(
        nuevas.length === 1
          ? t("Se han generado 1 sesión correctamente.")
          : t("Se han generado {cantidad} sesiones correctamente.", {
              cantidad: nuevas.length,
            }),
      );
    } catch {
      setMensajeError(MENSAJE_GENERAR_SESIONES);
      setErrorSesiones(null);
      setCargandoSesiones(true);
      setReintentoSesiones((valor) => valor + 1);
    } finally {
      setGenerando(false);
    }
  }

  function abrirEdicion(sesion: Sesion) {
    if (!actividadSeleccionada?.activo) {
      return;
    }
    limpiarMensajes();
    setSesionEditar(sesion);
    setInscritosEdicion(
      Math.max(0, sesion.capacidad - sesion.plazasDisponibles),
    );
    setCargandoInscritos(true);
  }

  function cerrarEdicion() {
    setSesionEditar(null);
    setCargandoInscritos(false);
  }

  async function manejarGuardarSesion(datos: DatosEdicionSesion) {
    if (
      guardandoSesion ||
      !baseDatos ||
      !negocioId ||
      !sesionEditar
    ) {
      return;
    }
    limpiarMensajes();
    setGuardandoSesion(true);
    try {
      const resultado = await actualizarSesion(
        baseDatos,
        negocioId,
        sesionEditar,
        datos,
      );
      const actualizada = resultado.sesion;
      if (!resultado.ok || !actualizada) {
        setMensajeError(resultado.mensaje ?? MENSAJE_ACTUALIZAR_SESION);
        return;
      }
      setSesiones((anteriores) =>
        anteriores
          .map((sesion) =>
            sesion.idSesion === actualizada.idSesion
              ? actualizada
              : sesion,
          )
          .sort(compararSesiones),
      );
      setSesionEditar(null);
      setMensajeExito("Sesión actualizada correctamente.");
    } catch {
      setMensajeError(MENSAJE_ACTUALIZAR_SESION);
    } finally {
      setGuardandoSesion(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section className="pagina-centro pagina-sesiones" aria-labelledby="titulo-sesiones">
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-sesiones">{t("Sesiones")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las sesiones.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-sesiones"
      aria-labelledby="titulo-sesiones"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-sesiones">{t("Sesiones")}</h1>
        <p>
          {t(
            "Programa las sesiones de tus actividades y edita las existentes.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes gestionar sesiones todavía. Primero debes crear tu centro para poder programar actividades y sesiones.",
            )}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null && cargandoActividades && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando actividades…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargandoActividades && errorActividadesVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorActividadesVisible)}
          </div>
          {baseDatos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={manejarReintentoActividades}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {negocioId !== null &&
        !cargandoActividades &&
        !errorActividadesVisible && (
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

            {actividades.length === 0 && (
              <div className="tarjeta-centro">
                <h2>{t("Todavía no hay actividades")}</h2>
                <p className="tarjeta-centro__descripcion">
                  {t("Crea una actividad para poder programar sus sesiones.")}
                </p>
                <div className="acciones-formulario">
                  <Link
                    className="boton boton--primario"
                    to="/admin/actividades"
                  >
                    {t("Ir a Actividades")}
                  </Link>
                </div>
              </div>
            )}

            {actividades.length > 0 && (
              <>
                <div className="tarjeta-centro">
                  <div className="campo">
                    <label
                      className="campo__etiqueta"
                      htmlFor="sesiones-actividad"
                    >
                      {t("Actividad")}
                    </label>
                    <select
                      id="sesiones-actividad"
                      name="actividad"
                      className="campo__control"
                      value={servicioId ?? ""}
                      onChange={(evento) =>
                        seleccionarActividad(evento.target.value)
                      }
                      disabled={generando || guardandoSesion}
                    >
                      {actividades.map((actividad) => (
                        <option
                          key={actividad.idServicio}
                          value={actividad.idServicio}
                        >
                          {actividad.nombre}
                          {actividad.activo ? "" : t(" (de baja)")}
                        </option>
                      ))}
                    </select>
                  </div>
                  {actividadSeleccionada && (
                    <p className="tarjeta-centro__descripcion">
                      {actividadSeleccionada.descripcion ||
                        t("Sin descripción.")}{" "}
                      ·{" "}
                      {actividadSeleccionada.activo
                        ? t("Actividad activa.")
                        : t("Actividad de baja.")}
                    </p>
                  )}
                </div>

                {actividadSeleccionada && !actividadSeleccionada.activo && (
                  <div className="alerta alerta--aviso" role="status">
                    {t(
                      "La actividad está de baja: no se pueden programar ni editar sesiones. Puedes consultar las sesiones existentes.",
                    )}
                  </div>
                )}

                {actividadSeleccionada?.activo && (
                  <ProgramarSesionesForm
                    key={actividadSeleccionada.idServicio}
                    generando={generando}
                    onGenerar={manejarGenerar}
                  />
                )}

                {sesionEditar && (
                  <EditarSesionForm
                    key={sesionEditar.idSesion}
                    sesion={sesionEditar}
                    inscritos={inscritosEdicion}
                    cargandoInscritos={cargandoInscritos}
                    guardando={guardandoSesion}
                    onGuardar={manejarGuardarSesion}
                    onCancelar={cerrarEdicion}
                  />
                )}

                <section
                  className="tarjeta-centro"
                  aria-labelledby="titulo-sesiones-programadas"
                >
                  <h2 id="titulo-sesiones-programadas">
                    {t("Sesiones programadas")}
                  </h2>

                  {cargandoSesiones && (
                    <p className="centro-cargando" role="status">
                      <span className="cargador" aria-hidden="true" />
                      {t("Cargando sesiones…")}
                    </p>
                  )}

                  {!cargandoSesiones && errorSesiones && (
                    <>
                      <div className="alerta alerta--error" role="alert">
                        {t(errorSesiones)}
                      </div>
                      <div className="acciones-formulario">
                        <button
                          type="button"
                          className="boton boton--primario"
                          onClick={manejarReintentoSesiones}
                        >
                          Reintentar
                        </button>
                      </div>
                    </>
                  )}

                  {!cargandoSesiones &&
                    !errorSesiones &&
                    sesiones.length === 0 && (
                      <p className="tarjeta-centro__descripcion">
                        {t(
                          "No hay sesiones programadas para esta actividad.",
                        )}
                      </p>
                    )}

                  {!cargandoSesiones &&
                    !errorSesiones &&
                    sesiones.length > 0 && (
                      <ul className="lista-sesiones">
                        {sesiones.map((sesion) => (
                          <li key={sesion.idSesion} className="sesion">
                            <div className="sesion__cabecera">
                              <h3>
                                {formatearFechaLocal(sesion.fecha)} ·{" "}
                                {sesion.hora}
                              </h3>
                              <span className="sesion__duracion">
                                {t("{minutos} min", {
                                  minutos: sesion.duracionMinutos,
                                })}
                              </span>
                            </div>
                            <p className="sesion__meta">
                              {t("Plazas: {disponibles}/{capacidad}", {
                                disponibles: sesion.plazasDisponibles,
                                capacidad: sesion.capacidad,
                              })}
                              {sesion.horaDesdeReserva
                                ? t(" · Apertura {hora}", {
                                    hora: sesion.horaDesdeReserva,
                                  })
                                : t(" · Abierta desde el inicio")}
                            </p>
                            <div className="sesion__acciones">
                              <Link
                                className="boton boton--secundario"
                                to={`/admin/reservas?servicio=${
                                  actividadSeleccionada?.idServicio ?? ""
                                }&sesion=${sesion.idSesion}`}
                              >
                                {t("Ver reservas")}
                              </Link>
                              {actividadSeleccionada?.activo && (
                                <button
                                  type="button"
                                  className="boton boton--secundario"
                                  onClick={() => abrirEdicion(sesion)}
                                  disabled={guardandoSesion || generando}
                                >
                                  {t("Ver / editar")}
                                </button>
                              )}
                            </div>
                            {!actividadSeleccionada?.activo && (
                              <p className="sesion__meta">
                                {t(
                                  "Actividad de baja: edición no disponible.",
                                )}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                </section>
              </>
            )}
          </>
        )}
    </section>
  );
}
