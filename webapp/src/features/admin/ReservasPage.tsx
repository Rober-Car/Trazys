import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import type { Actividad } from "../../data/models/actividad";
import {
  etiquetaEstadoCliente,
  inicialesCliente,
  nombreCompletoCliente,
} from "../../data/models/cliente";
import { formatearFechaLocal } from "../../data/models/fecha";
import type { ReservaCliente } from "../../data/models/reserva";
import type { Sesion } from "../../data/models/sesion";
import {
  MENSAJE_CARGA_ACTIVIDADES,
  listarActividades,
} from "../../data/repositories/actividadRepository";
import {
  MENSAJE_CARGA_RESERVAS,
  listarReservasSesion,
} from "../../data/repositories/reservaRepository";
import {
  MENSAJE_CARGA_SESIONES,
  listarSesionesActividad,
} from "../../data/repositories/sesionRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

function idPositivo(valor: string | null): number | null {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export function ReservasPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const [parametros] = useSearchParams();

  const [servicioId, setServicioId] = useState<number | null>(() =>
    idPositivo(parametros.get("servicio")),
  );
  const [sesionId, setSesionId] = useState<number | null>(() =>
    idPositivo(parametros.get("sesion")),
  );

  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [cargandoActividades, setCargandoActividades] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorActividades, setErrorActividades] = useState<string | null>(
    null,
  );
  const [reintentoActividades, setReintentoActividades] = useState(0);

  const [sesiones, setSesiones] = useState<Sesion[]>([]);
  const [cargandoSesiones, setCargandoSesiones] = useState(false);
  const [errorSesiones, setErrorSesiones] = useState<string | null>(null);
  const [reintentoSesiones, setReintentoSesiones] = useState(0);

  const [reservas, setReservas] = useState<ReservaCliente[]>([]);
  const [cargandoReservas, setCargandoReservas] = useState(false);
  const [sesionReservasCargada, setSesionReservasCargada] = useState<
    number | null
  >(null);
  const [errorReservas, setErrorReservas] = useState<string | null>(null);
  const [reintentoReservas, setReintentoReservas] = useState(0);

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
      const lista = resultado.sesiones;
      if (resultado.ok && lista) {
        setSesiones(lista);
        setErrorSesiones(null);
        setSesionId((actual) => {
          if (
            actual !== null &&
            lista.some((sesion) => sesion.idSesion === actual)
          ) {
            return actual;
          }
          return lista[0]?.idSesion ?? null;
        });
        return;
      }
      setSesiones([]);
      setSesionId(null);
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

  useEffect(() => {
    if (
      !esAdmin ||
      negocioId === null ||
      !baseDatos ||
      sesionId === null
    ) {
      return;
    }

    let cancelado = false;
    void listarReservasSesion(baseDatos, negocioId, sesionId).then(
      (resultado) => {
        if (cancelado) {
          return;
        }
        setCargandoReservas(false);
        setSesionReservasCargada(sesionId);
        if (resultado.ok && resultado.reservas) {
          setReservas(resultado.reservas);
          setErrorReservas(null);
          return;
        }
        setErrorReservas(resultado.mensaje ?? MENSAJE_CARGA_RESERVAS);
      },
    );

    return () => {
      cancelado = true;
    };
  }, [
    esAdmin,
    negocioId,
    baseDatos,
    sesionId,
    reintentoReservas,
  ]);

  const actividadSeleccionada =
    actividades.find(
      (actividad) => actividad.idServicio === servicioId,
    ) ?? null;
  const sesionSeleccionada =
    sesiones.find((sesion) => sesion.idSesion === sesionId) ?? null;
  const mostrandoCargaReservas =
    cargandoReservas ||
    (sesionId !== null && sesionReservasCargada !== sesionId);
  const errorActividadesVisible =
    errorActividades ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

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

  function manejarReintentoReservas() {
    setErrorReservas(null);
    setCargandoReservas(true);
    setReintentoReservas((valor) => valor + 1);
  }

  function seleccionarActividad(valor: string) {
    const id = Number(valor);
    if (!Number.isInteger(id) || id <= 0) {
      return;
    }
    setServicioId(id);
    setSesiones([]);
    setSesionId(null);
    setReservas([]);
    setSesionReservasCargada(null);
    setErrorSesiones(null);
    setErrorReservas(null);
    setCargandoSesiones(true);
    setCargandoReservas(false);
  }

  function seleccionarSesion(valor: string) {
    const id = Number(valor);
    if (!Number.isInteger(id) || id <= 0) {
      return;
    }
    setSesionId(id);
    setReservas([]);
    setSesionReservasCargada(null);
    setErrorReservas(null);
    setCargandoReservas(true);
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-reservas"
        aria-labelledby="titulo-reservas"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-reservas">{t("Reservas")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar las reservas.")}
        </div>
      </section>
    );
  }

  const plazasDisponibles = sesionSeleccionada
    ? Math.max(0, sesionSeleccionada.capacidad - reservas.length)
    : 0;
  const textoPlazas =
    plazasDisponibles === 1
      ? t("1 plaza disponible")
      : t("{cantidad} plazas disponibles", {
          cantidad: plazasDisponibles,
        });
  const textoReservadas =
    reservas.length === 1
      ? t("1 reservada")
      : t("{cantidad} reservadas", { cantidad: reservas.length });

  return (
    <section
      className="pagina-centro pagina-reservas"
      aria-labelledby="titulo-reservas"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-reservas">{t("Reservas")}</h1>
        <p>
          {t("Consulta las plazas y los clientes reservados en cada sesión.")}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes consultar reservas todavía. Primero debes crear tu centro para poder programar actividades y sesiones.",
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
            {actividades.length === 0 && (
              <div className="tarjeta-centro">
                <h2>{t("Todavía no hay actividades")}</h2>
                <p className="tarjeta-centro__descripcion">
                  {t(
                    "Crea una actividad y programa sesiones para poder consultar sus reservas.",
                  )}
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
                      htmlFor="reservas-actividad"
                    >
                      {t("Actividad")}
                    </label>
                    <select
                      id="reservas-actividad"
                      name="actividad"
                      className="campo__control"
                      value={servicioId ?? ""}
                      onChange={(evento) =>
                        seleccionarActividad(evento.target.value)
                      }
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
                        t("Sin descripción.")}
                    </p>
                  )}
                </div>

                {actividadSeleccionada && !actividadSeleccionada.activo && (
                  <div className="alerta alerta--aviso" role="status">
                    {t(
                      "La actividad está de baja: puedes consultar las sesiones y reservas existentes, pero no programar ni editar sesiones.",
                    )}
                  </div>
                )}

                {cargandoSesiones && (
                  <div className="tarjeta-centro">
                    <p className="centro-cargando" role="status">
                      <span className="cargador" aria-hidden="true" />
                      {t("Cargando sesiones…")}
                    </p>
                  </div>
                )}

                {!cargandoSesiones && errorSesiones && (
                  <div className="tarjeta-centro">
                    <div className="alerta alerta--error" role="alert">
                      {t(errorSesiones)}
                    </div>
                    <div className="acciones-formulario">
                      <button
                        type="button"
                        className="boton boton--primario"
                        onClick={manejarReintentoSesiones}
                      >
                        {t("Reintentar")}
                      </button>
                    </div>
                  </div>
                )}

                {!cargandoSesiones &&
                  !errorSesiones &&
                  sesiones.length === 0 && (
                    <div className="tarjeta-centro">
                      <p className="tarjeta-centro__descripcion">
                        {t(
                          "No hay sesiones programadas para esta actividad.",
                        )}
                      </p>
                    </div>
                  )}

                {!cargandoSesiones &&
                  !errorSesiones &&
                  sesiones.length > 0 && (
                    <>
                      <div className="tarjeta-centro">
                        <div className="campo">
                          <label
                            className="campo__etiqueta"
                            htmlFor="reservas-sesion"
                          >
                            {t("Sesión")}
                          </label>
                          <select
                            id="reservas-sesion"
                            name="sesion"
                            className="campo__control"
                            value={sesionId ?? ""}
                            onChange={(evento) =>
                              seleccionarSesion(evento.target.value)
                            }
                          >
                            {sesiones.map((sesion) => (
                              <option
                                key={sesion.idSesion}
                                value={sesion.idSesion}
                              >
                                {formatearFechaLocal(sesion.fecha)} ·{" "}
                                {sesion.hora} ·{" "}
                                {t("{cantidad} plazas", {
                                  cantidad: Math.max(
                                    0,
                                    sesion.plazasDisponibles,
                                  ),
                                })}
                              </option>
                            ))}
                          </select>
                        </div>

                        {sesionSeleccionada && (
                          <div className="reservas-resumen">
                            <div>
                              <p className="reservas-resumen__titulo">
                                {actividadSeleccionada?.nombre ??
                                  t("Actividad")}
                              </p>
                              <p className="reservas-resumen__meta">
                                {formatearFechaLocal(
                                  sesionSeleccionada.fecha,
                                )}{" "}
                                · {sesionSeleccionada.hora} ·{" "}
                                {sesionSeleccionada.duracionMinutos} min
                              </p>
                            </div>
                            <div className="reservas-resumen__plazas">
                              <span>{textoPlazas}</span>
                              <span>{textoReservadas}</span>
                              <span>
                                  {t("Capacidad {capacidad}", {
                                    capacidad:
                                      sesionSeleccionada.capacidad,
                                  })}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {sesionSeleccionada && (
                        <section
                          className="tarjeta-centro"
                          aria-labelledby="titulo-clientes-reservados"
                        >
                          <div className="reservas-cabecera">
                            <h2 id="titulo-clientes-reservados">
                              {t("Clientes reservados")}
                            </h2>
                            {!mostrandoCargaReservas && !errorReservas && (
                              <span className="reservas-contador">
                                {reservas.length}
                              </span>
                            )}
                          </div>

                          {mostrandoCargaReservas && (
                            <p className="centro-cargando" role="status">
                              <span className="cargador" aria-hidden="true" />
                              {t("Cargando reservas…")}
                            </p>
                          )}

                          {!mostrandoCargaReservas && errorReservas && (
                            <>
                              <div
                                className="alerta alerta--error"
                                role="alert"
                              >
                                {t(errorReservas)}
                              </div>
                              <div className="acciones-formulario">
                                <button
                                  type="button"
                                  className="boton boton--primario"
                                  onClick={manejarReintentoReservas}
                                >
                                  {t("Reintentar")}
                                </button>
                              </div>
                            </>
                          )}

                          {!mostrandoCargaReservas &&
                            !errorReservas &&
                            reservas.length === 0 && (
                              <p className="tarjeta-centro__descripcion">
                                {t("No hay reservas para esta sesión.")}
                              </p>
                            )}

                          {!mostrandoCargaReservas &&
                            !errorReservas &&
                            reservas.length > 0 && (
                              <ul className="lista-clientes">
                                {reservas.map((reserva) => (
                                  <li
                                    key={reserva.idReserva}
                                    className={`cliente ${
                                      reserva.cliente.moroso
                                        ? "cliente--moroso"
                                        : `cliente--${reserva.cliente.estado.toLowerCase()}`
                                    }`}
                                  >
                                    <div className="cliente__cabecera">
                                      <div className="cliente__identidad">
                                        {reserva.cliente.foto ? (
                                          <img
                                            className="cliente__foto"
                                            src={reserva.cliente.foto}
                                            alt={t("Foto de {nombre}", {
                                              nombre:
                                                nombreCompletoCliente(
                                                  reserva.cliente,
                                                ),
                                            })}
                                          />
                                        ) : (
                                          <span
                                            className="cliente__foto cliente__foto--vacia"
                                            aria-hidden="true"
                                          >
                                            {inicialesCliente(
                                              reserva.cliente,
                                            )}
                                          </span>
                                        )}
                                        <div className="cliente__resumen">
                                          <h3>
                                            {nombreCompletoCliente(
                                              reserva.cliente,
                                            )}
                                          </h3>
                                          <p className="cliente__telefono">
                                            <span className="cliente__telefono-etiqueta">
                                              {t("Teléfono")}
                                            </span>
                                            <span>
                                              {reserva.cliente.telefono ||
                                                "—"}
                                            </span>
                                          </p>
                                        </div>
                                      </div>
                                      <div className="cliente__etiquetas">
                                        <span
                                          className={`etiqueta-estado etiqueta-estado--${reserva.cliente.estado.toLowerCase()}`}
                                        >
                                          {t(
                                            etiquetaEstadoCliente(
                                              reserva.cliente.estado,
                                            ),
                                          )}
                                        </span>
                                        {reserva.cliente.moroso && (
                                          <span className="etiqueta-moroso">
                                            {t("Moroso")}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div className="cliente__acciones">
                                      <Link
                                        className="boton boton--secundario"
                                        to={`/admin/clientes/${reserva.cliente.idCliente}/editar`}
                                      >
                                        {t("Ver ficha")}
                                      </Link>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                        </section>
                      )}
                    </>
                  )}
              </>
            )}
          </>
        )}
    </section>
  );
}
