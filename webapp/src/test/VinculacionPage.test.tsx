import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import { VinculacionPage } from "../features/cliente/VinculacionPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  vincularClienteConCodigoYDni: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/repositories/vinculacionClienteRepository", () => ({
  vincularClienteConCodigoYDni: mocks.vincularClienteConCodigoYDni,
}));

function renderizar(clienteId: number | null = null) {
  const usuario: UsuarioTrazys = {
    uid: "uid-1",
    email: "ana@example.com",
    rol: "CLIENTE",
    activo: true,
    clienteId,
    negocioId: null,
  };
  const actualizarVinculo = vi.fn();
  const valor: ValorAutenticacionContexto = {
    estado: { tipo: "autenticado", usuario },
    errorSesion: null,
    registrar: async () => ({ ok: true }),
    iniciarSesion: async () => ({ ok: true }),
    cerrarSesion: async () => undefined,
    recuperarContrasena: async () => ({ ok: true }),
    limpiarErrorSesion: () => undefined,
    actualizarNegocioId: () => undefined,
    actualizarVinculo,
  };
  render(
    <MemoryRouter initialEntries={["/cliente/vincular"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <VinculacionPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
  return { actualizarVinculo };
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
  mocks.vincularClienteConCodigoYDni.mockResolvedValue({
    ok: true,
    mensaje: "Te has vinculado a tu centro correctamente.",
    clienteId: 1,
    negocioId: "uid-admin",
  });
});

describe("VinculacionPage", () => {
  it("valida los campos y vincula con código y DNI", async () => {
    const usuario = userEvent.setup();
    const { actualizarVinculo } = renderizar();
    await usuario.click(
      screen.getByRole("button", { name: "Vincularme" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Introduce el código maestro.",
    );
    expect(mocks.vincularClienteConCodigoYDni).not.toHaveBeenCalled();

    await usuario.type(screen.getByLabelText("Código maestro"), "654321");
    await usuario.type(screen.getByLabelText("DNI"), "ana123");
    await usuario.click(
      screen.getByRole("button", { name: "Vincularme" }),
    );

    await waitFor(() => {
      expect(mocks.vincularClienteConCodigoYDni).toHaveBeenCalledWith(
        {},
        "uid-1",
        "654321",
        "ana123",
      );
    });
    expect(actualizarVinculo).toHaveBeenCalledWith(1, "uid-admin");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Te has vinculado a tu centro correctamente.",
    );
  });

  it("guía a completar el perfil si no existe ficha", async () => {
    const usuario = userEvent.setup();
    mocks.vincularClienteConCodigoYDni.mockResolvedValue({
      ok: false,
      mensaje:
        "No encontramos una ficha con este DNI. Completa tu perfil para registrarte en el centro.",
      requiereCompletarPerfil: true,
    });
    renderizar();
    await usuario.type(screen.getByLabelText("Código maestro"), "654321");
    await usuario.type(screen.getByLabelText("DNI"), "nuevo1");
    await usuario.click(
      screen.getByRole("button", { name: "Vincularme" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Completa tu perfil",
    );
    expect(
      screen.getByRole("link", { name: "Completar mi perfil" }),
    ).toHaveAttribute("href", "/cliente/perfil");
  });

  it("informa cuando la cuenta ya está vinculada", () => {
    renderizar(1);
    expect(
      screen.getByRole("heading", { name: "Ya estás vinculado" }),
    ).toBeInTheDocument();
  });
});
