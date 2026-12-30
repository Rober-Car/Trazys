import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  crearRepositorioAutenticacion,
  MENSAJE_GENERICO_RECUPERACION,
  mensajeErrorInicioSesion,
  mensajeErrorRegistro,
} from "../data/repositories/autenticacionRepository";

const mocks = vi.hoisted(() => ({
  onAuthStateChanged: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  deleteUser: vi.fn(),
  signOut: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: mocks.onAuthStateChanged,
  sendPasswordResetEmail: mocks.sendPasswordResetEmail,
  signInWithEmailAndPassword: mocks.signInWithEmailAndPassword,
  createUserWithEmailAndPassword: mocks.createUserWithEmailAndPassword,
  deleteUser: mocks.deleteUser,
  signOut: mocks.signOut,
}));

vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  setDoc: mocks.setDoc,
}));

const DB = {} as Firestore;
const AUTH = { currentUser: null } as unknown as Auth;

interface UsuarioObservado {
  uid: string;
  email: string | null;
}

function documentoPerfil(datos: Record<string, unknown>, existe = true) {
  return {
    exists: () => existe,
    data: () => datos,
  };
}

function configurarObservador() {
  let manejador: ((usuario: UsuarioObservado | null) => void) | null = null;
  const cancelar = vi.fn();

  mocks.onAuthStateChanged.mockImplementation((...argumentos: unknown[]) => {
    manejador = argumentos[1] as (
      usuario: UsuarioObservado | null,
    ) => void;
    return cancelar;
  });

  return {
    llamar(usuario: UsuarioObservado | null) {
      manejador?.(usuario);
    },
    cancelar,
  };
}

beforeEach(() => {
  mocks.onAuthStateChanged.mockReset();
  mocks.sendPasswordResetEmail.mockReset();
  mocks.signInWithEmailAndPassword.mockReset();
  mocks.createUserWithEmailAndPassword.mockReset();
  mocks.deleteUser.mockReset();
  mocks.signOut.mockReset();
  mocks.doc.mockReset();
  mocks.getDoc.mockReset();
  mocks.setDoc.mockReset();
  mocks.doc.mockReturnValue({});
  mocks.signOut.mockResolvedValue(undefined);
  mocks.deleteUser.mockResolvedValue(undefined);
  mocks.setDoc.mockResolvedValue(undefined);
});

describe("mensajeErrorInicioSesion", () => {
  it("traduce credenciales incorrectas sin revelar qué campo falla", () => {
    const esperado = "El correo o la contraseña no son correctos.";
    expect(
      mensajeErrorInicioSesion({ code: "auth/invalid-credential" }),
    ).toBe(esperado);
    expect(
      mensajeErrorInicioSesion({ code: "auth/user-not-found" }),
    ).toBe(esperado);
    expect(
      mensajeErrorInicioSesion({ code: "auth/wrong-password" }),
    ).toBe(esperado);
  });

  it("traduce los errores conocidos de autenticación", () => {
    expect(mensajeErrorInicioSesion({ code: "auth/invalid-email" })).toContain(
      "formato válido",
    );
    expect(mensajeErrorInicioSesion({ code: "auth/user-disabled" })).toBe(
      "Esta cuenta está desactivada.",
    );
    expect(
      mensajeErrorInicioSesion({ code: "auth/too-many-requests" }),
    ).toContain("Demasiados intentos");
    expect(
      mensajeErrorInicioSesion({ code: "auth/network-request-failed" }),
    ).toContain("conexión");
    expect(
      mensajeErrorInicioSesion({ code: "auth/operation-not-allowed" }),
    ).toContain("no está habilitado");
  });

  it("usa un mensaje genérico ante errores desconocidos", () => {
    expect(mensajeErrorInicioSesion(new Error("inesperado"))).toBe(
      "No se ha podido iniciar sesión. Inténtalo de nuevo.",
    );
    expect(mensajeErrorInicioSesion(null)).toBe(
      "No se ha podido iniciar sesión. Inténtalo de nuevo.",
    );
  });
});

describe("mensajeErrorRegistro", () => {
  it("traduce los errores conocidos de registro", () => {
    expect(
      mensajeErrorRegistro({ code: "auth/email-already-in-use" }),
    ).toBe("Ya existe una cuenta con ese correo electrónico.");
    expect(mensajeErrorRegistro({ code: "auth/weak-password" })).toBe(
      "La contraseña debe tener al menos 6 caracteres.",
    );
    expect(mensajeErrorRegistro({ code: "auth/invalid-email" })).toContain(
      "formato válido",
    );
    expect(
      mensajeErrorRegistro({ code: "auth/operation-not-allowed" }),
    ).toContain("no está habilitado");
    expect(mensajeErrorRegistro({ code: "auth/too-many-requests" })).toContain(
      "Demasiados intentos",
    );
    expect(
      mensajeErrorRegistro({ code: "auth/network-request-failed" }),
    ).toContain("conexión");
  });

  it("usa un mensaje genérico ante errores desconocidos", () => {
    expect(mensajeErrorRegistro(new Error("inesperado"))).toBe(
      "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    );
    expect(mensajeErrorRegistro(null)).toBe(
      "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    );
  });
});

describe("registrar", () => {
  it.each(["ADMIN", "CLIENTE"] as const)(
    "crea la cuenta %s con su perfil en Firestore",
    async (rol) => {
      mocks.createUserWithEmailAndPassword.mockResolvedValue({
        user: { uid: "uid-reg", email: "persona@example.com" },
      });
      const repositorio = crearRepositorioAutenticacion(AUTH, DB);

      const resultado = await repositorio.registrar(
        "  persona@example.com  ",
        "secreta",
        rol,
      );

      expect(mocks.createUserWithEmailAndPassword).toHaveBeenCalledWith(
        AUTH,
        "persona@example.com",
        "secreta",
      );
      expect(mocks.doc).toHaveBeenCalledWith(DB, "usuarios", "uid-reg");
      expect(mocks.setDoc).toHaveBeenCalledWith(
        {},
        {
          rol,
          activo: true,
          clienteId: null,
          negocioId: null,
        },
      );
      expect(resultado).toEqual({
        ok: true,
        usuario: {
          uid: "uid-reg",
          email: "persona@example.com",
          rol,
          activo: true,
          clienteId: null,
          negocioId: null,
        },
      });
      expect(mocks.deleteUser).not.toHaveBeenCalled();
    },
  );

  it("elimina la cuenta si no puede crear el perfil", async () => {
    const usuario = { uid: "uid-reg", email: "persona@example.com" };
    mocks.createUserWithEmailAndPassword.mockResolvedValue({ user: usuario });
    mocks.setDoc.mockRejectedValue(new Error("sin permisos"));
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.registrar(
      "persona@example.com",
      "secreta",
      "CLIENTE",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje:
        "La cuenta no se ha podido preparar. Inténtalo de nuevo.",
    });
    expect(mocks.deleteUser).toHaveBeenCalledWith(usuario);
  });

  it("traduce los errores de creación y no escribe el perfil", async () => {
    mocks.createUserWithEmailAndPassword.mockRejectedValue({
      code: "auth/email-already-in-use",
    });
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.registrar(
      "persona@example.com",
      "secreta",
      "ADMIN",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Ya existe una cuenta con ese correo electrónico.",
    });
    expect(mocks.doc).not.toHaveBeenCalled();
    expect(mocks.setDoc).not.toHaveBeenCalled();
  });

  it("ignora eventos de Auth mientras escribe el perfil", async () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    let resolverPerfil: () => void = () => undefined;
    mocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-reg", email: "persona@example.com" },
    });
    mocks.setDoc.mockReturnValue(
      new Promise<void>((resolver) => {
        resolverPerfil = resolver;
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);
    repositorio.observarSesion(manejador);

    const registro = repositorio.registrar(
      "persona@example.com",
      "secreta",
      "CLIENTE",
    );
    await vi.waitFor(() => {
      expect(mocks.setDoc).toHaveBeenCalled();
    });

    controlador.llamar({ uid: "uid-reg", email: "persona@example.com" });
    resolverPerfil();
    const resultado = await registro;

    expect(resultado.ok).toBe(true);
    expect(manejador).not.toHaveBeenCalled();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("emite sin-sesion si falla el perfil y llega un evento tardío", async () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    mocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-reg", email: "persona@example.com" },
    });
    mocks.setDoc.mockRejectedValue(new Error("sin permisos"));
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);
    repositorio.observarSesion(manejador);

    const resultado = await repositorio.registrar(
      "persona@example.com",
      "secreta",
      "CLIENTE",
    );
    expect(resultado.ok).toBe(false);

    controlador.llamar({ uid: "uid-reg", email: "persona@example.com" });

    expect(manejador).toHaveBeenCalledWith({ tipo: "sin-sesion" });
    expect(manejador).not.toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "perfil-invalido" }),
    );
    expect(mocks.getDoc).not.toHaveBeenCalled();
  });
});

describe("iniciarSesion", () => {
  it("inicia sesión y devuelve el perfil válido con el correo", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-1", email: "admin@example.com" },
    });
    mocks.getDoc.mockResolvedValue(
      documentoPerfil({
        rol: "ADMIN",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.iniciarSesion(
      "  admin@example.com  ",
      "secreto",
    );

    expect(mocks.signInWithEmailAndPassword).toHaveBeenCalledWith(
      AUTH,
      "admin@example.com",
      "secreto",
    );
    expect(mocks.doc).toHaveBeenCalledWith(DB, "usuarios", "uid-1");
    expect(resultado).toEqual({
      ok: true,
      usuario: {
        uid: "uid-1",
        email: "admin@example.com",
        rol: "ADMIN",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      },
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("cierra la sesión si el perfil no es válido", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-2", email: "cliente@example.com" },
    });
    mocks.getDoc.mockResolvedValue(
      documentoPerfil({
        rol: "CLIENTE",
        activo: false,
        clienteId: 4,
        negocioId: "negocio-1",
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.iniciarSesion(
      "cliente@example.com",
      "secreto",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Tu cuenta está desactivada. Contacta con el centro.",
    });
    expect(mocks.signOut).toHaveBeenCalledWith(AUTH);
  });

  it("cierra la sesión si el usuario no tiene documento de perfil", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-3", email: null },
    });
    mocks.getDoc.mockResolvedValue(documentoPerfil({}, false));
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.iniciarSesion(
      "sinperfil@example.com",
      "secreto",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Tu cuenta no tiene un perfil de Trazys configurado.",
    });
    expect(mocks.signOut).toHaveBeenCalledWith(AUTH);
  });

  it("informa de un fallo al comprobar el perfil y cierra la sesión", async () => {
    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-4", email: "persona@example.com" },
    });
    mocks.getDoc.mockRejectedValue(new Error("sin conexión"));
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.iniciarSesion(
      "persona@example.com",
      "secreto",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje:
        "No se ha podido comprobar tu perfil. Comprueba tu conexión e inténtalo de nuevo.",
    });
    expect(mocks.signOut).toHaveBeenCalledWith(AUTH);
  });

  it("traduce el error de credenciales y limpia una sesión previa", async () => {
    const authConSesion = {
      currentUser: { uid: "uid-previo" },
    } as unknown as Auth;
    mocks.signInWithEmailAndPassword.mockRejectedValue({
      code: "auth/invalid-credential",
    });
    const repositorio = crearRepositorioAutenticacion(authConSesion, DB);

    const resultado = await repositorio.iniciarSesion(
      "persona@example.com",
      "incorrecta",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: "El correo o la contraseña no son correctos.",
    });
    expect(mocks.getDoc).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalledWith(authConSesion);
  });
});

describe("cerrarSesion y recuperarContrasena", () => {
  it("cierra la sesión de Firebase", async () => {
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    await repositorio.cerrarSesion();

    expect(mocks.signOut).toHaveBeenCalledWith(AUTH);
  });

  it("envía el correo de recuperación con el email recortado", async () => {
    mocks.sendPasswordResetEmail.mockResolvedValue(undefined);
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.recuperarContrasena(
      "  persona@example.com  ",
    );

    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith(
      AUTH,
      "persona@example.com",
    );
    expect(resultado).toEqual({
      ok: true,
      mensaje: MENSAJE_GENERICO_RECUPERACION,
    });
  });

  it("mantiene la respuesta genérica si la cuenta no existe", async () => {
    mocks.sendPasswordResetEmail.mockRejectedValue({
      code: "auth/user-not-found",
    });
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const resultado = await repositorio.recuperarContrasena(
      "nadie@example.com",
    );

    expect(resultado).toEqual({
      ok: true,
      mensaje: MENSAJE_GENERICO_RECUPERACION,
    });
  });

  it("informa de fallos reales de conexión o de límite de intentos", async () => {
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    mocks.sendPasswordResetEmail.mockRejectedValue({
      code: "auth/network-request-failed",
    });
    expect(
      await repositorio.recuperarContrasena("persona@example.com"),
    ).toEqual({
      ok: false,
      mensaje:
        "No se ha podido enviar el correo. Comprueba tu conexión e inténtalo de nuevo.",
    });

    mocks.sendPasswordResetEmail.mockRejectedValue({
      code: "auth/too-many-requests",
    });
    expect(
      await repositorio.recuperarContrasena("persona@example.com"),
    ).toEqual({
      ok: false,
      mensaje:
        "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    });
  });
});

describe("observarSesion", () => {
  it("emite sin-sesion cuando Firebase no tiene usuario", () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const desuscribir = repositorio.observarSesion(manejador);
    controlador.llamar(null);

    expect(manejador).toHaveBeenCalledWith({ tipo: "sin-sesion" });
    expect(controlador.cancelar).not.toHaveBeenCalled();

    desuscribir();
    expect(controlador.cancelar).toHaveBeenCalledTimes(1);
  });

  it("carga el perfil y emite usuario cuando es válido", async () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    mocks.getDoc.mockResolvedValue(
      documentoPerfil({
        rol: "CLIENTE",
        activo: true,
        clienteId: 7,
        negocioId: "negocio-2",
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    repositorio.observarSesion(manejador);
    controlador.llamar({ uid: "uid-7", email: "cliente@example.com" });

    await vi.waitFor(() => {
      expect(manejador).toHaveBeenCalledWith({
        tipo: "usuario",
        usuario: {
          uid: "uid-7",
          email: "cliente@example.com",
          rol: "CLIENTE",
          activo: true,
          clienteId: 7,
          negocioId: "negocio-2",
        },
      });
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("emite perfil-invalido y cierra la sesión ante un perfil no válido", async () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    mocks.getDoc.mockResolvedValue(
      documentoPerfil({
        rol: null,
        activo: true,
        clienteId: 1,
        negocioId: "negocio-1",
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    repositorio.observarSesion(manejador);
    controlador.llamar({ uid: "uid-8", email: "raro@example.com" });

    await vi.waitFor(() => {
      expect(manejador).toHaveBeenCalledWith({
        tipo: "perfil-invalido",
        mensaje:
          "Tu cuenta no tiene un rol válido para acceder a Trazys.",
      });
      expect(mocks.signOut).toHaveBeenCalledWith(AUTH);
    });
  });

  it("ignora perfiles que terminan de cargar después de desuscribirse", async () => {
    const controlador = configurarObservador();
    const manejador = vi.fn();
    let resolverPerfil: (valor: unknown) => void = () => undefined;
    mocks.getDoc.mockReturnValue(
      new Promise((resolver) => {
        resolverPerfil = resolver;
      }),
    );
    const repositorio = crearRepositorioAutenticacion(AUTH, DB);

    const desuscribir = repositorio.observarSesion(manejador);
    controlador.llamar({ uid: "uid-9", email: "tarde@example.com" });
    desuscribir();
    resolverPerfil(
      documentoPerfil({
        rol: "ADMIN",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      }),
    );

    await new Promise((resolver) => {
      setTimeout(resolver, 0);
    });

    expect(manejador).not.toHaveBeenCalled();
    expect(controlador.cancelar).toHaveBeenCalledTimes(1);
  });
});
