import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type {
  EstadoAutenticacion,
  ValorAutenticacionContexto,
} from "../app/auth/tipos";
import type {
  ResultadoInicioSesion,
  ResultadoOperacion,
} from "../data/repositories/autenticacionRepository";
import { LoginPage } from "../features/auth/LoginPage";

interface OpcionesLogin {
  estado?: EstadoAutenticacion;
  errorSesion?: string | null;
}

function renderizarLogin(opciones: OpcionesLogin = {}) {
  const registrar = vi.fn(
    async (): Promise<ResultadoInicioSesion> => ({ ok: true }),
  );
  const iniciarSesion = vi.fn(
    async (): Promise<ResultadoInicioSesion> => ({ ok: true }),
  );
  const cerrarSesion = vi.fn(async (): Promise<void> => undefined);
  const recuperarContrasena = vi.fn(
    async (): Promise<ResultadoOperacion> => ({ ok: true }),
  );
  const limpiarErrorSesion = vi.fn();

  const valor: ValorAutenticacionContexto = {
    estado: opciones.estado ?? { tipo: "no-autenticado" },
    errorSesion: opciones.errorSesion ?? null,
    registrar,
    iniciarSesion,
    cerrarSesion,
    recuperarContrasena,
    limpiarErrorSesion,
    actualizarNegocioId: () => undefined,
  };

  render(
    <MemoryRouter initialEntries={["/login"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <LoginPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );

  return {
    registrar,
    iniciarSesion,
    cerrarSesion,
    recuperarContrasena,
    limpiarErrorSesion,
  };
}

describe("LoginPage", () => {
  it("valida que el correo y la contraseña estén presentes", async () => {
    const usuario = userEvent.setup();
    const { iniciarSesion } = renderizarLogin();

    await usuario.click(
      screen.getByRole("button", { name: "Iniciar sesión" }),
    );

    expect(
      screen.getByText("Introduce tu correo electrónico."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce tu contraseña."),
    ).toBeInTheDocument();
    expect(iniciarSesion).not.toHaveBeenCalled();
  });

  it("valida el formato del correo antes de enviar", async () => {
    const usuario = userEvent.setup();
    const { iniciarSesion } = renderizarLogin();

    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "correo-invalido",
    );
    await usuario.type(screen.getByLabelText("Contraseña"), "secreta");
    await usuario.click(
      screen.getByRole("button", { name: "Iniciar sesión" }),
    );

    expect(
      screen.getByText("Introduce un correo electrónico válido."),
    ).toBeInTheDocument();
    expect(iniciarSesion).not.toHaveBeenCalled();
  });

  it("envía el correo recortado y la contraseña sin recortar", async () => {
    const usuario = userEvent.setup();
    const { iniciarSesion, limpiarErrorSesion } = renderizarLogin();

    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "  persona@example.com  ",
    );
    await usuario.type(screen.getByLabelText("Contraseña"), "secreta");
    await usuario.click(
      screen.getByRole("button", { name: "Iniciar sesión" }),
    );

    await waitFor(() => {
      expect(iniciarSesion).toHaveBeenCalledWith(
        "persona@example.com",
        "secreta",
      );
    });
    expect(limpiarErrorSesion).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("muestra el error devuelto por el inicio de sesión", async () => {
    const usuario = userEvent.setup();
    const { iniciarSesion } = renderizarLogin();
    iniciarSesion.mockResolvedValue({
      ok: false,
      mensaje: "El correo o la contraseña no son correctos.",
    });

    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "persona@example.com",
    );
    await usuario.type(screen.getByLabelText("Contraseña"), "incorrecta");
    await usuario.click(
      screen.getByRole("button", { name: "Iniciar sesión" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El correo o la contraseña no son correctos.",
    );
  });

  it("muestra el error de sesión procedente del contexto", () => {
    renderizarLogin({
      errorSesion: "Tu cuenta está desactivada. Contacta con el centro.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tu cuenta está desactivada. Contacta con el centro.",
    );
  });

  it("permite mostrar y ocultar la contraseña", async () => {
    const usuario = userEvent.setup();
    renderizarLogin();
    const campoContrasena = screen.getByLabelText("Contraseña");

    expect(campoContrasena).toHaveAttribute("type", "password");

    await usuario.click(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    );
    expect(campoContrasena).toHaveAttribute("type", "text");

    const botonOcultar = screen.getByRole("button", {
      name: "Ocultar contraseña",
    });
    expect(botonOcultar).toHaveAttribute("aria-pressed", "true");

    await usuario.click(botonOcultar);
    expect(campoContrasena).toHaveAttribute("type", "password");
  });

  it("solicita la recuperación de contraseña con el correo recortado", async () => {
    const usuario = userEvent.setup();
    const { recuperarContrasena, limpiarErrorSesion } = renderizarLogin();
    recuperarContrasena.mockResolvedValue({
      ok: true,
      mensaje:
        "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.",
    });

    await usuario.click(
      screen.getByRole("button", {
        name: "¿Has olvidado tu contraseña?",
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Recuperar contraseña" }),
    ).toBeInTheDocument();

    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "  persona@example.com  ",
    );
    await usuario.click(
      screen.getByRole("button", {
        name: "Enviar enlace de recuperación",
      }),
    );

    await waitFor(() => {
      expect(recuperarContrasena).toHaveBeenCalledWith(
        "persona@example.com",
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.",
    );
    expect(limpiarErrorSesion).toHaveBeenCalled();
  });

  it("ofrece un enlace para crear una cuenta", () => {
    renderizarLogin();

    expect(
      screen.getByRole("link", { name: "Crear cuenta" }),
    ).toHaveAttribute("href", "/registro");
  });

  it("muestra los fallos reales al solicitar la recuperación", async () => {
    const usuario = userEvent.setup();
    const { recuperarContrasena } = renderizarLogin();
    recuperarContrasena.mockResolvedValue({
      ok: false,
      mensaje:
        "No se ha podido enviar el correo. Comprueba tu conexión e inténtalo de nuevo.",
    });

    await usuario.click(
      screen.getByRole("button", {
        name: "¿Has olvidado tu contraseña?",
      }),
    );
    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "persona@example.com",
    );
    await usuario.click(
      screen.getByRole("button", {
        name: "Enviar enlace de recuperación",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido enviar el correo. Comprueba tu conexión e inténtalo de nuevo.",
    );
  });

  it("permite volver al inicio de sesión conservando el correo", async () => {
    const usuario = userEvent.setup();
    renderizarLogin();

    await usuario.type(
      screen.getByLabelText("Correo electrónico"),
      "persona@example.com",
    );
    await usuario.click(
      screen.getByRole("button", {
        name: "¿Has olvidado tu contraseña?",
      }),
    );
    await usuario.click(
      screen.getByRole("button", { name: "Volver a iniciar sesión" }),
    );

    expect(
      screen.getByRole("heading", { name: "Iniciar sesión" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Correo electrónico")).toHaveValue(
      "persona@example.com",
    );
  });
});
