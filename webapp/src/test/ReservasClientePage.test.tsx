import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import { inicioDeHoy } from "../data/models/fecha";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ReservasClientePage } from "../features/cliente/ReservasClientePage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerPerfilCliente: vi.fn(),
  listarServiciosContratadosCliente: vi.fn(),
  listarSesionesServicioCliente: vi.fn(),
  listarReservasCliente: vi.fn(),
  reservarSesion: vi.fn(),
  cancelarReservaSesion: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/repositories/perfilClienteRepository", () => ({
  obtenerPerfilCliente: mocks.obtenerPerfilCliente,
}));
vi.mock("../data/repositories/reservaClienteRepository", () => ({
  MENSAJE_CARGA_RESERVA_CLIENTE:
    "No se han podido cargar las reservas. Inténtalo de nuevo.",
  MENSAJE_CANCELAR_CLIENTE:
    "No se ha podido cancelar la reserva. Inténtalo de nuevo.",
  MENSAJE_RESERVAR_CLIENTE:
    "No se ha podido realizar la reserva. Inténtalo de nuevo.",
  listarServiciosContratadosCliente:
    mocks.listarServiciosContratadosCliente,
  listarSesionesServicioCliente: mocks.listarSesionesServicioCliente,
  listarReservasCliente: mocks.listarReservasCliente,
  reservarSesion: mocks.reservarSesion,
  cancelarReservaSesion: mocks.cancelarReservaSesion,
}));

const HOY = inicioDeHoy();
const SESION = {
  idSesion: 200,
  negocioId: "uid-admin",
  idServicio: 2,
  fecha: HOY,
  hora: "18:00",
  duracionMinutos: 60,
  capacidad: 10,
  plazasDisponibles: 3,
  horaDesdeReserva: null,
  asistentes: {},
};
const RESERVA = {
  idReserva: "1_200",
  negocioId: "uid-admin",
  sesionId: 200,
  clienteId: 1,
  fechaReserva: 1,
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
    <MemoryRouter initialEntries={["/cliente/reservas"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <ReservasClientePage />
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
    perfil: {
      vinculado: true,
      estado: "ACTIVO",
      serviciosContratados: [2],
    },
  });
  mocks.listarServiciosContratadosCliente.mockResolvedValue({
    ok: true,
    servicios: [{ idServicio: 2, nombre: "CrossFit", activo: true }],
  });
  mocks.listarSesionesServicioCliente.mockResolvedValue({
    ok: true,
    sesiones: [SESION],
  });
  mocks.listarReservasCliente.mockResolvedValue({
    ok: true,
    reservas: [],
  });
  mocks.reservarSesion.mockResolvedValue({ ok: true });
  mocks.cancelarReservaSesion.mockResolvedValue({ ok: true });
});

describe("ReservasClientePage", () => {
  it("carga las sesiones de hoy y reserva una plaza", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "CrossFit" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 plazas disponibles")).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Reservar" }),
    );

    await waitFor(() => {
      expect(mocks.reservarSesion).toHaveBeenCalledWith({}, 200);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Reserva realizada correctamente.",
    );
  });

  it("cancela una reserva existente con confirmación", async () => {
    const usuario = userEvent.setup();
    mocks.listarReservasCliente.mockResolvedValue({
      ok: true,
      reservas: [RESERVA],
    });
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "CrossFit" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Reservada")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ver asistentes" }),
    ).toHaveAttribute("href", "/cliente/reservas/asistentes/200");

    await usuario.click(
      screen.getByRole("button", { name: "Cancelar reserva" }),
    );
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancelar reserva",
      }),
    );

    await waitFor(() => {
      expect(mocks.cancelarReservaSesion).toHaveBeenCalledWith({}, 200);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Reserva cancelada correctamente.",
    );
  });

  it("muestra estado sin sesiones y sin servicios", async () => {
    mocks.listarSesionesServicioCliente.mockResolvedValue({
      ok: true,
      sesiones: [],
    });
    renderizar();
    expect(
      await screen.findByRole("heading", {
        name: "No hay sesiones para hoy",
      }),
    ).toBeInTheDocument();

    mocks.obtenerPerfilCliente.mockResolvedValue({
      ok: true,
      perfil: {
        vinculado: true,
        estado: "ACTIVO",
        serviciosContratados: [],
      },
    });
    renderizar();
    expect(
      await screen.findByRole("heading", {
        name: "Sin actividades contratadas",
      }),
    ).toBeInTheDocument();
  });
});
