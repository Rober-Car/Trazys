import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import {
  HorarioActividadesClientePage,
  HorarioCentroClientePage,
} from "../features/cliente/HorarioClientePage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerPerfilCliente: vi.fn(),
  obtenerNegocioPublico: vi.fn(),
  obtenerNombreActividadActiva: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/repositories/perfilClienteRepository", () => ({
  obtenerPerfilCliente: mocks.obtenerPerfilCliente,
}));
vi.mock("../data/repositories/negocioPublicoRepository", () => ({
  obtenerNegocioPublico: mocks.obtenerNegocioPublico,
  obtenerNombreActividadActiva: mocks.obtenerNombreActividadActiva,
}));

function renderizar(componente: React.ReactNode) {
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
    <MemoryRouter>
      <ContextoAutenticacion.Provider value={valor}>
        {componente}
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

const HORARIO = {
  centro: {
    MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
    TUESDAY: [],
  },
  actividades: {
    MONDAY: [{ idServicio: 2, hora: "18:00" }],
  },
  excepciones: [
    {
      fecha: new Date(2030, 0, 1).getTime(),
      tramos: [],
    },
  ],
};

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
    perfil: { vinculado: true, estado: "ACTIVO" },
  });
  mocks.obtenerNegocioPublico.mockResolvedValue({
    ok: true,
    negocio: {
      negocioId: "uid-admin",
      nombre: "Centro",
      logo: "",
      horario: HORARIO,
    },
  });
  mocks.obtenerNombreActividadActiva.mockResolvedValue("CrossFit");
});

describe("HorarioClientePage", () => {
  it("muestra el horario del centro y responde al cambio de día", async () => {
    const usuario = userEvent.setup();
    renderizar(<HorarioCentroClientePage />);
    expect(
      await screen.findByRole("heading", { name: "Horario del centro" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("09:00 - 14:00"),
    ).toBeInTheDocument();
    expect(screen.getByText("Próximos días especiales")).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Martes" }));
    expect(
      screen.getByRole("heading", { name: "Martes" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Cerrado").length).toBeGreaterThanOrEqual(1);
  });

  it("muestra el horario de actividades con nombres resueltos", async () => {
    renderizar(<HorarioActividadesClientePage />);
    expect(
      await screen.findByRole("heading", {
        name: "Horario de actividades",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("CrossFit")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
    expect(mocks.obtenerNombreActividadActiva).toHaveBeenCalledWith(
      {},
      "uid-admin",
      2,
    );
  });

  it("informa cuando el cliente no está activo", async () => {
    mocks.obtenerPerfilCliente.mockResolvedValue({
      ok: true,
      perfil: { vinculado: true, estado: "BAJA" },
    });
    renderizar(<HorarioCentroClientePage />);
    expect(
      await screen.findByRole("heading", { name: "Cuenta no activa" }),
    ).toBeInTheDocument();
  });
});
