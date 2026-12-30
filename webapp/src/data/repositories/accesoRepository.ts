import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import {
  compararAccesosDescendente,
  generarIdAcceso,
  normalizarAccesoDocumento,
  type Acceso,
  type DatosAcceso,
} from "../models/acceso";

const COLECCION_ACCESOS = "accesos";

export interface ResultadoAccesoOperacion {
  ok: boolean;
  mensaje?: string;
  acceso?: Acceso;
}

export interface ResultadoListaAccesos extends ResultadoAccesoOperacion {
  accesos?: Acceso[];
}

function mensajeError(error: unknown): string {
  const codigo =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";
  if (codigo === "permission-denied") {
    return "No tienes permisos para gestionar los accesos.";
  }
  return "No se ha podido completar la operación de acceso. Inténtalo de nuevo.";
}

export async function listarAccesos(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaAccesos> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_ACCESOS),
        where("negocioId", "==", negocioId),
      ),
    );
    const accesos: Acceso[] = [];
    for (const documento of instantanea.docs) {
      const acceso = normalizarAccesoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (acceso) {
        accesos.push(acceso);
      }
    }
    accesos.sort(compararAccesosDescendente);
    return { ok: true, accesos };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function listarAccesosCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<ResultadoListaAccesos> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_ACCESOS),
        where("negocioId", "==", negocioId),
        where("idCliente", "==", clienteId),
      ),
    );
    const accesos: Acceso[] = [];
    for (const documento of instantanea.docs) {
      const acceso = normalizarAccesoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (acceso) {
        accesos.push(acceso);
      }
    }
    accesos.sort(compararAccesosDescendente);
    return { ok: true, accesos: accesos.slice(0, 50) };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}

export async function crearAcceso(
  db: Firestore,
  negocioId: string,
  datos: DatosAcceso,
): Promise<ResultadoAccesoOperacion> {
  const acceso: Acceso = {
    idAcceso: generarIdAcceso(),
    negocioId,
    ...datos,
    motivo:
      datos.motivo && datos.motivo.trim() !== ""
        ? datos.motivo.trim()
        : null,
    fecha: Date.now(),
  };
  try {
    await setDoc(
      doc(db, COLECCION_ACCESOS, String(acceso.idAcceso)),
      {
        idAcceso: acceso.idAcceso,
        negocioId: acceso.negocioId,
        idCliente: acceso.idCliente,
        nombreCliente: acceso.nombreCliente,
        dniCliente: acceso.dniCliente,
        resultado: acceso.resultado,
        motivo: acceso.motivo,
        fecha: acceso.fecha,
        registradoPor: acceso.registradoPor,
      },
    );
    return { ok: true, acceso };
  } catch (error) {
    return { ok: false, mensaje: mensajeError(error) };
  }
}
