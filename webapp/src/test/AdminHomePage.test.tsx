import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import type { Cliente } from "../data/models/cliente";
import { inicioDeHoy } from "../data/models/fecha";
import type { Gasto } from "../data/models/gasto";
import type { Movimiento } from "../data/models/movimiento";
import type { NotificacionAdmin } from "../data/models/notificacion";
import type { Sesion } from "../data/models/sesion";
import type { SolicitudBaja } from "../data/models/solicitud";
import type { UsuarioTrazys } from "../data/models/usuario";
import { AdminHomePage } from "../features/admin/AdminHomePage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarClientes: vi.fn(),
  listarActividades: vi.fn(),
  listarSesionesActividad: vi.fn(),
  listarMovimientos: vi.fn(),
  listarGastos: vi.fn(),
  listarSolicitudes: vi.fn(),
  listarNotificaciones: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/clienteRepository", () => ({
  listarClientes: mocks.listarClientes,
}));

vi.mock("../data/repositories/actividadRepository", () => ({
  listarActividades: mocks.listarActividades,
}));

vi.mock("../data/repositories/sesionRepository", () => ({
  listarSesionesActividad: mocks.listarSesionesActividad,
}));

vi.mock("../data/repositories/movimientoRepository", () => ({
  listarMovimientos: mocks.listarMovimientos,
}));

vi.mock("../data/repositories/gastoRepository", () => ({
  listarGastos: mocks.listarGastos,
}));

vi.mock("../data/repositories/solicitudRepository", () => ({
  listarSolicitudes: mocks.listarSolicitudes,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  listarNotificaciones: mocks.listarNotificaciones,
}));

const NEGOCIO_ID = "uid-admin";

function crearCliente(
  idCliente: number,
  nombre: string,
  apellidos: string,
  moroso: boolean,
): Cliente {
  return {
    idCliente,
    negocioId: NEGOCIO_ID,
    firebaseUid: null,
    nombre,
    apellidos,
    dni: `0000000${idCliente}T`,
    telefono: "600000000",
    email: `${nombre.toLowerCase()}@example.com`,
    foto: "",
    fechaNacimiento: null,
    fechaRegistro: null,
    fechaAlta: null,
    fechaBaja: null,
    estado: "ACTIVO",
    serviciosContratados: [],
    moroso,
    deuda: moroso ? 30 : 0,
    fechaEntradaMorosidad: null,
    exentoMorosidad: false,
    fechaInicioActual: null,
    fechaFinActual: null,
    observaciones: null,
  };
}

const ACTIVIDAD: Actividad = {
  idServicio: 2_000_000_001,
  negocioId: NEGOCIO_ID,
  nombre: "CrossFit",
  descripcion: "",
  activo: true,
  precio: 30,
  permiteCombinarDia: true,
};

const CLIENTES = [
  crearCliente(1, "Ana", "Pérez", true),
  crearCliente(2, "Luis", "García", false),
];

function renderizarPanel() {
  const usuario: UsuarioTrazys = {
    uid: NEGOCIO_ID,
    email: "admin@example.com",
    rol: "ADMIN",
    activo: true,
    clienteId: null,
    negocioId: NEGOCIO_ID,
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
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <AdminHomePage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  const ahora = Date.now();
  const futuro = inicioDeHoy() + 24 * 60 * 60 * 1000;
  const sesion: Sesion = {
    idSesion: 2_000_000_010,
    negocioId: NEGOCIO_ID,
    idServicio: ACTIVIDAD.idServicio,
    fecha: futuro,
    hora: "18:00",
    duracionMinutos: 60,
    capacidad: 10,
    plazasDisponibles: 4,
    horaDesdeReserva: null,
  };
  const movimiento: Movimiento = {
    idMovimiento: 2_000_000_020,
    negocioId: NEGOCIO_ID,
    idCliente: 1,
    nombreCliente: "Ana",
    apellidosCliente: "Pérez",
    dniCliente: "00000001T",
    servicios: [ACTIVIDAD.idServicio],
    fechaInicio: ahora,
    fechaFin: ahora + 30 * 24 * 60 * 60 * 1000,
    fechaRegistro: ahora,
    precioFinal: 30,
    estado: "PAGADO",
    fechaPago: ahora,
    metodoPago: "EFECTIVO",
    observaciones: null,
  };
  const gasto: Gasto = {
    idGasto: 1_500_000_001,
    negocioId: NEGOCIO_ID,
    concepto: "Limpieza",
    importe: 40,
    fecha: ahora - 1000,
    observaciones: null,
  };
  const solicitud: SolicitudBaja = {
    idSolicitud: "solicitud-1",
    negocioId: NEGOCIO_ID,
    idCliente: 1,
    firebaseUid: null,
    fechaSolicitud: ahora,
    estado: "PENDIENTE",
    fechaResolucion: null,
    resueltaPor: null,
    motivo: null,
  };
  const notificacion: NotificacionAdmin = {
    id: "notif-1",
    titulo: "Mantenimiento",
    mensaje: "Aviso del centro",
    tipo: "MANUAL",
    origen: "MANUAL",
    modoDestino: "TODOS",
    idsClientes: [],
    clienteId: null,
    fechaCreacion: ahora,
    fechaEnvio: ahora,
    programada: false,
    fechaProgramada: null,
    estado: "ENVIADA",
  };

  mocks.obtenerServiciosFirebase.mockReturnValue({
    disponible: true,
    db: {},
    auth: {},
    storage: {},
    app: {},
    configuracion: {},
  });
  mocks.listarClientes.mockResolvedValue({
    ok: true,
    clientes: CLIENTES,
  });
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [ACTIVIDAD],
  });
  mocks.listarSesionesActividad.mockResolvedValue({
    ok: true,
    sesiones: [sesion],
  });
  mocks.listarMovimientos.mockResolvedValue({
    ok: true,
    movimientos: [movimiento],
  });
  mocks.listarGastos.mockResolvedValue({
    ok: true,
    gastos: [gasto],
  });
  mocks.listarSolicitudes.mockResolvedValue({
    ok: true,
    solicitudes: [solicitud],
  });
  mocks.listarNotificaciones.mockResolvedValue({
    ok: true,
    notificaciones: [notificacion],
  });
});

describe("AdminHomePage", () => {
  it("muestra únicamente los dos KPIs y los cuatro bloques solicitados", async () => {
    renderizarPanel();

    expect(await screen.findByText("CrossFit")).toBeInTheDocument();

    const kpiActivos = screen
      .getByText("Clientes activos")
      .closest("article");
    const kpiMorosos = screen
      .getByText("Clientes morosos")
      .closest("article");
    expect(kpiActivos).not.toBeNull();
    expect(kpiMorosos).not.toBeNull();
    expect(within(kpiActivos as HTMLElement).getByText("2")).toBeInTheDocument();
    expect(within(kpiMorosos as HTMLElement).getByText("1")).toBeInTheDocument();

    for (const titulo of [
      "Próximas sesiones",
      "Solicitudes pendientes",
      "Notificaciones recientes",
      "Actividad reciente",
    ]) {
      expect(
        screen.getByRole("heading", { level: 2, name: titulo }),
      ).toBeInTheDocument();
    }

    for (const eliminado of [
      "Sesiones de hoy",
      "Reservas pendientes",
      "Ingresos del mes",
      "Últimas reservas",
      "Estado de Trazys Access",
      "Accesos rápidos",
    ]) {
      expect(screen.queryByText(eliminado)).not.toBeInTheDocument();
    }
  });

  it("muestra los datos reales y conserva los enlaces de cada bloque", async () => {
    renderizarPanel();

    expect(await screen.findByText("CrossFit")).toBeInTheDocument();
    expect(screen.getByText("Pérez, Ana")).toBeInTheDocument();
    expect(screen.getByText("Mantenimiento")).toBeInTheDocument();
    expect(screen.getByText("Cobro de Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText("Gasto: Limpieza")).toBeInTheDocument();

    const panelSesiones = screen
      .getByRole("heading", { level: 2, name: "Próximas sesiones" })
      .closest("section");
    const panelSolicitudes = screen
      .getByRole("heading", { level: 2, name: "Solicitudes pendientes" })
      .closest("section");
    const panelNotificaciones = screen
      .getByRole("heading", { level: 2, name: "Notificaciones recientes" })
      .closest("section");

    expect(
      within(panelSesiones as HTMLElement).getByRole("link", {
        name: "Ver todas",
      }),
    ).toHaveAttribute("href", "/admin/sesiones");
    expect(
      within(panelSolicitudes as HTMLElement).getByRole("link", {
        name: "Ver todas",
      }),
    ).toHaveAttribute("href", "/admin/solicitudes");
    expect(
      within(panelNotificaciones as HTMLElement).getByRole("link", {
        name: "Ver todas",
      }),
    ).toHaveAttribute("href", "/admin/notificaciones");
  });
});
