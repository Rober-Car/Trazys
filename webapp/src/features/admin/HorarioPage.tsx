import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import type { Actividad } from "../../data/models/actividad";
import {
  DIAS_HORARIO,
  aplicarHorarioGlobal,
  esHoraHorario,
  fechaExcepcionInput,
  horarioVacio,
  parsearFechaExcepcion,
  resumenTramos,
  validarExcepciones,
  validarHorarioSemanal,
  type ActividadHorario,
  type DiaClave,
  type ExcepcionHorario,
  type HorarioNegocio,
  type TramoHorario,
} from "../../data/models/horario";
import { formatearFechaLocal } from "../../data/models/fecha";
import {
  MENSAJE_CARGA_ACTIVIDADES,
  listarActividades,
} from "../../data/repositories/actividadRepository";
import {
  MENSAJE_GUARDAR_HORARIO,
  guardarHorarioNegocio,
  obtenerNegocio,
} from "../../data/repositories/negocioRepository";
import { avisarCambioHorarioSiProcede } from "../../data/repositories/notificacionRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";
const MENSAJE_CARGA =
  "No se ha podido cargar el horario. Inténtalo de nuevo.";

const TRAMO_DEFECTO: TramoHorario = {
  apertura: "09:00",
  cierre: "21:00",
};

function limpiarCentroParaGuardar(
  centro: Partial<Record<DiaClave, TramoHorario[]>>,
): Partial<Record<DiaClave, TramoHorario[]>> {
  const resultado: Partial<Record<DiaClave, TramoHorario[]>> = {};
  for (const { clave } of DIAS_HORARIO) {
    const tramos = centro[clave];
    if (tramos !== undefined && tramos.length > 0) {
      resultado[clave] = tramos;
    }
  }
  return resultado;
}

export function HorarioPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [horarioGuardado, setHorarioGuardado] =
    useState<HorarioNegocio>(horarioVacio());
  const [centro, setCentro] = useState<
    Partial<Record<DiaClave, TramoHorario[]>>
  >({});
  const [excepciones, setExcepciones] = useState<ExcepcionHorario[]>([]);
  const [actividadesHorario, setActividadesHorario] = useState<
    Partial<Record<DiaClave, ActividadHorario[]>>
  >({});
  const [globalTramos, setGlobalTramos] = useState<TramoHorario[]>([
    { ...TRAMO_DEFECTO },
  ]);

  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [diaActividad, setDiaActividad] = useState<DiaClave>("MONDAY");
  const [actividadSeleccionada, setActividadSeleccionada] = useState<
    number | null
  >(null);
  const [horaActividad, setHoraActividad] = useState("09:00");

  const [excFecha, setExcFecha] = useState("");
  const [excCerrado, setExcCerrado] = useState(false);
  const [excTramos, setExcTramos] = useState<TramoHorario[]>([
    { ...TRAMO_DEFECTO },
  ]);
  const [excEditando, setExcEditando] = useState<number | null>(null);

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
    void Promise.all([
      obtenerNegocio(baseDatos, negocioId),
      listarActividades(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: MENSAJE_CARGA_ACTIVIDADES,
        actividades: [] as Actividad[],
      })),
    ]).then(([resultadoNegocio, resultadoActividades]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (!resultadoNegocio.ok || !resultadoNegocio.negocio) {
        setErrorCarga(resultadoNegocio.mensaje ?? MENSAJE_CARGA);
        return;
      }
      const horario =
        resultadoNegocio.negocio.horario ?? horarioVacio();
      setHorarioGuardado(horario);
      setCentro(
        Object.keys(horario.centro).length === 0
          ? Object.fromEntries(
              DIAS_HORARIO.map(({ clave }) => [
                clave,
                [{ ...TRAMO_DEFECTO }],
              ]),
            )
          : horario.centro,
      );
      setExcepciones(horario.excepciones);
      setActividadesHorario(horario.actividades);
      if (resultadoActividades.ok && resultadoActividades.actividades) {
        setActividades(resultadoActividades.actividades);
        const primeraActiva = resultadoActividades.actividades.find(
          (actividad) => actividad.activo,
        );
        setActividadSeleccionada(primeraActiva?.idServicio ?? null);
      }
      setErrorCarga(null);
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
  const actividadesActivas = actividades.filter(
    (actividad) => actividad.activo,
  );

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function limpiarMensajes() {
    setMensajeError(null);
    setMensajeExito(null);
  }

  function actualizarTramosDia(
    clave: DiaClave,
    actualizador: (tramos: TramoHorario[]) => TramoHorario[],
  ) {
    setCentro((anterior) => ({
      ...anterior,
      [clave]: actualizador(anterior[clave] ?? []),
    }));
    limpiarMensajes();
  }

  function activarDia(clave: DiaClave, abierto: boolean) {
    actualizarTramosDia(clave, (tramos) =>
      abierto
        ? tramos.length > 0
          ? tramos
          : [{ ...TRAMO_DEFECTO }]
        : [],
    );
  }

  function actualizarTramoGlobal(
    indice: number,
    campo: "apertura" | "cierre",
    valor: string,
  ) {
    setGlobalTramos((anteriores) =>
      anteriores.map((tramo, posicion) =>
        posicion === indice ? { ...tramo, [campo]: valor } : tramo,
      ),
    );
    limpiarMensajes();
  }

  function aplicarTramosGlobales() {
    const error = validarHorarioSemanal({ MONDAY: globalTramos });
    if (error) {
      setMensajeError(error);
      return;
    }
    setCentro((anterior) => aplicarHorarioGlobal(anterior, globalTramos));
    setMensajeExito(
      "Horario global aplicado a los días abiertos. Pulsa «Guardar horario del centro» para confirmar.",
    );
    setMensajeError(null);
  }

  function actualizarTramoExcepcion(
    indice: number,
    campo: "apertura" | "cierre",
    valor: string,
  ) {
    setExcTramos((anteriores) =>
      anteriores.map((tramo, posicion) =>
        posicion === indice ? { ...tramo, [campo]: valor } : tramo,
      ),
    );
    limpiarMensajes();
  }

  function restablecerFormularioExcepcion() {
    setExcFecha("");
    setExcCerrado(false);
    setExcTramos([{ ...TRAMO_DEFECTO }]);
    setExcEditando(null);
    limpiarMensajes();
  }

  function editarExcepcion(indice: number) {
    const excepcion = excepciones[indice];
    if (!excepcion) {
      return;
    }
    setExcFecha(fechaExcepcionInput(excepcion.fecha));
    setExcCerrado(excepcion.tramos.length === 0);
    setExcTramos(
      excepcion.tramos.length > 0
        ? excepcion.tramos.map((tramo) => ({ ...tramo }))
        : [{ ...TRAMO_DEFECTO }],
    );
    setExcEditando(indice);
    limpiarMensajes();
  }

  function guardarExcepcion() {
    const fecha = parsearFechaExcepcion(excFecha);
    if (fecha === null) {
      setMensajeError("Introduce una fecha válida para el día especial.");
      return;
    }
    const tramos = excCerrado ? [] : excTramos;
    const error = validarHorarioSemanal({ MONDAY: tramos });
    if (error) {
      setMensajeError(error);
      return;
    }
    const nueva: ExcepcionHorario = { fecha, tramos };
    setExcepciones((anteriores) => {
      const lista =
        excEditando === null
          ? [...anteriores, nueva]
          : anteriores.map((elemento, indice) =>
              indice === excEditando ? nueva : elemento,
            );
      return lista.sort((a, b) => a.fecha - b.fecha);
    });
    restablecerFormularioExcepcion();
    setMensajeExito(
      "Día especial actualizado en el formulario. Pulsa «Guardar horario del centro» para confirmar.",
    );
  }

  function eliminarExcepcion(indice: number) {
    setExcepciones((anteriores) =>
      anteriores.filter((_, posicion) => posicion !== indice),
    );
    if (excEditando === indice) {
      restablecerFormularioExcepcion();
    }
    limpiarMensajes();
  }

  function agregarActividadHorario() {
    if (actividadSeleccionada === null) {
      setMensajeError("Selecciona una actividad.");
      return;
    }
    if (!esHoraHorario(horaActividad)) {
      setMensajeError("Introduce una hora válida (HH:mm).");
      return;
    }
    setActividadesHorario((anterior) => ({
      ...anterior,
      [diaActividad]: [
        ...(anterior[diaActividad] ?? []),
        { idServicio: actividadSeleccionada, hora: horaActividad.trim() },
      ],
    }));
    limpiarMensajes();
  }

  function eliminarActividadHorario(indice: number) {
    setActividadesHorario((anterior) => ({
      ...anterior,
      [diaActividad]: (anterior[diaActividad] ?? []).filter(
        (_, posicion) => posicion !== indice,
      ),
    }));
    limpiarMensajes();
  }

  async function guardarCentro() {
    if (guardando || !baseDatos || !negocioId) {
      return;
    }
    const errorCentro = validarHorarioSemanal(centro);
    if (errorCentro) {
      setMensajeError(errorCentro);
      return;
    }
    const errorExcepciones = validarExcepciones(excepciones);
    if (errorExcepciones) {
      setMensajeError(errorExcepciones);
      return;
    }
    const nuevoHorario: HorarioNegocio = {
      ...horarioGuardado,
      centro: limpiarCentroParaGuardar(centro),
      excepciones,
      actividades: actividadesHorario,
    };
    setGuardando(true);
    limpiarMensajes();
    try {
      const resultado = await guardarHorarioNegocio(
        baseDatos,
        negocioId,
        nuevoHorario,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_GUARDAR_HORARIO);
        return;
      }
      setHorarioGuardado(nuevoHorario);
      setMensajeExito("Horario del centro guardado correctamente.");
      await avisarCambioHorarioSiProcede(baseDatos, negocioId);
    } catch {
      setMensajeError(MENSAJE_GUARDAR_HORARIO);
    } finally {
      setGuardando(false);
    }
  }

  async function guardarActividadesHorario() {
    if (guardando || !baseDatos || !negocioId) {
      return;
    }
    for (const { clave, nombre } of DIAS_HORARIO) {
      for (const entrada of actividadesHorario[clave] ?? []) {
        if (!esHoraHorario(entrada.hora)) {
          setMensajeError(
            t(
              "{dia}: introduce una hora válida (HH:mm) en todas las actividades.",
              { dia: t(nombre) },
            ),
          );
          return;
        }
      }
    }
    const nuevoHorario: HorarioNegocio = {
      ...horarioGuardado,
      actividades: actividadesHorario,
    };
    setGuardando(true);
    limpiarMensajes();
    try {
      const resultado = await guardarHorarioNegocio(
        baseDatos,
        negocioId,
        nuevoHorario,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_GUARDAR_HORARIO);
        return;
      }
      setHorarioGuardado(nuevoHorario);
      setMensajeExito("Horario de actividades guardado correctamente.");
    } catch {
      setMensajeError(MENSAJE_GUARDAR_HORARIO);
    } finally {
      setGuardando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-horario"
        aria-labelledby="titulo-horario"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-horario">{t("Horario del centro")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar los horarios.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-horario"
      aria-labelledby="titulo-horario"
    >
      <Link className="enlace-volver" to="/admin/centro">
        {t("← Volver a Centro")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Centro")}</p>
        <h1 id="titulo-horario">
          {t("Horario del centro y actividades")}
        </h1>
        <p>
          {t(
            "Configura el horario semanal del centro, los días especiales y el horario habitual de tus actividades.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Primero debes crear tu centro para poder configurar sus horarios.",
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
            {t("Cargando horario…")}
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
            <h2>{t("Horario del centro")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Marca los días abiertos y define uno o varios tramos por día. Sin tramos, el día queda cerrado.",
              )}
            </p>

            <section aria-labelledby="titulo-aplicar-semana">
              <h3 id="titulo-aplicar-semana" className="campo__etiqueta">
                {t("Aplicar a toda la semana")}
              </h3>
              <div className="horario-editor">
                <div className="horario-tramos">
                  {globalTramos.map((tramo, indice) => (
                    <div
                      key={`global-${indice}`}
                      className="horario-tramo"
                    >
                      <div className="campo">
                        <label
                          className="campo__etiqueta"
                          htmlFor={`global-apertura-${indice}`}
                        >
                          {t("Apertura")}
                        </label>
                        <input
                          id={`global-apertura-${indice}`}
                          type="time"
                          className="campo__control"
                          value={tramo.apertura}
                          onChange={(evento) =>
                            actualizarTramoGlobal(
                              indice,
                              "apertura",
                              evento.target.value,
                            )
                          }
                          disabled={guardando}
                        />
                      </div>
                      <div className="campo">
                        <label
                          className="campo__etiqueta"
                          htmlFor={`global-cierre-${indice}`}
                        >
                          {t("Cierre")}
                        </label>
                        <input
                          id={`global-cierre-${indice}`}
                          type="time"
                          className="campo__control"
                          value={tramo.cierre}
                          onChange={(evento) =>
                            actualizarTramoGlobal(
                              indice,
                              "cierre",
                              evento.target.value,
                            )
                          }
                          disabled={guardando}
                        />
                      </div>
                      {globalTramos.length > 1 && (
                        <button
                          type="button"
                          className="boton boton--secundario"
                          onClick={() =>
                            setGlobalTramos((anteriores) =>
                              anteriores.filter(
                                (_, posicion) => posicion !== indice,
                              ),
                            )
                          }
                          disabled={guardando}
                        >
                          {t("Quitar")}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="acciones-formulario">
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={() =>
                      setGlobalTramos((anteriores) => [
                        ...anteriores,
                        { ...TRAMO_DEFECTO },
                      ])
                    }
                    disabled={guardando}
                  >
                    {t("Añadir tramo global")}
                  </button>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={aplicarTramosGlobales}
                    disabled={guardando}
                  >
                    {t("Aplicar a días abiertos")}
                  </button>
                </div>
              </div>
            </section>

            <section aria-labelledby="titulo-horario-habitual">
              <h3 id="titulo-horario-habitual" className="campo__etiqueta">
                {t("Horario habitual")}
              </h3>
              <div className="horario-editor">
                {DIAS_HORARIO.map(({ clave, nombre }) => {
                  const tramos = centro[clave] ?? [];
                  const abierto = tramos.length > 0;
                  return (
                    <div key={clave} className="horario-dia">
                      <div className="horario-dia__cabecera">
                        <h3>{t(nombre)}</h3>
                        <label className="campo-opcion">
                          <input
                            type="checkbox"
                            checked={abierto}
                            onChange={(evento) =>
                              activarDia(clave, evento.target.checked)
                            }
                            disabled={guardando}
                          />
                          <span>
                            {abierto ? t("Abierto") : t("Cerrado")}
                          </span>
                        </label>
                      </div>
                      {abierto && (
                        <>
                          <div className="horario-tramos">
                            {tramos.map((tramo, indice) => (
                              <div
                                key={`${clave}-${indice}`}
                                className="horario-tramo"
                              >
                                <div className="campo">
                                  <label
                                    className="campo__etiqueta"
                                    htmlFor={`${clave}-apertura-${indice}`}
                                  >
                                    {t("Apertura")}
                                  </label>
                                  <input
                                    id={`${clave}-apertura-${indice}`}
                                    type="time"
                                    className="campo__control"
                                    value={tramo.apertura}
                                    onChange={(evento) =>
                                      actualizarTramosDia(
                                        clave,
                                        (anteriores) =>
                                          anteriores.map((elemento, posicion) =>
                                            posicion === indice
                                              ? {
                                                  ...elemento,
                                                  apertura:
                                                    evento.target.value,
                                                }
                                              : elemento,
                                          ),
                                      )
                                    }
                                    disabled={guardando}
                                  />
                                </div>
                                <div className="campo">
                                  <label
                                    className="campo__etiqueta"
                                    htmlFor={`${clave}-cierre-${indice}`}
                                  >
                                    {t("Cierre")}
                                  </label>
                                  <input
                                    id={`${clave}-cierre-${indice}`}
                                    type="time"
                                    className="campo__control"
                                    value={tramo.cierre}
                                    onChange={(evento) =>
                                      actualizarTramosDia(
                                        clave,
                                        (anteriores) =>
                                          anteriores.map((elemento, posicion) =>
                                            posicion === indice
                                              ? {
                                                  ...elemento,
                                                  cierre:
                                                    evento.target.value,
                                                }
                                              : elemento,
                                          ),
                                      )
                                    }
                                    disabled={guardando}
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="boton boton--secundario"
                                  onClick={() =>
                                    actualizarTramosDia(
                                      clave,
                                      (anteriores) =>
                                        anteriores.filter(
                                          (_, posicion) =>
                                            posicion !== indice,
                                        ),
                                    )
                                  }
                                  disabled={guardando}
                                >
                                  {t("Quitar")}
                                </button>
                              </div>
                            ))}
                          </div>
                          <div className="acciones-formulario">
                            <button
                              type="button"
                              className="boton boton--secundario"
                              onClick={() =>
                                actualizarTramosDia(clave, (anteriores) => [
                                  ...anteriores,
                                  { ...TRAMO_DEFECTO },
                                ])
                              }
                              disabled={guardando}
                            >
                              {t("Añadir tramo")}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={() => void guardarCentro()}
                disabled={guardando}
                aria-busy={guardando}
              >
                {guardando
                  ? t("Guardando…")
                  : t("Guardar horario del centro")}
              </button>
            </div>
          </div>

          <div className="tarjeta-centro">
            <h2>{t("Días especiales")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Los días especiales tienen prioridad sobre el horario semanal. Sin tramos, el día queda cerrado.",
              )}
            </p>

            {excepciones.length > 0 && (
              <div className="horario-editor">
                {excepciones.map((excepcion, indice) => (
                  <div
                    key={`${excepcion.fecha}-${indice}`}
                    className="horario-excepcion"
                  >
                    <div className="horario-excepcion__datos">
                      <strong>
                        {formatearFechaLocal(excepcion.fecha)}
                      </strong>
                      <span>{t(resumenTramos(excepcion.tramos))}</span>
                    </div>
                    <div className="cliente__acciones">
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={() => editarExcepcion(indice)}
                        disabled={guardando}
                      >
                        {t("Editar")}
                      </button>
                      <button
                        type="button"
                        className="boton boton--peligro"
                        onClick={() => eliminarExcepcion(indice)}
                        disabled={guardando}
                      >
                        {t("Eliminar")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="horario-editor">
              <h3 className="campo__etiqueta">
                {excEditando === null
                  ? t("Añadir día especial")
                  : t("Editar día especial")}
              </h3>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="excepcion-fecha">
                  {t("Fecha")}
                </label>
                <input
                  id="excepcion-fecha"
                  type="date"
                  className="campo__control"
                  value={excFecha}
                  onChange={(evento) => {
                    setExcFecha(evento.target.value);
                    limpiarMensajes();
                  }}
                  disabled={guardando}
                />
              </div>
              <label className="campo-opcion">
                <input
                  type="checkbox"
                  checked={excCerrado}
                  onChange={(evento) => {
                    setExcCerrado(evento.target.checked);
                    limpiarMensajes();
                  }}
                  disabled={guardando}
                />
                <span>{t("Cerrado todo el día")}</span>
              </label>
              {!excCerrado && (
                <div className="horario-tramos">
                  {excTramos.map((tramo, indice) => (
                    <div
                      key={`exc-${indice}`}
                      className="horario-tramo"
                    >
                      <div className="campo">
                        <label
                          className="campo__etiqueta"
                          htmlFor={`exc-apertura-${indice}`}
                        >
                          {t("Apertura")}
                        </label>
                        <input
                          id={`exc-apertura-${indice}`}
                          type="time"
                          className="campo__control"
                          value={tramo.apertura}
                          onChange={(evento) =>
                            actualizarTramoExcepcion(
                              indice,
                              "apertura",
                              evento.target.value,
                            )
                          }
                          disabled={guardando}
                        />
                      </div>
                      <div className="campo">
                        <label
                          className="campo__etiqueta"
                          htmlFor={`exc-cierre-${indice}`}
                        >
                          {t("Cierre")}
                        </label>
                        <input
                          id={`exc-cierre-${indice}`}
                          type="time"
                          className="campo__control"
                          value={tramo.cierre}
                          onChange={(evento) =>
                            actualizarTramoExcepcion(
                              indice,
                              "cierre",
                              evento.target.value,
                            )
                          }
                          disabled={guardando}
                        />
                      </div>
                      {excTramos.length > 1 && (
                        <button
                          type="button"
                          className="boton boton--secundario"
                          onClick={() =>
                            setExcTramos((anteriores) =>
                              anteriores.filter(
                                (_, posicion) => posicion !== indice,
                              ),
                            )
                          }
                          disabled={guardando}
                        >
                          {t("Quitar")}
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="acciones-formulario">
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() =>
                        setExcTramos((anteriores) => [
                          ...anteriores,
                          { ...TRAMO_DEFECTO },
                        ])
                      }
                      disabled={guardando}
                    >
                      {t("Añadir tramo")}
                    </button>
                  </div>
                </div>
              )}
              <div className="acciones-formulario">
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={guardarExcepcion}
                  disabled={guardando}
                >
                  {excEditando === null
                    ? t("Añadir día especial")
                    : t("Guardar día especial")}
                </button>
                {excEditando !== null && (
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={restablecerFormularioExcepcion}
                    disabled={guardando}
                  >
                    {t("Cancelar edición")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="tarjeta-centro">
            <h2>{t("Horario de actividades")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Horario habitual semanal de tus actividades. Es independiente de las sesiones programadas.",
              )}
            </p>

            {actividadesActivas.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("No hay actividades activas disponibles.")}
              </p>
            ) : (
              <>
                <div
                  className="horario-dias-selector"
                  role="group"
                  aria-label={t("Día del horario de actividades")}
                >
                  {DIAS_HORARIO.map(({ clave, nombre }) => (
                    <button
                      key={clave}
                      type="button"
                      className={`filtro-chip${
                        diaActividad === clave
                          ? " filtro-chip--activo"
                          : ""
                      }`}
                      aria-pressed={diaActividad === clave}
                      onClick={() => setDiaActividad(clave)}
                      disabled={guardando}
                    >
                      {t(nombre)}
                    </button>
                  ))}
                </div>

                <div className="horario-tramo">
                  <div className="campo">
                    <label
                      className="campo__etiqueta"
                      htmlFor="horario-actividad"
                    >
                      {t("Actividad")}
                    </label>
                    <select
                      id="horario-actividad"
                      className="campo__control"
                      value={actividadSeleccionada ?? ""}
                      onChange={(evento) => {
                        const valor = Number(evento.target.value);
                        setActividadSeleccionada(
                          Number.isInteger(valor) && valor > 0
                            ? valor
                            : null,
                        );
                        limpiarMensajes();
                      }}
                      disabled={guardando}
                    >
                      {actividadesActivas.map((actividad) => (
                        <option
                          key={actividad.idServicio}
                          value={actividad.idServicio}
                        >
                          {actividad.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="campo">
                    <label
                      className="campo__etiqueta"
                      htmlFor="horario-actividad-hora"
                    >
                      {t("Hora")}
                    </label>
                    <input
                      id="horario-actividad-hora"
                      type="time"
                      className="campo__control"
                      value={horaActividad}
                      onChange={(evento) => {
                        setHoraActividad(evento.target.value);
                        limpiarMensajes();
                      }}
                      disabled={guardando}
                    />
                  </div>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={agregarActividadHorario}
                    disabled={guardando}
                  >
                    {t("Añadir")}
                  </button>
                </div>

                <div className="horario-actividades-lista">
                  {(actividadesHorario[diaActividad] ?? []).length === 0 ? (
                    <p className="campo__ayuda">
                      {t("No hay actividades en este día.")}
                    </p>
                  ) : (
                    (actividadesHorario[diaActividad] ?? []).map(
                      (entrada, indice) => (
                        <div
                          key={`${entrada.idServicio}-${indice}`}
                          className="horario-excepcion"
                        >
                          <div className="horario-excepcion__datos">
                            <strong>
                              {actividades.find(
                                (actividad) =>
                                  actividad.idServicio ===
                                  entrada.idServicio,
                              )?.nombre ??
                                t("Actividad #{id}", {
                                  id: entrada.idServicio,
                                })}
                            </strong>
                            <span>{entrada.hora}</span>
                          </div>
                          <button
                            type="button"
                            className="boton boton--secundario"
                            onClick={() =>
                              eliminarActividadHorario(indice)
                            }
                            disabled={guardando}
                          >
                            {t("Quitar")}
                          </button>
                        </div>
                      ),
                    )
                  )}
                </div>

                <div className="acciones-formulario">
                  <button
                    type="button"
                    className="boton boton--primario"
                    onClick={() => void guardarActividadesHorario()}
                    disabled={guardando}
                    aria-busy={guardando}
                  >
                    {guardando
                      ? t("Guardando…")
                      : t("Guardar horario de actividades")}
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
