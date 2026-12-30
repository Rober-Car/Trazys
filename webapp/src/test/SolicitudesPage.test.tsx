import {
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
import type { Cliente } from "../data/models/cliente";
import type { SolicitudBaja } from "../data/models/solicitud";
import type { UsuarioTrazys } from "../data/models/usuario";
import { SolicitudesPage } from "../features/admin/SolicitudesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarSolicitudes: vi.fn(),
  listarClientes: vi.fn(),
  aceptarSolicitud: vi.fn(),
  rechazarSolicitud: vi.fn(),
  eliminarSolicitud: vi.fn(),
  generarAvisosSolicitudesPendientes: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/clienteRepository", () => ({
  MENSAJE_CARGA_CLIENTES:
    "No se han podido cargar los clientes. Inténtalo de nuevo.",
  listarClientes: mocks.listarClientes,
}));

vi.mock("../data/repositories/solicitudRepository", () => ({
  MENSAJE_ACEPTAR_SOLICITUD:
    "No se ha podido aceptar la solicitud. Inténtalo de nuevo.",
  MENSAJE_CARGA_SOLICITUDES:
    "No se han podido cargar las solicitudes. Inténtalo de nuevo.",
  MENSAJE_ELIMINAR_SOLICITUD:
    "No se ha podido eliminar la solicitud. Inténtalo de nuevo.",
  MENSAJE_RECHAZAR_SOLICITUD:
    "No se ha podido rechazar la solicitud. Inténtalo de nuevo.",
  listarSolicitudes: mocks.listarSolicitudes,
  aceptarSolicitud: mocks.aceptarSolicitud,
  rechazarSolicitud: mocks.rechazarSolicitud,
  eliminarSolicitud: mocks.eliminarSolicitud,
  generarAvisosSolicitudesPendientes:
    mocks.generarAvisosSolicitudesPendientes,
}));

function cliente(extras: Partial<Cliente> = {}): Cliente {
  return {
    idCliente: 1,
    negocioId: "uid-admin",
    firebaseUid: "uid-1",
    nombre: "Ana",
    apellidos: "García",
    dni: "ANA123",
    telefono: "612345678",
    email: "ana@example.com",
    foto: "",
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

const ANA = cliente();
const LUIS = cliente({
  idCliente: 2,
  firebaseUid: "uid-2",
  nombre: "Luis",
  apellidos: "Pérez",
  dni: "LUIS1",
  telefono: "622345678",
});

const PENDIENTE: SolicitudBaja = {
  idSolicitud: "baja_1_100",
  negocioId: "uid-admin",
  idCliente: 1,
  firebaseUid: "uid-1",
  fechaSolicitud: new Date(2026, 11, 29, 10, 0).getTime(),
  estado: "PENDIENTE",
  fechaResolucion: null,
  resueltaPor: null,
  motivo: "Fin de contrato",
};

const RESUELTA: SolicitudBaja = {
  idSolicitud: "baja_2_200",
  negocioId: "uid-admin",
  idCliente: 2,
  firebaseUid: "uid-2",
  fechaSolicitud: new Date(2026, 11, 28, 10, 0).getTime(),
  estado: "ACEPTADA",
  fechaResolucion: new Date(2026, 11, 28, 12, 0).getTime(),
  resueltaPor: "uid-admin",
  motivo: null,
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
    <MemoryRouter initialEntries={["/admin/solicitudes"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <SolicitudesPage />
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
  mocks.listarSolicitudes.mockResolvedValue({
    ok: true,
    solicitudes: [PENDIENTE, RESUELTA],
  });
  mocks.listarClientes.mockResolvedValue({
    ok: true,
    clientes: [ANA, LUIS],
  });
  mocks.aceptarSolicitud.mockResolvedValue({ ok: true });
  mocks.rechazarSolicitud.mockResolvedValue({ ok: true });
  mocks.eliminarSolicitud.mockResolvedValue({ ok: true });
  mocks.generarAvisosSolicitudesPendientes.mockResolvedValue(
    undefined,
  );
});

describe("SolicitudesPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", { name: "Solicitudes de baja" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(mocks.listarSolicitudes).not.toHaveBeenCalled();
  });

  it("carga solicitudes, clientes y permite buscar", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Pérez, Luis" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Pendiente")).toBeInTheDocument();
    expect(screen.getByText("Aceptada")).toBeInTheDocument();
    expect(screen.getByText("Fin de contrato")).toBeInTheDocument();

    await usuario.type(screen.getByLabelText("Buscar"), "luis");
    expect(
      screen.getByRole("heading", { name: "Pérez, Luis" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "García, Ana" }),
    ).not.toBeInTheDocument();
  });

  it("acepta una baja con confirmación y actualiza el estado", async () => {
    const usuario = userEvent.setup();
    mocks.listarSolicitudes.mockResolvedValue({
      ok: true,
      solicitudes: [PENDIENTE],
    });
    renderizar();
    await screen.findByRole("heading", { name: "García, Ana" });

    await usuario.click(
      screen.getByRole("button", { name: "Aceptar baja" }),
    );
    const dialogo = screen.getByRole("dialog");
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Aceptar baja" }),
    );

    await waitFor(() => {
      expect(mocks.aceptarSolicitud).toHaveBeenCalledWith(
        {},
        "uid-admin",
        PENDIENTE,
        "uid-admin",
        expect.any(Number),
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha aceptado la baja de «García, Ana».",
    );
    expect(screen.queryByRole("button", { name: "Aceptar baja" })).not.toBeInTheDocument();
    expect(screen.getByText("Aceptada")).toBeInTheDocument();
  });

  it("rechaza una solicitud pendiente", async () => {
    const usuario = userEvent.setup();
    mocks.listarSolicitudes.mockResolvedValue({
      ok: true,
      solicitudes: [PENDIENTE],
    });
    renderizar();
    await screen.findByRole("heading", { name: "García, Ana" });

    await usuario.click(screen.getByRole("button", { name: "Rechazar" }));
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Rechazar",
      }),
    );

    await waitFor(() => {
      expect(mocks.rechazarSolicitud).toHaveBeenCalledWith(
        {},
        "uid-admin",
        PENDIENTE,
        "uid-admin",
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha rechazado la solicitud de «García, Ana».",
    );
    expect(screen.getByText("Rechazada")).toBeInTheDocument();
  });

  it("elimina del historial una solicitud resuelta", async () => {
    const usuario = userEvent.setup();
    mocks.listarSolicitudes.mockResolvedValue({
      ok: true,
      solicitudes: [RESUELTA],
    });
    renderizar();
    await screen.findByRole("heading", { name: "Pérez, Luis" });

    await usuario.click(
      screen.getByRole("button", { name: "Eliminar del historial" }),
    );
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.eliminarSolicitud).toHaveBeenCalledWith(
        {},
        "baja_2_200",
      );
    });
    expect(
      await screen.findByText("No hay solicitudes de baja"),
    ).toBeInTheDocument();
  });

  it("muestra error y reintento", async () => {
    const usuario = userEvent.setup();
    mocks.listarSolicitudes
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar las solicitudes. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({ ok: true, solicitudes: [] });
    renderizar();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar las solicitudes. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );
    expect(
      await screen.findByText("No hay solicitudes de baja"),
    ).toBeInTheDocument();
  });
});
