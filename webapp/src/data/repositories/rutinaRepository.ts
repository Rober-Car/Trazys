import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  compararRutinas,
  generarIdRutina,
  normalizarDatosRutina,
  normalizarRutinaDocumento,
  validarDatosRutina,
  type DatosRutina,
  type Rutina,
} from "../models/rutina";

const COLECCION_RUTINAS = "rutinas";

export interface ResultadoRutina {
  ok: boolean;
  mensaje?: string;
  rutina?: Rutina;
}

export interface ResultadoListaRutinas extends ResultadoRutina {
  rutinas?: Rutina[];
}

function mensajeError(error: unknown): string {
  const codigo =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";
  if (codigo === "permission-denied") {
    return "No tienes permisos para gestionar las rutinas.";
  }
  return "No se ha podido completar la operación con rutinas. Inténtalo de nuevo.";
}

function documentoRutina(
  rutina: Rutina,
): Record<string, unknown> {
  return {
    idRutina: rutina.idRutina,
    negocioId: rutina.negocioId,
    nombre: rutina.nombre,
    descripcion: rutina.descripcion,
    idCliente: rutina.idCliente,
    dias: rutina.dias,
    ejercicios: rutina.ejercicios,
    activa: rutina.activa,
    fechaCreacion: rutina.fechaCreacion,
    fechaActualizacion: rutina.fechaActualizacion,
  };
}

export async function listarRutinas(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaRutinas> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_RUTINAS),
        where("negocioId", "==", negocioId),
      ),
    );
    const rutinas: Rutina[] = [];
    for (const documento of instantanea.docs) {
      const rutina = normalizarRutinaDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (rutina) {
        rutinas.push(rutina);
      }
    }
    rutinas.sort(compararRutinas);
    return { ok: true, rutinas };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function crearRutina(
  db: Firestore,
  negocioId: string,
  datos: DatosRutina,
): Promise<ResultadoRutina> {
  const errores = validarDatosRutina(datos);
  const primerError =
    errores.nombre ?? errores.dias ?? errores.ejercicios ?? null;
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const limpios = normalizarDatosRutina(datos);
  const ahora = Date.now();
  const rutina: Rutina = {
    idRutina: generarIdRutina(),
    negocioId,
    ...limpios,
    fechaCreacion: ahora,
    fechaActualizacion: ahora,
  };
  try {
    await setDoc(
      doc(db, COLECCION_RUTINAS, String(rutina.idRutina)),
      documentoRutina(rutina),
    );
    return { ok: true, rutina };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function actualizarRutina(
  db: Firestore,
  original: Rutina,
  datos: DatosRutina,
): Promise<ResultadoRutina> {
  const errores = validarDatosRutina(datos);
  const primerError =
    errores.nombre ?? errores.dias ?? errores.ejercicios ?? null;
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const limpios = normalizarDatosRutina(datos);
  const actualizada: Rutina = {
    ...original,
    ...limpios,
    fechaActualizacion: Date.now(),
  };
  try {
    await updateDoc(
      doc(db, COLECCION_RUTINAS, String(original.idRutina)),
      documentoRutina(actualizada),
    );
    return { ok: true, rutina: actualizada };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function eliminarRutina(
  db: Firestore,
  rutina: Rutina,
): Promise<ResultadoRutina> {
  try {
    await deleteDoc(doc(db, COLECCION_RUTINAS, String(rutina.idRutina)));
    return { ok: true };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function listarRutinasCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<ResultadoListaRutinas> {
  try {
    const [generales, personales] = await Promise.all([
      getDocs(
        query(
          collection(db, COLECCION_RUTINAS),
          where("negocioId", "==", negocioId),
          where("activa", "==", true),
          where("idCliente", "==", null),
        ),
      ),
      getDocs(
        query(
          collection(db, COLECCION_RUTINAS),
          where("negocioId", "==", negocioId),
          where("activa", "==", true),
          where("idCliente", "==", clienteId),
        ),
      ),
    ]);
    const documentos = new Map<string, Rutina>();
    for (const documento of [...generales.docs, ...personales.docs]) {
      const rutina = normalizarRutinaDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (rutina) {
        documentos.set(documento.id, rutina);
      }
    }
    const rutinas = [...documentos.values()].sort(compararRutinas);
    return { ok: true, rutinas };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}
