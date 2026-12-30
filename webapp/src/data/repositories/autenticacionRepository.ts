import type { Auth, User } from "firebase/auth";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  interpretarPerfilUsuario,
  MENSAJES_PERFIL_INVALIDO,
  type DatosPerfilUsuario,
  type PerfilUsuario,
  type RolUsuario,
  type UsuarioTrazys,
} from "../models/usuario";

export interface ResultadoOperacion {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoInicioSesion extends ResultadoOperacion {
  usuario?: UsuarioTrazys;
}

export type EventoSesion =
  | { tipo: "sin-sesion" }
  | { tipo: "usuario"; usuario: UsuarioTrazys }
  | { tipo: "perfil-invalido"; mensaje: string };

export interface RepositorioAutenticacion {
  registrar: (
    email: string,
    contrasena: string,
    rol: RolUsuario,
  ) => Promise<ResultadoInicioSesion>;
  iniciarSesion: (
    email: string,
    contrasena: string,
  ) => Promise<ResultadoInicioSesion>;
  cerrarSesion: () => Promise<void>;
  recuperarContrasena: (email: string) => Promise<ResultadoOperacion>;
  observarSesion: (manejador: (evento: EventoSesion) => void) => () => void;
}

export const MENSAJE_GENERICO_RECUPERACION =
  "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.";

const MENSAJE_CREDENCIALES =
  "El correo o la contraseña no son correctos.";
const MENSAJE_CONEXION =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
const MENSAJE_PERFIL =
  "No se ha podido comprobar tu perfil. Comprueba tu conexión e inténtalo de nuevo.";
const MENSAJE_LOGIN_GENERICO =
  "No se ha podido iniciar sesión. Inténtalo de nuevo.";
const MENSAJE_REGISTRO_GENERICO =
  "No se ha podido crear la cuenta. Inténtalo de nuevo.";
const MENSAJE_REGISTRO_PERFIL =
  "La cuenta no se ha podido preparar. Inténtalo de nuevo.";

interface ErrorConCodigo {
  code?: unknown;
}

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }
  const posibleError = error as ErrorConCodigo;
  return typeof posibleError.code === "string" ? posibleError.code : null;
}

export function mensajeErrorInicioSesion(error: unknown): string {
  const codigo = codigoDeError(error);

  if (
    codigo === "auth/invalid-credential" ||
    codigo === "auth/user-not-found" ||
    codigo === "auth/wrong-password"
  ) {
    return MENSAJE_CREDENCIALES;
  }

  if (codigo === "auth/invalid-email") {
    return "El correo electrónico no tiene un formato válido.";
  }

  if (codigo === "auth/user-disabled") {
    return "Esta cuenta está desactivada.";
  }

  if (codigo === "auth/too-many-requests") {
    return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  }

  if (codigo === "auth/network-request-failed") {
    return MENSAJE_CONEXION;
  }

  if (codigo === "auth/operation-not-allowed") {
    return "El acceso con correo y contraseña no está habilitado.";
  }

  return MENSAJE_LOGIN_GENERICO;
}

export function mensajeErrorRegistro(error: unknown): string {
  const codigo = codigoDeError(error);

  if (codigo === "auth/email-already-in-use") {
    return "Ya existe una cuenta con ese correo electrónico.";
  }

  if (codigo === "auth/invalid-email") {
    return "El correo electrónico no tiene un formato válido.";
  }

  if (codigo === "auth/weak-password") {
    return "La contraseña debe tener al menos 6 caracteres.";
  }

  if (codigo === "auth/too-many-requests") {
    return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  }

  if (codigo === "auth/network-request-failed") {
    return MENSAJE_CONEXION;
  }

  if (codigo === "auth/operation-not-allowed") {
    return "El registro con correo y contraseña no está habilitado.";
  }

  return MENSAJE_REGISTRO_GENERICO;
}

type ResultadoCargaPerfil =
  | { ok: true; usuario: UsuarioTrazys }
  | { ok: false; mensaje: string };

function componerUsuario(
  perfil: PerfilUsuario,
  email: string | null,
): UsuarioTrazys {
  return { ...perfil, email };
}

async function cargarPerfil(
  db: Firestore,
  usuarioFirebase: User,
): Promise<ResultadoCargaPerfil> {
  try {
    const instantanea = await getDoc(
      doc(db, "usuarios", usuarioFirebase.uid),
    );
    const datos = instantanea.exists()
      ? (instantanea.data() as DatosPerfilUsuario)
      : null;
    const resultado = interpretarPerfilUsuario(
      usuarioFirebase.uid,
      datos,
    );

    if (!resultado.valido) {
      return {
        ok: false,
        mensaje: MENSAJES_PERFIL_INVALIDO[resultado.motivo],
      };
    }

    return {
      ok: true,
      usuario: componerUsuario(resultado.usuario, usuarioFirebase.email),
    };
  } catch {
    return { ok: false, mensaje: MENSAJE_PERFIL };
  }
}

export function crearRepositorioAutenticacion(
  auth: Auth,
  db: Firestore,
): RepositorioAutenticacion {
  let registroEnCurso = false;
  let uidRegistroFallido: string | null = null;

  return {
    async registrar(email, contrasena, rol) {
      registroEnCurso = true;
      uidRegistroFallido = null;

      try {
        const credencial = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          contrasena,
        );
        const usuarioFirebase = credencial.user;

        try {
          await setDoc(doc(db, "usuarios", usuarioFirebase.uid), {
            rol,
            activo: true,
            clienteId: null,
            negocioId: null,
          });
        } catch {
          uidRegistroFallido = usuarioFirebase.uid;
          try {
            await deleteUser(usuarioFirebase);
          } catch {
            try {
              await signOut(auth);
            } catch {
              // El observador de Auth limpiará la sesión si es posible.
            }
          }
          return { ok: false, mensaje: MENSAJE_REGISTRO_PERFIL };
        }

        return {
          ok: true,
          usuario: {
            uid: usuarioFirebase.uid,
            email: usuarioFirebase.email,
            rol,
            activo: true,
            clienteId: null,
            negocioId: null,
          },
        };
      } catch (error) {
        return { ok: false, mensaje: mensajeErrorRegistro(error) };
      } finally {
        registroEnCurso = false;
      }
    },

    async iniciarSesion(email, contrasena) {
      try {
        const credencial = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          contrasena,
        );
        const resultadoPerfil = await cargarPerfil(db, credencial.user);

        if (!resultadoPerfil.ok) {
          await signOut(auth);
          return { ok: false, mensaje: resultadoPerfil.mensaje };
        }

        return { ok: true, usuario: resultadoPerfil.usuario };
      } catch (error) {
        if (auth.currentUser) {
          try {
            await signOut(auth);
          } catch {
            // La sesión se limpiará en el siguiente evento de Auth.
          }
        }
        return { ok: false, mensaje: mensajeErrorInicioSesion(error) };
      }
    },

    async cerrarSesion() {
      await signOut(auth);
    },

    async recuperarContrasena(email) {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        return { ok: true, mensaje: MENSAJE_GENERICO_RECUPERACION };
      } catch (error) {
        const codigo = codigoDeError(error);

        if (
          codigo === "auth/user-not-found" ||
          codigo === "auth/invalid-email" ||
          codigo === "auth/invalid-credential" ||
          codigo === "auth/missing-email"
        ) {
          return { ok: true, mensaje: MENSAJE_GENERICO_RECUPERACION };
        }

        if (codigo === "auth/too-many-requests") {
          return {
            ok: false,
            mensaje:
              "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
          };
        }

        return {
          ok: false,
          mensaje:
            "No se ha podido enviar el correo. Comprueba tu conexión e inténtalo de nuevo.",
        };
      }
    },

    observarSesion(manejador) {
      let activo = true;
      let turno = 0;

      const desuscribir = onAuthStateChanged(auth, (usuarioFirebase) => {
        const turnoActual = ++turno;

        if (registroEnCurso) {
          return;
        }

        if (!usuarioFirebase) {
          if (activo) {
            manejador({ tipo: "sin-sesion" });
          }
          return;
        }

        if (uidRegistroFallido === usuarioFirebase.uid) {
          uidRegistroFallido = null;
          if (activo) {
            manejador({ tipo: "sin-sesion" });
          }
          return;
        }

        void cargarPerfil(db, usuarioFirebase).then(async (resultado) => {
          if (!activo || turnoActual !== turno) {
            return;
          }

          if (resultado.ok) {
            manejador({ tipo: "usuario", usuario: resultado.usuario });
            return;
          }

          manejador({ tipo: "perfil-invalido", mensaje: resultado.mensaje });
          try {
            await signOut(auth);
          } catch {
            // Si falla el cierre, el siguiente evento de Auth lo resolverá.
          }
        });
      });

      return () => {
        activo = false;
        desuscribir();
      };
    },
  };
}
