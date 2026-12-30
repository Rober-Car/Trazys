import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import { AjustesPage } from "../features/admin/AjustesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  cambiarContrasena: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/cuentaRepository", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../data/repositories/cuentaRepository")
    >();
  return {
    ...actual,
    cambiarContrasena: mocks.cambiarContrasena,
  };
});

function renderizar() {
  const usuario: UsuarioTrazys = {
    uid: "uid-admin",
    email: "admin@example.com",
    rol: "ADMIN",
    activo: true,
    clienteId: null,
    negocioId: "uid-admin",
  };
  const valor: ValorAutenticacionContexto = {
    estado: { tipo: "autenticado", usuario },
    errorSesion: null,
    registrar: async () => ({ ok: true }),
    iniciarSesion: async () => ({ ok: true }),
    cerrarSesion: vi.fn(async () => undefined),
    recuperarContrasena: async () => ({ ok: true }),
    limpiarErrorSesion: () => undefined,
    actualizarNegocioId: () => undefined,
  };
  render(
    <MemoryRouter initialEntries={["/admin/ajustes"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <AjustesPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.obtenerServiciosFirebase.mockReturnValue({
    disponible: true,
    db: {},
    auth: {},
    storage: {},
    app: {},
    configuracion: {},
  });
  mocks.cambiarContrasena.mockResolvedValue({ ok: true });
});

describe("AjustesPage", () => {
  it("muestra la cuenta, enlaces legales y cierre de sesión", () => {
    renderizar();
    expect(
      screen.getByRole("heading", { name: "Ajustes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("admin@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Política de privacidad" }),
    ).toHaveAttribute("href", "/privacidad");
    expect(
      screen.getByRole("link", { name: "Términos y condiciones" }),
    ).toHaveAttribute("href", "/terminos");
    expect(
      screen.getByRole("link", { name: "Eliminar cuenta" }),
    ).toHaveAttribute("href", "/eliminar-cuenta");
    expect(
      screen.getByRole("link", { name: "Configuración de notificaciones" }),
    ).toHaveAttribute("href", "/admin/notificaciones/configuracion");
  });

  it("valida los campos antes de cambiar la contraseña", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent("Introduce tu contraseña actual.");
    expect(mocks.cambiarContrasena).not.toHaveBeenCalled();
  });

  it("cambia la contraseña y limpia el formulario", async () => {
    const usuario = userEvent.setup();
    mocks.cambiarContrasena.mockResolvedValue({
      ok: true,
      mensaje: "Contraseña actualizada correctamente.",
    });
    renderizar();
    await usuario.type(
      screen.getByLabelText("Contraseña actual"),
      "actual123",
    );
    await usuario.type(
      screen.getByLabelText("Nueva contraseña"),
      "nueva123",
    );
    await usuario.type(
      screen.getByLabelText("Repetir nueva contraseña"),
      "nueva123",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    await waitFor(() => {
      expect(mocks.cambiarContrasena).toHaveBeenCalledWith(
        {},
        "actual123",
        "nueva123",
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Contraseña actualizada correctamente.",
    );
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue("");
    expect(screen.getByLabelText("Nueva contraseña")).toHaveValue("");
    expect(screen.getByLabelText("Repetir nueva contraseña")).toHaveValue(
      "",
    );
  });

  it("muestra el error devuelto por Firebase", async () => {
    const usuario = userEvent.setup();
    mocks.cambiarContrasena.mockResolvedValue({
      ok: false,
      mensaje: "La contraseña actual no es correcta.",
    });
    renderizar();
    await usuario.type(
      screen.getByLabelText("Contraseña actual"),
      "mal",
    );
    await usuario.type(
      screen.getByLabelText("Nueva contraseña"),
      "nueva123",
    );
    await usuario.type(
      screen.getByLabelText("Repetir nueva contraseña"),
      "nueva123",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La contraseña actual no es correcta.",
    );
  });
});
