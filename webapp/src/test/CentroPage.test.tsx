import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import { CentroPage } from "../features/admin/CentroPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerNegocio: vi.fn(),
  crearNegocio: vi.fn(),
  actualizarNegocio: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/negocioRepository", () => ({
  obtenerNegocio: mocks.obtenerNegocio,
  crearNegocio: mocks.crearNegocio,
  actualizarNegocio: mocks.actualizarNegocio,
}));

const NEGOCIO = {
  negocioId: "uid-admin",
  nombre: "Centro Norte",
  codigoMaestro: "123456",
};

function renderizarCentro(
  opciones: { negocioId?: string | null } = {},
) {
  const { negocioId = null } = opciones;
  const actualizarNegocioId = vi.fn();
  const usuario: UsuarioTrazys = {
    uid: "uid-admin",
    email: "admin@example.com",
    rol: "ADMIN",
    activo: true,
    clienteId: null,
    negocioId,
  };
  const valor: ValorAutenticacionContexto = {
    estado: { tipo: "autenticado", usuario },
    errorSesion: null,
    registrar: async () => ({ ok: true }),
    iniciarSesion: async () => ({ ok: true }),
    cerrarSesion: async () => undefined,
    recuperarContrasena: async () => ({ ok: true }),
    limpiarErrorSesion: () => undefined,
    actualizarNegocioId,
  };

  render(
    <MemoryRouter initialEntries={["/admin/centro"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <CentroPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );

  return { actualizarNegocioId };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.obtenerServiciosFirebase.mockReturnValue({
    disponible: true,
    db: {},
    auth: {},
    app: {},
    configuracion: {},
  });
  mocks.obtenerNegocio.mockResolvedValue({
    ok: false,
    mensaje: "No se han encontrado los datos del centro.",
  });
  mocks.crearNegocio.mockResolvedValue({ ok: true });
  mocks.actualizarNegocio.mockResolvedValue({ ok: true });
});

describe("CentroPage", () => {
  it("muestra el formulario de creación cuando la cuenta no tiene centro", () => {
    renderizarCentro();

    expect(
      screen.getByRole("heading", { name: "Centro" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Configura tu centro" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
    expect(mocks.obtenerNegocio).not.toHaveBeenCalled();
  });

  it("valida el nombre y el código antes de crear el centro", async () => {
    const usuario = userEvent.setup();
    renderizarCentro();

    await usuario.click(
      screen.getByRole("button", { name: "Crear centro" }),
    );

    expect(
      screen.getByText("Introduce el nombre del centro."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce el código maestro."),
    ).toBeInTheDocument();
    expect(mocks.crearNegocio).not.toHaveBeenCalled();
  });

  it("crea el centro, actualiza el contexto y pasa al formulario de edición", async () => {
    const usuario = userEvent.setup();
    const { actualizarNegocioId } = renderizarCentro();

    await usuario.type(
      screen.getByLabelText("Nombre del centro"),
      "  Mi Centro  ",
    );
    await usuario.type(
      screen.getByLabelText("Código maestro"),
      " 123456 ",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Crear centro" }),
    );

    await waitFor(() => {
      expect(mocks.crearNegocio).toHaveBeenCalledWith(
        {},
        "uid-admin",
        "  Mi Centro  ",
        " 123456 ",
      );
    });
    expect(actualizarNegocioId).toHaveBeenCalledWith("uid-admin");
    expect(
      await screen.findByRole("heading", { name: "Datos del centro" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Centro creado correctamente.",
    );
    expect(screen.getByLabelText("Nombre del centro")).toHaveValue(
      "Mi Centro",
    );
    expect(screen.getByLabelText("Código maestro")).toHaveValue("123456");
    expect(
      screen.getByRole("button", { name: "Guardar cambios" }),
    ).toBeDisabled();
  });

  it("muestra el error del repositorio si no se puede crear el centro", async () => {
    const usuario = userEvent.setup();
    mocks.crearNegocio.mockResolvedValue({
      ok: false,
      mensaje: "El código maestro ya está en uso por otro centro.",
    });
    const { actualizarNegocioId } = renderizarCentro();

    await usuario.type(
      screen.getByLabelText("Nombre del centro"),
      "Mi Centro",
    );
    await usuario.type(
      screen.getByLabelText("Código maestro"),
      "123456",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Crear centro" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El código maestro ya está en uso por otro centro.",
    );
    expect(actualizarNegocioId).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Configura tu centro" }),
    ).toBeInTheDocument();
  });

  it("carga los datos del centro existente", async () => {
    mocks.obtenerNegocio.mockResolvedValue({
      ok: true,
      negocio: NEGOCIO,
    });
    renderizarCentro({ negocioId: "uid-admin" });

    expect(
      await screen.findByRole("heading", { name: "Datos del centro" }),
    ).toBeInTheDocument();
    expect(mocks.obtenerNegocio).toHaveBeenCalledWith(
      {},
      "uid-admin",
    );
    expect(screen.getByLabelText("Nombre del centro")).toHaveValue(
      "Centro Norte",
    );
    expect(screen.getByLabelText("Código maestro")).toHaveValue("123456");
    expect(
      screen.getByRole("button", { name: "Guardar cambios" }),
    ).toBeDisabled();
  });

  it("guarda los cambios del centro existente", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerNegocio.mockResolvedValue({
      ok: true,
      negocio: NEGOCIO,
    });
    renderizarCentro({ negocioId: "uid-admin" });
    await screen.findByDisplayValue("Centro Norte");

    const campoNombre = screen.getByLabelText("Nombre del centro");
    const campoCodigo = screen.getByLabelText("Código maestro");
    await usuario.clear(campoNombre);
    await usuario.type(campoNombre, "Centro Sur");
    await usuario.clear(campoCodigo);
    await usuario.type(campoCodigo, "654321");

    const botonGuardar = screen.getByRole("button", {
      name: "Guardar cambios",
    });
    expect(botonGuardar).toBeEnabled();
    await usuario.click(botonGuardar);

    await waitFor(() => {
      expect(mocks.actualizarNegocio).toHaveBeenCalledWith(
        {},
        "uid-admin",
        "Centro Sur",
        "654321",
        "123456",
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Cambios guardados correctamente.",
    );
    expect(campoNombre).toHaveValue("Centro Sur");
    expect(campoCodigo).toHaveValue("654321");
    expect(
      screen.getByRole("button", { name: "Guardar cambios" }),
    ).toBeDisabled();
  });

  it("muestra el error al guardar y conserva los datos editados", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerNegocio.mockResolvedValue({
      ok: true,
      negocio: NEGOCIO,
    });
    mocks.actualizarNegocio.mockResolvedValue({
      ok: false,
      mensaje: "El código maestro ya está en uso por otro centro.",
    });
    renderizarCentro({ negocioId: "uid-admin" });
    await screen.findByDisplayValue("Centro Norte");

    const campoCodigo = screen.getByLabelText("Código maestro");
    await usuario.clear(campoCodigo);
    await usuario.type(campoCodigo, "654321");
    await usuario.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El código maestro ya está en uso por otro centro.",
    );
    expect(campoCodigo).toHaveValue("654321");
  });

  it("permite reintentar la carga cuando falla", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerNegocio
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar los datos del centro.",
      })
      .mockResolvedValueOnce({ ok: true, negocio: NEGOCIO });
    renderizarCentro({ negocioId: "uid-admin" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar los datos del centro.",
    );
    expect(
      screen.queryByRole("heading", { name: "Datos del centro" }),
    ).not.toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Datos del centro" }),
    ).toBeInTheDocument();
    expect(mocks.obtenerNegocio).toHaveBeenCalledTimes(2);
  });
});
