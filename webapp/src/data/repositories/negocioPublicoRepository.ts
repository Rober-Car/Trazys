import type { Firestore } from "firebase/firestore";
import { doc, getDoc } from "firebase/firestore";
import {
  parsearHorarioActividades,
  parsearHorarioCentro,
  parsearHorarioExcepciones,
  type HorarioNegocio,
} from "../models/horario";

export interface NegocioPublico {
  negocioId: string;
  nombre: string;
  logo: string;
  horario: HorarioNegocio;
}

export interface ResultadoNegocioPublico {
  ok: boolean;
  mensaje?: string;
  negocio?: NegocioPublico;
}

const COLECCION_NEGOCIOS_PUBLICOS = "negocios_publicos";
const COLECCION_SERVICIOS = "servicios";

const MENSAJE_PERMISOS =
  "No tienes permisos para consultar los datos del centro.";
const MENSAJE_CONEXION =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
const MENSAJE_CARGA =
  "No se han podido cargar los datos del centro. Inténtalo de nuevo.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeFirestore(error: unknown): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION;
  }
  return MENSAJE_CARGA;
}

export async function obtenerNegocioPublico(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoNegocioPublico> {
  try {
    const documento = await getDoc(
      doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId),
    );
    if (!documento.exists()) {
      return { ok: false, mensaje: MENSAJE_CARGA };
    }
    const datos = documento.data() as
      | Record<string, unknown>
      | undefined;
    if (!datos || typeof datos.nombre !== "string") {
      return { ok: false, mensaje: MENSAJE_CARGA };
    }
    return {
      ok: true,
      negocio: {
        negocioId,
        nombre: datos.nombre,
        logo: typeof datos.logo === "string" ? datos.logo : "",
        horario: {
          centro: parsearHorarioCentro(datos.horarioCentro),
          actividades: parsearHorarioActividades(
            datos.horarioActividades,
          ),
          excepciones: parsearHorarioExcepciones(
            datos.horarioExcepciones,
          ),
        },
      },
    };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error) };
  }
}

export async function obtenerNombreActividadActiva(
  db: Firestore,
  negocioId: string,
  idServicio: number,
): Promise<string | null> {
  try {
    const documento = await getDoc(
      doc(db, COLECCION_SERVICIOS, String(idServicio)),
    );
    if (!documento.exists()) {
      return null;
    }
    const datos = documento.data() as
      | Record<string, unknown>
      | undefined;
    if (
      !datos ||
      datos.negocioId !== negocioId ||
      datos.activo !== true ||
      typeof datos.nombre !== "string"
    ) {
      return null;
    }
    return datos.nombre;
  } catch {
    return null;
  }
}
