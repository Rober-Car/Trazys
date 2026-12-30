import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Denuncia } from "../data/models/denuncia";
import type { UsuarioTrazys } from "../data/models/usuario";
import { DenunciasPage } from "../features/admin/DenunciasPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarDenuncias: vi.fn(),
  marcarDenunciaRevisada: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/repositories/denunciaRepository", () => ({
  MENSAJE_CARGAR_DENUNCIAS:
    "No se han podido cargar las denuncias. Inténtalo de nuevo.",
  MENSAJE_REVISAR_DENUNCIA:
    "No se ha podido marcar la denuncia como revisada.",
  listarDenuncias: mocks.listarDenuncias,
  marcarDenunciaRevisada: mocks.marcarDenunciaRevisada,
}));

const DENUNCIA: Denuncia = {
  id: "d1",
  negocioId: "uid-admin",
  denuncianteUid: "uid-1",
  usuarioDenunciadoUid: "uid-admin",
  tipo: "NOTIFICACION",
  referencia: "n1",
  motivo: "OFENSIVO",
  descripcion: "Descripción",
  fecha: new Date(2026, 11, 29, 10, 0).getTime(),
  estado: "PENDIENTE",
};

function renderizar(negocioId: string | null = "uid-admin") {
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
    actualizarNegocioId: () => undefined,
  };
  render(
    <MemoryRouter initialEntries={["/admin/denuncias"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <DenunciasPage />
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
  mocks.listarDenuncias.mockResolvedValue({
    ok: true,
    denuncias: [DENUNCIA],
  });
  mocks.marcarDenunciaRevisada.mockResolvedValue({ ok: true });
});

describe("DenunciasPage", () => {
  it("carga denuncias y las marca como revisadas", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", {
        name: "Contenido ofensivo",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("PENDIENTE")).toBeInTheDocument();
    expect(screen.getByText("n1")).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Marcar como revisada" }),
    );
    await waitFor(() => {
      expect(mocks.marcarDenunciaRevisada).toHaveBeenCalledWith({}, "d1");
    });
    expect(screen.getByText("REVISADA")).toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Denuncia marcada como revisada.",
    );
  });

  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", { name: "Denuncias" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
  });
});
