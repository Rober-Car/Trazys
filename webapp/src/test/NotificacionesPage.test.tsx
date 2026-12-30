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
import type { NotificacionAdmin } from "../data/models/notificacion";
import type { UsuarioTrazys } from "../data/models/usuario";
import { NotificacionesPage } from "../features/admin/NotificacionesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarNotificaciones: vi.fn(),
  listarLecturasNotificaciones: vi.fn(),
  cancelarNotificacion: vi.fn(),
  retirarNotificacion: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  MENSAJE_CANCELAR_NOTIFICACION:
    "No se ha podido cancelar la notificación. Inténtalo de nuevo.",
  MENSAJE_CARGA_NOTIFICACIONES:
    "No se han podido cargar las notificaciones. Inténtalo de nuevo.",
  MENSAJE_RETIRAR_NOTIFICACION:
    "No se ha podido eliminar la notificación. Inténtalo de nuevo.",
  listarNotificaciones: mocks.listarNotificaciones,
  listarLecturasNotificaciones: mocks.listarLecturasNotificaciones,
  cancelarNotificacion: mocks.cancelarNotificacion,
  retirarNotificacion: mocks.retirarNotificacion,
}));

const PROGRAMADA: NotificacionAdmin = {
  id: "n1",
  titulo: "Aviso programado",
  mensaje: "Mensaje programado",
  tipo: "PROGRAMADA",
  origen: "MANUAL",
  modoDestino: "TODOS",
  idsClientes: [],
  clienteId: null,
  fechaCreacion: 1000,
  fechaEnvio: null,
  programada: true,
  fechaProgramada: new Date(2026, 11, 29, 18, 0).getTime(),
  estado: "PROGRAMADA",
};

const ENVIADA: NotificacionAdmin = {
  id: "n2",
  titulo: "Aviso enviado",
  mensaje: "Mensaje enviado",
  tipo: "MANUAL",
  origen: "MANUAL",
  modoDestino: "INDIVIDUAL",
  idsClientes: [1],
  clienteId: 1,
  fechaCreacion: 2000,
  fechaEnvio: new Date(2026, 11, 30, 10, 0).getTime(),
  programada: false,
  fechaProgramada: null,
  estado: "ENVIADA",
};

function renderizar(
  opciones: { negocioId?: string | null; ruta?: string } = {},
) {
  const { negocioId = "uid-admin", ruta = "/admin/notificaciones" } =
    opciones;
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
        <NotificacionesPage />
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
  mocks.listarNotificaciones.mockResolvedValue({
    ok: true,
    notificaciones: [PROGRAMADA, ENVIADA],
  });
  mocks.listarLecturasNotificaciones.mockResolvedValue({
    n2: { leidas: 1, total: 1 },
  });
  mocks.cancelarNotificacion.mockResolvedValue({ ok: true });
  mocks.retirarNotificacion.mockResolvedValue({ ok: true });
});

describe("NotificacionesPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar({ negocioId: null });
    expect(
      screen.getByRole("heading", { name: "Notificaciones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(mocks.listarNotificaciones).not.toHaveBeenCalled();
  });

  it("carga notificaciones, lecturas y filtra por tipo y fecha", async () => {
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Aviso programado" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Aviso enviado" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Leída")).toBeInTheDocument();
    expect(screen.getByText("PROGRAMADA")).toBeInTheDocument();
    expect(screen.getByText("ENVIADA")).toBeInTheDocument();
    expect(mocks.listarLecturasNotificaciones).toHaveBeenCalledWith(
      {},
      "uid-admin",
    );

    const usuario = userEvent.setup();
    await usuario.click(
      screen.getByRole("button", { name: "Individuales" }),
    );
    expect(
      screen.getByRole("heading", { name: "Aviso enviado" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Aviso programado" }),
    ).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Todos" }));
    fireEvent.change(screen.getByLabelText("Desde"), {
      target: { value: "2026-12-29" },
    });
    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-12-29" },
    });
    expect(
      screen.getByRole("heading", { name: "Aviso programado" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Aviso enviado" }),
    ).not.toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Limpiar fechas" }),
    );
    expect(
      screen.getByRole("heading", { name: "Aviso enviado" }),
    ).toBeInTheDocument();
  });

  it("cancela una notificación programada con confirmación", async () => {
    mocks.listarNotificaciones.mockResolvedValue({
      ok: true,
      notificaciones: [PROGRAMADA],
    });
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByRole("heading", { name: "Aviso programado" });

    await usuario.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );
    const dialogo = screen.getByRole("dialog");
    await usuario.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar notificación",
      }),
    );

    await waitFor(() => {
      expect(mocks.cancelarNotificacion).toHaveBeenCalledWith({}, "n1");
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha cancelado «Aviso programado».",
    );
    expect(screen.getByText("CANCELADA")).toBeInTheDocument();
  });

  it("elimina una notificación enviada con confirmación", async () => {
    mocks.listarNotificaciones.mockResolvedValue({
      ok: true,
      notificaciones: [ENVIADA],
    });
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByRole("heading", { name: "Aviso enviado" });

    await usuario.click(
      screen.getByRole("button", { name: "Eliminar" }),
    );
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.retirarNotificacion).toHaveBeenCalledWith({}, "n2");
    });
    expect(
      screen.queryByRole("heading", { name: "Aviso enviado" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByText("No hay notificaciones enviadas"),
    ).toBeInTheDocument();
  });

  it("muestra vacío, error y reintento", async () => {
    mocks.listarNotificaciones
      .mockResolvedValueOnce({
        ok: false,
        mensaje:
          "No se han podido cargar las notificaciones. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({ ok: true, notificaciones: [] });
    const usuario = userEvent.setup();
    renderizar();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar las notificaciones. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );
    expect(
      await screen.findByText("No hay notificaciones enviadas"),
    ).toBeInTheDocument();
  });
});
