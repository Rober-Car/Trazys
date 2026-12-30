import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  aceptarTerminos,
  terminosAceptados,
} from "../../app/preferencias/terminos";
import {
  coincideBusquedaCliente,
  nombreCompletoCliente,
  type Cliente,
} from "../../data/models/cliente";
import {
  formatearFechaHoraInput,
  parsearFechaHoraLocalInput,
  primerErrorNotificacion,
  validarBorradorNotificacion,
  type ErroresNotificacion,
  type ModoDestino,
  type ResolucionDestinatarios,
} from "../../data/models/notificacion";
import {
  MENSAJE_CARGA_CLIENTES,
  listarClientes,
} from "../../data/repositories/clienteRepository";
import {
  MENSAJE_CREAR_NOTIFICACION,
  MENSAJE_SIN_DESTINATARIOS,
  crearNotificacion,
  resolverDestinatarios,
} from "../../data/repositories/notificacionRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

interface EstadoResolucion {
  clave: string;
  resolucion?: ResolucionDestinatarios;
  error?: string;
}

function claveDeObjetivo(
  modo: ModoDestino,
  clienteId: number | null,
  idsGrupo: number[],
): string {
  if (modo === "INDIVIDUAL") {
    return `INDIVIDUAL:${clienteId ?? ""}`;
  }
  if (modo === "GRUPO") {
    return `GRUPO:${[...idsGrupo].sort((a, b) => a - b).join(",")}`;
  }
  return "TODOS";
}

export function CrearNotificacionPage() {
  const navigate = useNavigate();
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargandoClientes, setCargandoClientes] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorClientes, setErrorClientes] = useState<string | null>(null);
  const [reintentoClientes, setReintentoClientes] = useState(0);

  const [titulo, setTitulo] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [modoDestino, setModoDestino] = useState<ModoDestino>("TODOS");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [idsGrupo, setIdsGrupo] = useState<number[]>([]);
  const [busquedaGrupo, setBusquedaGrupo] = useState("");
  const [programar, setProgramar] = useState(false);
  const [fechaProgramadaInput, setFechaProgramadaInput] = useState("");
  const [fechaMinimaInput] = useState(() =>
    formatearFechaHoraInput(Date.now()),
  );
  const [errores, setErrores] = useState<ErroresNotificacion>({});
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [requiereTerminos, setRequiereTerminos] = useState(false);
  const [resolucionEstado, setResolucionEstado] =
    useState<EstadoResolucion | null>(null);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void listarClientes(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargandoClientes(false);
      if (resultado.ok && resultado.clientes) {
        setClientes(resultado.clientes);
        setErrorClientes(null);
        return;
      }
      setErrorClientes(resultado.mensaje ?? MENSAJE_CARGA_CLIENTES);
    });
    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintentoClientes]);

  const idsObjetivo =
    modoDestino === "INDIVIDUAL"
      ? clienteId !== null
        ? [clienteId]
        : []
      : modoDestino === "GRUPO"
        ? [...idsGrupo]
        : [];
  const claveObjetivoConIds = claveDeObjetivo(
    modoDestino,
    clienteId,
    idsGrupo,
  );

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos || programar) {
      return;
    }
    const clave = claveObjetivoConIds;
    let cancelado = false;
    void resolverDestinatarios(
      baseDatos,
      negocioId,
      modoDestino,
      idsObjetivo,
    ).then((resultado) => {
      if (cancelado) {
        return;
      }
      setResolucionEstado({
        clave,
        resolucion: resultado.ok ? resultado.resolucion : undefined,
        error: resultado.ok ? undefined : resultado.mensaje,
      });
    });
    return () => {
      cancelado = true;
    };
    // claveObjetivoConIds resume modoDestino, clienteId e idsGrupo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    esAdmin,
    negocioId,
    baseDatos,
    programar,
    claveObjetivoConIds,
  ]);

  const resolviendo =
    !programar && resolucionEstado?.clave !== claveObjetivoConIds;
  const resolucion =
    !programar && resolucionEstado?.clave === claveObjetivoConIds
      ? resolucionEstado.resolucion
      : undefined;
  const errorResolucion =
    !programar && resolucionEstado?.clave === claveObjetivoConIds
      ? resolucionEstado.error
      : undefined;

  const errorClientesVisible =
    errorClientes ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  const clientesDisponibles = clientes.filter(
    (cliente) => cliente.estado !== "ARCHIVADO",
  );
  const clientesGrupo = clientesDisponibles.filter((cliente) =>
    coincideBusquedaCliente(cliente, busquedaGrupo),
  );

  function manejarReintentoClientes() {
    setErrorClientes(null);
    setCargandoClientes(true);
    setReintentoClientes((valor) => valor + 1);
  }

  function limpiarError() {
    setMensajeError(null);
  }

  function cambiarModo(modo: ModoDestino) {
    setModoDestino(modo);
    setErrores((anteriores) => ({ ...anteriores, destino: undefined }));
    limpiarError();
  }

  function alternarClienteGrupo(id: number, marcado: boolean) {
    setIdsGrupo((anteriores) =>
      marcado
        ? [...new Set([...anteriores, id])].sort((a, b) => a - b)
        : anteriores.filter((valor) => valor !== id),
    );
    setErrores((anteriores) => ({
      ...anteriores,
      destino: undefined,
    }));
    limpiarError();
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (creando) {
      return;
    }
    limpiarError();
    const fechaProgramada =
      fechaProgramadaInput.trim() === ""
        ? null
        : parsearFechaHoraLocalInput(fechaProgramadaInput);
    const borrador = {
      titulo,
      mensaje,
      modoDestino,
      clienteId,
      idsSeleccionados: modoDestino === "GRUPO" ? idsGrupo : [],
      programada: programar,
      fechaProgramada,
    };
    const erroresActuales = validarBorradorNotificacion(borrador);
    if (
      programar &&
      fechaProgramadaInput.trim() !== "" &&
      fechaProgramada === null
    ) {
      erroresActuales.fechaProgramada =
        "Introduce una fecha y hora válidas.";
    }
    setErrores(erroresActuales);
    const primerError = primerErrorNotificacion(erroresActuales);
    if (primerError) {
      return;
    }
    if (!esAdmin || !negocioId) {
      setMensajeError(
        "No se ha podido identificar tu cuenta de administración.",
      );
      return;
    }
    if (!baseDatos) {
      setMensajeError(MENSAJE_CONFIGURACION);
      return;
    }
    if (!terminosAceptados(usuario.uid)) {
      setRequiereTerminos(true);
      setMensajeError(
        "Debes aceptar los Términos de uso antes de publicar notificaciones.",
      );
      return;
    }
    if (!programar) {
      if (resolviendo || !resolucion || resolucion.destinatarios.length === 0) {
        setMensajeError(
          modoDestino === "INDIVIDUAL"
            ? "Este cliente no tiene su cuenta vinculada. Debe vincular su cuenta para poder recibir notificaciones."
            : MENSAJE_SIN_DESTINATARIOS,
        );
        return;
      }
    }

    setCreando(true);
    try {
      const resultado = await crearNotificacion(
        baseDatos,
        negocioId,
        {
          titulo,
          mensaje,
          modoDestino,
          clienteId: modoDestino === "INDIVIDUAL" ? clienteId : null,
          idsObjetivo,
          programada: programar,
          fechaProgramada,
        },
        programar ? [] : (resolucion?.destinatarios ?? []),
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_CREAR_NOTIFICACION);
        return;
      }
      navigate("/admin/notificaciones", {
        state: {
          mensajeExito: programar
            ? t("Notificación programada correctamente.")
            : t("Notificación creada correctamente."),
        },
      });
    } catch {
      setMensajeError(MENSAJE_CREAR_NOTIFICACION);
    } finally {
      setCreando(false);
    }
  }

  function textoResumen(): string {
    if (programar) {
      if (modoDestino === "INDIVIDUAL") {
        return t("Se programará para el cliente seleccionado.");
      }
      if (modoDestino === "GRUPO") {
        return t("Se programará para {cantidad} clientes.", {
          cantidad: idsGrupo.length,
        });
      }
      return t(
        "Se programará para todos los clientes vinculados del centro.",
      );
    }
    if (resolviendo) {
      return t("Comprobando destinatarios…");
    }
    if (errorResolucion) {
      return t(errorResolucion);
    }
    if (!resolucion) {
      if (modoDestino === "INDIVIDUAL") {
        return t("Selecciona el cliente destinatario.");
      }
      if (modoDestino === "GRUPO") {
        return t("Selecciona los clientes destinatarios.");
      }
      return t("Comprobando todos los clientes del centro…");
    }
    if (resolucion.totalObjetivo === 0) {
      if (modoDestino === "INDIVIDUAL") {
        return t("Selecciona el cliente destinatario.");
      }
      if (modoDestino === "GRUPO") {
        return t("Selecciona los clientes destinatarios.");
      }
      return t("No hay clientes en el centro.");
    }
    if (resolucion.destinatarios.length === 0) {
      return t(MENSAJE_SIN_DESTINATARIOS);
    }
    const base = t(
      "Se enviará a {enviados} de {total} clientes vinculados.",
      {
        enviados: resolucion.destinatarios.length,
        total: resolucion.totalObjetivo,
      },
    );
    return resolucion.omitidos > 0
      ? t("{base} Se omitirán {omitidos} clientes no vinculados.", {
          base,
          omitidos: resolucion.omitidos,
        })
      : base;
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-notificaciones"
        aria-labelledby="titulo-crear-notificacion"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-crear-notificacion">
            {t("Nueva notificación")}
          </h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las notificaciones.")}
        </div>
      </section>
    );
  }

  const avisoResumen =
    !programar &&
    (Boolean(errorResolucion) ||
      (resolucion !== undefined &&
        resolucion.destinatarios.length === 0));
  const puedeEnviar = !creando;

  return (
    <section
      className="pagina-centro pagina-notificaciones"
      aria-labelledby="titulo-crear-notificacion"
    >
      <Link className="enlace-volver" to="/admin/notificaciones">
        {t("← Volver a notificaciones")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Notificaciones")}</p>
        <h1 id="titulo-crear-notificacion">
          {t("Nueva notificación")}
        </h1>
        <p>
          {t(
            "Elige los destinatarios, redacta el aviso y decide si se envía ahora o se programa.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Primero debes crear tu centro para poder enviar notificaciones.",
            )}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null && cargandoClientes && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando clientes…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargandoClientes && errorClientesVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorClientesVisible)}
          </div>
          {baseDatos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={manejarReintentoClientes}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {negocioId !== null && !cargandoClientes && !errorClientesVisible && (
        <div className="tarjeta-centro">
          {mensajeError && (
            <div className="alerta alerta--error" role="alert">
              {t(mensajeError)}
            </div>
          )}
          {requiereTerminos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => {
                  aceptarTerminos(usuario.uid);
                  setRequiereTerminos(false);
                  setMensajeError(null);
                }}
              >
                {t("Aceptar términos y continuar")}
              </button>
            </div>
          )}
          <form className="formulario" onSubmit={manejarEnvio} noValidate>
            <fieldset className="grupo-dias">
              <legend className="campo__etiqueta">{t("Destino")}</legend>
              <div className="notificacion-destinos">
                {(
                  [
                    ["INDIVIDUAL", "Individual"],
                    ["GRUPO", "Grupo"],
                    ["TODOS", "Todos"],
                  ] as ReadonlyArray<[ModoDestino, string]>
                ).map(([valor, etiqueta]) => (
                  <button
                    key={valor}
                    type="button"
                    className={`filtro-chip${
                      modoDestino === valor ? " filtro-chip--activo" : ""
                    }`}
                    aria-pressed={modoDestino === valor}
                    onClick={() => cambiarModo(valor)}
                    disabled={creando}
                  >
                    {t(etiqueta)}
                  </button>
                ))}
              </div>
            </fieldset>

            {modoDestino === "INDIVIDUAL" && (
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="notificacion-cliente">
                  {t("Cliente")}
                </label>
                <select
                  id="notificacion-cliente"
                  className="campo__control"
                  value={clienteId ?? ""}
                  onChange={(evento) => {
                    const valor = Number(evento.target.value);
                    setClienteId(
                      Number.isInteger(valor) && valor > 0 ? valor : null,
                    );
                    setErrores((anteriores) => ({
                      ...anteriores,
                      destino: undefined,
                    }));
                    limpiarError();
                  }}
                  disabled={creando}
                  aria-invalid={Boolean(errores.destino)}
                  aria-describedby={
                    errores.destino ? "notificacion-destino-error" : undefined
                  }
                >
                  <option value="">{t("Selecciona el cliente")}</option>
                  {clientesDisponibles.map((cliente) => (
                    <option
                      key={cliente.idCliente}
                      value={cliente.idCliente}
                    >
                      {nombreCompletoCliente(cliente)}
                      {cliente.firebaseUid ? "" : t(" (no vinculado)")}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {modoDestino === "GRUPO" && (
              <div className="campo">
                <fieldset className="grupo-dias">
                  <legend className="campo__etiqueta">
                    {t("Clientes ({cantidad} seleccionados)", {
                      cantidad: idsGrupo.length,
                    })}
                  </legend>
                  <input
                    type="search"
                    className="campo__control"
                    placeholder={t(
                      "Buscar cliente por nombre o DNI",
                    )}
                    value={busquedaGrupo}
                    onChange={(evento) =>
                      setBusquedaGrupo(evento.target.value)
                    }
                    disabled={creando}
                    aria-label={t("Buscar cliente")}
                  />
                  {clientesGrupo.length === 0 ? (
                    <p className="campo__ayuda">
                      {t("No se encontraron clientes.")}
                    </p>
                  ) : (
                    <div className="lista-servicios-contratados notificacion-destinatarios">
                      {clientesGrupo.map((cliente) => (
                        <label
                          key={cliente.idCliente}
                          className="servicio-contratado"
                        >
                          <input
                            type="checkbox"
                            checked={idsGrupo.includes(cliente.idCliente)}
                            onChange={(evento) =>
                              alternarClienteGrupo(
                                cliente.idCliente,
                                evento.target.checked,
                              )
                            }
                            disabled={creando}
                          />
                          <span className="servicio-contratado__nombre">
                            {nombreCompletoCliente(cliente)}
                          </span>
                          {!cliente.firebaseUid && (
                            <span className="notificacion-sin-vincular">
                              {t("No vinculado")}
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              </div>
            )}

            {modoDestino === "TODOS" && (
              <p className="campo__ayuda">
                {t(
                  "La notificación se enviará a todos los clientes vinculados del centro.",
                )}
              </p>
            )}

            {errores.destino && (
              <p id="notificacion-destino-error" className="campo__error">
                {t(errores.destino)}
              </p>
            )}

            <div className="campo">
              <label className="campo__etiqueta" htmlFor="notificacion-titulo">
                {t("Título")}
              </label>
              <input
                id="notificacion-titulo"
                className="campo__control"
                type="text"
                value={titulo}
                onChange={(evento) => {
                  setTitulo(evento.target.value);
                  setErrores((anteriores) => ({
                    ...anteriores,
                    titulo: undefined,
                  }));
                  limpiarError();
                }}
                disabled={creando}
                aria-invalid={Boolean(errores.titulo)}
                aria-describedby={
                  errores.titulo ? "notificacion-titulo-error" : undefined
                }
              />
              {errores.titulo && (
                <p id="notificacion-titulo-error" className="campo__error">
                  {t(errores.titulo)}
                </p>
              )}
            </div>

            <div className="campo">
              <label className="campo__etiqueta" htmlFor="notificacion-mensaje">
                {t("Mensaje")}
              </label>
              <textarea
                id="notificacion-mensaje"
                className="campo__control campo__area"
                rows={4}
                value={mensaje}
                onChange={(evento) => {
                  setMensaje(evento.target.value);
                  setErrores((anteriores) => ({
                    ...anteriores,
                    mensaje: undefined,
                  }));
                  limpiarError();
                }}
                disabled={creando}
                aria-invalid={Boolean(errores.mensaje)}
                aria-describedby={
                  errores.mensaje ? "notificacion-mensaje-error" : undefined
                }
              />
              {errores.mensaje && (
                <p id="notificacion-mensaje-error" className="campo__error">
                  {t(errores.mensaje)}
                </p>
              )}
            </div>

            <div className="campo">
              <label className="campo-opcion">
                <input
                  type="checkbox"
                  checked={programar}
                  onChange={(evento) => {
                    setProgramar(evento.target.checked);
                    setErrores((anteriores) => ({
                      ...anteriores,
                      fechaProgramada: undefined,
                    }));
                    limpiarError();
                  }}
                  disabled={creando}
                />
                <span>{t("Programar envío")}</span>
              </label>
              <p className="campo__ayuda">
                {t(
                  "La notificación quedará guardada como PROGRAMADA y no se enviará hasta la fecha indicada.",
                )}
              </p>
            </div>

            {programar && (
              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="notificacion-fecha"
                >
                  {t("Fecha y hora de envío")}
                </label>
                <input
                  id="notificacion-fecha"
                  className="campo__control"
                  type="datetime-local"
                  min={fechaMinimaInput}
                  value={fechaProgramadaInput}
                  onChange={(evento) => {
                    setFechaProgramadaInput(evento.target.value);
                    setErrores((anteriores) => ({
                      ...anteriores,
                      fechaProgramada: undefined,
                    }));
                    limpiarError();
                  }}
                  disabled={creando}
                  aria-invalid={Boolean(errores.fechaProgramada)}
                  aria-describedby={
                    errores.fechaProgramada
                      ? "notificacion-fecha-error"
                      : undefined
                  }
                />
                {errores.fechaProgramada && (
                  <p
                    id="notificacion-fecha-error"
                    className="campo__error"
                  >
                    {t(errores.fechaProgramada)}
                  </p>
                )}
              </div>
            )}

            <div
              className={`notificacion-resumen${
                avisoResumen ? " notificacion-resumen--aviso" : ""
              }`}
            >
              <span className="campo__etiqueta">{t("Resumen")}</span>
              <p>{textoResumen()}</p>
            </div>

            <div className="acciones-formulario">
              <button
                type="submit"
                className="boton boton--primario"
                disabled={!puedeEnviar}
                aria-busy={creando}
              >
                {creando
                  ? t("Guardando…")
                  : programar
                    ? t("Programar notificación")
                    : t("Enviar notificación")}
              </button>
              <Link
                className="boton boton--secundario"
                to="/admin/notificaciones"
              >
                {t("Cancelar")}
              </Link>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
