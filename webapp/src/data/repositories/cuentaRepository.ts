import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
import type { ResultadoOperacion } from "./autenticacionRepository";

export function validarCambioContrasena(
  actual: string,
  nueva: string,
  repetida: string,
): string | null {
  if (actual.trim() === "") {
    return "Introduce tu contraseña actual.";
  }
  if (nueva.length < 6) {
    return "La nueva contraseña debe tener al menos 6 caracteres.";
  }
  if (nueva !== repetida) {
    return "Las contraseñas nuevas no coinciden.";
  }
  return null;
}

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

export async function eliminarCuenta(
  app: FirebaseApp,
): Promise<ResultadoOperacion> {
  try {
    const funciones = getFunctions(app, "europe-west1");
    const llamable = httpsCallable(funciones, "eliminarMiCuenta");
    await llamable({});
    return { ok: true, mensaje: "Cuenta eliminada correctamente." };
  } catch (error) {
    const codigo = codigoDeError(error);
    if (
      codigo === "functions/unauthenticated" ||
      codigo === "auth/unauthenticated"
    ) {
      return {
        ok: false,
        mensaje: "No hay ninguna sesión activa.",
      };
    }
    if (
      codigo === "functions/unavailable" ||
      codigo === "functions/deadline-exceeded" ||
      codigo === "auth/network-request-failed"
    ) {
      return {
        ok: false,
        mensaje:
          "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
      };
    }
    if (codigo === "functions/permission-denied") {
      return {
        ok: false,
        mensaje: "No tienes permisos para eliminar esta cuenta.",
      };
    }
    return {
      ok: false,
      mensaje: "No se ha podido eliminar la cuenta. Inténtalo de nuevo.",
    };
  }
}

export async function cambiarContrasena(
  auth: Auth,
  actual: string,
  nueva: string,
): Promise<ResultadoOperacion> {
  const usuario = auth.currentUser;
  if (!usuario) {
    return {
      ok: false,
      mensaje: "No hay ningún usuario autenticado.",
    };
  }
  const email = usuario.email;
  if (!email) {
    return {
      ok: false,
      mensaje:
        "Esta cuenta no tiene un email asociado para reautenticar.",
    };
  }
  try {
    const credencial = EmailAuthProvider.credential(email, actual);
    await reauthenticateWithCredential(usuario, credencial);
    await updatePassword(usuario, nueva);
    return { ok: true, mensaje: "Contraseña actualizada correctamente." };
  } catch (error) {
    const codigo = codigoDeError(error);
    if (
      codigo === "auth/invalid-credential" ||
      codigo === "auth/wrong-password"
    ) {
      return {
        ok: false,
        mensaje: "La contraseña actual no es correcta.",
      };
    }
    if (codigo === "auth/weak-password") {
      return {
        ok: false,
        mensaje:
          "La nueva contraseña debe tener al menos 6 caracteres.",
      };
    }
    if (codigo === "auth/requires-recent-login") {
      return {
        ok: false,
        mensaje:
          "Tu sesión es demasiado antigua. Vuelve a iniciar sesión e inténtalo de nuevo.",
      };
    }
    if (codigo === "auth/too-many-requests") {
      return {
        ok: false,
        mensaje:
          "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
      };
    }
    if (codigo === "auth/network-request-failed") {
      return {
        ok: false,
        mensaje:
          "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
      };
    }
    if (codigo === "auth/user-not-found" || codigo === "auth/user-disabled") {
      return {
        ok: false,
        mensaje: "El usuario ya no existe o su cuenta no está disponible.",
      };
    }
    return {
      ok: false,
      mensaje:
        "No se ha podido cambiar la contraseña. Inténtalo de nuevo.",
    };
  }
}
