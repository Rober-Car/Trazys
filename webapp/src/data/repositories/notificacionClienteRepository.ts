import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  normalizarNotificacionBuzon,
  type NotificacionBuzon,
} from "../models/notificacionCliente";

export interface ResultadoOperacionNotificacionCliente {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaNotificacionesCliente
  extends ResultadoOperacionNotificacionCliente {
  notificaciones?: NotificacionBuzon[];
}

const COLECCION_BUZON = "notificaciones_por_destinatario";

export const MENSAJE_PERMISOS_NOTIFICACIONES_CLIENTE =
  "No tienes permisos para gestionar tus notificaciones.";
export const MENSAJE_CONEXION_NOTIFICACIONES_CLIENTE =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_NOTIFICACIONES_CLIENTE =
  "No se han podido cargar tus notificaciones. Inténtalo de nuevo.";
export const MENSAJE_ACCION_NOTIFICACION_CLIENTE =
  "No se ha podido actualizar la notificación. Inténtalo de nuevo.";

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
    return MENSAJE_PERMISOS_NOTIFICACIONES_CLIENTE;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_NOTIFICACIONES_CLIENTE;
  }
  return mensajeGenerico;
}

export async function listarNotificacionesCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<ResultadoListaNotificacionesCliente> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_BUZON),
        where("negocioId", "==", negocioId),
        where("clienteId", "==", clienteId),
      ),
    );
    const notificaciones: NotificacionBuzon[] = [];
    for (const documento of instantanea.docs) {
      const notificacion = normalizarNotificacionBuzon(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
        clienteId,
      );
      if (notificacion) {
        notificaciones.push(notificacion);
      }
    }
    notificaciones.sort((a, b) => b.fechaEnvio - a.fechaEnvio);
    return { ok: true, notificaciones };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(
        error,
        MENSAJE_CARGA_NOTIFICACIONES_CLIENTE,
      ),
    };
  }
}

export async function marcarNotificacionClienteLeida(
  db: Firestore,
  idBuzon: string,
): Promise<ResultadoOperacionNotificacionCliente> {
  try {
    await updateDoc(doc(db, COLECCION_BUZON, idBuzon), {
      leida: true,
      fechaLeida: Timestamp.now(),
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(
        error,
        MENSAJE_ACCION_NOTIFICACION_CLIENTE,
      ),
    };
  }
}

export async function eliminarNotificacionCliente(
  db: Firestore,
  idBuzon: string,
): Promise<ResultadoOperacionNotificacionCliente> {
  try {
    await deleteDoc(doc(db, COLECCION_BUZON, idBuzon));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(
        error,
        MENSAJE_ACCION_NOTIFICACION_CLIENTE,
      ),
    };
  }
}
