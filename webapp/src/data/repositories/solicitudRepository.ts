import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  idDeBuzon,
  type ConfiguracionNotificaciones,
} from "../models/notificacion";
import {
  idNotificacionBajaRechazada,
  normalizarSolicitudDocumento,
  type SolicitudBaja,
} from "../models/solicitud";
import { aplicarConsecuenciasBajaCliente } from "./clienteRepository";
import { obtenerConfiguracion } from "./notificacionRepository";

export interface ResultadoOperacionSolicitud {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaSolicitudes
  extends ResultadoOperacionSolicitud {
  solicitudes?: SolicitudBaja[];
}

const COLECCION_SOLICITUDES = "solicitudes";
const COLECCION_CLIENTES = "clientes";
const COLECCION_NOTIFICACIONES = "notificaciones";
const COLECCION_BUZON = "notificaciones_por_destinatario";

export const MENSAJE_PERMISOS_SOLICITUDES =
  "No tienes permisos para gestionar esta solicitud.";
export const MENSAJE_CONEXION_SOLICITUDES =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_SOLICITUDES =
  "No se han podido cargar las solicitudes. Inténtalo de nuevo.";
export const MENSAJE_ACEPTAR_SOLICITUD =
  "No se ha podido aceptar la solicitud. Inténtalo de nuevo.";
export const MENSAJE_RECHAZAR_SOLICITUD =
  "No se ha podido rechazar la solicitud. Inténtalo de nuevo.";
export const MENSAJE_ELIMINAR_SOLICITUD =
  "No se ha podido eliminar la solicitud. Inténtalo de nuevo.";
export const MENSAJE_SOLICITUD_GESTIONADA =
  "La solicitud ya fue gestionada.";
export const MENSAJE_SOLICITUD_NO_ENCONTRADA =
  "La solicitud no existe.";

const TITULO_BAJA_RECHAZADA_ES = "Solicitud de baja rechazada";
const TITULO_BAJA_RECHAZADA_EN = "Cancellation request rejected";
const MENSAJE_BAJA_RECHAZADA_ES =
  "Tu solicitud de baja ha sido rechazada. Puedes volver a solicitarla si lo necesitas.";
const MENSAJE_BAJA_RECHAZADA_EN =
  "Your cancellation request has been rejected. You can request it again if needed.";
const SUBTIPO_BAJA_RECHAZADA = "RECHAZADA";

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
    return MENSAJE_PERMISOS_SOLICITUDES;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_SOLICITUDES;
  }
  return mensajeGenerico;
}

export async function listarSolicitudes(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaSolicitudes> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_SOLICITUDES),
        where("negocioId", "==", negocioId),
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
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_SOLICITUDES),
    };
  }
}

export async function aceptarSolicitud(
  db: Firestore,
  negocioId: string,
  solicitud: SolicitudBaja,
  uid: string,
  fechaBajaMs: number,
): Promise<ResultadoOperacionSolicitud> {
  const solicitudRef = doc(
    db,
    COLECCION_SOLICITUDES,
    solicitud.idSolicitud,
  );
  const clienteRef = doc(
    db,
    COLECCION_CLIENTES,
    String(solicitud.idCliente),
  );
  try {
    const estado = await runTransaction(db, async (transaccion) => {
      const solicitudSnap = await transaccion.get(solicitudRef);
      if (!solicitudSnap.exists()) {
        return "no-existe";
      }
      const datos = solicitudSnap.data() as
        | Record<string, unknown>
        | undefined;
      if (!datos || datos.negocioId !== negocioId) {
        return "ajena";
      }
      if (datos.estado !== "PENDIENTE") {
        return "gestionada";
      }
      transaccion.update(solicitudRef, {
        estado: "ACEPTADA",
        fechaResolucion: Timestamp.fromMillis(fechaBajaMs),
        resueltaPor: uid,
      });
      transaccion.update(clienteRef, {
        estado: "BAJA",
        fechaBaja: Timestamp.fromMillis(fechaBajaMs),
      });
      return "aceptada";
    });
    if (estado === "no-existe") {
      return { ok: false, mensaje: MENSAJE_SOLICITUD_NO_ENCONTRADA };
    }
    if (estado === "ajena") {
      return { ok: false, mensaje: MENSAJE_PERMISOS_SOLICITUDES };
    }
    if (estado === "gestionada") {
      return { ok: false, mensaje: MENSAJE_SOLICITUD_GESTIONADA };
    }
    await aplicarConsecuenciasBajaCliente(
      db,
      negocioId,
      {
        idCliente: solicitud.idCliente,
        firebaseUid: solicitud.firebaseUid,
      },
      fechaBajaMs,
    );
    return { ok: true, mensaje: "Baja aceptada" };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ACEPTAR_SOLICITUD),
    };
  }
}

export async function rechazarSolicitud(
  db: Firestore,
  negocioId: string,
  solicitud: SolicitudBaja,
  uid: string,
): Promise<ResultadoOperacionSolicitud> {
  const ahora = Date.now();
  try {
    await updateDoc(
      doc(db, COLECCION_SOLICITUDES, solicitud.idSolicitud),
      {
        estado: "RECHAZADA",
        fechaResolucion: Timestamp.fromMillis(ahora),
        resueltaPor: uid,
      },
    );
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_RECHAZAR_SOLICITUD),
    };
  }

  try {
    await crearBajaRechazadaSiProcede(
      db,
      negocioId,
      solicitud.idCliente,
      solicitud.idSolicitud,
    );
  } catch {
    // La notificación no revierte el rechazo ya aplicado.
  }
  return { ok: true, mensaje: "Solicitud rechazada" };
}

export async function generarAvisosSolicitudesPendientes(
  db: Firestore,
  negocioId: string,
  solicitudes: SolicitudBaja[],
  nombresPorCliente: Map<number, string>,
): Promise<void> {
  for (const solicitud of solicitudes) {
    if (solicitud.estado !== "PENDIENTE") {
      continue;
    }
    try {
      const notificacionId = `solicitud_baja_${solicitud.idCliente}_${solicitud.fechaSolicitud}`;
      const referencia = doc(
        db,
        COLECCION_NOTIFICACIONES,
        notificacionId,
      );
      try {
        const existente = await getDoc(referencia);
        if (existente.exists()) {
          continue;
        }
      } catch {
        // Un get denegado de documento inexistente se trata como ausente.
      }
      const nombre =
        nombresPorCliente.get(solicitud.idCliente)?.trim() ||
        "El cliente";
      await setDoc(referencia, {
        negocioId,
        titulo: "Solicitud de baja",
        mensaje: `${nombre} ha solicitado la baja.`,
        tipo: "SOLICITUD_BAJA",
        origen: "AUTOMATICA",
        modoDestino: "INDIVIDUAL",
        clienteId: solicitud.idCliente,
        fechaCreacion: Timestamp.fromMillis(
          solicitud.fechaSolicitud,
        ),
        programada: false,
        estado: "PENDIENTE",
      });
    } catch {
      // El aviso es best-effort y no impide gestionar la solicitud.
    }
  }
}

export async function eliminarSolicitud(
  db: Firestore,
  idSolicitud: string,
): Promise<ResultadoOperacionSolicitud> {
  try {
    await deleteDoc(doc(db, COLECCION_SOLICITUDES, idSolicitud));
    return { ok: true, mensaje: "Solicitud eliminada del historial" };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ELIMINAR_SOLICITUD),
    };
  }
}

async function crearBajaRechazadaSiProcede(
  db: Firestore,
  negocioId: string,
  idCliente: number,
  idSolicitud: string,
): Promise<void> {
  const resultadoConfig = await obtenerConfiguracion(db, negocioId);
  const config: ConfiguracionNotificaciones | undefined =
    resultadoConfig.ok ? resultadoConfig.configuracion : undefined;
  if (config && !config.bajaRechazadaActiva) {
    return;
  }
  const clienteSnap = await getDoc(
    doc(db, COLECCION_CLIENTES, String(idCliente)),
  );
  if (!clienteSnap.exists()) {
    return;
  }
  const datosCliente = clienteSnap.data() as
    | Record<string, unknown>
    | undefined;
  const firebaseUid =
    typeof datosCliente?.firebaseUid === "string"
      ? datosCliente.firebaseUid.trim()
      : "";
  if (firebaseUid === "") {
    return;
  }

  const notificacionId = idNotificacionBajaRechazada(idSolicitud);
  const notificacionRef = doc(
    db,
    COLECCION_NOTIFICACIONES,
    notificacionId,
  );
  try {
    const existente = await getDoc(notificacionRef);
    if (existente.exists()) {
      return;
    }
  } catch {
    // Si el get de un documento inexistente es denegado, se intenta crear.
  }

  const ahora = Timestamp.now();
  const lote = writeBatch(db);
  lote.set(notificacionRef, {
    negocioId,
    titulo: TITULO_BAJA_RECHAZADA_ES,
    mensaje: MENSAJE_BAJA_RECHAZADA_ES,
    tipo: "SOLICITUD_RECHAZADA",
    origen: "PRECONFIGURADA",
    modoDestino: "INDIVIDUAL",
    idsClientes: [idCliente],
    clienteId: idCliente,
    fechaCreacion: ahora,
    programada: false,
    estado: "PENDIENTE",
    tituloEn: TITULO_BAJA_RECHAZADA_EN,
    mensajeEn: MENSAJE_BAJA_RECHAZADA_EN,
    subtipo: SUBTIPO_BAJA_RECHAZADA,
  });
  lote.set(
    doc(db, COLECCION_BUZON, idDeBuzon(idCliente, notificacionId)),
    {
      negocioId,
      notificacionId,
      clienteId: idCliente,
      firebaseUid,
      titulo: TITULO_BAJA_RECHAZADA_ES,
      mensaje: MENSAJE_BAJA_RECHAZADA_ES,
      tipo: "SOLICITUD_RECHAZADA",
      origen: "PRECONFIGURADA",
      fechaEnvio: ahora,
      leida: false,
      tituloEn: TITULO_BAJA_RECHAZADA_EN,
      mensajeEn: MENSAJE_BAJA_RECHAZADA_EN,
      subtipo: SUBTIPO_BAJA_RECHAZADA,
    },
  );
  await lote.commit();
}
