import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ConfiguracionNotificacionesPage } from "../features/admin/ConfiguracionNotificacionesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  obtenerConfiguracion: vi.fn(),
  guardarConfiguracion: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  MENSAJE_CONFIG_NOTIFICACIONES:
    "No se han podido cargar o guardar las preferencias de notificaciones.",
  obtenerConfiguracion: mocks.obtenerConfiguracion,
  guardarConfiguracion: mocks.guardarConfiguracion,
}));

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
    <MemoryRouter>
      <ContextoAutenticacion.Provider value={valor}>
        <ConfiguracionNotificacionesPage />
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
  mocks.obtenerConfiguracion.mockResolvedValue({
    ok: true,
    configuracion: {
      morosidadActiva: false,
      recordatorioHoras: 0,
      bajaConfirmadaActiva: true,
      bajaRechazadaActiva: true,
      cambioHorarioActiva: false,
    },
  });
  mocks.guardarConfiguracion.mockResolvedValue({ ok: true });
});

describe("ConfiguracionNotificacionesPage", () => {
  it("pide crear el centro cuando no hay negocio", () => {
    renderizar(null);
    expect(
      screen.getByRole("heading", {
        name: "Configuración de notificaciones",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(mocks.obtenerConfiguracion).not.toHaveBeenCalled();
  });

  it("carga la configuración y guarda los cambios", async () => {
    const usuario = userEvent.setup();
    renderizar();
    expect(
      await screen.findByLabelText(/Notificaciones de morosidad/),
    ).not.toBeChecked();
    expect(
      screen.getByLabelText(/Recordatorio de morosidad/),
    ).not.toBeChecked();
    expect(screen.getByLabelText(/Baja confirmada/)).toBeChecked();
    expect(screen.getByLabelText(/Baja rechazada/)).toBeChecked();
    expect(screen.getByLabelText(/Cambio de horario/)).not.toBeChecked();

    await usuario.click(screen.getByLabelText(/Notificaciones de morosidad/));
    await usuario.click(screen.getByLabelText(/Recordatorio de morosidad/));
    await usuario.click(screen.getByLabelText(/Baja confirmada/));
    await usuario.click(screen.getByLabelText(/Cambio de horario/));
    await usuario.click(
      screen.getByRole("button", { name: "Guardar configuración" }),
    );

    await waitFor(() => {
      expect(mocks.guardarConfiguracion).toHaveBeenCalledWith(
        {},
        "uid-admin",
        {
          morosidadActiva: true,
          recordatorioHoras: 24,
          bajaConfirmadaActiva: false,
          bajaRechazadaActiva: true,
          cambioHorarioActiva: true,
        },
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Configuración guardada correctamente.",
    );
  });

  it("muestra error y permite reintentar la carga", async () => {
    const usuario = userEvent.setup();
    mocks.obtenerConfiguracion
      .mockResolvedValueOnce({
        ok: false,
        mensaje:
          "No se han podido cargar o guardar las preferencias de notificaciones.",
      })
      .mockResolvedValueOnce({
        ok: true,
        configuracion: {
          morosidadActiva: true,
          recordatorioHoras: 24,
          bajaConfirmadaActiva: true,
          bajaRechazadaActiva: true,
          cambioHorarioActiva: false,
        },
      });
    renderizar();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar o guardar las preferencias de notificaciones.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );
    expect(
      await screen.findByLabelText(/Notificaciones de morosidad/),
    ).toBeChecked();
  });
});
