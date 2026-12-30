import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import type { HorarioNegocio } from "../data/models/horario";
import type { UsuarioTrazys } from "../data/models/usuario";
import { HorarioPage } from "../features/admin/HorarioPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerNegocio: vi.fn(),
  listarActividades: vi.fn(),
  guardarHorarioNegocio: vi.fn(),
  avisarCambioHorarioSiProcede: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/negocioRepository", () => ({
  MENSAJE_GUARDAR_HORARIO:
    "No se ha podido guardar el horario. Inténtalo de nuevo.",
  obtenerNegocio: mocks.obtenerNegocio,
  guardarHorarioNegocio: mocks.guardarHorarioNegocio,
}));

vi.mock("../data/repositories/actividadRepository", () => ({
  MENSAJE_CARGA_ACTIVIDADES:
    "No se han podido cargar las actividades. Inténtalo de nuevo.",
  listarActividades: mocks.listarActividades,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  avisarCambioHorarioSiProcede: mocks.avisarCambioHorarioSiProcede,
}));

const ACTIVIDAD: Actividad = {
  idServicio: 2,
  negocioId: "uid-admin",
  nombre: "CrossFit",
  descripcion: "Entrenamiento",
  activo: true,
  precio: 30,
  permiteCombinarDia: true,
};

const HORARIO: HorarioNegocio = {
  centro: {
    MONDAY: [{ apertura: "09:00", cierre: "21:00" }],
    TUESDAY: [],
  },
  actividades: {},
  excepciones: [],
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
    <MemoryRouter initialEntries={["/admin/centro/horario"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <HorarioPage />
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
  mocks.obtenerNegocio.mockResolvedValue({
    ok: true,
    negocio: {
      negocioId: "uid-admin",
      nombre: "Centro",
      codigoMaestro: "123456",
      logo: "",
      horario: HORARIO,
    },
  });
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [ACTIVIDAD],
  });
  mocks.guardarHorarioNegocio.mockResolvedValue({ ok: true });
  mocks.avisarCambioHorarioSiProcede.mockResolvedValue(undefined);
});

describe("HorarioPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", {
        name: "Horario del centro y actividades",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
  });

  it("carga el horario y guarda los cambios del centro", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Horario del centro" }),
    ).toBeInTheDocument();
    expect(mocks.listarActividades).toHaveBeenCalledWith({}, "uid-admin");

    await usuario.click(
      screen.getByRole("button", { name: "Guardar horario del centro" }),
    );
    await waitFor(() => {
      expect(mocks.guardarHorarioNegocio).toHaveBeenCalledWith(
        {},
        "uid-admin",
        expect.objectContaining({
          centro: {
            MONDAY: [{ apertura: "09:00", cierre: "21:00" }],
          },
        }),
      );
    });
    expect(mocks.avisarCambioHorarioSiProcede).toHaveBeenCalledWith(
      {},
      "uid-admin",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Horario del centro guardado correctamente.",
    );
  });

  it("añade un día especial y una actividad al horario", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByRole("heading", { name: "Días especiales" });

    await usuario.type(
      screen.getByLabelText("Fecha"),
      "2026-12-25",
    );
    await usuario.click(
      screen.getByRole("checkbox", { name: "Cerrado todo el día" }),
    );
    await usuario.click(
      screen.getAllByRole("button", { name: "Añadir día especial" })[0],
    );
    expect(
      await screen.findByText("25/12/2026"),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Lunes" }),
    );
    await usuario.click(screen.getByRole("button", { name: "Añadir" }));
    expect(screen.getAllByText("CrossFit").length).toBeGreaterThanOrEqual(2);
    await usuario.click(
      screen.getByRole("button", {
        name: "Guardar horario de actividades",
      }),
    );
    await waitFor(() => {
      expect(mocks.guardarHorarioNegocio).toHaveBeenLastCalledWith(
        {},
        "uid-admin",
        expect.objectContaining({
          actividades: {
            MONDAY: [{ idServicio: 2, hora: "09:00" }],
          },
        }),
      );
    });
  });

  it("valida tramos solapados antes de guardar", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByRole("heading", { name: "Horario del centro" });
    await usuario.click(
      screen.getAllByRole("button", { name: "Añadir tramo" })[0],
    );
    await usuario.click(
      screen.getByRole("button", { name: "Guardar horario del centro" }),
    );
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent("solaparse");
    expect(mocks.guardarHorarioNegocio).not.toHaveBeenCalled();
  });
});
