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
  writeBatch,
} from "firebase/firestore";
import {
  compararGastosDescendente,
  generarIdGasto,
  normalizarDatosGasto,
  normalizarGastoDocumento,
  validarDatosGasto,
  type DatosGasto,
  type Gasto,
} from "../models/gasto";

export interface ResultadoOperacionGasto {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaGastos extends ResultadoOperacionGasto {
  gastos?: Gasto[];
}

export interface ResultadoGasto extends ResultadoOperacionGasto {
  gasto?: Gasto;
}

const COLECCION_GASTOS = "gastos";

export const MENSAJE_PERMISOS_GASTOS =
  "No tienes permisos para consultar los gastos.";
export const MENSAJE_CONEXION_GASTOS =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_GASTOS =
  "No se han podido cargar los gastos. Inténtalo de nuevo.";
export const MENSAJE_GUARDAR_GASTO =
  "No se ha podido guardar el gasto. Inténtalo de nuevo.";
export const MENSAJE_ELIMINAR_GASTO =
  "No se ha podido eliminar el gasto. Inténtalo de nuevo.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeFirestore(error: unknown, generico: string): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS_GASTOS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_GASTOS;
  }
  return generico;
}

function primerErrorGasto(datos: DatosGasto): string | null {
  const errores = validarDatosGasto(datos);
  return errores.concepto ?? errores.importe ?? errores.fecha ?? null;
}

export async function listarGastos(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaGastos> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_GASTOS),
        where("negocioId", "==", negocioId),
      ),
    );
    const gastos: Gasto[] = [];
    for (const documento of instantanea.docs) {
      const gasto = normalizarGastoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (gasto) {
        gastos.push(gasto);
      }
    }
    gastos.sort(compararGastosDescendente);
    return { ok: true, gastos };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_GASTOS),
    };
  }
}

export async function crearGasto(
  db: Firestore,
  negocioId: string,
  datos: DatosGasto,
): Promise<ResultadoGasto> {
  const error = primerErrorGasto(datos);
  if (error) {
    return { ok: false, mensaje: error };
  }
  const limpios = normalizarDatosGasto(datos);
  const idGasto = generarIdGasto();
  const gasto: Gasto = {
    idGasto,
    negocioId,
    ...limpios,
  };
  try {
    await setDoc(doc(db, COLECCION_GASTOS, String(idGasto)), {
      idGasto,
      negocioId,
      concepto: limpios.concepto,
      importe: limpios.importe,
      fecha: Math.trunc(limpios.fecha),
      observaciones: limpios.observaciones,
    });
    return { ok: true, gasto };
  } catch (errorFirestore) {
    return {
      ok: false,
      mensaje: mensajeFirestore(errorFirestore, MENSAJE_GUARDAR_GASTO),
    };
  }
}

export async function actualizarGasto(
  db: Firestore,
  negocioId: string,
  original: Gasto,
  datos: DatosGasto,
): Promise<ResultadoGasto> {
  const error = primerErrorGasto(datos);
  if (error) {
    return { ok: false, mensaje: error };
  }
  const limpios = normalizarDatosGasto(datos);
  const actualizado: Gasto = {
    ...original,
    negocioId,
    ...limpios,
  };
  try {
    await updateDoc(
      doc(db, COLECCION_GASTOS, String(original.idGasto)),
      {
        concepto: limpios.concepto,
        importe: limpios.importe,
        fecha: Math.trunc(limpios.fecha),
        observaciones: limpios.observaciones,
      },
    );
    return { ok: true, gasto: actualizado };
  } catch (errorFirestore) {
    return {
      ok: false,
      mensaje: mensajeFirestore(errorFirestore, MENSAJE_GUARDAR_GASTO),
    };
  }
}

export async function eliminarGasto(
  db: Firestore,
  gasto: Gasto,
): Promise<ResultadoOperacionGasto> {
  try {
    const lote = writeBatch(db);
    lote.delete(doc(db, COLECCION_GASTOS, String(gasto.idGasto)));
    lote.set(
      doc(db, "gastos_eliminados", String(gasto.idGasto)),
      {
        negocioId: gasto.negocioId,
        idGasto: gasto.idGasto,
        fechaEliminacion: Timestamp.now(),
      },
    );
    await lote.commit();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ELIMINAR_GASTO),
    };
  }
}
