import type { Firestore } from "firebase/firestore";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  compararActividades,
  inicioDeHoy,
  normalizarDatosActividad,
  validarDatosActividad,
  type Actividad,
  type DatosActividad,
} from "../models/actividad";
import { eliminarSesionConReservas } from "./sesionRepository";

export {
  MENSAJE_DEMASIADAS_RESERVAS,
  MENSAJE_ELIMINAR_SESION,
  MENSAJE_SESION_INCONSISTENTE,
} from "./sesionRepository";

export interface ResultadoOperacionActividad {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaActividades
  extends ResultadoOperacionActividad {
  actividades?: Actividad[];
}

export interface ResultadoActividad extends ResultadoOperacionActividad {
  actividad?: Actividad;
}

const COLECCION_SERVICIOS = "servicios";
const COLECCION_SESIONES = "sesiones";

export const ID_ACTIVIDAD_MIN = 1_000_000_000;
export const ID_ACTIVIDAD_MAX = 2_000_000_000;
const MAX_INTENTOS_ID = 3;

export const MENSAJE_PERMISOS_ACTIVIDADES =
  "No tienes permisos para gestionar las actividades.";
export const MENSAJE_CONEXION_ACTIVIDADES =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_ACTIVIDADES =
  "No se han podido cargar las actividades. Inténtalo de nuevo.";
export const MENSAJE_CREAR_ACTIVIDAD =
  "No se ha podido crear la actividad. Inténtalo de nuevo.";
export const MENSAJE_ACTUALIZAR_ACTIVIDAD =
  "No se han podido guardar los cambios de la actividad. Inténtalo de nuevo.";
export const MENSAJE_BAJA_ACTIVIDAD =
  "No se ha podido dar de baja la actividad. Inténtalo de nuevo.";
export const MENSAJE_REACTIVAR_ACTIVIDAD =
  "No se ha podido reactivar la actividad. Inténtalo de nuevo.";
export const MENSAJE_ELIMINAR_ACTIVIDAD =
  "No se ha podido eliminar la actividad. Inténtalo de nuevo.";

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
    return MENSAJE_PERMISOS_ACTIVIDADES;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_ACTIVIDADES;
  }
  return mensajeGenerico;
}

function normalizarActividadDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Actividad | null {
  if (!datos) {
    return null;
  }
  const idServicio = datos.idServicio;
  if (
    typeof idServicio !== "number" ||
    !Number.isInteger(idServicio) ||
    String(idServicio) !== idDocumento
  ) {
    return null;
  }
  if (datos.negocioId !== negocioId || typeof datos.nombre !== "string") {
    return null;
  }

  const descripcion =
    typeof datos.descripcion === "string" ? datos.descripcion : "";
  const activo = typeof datos.activo === "boolean" ? datos.activo : true;
  const precio =
    typeof datos.precio === "number" &&
    Number.isFinite(datos.precio) &&
    datos.precio >= 0
      ? datos.precio
      : 0;
  const permiteCombinarDia =
    typeof datos.permiteCombinarDia === "boolean"
      ? datos.permiteCombinarDia
      : true;

  return {
    idServicio,
    negocioId,
    nombre: datos.nombre,
    descripcion,
    activo,
    precio,
    permiteCombinarDia,
  };
}

export function generarIdActividad(): number {
  return (
    ID_ACTIVIDAD_MIN +
    Math.floor(Math.random() * (ID_ACTIVIDAD_MAX - ID_ACTIVIDAD_MIN))
  );
}

export async function listarActividades(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaActividades> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_SERVICIOS),
        where("negocioId", "==", negocioId),
      ),
    );
    const actividades: Actividad[] = [];
    for (const documento of instantanea.docs) {
      const actividad = normalizarActividadDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (actividad) {
        actividades.push(actividad);
      }
    }
    actividades.sort(compararActividades);
    return { ok: true, actividades };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_ACTIVIDADES),
    };
  }
}

export async function crearActividad(
  db: Firestore,
  negocioId: string,
  datos: DatosActividad,
): Promise<ResultadoActividad> {
  const errores = validarDatosActividad(datos);
  if (errores.nombre || errores.precio) {
    return {
      ok: false,
      mensaje: errores.nombre ?? errores.precio,
    };
  }
  const datosLimpios = normalizarDatosActividad(datos);

  for (let intento = 0; intento < MAX_INTENTOS_ID; intento += 1) {
    const idServicio = generarIdActividad();
    const referencia = doc(db, COLECCION_SERVICIOS, String(idServicio));
    try {
      const creada = await runTransaction(db, async (transaccion) => {
        const existente = await transaccion.get(referencia);
        if (existente.exists()) {
          return false;
        }
        transaccion.set(referencia, {
          idServicio,
          negocioId,
          nombre: datosLimpios.nombre,
          descripcion: datosLimpios.descripcion,
          activo: true,
          precio: datosLimpios.precio,
          permiteCombinarDia: datosLimpios.permiteCombinarDia,
        });
        return true;
      });

      if (creada) {
        return {
          ok: true,
          actividad: {
            idServicio,
            negocioId,
            nombre: datosLimpios.nombre,
            descripcion: datosLimpios.descripcion,
            activo: true,
            precio: datosLimpios.precio,
            permiteCombinarDia: datosLimpios.permiteCombinarDia,
          },
        };
      }
    } catch (error) {
      if (codigoDeError(error) === "permission-denied") {
        continue;
      }
      return { ok: false, mensaje: mensajeFirestore(error, MENSAJE_CREAR_ACTIVIDAD) };
    }
  }

  return { ok: false, mensaje: MENSAJE_CREAR_ACTIVIDAD };
}

export async function actualizarActividad(
  db: Firestore,
  actividadId: number,
  datos: DatosActividad,
): Promise<ResultadoOperacionActividad> {
  const errores = validarDatosActividad(datos);
  if (errores.nombre || errores.precio) {
    return {
      ok: false,
      mensaje: errores.nombre ?? errores.precio,
    };
  }
  const datosLimpios = normalizarDatosActividad(datos);
  try {
    await updateDoc(doc(db, COLECCION_SERVICIOS, String(actividadId)), {
      nombre: datosLimpios.nombre,
      descripcion: datosLimpios.descripcion,
      precio: datosLimpios.precio,
      permiteCombinarDia: datosLimpios.permiteCombinarDia,
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ACTUALIZAR_ACTIVIDAD),
    };
  }
}

export async function reactivarActividad(
  db: Firestore,
  actividadId: number,
): Promise<ResultadoOperacionActividad> {
  try {
    await updateDoc(doc(db, COLECCION_SERVICIOS, String(actividadId)), {
      activo: true,
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_REACTIVAR_ACTIVIDAD),
    };
  }
}

interface SesionResumen {
  id: string;
  fecha: number;
}

async function obtenerSesionesDeActividad(
  db: Firestore,
  negocioId: string,
  actividadId: number,
): Promise<SesionResumen[]> {
  const instantanea = await getDocs(
    query(
      collection(db, COLECCION_SESIONES),
      where("negocioId", "==", negocioId),
      where("idServicio", "==", actividadId),
    ),
  );
  return instantanea.docs.map((documento) => {
    const datos = documento.data() as Record<string, unknown> | undefined;
    return {
      id: documento.id,
      fecha:
        datos && typeof datos.fecha === "number" ? datos.fecha : Number.NaN,
    };
  });
}

export async function darDeBajaActividad(
  db: Firestore,
  negocioId: string,
  actividadId: number,
): Promise<ResultadoOperacionActividad> {
  try {
    const desde = inicioDeHoy();
    const sesiones = await obtenerSesionesDeActividad(
      db,
      negocioId,
      actividadId,
    );
    const futuras = sesiones.filter(
      (sesion) => !Number.isNaN(sesion.fecha) && sesion.fecha >= desde,
    );
    for (const sesion of futuras) {
      const resultado = await eliminarSesionConReservas(
        db,
        negocioId,
        sesion.id,
      );
      if (!resultado.ok) {
        return resultado;
      }
    }
    await updateDoc(doc(db, COLECCION_SERVICIOS, String(actividadId)), {
      activo: false,
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error, MENSAJE_BAJA_ACTIVIDAD) };
  }
}

export async function eliminarActividad(
  db: Firestore,
  negocioId: string,
  actividadId: number,
): Promise<ResultadoOperacionActividad> {
  try {
    const sesiones = await obtenerSesionesDeActividad(
      db,
      negocioId,
      actividadId,
    );
    for (const sesion of sesiones) {
      const resultado = await eliminarSesionConReservas(
        db,
        negocioId,
        sesion.id,
      );
      if (!resultado.ok) {
        return resultado;
      }
    }
    await deleteDoc(doc(db, COLECCION_SERVICIOS, String(actividadId)));
    return { ok: true };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error, MENSAJE_ELIMINAR_ACTIVIDAD) };
  }
}


