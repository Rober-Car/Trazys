import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  MAX_DESCRIPCION_DENUNCIA,
  normalizarDenunciaDocumento,
  validarDatosDenuncia,
  type Denuncia,
  type MotivoDenuncia,
  type TipoDenuncia,
} from "../models/denuncia";

export interface ResultadoOperacionDenuncia {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaDenuncias
  extends ResultadoOperacionDenuncia {
  denuncias?: Denuncia[];
}

const COLECCION_DENUNCIAS = "denuncias";

export const MENSAJE_PERMISOS_DENUNCIA =
  "No tienes permisos para realizar esta denuncia.";
export const MENSAJE_CONEXION_DENUNCIA =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_ENVIAR_DENUNCIA =
  "No se ha podido enviar la denuncia. Inténtalo de nuevo.";
export const MENSAJE_CARGAR_DENUNCIAS =
  "No se han podido cargar las denuncias. Inténtalo de nuevo.";
export const MENSAJE_REVISAR_DENUNCIA =
  "No se ha podido marcar la denuncia como revisada.";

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
    return MENSAJE_PERMISOS_DENUNCIA;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_DENUNCIA;
  }
  return mensajeGenerico;
}

export async function crearDenuncia(
  db: Firestore,
  negocioId: string,
  denuncianteUid: string,
  tipo: TipoDenuncia,
  referencia: string,
  usuarioDenunciadoUid: string | null,
  motivo: MotivoDenuncia,
  descripcion: string | null = null,
): Promise<ResultadoOperacionDenuncia> {
  const error = validarDatosDenuncia(tipo, motivo, referencia);
  if (error) {
    return { ok: false, mensaje: error };
  }
  const ahora = Date.now();
  const id = `denuncia_${ahora}_${Math.floor(1000 + Math.random() * 9000)}`;
  const datos: Record<string, unknown> = {
    negocioId,
    denuncianteUid,
    tipo,
    referencia: referencia.trim(),
    motivo,
    fecha: Timestamp.fromMillis(ahora),
    estado: "PENDIENTE",
  };
  if (usuarioDenunciadoUid !== null) {
    datos.usuarioDenunciadoUid = usuarioDenunciadoUid;
  }
  const descripcionLimpia = (descripcion ?? "").trim();
  if (descripcionLimpia !== "") {
    datos.descripcion = descripcionLimpia.slice(
      0,
      MAX_DESCRIPCION_DENUNCIA,
    );
  }
  try {
    await setDoc(doc(db, COLECCION_DENUNCIAS, id), datos);
    return {
      ok: true,
      mensaje: "Denuncia enviada. Gracias por tu colaboración.",
    };
  } catch (errorFirestore) {
    return {
      ok: false,
      mensaje: mensajeFirestore(
        errorFirestore,
        MENSAJE_ENVIAR_DENUNCIA,
      ),
    };
  }
}

export async function listarDenuncias(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaDenuncias> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_DENUNCIAS),
        where("negocioId", "==", negocioId),
      ),
    );
    const denuncias: Denuncia[] = [];
    for (const documento of instantanea.docs) {
      const denuncia = normalizarDenunciaDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (denuncia) {
        denuncias.push(denuncia);
      }
    }
    denuncias.sort((a, b) => b.fecha - a.fecha);
    return { ok: true, denuncias };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGAR_DENUNCIAS),
    };
  }
}

export async function marcarDenunciaRevisada(
  db: Firestore,
  denunciaId: string,
): Promise<ResultadoOperacionDenuncia> {
  try {
    await updateDoc(doc(db, COLECCION_DENUNCIAS, denunciaId), {
      estado: "REVISADA",
    });
    return { ok: true, mensaje: "Denuncia marcada como revisada." };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_REVISAR_DENUNCIA),
    };
  }
}
