import {
  fireEvent,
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
import type { Movimiento } from "../data/models/movimiento";
import type { UsuarioTrazys } from "../data/models/usuario";
import { EconomiaPage } from "../features/admin/EconomiaPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarMovimientos: vi.fn(),
  listarActividades: vi.fn(),
  listarClientes: vi.fn(),
  listarGastos: vi.fn(),
  crearGasto: vi.fn(),
  actualizarGasto: vi.fn(),
  eliminarGasto: vi.fn(),
  crearMovimiento: vi.fn(),
  actualizarMovimiento: vi.fn(),
  eliminarMovimiento: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/actividadRepository", () => ({
  MENSAJE_CARGA_ACTIVIDADES:
    "No se han podido cargar las actividades. Inténtalo de nuevo.",
  listarActividades: mocks.listarActividades,
}));

vi.mock("../data/repositories/clienteRepository", () => ({
  MENSAJE_CARGA_CLIENTES: "No se han podido cargar los clientes.",
  listarClientes: mocks.listarClientes,
}));

vi.mock("../data/repositories/gastoRepository", () => ({
  MENSAJE_CARGA_GASTOS: "No se han podido cargar los gastos.",
  listarGastos: mocks.listarGastos,
  crearGasto: mocks.crearGasto,
  actualizarGasto: mocks.actualizarGasto,
  eliminarGasto: mocks.eliminarGasto,
}));

vi.mock("../data/repositories/movimientoRepository", () => ({
  MENSAJE_CARGA_MOVIMIENTOS:
    "No se han podido cargar los movimientos. IntǸntalo de nuevo.",
  MENSAJE_ELIMINAR_MOVIMIENTO: "No se ha podido eliminar el movimiento.",
  MENSAJE_GUARDAR_MOVIMIENTO: "No se ha podido guardar el movimiento.",
  listarMovimientos: mocks.listarMovimientos,
  crearMovimiento: mocks.crearMovimiento,
  actualizarMovimiento: mocks.actualizarMovimiento,
  eliminarMovimiento: mocks.eliminarMovimiento,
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

function movimiento(extras: Partial<Movimiento> = {}): Movimiento {
  return {
    idMovimiento: 100,
    negocioId: "uid-admin",
    idCliente: 1,
    nombreCliente: "Ana",
    apellidosCliente: "García",
    dniCliente: "ANA123",
    servicios: [2],
    fechaInicio: new Date(2026, 11, 1).getTime(),
    fechaFin: new Date(2026, 11, 31).getTime(),
    fechaRegistro: 500,
    precioFinal: 30,
    estado: "PAGADO",
    fechaPago: new Date(2026, 11, 2).getTime(),
    metodoPago: "EFECTIVO",
    observaciones: "Nota",
    ...extras,
  };
}

const PAGADO = movimiento();
const PENDIENTE = movimiento({
  idMovimiento: 101,
  nombreCliente: "Luis",
  apellidosCliente: "Pérez",
  dniCliente: "LUIS1",
  servicios: [],
  fechaInicio: new Date(2026, 10, 1).getTime(),
  fechaFin: new Date(2026, 10, 30).getTime(),
  precioFinal: 20,
  estado: "PENDIENTE",
  fechaPago: null,
  metodoPago: null,
  observaciones: null,
});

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
    <MemoryRouter initialEntries={["/admin/economia"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <EconomiaPage />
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
  mocks.listarMovimientos.mockResolvedValue({
    ok: true,
    movimientos: [PAGADO, PENDIENTE],
  });
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [ACTIVIDAD],
  });
  mocks.listarClientes.mockResolvedValue({
    ok: true,
    clientes: [
      {
        idCliente: 1,
        negocioId: "uid-admin",
        nombre: "Ana",
        apellidos: "García",
        dni: "ANA123",
        telefono: "",
        email: "",
        fechaNacimiento: null,
        fechaAlta: 100,
        estado: "ACTIVO",
        observaciones: "",
        servicios: [],
        exentoMorosidad: false,
        moroso: false,
        deuda: 0,
        fechaEntradaMorosidad: null,
        fechaInicioActual: null,
        fechaFinActual: null,
        fechaBaja: null,
        fotoUrl: null,
      },
    ],
  });
  mocks.listarGastos.mockResolvedValue({ ok: true, gastos: [] });
});

describe("EconomiaPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", { name: "Economía" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(mocks.listarMovimientos).not.toHaveBeenCalled();
  });

  it("carga movimientos, resumen, servicios y permite filtrar", async () => {
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Ana García" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Luis Pérez" }),
    ).toBeInTheDocument();
    expect(screen.getByText("CrossFit")).toBeInTheDocument();
    expect(screen.getByText("Sin servicio asociado")).toBeInTheDocument();
    expect(screen.getByText("Pagado")).toBeInTheDocument();
    expect(
      screen.getAllByText("Pendiente").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getAllByText(/50,00/).length).toBeGreaterThanOrEqual(1);

    const usuario = userEvent.setup();
    await usuario.click(
      screen.getByRole("button", { name: "Pendientes" }),
    );
    expect(
      screen.getByRole("heading", { name: "Luis Pérez" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Ana García" }),
    ).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Todos" }));
    await usuario.type(screen.getByLabelText("Buscar"), "ana");
    expect(
      screen.getByRole("heading", { name: "Ana García" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Luis Pérez" }),
    ).not.toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Limpiar filtros" }),
    );
    fireEvent.change(screen.getByLabelText("Desde"), {
      target: { value: "2026-12-10" },
    });
    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-12-01" },
    });
    expect(
      screen.getByText(
        'La fecha "Desde" no puede ser posterior a "Hasta".',
      ),
    ).toBeInTheDocument();
  });

  it("muestra vacío, error y reintento", async () => {
    mocks.listarMovimientos
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar los movimientos. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({ ok: true, movimientos: [] });
    const usuario = userEvent.setup();
    renderizar();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar los movimientos. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Todavía no hay movimientos",
      }),
    ).toBeInTheDocument();
  });

  it("permite crear un gasto y recarga la economía", async () => {
    mocks.crearGasto.mockResolvedValue({ ok: true });
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Ana García" }),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Nuevo gasto" }),
    );
    await usuario.type(
      screen.getByLabelText("Concepto"),
      "Alquiler",
    );
    await usuario.type(screen.getByLabelText("Importe"), "100");
    await usuario.click(
      screen.getByRole("button", { name: "Guardar gasto" }),
    );

    await waitFor(() => {
      expect(mocks.crearGasto).toHaveBeenCalledWith(
        {},
        "uid-admin",
        expect.objectContaining({
          concepto: "Alquiler",
          importe: 100,
          observaciones: "",
        }),
      );
    });
    expect(
      await screen.findByText("Gasto creado correctamente."),
    ).toBeInTheDocument();
    expect(mocks.listarGastos).toHaveBeenCalledTimes(2);
  });

  it("permite marcar un movimiento como pendiente", async () => {
    mocks.actualizarMovimiento.mockResolvedValue({ ok: true });
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Ana García" }),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Marcar pendiente" }),
    );

    await waitFor(() => {
      expect(mocks.actualizarMovimiento).toHaveBeenCalledWith(
        {},
        "uid-admin",
        PAGADO,
        expect.objectContaining({
          estado: "PENDIENTE",
          fechaPago: null,
          metodoPago: null,
        }),
      );
    });
    expect(
      await screen.findByText("Movimiento marcado como pendiente."),
    ).toBeInTheDocument();
  });
});
