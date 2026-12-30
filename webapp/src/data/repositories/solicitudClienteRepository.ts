import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import {
  normalizarSolicitudDocumento,
  type SolicitudBaja,
} from "../models/solicitud";

export interface ResultadoOperacionSolicitudCliente {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaSolicitudesCliente
  extends ResultadoOperacionSolicitudCliente {
  solicitudes?: SolicitudBaja[];
}

const COLECCION_SOLICITUDES = "solicitudes";

export const MENSAJE_PERMISOS_SOLICITUD_CLIENTE =
  "No tienes permisos para gestionar tu solicitud de baja.";
export const MENSAJE_CONEXION_SOLICITUD_CLIENTE =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_SOLICITUD_CLIENTE =
  "No se han podido cargar tus solicitudes. Inténtalo de nuevo.";
export const MENSAJE_CREAR_SOLICITUD_CLIENTE =
  "No se ha podido enviar la solicitud de baja. Inténtalo de nuevo.";
export const MENSAJE_SOLICITUD_PENDIENTE =
  "Ya tienes una solicitud de baja pendiente.";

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
    return MENSAJE_PERMISOS_SOLICITUD_CLIENTE;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_SOLICITUD_CLIENTE;
  }
  return mensajeGenerico;
}

export async function listarSolicitudesCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<ResultadoListaSolicitudesCliente> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_SOLICITUDES),
        where("negocioId", "==", negocioId),
        where("idCliente", "==", clienteId),
      ),
    );
    const solicitudes: SolicitudBaja[] = [];
    for (const documento of instantanea.docs) {
      const solicitud = normalizarSolicitudDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (solicitud) {
        solicitudes.push(solicitud);
      }
    }
    solicitudes.sort((a, b) => b.fechaSolicitud - a.fechaSolicitud);
    return { ok: true, solicitudes };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_SOLICITUD_CLIENTE),
    };
  }
}

export async function crearSolicitudBajaCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
  uid: string,
  motivo: string | null = null,
): Promise<ResultadoOperacionSolicitudCliente> {
  const existentes = await listarSolicitudesCliente(
    db,
    negocioId,
    clienteId,
  );
  if (!existentes.ok) {
    return {
      ok: false,
      mensaje: existentes.mensaje ?? MENSAJE_CARGA_SOLICITUD_CLIENTE,
    };
  }
  if (
    (existentes.solicitudes ?? []).some(
      (solicitud) => solicitud.estado === "PENDIENTE",
    )
  ) {
    return { ok: false, mensaje: MENSAJE_SOLICITUD_PENDIENTE };
  }
  const ahora = Date.now();
  const idSolicitud = `baja_${clienteId}_${ahora}`;
  const datos: Record<string, unknown> = {
    idSolicitud,
    negocioId,
    idCliente: clienteId,
    firebaseUid: uid,
    fechaSolicitud: Timestamp.fromMillis(ahora),
    estado: "PENDIENTE",
    tipo: "BAJA",
  };
  const motivoLimpio = motivo?.trim() ?? "";
  if (motivoLimpio !== "") {
    datos.motivo = motivoLimpio;
  }
  try {
    await setDoc(
      doc(db, COLECCION_SOLICITUDES, idSolicitud),
      datos,
    );
    return { ok: true, mensaje: "Solicitud de baja enviada." };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CREAR_SOLICITUD_CLIENTE),
    };
  }
}
