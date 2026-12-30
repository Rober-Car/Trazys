import type { Firestore } from "firebase/firestore";
import {
  doc,
  getDoc,
  runTransaction,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  horarioActividadesAMapa,
  horarioCentroAMapa,
  horarioExcepcionesALista,
  parsearHorarioActividades,
  parsearHorarioCentro,
  parsearHorarioExcepciones,
  type HorarioNegocio,
} from "../models/horario";
import {
  normalizarCodigoMaestro,
  normalizarNombreNegocio,
  validarCodigoMaestro,
  validarNombreNegocio,
  type Negocio,
} from "../models/negocio";

export interface ResultadoOperacionNegocio {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoDatosNegocio extends ResultadoOperacionNegocio {
  negocio?: Negocio;
}

const COLECCION_NEGOCIOS = "negocios";
const COLECCION_NEGOCIOS_PUBLICOS = "negocios_publicos";
const COLECCION_CODIGOS_MAESTROS = "codigos_maestros";
const COLECCION_USUARIOS = "usuarios";

export const MENSAJE_CODIGO_EN_USO =
  "El código maestro ya está en uso por otro centro.";
export const MENSAJE_CODIGO_INCOHERENTE =
  "El código maestro actual no es coherente. Contacta con soporte.";
const MENSAJE_PERMISOS =
  "No tienes permisos para gestionar los datos del centro.";
const MENSAJE_CONEXION =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
const MENSAJE_CARGA =
  "No se han podido cargar los datos del centro. Inténtalo de nuevo.";
const MENSAJE_CREAR =
  "No se ha podido crear el centro. Inténtalo de nuevo.";
const MENSAJE_ACTUALIZAR =
  "No se han podido guardar los cambios del centro. Inténtalo de nuevo.";
const MENSAJE_CENTRO_INEXISTENTE =
  "No se han encontrado los datos del centro.";
const MENSAJE_CENTRO_INVALIDO =
  "Los datos del centro no son válidos. Contacta con soporte.";
export const MENSAJE_GUARDAR_HORARIO =
  "No se ha podido guardar el horario. Inténtalo de nuevo.";
export const MENSAJE_LOGO_NEGOCIO =
  "No se ha podido guardar el logo del centro. Inténtalo de nuevo.";

class ErrorCodigoEnUso extends Error {}
class ErrorCodigoIncoherente extends Error {}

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
    return MENSAJE_PERMISOS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION;
  }
  return mensajeGenerico;
}

function validarDatos(
  nombre: string,
  codigoMaestro: string,
): ResultadoOperacionNegocio {
  const errorNombre = validarNombreNegocio(nombre);
  if (errorNombre) {
    return { ok: false, mensaje: errorNombre };
  }
  const errorCodigo = validarCodigoMaestro(codigoMaestro);
  if (errorCodigo) {
    return { ok: false, mensaje: errorCodigo };
  }
  return { ok: true };
}

export async function obtenerNegocio(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoDatosNegocio> {
  try {
    const [negocioSnap, publicoSnap] = await Promise.all([
      getDoc(doc(db, COLECCION_NEGOCIOS, negocioId)),
      getDoc(doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId)),
    ]);

    if (!negocioSnap.exists() || !publicoSnap.exists()) {
      return { ok: false, mensaje: MENSAJE_CENTRO_INEXISTENTE };
    }

    const privado = negocioSnap.data() as Record<string, unknown>;
    const publico = publicoSnap.data() as Record<string, unknown>;

    if (
      typeof privado.nombre !== "string" ||
      typeof privado.codigoMaestro !== "string" ||
      typeof publico.nombre !== "string" ||
      typeof publico.codigoMaestro !== "string"
    ) {
      return { ok: false, mensaje: MENSAJE_CENTRO_INVALIDO };
    }

    const logo =
      typeof publico.logo === "string"
        ? publico.logo
        : typeof privado.logo === "string"
          ? privado.logo
          : "";
    return {
      ok: true,
      negocio: {
        negocioId,
        nombre: privado.nombre,
        codigoMaestro: privado.codigoMaestro,
        logo,
        horario: {
          centro: parsearHorarioCentro(publico.horarioCentro),
          actividades: parsearHorarioActividades(
            publico.horarioActividades,
          ),
          excepciones: parsearHorarioExcepciones(
            publico.horarioExcepciones,
          ),
        },
      },
    };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error, MENSAJE_CARGA) };
  }
}

export async function crearNegocio(
  db: Firestore,
  uid: string,
  nombre: string,
  codigoMaestro: string,
): Promise<ResultadoOperacionNegocio> {
  const validacion = validarDatos(nombre, codigoMaestro);
  if (!validacion.ok) {
    return validacion;
  }

  const negocioId = uid;
  const nombreLimpio = normalizarNombreNegocio(nombre);
  const codigoLimpio = normalizarCodigoMaestro(codigoMaestro);

  const negocioRef = doc(db, COLECCION_NEGOCIOS, negocioId);
  const publicoRef = doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId);
  const usuarioRef = doc(db, COLECCION_USUARIOS, uid);
  const codigoRef = doc(db, COLECCION_CODIGOS_MAESTROS, codigoLimpio);

  try {
    await runTransaction(db, async (transaccion) => {
      const codigoExistente = await transaccion.get(codigoRef);
      if (codigoExistente.exists()) {
        throw new ErrorCodigoEnUso();
      }

      transaccion.set(negocioRef, {
        adminUid: uid,
        nombre: nombreLimpio,
        codigoMaestro: codigoLimpio,
      });
      transaccion.set(publicoRef, {
        nombre: nombreLimpio,
        codigoMaestro: codigoLimpio,
      });
      transaccion.update(usuarioRef, { negocioId });
      transaccion.set(codigoRef, { negocioId });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ErrorCodigoEnUso) {
      return { ok: false, mensaje: MENSAJE_CODIGO_EN_USO };
    }
    return { ok: false, mensaje: mensajeFirestore(error, MENSAJE_CREAR) };
  }
}

export async function actualizarNegocio(
  db: Firestore,
  negocioId: string,
  nombre: string,
  codigoMaestro: string,
  codigoAnterior: string,
): Promise<ResultadoOperacionNegocio> {
  const validacion = validarDatos(nombre, codigoMaestro);
  if (!validacion.ok) {
    return validacion;
  }

  const nombreLimpio = normalizarNombreNegocio(nombre);
  const codigoLimpio = normalizarCodigoMaestro(codigoMaestro);
  const codigoAnteriorLimpio = normalizarCodigoMaestro(codigoAnterior);
  if (!codigoAnteriorLimpio) {
    return { ok: false, mensaje: MENSAJE_CODIGO_INCOHERENTE };
  }

  const cambioCodigo = codigoLimpio !== codigoAnteriorLimpio;
  const negocioRef = doc(db, COLECCION_NEGOCIOS, negocioId);
  const publicoRef = doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId);
  const codigoNuevoRef = doc(
    db,
    COLECCION_CODIGOS_MAESTROS,
    codigoLimpio,
  );
  const codigoAnteriorRef = doc(
    db,
    COLECCION_CODIGOS_MAESTROS,
    codigoAnteriorLimpio,
  );

  try {
    await runTransaction(db, async (transaccion) => {
      let nuevoExiste = false;
      let anteriorExiste = false;

      if (cambioCodigo) {
        const [nuevoSnap, anteriorSnap] = await Promise.all([
          transaccion.get(codigoNuevoRef),
          transaccion.get(codigoAnteriorRef),
        ]);

        if (nuevoSnap.exists()) {
          const datosNuevo = nuevoSnap.data() as Record<string, unknown>;
          if (datosNuevo.negocioId !== negocioId) {
            throw new ErrorCodigoEnUso();
          }
          nuevoExiste = true;
        }

        if (anteriorSnap.exists()) {
          const datosAnterior =
            anteriorSnap.data() as Record<string, unknown>;
          if (datosAnterior.negocioId !== negocioId) {
            throw new ErrorCodigoIncoherente();
          }
          anteriorExiste = true;
        }
      }

      if (cambioCodigo) {
        transaccion.update(negocioRef, {
          nombre: nombreLimpio,
          codigoMaestro: codigoLimpio,
        });
        transaccion.update(publicoRef, {
          nombre: nombreLimpio,
          codigoMaestro: codigoLimpio,
        });
        if (!nuevoExiste) {
          transaccion.set(codigoNuevoRef, { negocioId });
        }
        if (anteriorExiste) {
          transaccion.delete(codigoAnteriorRef);
        }
      } else {
        transaccion.update(negocioRef, { nombre: nombreLimpio });
        transaccion.update(publicoRef, { nombre: nombreLimpio });
      }
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ErrorCodigoEnUso) {
      return { ok: false, mensaje: MENSAJE_CODIGO_EN_USO };
    }
    if (error instanceof ErrorCodigoIncoherente) {
      return { ok: false, mensaje: MENSAJE_CODIGO_INCOHERENTE };
    }
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ACTUALIZAR),
    };
  }
}

export async function actualizarLogoNegocio(
  db: Firestore,
  negocioId: string,
  logo: string,
): Promise<ResultadoOperacionNegocio> {
  try {
    const lote = writeBatch(db);
    lote.update(doc(db, COLECCION_NEGOCIOS, negocioId), { logo });
    lote.update(doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId), {
      logo,
    });
    await lote.commit();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_LOGO_NEGOCIO),
    };
  }
}

export async function guardarHorarioNegocio(
  db: Firestore,
  negocioId: string,
  horario: HorarioNegocio,
): Promise<ResultadoOperacionNegocio> {
  try {
    await updateDoc(
      doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId),
      {
        horarioCentro: horarioCentroAMapa(horario.centro),
        horarioActividades: horarioActividadesAMapa(
          horario.actividades,
        ),
        horarioExcepciones: horarioExcepcionesALista(
          horario.excepciones,
        ),
      },
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_GUARDAR_HORARIO),
    };
  }
}
