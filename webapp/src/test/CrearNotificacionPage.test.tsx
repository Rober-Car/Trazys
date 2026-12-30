import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Cliente } from "../data/models/cliente";
import type { UsuarioTrazys } from "../data/models/usuario";
import { CrearNotificacionPage } from "../features/admin/CrearNotificacionPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarClientes: vi.fn(),
  resolverDestinatarios: vi.fn(),
  crearNotificacion: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/clienteRepository", () => ({
  MENSAJE_CARGA_CLIENTES:
    "No se han podido cargar los clientes. Inténtalo de nuevo.",
  listarClientes: mocks.listarClientes,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  MENSAJE_CREAR_NOTIFICACION:
    "No se ha podido crear la notificación. Inténtalo de nuevo.",
  MENSAJE_SIN_DESTINATARIOS:
    "No hay clientes vinculados para recibir la notificación.",
  resolverDestinatarios: mocks.resolverDestinatarios,
  crearNotificacion: mocks.crearNotificacion,
}));

function cliente(extras: Partial<Cliente> = {}): Cliente {
  return {
    idCliente: 1_000_000_001,
    negocioId: "uid-admin",
    firebaseUid: "uid-ana",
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
  idCliente: 1_000_000_002,
  firebaseUid: "uid-luis",
  nombre: "Luis",
  apellidos: "Pérez",
  dni: "LUIS1",
  telefono: "622345678",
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
    <MemoryRouter initialEntries={["/admin/notificaciones/nueva"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <Routes>
          <Route
            path="/admin/notificaciones"
            element={<div>Lista de notificaciones</div>}
          />
          <Route
            path="/admin/notificaciones/nueva"
            element={<CrearNotificacionPage />}
          />
        </Routes>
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
  mocks.listarClientes.mockResolvedValue({
    ok: true,
    clientes: [ANA, LUIS],
  });
  mocks.resolverDestinatarios.mockResolvedValue({
    ok: true,
    resolucion: {
      destinatarios: [
        { idCliente: ANA.idCliente, firebaseUid: "uid-ana" },
        { idCliente: LUIS.idCliente, firebaseUid: "uid-luis" },
      ],
      omitidos: 0,
      totalObjetivo: 2,
    },
  });
  mocks.crearNotificacion.mockResolvedValue({
    ok: true,
    notificacionId: "n1",
    mensaje: "Notificación creada",
  });
});

describe("CrearNotificacionPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", { name: "Nueva notificación" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(mocks.listarClientes).not.toHaveBeenCalled();
  });

  it("resuelve destinatarios y crea una notificación inmediata", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByText(
        "Se enviará a 2 de 2 clientes vinculados.",
      ),
    ).toBeInTheDocument();
    expect(mocks.resolverDestinatarios).toHaveBeenCalledWith(
      {},
      "uid-admin",
      "TODOS",
      [],
    );

    await usuario.type(screen.getByLabelText("Título"), " Aviso ");
    await usuario.type(screen.getByLabelText("Mensaje"), " Mensaje ");
    await usuario.click(
      screen.getByRole("button", { name: "Enviar notificación" }),
    );

    await waitFor(() => {
      expect(mocks.crearNotificacion).toHaveBeenCalledWith(
        {},
        "uid-admin",
        {
          titulo: " Aviso ",
          mensaje: " Mensaje ",
          modoDestino: "TODOS",
          clienteId: null,
          idsObjetivo: [],
          programada: false,
          fechaProgramada: null,
        },
        [
          { idCliente: ANA.idCliente, firebaseUid: "uid-ana" },
          { idCliente: LUIS.idCliente, firebaseUid: "uid-luis" },
        ],
      );
    });
    expect(
      await screen.findByText("Lista de notificaciones"),
    ).toBeInTheDocument();
  });

  it("permite programar una notificación individual", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByLabelText("Título");
    await usuario.click(
      screen.getByRole("button", { name: "Individual" }),
    );
    fireEvent.change(await screen.findByLabelText("Cliente"), {
      target: { value: String(ANA.idCliente) },
    });
    await usuario.type(screen.getByLabelText("Título"), "Futuro");
    await usuario.type(screen.getByLabelText("Mensaje"), "Contenido");
    fireEvent.click(screen.getByLabelText("Programar envío"));
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const fecha = `${manana.getFullYear()}-${String(manana.getMonth() + 1).padStart(2, "0")}-${String(manana.getDate()).padStart(2, "0")}T10:30`;
    fireEvent.change(screen.getByLabelText("Fecha y hora de envío"), {
      target: { value: fecha },
    });
    await usuario.click(
      screen.getByRole("button", { name: "Programar notificación" }),
    );

    await waitFor(() => {
      expect(mocks.crearNotificacion).toHaveBeenCalledWith(
        {},
        "uid-admin",
        expect.objectContaining({
          modoDestino: "INDIVIDUAL",
          clienteId: ANA.idCliente,
          idsObjetivo: [ANA.idCliente],
          programada: true,
          fechaProgramada: expect.any(Number),
        }),
        [],
      );
    });
  });

  it("valida campos y selección de grupo", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByLabelText("Título");
    await usuario.click(screen.getByRole("button", { name: "Grupo" }));
    await usuario.click(
      screen.getByRole("button", { name: "Enviar notificación" }),
    );
    expect(screen.getByText("El título es obligatorio.")).toBeInTheDocument();
    expect(screen.getByText("El mensaje es obligatorio.")).toBeInTheDocument();
    expect(
      screen.getByText("Selecciona al menos un cliente."),
    ).toBeInTheDocument();
    expect(mocks.crearNotificacion).not.toHaveBeenCalled();
  });
});
