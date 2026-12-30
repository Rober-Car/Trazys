import type { Firestore } from "firebase/firestore";
import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { fechaAMilisegundos } from "../models/fecha";

export interface ResultadoVinculacionCliente {
  ok: boolean;
  mensaje: string;
  clienteId?: number;
  negocioId?: string;
  requiereCompletarPerfil?: boolean;
}

export interface PerfilPendienteVinculacion {
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  foto: string;
  fechaNacimiento: number | null;
  negocioId: string | null;
}

const COLECCION_CLIENTES = "clientes";
const COLECCION_INDICES = "indices_clientes";
const COLECCION_USUARIOS = "usuarios";
const COLECCION_PERFILES = "perfiles_pendientes";
const COLECCION_NEGOCIOS_PUBLICOS = "negocios_publicos";
const COLECCION_CODIGOS = "codigos_maestros";
const COLECCION_NOTIFICACIONES = "notificaciones";
const ID_CLIENTE_MIN = 1_000_000_000;
const ID_CLIENTE_MAX = 2_000_000_000;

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
    return "No tienes permisos para vincularte a este centro.";
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
  }
  return "No se ha podido completar la vinculación. Inténtalo de nuevo.";
}

function indiceId(negocioId: string, dni: string): string {
  return `${negocioId}_${dni}`;
}

function generarIdCliente(): number {
  return (
    ID_CLIENTE_MIN +
    Math.floor(Math.random() * (ID_CLIENTE_MAX - ID_CLIENTE_MIN))
  );
}

function leerPerfilPendiente(
  datos: Record<string, unknown> | undefined,
): PerfilPendienteVinculacion | null {
  if (!datos) {
    return null;
  }
  return {
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    apellidos:
      typeof datos.apellidos === "string" ? datos.apellidos : "",
    dni: typeof datos.dni === "string" ? datos.dni : "",
    telefono:
      typeof datos.telefono === "string" ? datos.telefono : "",
    email: typeof datos.email === "string" ? datos.email : "",
    foto: typeof datos.foto === "string" ? datos.foto : "",
    fechaNacimiento: fechaAMilisegundos(datos.fechaNacimiento),
    negocioId:
      typeof datos.negocioId === "string" ? datos.negocioId : null,
  };
}

export async function vincularClienteConCodigoYDni(
  db: Firestore,
  uid: string,
  codigoMaestro: string,
  dni: string,
): Promise<ResultadoVinculacionCliente> {
  const codigo = codigoMaestro.trim();
  const dniNorm = dni.trim().toUpperCase();
  if (codigo === "") {
    return { ok: false, mensaje: "Introduce el código maestro." };
  }
  if (dniNorm === "" || dniNorm.includes("/")) {
    return { ok: false, mensaje: "Introduce un DNI válido." };
  }
  try {
    const codigoSnap = await getDoc(
      doc(db, COLECCION_CODIGOS, codigo),
    );
    if (!codigoSnap.exists()) {
      return {
        ok: false,
        mensaje: "El código maestro no es válido.",
      };
    }
    const codigoDatos = codigoSnap.data() as
      | Record<string, unknown>
      | undefined;
    const negocioId =
      typeof codigoDatos?.negocioId === "string"
        ? codigoDatos.negocioId
        : "";
    if (negocioId === "") {
      return {
        ok: false,
        mensaje: "El código maestro no es válido.",
      };
    }
    const negocioSnap = await getDoc(
      doc(db, COLECCION_NEGOCIOS_PUBLICOS, negocioId),
    );
    if (!negocioSnap.exists()) {
      return {
        ok: false,
        mensaje: "El centro no es válido o su código no coincide.",
      };
    }
    const negocioDatos = negocioSnap.data() as
      | Record<string, unknown>
      | undefined;
    if (negocioDatos?.codigoMaestro !== codigo) {
      return {
        ok: false,
        mensaje: "El centro no es válido o su código no coincide.",
      };
    }

    await setDoc(
      doc(db, COLECCION_PERFILES, uid),
      { dni: dniNorm, negocioId },
      { merge: true },
    );

    const indiceRef = doc(
      db,
      COLECCION_INDICES,
      indiceId(negocioId, dniNorm),
    );
    const indiceSnap = await getDoc(indiceRef);
    const clienteIdExistente =
      indiceSnap.exists() &&
      typeof (indiceSnap.data() as Record<string, unknown> | undefined)
        ?.clienteId === "number"
        ? ((indiceSnap.data() as Record<string, unknown>).clienteId as number)
        : null;

    if (clienteIdExistente !== null) {
      const resultado = await vincularFichaExistente(
        db,
        uid,
        clienteIdExistente,
        negocioId,
        dniNorm,
      );
      if (resultado.ok) {
        await borrarPerfilPendiente(db, uid);
      }
      return resultado;
    }

    const perfilSnap = await getDoc(
      doc(db, COLECCION_PERFILES, uid),
    );
    const perfil = leerPerfilPendiente(
      perfilSnap.data() as Record<string, unknown> | undefined,
    );
    if (
      !perfil ||
      perfil.nombre.trim() === "" ||
      perfil.apellidos.trim() === "" ||
      perfil.telefono.trim() === ""
    ) {
      return {
        ok: false,
        mensaje:
          "No encontramos una ficha con este DNI. Completa tu perfil para registrarte en el centro.",
        requiereCompletarPerfil: true,
      };
    }
    const resultado = await crearFichaCliente(
      db,
      uid,
      negocioId,
      dniNorm,
      perfil,
    );
    if (resultado.ok) {
      await borrarPerfilPendiente(db, uid);
    }
    return resultado;
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error) };
  }
}

async function borrarPerfilPendiente(db: Firestore, uid: string) {
  try {
    await deleteDoc(doc(db, COLECCION_PERFILES, uid));
  } catch {
    // El perfil pendiente se limpia de forma best-effort tras vincular.
  }
}

async function notificarVinculacionAlAdmin(
  db: Firestore,
  negocioId: string,
  clienteId: number,
  nombreCompleto: string,
) {
  try {
    const notificacionId = `vinculacion_${negocioId}_${clienteId}`;
    const referencia = doc(
      db,
      COLECCION_NOTIFICACIONES,
      notificacionId,
    );
    try {
      const existente = await getDoc(referencia);
      if (existente.exists()) {
        return;
      }
    } catch {
      // Un get denegado de documento inexistente se trata como ausente.
    }
    await setDoc(referencia, {
      negocioId,
      titulo: "Cliente vinculado",
      mensaje: `${nombreCompleto || "Un cliente"} se ha vinculado al negocio.`,
      tipo: "VINCULACION",
      origen: "AUTOMATICA",
      modoDestino: "INDIVIDUAL",
      clienteId,
      fechaCreacion: Timestamp.now(),
      estado: "PENDIENTE",
    });
  } catch {
    // La notificación es best-effort y no bloquea la vinculación.
  }
}

async function vincularFichaExistente(
  db: Firestore,
  uid: string,
  clienteId: number,
  negocioId: string,
  dni: string,
): Promise<ResultadoVinculacionCliente> {
  const clienteRef = doc(db, COLECCION_CLIENTES, String(clienteId));
  const usuarioRef = doc(db, COLECCION_USUARIOS, uid);
  let nombreCompleto = "";
  try {
    const estado = await runTransaction(db, async (transaccion) => {
      const ficha = await transaccion.get(clienteRef);
      if (!ficha.exists()) {
        return "ficha-no-existe";
      }
      const datos = ficha.data() as Record<string, unknown> | undefined;
      if (!datos) {
        return "ficha-no-existe";
      }
      if (datos.negocioId !== negocioId) {
        return "ajena";
      }
      const dniFicha =
        typeof datos.dni === "string"
          ? datos.dni.trim().toUpperCase()
          : "";
      if (dniFicha !== dni) {
        return "dni-no-coincide";
      }
      if (datos.firebaseUid !== null && datos.firebaseUid !== undefined) {
        return "dni-vinculado";
      }
      nombreCompleto = `${datos.nombre ?? ""} ${datos.apellidos ?? ""}`.trim();
      transaccion.update(clienteRef, { firebaseUid: uid });
      transaccion.update(usuarioRef, { clienteId, negocioId });
      return "vinculado";
    });
    if (estado === "ficha-no-existe" || estado === "dni-no-coincide") {
      return {
        ok: false,
        mensaje: "La ficha asociada a ese DNI no es válida.",
      };
    }
    if (estado === "ajena") {
      return {
        ok: false,
        mensaje: "La ficha no pertenece a este centro.",
      };
    }
    if (estado === "dni-vinculado") {
      return {
        ok: false,
        mensaje: "Ese DNI ya está vinculado a otra cuenta.",
      };
    }
    await notificarVinculacionAlAdmin(
      db,
      negocioId,
      clienteId,
      nombreCompleto,
    );
    return {
      ok: true,
      mensaje: "Te has vinculado a tu centro correctamente.",
      clienteId,
      negocioId,
    };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error) };
  }
}

async function crearFichaCliente(
  db: Firestore,
  uid: string,
  negocioId: string,
  dni: string,
  perfil: PerfilPendienteVinculacion,
): Promise<ResultadoVinculacionCliente> {
  const indiceRef = doc(
    db,
    COLECCION_INDICES,
    indiceId(negocioId, dni),
  );
  const usuarioRef = doc(db, COLECCION_USUARIOS, uid);
  for (let intento = 0; intento < 3; intento += 1) {
    const idCliente = generarIdCliente();
    const clienteRef = doc(db, COLECCION_CLIENTES, String(idCliente));
    try {
      const estado = await runTransaction(db, async (transaccion) => {
        const indiceSnap = await transaccion.get(indiceRef);
        if (indiceSnap.exists()) {
          return "dni-vinculado";
        }
        const fichaSnap = await transaccion.get(clienteRef);
        if (fichaSnap.exists()) {
          return "id-ocupado";
        }
        transaccion.set(clienteRef, {
          idCliente,
          negocioId,
          firebaseUid: uid,
          nombre: perfil.nombre.trim(),
          apellidos: perfil.apellidos.trim(),
          dni,
          telefono: perfil.telefono.trim(),
          email: perfil.email.trim(),
          foto: perfil.foto.startsWith("http") ? perfil.foto : "",
          fechaNacimiento:
            perfil.fechaNacimiento === null
              ? null
              : Timestamp.fromMillis(perfil.fechaNacimiento),
          fechaRegistro: Timestamp.now(),
          fechaAlta: null,
          fechaBaja: null,
          estado: "REGISTRADO",
          serviciosContratados: [],
          fechaInicioActual: null,
          fechaFinActual: null,
        });
        transaccion.set(indiceRef, {
          negocioId,
          dni,
          clienteId: idCliente,
        });
        transaccion.update(usuarioRef, { clienteId: idCliente, negocioId });
        return "creado";
      });
      if (estado === "dni-vinculado") {
        return {
          ok: false,
          mensaje: "Ese DNI ya está vinculado a otra cuenta.",
        };
      }
      if (estado === "id-ocupado") {
        continue;
      }
      await notificarVinculacionAlAdmin(
        db,
        negocioId,
        idCliente,
        `${perfil.nombre} ${perfil.apellidos}`.trim(),
      );
      return {
        ok: true,
        mensaje:
          "Te has registrado en tu centro. La administración activará tu cuenta.",
        clienteId: idCliente,
        negocioId,
      };
    } catch (error) {
      const codigo = codigoDeError(error);
      if (codigo === "permission-denied" || codigo === "aborted") {
        continue;
      }
      return { ok: false, mensaje: mensajeFirestore(error) };
    }
  }
  return {
    ok: false,
    mensaje: "No se ha podido crear la ficha. Inténtalo de nuevo.",
  };
}
