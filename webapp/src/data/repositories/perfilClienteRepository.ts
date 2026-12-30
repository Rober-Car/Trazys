import type { Firestore } from "firebase/firestore";
import {
  doc,
  getDoc,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import {
  normalizarDniPerfil,
  normalizarPerfilClienteDocumento,
  normalizarPerfilPendienteDocumento,
  type PerfilCliente,
} from "../models/perfilCliente";

export interface ResultadoOperacionPerfilCliente {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoPerfilCliente
  extends ResultadoOperacionPerfilCliente {
  perfil?: PerfilCliente | null;
}

export interface DatosPerfilCliente {
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  fechaNacimiento: number | null;
}

const COLECCION_CLIENTES = "clientes";
const COLECCION_PERFILES_PENDIENTES = "perfiles_pendientes";

export const MENSAJE_PERMISOS_PERFIL_CLIENTE =
  "No tienes permisos para gestionar tu perfil.";
export const MENSAJE_CONEXION_PERFIL_CLIENTE =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_PERFIL_CLIENTE =
  "No se ha podido cargar tu perfil. Inténtalo de nuevo.";
export const MENSAJE_GUARDAR_PERFIL_CLIENTE =
  "No se han podido guardar los cambios del perfil. Inténtalo de nuevo.";
export const MENSAJE_FOTO_PERFIL_CLIENTE =
  "No se ha podido guardar la foto de perfil. Inténtalo de nuevo.";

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
    return MENSAJE_PERMISOS_PERFIL_CLIENTE;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_PERFIL_CLIENTE;
  }
  return mensajeGenerico;
}

export async function obtenerPerfilCliente(
  db: Firestore,
  uid: string,
  clienteId: number | null,
  negocioId: string | null,
): Promise<ResultadoPerfilCliente> {
  try {
    if (clienteId !== null && negocioId !== null) {
      const documento = await getDoc(
        doc(db, COLECCION_CLIENTES, String(clienteId)),
      );
      if (!documento.exists()) {
        return { ok: true, perfil: null };
      }
      const perfil = normalizarPerfilClienteDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      return { ok: true, perfil };
    }
    const documento = await getDoc(
      doc(db, COLECCION_PERFILES_PENDIENTES, uid),
    );
    if (!documento.exists()) {
      return { ok: true, perfil: null };
    }
    return {
      ok: true,
      perfil: normalizarPerfilPendienteDocumento(
        documento.data() as Record<string, unknown> | undefined,
      ),
    };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_PERFIL_CLIENTE),
    };
  }
}

export async function guardarPerfilCliente(
  db: Firestore,
  uid: string,
  clienteId: number | null,
  vinculado: boolean,
  datos: DatosPerfilCliente,
  foto: string,
): Promise<ResultadoOperacionPerfilCliente> {
  const base = {
    nombre: datos.nombre.trim(),
    apellidos: datos.apellidos.trim(),
    telefono: datos.telefono.trim(),
    email: datos.email.trim(),
    foto,
  };
  try {
    if (vinculado && clienteId !== null) {
      await updateDoc(
        doc(db, COLECCION_CLIENTES, String(clienteId)),
        {
          ...base,
          fechaNacimiento:
            datos.fechaNacimiento === null
              ? null
              : Timestamp.fromMillis(datos.fechaNacimiento),
        },
      );
    } else {
      await setDoc(
        doc(db, COLECCION_PERFILES_PENDIENTES, uid),
        {
          ...base,
          dni: normalizarDniPerfil(datos.dni),
          fechaNacimiento: datos.fechaNacimiento,
        },
        { merge: true },
      );
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_GUARDAR_PERFIL_CLIENTE),
    };
  }
}

export async function actualizarFotoPerfilCliente(
  db: Firestore,
  idCliente: number,
  foto: string,
): Promise<ResultadoOperacionPerfilCliente> {
  try {
    await updateDoc(doc(db, COLECCION_CLIENTES, String(idCliente)), {
      foto,
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_FOTO_PERFIL_CLIENTE),
    };
  }
}
