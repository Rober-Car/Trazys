import type { Auth } from "firebase/auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  EmailAuthProvider: { credential: vi.fn() },
  reauthenticateWithCredential: vi.fn(),
  updatePassword: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  EmailAuthProvider: mocks.EmailAuthProvider,
  reauthenticateWithCredential: mocks.reauthenticateWithCredential,
  updatePassword: mocks.updatePassword,
}));

import {
  cambiarContrasena,
  validarCambioContrasena,
} from "../data/repositories/cuentaRepository";

function errorConCodigo(code: string) {
  return Object.assign(new Error(code), { code });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.EmailAuthProvider.credential.mockReturnValue({ credencial: true });
  mocks.reauthenticateWithCredential.mockResolvedValue(undefined);
  mocks.updatePassword.mockResolvedValue(undefined);
});

describe("validarCambioContrasena", () => {
  it("valida actual, longitud y coincidencia", () => {
    expect(validarCambioContrasena("", "123456", "123456")).toBe(
      "Introduce tu contraseña actual.",
    );
    expect(validarCambioContrasena("actual", "123", "123")).toBe(
      "La nueva contraseña debe tener al menos 6 caracteres.",
    );
    expect(validarCambioContrasena("actual", "123456", "654321")).toBe(
      "Las contraseñas nuevas no coinciden.",
    );
    expect(validarCambioContrasena("actual", "123456", "123456")).toBeNull();
  });
});

describe("cambiarContrasena", () => {
  it("reautentica y actualiza la contraseña", async () => {
    const usuario = { email: "admin@example.com" };
    const auth = { currentUser: usuario } as unknown as Auth;
    const resultado = await cambiarContrasena(auth, "actual", "nueva123");
    expect(resultado).toEqual({
      ok: true,
      mensaje: "Contraseña actualizada correctamente.",
    });
    expect(mocks.EmailAuthProvider.credential).toHaveBeenCalledWith(
      "admin@example.com",
      "actual",
    );
    expect(mocks.reauthenticateWithCredential).toHaveBeenCalledWith(
      usuario,
      { credencial: true },
    );
    expect(mocks.updatePassword).toHaveBeenCalledWith(usuario, "nueva123");
  });

  it("falla sin usuario o sin email", async () => {
    expect(
      await cambiarContrasena({ currentUser: null } as unknown as Auth, "a", "bbbbbb"),
    ).toEqual({
      ok: false,
      mensaje: "No hay ningún usuario autenticado.",
    });
    expect(
      await cambiarContrasena(
        { currentUser: { email: null } } as unknown as Auth,
        "a",
        "bbbbbb",
      ),
    ).toEqual({
      ok: false,
      mensaje: "Esta cuenta no tiene un email asociado para reautenticar.",
    });
  });

  it("traduce errores de Firebase", async () => {
    const auth = {
      currentUser: { email: "admin@example.com" },
    } as unknown as Auth;
    mocks.reauthenticateWithCredential.mockRejectedValueOnce(
      errorConCodigo("auth/invalid-credential"),
    );
    expect(await cambiarContrasena(auth, "mal", "nueva123")).toEqual({
      ok: false,
      mensaje: "La contraseña actual no es correcta.",
    });
    expect(mocks.updatePassword).not.toHaveBeenCalled();

    mocks.updatePassword.mockRejectedValueOnce(
      errorConCodigo("auth/weak-password"),
    );
    expect(await cambiarContrasena(auth, "actual", "123")).toEqual({
      ok: false,
      mensaje: "La nueva contraseña debe tener al menos 6 caracteres.",
    });

    mocks.updatePassword.mockRejectedValueOnce(
      errorConCodigo("auth/requires-recent-login"),
    );
    expect(
      await cambiarContrasena(auth, "actual", "nueva123"),
    ).toEqual({
      ok: false,
      mensaje:
        "Tu sesión es demasiado antigua. Vuelve a iniciar sesión e inténtalo de nuevo.",
    });

    mocks.updatePassword.mockRejectedValueOnce(
      errorConCodigo("auth/network-request-failed"),
    );
    expect(
      await cambiarContrasena(auth, "actual", "nueva123"),
    ).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });
  });
});
