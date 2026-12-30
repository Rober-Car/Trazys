import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  normalizarReservaClienteDocumento,
  normalizarServicioCliente,
  normalizarSesionClienteDocumento,
  type ReservaCliente,
  type ServicioCliente,
  type SesionCliente,
} from "../models/reservaCliente";

export interface ResultadoOperacionReservaCliente {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoServiciosCliente
  extends ResultadoOperacionReservaCliente {
  servicios?: ServicioCliente[];
}

export interface ResultadoSesionesCliente
  extends ResultadoOperacionReservaCliente {
  sesiones?: SesionCliente[];
}

export interface ResultadoReservasCliente
  extends ResultadoOperacionReservaCliente {
  reservas?: ReservaCliente[];
}

export interface ResultadoSesionCliente
  extends ResultadoOperacionReservaCliente {
  sesion?: SesionCliente | null;
}

const COLECCION_SERVICIOS = "servicios";
const COLECCION_SESIONES = "sesiones";
const COLECCION_RESERVAS = "reservas";
const REGION_FUNCIONES = "europe-west1";

export const MENSAJE_PERMISOS_RESERVA_CLIENTE =
  "No tienes permisos para realizar esta operación.";
export const MENSAJE_CONEXION_RESERVA_CLIENTE =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_RESERVA_CLIENTE =
  "No se han podido cargar las reservas. Inténtalo de nuevo.";
export const MENSAJE_RESERVAR_CLIENTE =
  "No se ha podido realizar la reserva. Inténtalo de nuevo.";
export const MENSAJE_CANCELAR_CLIENTE =
  "No se ha podido cancelar la reserva. Inténtalo de nuevo.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeDeError(
  error: unknown,
  mensajeGenerico: string,
): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied" || codigo === "functions/permission-denied") {
    return MENSAJE_PERMISOS_RESERVA_CLIENTE;
  }
  if (
    codigo === "unavailable" ||
    codigo === "deadline-exceeded" ||
    codigo === "functions/unavailable" ||
    codigo === "functions/deadline-exceeded" ||
    codigo === "auth/network-request-failed"
  ) {
    return MENSAJE_CONEXION_RESERVA_CLIENTE;
  }
  return mensajeGenerico;
}

export async function listarServiciosContratadosCliente(
  db: Firestore,
  negocioId: string,
  idsServicios: number[],
): Promise<ResultadoServiciosCliente> {
  try {
    const servicios: ServicioCliente[] = [];
    for (const idServicio of [...new Set(idsServicios)]) {
      try {
        const documento = await getDoc(
          doc(db, COLECCION_SERVICIOS, String(idServicio)),
        );
        if (!documento.exists()) {
          continue;
        }
        const servicio = normalizarServicioCliente(
          documento.id,
          documento.data() as Record<string, unknown> | undefined,
          negocioId,
        );
        if (servicio) {
          servicios.push(servicio);
        }
      } catch (error) {
        if (codigoDeError(error) === "permission-denied") {
          continue;
        }
        return {
          ok: false,
          mensaje: mensajeDeError(error, MENSAJE_CARGA_RESERVA_CLIENTE),
        };
      }
    }
    servicios.sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
    return { ok: true, servicios };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeDeError(error, MENSAJE_CARGA_RESERVA_CLIENTE),
    };
  }
}

export async function listarSesionesServicioCliente(
  db: Firestore,
  negocioId: string,
  idServicio: number,
): Promise<ResultadoSesionesCliente> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_SESIONES),
        where("idServicio", "==", idServicio),
        where("negocioId", "==", negocioId),
      ),
    );
    const sesiones: SesionCliente[] = [];
    for (const documento of instantanea.docs) {
      const sesion = normalizarSesionClienteDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
        idServicio,
      );
      if (sesion) {
        sesiones.push(sesion);
      }
    }
    return { ok: true, sesiones };
  } catch (error) {
    if (codigoDeError(error) === "permission-denied") {
      return { ok: true, sesiones: [] };
    }
    return {
      ok: false,
      mensaje: mensajeDeError(error, MENSAJE_CARGA_RESERVA_CLIENTE),
    };
  }
}

export async function listarReservasCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<ResultadoReservasCliente> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_RESERVAS),
        where("negocioId", "==", negocioId),
        where("clienteId", "==", clienteId),
      ),
    );
    const reservas: ReservaCliente[] = [];
    for (const documento of instantanea.docs) {
      const reserva = normalizarReservaClienteDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (reserva) {
        reservas.push(reserva);
      }
    }
    return { ok: true, reservas };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeDeError(error, MENSAJE_CARGA_RESERVA_CLIENTE),
    };
  }
}

export async function obtenerSesionClientePorId(
  db: Firestore,
  negocioId: string,
  idSesion: number,
): Promise<ResultadoSesionCliente> {
  try {
    const documento = await getDoc(
      doc(db, COLECCION_SESIONES, String(idSesion)),
    );
    if (!documento.exists()) {
      return { ok: true, sesion: null };
    }
    return {
      ok: true,
      sesion: normalizarSesionClienteDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      ),
    };
  } catch (error) {
    if (codigoDeError(error) === "permission-denied") {
      return { ok: true, sesion: null };
    }
    return {
      ok: false,
      mensaje: mensajeDeError(error, MENSAJE_CARGA_RESERVA_CLIENTE),
    };
  }
}

export function traducirMensajeReserva(
  mensajeServidor: string,
): string | null {
  const mensaje = mensajeServidor.trim();
  const minusculas = mensaje.toLocaleLowerCase("es");
  if (minusculas.includes("dado de baja")) {
    return "Estás dado de baja y no puedes reservar.";
  }
  if (minusculas.includes("no está activa")) {
    return "Tu cuenta no está activa para reservar.";
  }
  if (
    minusculas.includes("sesión no existe") ||
    minusculas.includes("sesion no existe")
  ) {
    return "La sesión ya no existe.";
  }
  if (minusculas.includes("sesión no pertenece")) {
    return "La sesión no pertenece a tu centro.";
  }
  if (minusculas.includes("servicio está inactivo")) {
    return "El servicio está inactivo.";
  }
  if (minusculas.includes("no tienes contratado")) {
    return "No tienes contratado este servicio.";
  }
  if (minusculas.includes("no hay plazas") || minusculas.includes("sin plazas")) {
    return "No quedan plazas disponibles.";
  }
  if (minusculas.includes("se abren a las") || minusculas.includes("abren a las")) {
    const hora = /\d{1,2}:\d{2}/.exec(mensaje)?.[0] ?? "";
    return `Las reservas se abren a las ${hora}.`;
  }
  if (minusculas.includes("combinarse") || minusculas.includes("no permite combinar")) {
    return "Esta actividad no puede combinarse con otra reserva el mismo día.";
  }
  if (minusculas.includes("ya tienes una reserva") || minusculas.includes("ya reservada")) {
    return "Ya tienes una reserva para esta sesión.";
  }
  if (minusculas.includes("no pertenece a tu cuenta")) {
    return "La reserva no pertenece a tu cuenta.";
  }
  if (minusculas.includes("sesión ha cambiado") || minusculas.includes("sesion ha cambiado")) {
    return "La sesión ha cambiado. Recarga e inténtalo de nuevo.";
  }
  return null;
}

async function invocarFuncionReserva(
  app: FirebaseApp,
  nombre: "reservar" | "cancelarReserva",
  sesionId: number,
): Promise<ResultadoOperacionReservaCliente> {
  try {
    const funciones = getFunctions(app, REGION_FUNCIONES);
    const llamable = httpsCallable(funciones, nombre);
    await llamable({ sesionId });
    return { ok: true };
  } catch (error) {
    const codigo = codigoDeError(error);
    const mensajeError =
      typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
    const traducido = traducirMensajeReserva(mensajeError);
    if (traducido) {
      return { ok: false, mensaje: traducido };
    }
    if (
      codigo === "functions/unauthenticated" ||
      codigo === "auth/unauthenticated"
    ) {
      return { ok: false, mensaje: "No hay ninguna sesión activa." };
    }
    if (
      codigo === "functions/unavailable" ||
      codigo === "functions/deadline-exceeded" ||
      codigo === "functions/aborted" ||
      codigo === "auth/network-request-failed"
    ) {
      return { ok: false, mensaje: MENSAJE_CONEXION_RESERVA_CLIENTE };
    }
    return {
      ok: false,
      mensaje:
        nombre === "reservar"
          ? MENSAJE_RESERVAR_CLIENTE
          : MENSAJE_CANCELAR_CLIENTE,
    };
  }
}

export function reservarSesion(
  app: FirebaseApp,
  sesionId: number,
): Promise<ResultadoOperacionReservaCliente> {
  return invocarFuncionReserva(app, "reservar", sesionId);
}

export function cancelarReservaSesion(
  app: FirebaseApp,
  sesionId: number,
): Promise<ResultadoOperacionReservaCliente> {
  return invocarFuncionReserva(app, "cancelarReserva", sesionId);
}
