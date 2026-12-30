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
import type { Cliente } from "../data/models/cliente";
import { formatearFechaInput, inicioDeHoy } from "../data/models/fecha";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ClientesPage } from "../features/admin/ClientesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarClientes: vi.fn(),
  darDeBajaCliente: vi.fn(),
  activarCliente: vi.fn(),
  archivarCliente: vi.fn(),
  restaurarCliente: vi.fn(),
  reconciliarResumenesEconomicosClientes: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/clienteRepository", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../data/repositories/clienteRepository")
    >();
  return {
    ...actual,
    listarClientes: mocks.listarClientes,
    darDeBajaCliente: mocks.darDeBajaCliente,
    activarCliente: mocks.activarCliente,
    archivarCliente: mocks.archivarCliente,
    restaurarCliente: mocks.restaurarCliente,
  };
});

vi.mock("../data/repositories/movimientoRepository", () => ({
  reconciliarResumenesEconomicosClientes:
    mocks.reconciliarResumenesEconomicosClientes,
}));

const AHORA = new Date();
const HOY = inicioDeHoy(AHORA);
const HOY_INPUT = formatearFechaInput(HOY);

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

const ANA = crearCliente({ firebaseUid: "uid-ana" });
const LUIS = crearCliente({
  idCliente: 1_000_000_002,
  nombre: "Luis",
  apellidos: "Pérez",
  dni: "LUIS1",
  telefono: "622345678",
  email: "luis@example.com",
  estado: "BAJA",
  moroso: true,
});
const CARLA = crearCliente({
  idCliente: 1_000_000_003,
  nombre: "Carla",
  apellidos: "Álvarez",
  dni: "CARLA1",
  telefono: "632345678",
  email: "carla@example.com",
  estado: "ARCHIVADO",
});

function renderizarClientes(
  opciones: { negocioId?: string | null } = {},
) {
  const { negocioId = "uid-admin" } = opciones;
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
    <MemoryRouter initialEntries={["/admin/clientes"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <ClientesPage />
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
    app: {},
    configuracion: {},
  });
  mocks.listarClientes.mockResolvedValue({
    ok: true,
    clientes: [ANA, LUIS, CARLA],
  });
  mocks.reconciliarResumenesEconomicosClientes.mockResolvedValue({
    ok: true,
    actualizaciones: {},
  });
  mocks.darDeBajaCliente.mockResolvedValue({ ok: true });
  mocks.activarCliente.mockResolvedValue({ ok: true });
  mocks.archivarCliente.mockResolvedValue({ ok: true });
  mocks.restaurarCliente.mockResolvedValue({ ok: true });
});

async function abrirMenuCliente(
  usuario: ReturnType<typeof userEvent.setup>,
  indice = 0,
) {
  const fila = screen.getAllByRole("listitem")[indice];
  await usuario.click(
    within(fila).getByRole("button", { name: /^Acciones de / }),
  );
  return screen.getByRole("menu");
}

describe("ClientesPage", () => {
  it("pide crear el centro cuando la cuenta no tiene negocio", () => {
    renderizarClientes({ negocioId: null });

    expect(
      screen.getByRole("heading", { name: "Clientes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(mocks.listarClientes).not.toHaveBeenCalled();
  });

  it("carga clientes, busca y aplica filtros de estado", async () => {
    const usuario = userEvent.setup();
    renderizarClientes();

    expect(
      await screen.findByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    expect(mocks.listarClientes).toHaveBeenCalledWith({}, "uid-admin");
    expect(
      screen.getByRole("heading", { name: "Pérez, Luis" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Álvarez, Carla" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Activo")).toBeInTheDocument();
    expect(screen.getByText("Moroso")).toBeInTheDocument();
    expect(screen.getByText("612345678")).toBeInTheDocument();
    expect(screen.queryByText("ANA123")).not.toBeInTheDocument();
    expect(screen.queryByText("ana@example.com")).not.toBeInTheDocument();
    const menu = await abrirMenuCliente(usuario);
    expect(
      within(menu).getByRole("menuitem", { name: "Ver ficha" }),
    ).toHaveAttribute("href", `/admin/clientes/${ANA.idCliente}/editar`);
    expect(
      within(menu).getByRole("menuitem", { name: "Editar" }),
    ).toHaveAttribute("href", `/admin/clientes/${ANA.idCliente}/editar`);
    expect(
      within(menu).getByRole("menuitem", { name: "Dar de baja" }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole("menuitem", { name: "Archivar" }),
    ).toBeInTheDocument();
    expect(
      within(menu).queryByRole("menuitem", { name: "Reactivar" }),
    ).not.toBeInTheDocument();
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Nuevo cliente" }),
    ).toHaveAttribute("href", "/admin/clientes/nuevo");

    await usuario.type(screen.getByLabelText("Buscar"), "luis");
    expect(
      screen.getByRole("heading", { name: "Pérez, Luis" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "García, Ana" }),
    ).not.toBeInTheDocument();

    await usuario.clear(screen.getByLabelText("Buscar"));
    await usuario.click(
      screen.getByRole("button", { name: /^Archivados/ }),
    );
    expect(
      screen.getByRole("heading", { name: "Álvarez, Carla" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "García, Ana" }),
    ).not.toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: /^Activos/ }),
    );
    expect(
      screen.getByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
  });

  it("muestra y filtra clientes activos con período vencido como Por impago", async () => {
    const usuario = userEvent.setup();
    const vencido = crearCliente({
      idCliente: 1_000_000_011,
      nombre: "Vencido",
      apellidos: "Uno",
      firebaseUid: "uid-vencido",
      fechaFinActual: HOY - 24 * 60 * 60 * 1000,
      moroso: false,
    });
    const deudaVigente = crearCliente({
      idCliente: 1_000_000_012,
      nombre: "Vigente",
      apellidos: "Dos",
      firebaseUid: "uid-vigente",
      fechaFinActual: HOY + 24 * 60 * 60 * 1000,
      moroso: true,
    });
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [vencido, deudaVigente],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "Dos, Vigente" });

    expect(
      screen.getByRole("button", { name: "Morosos (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Por impago (1)" }),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: /^Por impago/ }),
    );
    expect(
      screen.getByRole("heading", { name: "Uno, Vencido" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Dos, Vigente" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Moroso")).toBeInTheDocument();
  });

  it("cambia la ordenación entre A-Z y Z-A", async () => {
    const usuario = userEvent.setup();
    const maria = crearCliente({
      idCliente: 1_000_000_004,
      nombre: "María",
      apellidos: "González",
      dni: "MARIA1",
      telefono: "642345678",
      email: "maria@example.com",
    });
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [ANA, LUIS, maria],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "García, Ana" });

    const nombres = () =>
      screen
        .getAllByRole("heading", { level: 3 })
        .map((elemento) => elemento.textContent);
    expect(nombres()).toEqual([
      "García, Ana",
      "González, María",
      "Pérez, Luis",
    ]);

    await usuario.click(
      screen.getByRole("button", { name: /Orden: A → Z/ }),
    );
    expect(
      screen.getByRole("button", { name: /Orden: Z → A/ }),
    ).toBeInTheDocument();
    expect(nombres()).toEqual([
      "Pérez, Luis",
      "González, María",
      "García, Ana",
    ]);
  });

  it("muestra el estado vacío cuando no hay clientes", async () => {
    mocks.listarClientes.mockResolvedValue({ ok: true, clientes: [] });
    renderizarClientes();

    expect(
      await screen.findByRole("heading", { name: "Todavía no hay clientes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Nuevo cliente" }),
    ).toBeInTheDocument();
  });

  it("da de baja con la fecha indicada y actualiza la tarjeta", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [ANA],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "García, Ana" });

    const menu = await abrirMenuCliente(usuario);
    await usuario.click(
      within(menu).getByRole("menuitem", { name: "Dar de baja" }),
    );
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByLabelText("Fecha de baja"),
    ).toHaveValue(HOY_INPUT);
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Dar de baja" }),
    );

    await waitFor(() => {
      expect(mocks.darDeBajaCliente).toHaveBeenCalledWith(
        {},
        "uid-admin",
        ANA,
        HOY,
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha dado de baja a «García, Ana».",
    );
    const menuTrasBaja = await abrirMenuCliente(usuario);
    expect(
      within(menuTrasBaja).getByRole("menuitem", {
        name: "Reactivar",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("rechaza una fecha de baja futura antes de llamar al repositorio", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [ANA],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "García, Ana" });

    const menu = await abrirMenuCliente(usuario);
    await usuario.click(
      within(menu).getByRole("menuitem", { name: "Dar de baja" }),
    );
    const dialogo = screen.getByRole("dialog");
    const manana = new Date(
      AHORA.getFullYear(),
      AHORA.getMonth(),
      AHORA.getDate() + 1,
    ).getTime();
    fireEvent.change(within(dialogo).getByLabelText("Fecha de baja"), {
      target: { value: formatearFechaInput(manana) },
    });
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Dar de baja" }),
    );

    expect(
      within(dialogo).getByText("La fecha de baja no puede ser futura."),
    ).toBeInTheDocument();
    expect(mocks.darDeBajaCliente).not.toHaveBeenCalled();
  });

  it("archiva un cliente tras confirmar y permite verlo en Archivados", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [ANA, LUIS],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "García, Ana" });

    const menu = await abrirMenuCliente(usuario);
    await usuario.click(
      within(menu).getByRole("menuitem", { name: "Archivar" }),
    );
    const dialogo = screen.getByRole("dialog");
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Archivar" }),
    );

    await waitFor(() => {
      expect(mocks.archivarCliente).toHaveBeenCalledWith({}, ANA);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha archivado a «García, Ana».",
    );
    expect(
      screen.queryByRole("heading", { name: "García, Ana" }),
    ).not.toBeInTheDocument();
    await usuario.click(
      screen.getByRole("button", { name: /^Archivados/ }),
    );
    expect(
      screen.getByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    const menuArchivado = await abrirMenuCliente(usuario);
    expect(
      within(menuArchivado).getByRole("menuitem", {
        name: "Restaurar",
      }),
    ).toBeInTheDocument();
  });

  it("reactiva un cliente de baja", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [LUIS],
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "Pérez, Luis" });

    const menu = await abrirMenuCliente(usuario);
    await usuario.click(
      within(menu).getByRole("menuitem", { name: "Reactivar" }),
    );
    const dialogo = screen.getByRole("dialog");
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Reactivar" }),
    );

    await waitFor(() => {
      expect(mocks.activarCliente).toHaveBeenCalledWith({}, LUIS);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha reactivado a «Pérez, Luis».",
    );
    const menuReactivado = await abrirMenuCliente(usuario);
    expect(
      within(menuReactivado).getByRole("menuitem", {
        name: "Dar de baja",
      }),
    ).toBeInTheDocument();
  });

  it("muestra el error si falla el cambio de estado", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes.mockResolvedValue({
      ok: true,
      clientes: [ANA],
    });
    mocks.archivarCliente.mockResolvedValue({
      ok: false,
      mensaje: "No se ha podido cambiar el estado del cliente. Inténtalo de nuevo.",
    });
    renderizarClientes();
    await screen.findByRole("heading", { name: "García, Ana" });

    const menu = await abrirMenuCliente(usuario);
    await usuario.click(
      within(menu).getByRole("menuitem", { name: "Archivar" }),
    );
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Archivar",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido cambiar el estado del cliente. Inténtalo de nuevo.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
  });

  it("permite reintentar la carga cuando falla", async () => {
    const usuario = userEvent.setup();
    mocks.listarClientes
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar los clientes. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({
        ok: true,
        clientes: [ANA],
      });
    renderizarClientes();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar los clientes. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", { name: "García, Ana" }),
    ).toBeInTheDocument();
    expect(mocks.listarClientes).toHaveBeenCalledTimes(2);
  });
});
