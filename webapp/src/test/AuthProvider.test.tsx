import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventoSesion } from "../data/repositories/autenticacionRepository";
import type { UsuarioTrazys } from "../data/models/usuario";
import { AuthProvider } from "../app/auth/AuthProvider";
import { useAuth } from "../app/auth/contextoAuth";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  crearRepositorioAutenticacion: vi.fn(),
  observarSesion: vi.fn(),
  registrar: vi.fn(),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  recuperarContrasena: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/autenticacionRepository", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../data/repositories/autenticacionRepository")
    >();
  return {
    ...actual,
    crearRepositorioAutenticacion: mocks.crearRepositorioAutenticacion,
  };
});

const USUARIO_ADMIN: UsuarioTrazys = {
  uid: "uid-admin",
  email: "admin@example.com",
  rol: "ADMIN",
  activo: true,
  clienteId: null,
  negocioId: "negocio-1",
};

const USUARIO_CLIENTE: UsuarioTrazys = {
  uid: "uid-cliente",
  email: "cliente@example.com",
  rol: "CLIENTE",
  activo: true,
  clienteId: 3,
  negocioId: "negocio-1",
};

function configurarRepositorio() {
  let manejador: ((evento: EventoSesion) => void) | null = null;
  const cancelar = vi.fn();

  mocks.observarSesion.mockImplementation((...argumentos: unknown[]) => {
    manejador = argumentos[0] as (evento: EventoSesion) => void;
    return cancelar;
  });

  mocks.crearRepositorioAutenticacion.mockReturnValue({
    observarSesion: mocks.observarSesion,
    registrar: mocks.registrar,
    iniciarSesion: mocks.iniciarSesion,
    cerrarSesion: mocks.cerrarSesion,
    recuperarContrasena: mocks.recuperarContrasena,
  });

  return {
    emitir(evento: EventoSesion) {
      manejador?.(evento);
    },
    cancelar,
  };
}

let controlador: ReturnType<typeof configurarRepositorio>;

beforeEach(() => {
  mocks.obtenerServiciosFirebase.mockReset();
  mocks.crearRepositorioAutenticacion.mockReset();
  mocks.observarSesion.mockReset();
  mocks.registrar.mockReset();
  mocks.iniciarSesion.mockReset();
  mocks.cerrarSesion.mockReset();
  mocks.recuperarContrasena.mockReset();

  mocks.obtenerServiciosFirebase.mockReturnValue({
    disponible: true,
    auth: {},
    db: {},
    app: {},
    configuracion: {},
  });
  mocks.registrar.mockResolvedValue({
    ok: true,
    usuario: USUARIO_CLIENTE,
  });
  mocks.iniciarSesion.mockResolvedValue({
    ok: true,
    usuario: USUARIO_ADMIN,
  });
  mocks.cerrarSesion.mockResolvedValue(undefined);
  mocks.recuperarContrasena.mockResolvedValue({
    ok: true,
    mensaje:
      "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.",
  });

  controlador = configurarRepositorio();
});

function Consumidor() {
  const auth = useAuth();
  const [resultadoRegistro, setResultadoRegistro] = useState("");
  const [resultadoInicio, setResultadoInicio] = useState("");
  const [resultadoRecuperacion, setResultadoRecuperacion] = useState("");

  async function manejarRegistro() {
    const resultado = await auth.registrar(
      "cliente@example.com",
      "secreto",
      "CLIENTE",
    );
    setResultadoRegistro(resultado.mensaje ?? "ok");
  }

  async function manejarInicio() {
    const resultado = await auth.iniciarSesion(
      "admin@example.com",
      "secreto",
    );
    setResultadoInicio(resultado.mensaje ?? "ok");
  }

  async function manejarRecuperacion() {
    const resultado = await auth.recuperarContrasena(
      "persona@example.com",
    );
    setResultadoRecuperacion(resultado.mensaje ?? "ok");
  }

  return (
    <div>
      <output data-testid="estado">{JSON.stringify(auth.estado)}</output>
      <output data-testid="error">{auth.errorSesion ?? ""}</output>
      <output data-testid="resultado-registro">{resultadoRegistro}</output>
      <output data-testid="resultado-inicio">{resultadoInicio}</output>
      <output data-testid="resultado-recuperacion">
        {resultadoRecuperacion}
      </output>
      <button type="button" onClick={() => void manejarRegistro()}>
        registrar
      </button>
      <button type="button" onClick={() => void manejarInicio()}>
        iniciar
      </button>
      <button type="button" onClick={() => void auth.cerrarSesion()}>
        cerrar
      </button>
      <button type="button" onClick={() => void manejarRecuperacion()}>
        recuperar
      </button>
      <button type="button" onClick={auth.limpiarErrorSesion}>
        limpiar
      </button>
      <button
        type="button"
        onClick={() => auth.actualizarNegocioId("uid-admin")}
      >
        actualizar-negocio
      </button>
    </div>
  );
}

function renderizarProveedor() {
  return render(
    <AuthProvider>
      <Consumidor />
    </AuthProvider>,
  );
}

describe("AuthProvider", () => {
  it("expone la configuración pendiente sin inicializar el repositorio", () => {
    mocks.obtenerServiciosFirebase.mockReturnValue({
      disponible: false,
      variablesFaltantes: [
        "VITE_FIREBASE_API_KEY",
        "VITE_FIREBASE_APP_ID",
      ],
    });

    renderizarProveedor();

    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"sin-configuracion","variablesFaltantes":["VITE_FIREBASE_API_KEY","VITE_FIREBASE_APP_ID"]}',
    );
    expect(mocks.crearRepositorioAutenticacion).not.toHaveBeenCalled();
    expect(mocks.observarSesion).not.toHaveBeenCalled();
  });

  it("empieza comprobando la sesión y aplica los eventos del observador", () => {
    const { unmount } = renderizarProveedor();

    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"cargando"}',
    );
    expect(mocks.crearRepositorioAutenticacion).toHaveBeenCalledWith(
      {},
      {},
    );
    expect(mocks.observarSesion).toHaveBeenCalledTimes(1);

    act(() => {
      controlador.emitir({ tipo: "usuario", usuario: USUARIO_CLIENTE });
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({ tipo: "autenticado", usuario: USUARIO_CLIENTE }),
    );

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );

    unmount();
    expect(controlador.cancelar).toHaveBeenCalledTimes(1);
  });

  it("muestra el motivo de un perfil inválido y lo limpia al autenticar", () => {
    renderizarProveedor();

    act(() => {
      controlador.emitir({
        tipo: "perfil-invalido",
        mensaje: "Tu cuenta está desactivada. Contacta con el centro.",
      });
    });

    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );
    expect(screen.getByTestId("error")).toHaveTextContent(
      "Tu cuenta está desactivada. Contacta con el centro.",
    );

    act(() => {
      controlador.emitir({ tipo: "usuario", usuario: USUARIO_ADMIN });
    });

    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({ tipo: "autenticado", usuario: USUARIO_ADMIN }),
    );
    expect(screen.getByTestId("error")).toHaveTextContent("");
  });

  it("actualiza el estado al registrar una cuenta correctamente", async () => {
    const usuario = userEvent.setup();
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });

    await usuario.click(screen.getByRole("button", { name: "registrar" }));

    await waitFor(() => {
      expect(mocks.registrar).toHaveBeenCalledWith(
        "cliente@example.com",
        "secreto",
        "CLIENTE",
      );
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({ tipo: "autenticado", usuario: USUARIO_CLIENTE }),
    );
    expect(screen.getByTestId("resultado-registro")).toHaveTextContent("ok");
  });

  it("propaga el error de registro sin autenticar", async () => {
    const usuario = userEvent.setup();
    mocks.registrar.mockResolvedValue({
      ok: false,
      mensaje:
        "Ya existe una cuenta con este correo. Prueba a iniciar sesión.",
    });
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });

    await usuario.click(screen.getByRole("button", { name: "registrar" }));

    await waitFor(() => {
      expect(screen.getByTestId("resultado-registro")).toHaveTextContent(
        "Ya existe una cuenta con este correo. Prueba a iniciar sesión.",
      );
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );
  });

  it("actualiza el estado al iniciar sesión correctamente", async () => {
    const usuario = userEvent.setup();
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });

    await usuario.click(screen.getByRole("button", { name: "iniciar" }));

    await waitFor(() => {
      expect(mocks.iniciarSesion).toHaveBeenCalledWith(
        "admin@example.com",
        "secreto",
      );
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({ tipo: "autenticado", usuario: USUARIO_ADMIN }),
    );
    expect(screen.getByTestId("resultado-inicio")).toHaveTextContent("ok");
  });

  it("propaga el error de inicio de sesión sin autenticar", async () => {
    const usuario = userEvent.setup();
    mocks.iniciarSesion.mockResolvedValue({
      ok: false,
      mensaje: "El correo o la contraseña no son correctos.",
    });
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });

    await usuario.click(screen.getByRole("button", { name: "iniciar" }));

    await waitFor(() => {
      expect(screen.getByTestId("resultado-inicio")).toHaveTextContent(
        "El correo o la contraseña no son correctos.",
      );
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );
  });

  it("informa si no puede cerrar la sesión y la cierra cuando lo consigue", async () => {
    const usuario = userEvent.setup();
    mocks.cerrarSesion.mockRejectedValueOnce(new Error("sin conexión"));
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "usuario", usuario: USUARIO_ADMIN });
    });

    await usuario.click(screen.getByRole("button", { name: "cerrar" }));

    await waitFor(() => {
      expect(screen.getByTestId("error")).toHaveTextContent(
        "No se ha podido cerrar la sesión. Inténtalo de nuevo.",
      );
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({ tipo: "autenticado", usuario: USUARIO_ADMIN }),
    );

    await usuario.click(screen.getByRole("button", { name: "cerrar" }));

    await waitFor(() => {
      expect(mocks.cerrarSesion).toHaveBeenCalledTimes(2);
    });
    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });
    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );
    expect(screen.getByTestId("error")).toHaveTextContent("");
  });

  it("propaga el resultado de recuperar contraseña", async () => {
    const usuario = userEvent.setup();
    renderizarProveedor();

    await usuario.click(screen.getByRole("button", { name: "recuperar" }));

    await waitFor(() => {
      expect(mocks.recuperarContrasena).toHaveBeenCalledWith(
        "persona@example.com",
      );
    });
    expect(screen.getByTestId("resultado-recuperacion")).toHaveTextContent(
      "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.",
    );
  });

  it("actualiza el negocioId de la sesión autenticada", async () => {
    const usuario = userEvent.setup();
    const adminSinNegocio = { ...USUARIO_ADMIN, negocioId: null };
    renderizarProveedor();

    act(() => {
      controlador.emitir({
        tipo: "usuario",
        usuario: adminSinNegocio,
      });
    });

    await usuario.click(
      screen.getByRole("button", { name: "actualizar-negocio" }),
    );

    expect(screen.getByTestId("estado")).toHaveTextContent(
      JSON.stringify({
        tipo: "autenticado",
        usuario: { ...adminSinNegocio, negocioId: "uid-admin" },
      }),
    );
  });

  it("ignora la actualización del negocioId sin sesión autenticada", async () => {
    const usuario = userEvent.setup();
    renderizarProveedor();

    act(() => {
      controlador.emitir({ tipo: "sin-sesion" });
    });

    await usuario.click(
      screen.getByRole("button", { name: "actualizar-negocio" }),
    );

    expect(screen.getByTestId("estado")).toHaveTextContent(
      '{"tipo":"no-autenticado"}',
    );
  });
});
