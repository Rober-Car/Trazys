export type ModoDestino = "INDIVIDUAL" | "GRUPO" | "TODOS";

export type FiltroTipoNotificacion =
  | "TODOS"
  | "INDIVIDUALES"
  | "GRUPALES"
  | "AUTOMATICAS";

export interface NotificacionAdmin {
  id: string;
  titulo: string;
  mensaje: string;
  tipo: string;
  origen: string;
  modoDestino: ModoDestino;
  idsClientes: number[];
  clienteId: number | null;
  fechaCreacion: number;
  fechaEnvio: number | null;
  programada: boolean;
  fechaProgramada: number | null;
  estado: string;
}

export interface LecturaNotificacion {
  leidas: number;
  total: number;
}

export interface ConfiguracionNotificaciones {
  morosidadActiva: boolean;
  recordatorioHoras: number;
  bajaConfirmadaActiva: boolean;
  bajaRechazadaActiva: boolean;
  cambioHorarioActiva: boolean;
}

export interface DestinatarioResuelto {
  idCliente: number;
  firebaseUid: string;
}

export interface ResolucionDestinatarios {
  destinatarios: DestinatarioResuelto[];
  omitidos: number;
  totalObjetivo: number;
}

export interface BorradorNotificacion {
  titulo: string;
  mensaje: string;
  modoDestino: ModoDestino;
  clienteId: number | null;
  idsSeleccionados: number[];
  programada: boolean;
  fechaProgramada: number | null;
}

export type ErroresNotificacion = Partial<
  Record<"titulo" | "mensaje" | "destino" | "fechaProgramada", string>
>;

export const MENSAJE_TITULO_NOTIFICACION = "El título es obligatorio.";
export const MENSAJE_MENSAJE_NOTIFICACION = "El mensaje es obligatorio.";
export const MENSAJE_CLIENTE_NOTIFICACION = "Selecciona un cliente.";
export const MENSAJE_GRUPO_NOTIFICACION =
  "Selecciona al menos un cliente.";
export const MENSAJE_FECHA_NOTIFICACION =
  "La fecha programada debe ser futura.";

export function configuracionPorDefecto(): ConfiguracionNotificaciones {
  return {
    morosidadActiva: false,
    recordatorioHoras: 0,
    bajaConfirmadaActiva: true,
    bajaRechazadaActiva: true,
    cambioHorarioActiva: false,
  };
}

export function idDeBuzon(
  clienteId: number,
  notificacionId: string,
): string {
  return `${clienteId}_${notificacionId}`;
}

export function generarIdNotificacion(): string {
  return `n_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
}

export function fechaAMilisegundos(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  if (typeof valor !== "object" || valor === null) {
    return null;
  }
  const candidato = valor as {
    toMillis?: unknown;
    seconds?: unknown;
    nanoseconds?: unknown;
  };
  if (typeof candidato.toMillis === "function") {
    const ms = (candidato.toMillis as () => unknown)();
    if (typeof ms === "number" && Number.isFinite(ms)) {
      return ms;
    }
  }
  if (typeof candidato.seconds === "number") {
    const nanos =
      typeof candidato.nanoseconds === "number"
        ? candidato.nanoseconds
        : 0;
    return candidato.seconds * 1000 + Math.floor(nanos / 1_000_000);
  }
  return null;
}

function enteroDe(valor: unknown): number | null {
  return typeof valor === "number" && Number.isInteger(valor)
    ? valor
    : null;
}

function esModoDestino(valor: unknown): valor is ModoDestino {
  return (
    valor === "INDIVIDUAL" || valor === "GRUPO" || valor === "TODOS"
  );
}

export function normalizarNotificacionDocumento(
  id: string,
  datos: Record<string, unknown> | undefined,
): NotificacionAdmin | null {
  if (!datos) {
    return null;
  }
  const titulo = datos.titulo;
  const mensaje = datos.mensaje;
  const fechaCreacion = fechaAMilisegundos(datos.fechaCreacion);
  if (
    typeof titulo !== "string" ||
    typeof mensaje !== "string" ||
    fechaCreacion === null
  ) {
    return null;
  }
  return {
    id,
    titulo,
    mensaje,
    tipo: typeof datos.tipo === "string" ? datos.tipo : "MANUAL",
    origen: typeof datos.origen === "string" ? datos.origen : "MANUAL",
    modoDestino: esModoDestino(datos.modoDestino)
      ? datos.modoDestino
      : "TODOS",
    idsClientes: Array.isArray(datos.idsClientes)
      ? datos.idsClientes
          .map(enteroDe)
          .filter((valor): valor is number => valor !== null)
      : [],
    clienteId: enteroDe(datos.clienteId),
    fechaCreacion,
    fechaEnvio: fechaAMilisegundos(datos.fechaEnvio),
    programada: datos.programada === true,
    fechaProgramada: fechaAMilisegundos(datos.fechaProgramada),
    estado: typeof datos.estado === "string" ? datos.estado : "PENDIENTE",
  };
}

export function normalizarConfiguracionDocumento(
  datos: Record<string, unknown> | undefined,
): ConfiguracionNotificaciones {
  const defecto = configuracionPorDefecto();
  if (!datos) {
    return defecto;
  }
  const morosidad =
    typeof datos.morosidad === "object" && datos.morosidad !== null
      ? (datos.morosidad as Record<string, unknown>)
      : null;
  const bajaConfirmada =
    typeof datos.bajaConfirmada === "object" &&
    datos.bajaConfirmada !== null
      ? (datos.bajaConfirmada as Record<string, unknown>)
      : null;
  const bajaRechazada =
    typeof datos.bajaRechazada === "object" &&
    datos.bajaRechazada !== null
      ? (datos.bajaRechazada as Record<string, unknown>)
      : null;
  const cambioHorario =
    typeof datos.cambioHorario === "object" &&
    datos.cambioHorario !== null
      ? (datos.cambioHorario as Record<string, unknown>)
      : null;

  return {
    morosidadActiva:
      typeof morosidad?.activa === "boolean"
        ? morosidad.activa
        : defecto.morosidadActiva,
    recordatorioHoras:
      typeof morosidad?.recordatorioHoras === "number" &&
      Number.isInteger(morosidad.recordatorioHoras)
        ? morosidad.recordatorioHoras
        : defecto.recordatorioHoras,
    bajaConfirmadaActiva:
      typeof bajaConfirmada?.activa === "boolean"
        ? bajaConfirmada.activa
        : defecto.bajaConfirmadaActiva,
    bajaRechazadaActiva:
      typeof bajaRechazada?.activa === "boolean"
        ? bajaRechazada.activa
        : defecto.bajaRechazadaActiva,
    cambioHorarioActiva:
      typeof cambioHorario?.activa === "boolean"
        ? cambioHorario.activa
        : defecto.cambioHorarioActiva,
  };
}

export function fechaRelevanteNotificacion(
  notificacion: NotificacionAdmin,
): number {
  return (
    notificacion.fechaEnvio ??
    notificacion.fechaProgramada ??
    notificacion.fechaCreacion
  );
}

export function esAutomaticaNotificacion(
  notificacion: NotificacionAdmin,
): boolean {
  return notificacion.origen !== "MANUAL";
}

export function esIndividualNotificacion(
  notificacion: NotificacionAdmin,
): boolean {
  return (
    !esAutomaticaNotificacion(notificacion) &&
    notificacion.modoDestino === "INDIVIDUAL"
  );
}

export function esGrupalNotificacion(
  notificacion: NotificacionAdmin,
): boolean {
  return (
    !esAutomaticaNotificacion(notificacion) &&
    notificacion.modoDestino !== "INDIVIDUAL"
  );
}

export function cumpleFiltroTipoNotificacion(
  notificacion: NotificacionAdmin,
  filtro: FiltroTipoNotificacion,
): boolean {
  switch (filtro) {
    case "TODOS":
      return true;
    case "INDIVIDUALES":
      return esIndividualNotificacion(notificacion);
    case "GRUPALES":
      return esGrupalNotificacion(notificacion);
    case "AUTOMATICAS":
      return esAutomaticaNotificacion(notificacion);
  }
}

export function filtrarNotificaciones(
  notificaciones: NotificacionAdmin[],
  filtro: FiltroTipoNotificacion,
  desdeInclusive: number | null,
  hastaInclusive: number | null,
): NotificacionAdmin[] {
  return notificaciones.filter((notificacion) => {
    if (!cumpleFiltroTipoNotificacion(notificacion, filtro)) {
      return false;
    }
    const fecha = fechaRelevanteNotificacion(notificacion);
    if (desdeInclusive !== null && fecha < desdeInclusive) {
      return false;
    }
    if (hastaInclusive !== null && fecha > hastaInclusive) {
      return false;
    }
    return true;
  });
}

export function esCancelableNotificacion(
  notificacion: NotificacionAdmin,
): boolean {
  return notificacion.programada && notificacion.estado === "PROGRAMADA";
}

export function esRetirableNotificacion(estado: string | null): boolean {
  return estado === "PENDIENTE" || estado === "ENVIADA";
}

export function etiquetaTipoNotificacion(tipo: string): string {
  switch (tipo) {
    case "MOROSIDAD":
      return "Morosidad";
    case "BAJA_CONFIRMADA":
      return "Baja confirmada";
    case "PROGRAMADA":
      return "Programada";
    case "SOLICITUD_BAJA":
      return "Solicitud de baja";
    case "SOLICITUD_RECHAZADA":
      return "Solicitud rechazada";
    case "CAMBIO_HORARIO":
      return "Cambio de horario";
    case "VINCULACION":
      return "Vinculación";
    default:
      return "Manual";
  }
}

export function descripcionDestinoNotificacion(
  notificacion: NotificacionAdmin,
): string {
  switch (notificacion.modoDestino) {
    case "INDIVIDUAL":
      return "Individual";
    case "GRUPO":
      return `Grupo (${notificacion.idsClientes.length})`;
    case "TODOS":
      return `Todos (${notificacion.idsClientes.length})`;
  }
}

export function textoLecturaNotificacion(
  lectura: LecturaNotificacion,
): string {
  if (lectura.total <= 1) {
    return lectura.leidas >= 1 ? "Leída" : "Sin leer";
  }
  return `${lectura.leidas}/${lectura.total} leídas`;
}

export function etiquetaFiltroTipo(
  filtro: FiltroTipoNotificacion,
): string {
  switch (filtro) {
    case "TODOS":
      return "Todos";
    case "INDIVIDUALES":
      return "Individuales";
    case "GRUPALES":
      return "Grupales";
    case "AUTOMATICAS":
      return "Automáticas";
  }
}

export function validarBorradorNotificacion(
  borrador: BorradorNotificacion,
  ahora: number = Date.now(),
): ErroresNotificacion {
  const errores: ErroresNotificacion = {};
  if (borrador.titulo.trim() === "") {
    errores.titulo = MENSAJE_TITULO_NOTIFICACION;
  }
  if (borrador.mensaje.trim() === "") {
    errores.mensaje = MENSAJE_MENSAJE_NOTIFICACION;
  }
  if (
    borrador.modoDestino === "INDIVIDUAL" &&
    (borrador.clienteId === null ||
      !Number.isInteger(borrador.clienteId) ||
      borrador.clienteId <= 0)
  ) {
    errores.destino = MENSAJE_CLIENTE_NOTIFICACION;
  }
  if (
    borrador.modoDestino === "GRUPO" &&
    borrador.idsSeleccionados.length === 0
  ) {
    errores.destino = MENSAJE_GRUPO_NOTIFICACION;
  }
  if (borrador.programada) {
    if (
      borrador.fechaProgramada === null ||
      !Number.isFinite(borrador.fechaProgramada) ||
      borrador.fechaProgramada <= ahora
    ) {
      errores.fechaProgramada = MENSAJE_FECHA_NOTIFICACION;
    }
  }
  return errores;
}

export function primerErrorNotificacion(
  errores: ErroresNotificacion,
): string | null {
  return (
    errores.titulo ??
    errores.mensaje ??
    errores.destino ??
    errores.fechaProgramada ??
    null
  );
}

export function formatearFechaHoraLocal(ms: number): string {
  const fecha = new Date(ms);
  const dos = (valor: number) => String(valor).padStart(2, "0");
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${fecha.getFullYear()} ${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

export function formatearFechaHoraInput(ms: number): string {
  const fecha = new Date(ms);
  const dos = (valor: number) => String(valor).padStart(2, "0");
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

export function parsearFechaHoraLocalInput(valor: string): number | null {
  const coincidencia =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor.trim());
  if (!coincidencia) {
    return null;
  }
  const [anio, mes, dia, hora, minuto] = coincidencia
    .slice(1)
    .map(Number);
  const fecha = new Date(anio, mes - 1, dia, hora, minuto, 0, 0);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia ||
    fecha.getHours() !== hora ||
    fecha.getMinutes() !== minuto
  ) {
    return null;
  }
  return fecha.getTime();
}
