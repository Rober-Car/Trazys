import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import {
  coincideBusquedaCliente,
  inicialesCliente,
  nombreCompletoCliente,
  type Cliente,
} from "../../data/models/cliente";
import { formatearFechaHoraLocal } from "../../data/models/notificacion";
import {
  etiquetaEstadoSolicitud,
  type SolicitudBaja,
} from "../../data/models/solicitud";
import {
  MENSAJE_ACEPTAR_SOLICITUD,
  MENSAJE_CARGA_SOLICITUDES,
  MENSAJE_ELIMINAR_SOLICITUD,
  MENSAJE_RECHAZAR_SOLICITUD,
  aceptarSolicitud,
  eliminarSolicitud,
  generarAvisosSolicitudesPendientes,
  listarSolicitudes,
  rechazarSolicitud,
} from "../../data/repositories/solicitudRepository";
import {
  MENSAJE_CARGA_CLIENTES,
  listarClientes,
} from "../../data/repositories/clienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

type AccionSolicitud = "aceptar" | "rechazar" | "eliminar";

interface Confirmacion {
  accion: AccionSolicitud;
  solicitud: SolicitudBaja;
}

export function SolicitudesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [solicitudes, setSolicitudes] = useState<SolicitudBaja[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] =
    useState<Confirmacion | null>(null);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      listarSolicitudes(baseDatos, negocioId),
      listarClientes(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_CLIENTES,
        clientes: [] as Cliente[],
      })),
    ]).then(([resultadoSolicitudes, resultadoClientes]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultadoClientes.ok && resultadoClientes.clientes) {
        setClientes(resultadoClientes.clientes);
      } else {
        setClientes([]);
      }
      if (resultadoSolicitudes.ok && resultadoSolicitudes.solicitudes) {
        setSolicitudes(resultadoSolicitudes.solicitudes);
        setErrorCarga(null);
        const nombres = new Map(
          (resultadoClientes.ok
            ? (resultadoClientes.clientes ?? [])
            : []
          ).map((cliente) => [
            cliente.idCliente,
            nombreCompletoCliente(cliente),
          ]),
        );
        void generarAvisosSolicitudesPendientes(
          baseDatos,
          negocioId,
          resultadoSolicitudes.solicitudes,
          nombres,
        ).catch(() => undefined);
        return;
      }
      setErrorCarga(
        resultadoSolicitudes.mensaje ?? MENSAJE_CARGA_SOLICITUDES,
      );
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
  const clientesPorId = new Map(
    clientes.map((cliente) => [cliente.idCliente, cliente]),
  );
  const filtradas = solicitudes.filter((solicitud) => {
    const consulta = busqueda.trim().toLocaleLowerCase("es");
    if (consulta === "") {
      return true;
    }
    const cliente = clientesPorId.get(solicitud.idCliente);
    return (
      String(solicitud.idCliente).includes(consulta) ||
      (cliente !== undefined &&
        coincideBusquedaCliente(cliente, busqueda))
    );
  });

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function nombreSolicitud(solicitud: SolicitudBaja): string {
    const cliente = clientesPorId.get(solicitud.idCliente);
    return cliente
      ? nombreCompletoCliente(cliente)
      : t("Cliente #{id}", { id: solicitud.idCliente });
  }

  function abrirConfirmacion(
    accion: AccionSolicitud,
    solicitud: SolicitudBaja,
  ) {
    setMensajeError(null);
    setMensajeExito(null);
    setConfirmacion({ accion, solicitud });
  }

  function cerrarConfirmacion() {
    if (!procesando) {
      setConfirmacion(null);
    }
  }

  async function confirmarAccion() {
    if (!confirmacion || procesando || !baseDatos || !usuario) {
      return;
    }
    const { accion, solicitud } = confirmacion;
    setProcesando(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      if (accion === "aceptar") {
        const fechaBajaMs = new Date().getTime();
        const resultado = await aceptarSolicitud(
          baseDatos,
          negocioId ?? "",
          solicitud,
          usuario.uid,
          fechaBajaMs,
        );
        setConfirmacion(null);
        if (!resultado.ok) {
          setMensajeError(resultado.mensaje ?? MENSAJE_ACEPTAR_SOLICITUD);
          return;
        }
        setSolicitudes((anteriores) =>
          anteriores.map((elemento) =>
            elemento.idSolicitud === solicitud.idSolicitud
              ? {
                  ...elemento,
                  estado: "ACEPTADA",
                  fechaResolucion: fechaBajaMs,
                  resueltaPor: usuario.uid,
                }
              : elemento,
          ),
        );
        setMensajeExito(
          t("Se ha aceptado la baja de «{nombre}».", {
            nombre: nombreSolicitud(solicitud),
          }),
        );
        return;
      }
      if (accion === "rechazar") {
        const resultado = await rechazarSolicitud(
          baseDatos,
          negocioId ?? "",
          solicitud,
          usuario.uid,
        );
        setConfirmacion(null);
        if (!resultado.ok) {
          setMensajeError(resultado.mensaje ?? MENSAJE_RECHAZAR_SOLICITUD);
          return;
        }
        setSolicitudes((anteriores) =>
          anteriores.map((elemento) =>
            elemento.idSolicitud === solicitud.idSolicitud
              ? {
                  ...elemento,
                  estado: "RECHAZADA",
                  fechaResolucion: Date.now(),
                  resueltaPor: usuario.uid,
                }
              : elemento,
          ),
        );
        setMensajeExito(
          t("Se ha rechazado la solicitud de «{nombre}».", {
            nombre: nombreSolicitud(solicitud),
          }),
        );
        return;
      }
      const resultado = await eliminarSolicitud(
        baseDatos,
        solicitud.idSolicitud,
      );
      setConfirmacion(null);
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_ELIMINAR_SOLICITUD);
        return;
      }
      setSolicitudes((anteriores) =>
        anteriores.filter(
          (elemento) => elemento.idSolicitud !== solicitud.idSolicitud,
        ),
      );
      setMensajeExito(
        t("Se ha eliminado la solicitud de «{nombre}».", {
          nombre: nombreSolicitud(solicitud),
        }),
      );
    } catch {
      setConfirmacion(null);
      setMensajeError(
        accion === "aceptar"
          ? MENSAJE_ACEPTAR_SOLICITUD
          : accion === "rechazar"
            ? MENSAJE_RECHAZAR_SOLICITUD
            : MENSAJE_ELIMINAR_SOLICITUD,
      );
    } finally {
      setProcesando(false);
    }
  }

  const dialogo = confirmacion
    ? confirmacion.accion === "aceptar"
      ? {
          titulo: t("Aceptar solicitud de baja"),
          mensaje: t(
            "¿Confirmar la baja de «{nombre}»? El cliente pasará a estado BAJA y se le notificará.",
            { nombre: nombreSolicitud(confirmacion.solicitud) },
          ),
          textoConfirmar: "Aceptar baja",
          textoOcupado: "Aceptando…",
          peligro: false,
        }
      : confirmacion.accion === "rechazar"
        ? {
            titulo: t("Rechazar solicitud de baja"),
            mensaje: t(
              "¿Seguro que quieres rechazar la solicitud de «{nombre}»? El cliente permanecerá activo.",
              { nombre: nombreSolicitud(confirmacion.solicitud) },
            ),
            textoConfirmar: "Rechazar",
            textoOcupado: "Rechazando…",
            peligro: true,
          }
        : {
            titulo: t("Eliminar solicitud"),
            mensaje: t(
              "Esta acción eliminará la solicitud del historial. No se modifica el estado del cliente ni se borran sus datos.",
            ),
            textoConfirmar: "Eliminar",
            textoOcupado: "Eliminando…",
            peligro: true,
          }
    : null;

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-solicitudes"
        aria-labelledby="titulo-solicitudes"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-solicitudes">{t("Solicitudes de baja")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las solicitudes de baja.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-solicitudes"
      aria-labelledby="titulo-solicitudes"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-solicitudes">{t("Solicitudes de baja")}</h1>
        <p>
          {t(
            "Gestiona las solicitudes enviadas por tus clientes: acepta la baja o recházala.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes gestionar solicitudes todavía. Primero debes crear tu centro para poder recibir solicitudes de baja.",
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
            {t("Cargando solicitudes…")}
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

          <div className="tarjeta-centro">
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="solicitudes-busqueda"
              >
                {t("Buscar")}
              </label>
              <input
                id="solicitudes-busqueda"
                type="search"
                className="campo__control"
                placeholder={t(
                  "Nombre, apellidos, DNI, teléfono o email",
                )}
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </div>
          </div>

          {solicitudes.length === 0 && (
            <div className="tarjeta-centro">
              <h2>{t("No hay solicitudes de baja")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t(
                  "Cuando un cliente solicite la baja aparecerá aquí.",
                )}
              </p>
            </div>
          )}

          {solicitudes.length > 0 && filtradas.length === 0 && (
            <div className="tarjeta-centro">
              <p className="tarjeta-centro__descripcion">
                {t("No se encontraron solicitudes para la búsqueda.")}
              </p>
            </div>
          )}

          {filtradas.length > 0 && (
            <ul className="lista-clientes">
              {filtradas.map((solicitud) => {
                const cliente = clientesPorId.get(solicitud.idCliente);
                const pendiente = solicitud.estado === "PENDIENTE";
                return (
                  <li
                    key={solicitud.idSolicitud}
                    className={`cliente ${
                      cliente?.moroso
                        ? "cliente--moroso"
                        : `cliente--${(cliente?.estado ?? "registrado").toLowerCase()}`
                    }`}
                  >
                    <div className="cliente__cabecera">
                      <div className="cliente__identidad">
                        {cliente?.foto ? (
                          <img
                            className="cliente__foto"
                            src={cliente.foto}
                            alt={t("Foto de {nombre}", {
                              nombre: nombreSolicitud(solicitud),
                            })}
                          />
                        ) : (
                          <span
                            className="cliente__foto cliente__foto--vacia"
                            aria-hidden="true"
                          >
                            {cliente ? inicialesCliente(cliente) : "?"}
                          </span>
                        )}
                        <div className="cliente__resumen">
                          <h3>{nombreSolicitud(solicitud)}</h3>
                          <p className="cliente__telefono">
                            <span className="cliente__telefono-etiqueta">
                              {t("Solicitada")}
                            </span>
                            <span>
                              {formatearFechaHoraLocal(
                                solicitud.fechaSolicitud,
                              )}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="cliente__etiquetas">
                        <span
                          className={`etiqueta-solicitud etiqueta-solicitud--${solicitud.estado.toLowerCase()}`}
                        >
                          {t(etiquetaEstadoSolicitud(solicitud.estado))}
                        </span>
                      </div>
                    </div>
                    {solicitud.motivo && (
                      <p className="cliente__observaciones">
                        {solicitud.motivo}
                      </p>
                    )}
                    <div className="cliente__acciones">
                      <Link
                        className="boton boton--secundario"
                        to={`/admin/clientes/${solicitud.idCliente}/editar`}
                      >
                        {t("Ver ficha")}
                      </Link>
                      {pendiente ? (
                        <>
                          <button
                            type="button"
                            className="boton boton--primario"
                            onClick={() =>
                              abrirConfirmacion("aceptar", solicitud)
                            }
                            disabled={procesando}
                          >
                            {t("Aceptar baja")}
                          </button>
                          <button
                            type="button"
                            className="boton boton--advertencia"
                            onClick={() =>
                              abrirConfirmacion("rechazar", solicitud)
                            }
                            disabled={procesando}
                          >
                            {t("Rechazar")}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="boton boton--peligro"
                          onClick={() =>
                            abrirConfirmacion("eliminar", solicitud)
                          }
                          disabled={procesando}
                        >
                          {t("Eliminar del historial")}
                        </button>
                      )}
                    </div>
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
          peligro={dialogo.peligro}
          ocupado={procesando}
          onConfirmar={() => void confirmarAccion()}
          onCancelar={cerrarConfirmacion}
        />
      )}
    </section>
  );
}
