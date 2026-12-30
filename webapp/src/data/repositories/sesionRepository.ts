import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import type { Actividad } from "../models/actividad";
import { inicioDeHoy } from "../models/fecha";
import {
  compararSesiones,
  construirSesionesProgramadas,
  normalizarProgramacion,
  primeraErrorProgramacion,
  validarDatosEdicionSesion,
  validarProgramacion,
  type DatosEdicionSesion,
  type DatosProgramacion,
  type Sesion,
  type SesionProgramada,
} from "../models/sesion";

export interface ResultadoOperacionSesion {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaSesiones extends ResultadoOperacionSesion {
  sesiones?: Sesion[];
}

export interface ResultadoSesionActualizada extends ResultadoOperacionSesion {
  sesion?: Sesion;
  inscritos?: number;
}

const COLECCION_SESIONES = "sesiones";
const COLECCION_RESERVAS = "reservas";
const COLECCION_CLIENTES = "clientes";
const SUBCOLECCION_AGENDA = "agenda";

export const ID_SESION_MIN = 1_000_000_000;
export const ID_SESION_MAX = 2_000_000_000;
const MAX_INTENTOS_ID = 3;
const MAX_INTENTOS_CASCADA = 3;
const MAX_RESERVAS_POR_SESION = 498;
export const MAX_SESIONES_POR_GENERACION = 400;

export const MENSAJE_PERMISOS_SESIONES =
  "No tienes permisos para gestionar las sesiones.";
export const MENSAJE_CONEXION_SESIONES =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_SESIONES =
  "No se han podido cargar las sesiones. Inténtalo de nuevo.";
export const MENSAJE_GENERAR_SESIONES =
  "No se han podido generar las sesiones. Inténtalo de nuevo.";
export const MENSAJE_ACTIVIDAD_INACTIVA_SESIONES =
  "No se pueden programar sesiones en una actividad de baja.";
export const MENSAJE_SIN_SESIONES =
  "No hay sesiones que generar con las fechas y días seleccionados.";
export const MENSAJE_DEMASIADAS_SESIONES = `El rango seleccionado genera demasiadas sesiones (máximo ${MAX_SESIONES_POR_GENERACION}).`;
export const MENSAJE_ACTUALIZAR_SESION =
  "No se han podido guardar los cambios de la sesión. Inténtalo de nuevo.";
export const MENSAJE_ELIMINAR_SESION =
  "No se han podido eliminar las sesiones de la actividad. Inténtalo de nuevo.";
export const MENSAJE_DEMASIADAS_RESERVAS =
  "Una de las sesiones tiene demasiadas reservas para eliminarse de forma automática. Contacta con soporte.";
export const MENSAJE_SESION_INCONSISTENTE =
  "No se ha podido actualizar la actividad porque una sesión no es coherente. Contacta con soporte.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeFirestore(error: unknown, mensajeGenerico: string): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS_SESIONES;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_SESIONES;
  }
  return mensajeGenerico;
}

function normalizarSesionDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
  idServicioEsperado?: number,
): Sesion | null {
  if (!datos) {
    return null;
  }
  const idSesion = datos.idSesion;
  if (
    typeof idSesion !== "number" ||
    !Number.isInteger(idSesion) ||
    String(idSesion) !== idDocumento
  ) {
    return null;
  }
  if (datos.negocioId !== negocioId) {
    return null;
  }
  const idServicio = datos.idServicio;
  if (
    typeof idServicio !== "number" ||
    !Number.isInteger(idServicio) ||
    (idServicioEsperado !== undefined && idServicio !== idServicioEsperado)
  ) {
    return null;
  }
  const fecha = datos.fecha;
  const hora = datos.hora;
  const duracionMinutos = datos.duracionMinutos;
  const capacidad = datos.capacidad;
  const plazasDisponibles = datos.plazasDisponibles;
  if (
    typeof fecha !== "number" ||
    !Number.isFinite(fecha) ||
    typeof hora !== "string" ||
    typeof duracionMinutos !== "number" ||
    !Number.isInteger(duracionMinutos) ||
    duracionMinutos <= 0 ||
    typeof capacidad !== "number" ||
    !Number.isInteger(capacidad) ||
    capacidad <= 0 ||
    typeof plazasDisponibles !== "number" ||
    !Number.isInteger(plazasDisponibles) ||
    plazasDisponibles < 0
  ) {
    return null;
  }

  return {
    idSesion,
    negocioId,
    idServicio,
    fecha,
    hora,
    duracionMinutos,
    capacidad,
    plazasDisponibles,
    horaDesdeReserva:
      typeof datos.horaDesdeReserva === "string"
        ? datos.horaDesdeReserva
        : null,
  };
}

export async function listarSesionesActividad(
  db: Firestore,
  negocioId: string,
  idServicio: number,
): Promise<ResultadoListaSesiones> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_SESIONES),
        where("negocioId", "==", negocioId),
        where("idServicio", "==", idServicio),
      ),
    );
    const sesiones: Sesion[] = [];
    for (const documento of instantanea.docs) {
      const sesion = normalizarSesionDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
        idServicio,
      );
      if (sesion) {
        sesiones.push(sesion);
      }
    }
    sesiones.sort(compararSesiones);
    return { ok: true, sesiones };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_SESIONES),
    };
  }
}

export async function contarReservasSesion(
  db: Firestore,
  negocioId: string,
  idSesion: number,
): Promise<number | null> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_RESERVAS),
        where("negocioId", "==", negocioId),
        where("sesionId", "==", idSesion),
      ),
    );
    return instantanea.docs.length;
  } catch {
    return null;
  }
}

function generarIdsSesiones(cantidad: number): number[] {
  const rango = ID_SESION_MAX - ID_SESION_MIN;
  const desplazamiento = Math.floor(Math.random() * rango);
  return Array.from(
    { length: cantidad },
    (_, indice) => ID_SESION_MIN + ((desplazamiento + indice) % rango),
  );
}

async function obtenerResumenSesionesActividad(
  db: Firestore,
  negocioId: string,
  idServicio: number,
): Promise<Array<{ id: string; fecha: number }>> {
  const instantanea = await getDocs(
    query(
      collection(db, COLECCION_SESIONES),
      where("negocioId", "==", negocioId),
      where("idServicio", "==", idServicio),
    ),
  );
  return instantanea.docs.map((documento) => {
    const datos = documento.data() as Record<string, unknown> | undefined;
    return {
      id: documento.id,
      fecha:
        datos && typeof datos.fecha === "number"
          ? datos.fecha
          : Number.NaN,
    };
  });
}

async function crearSesionesAtomicas(
  db: Firestore,
  nuevas: SesionProgramada[],
): Promise<ResultadoListaSesiones> {
  for (let intento = 0; intento < MAX_INTENTOS_ID; intento += 1) {
    const ids = generarIdsSesiones(nuevas.length);
    const referencias = ids.map((id) =>
      doc(db, COLECCION_SESIONES, String(id)),
    );
    try {
      const creadas = await runTransaction(db, async (transaccion) => {
        const existentes = [];
        for (const referencia of referencias) {
          existentes.push(await transaccion.get(referencia));
        }
        if (existentes.some((existente) => existente.exists())) {
          return false;
        }
        nuevas.forEach((sesion, indice) => {
          transaccion.set(referencias[indice], {
            idSesion: ids[indice],
            negocioId: sesion.negocioId,
            idServicio: sesion.idServicio,
            fecha: sesion.fecha,
            hora: sesion.hora,
            duracionMinutos: sesion.duracionMinutos,
            capacidad: sesion.capacidad,
            plazasDisponibles: sesion.plazasDisponibles,
            horaDesdeReserva: sesion.horaDesdeReserva,
          });
        });
        return true;
      });

      if (creadas) {
        return {
          ok: true,
          sesiones: nuevas.map((sesion, indice) => ({
            ...sesion,
            idSesion: ids[indice],
          })),
        };
      }
    } catch (error) {
      if (codigoDeError(error) === "permission-denied") {
        continue;
      }
      return {
        ok: false,
        mensaje: mensajeFirestore(error, MENSAJE_GENERAR_SESIONES),
      };
    }
  }
  return { ok: false, mensaje: MENSAJE_GENERAR_SESIONES };
}

export async function generarSesionesActividad(
  db: Firestore,
  negocioId: string,
  actividad: Pick<Actividad, "idServicio" | "activo">,
  datos: DatosProgramacion,
): Promise<ResultadoListaSesiones> {
  if (!actividad.activo) {
    return { ok: false, mensaje: MENSAJE_ACTIVIDAD_INACTIVA_SESIONES };
  }

  const errores = validarProgramacion(datos);
  const primerError = primeraErrorProgramacion(errores);
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const programacion = normalizarProgramacion(datos);
  if (!programacion) {
    return { ok: false, mensaje: MENSAJE_GENERAR_SESIONES };
  }

  const nuevas = construirSesionesProgramadas(
    negocioId,
    actividad.idServicio,
    programacion,
  );
  if (nuevas.length === 0) {
    return { ok: false, mensaje: MENSAJE_SIN_SESIONES };
  }
  if (nuevas.length > MAX_SESIONES_POR_GENERACION) {
    return { ok: false, mensaje: MENSAJE_DEMASIADAS_SESIONES };
  }

  try {
    const desde = inicioDeHoy();
    const existentes = await obtenerResumenSesionesActividad(
      db,
      negocioId,
      actividad.idServicio,
    );
    const futuras = existentes.filter(
      (sesion) =>
        !Number.isNaN(sesion.fecha) && sesion.fecha >= desde,
    );
    for (const sesion of futuras) {
      const resultado = await eliminarSesionConReservas(
        db,
        negocioId,
        sesion.id,
      );
      if (!resultado.ok) {
        return resultado;
      }
    }
    return await crearSesionesAtomicas(db, nuevas);
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_GENERAR_SESIONES),
    };
  }
}

export async function actualizarSesion(
  db: Firestore,
  negocioId: string,
  sesion: Sesion,
  datos: DatosEdicionSesion,
): Promise<ResultadoSesionActualizada> {
  const errores = validarDatosEdicionSesion(datos);
  const primerError =
    errores.fecha ??
    errores.hora ??
    errores.apertura ??
    errores.duracion ??
    errores.capacidad ??
    null;
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }

  const contadas = await contarReservasSesion(
    db,
    negocioId,
    sesion.idSesion,
  );
  const inscritos =
    contadas ?? Math.max(0, sesion.capacidad - sesion.plazasDisponibles);
  const plazasDisponibles = Math.max(0, datos.capacidad - inscritos);
  const actualizada: Sesion = {
    ...sesion,
    ...datos,
    plazasDisponibles,
  };

  try {
    await updateDoc(doc(db, COLECCION_SESIONES, String(sesion.idSesion)), {
      fecha: datos.fecha,
      hora: datos.hora,
      duracionMinutos: datos.duracionMinutos,
      capacidad: datos.capacidad,
      plazasDisponibles,
      horaDesdeReserva: datos.horaDesdeReserva,
    });
    return { ok: true, sesion: actualizada, inscritos };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ACTUALIZAR_SESION),
    };
  }
}

export async function eliminarSesionConReservas(
  db: Firestore,
  negocioId: string,
  sesionId: string,
): Promise<ResultadoOperacionSesion> {
  const sesionIdNumero = Number(sesionId);
  if (!Number.isInteger(sesionIdNumero)) {
    return { ok: false, mensaje: MENSAJE_SESION_INCONSISTENTE };
  }

  for (let intento = 0; intento < MAX_INTENTOS_CASCADA; intento += 1) {
    try {
      const reservasSnap = await getDocs(
        query(
          collection(db, COLECCION_RESERVAS),
          where("negocioId", "==", negocioId),
          where("sesionId", "==", sesionIdNumero),
        ),
      );
      if (reservasSnap.docs.length > MAX_RESERVAS_POR_SESION) {
        return { ok: false, mensaje: MENSAJE_DEMASIADAS_RESERVAS };
      }

      const reservas = reservasSnap.docs.map((documento) => {
        const datos = documento.data() as Record<string, unknown> | undefined;
        const clienteId = datos?.clienteId;
        return {
          ref: documento.ref,
          clienteId:
            typeof clienteId === "number" || typeof clienteId === "string"
              ? String(clienteId)
              : null,
        };
      });
      const clientes = reservas
        .map((reserva) => reserva.clienteId)
        .filter((clienteId): clienteId is string => clienteId !== null);
      const sesionRef = doc(db, COLECCION_SESIONES, sesionId);
      let fechaSesion: number | null = null;

      const estado = await runTransaction(db, async (transaccion) => {
        const sesionSnap = await transaccion.get(sesionRef);
        if (!sesionSnap.exists()) {
          return reservas.length > 0 ? "huerfana" : "inexistente";
        }
        const datos = sesionSnap.data() as Record<string, unknown> | undefined;
        if (datos && typeof datos.fecha === "number") {
          fechaSesion = datos.fecha;
        }
        for (const reserva of reservas) {
          transaccion.delete(reserva.ref);
        }
        transaccion.delete(sesionRef);
        return "eliminada";
      });

      if (estado === "huerfana") {
        return { ok: false, mensaje: MENSAJE_SESION_INCONSISTENTE };
      }
      if (estado === "eliminada" && fechaSesion !== null) {
        await limpiarAgendasSesionEliminada(db, sesionId, fechaSesion, clientes);
      }
      return { ok: true };
    } catch (error) {
      if (
        codigoDeError(error) === "aborted" &&
        intento < MAX_INTENTOS_CASCADA - 1
      ) {
        continue;
      }
      return {
        ok: false,
        mensaje: mensajeFirestore(error, MENSAJE_ELIMINAR_SESION),
      };
    }
  }

  return { ok: false, mensaje: MENSAJE_ELIMINAR_SESION };
}

async function limpiarAgendasSesionEliminada(
  db: Firestore,
  sesionId: string,
  fecha: number,
  clientes: string[],
): Promise<void> {
  const claveSesion = String(sesionId);
  for (const clienteId of new Set(clientes)) {
    try {
      const agendaRef = doc(
        db,
        COLECCION_CLIENTES,
        clienteId,
        SUBCOLECCION_AGENDA,
        String(fecha),
      );
      const agendaSnap = await getDoc(agendaRef);
      if (!agendaSnap.exists()) {
        continue;
      }
      const datos = agendaSnap.data() as Record<string, unknown> | undefined;
      const sesionesAgenda =
        datos &&
        typeof datos.sesiones === "object" &&
        datos.sesiones !== null
          ? (datos.sesiones as Record<string, unknown>)
          : {};
      if (!(claveSesion in sesionesAgenda)) {
        continue;
      }
      const restantes = { ...sesionesAgenda };
      delete restantes[claveSesion];
      if (Object.keys(restantes).length === 0) {
        await deleteDoc(agendaRef);
      } else {
        await updateDoc(agendaRef, { sesiones: restantes });
      }
    } catch {
      // La agenda es derivada: un fallo de limpieza no revierte la baja.
    }
  }
}
