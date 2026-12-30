import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  configuracionPorDefecto,
  esRetirableNotificacion,
  fechaRelevanteNotificacion,
  generarIdNotificacion,
  idDeBuzon,
  normalizarConfiguracionDocumento,
  normalizarNotificacionDocumento,
  type ConfiguracionNotificaciones,
  type DestinatarioResuelto,
  type LecturaNotificacion,
  type ModoDestino,
  type NotificacionAdmin,
  type ResolucionDestinatarios,
} from "../models/notificacion";

export interface ResultadoOperacionNotificacion {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaNotificaciones
  extends ResultadoOperacionNotificacion {
  notificaciones?: NotificacionAdmin[];
}

export interface ResultadoResolucion
  extends ResultadoOperacionNotificacion {
  resolucion?: ResolucionDestinatarios;
}

export interface ResultadoCrearNotificacion
  extends ResultadoOperacionNotificacion {
  notificacionId?: string;
}

export interface ResultadoConfiguracion
  extends ResultadoOperacionNotificacion {
  configuracion?: ConfiguracionNotificaciones;
}

export interface EntradaCrearNotificacion {
  titulo: string;
  mensaje: string;
  modoDestino: ModoDestino;
  clienteId: number | null;
  idsObjetivo: number[];
  programada: boolean;
  fechaProgramada: number | null;
  tipo?: string;
  origen?: string;
  notificacionId?: string;
}

const COLECCION_NOTIFICACIONES = "notificaciones";
const COLECCION_BUZON = "notificaciones_por_destinatario";
const COLECCION_CONFIG = "configuracion_notificaciones";
const COLECCION_CLIENTES = "clientes";
const MAX_ESCRITURAS_POR_BATCH = 500;

export const MENSAJE_PERMISOS_NOTIFICACIONES =
  "No tienes permisos para gestionar notificaciones.";
export const MENSAJE_CONEXION_NOTIFICACIONES =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_NOTIFICACIONES =
  "No se han podido cargar las notificaciones. Inténtalo de nuevo.";
export const MENSAJE_CREAR_NOTIFICACION =
  "No se ha podido crear la notificación. Inténtalo de nuevo.";
export const MENSAJE_CANCELAR_NOTIFICACION =
  "No se ha podido cancelar la notificación. Inténtalo de nuevo.";
export const MENSAJE_RETIRAR_NOTIFICACION =
  "No se ha podido eliminar la notificación. Inténtalo de nuevo.";
export const MENSAJE_CONFIG_NOTIFICACIONES =
  "No se han podido cargar o guardar las preferencias de notificaciones.";
export const MENSAJE_SIN_DESTINATARIOS =
  "No hay clientes vinculados para recibir la notificación.";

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
    return MENSAJE_PERMISOS_NOTIFICACIONES;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_NOTIFICACIONES;
  }
  return mensajeGenerico;
}

export async function listarNotificaciones(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaNotificaciones> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_NOTIFICACIONES),
        where("negocioId", "==", negocioId),
      ),
    );
    const notificaciones: NotificacionAdmin[] = [];
    for (const documento of instantanea.docs) {
      const notificacion = normalizarNotificacionDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
      );
      if (notificacion) {
        notificaciones.push(notificacion);
      }
    }
    notificaciones.sort(
      (a, b) =>
        fechaRelevanteNotificacion(b) -
        fechaRelevanteNotificacion(a),
    );
    return { ok: true, notificaciones };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_NOTIFICACIONES),
    };
  }
}

export async function listarLecturasNotificaciones(
  db: Firestore,
  negocioId: string,
): Promise<Record<string, LecturaNotificacion>> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_BUZON),
        where("negocioId", "==", negocioId),
      ),
    );
    const acumulado = new Map<string, boolean[]>();
    for (const documento of instantanea.docs) {
      const datos = documento.data() as
        | Record<string, unknown>
        | undefined;
      const notificacionId = datos?.notificacionId;
      if (typeof notificacionId !== "string") {
        continue;
      }
      const lista = acumulado.get(notificacionId) ?? [];
      lista.push(datos?.leida === true);
      acumulado.set(notificacionId, lista);
    }
    const resultado: Record<string, LecturaNotificacion> = {};
    for (const [notificacionId, leidas] of acumulado) {
      resultado[notificacionId] = {
        leidas: leidas.filter(Boolean).length,
        total: leidas.length,
      };
    }
    return resultado;
  } catch {
    return {};
  }
}

export async function resolverDestinatarios(
  db: Firestore,
  negocioId: string,
  modoDestino: ModoDestino,
  idsSeleccionados: number[],
): Promise<ResultadoResolucion> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_CLIENTES),
        where("negocioId", "==", negocioId),
      ),
    );
    const clientes: Array<{ idCliente: number; firebaseUid: string | null }> =
      [];
    for (const documento of instantanea.docs) {
      const datos = documento.data() as
        | Record<string, unknown>
        | undefined;
      if (!datos) {
        continue;
      }
      const idCliente =
        typeof datos.idCliente === "number" &&
        Number.isInteger(datos.idCliente)
          ? datos.idCliente
          : Number(documento.id);
      if (!Number.isInteger(idCliente) || idCliente <= 0) {
        continue;
      }
      const firebaseUid =
        typeof datos.firebaseUid === "string" &&
        datos.firebaseUid.trim() !== ""
          ? datos.firebaseUid
          : null;
      clientes.push({ idCliente, firebaseUid });
    }
    const idsObjetivo =
      modoDestino === "INDIVIDUAL" || modoDestino === "GRUPO"
        ? new Set(idsSeleccionados)
        : null;
    const objetivo =
      idsObjetivo === null
        ? clientes
        : clientes.filter((cliente) => idsObjetivo.has(cliente.idCliente));
    const destinatarios: DestinatarioResuelto[] = [];
    for (const cliente of objetivo) {
      if (cliente.firebaseUid) {
        destinatarios.push({
          idCliente: cliente.idCliente,
          firebaseUid: cliente.firebaseUid,
        });
      }
    }
    return {
      ok: true,
      resolucion: {
        destinatarios,
        omitidos: objetivo.length - destinatarios.length,
        totalObjetivo: objetivo.length,
      },
    };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_NOTIFICACIONES),
    };
  }
}

export async function crearNotificacion(
  db: Firestore,
  negocioId: string,
  entrada: EntradaCrearNotificacion,
  destinatarios: DestinatarioResuelto[],
): Promise<ResultadoCrearNotificacion> {
  const idNotificacion =
    entrada.notificacionId ?? generarIdNotificacion();
  const titulo = entrada.titulo.trim();
  const mensaje = entrada.mensaje.trim();
  const tipo =
    entrada.tipo ??
    (entrada.programada ? "PROGRAMADA" : "MANUAL");
  const origen = entrada.origen ?? "MANUAL";
  const estado = entrada.programada ? "PROGRAMADA" : "PENDIENTE";
  const idsParaRegistro = entrada.programada
    ? [...new Set(entrada.idsObjetivo)]
    : [
        ...new Set(destinatarios.map((destino) => destino.idCliente)),
      ];
  const principal: Record<string, unknown> = {
    negocioId,
    titulo,
    mensaje,
    tipo,
    origen,
    modoDestino: entrada.modoDestino,
    idsClientes: idsParaRegistro,
    fechaCreacion: Timestamp.now(),
    programada: entrada.programada,
    estado,
  };
  if (entrada.clienteId !== null) {
    principal.clienteId = entrada.clienteId;
  }
  if (entrada.fechaProgramada !== null) {
    principal.fechaProgramada = Timestamp.fromMillis(
      entrada.fechaProgramada,
    );
  }

  const notificacionRef = doc(
    db,
    COLECCION_NOTIFICACIONES,
    idNotificacion,
  );
  try {
    await setDoc(notificacionRef, principal);
    if (entrada.programada) {
      return {
        ok: true,
        notificacionId: idNotificacion,
        mensaje: "Notificación programada",
      };
    }
    if (destinatarios.length === 0) {
      await updateDoc(notificacionRef, { estado: "ERROR" });
      return { ok: false, mensaje: MENSAJE_SIN_DESTINATARIOS };
    }
    for (
      let inicio = 0;
      inicio < destinatarios.length;
      inicio += MAX_ESCRITURAS_POR_BATCH
    ) {
      const lote = destinatarios.slice(
        inicio,
        inicio + MAX_ESCRITURAS_POR_BATCH,
      );
      const batch = writeBatch(db);
      for (const destino of lote) {
        batch.set(
          doc(
            db,
            COLECCION_BUZON,
            idDeBuzon(destino.idCliente, idNotificacion),
          ),
          {
            negocioId,
            notificacionId: idNotificacion,
            clienteId: destino.idCliente,
            firebaseUid: destino.firebaseUid,
            titulo,
            mensaje,
            tipo,
            origen,
            fechaEnvio: Timestamp.now(),
            leida: false,
          },
        );
      }
      await batch.commit();
    }
    return {
      ok: true,
      notificacionId: idNotificacion,
      mensaje: "Notificación creada",
    };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CREAR_NOTIFICACION),
    };
  }
}

export async function avisarCambioHorarioSiProcede(
  db: Firestore,
  negocioId: string,
): Promise<void> {
  try {
    const configuracion = await obtenerConfiguracion(db, negocioId);
    if (
      !configuracion.ok ||
      !configuracion.configuracion?.cambioHorarioActiva
    ) {
      return;
    }
    const resolucion = await resolverDestinatarios(
      db,
      negocioId,
      "TODOS",
      [],
    );
    if (
      !resolucion.ok ||
      !resolucion.resolucion ||
      resolucion.resolucion.destinatarios.length === 0
    ) {
      return;
    }
    await crearNotificacion(
      db,
      negocioId,
      {
        titulo: "Cambio de horario",
        mensaje:
          "El horario del centro ha cambiado. Consulta el nuevo horario en la app.",
        modoDestino: "TODOS",
        clienteId: null,
        idsObjetivo: resolucion.resolucion.destinatarios.map(
          (destinatario) => destinatario.idCliente,
        ),
        programada: false,
        fechaProgramada: null,
        tipo: "CAMBIO_HORARIO",
        origen: "MANUAL",
      },
      resolucion.resolucion.destinatarios,
    );
  } catch {
    // El aviso es best-effort y nunca revierte el horario guardado.
  }
}

export async function cancelarNotificacion(
  db: Firestore,
  notificacionId: string,
): Promise<ResultadoOperacionNotificacion> {
  try {
    await updateDoc(
      doc(db, COLECCION_NOTIFICACIONES, notificacionId),
      { estado: "CANCELADA" },
    );
    return { ok: true, mensaje: "Notificación cancelada" };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CANCELAR_NOTIFICACION),
    };
  }
}

export async function retirarNotificacion(
  db: Firestore,
  notificacionId: string,
): Promise<ResultadoOperacionNotificacion> {
  const referencia = doc(db, COLECCION_NOTIFICACIONES, notificacionId);
  try {
    const documento = await getDoc(referencia);
    if (!documento.exists()) {
      return { ok: true, mensaje: "La notificación ya no existe" };
    }
    const datos = documento.data() as Record<string, unknown> | undefined;
    const estado = typeof datos?.estado === "string" ? datos.estado : null;
    if (!esRetirableNotificacion(estado)) {
      return {
        ok: false,
        mensaje:
          "Solo se pueden eliminar notificaciones enviadas o pendientes",
      };
    }
    await deleteDoc(referencia);
    return { ok: true, mensaje: "Notificación eliminada" };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_RETIRAR_NOTIFICACION),
    };
  }
}

export async function obtenerConfiguracion(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoConfiguracion> {
  try {
    const documento = await getDoc(
      doc(db, COLECCION_CONFIG, negocioId),
    );
    if (!documento.exists()) {
      return { ok: true, configuracion: configuracionPorDefecto() };
    }
    return {
      ok: true,
      configuracion: normalizarConfiguracionDocumento(
        documento.data() as Record<string, unknown> | undefined,
      ),
    };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CONFIG_NOTIFICACIONES),
    };
  }
}

export async function guardarConfiguracion(
  db: Firestore,
  negocioId: string,
  config: ConfiguracionNotificaciones,
): Promise<ResultadoOperacionNotificacion> {
  const datos = {
    morosidad: {
      activa: config.morosidadActiva,
      recordatorioHoras: config.recordatorioHoras,
    },
    bajaConfirmada: { activa: config.bajaConfirmadaActiva },
    bajaRechazada: { activa: config.bajaRechazadaActiva },
    cambioHorario: { activa: config.cambioHorarioActiva },
  };
  const referencia = doc(db, COLECCION_CONFIG, negocioId);
  try {
    const existente = await getDoc(referencia);
    if (existente.exists()) {
      await updateDoc(referencia, datos);
    } else {
      await setDoc(referencia, { negocioId, ...datos });
    }
    return { ok: true, mensaje: "Configuración guardada" };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CONFIG_NOTIFICACIONES),
    };
  }
}
