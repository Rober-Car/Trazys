import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import {
  formatearFechaInput,
  formatearFechaLocal,
  inicioDeHoy,
} from "../data/models/fecha";
import {
  DIAS_SEMANA,
  type DiaSemana,
  type Sesion,
} from "../data/models/sesion";
import type { UsuarioTrazys } from "../data/models/usuario";
import { SesionesPage } from "../features/admin/SesionesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarActividades: vi.fn(),
  listarSesionesActividad: vi.fn(),
  generarSesionesActividad: vi.fn(),
  actualizarSesion: vi.fn(),
  contarReservasSesion: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/actividadRepository", () => ({
  MENSAJE_CARGA_ACTIVIDADES:
    "No se han podido cargar las actividades. Inténtalo de nuevo.",
  listarActividades: mocks.listarActividades,
}));

vi.mock("../data/repositories/sesionRepository", () => ({
  MENSAJE_ACTUALIZAR_SESION:
    "No se han podido guardar los cambios de la sesión. Inténtalo de nuevo.",
  MENSAJE_CARGA_SESIONES:
    "No se han podido cargar las sesiones. Inténtalo de nuevo.",
  MENSAJE_GENERAR_SESIONES:
    "No se han podido generar las sesiones. Inténtalo de nuevo.",
  listarSesionesActividad: mocks.listarSesionesActividad,
  generarSesionesActividad: mocks.generarSesionesActividad,
  actualizarSesion: mocks.actualizarSesion,
  contarReservasSesion: mocks.contarReservasSesion,
}));

const ahora = new Date();
const HOY = inicioDeHoy(ahora);
const AYER = new Date(
  ahora.getFullYear(),
  ahora.getMonth(),
  ahora.getDate() - 1,
).getTime();
const MANANA = new Date(
  ahora.getFullYear(),
  ahora.getMonth(),
  ahora.getDate() + 1,
).getTime();
const DIA_HOY = new Date(HOY).getDay() as DiaSemana;
const NOMBRE_DIA =
  DIAS_SEMANA.find(({ dia }) => dia === DIA_HOY)?.nombre ?? "Lunes";
const FECHA_HOY_INPUT = formatearFechaInput(HOY);

const ACTIVA: Actividad = {
  idServicio: 2_000_000_001,
  negocioId: "uid-admin",
  nombre: "CrossFit",
  descripcion: "Entrenamiento funcional",
  activo: true,
  precio: 30,
  permiteCombinarDia: true,
};

const INACTIVA: Actividad = {
  idServicio: 2_000_000_002,
  negocioId: "uid-admin",
  nombre: "Pilates",
  descripcion: "Trabajo de core",
  activo: false,
  precio: 12.5,
  permiteCombinarDia: false,
};

function crearSesion(extras: Partial<Sesion> = {}): Sesion {
  return {
    idSesion: 1_000_000_001,
    negocioId: "uid-admin",
    idServicio: ACTIVA.idServicio,
    fecha: MANANA,
    hora: "18:00",
    duracionMinutos: 60,
    capacidad: 20,
    plazasDisponibles: 15,
    horaDesdeReserva: "09:00",
    ...extras,
  };
}

const SESION_MANANA = crearSesion();
const SESION_AYER = crearSesion({
  idSesion: 1_000_000_000,
  fecha: AYER,
  hora: "10:00",
  plazasDisponibles: 20,
  horaDesdeReserva: null,
});
const SESION_HOY = crearSesion({
  idSesion: 1_000_000_002,
  fecha: HOY,
  plazasDisponibles: 20,
});

function renderizarSesiones(
  opciones: { ruta?: string; negocioId?: string | null } = {},
) {
  const { ruta = "/admin/sesiones", negocioId = "uid-admin" } = opciones;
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
    <MemoryRouter initialEntries={[ruta]}>
      <ContextoAutenticacion.Provider value={valor}>
        <SesionesPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

function regionProgramar() {
  return screen.getByRole("region", { name: "Programar sesiones" });
}

function regionEditar() {
  return screen.getByRole("region", { name: "Editar sesión" });
}

async function completarProgramacionHoy(usuario: ReturnType<typeof userEvent.setup>) {
  const region = regionProgramar();
  fireEvent.change(within(region).getByLabelText("Fecha desde"), {
    target: { value: FECHA_HOY_INPUT },
  });
  fireEvent.change(within(region).getByLabelText("Fecha hasta"), {
    target: { value: FECHA_HOY_INPUT },
  });
  await usuario.click(within(region).getByRole("checkbox", { name: NOMBRE_DIA }));
  fireEvent.change(
    within(region).getByLabelText("Apertura de reservas (opcional)"),
    { target: { value: "09:00" } },
  );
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
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [ACTIVA],
  });
  mocks.listarSesionesActividad.mockResolvedValue({
    ok: true,
    sesiones: [],
  });
  mocks.generarSesionesActividad.mockResolvedValue({
    ok: true,
    sesiones: [],
  });
  mocks.actualizarSesion.mockResolvedValue({ ok: true });
  mocks.contarReservasSesion.mockResolvedValue(0);
});

describe("SesionesPage", () => {
  it("pide crear el centro cuando la cuenta no tiene negocio", () => {
    renderizarSesiones({ negocioId: null });

    expect(
      screen.getByRole("heading", { name: "Sesiones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(mocks.listarActividades).not.toHaveBeenCalled();
  });

  it("carga actividades y sesiones de la primera actividad", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [ACTIVA, INACTIVA],
    });
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_MANANA],
    });
    renderizarSesiones();

    expect(
      await screen.findByRole("heading", {
        name: `${formatearFechaLocal(MANANA)} · 18:00`,
      }),
    ).toBeInTheDocument();
    expect(mocks.listarSesionesActividad).toHaveBeenCalledWith(
      {},
      "uid-admin",
      ACTIVA.idServicio,
    );
    expect(screen.getByLabelText("Actividad")).toHaveValue(
      String(ACTIVA.idServicio),
    );
    expect(
      screen.getByText("Plazas: 15/20 · Apertura 09:00"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ver / editar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ver reservas" }),
    ).toHaveAttribute(
      "href",
      `/admin/reservas?servicio=${ACTIVA.idServicio}&sesion=${SESION_MANANA.idSesion}`,
    );
    expect(
      screen.getByRole("heading", { name: "Programar sesiones" }),
    ).toBeInTheDocument();
  });

  it("muestra una actividad de baja sin permitir programar ni editar", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [ACTIVA, INACTIVA],
    });
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [crearSesion({ idServicio: INACTIVA.idServicio })],
    });
    renderizarSesiones({
      ruta: `/admin/sesiones?servicio=${INACTIVA.idServicio}`,
    });

    expect(
      await screen.findByRole("heading", {
        name: `${formatearFechaLocal(MANANA)} · 18:00`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Actividad")).toHaveValue(
      String(INACTIVA.idServicio),
    );
    expect(
      screen.getByText(/La actividad está de baja/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Programar sesiones" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ver / editar" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ver reservas" }),
    ).toHaveAttribute(
      "href",
      `/admin/reservas?servicio=${INACTIVA.idServicio}&sesion=${SESION_MANANA.idSesion}`,
    );
    expect(
      screen.getByText("Actividad de baja: edición no disponible."),
    ).toBeInTheDocument();
  });

  it("permite seleccionar otra actividad y reflecta su estado", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [ACTIVA, INACTIVA],
    });
    mocks.listarSesionesActividad.mockImplementation(
      async (_db: unknown, _negocio: string, idServicio: number) => ({
        ok: true,
        sesiones: [crearSesion({ idServicio })],
      }),
    );
    renderizarSesiones();
    await screen.findByRole("heading", {
      name: `${formatearFechaLocal(MANANA)} · 18:00`,
    });

    await usuario.selectOptions(
      screen.getByLabelText("Actividad"),
      String(INACTIVA.idServicio),
    );

    expect(
      await screen.findByText(/La actividad está de baja/),
    ).toBeInTheDocument();
    expect(mocks.listarSesionesActividad).toHaveBeenCalledWith(
      {},
      "uid-admin",
      INACTIVA.idServicio,
    );
    expect(
      screen.queryByRole("heading", { name: "Programar sesiones" }),
    ).not.toBeInTheDocument();
  });

  it("muestra un aviso cuando no hay actividades", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [],
    });
    renderizarSesiones();

    expect(
      await screen.findByRole("heading", { name: "Todavía no hay actividades" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Actividades" }),
    ).toHaveAttribute("href", "/admin/actividades");
    expect(mocks.listarSesionesActividad).not.toHaveBeenCalled();
  });

  it("valida el formulario de generación antes de llamar al repositorio", async () => {
    const usuario = userEvent.setup();
    renderizarSesiones();
    await screen.findByRole("heading", { name: "Programar sesiones" });

    await usuario.click(
      within(regionProgramar()).getByRole("button", {
        name: "Generar sesiones",
      }),
    );

    const region = regionProgramar();
    expect(
      within(region).getByText("La fecha desde es obligatoria."),
    ).toBeInTheDocument();
    expect(
      within(region).getByText("La fecha hasta es obligatoria."),
    ).toBeInTheDocument();
    expect(
      within(region).getByText("Selecciona al menos un día."),
    ).toBeInTheDocument();
    expect(mocks.generarSesionesActividad).not.toHaveBeenCalled();
  });

  it("genera sesiones y conserva las sesiones pasadas", async () => {
    const usuario = userEvent.setup();
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_AYER, SESION_MANANA],
    });
    mocks.generarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_HOY],
    });
    renderizarSesiones();
    await screen.findByRole("heading", {
      name: `${formatearFechaLocal(MANANA)} · 18:00`,
    });

    await completarProgramacionHoy(usuario);
    await usuario.click(
      within(regionProgramar()).getByRole("button", {
        name: "Generar sesiones",
      }),
    );

    await waitFor(() => {
      expect(mocks.generarSesionesActividad).toHaveBeenCalledWith(
        {},
        "uid-admin",
        ACTIVA,
        {
          desde: HOY,
          hasta: HOY,
          horariosPorDia: { [DIA_HOY]: "18:00" },
          aperturaReserva: "09:00",
          duracion: "60",
          capacidad: "20",
        },
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se han generado 1 sesión correctamente.",
    );
    expect(
      screen.getByRole("heading", {
        name: `${formatearFechaLocal(HOY)} · 18:00`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: `${formatearFechaLocal(AYER)} · 10:00`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: `${formatearFechaLocal(MANANA)} · 18:00`,
      }),
    ).not.toBeInTheDocument();
  });

  it("muestra el error de generación y conserva el formulario", async () => {
    const usuario = userEvent.setup();
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_MANANA],
    });
    mocks.generarSesionesActividad.mockResolvedValue({
      ok: false,
      mensaje: "No se han podido generar las sesiones. Inténtalo de nuevo.",
    });
    renderizarSesiones();
    await screen.findByRole("heading", {
      name: `${formatearFechaLocal(MANANA)} · 18:00`,
    });

    await completarProgramacionHoy(usuario);
    await usuario.click(
      within(regionProgramar()).getByRole("button", {
        name: "Generar sesiones",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido generar las sesiones. Inténtalo de nuevo.",
    );
    expect(
      within(regionProgramar()).getByLabelText("Fecha desde"),
    ).toHaveValue(FECHA_HOY_INPUT);
    await waitFor(() => {
      expect(mocks.listarSesionesActividad).toHaveBeenCalledTimes(2);
    });
  });

  it("edita una sesión con el conteo real de reservas y actualiza las plazas", async () => {
    const usuario = userEvent.setup();
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_MANANA],
    });
    mocks.contarReservasSesion.mockResolvedValue(2);
    mocks.actualizarSesion.mockResolvedValue({
      ok: true,
      sesion: {
        ...SESION_MANANA,
        hora: "19:30",
        capacidad: 10,
        plazasDisponibles: 8,
        horaDesdeReserva: null,
      },
      inscritos: 2,
    });
    renderizarSesiones();
    await screen.findByRole("heading", {
      name: `${formatearFechaLocal(MANANA)} · 18:00`,
    });

    await usuario.click(
      screen.getByRole("button", { name: "Ver / editar" }),
    );
    expect(
      await screen.findByText("Reservas activas: 2 · Plazas disponibles: 18"),
    ).toBeInTheDocument();

    const region = regionEditar();
    expect(within(region).getByLabelText("Fecha")).toHaveValue(
      formatearFechaInput(MANANA),
    );
    expect(within(region).getByLabelText("Hora")).toHaveValue("18:00");
    expect(
      within(region).getByLabelText("Apertura de reservas (opcional)"),
    ).toHaveValue("09:00");
    fireEvent.change(within(region).getByLabelText("Hora"), {
      target: { value: "19:30" },
    });
    fireEvent.change(
      within(region).getByLabelText("Apertura de reservas (opcional)"),
      { target: { value: "" } },
    );
    const capacidad = within(region).getByLabelText("Capacidad");
    await usuario.clear(capacidad);
    await usuario.type(capacidad, "10");
    expect(
      within(region).getByText("Reservas activas: 2 · Plazas disponibles: 8"),
    ).toBeInTheDocument();
    await usuario.click(
      within(region).getByRole("button", { name: "Guardar cambios" }),
    );

    await waitFor(() => {
      expect(mocks.actualizarSesion).toHaveBeenCalledWith(
        {},
        "uid-admin",
        SESION_MANANA,
        {
          fecha: MANANA,
          hora: "19:30",
          duracionMinutos: 60,
          capacidad: 10,
          horaDesdeReserva: null,
        },
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Sesión actualizada correctamente.",
    );
    expect(
      screen.getByRole("heading", {
        name: `${formatearFechaLocal(MANANA)} · 19:30`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Plazas: 8/10 · Abierta desde el inicio")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Editar sesión" }),
    ).not.toBeInTheDocument();
  });

  it("valida el formulario de edición antes de guardar", async () => {
    const usuario = userEvent.setup();
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [SESION_MANANA],
    });
    renderizarSesiones();
    await screen.findByRole("heading", {
      name: `${formatearFechaLocal(MANANA)} · 18:00`,
    });
    await usuario.click(
      screen.getByRole("button", { name: "Ver / editar" }),
    );

    const region = regionEditar();
    fireEvent.change(within(region).getByLabelText("Hora"), {
      target: { value: "" },
    });
    await usuario.clear(within(region).getByLabelText("Duración (min)"));
    await usuario.clear(within(region).getByLabelText("Capacidad"));
    await usuario.click(
      within(region).getByRole("button", { name: "Guardar cambios" }),
    );

    expect(
      within(region).getByText("Introduce una hora válida (HH:mm)."),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        "La duración debe ser un número entero mayor que 0.",
      ),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        "La capacidad debe ser un número entero mayor que 0.",
      ),
    ).toBeInTheDocument();
    expect(mocks.actualizarSesion).not.toHaveBeenCalled();
  });

  it("permite reintentar la carga de sesiones cuando falla", async () => {
    const usuario = userEvent.setup();
    mocks.listarSesionesActividad
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar las sesiones. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({
        ok: true,
        sesiones: [SESION_MANANA],
      });
    renderizarSesiones();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar las sesiones. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: `${formatearFechaLocal(MANANA)} · 18:00`,
      }),
    ).toBeInTheDocument();
    expect(mocks.listarSesionesActividad).toHaveBeenCalledTimes(2);
  });
});
