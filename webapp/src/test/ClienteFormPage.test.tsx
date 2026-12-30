import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import type { Cliente } from "../data/models/cliente";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ClienteFormPage } from "../features/admin/ClienteFormPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarActividades: vi.fn(),
  obtenerCliente: vi.fn(),
  crearCliente: vi.fn(),
  actualizarCliente: vi.fn(),
  actualizarFotoCliente: vi.fn(),
  subirFotoCliente: vi.fn(),
  eliminarFotoCliente: vi.fn(),
  listarMovimientos: vi.fn(),
  crearMovimiento: vi.fn(),
  actualizarMovimiento: vi.fn(),
  eliminarMovimiento: vi.fn(),
  recalcularResumenEconomicoCliente: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/firebase/fotoCliente", () => ({
  subirFotoCliente: mocks.subirFotoCliente,
  eliminarFotoCliente: mocks.eliminarFotoCliente,
}));

vi.mock("../data/repositories/actividadRepository", () => ({
  listarActividades: mocks.listarActividades,
}));

vi.mock("../data/repositories/clienteRepository", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../data/repositories/clienteRepository")
    >();
  return {
    ...actual,
    obtenerCliente: mocks.obtenerCliente,
    crearCliente: mocks.crearCliente,
    actualizarCliente: mocks.actualizarCliente,
    actualizarFotoCliente: mocks.actualizarFotoCliente,
  };
});

vi.mock("../data/repositories/movimientoRepository", () => ({
  listarMovimientos: mocks.listarMovimientos,
  crearMovimiento: mocks.crearMovimiento,
  actualizarMovimiento: mocks.actualizarMovimiento,
  eliminarMovimiento: mocks.eliminarMovimiento,
  recalcularResumenEconomicoCliente:
    mocks.recalcularResumenEconomicoCliente,
}));

const ACTIVA: Actividad = {
  idServicio: 2_000_000_001,
  negocioId: "uid-admin",
  nombre: "CrossFit",
  descripcion: "Entrenamiento",
  activo: true,
  precio: 30,
  permiteCombinarDia: true,
};

const INACTIVA: Actividad = {
  idServicio: 2_000_000_002,
  negocioId: "uid-admin",
  nombre: "Pilates",
  descripcion: "Core",
  activo: false,
  precio: 12.5,
  permiteCombinarDia: true,
};

const ANA: Cliente = {
  idCliente: 1_000_000_001,
  negocioId: "uid-admin",
  firebaseUid: null,
  nombre: "Ana",
  apellidos: "García",
  dni: "ANA123",
  telefono: "612345678",
  email: "ana@example.com",
  foto: "https://example.com/foto.jpg",
  fechaNacimiento: new Date(1990, 4, 10).getTime(),
  fechaRegistro: 1,
  fechaAlta: 1,
  fechaBaja: null,
  estado: "ACTIVO",
  serviciosContratados: [INACTIVA.idServicio],
  moroso: false,
  deuda: 0,
  fechaEntradaMorosidad: null,
  exentoMorosidad: false,
  fechaInicioActual: null,
  fechaFinActual: null,
  observaciones: "VIP",
};

function renderizarFormulario(
  opciones: { ruta?: string; negocioId?: string | null } = {},
) {
  const {
    ruta = "/admin/clientes/nuevo",
    negocioId = "uid-admin",
  } = opciones;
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
        <Routes>
          <Route
            path="/admin/clientes"
            element={<div>Lista de clientes</div>}
          />
          <Route
            path="/admin/clientes/nuevo"
            element={<ClienteFormPage />}
          />
          <Route
            path="/admin/clientes/:idCliente/editar"
            element={<ClienteFormPage />}
          />
        </Routes>
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

async function completarFormularioValido(
  usuario: ReturnType<typeof userEvent.setup>,
) {
  await usuario.type(screen.getByLabelText("Nombre"), "Ana");
  await usuario.type(screen.getByLabelText("Apellidos"), "García");
  await usuario.type(screen.getByLabelText("DNI"), "ana123");
  await usuario.type(screen.getByLabelText("Teléfono"), "612345678");
  await usuario.type(screen.getByLabelText("Email"), "ana@example.com");
  fireEvent.change(screen.getByLabelText("Fecha de nacimiento (opcional)"), {
    target: { value: "1990-05-10" },
  });
  await usuario.type(screen.getByLabelText("Observaciones"), "Nota");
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
  mocks.obtenerCliente.mockResolvedValue({ ok: true, cliente: ANA });
  mocks.crearCliente.mockResolvedValue({ ok: true, cliente: ANA });
  mocks.actualizarCliente.mockResolvedValue({ ok: true, cliente: ANA });
  mocks.actualizarFotoCliente.mockResolvedValue({ ok: true });
  mocks.subirFotoCliente.mockResolvedValue({
    ok: true,
    url: "https://example.com/clientes/1000000001/foto.jpg?rev=1",
  });
  mocks.eliminarFotoCliente.mockResolvedValue(undefined);
  mocks.listarMovimientos.mockResolvedValue({
    ok: true,
    movimientos: [],
  });
  mocks.crearMovimiento.mockResolvedValue({ ok: true });
  mocks.actualizarMovimiento.mockResolvedValue({ ok: true });
  mocks.eliminarMovimiento.mockResolvedValue({ ok: true });
  mocks.recalcularResumenEconomicoCliente.mockResolvedValue(undefined);
});

describe("ClienteFormPage", () => {
  it("pide crear el centro cuando la cuenta no tiene negocio", () => {
    renderizarFormulario({ negocioId: null });

    expect(
      screen.getByRole("heading", { name: "Nuevo cliente" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
  });

  it("valida los campos obligatorios antes de crear", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    expect(
      screen.getByText("El nombre es obligatorio."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Los apellidos son obligatorios."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce un DNI válido."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce un teléfono válido."),
    ).toBeInTheDocument();
    expect(mocks.crearCliente).not.toHaveBeenCalled();
  });

  it("crea un cliente normalizado y abre su ficha con el primer movimiento preparado", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await completarFormularioValido(usuario);
    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    await waitFor(() => {
      expect(mocks.crearCliente).toHaveBeenCalledWith(
        {},
        "uid-admin",
        {
          nombre: "Ana",
          apellidos: "García",
          dni: "ANA123",
          telefono: "612345678",
          email: "ana@example.com",
          fechaNacimiento: new Date(1990, 4, 10).getTime(),
          observaciones: "Nota",
          serviciosContratados: [],
        },
      );
    });
    expect(
      await screen.findByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Nuevo movimiento" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cliente creado correctamente.")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Cliente"),
    ).toBeDisabled();
    expect(screen.getByLabelText("Cliente")).toHaveValue(
      String(ANA.idCliente),
    );
  });

  it("permite cancelar el primer movimiento desde la ficha recién creada", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await completarFormularioValido(usuario);
    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Nuevo movimiento" }),
    ).toBeInTheDocument();
    await usuario.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    expect(await screen.findByText("Lista de clientes")).toBeInTheDocument();
    expect(mocks.crearMovimiento).not.toHaveBeenCalled();
  });

  it("guarda el primer movimiento desde la ficha recién creada y vuelve a la lista", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await completarFormularioValido(usuario);
    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Nuevo movimiento" }),
    ).toBeInTheDocument();
    const checksCrossFit = screen.getAllByRole("checkbox", {
      name: /CrossFit/,
    });
    await usuario.click(checksCrossFit[checksCrossFit.length - 1]);
    await usuario.click(
      screen.getByRole("button", { name: "Guardar movimiento" }),
    );

    await waitFor(() => {
      expect(mocks.crearMovimiento).toHaveBeenCalledWith(
        {},
        "uid-admin",
        ANA,
        expect.objectContaining({
          idCliente: ANA.idCliente,
          precioFinal: 30,
        }),
      );
    });
    expect(await screen.findByText("Lista de clientes")).toBeInTheDocument();
  });

  it("crea un cliente con foto y guarda la URL devuelta por Storage", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await completarFormularioValido(usuario);
    const archivo = new File(["contenido"], "foto.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(screen.getByLabelText("Foto del cliente (opcional)"), {
      target: { files: [archivo] },
    });
    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    await waitFor(() => {
      expect(mocks.crearCliente).toHaveBeenCalled();
      expect(mocks.subirFotoCliente).toHaveBeenCalledWith(
        {},
        ANA.idCliente,
        archivo,
      );
      expect(mocks.actualizarFotoCliente).toHaveBeenCalledWith(
        {},
        ANA.idCliente,
        "https://example.com/clientes/1000000001/foto.jpg?rev=1",
      );
    });
    expect(
      await screen.findByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Nuevo movimiento" }),
    ).toBeInTheDocument();
  });

  it("muestra el error de DNI duplicado y conserva el formulario", async () => {
    const usuario = userEvent.setup();
    mocks.crearCliente.mockResolvedValue({
      ok: false,
      mensaje: "El DNI ya está registrado.",
    });
    renderizarFormulario();

    await completarFormularioValido(usuario);
    await usuario.click(
      screen.getByRole("button", { name: "Crear cliente" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El DNI ya está registrado.",
    );
    expect(
      screen.getAllByText("El DNI ya está registrado.").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText("DNI")).toHaveValue("ana123");
    expect(
      screen.getByRole("heading", { name: "Nuevo cliente" }),
    ).toBeInTheDocument();
  });

  it("carga un cliente para editar con sus servicios y guarda los cambios", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario({
      ruta: `/admin/clientes/${ANA.idCliente}/editar`,
    });

    expect(
      await screen.findByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana");
    expect(screen.getByLabelText("Apellidos")).toHaveValue("García");
    expect(screen.getByLabelText("DNI")).toHaveValue("ANA123");
    expect(
      screen.getByLabelText("Fecha de nacimiento (opcional)"),
    ).toHaveValue("1990-05-10");
    expect(screen.getByLabelText("Observaciones")).toHaveValue("VIP");
    expect(
      screen.getByRole("checkbox", { name: /CrossFit/ }),
    ).not.toBeChecked();
    expect(
      screen.queryByRole("checkbox", { name: /Pilates/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Se conserva 1 servicio contratado que ya no está activo.",
      ),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("checkbox", { name: /CrossFit/ }),
    );
    await usuario.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    await waitFor(() => {
      expect(mocks.actualizarCliente).toHaveBeenCalledWith(
        {},
        "uid-admin",
        ANA,
        {
          nombre: "Ana",
          apellidos: "García",
          dni: "ANA123",
          telefono: "612345678",
          email: "ana@example.com",
          fechaNacimiento: new Date(1990, 4, 10).getTime(),
          observaciones: "VIP",
          serviciosContratados: [
            ACTIVA.idServicio,
            INACTIVA.idServicio,
          ],
        },
      );
    });
    expect(await screen.findByText("Lista de clientes")).toBeInTheDocument();
  });

  it("muestra el error de carga y permite reintentar en edición", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerCliente
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se ha encontrado el cliente.",
      })
      .mockResolvedValueOnce({ ok: true, cliente: ANA });
    renderizarFormulario({
      ruta: `/admin/clientes/${ANA.idCliente}/editar`,
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha encontrado el cliente.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana");
    expect(mocks.obtenerCliente).toHaveBeenCalledTimes(2);
  });

  it("permite crear un cobro desde la ficha del cliente", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario({
      ruta: `/admin/clientes/${ANA.idCliente}/editar`,
    });

    expect(
      await screen.findByRole("heading", { name: "Editar cliente" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Economía" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Deuda total")).toBeInTheDocument();
    expect(
      screen.getByText("Este cliente todavía no tiene movimientos."),
    ).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Nuevo movimiento" }),
    );
    const checksCrossFit = screen.getAllByRole("checkbox", {
      name: /CrossFit/,
    });
    await usuario.click(checksCrossFit[checksCrossFit.length - 1]);
    expect(screen.getByLabelText("Precio final")).toHaveValue("30");
    await usuario.click(
      screen.getByRole("button", { name: "Guardar movimiento" }),
    );

    await waitFor(() => {
      expect(mocks.crearMovimiento).toHaveBeenCalledWith(
        {},
        "uid-admin",
        ANA,
        expect.objectContaining({
          idCliente: ANA.idCliente,
          precioFinal: 30,
        }),
      );
    });
    expect(
      await screen.findByText("Cobro creado correctamente."),
    ).toBeInTheDocument();
  });

  it("rechaza un identificador de cliente inválido", () => {
    renderizarFormulario({ ruta: "/admin/clientes/abc/editar" });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "El cliente indicado no es válido.",
    );
    expect(mocks.obtenerCliente).not.toHaveBeenCalled();
  });
});
