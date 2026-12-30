import {
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import type { Cliente } from "../data/models/cliente";
import { formatearFechaLocal } from "../data/models/fecha";
import type { ReservaCliente } from "../data/models/reserva";
import type { Sesion } from "../data/models/sesion";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ReservasPage } from "../features/admin/ReservasPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarActividades: vi.fn(),
  listarSesionesActividad: vi.fn(),
  listarReservasSesion: vi.fn(),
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
  MENSAJE_CARGA_SESIONES:
    "No se han podido cargar las sesiones. Inténtalo de nuevo.",
  listarSesionesActividad: mocks.listarSesionesActividad,
}));

vi.mock("../data/repositories/reservaRepository", () => ({
  MENSAJE_CARGA_RESERVAS:
    "No se han podido cargar las reservas. Inténtalo de nuevo.",
  listarReservasSesion: mocks.listarReservasSesion,
}));

const AHORA = new Date();
const MANANA = new Date(
  AHORA.getFullYear(),
  AHORA.getMonth(),
  AHORA.getDate() + 1,
).getTime();
const AYER = new Date(
  AHORA.getFullYear(),
  AHORA.getMonth(),
  AHORA.getDate() - 1,
).getTime();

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
  permiteCombinarDia: true,
};

function crearSesion(extras: Partial<Sesion> = {}): Sesion {
  return {
    idSesion: 2_000_000_001,
    negocioId: "uid-admin",
    idServicio: ACTIVA.idServicio,
    fecha: MANANA,
    hora: "18:00",
    duracionMinutos: 60,
    capacidad: 10,
    plazasDisponibles: 8,
    horaDesdeReserva: null,
    ...extras,
  };
}

const SESION_MANANA = crearSesion();
const SESION_AYER = crearSesion({
  idSesion: 2_000_000_002,
  fecha: AYER,
  hora: "10:00",
  capacidad: 20,
  plazasDisponibles: 20,
});

function crearCliente(extras: Partial<Cliente> = {}): Cliente {
  return {
    idCliente: 1_000_000_001,
    negocioId: "uid-admin",
    firebaseUid: null,
    nombre: "Ana",
    apellidos: "García",
    dni: "ANA123",
    telefono: "612345678",
    email: "ana@example.com",
    foto: "https://example.com/ana.jpg",
    fechaNacimiento: null,
    fechaRegistro: 1,
    fechaAlta: 1,
    fechaBaja: null,
    estado: "ACTIVO",
    serviciosContratados: [],
    moroso: false,
    deuda: 0,
    fechaEntradaMorosidad: null,
    exentoMorosidad: false,
    fechaInicioActual: null,
    fechaFinActual: null,
    observaciones: null,
    ...extras,
  };
}

const ANA = crearCliente();
const LUIS = crearCliente({
  idCliente: 1_000_000_002,
  nombre: "Luis",
  apellidos: "Pérez",
  telefono: "622345678",
  email: "luis@example.com",
  foto: "",
  moroso: true,
});

function crearReserva(
  cliente: Cliente,
  extras: Partial<ReservaCliente> = {},
): ReservaCliente {
  return {
    idReserva: `${cliente.idCliente}_${SESION_MANANA.idSesion}`,
    negocioId: "uid-admin",
    sesionId: SESION_MANANA.idSesion,
    clienteId: cliente.idCliente,
    fechaReserva: 1000,
    cliente,
    ...extras,
  };
}

function renderizarReservas(
  opciones: { ruta?: string; negocioId?: string | null } = {},
) {
  const { ruta = "/admin/reservas", negocioId = "uid-admin" } = opciones;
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
        <ReservasPage />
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
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [ACTIVA, INACTIVA],
  });
  mocks.listarSesionesActividad.mockResolvedValue({
    ok: true,
    sesiones: [SESION_MANANA, SESION_AYER],
  });
  mocks.listarReservasSesion.mockResolvedValue({
    ok: true,
    reservas: [crearReserva(ANA), crearReserva(LUIS)],
  });
});

describe("ReservasPage", () => {
  it("pide crear el centro cuando la cuenta no tiene negocio", () => {
    renderizarReservas({ negocioId: null });

    expect(
      screen.getByRole("heading", { name: "Reservas" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(mocks.listarActividades).not.toHaveBeenCalled();
  });

  it("carga la sesión y muestra reservas, plazas y enlace a la ficha", async () => {
    renderizarReservas();

    expect(
      await screen.findByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Clientes reservados" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Pérez, Luis" }),
    ).toBeInTheDocument();
    expect(screen.getByText("612345678")).toBeInTheDocument();
    expect(screen.getByText("622345678")).toBeInTheDocument();
    expect(screen.getByText("Moroso")).toBeInTheDocument();
    expect(screen.getByText("8 plazas disponibles")).toBeInTheDocument();
    expect(screen.getByText("2 reservadas")).toBeInTheDocument();
    expect(
      screen.getByText(
        `${formatearFechaLocal(SESION_MANANA.fecha)} · 18:00 · 60 min`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Ver ficha" })[0],
    ).toHaveAttribute(
      "href",
      `/admin/clientes/${ANA.idCliente}/editar`,
    );
    expect(mocks.listarSesionesActividad).toHaveBeenCalledWith(
      {},
      "uid-admin",
      ACTIVA.idServicio,
    );
    expect(mocks.listarReservasSesion).toHaveBeenCalledWith(
      {},
      "uid-admin",
      SESION_MANANA.idSesion,
    );
  });

  it("carga las reservas de la sesión indicada por query", async () => {
    renderizarReservas({
      ruta: `/admin/reservas?servicio=${ACTIVA.idServicio}&sesion=${SESION_AYER.idSesion}`,
    });

    await waitFor(() => {
      expect(mocks.listarReservasSesion).toHaveBeenCalledWith(
        {},
        "uid-admin",
        SESION_AYER.idSesion,
      );
    });
  });

  it("cambia de sesión y consulta sus reservas", async () => {
    const usuario = userEvent.setup();
    renderizarReservas();
    await screen.findByRole("heading", { name: "García, Ana" });

    await usuario.selectOptions(
      screen.getByLabelText("Sesión"),
      String(SESION_AYER.idSesion),
    );

    await waitFor(() => {
      expect(mocks.listarReservasSesion).toHaveBeenLastCalledWith(
        {},
        "uid-admin",
        SESION_AYER.idSesion,
      );
    });
  });

  it("muestra el estado vacío cuando no hay reservas", async () => {
    mocks.listarReservasSesion.mockResolvedValue({
      ok: true,
      reservas: [],
    });
    renderizarReservas();

    expect(
      await screen.findByText("No hay reservas para esta sesión."),
    ).toBeInTheDocument();
    expect(screen.getByText("10 plazas disponibles")).toBeInTheDocument();
  });

  it("muestra el error de reservas y permite reintentar", async () => {
    const usuario = userEvent.setup();
    mocks.listarReservasSesion
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar las reservas. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({
        ok: true,
        reservas: [crearReserva(ANA)],
      });
    renderizarReservas();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar las reservas. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    expect(mocks.listarReservasSesion).toHaveBeenCalledTimes(2);
  });

  it("muestra el estado sin actividades y enlaza a Actividades", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [],
    });
    renderizarReservas();

    expect(
      await screen.findByRole("heading", {
        name: "Todavía no hay actividades",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Actividades" }),
    ).toHaveAttribute("href", "/admin/actividades");
  });

  it("avisa cuando la actividad está de baja y no hay sesiones", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [INACTIVA],
    });
    mocks.listarSesionesActividad.mockResolvedValue({
      ok: true,
      sesiones: [],
    });
    renderizarReservas();

    expect(
      await screen.findByText(/La actividad está de baja/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No hay sesiones programadas para esta actividad."),
    ).toBeInTheDocument();
  });
});
