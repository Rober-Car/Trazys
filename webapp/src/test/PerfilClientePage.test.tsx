import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { PerfilCliente } from "../data/models/perfilCliente";
import type { UsuarioTrazys } from "../data/models/usuario";
import { PerfilClientePage } from "../features/cliente/PerfilClientePage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerPerfilCliente: vi.fn(),
  guardarPerfilCliente: vi.fn(),
  actualizarFotoPerfilCliente: vi.fn(),
  subirFotoCliente: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/firebase/fotoCliente", () => ({
  subirFotoCliente: mocks.subirFotoCliente,
}));
vi.mock("../data/repositories/perfilClienteRepository", () => ({
  MENSAJE_CARGA_PERFIL_CLIENTE:
    "No se ha podido cargar tu perfil. Inténtalo de nuevo.",
  MENSAJE_FOTO_PERFIL_CLIENTE:
    "No se ha podido guardar la foto de perfil. Inténtalo de nuevo.",
  MENSAJE_GUARDAR_PERFIL_CLIENTE:
    "No se han podido guardar los cambios del perfil. Inténtalo de nuevo.",
  obtenerPerfilCliente: mocks.obtenerPerfilCliente,
  guardarPerfilCliente: mocks.guardarPerfilCliente,
  actualizarFotoPerfilCliente: mocks.actualizarFotoPerfilCliente,
}));

const VINCULADO: PerfilCliente = {
  vinculado: true,
  idCliente: 1,
  negocioId: "uid-admin",
  firebaseUid: "uid-1",
  nombre: "Ana",
  apellidos: "García",
  dni: "ANA123",
  telefono: "612345678",
  email: "ana@example.com",
  foto: "",
  fechaNacimiento: new Date(1990, 4, 10).getTime(),
  fechaRegistro: 1,
  fechaAlta: 1,
  fechaBaja: null,
  estado: "ACTIVO",
  serviciosContratados: [2],
  fechaInicioActual: null,
  fechaFinActual: null,
};

function renderizar() {
  const usuario: UsuarioTrazys = {
    uid: "uid-1",
    email: "ana@example.com",
    rol: "CLIENTE",
    activo: true,
    clienteId: 1,
    negocioId: "uid-admin",
  };
  const valor: ValorAutenticacionContexto = {
    estado: { tipo: "autenticado", usuario },
    errorSesion: null,
    registrar: async () => ({ ok: true }),
    iniciarSesion: async () => ({ ok: true }),
    cerrarSesion: async () => undefined,
    recuperarContrasena: async () => ({ ok: true }),
    limpiarErrorSesion: () => undefined,
    actualizarNegocioId: () => undefined,
  };
  render(
    <MemoryRouter initialEntries={["/cliente/perfil"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <PerfilClientePage />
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
  mocks.obtenerPerfilCliente.mockResolvedValue({
    ok: true,
    perfil: VINCULADO,
  });
  mocks.guardarPerfilCliente.mockResolvedValue({ ok: true });
  mocks.actualizarFotoPerfilCliente.mockResolvedValue({ ok: true });
  mocks.subirFotoCliente.mockResolvedValue({
    ok: true,
    url: "https://example.com/foto.jpg?rev=1",
  });
});

describe("PerfilClientePage", () => {
  it("carga el perfil vinculado, bloquea el DNI y guarda cambios", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Ana García" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("DNI")).toBeDisabled();
    expect(screen.getByLabelText("DNI")).toHaveValue("ANA123");

    await usuario.clear(screen.getByLabelText("Nombre"));
    await usuario.type(screen.getByLabelText("Nombre"), "Ana María");
    await usuario.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    await waitFor(() => {
      expect(mocks.guardarPerfilCliente).toHaveBeenCalledWith(
        {},
        "uid-1",
        1,
        true,
        {
          nombre: "Ana María",
          apellidos: "García",
          dni: "ANA123",
          telefono: "612345678",
          email: "ana@example.com",
          fechaNacimiento: new Date(1990, 4, 10).getTime(),
        },
        "",
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Datos personales guardados correctamente.",
    );
  });

  it("sube y guarda la foto de perfil", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByRole("heading", { name: "Ana García" });
    const archivo = new File(["foto"], "foto.jpg", {
      type: "image/jpeg",
    });
    await usuario.upload(
      screen.getByLabelText("Seleccionar foto de perfil"),
      archivo,
    );
    await usuario.click(
      screen.getByRole("button", { name: "Subir foto" }),
    );
    await waitFor(() => {
      expect(mocks.subirFotoCliente).toHaveBeenCalledWith(
        {},
        1,
        archivo,
      );
      expect(mocks.actualizarFotoPerfilCliente).toHaveBeenCalledWith(
        {},
        1,
        "https://example.com/foto.jpg?rev=1",
      );
    });
  });

  it("permite editar el DNI de un perfil pendiente y guarda con merge", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerPerfilCliente.mockResolvedValue({
      ok: true,
      perfil: {
        ...VINCULADO,
        vinculado: false,
        idCliente: null,
        estado: null,
        dni: "PEND1",
      },
    });
    renderizar();
    await screen.findByRole("heading", { name: "Ana García" });
    expect(screen.getByText("Sin vincular")).toBeInTheDocument();
    expect(screen.getByLabelText("DNI")).not.toBeDisabled();

    await usuario.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );
    await waitFor(() => {
      expect(mocks.guardarPerfilCliente).toHaveBeenCalledWith(
        {},
        "uid-1",
        1,
        false,
        expect.objectContaining({ dni: "PEND1" }),
        "",
      );
    });
  });
});
