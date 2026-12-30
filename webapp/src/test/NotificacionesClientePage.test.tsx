import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { NotificacionBuzon } from "../data/models/notificacionCliente";
import type { UsuarioTrazys } from "../data/models/usuario";
import { NotificacionesClientePage } from "../features/cliente/NotificacionesClientePage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarNotificacionesCliente: vi.fn(),
  marcarNotificacionClienteLeida: vi.fn(),
  eliminarNotificacionCliente: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));
vi.mock("../data/repositories/notificacionClienteRepository", () => ({
  MENSAJE_ACCION_NOTIFICACION_CLIENTE:
    "No se ha podido actualizar la notificación. Inténtalo de nuevo.",
  MENSAJE_CARGA_NOTIFICACIONES_CLIENTE:
    "No se han podido cargar tus notificaciones. Inténtalo de nuevo.",
  listarNotificacionesCliente: mocks.listarNotificacionesCliente,
  marcarNotificacionClienteLeida: mocks.marcarNotificacionClienteLeida,
  eliminarNotificacionCliente: mocks.eliminarNotificacionCliente,
}));

const NOTIFICACION: NotificacionBuzon = {
  id: "1_n1",
  negocioId: "uid-admin",
  notificacionId: "n1",
  clienteId: 1,
  firebaseUid: "uid-1",
  titulo: "Aviso",
  mensaje: "Mensaje del centro",
  tipo: "MANUAL",
  origen: "MANUAL",
  fechaEnvio: new Date(2026, 11, 29, 10, 0).getTime(),
  leida: false,
  fechaLeida: null,
  tituloEn: null,
  mensajeEn: null,
  subtipo: null,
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
    <MemoryRouter initialEntries={["/cliente/notificaciones"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <NotificacionesClientePage />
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
  mocks.listarNotificacionesCliente.mockResolvedValue({
    ok: true,
    notificaciones: [NOTIFICACION],
  });
  mocks.marcarNotificacionClienteLeida.mockResolvedValue({ ok: true });
  mocks.eliminarNotificacionCliente.mockResolvedValue({ ok: true });
});

describe("NotificacionesClientePage", () => {
  it("carga el buzón, marca como leída y elimina", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(await screen.findByText("Aviso")).toBeInTheDocument();
    expect(screen.getByText("Mensaje del centro")).toBeInTheDocument();
    expect(screen.getByText("Sin leer")).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Marcar como leída" }),
    );
    await waitFor(() => {
      expect(mocks.marcarNotificacionClienteLeida).toHaveBeenCalledWith(
        {},
        "1_n1",
      );
    });
    expect(screen.queryByText("Sin leer")).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => {
      expect(mocks.eliminarNotificacionCliente).toHaveBeenCalledWith(
        {},
        "1_n1",
      );
    });
    expect(
      await screen.findByText("No tienes notificaciones"),
    ).toBeInTheDocument();
  });

  it("muestra el error y permite reintentar", async () => {
    const usuario = userEvent.setup();
    mocks.listarNotificacionesCliente
      .mockResolvedValueOnce({
        ok: false,
        mensaje:
          "No se han podido cargar tus notificaciones. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({ ok: true, notificaciones: [] });
    renderizar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar tus notificaciones. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );
    expect(
      await screen.findByText("No tienes notificaciones"),
    ).toBeInTheDocument();
  });
});
