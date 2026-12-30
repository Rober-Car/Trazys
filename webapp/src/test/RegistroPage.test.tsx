import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type {
  ResultadoInicioSesion,
  ResultadoOperacion,
} from "../data/repositories/autenticacionRepository";
import { RegistroPage } from "../features/auth/RegistroPage";

function renderizarRegistro() {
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
    estado: { tipo: "no-autenticado" },
    errorSesion: null,
    registrar,
    iniciarSesion,
    cerrarSesion,
    recuperarContrasena,
    limpiarErrorSesion,
    actualizarNegocioId: () => undefined,
  };

  render(
    <MemoryRouter initialEntries={["/registro"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <RegistroPage />
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );

  return {
    registrar,
    limpiarErrorSesion,
  };
}

interface DatosRegistro {
  email?: string;
  contrasena?: string;
  confirmacion?: string;
}

async function completarDatos(
  usuario: UserEvent,
  {
    email = "cliente@example.com",
    contrasena = "secreta",
    confirmacion = contrasena,
  }: DatosRegistro = {},
) {
  await usuario.type(
    screen.getByLabelText("Correo electrónico"),
    email,
  );
  await usuario.type(screen.getByLabelText("Contraseña"), contrasena);
  await usuario.type(
    screen.getByLabelText("Repite la contraseña"),
    confirmacion,
  );
  await usuario.click(
    screen.getByRole("checkbox", { name: /Acepto los/ }),
  );
}

describe("RegistroPage", () => {
  it("muestra el formulario, los roles y los enlaces legales", () => {
    renderizarRegistro();

    expect(
      screen.getByRole("heading", { name: "Crear cuenta" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /^Cliente/ }),
    ).toBeChecked();
    expect(
      screen.getByRole("radio", { name: /^Administrador/ }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("link", { name: "Términos de uso" }),
    ).toHaveAttribute("href", "/terminos");
    expect(
      screen.getByRole("link", { name: "Política de privacidad" }),
    ).toHaveAttribute("href", "/privacidad");
    expect(
      screen.getByRole("link", { name: "Iniciar sesión" }),
    ).toHaveAttribute("href", "/login");
  });

  it("valida los campos vacíos y los términos", async () => {
    const usuario = userEvent.setup();
    const { registrar } = renderizarRegistro();

    await usuario.click(
      screen.getByRole("button", { name: "Crear cuenta" }),
    );

    expect(
      screen.getByText("Introduce tu correo electrónico."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce una contraseña."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Repite la contraseña."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Debes aceptar los Términos de uso/),
    ).toBeInTheDocument();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("valida la longitud y la confirmación de la contraseña", async () => {
    const usuario = userEvent.setup();
    const { registrar } = renderizarRegistro();

    await completarDatos(usuario, {
      contrasena: "123",
      confirmacion: "456",
    });
    await usuario.click(
      screen.getByRole("button", { name: "Crear cuenta" }),
    );

    expect(
      screen.getByText(
        "La contraseña debe tener al menos 6 caracteres.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Las contraseñas no coinciden."),
    ).toBeInTheDocument();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("crea una cuenta CLIENTE por defecto con el correo recortado", async () => {
    const usuario = userEvent.setup();
    const { registrar, limpiarErrorSesion } = renderizarRegistro();

    await completarDatos(usuario, {
      email: "  cliente@example.com  ",
    });
    await usuario.click(
      screen.getByRole("button", { name: "Crear cuenta" }),
    );

    await waitFor(() => {
      expect(registrar).toHaveBeenCalledWith(
        "cliente@example.com",
        "secreta",
        "CLIENTE",
      );
    });
    expect(limpiarErrorSesion).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("permite crear una cuenta ADMIN", async () => {
    const usuario = userEvent.setup();
    const { registrar } = renderizarRegistro();

    await usuario.click(
      screen.getByRole("radio", { name: /^Administrador/ }),
    );
    await completarDatos(usuario);

    await usuario.click(
      screen.getByRole("button", { name: "Crear cuenta" }),
    );

    await waitFor(() => {
      expect(registrar).toHaveBeenCalledWith(
        "cliente@example.com",
        "secreta",
        "ADMIN",
      );
    });
  });

  it("muestra el error devuelto por el registro", async () => {
    const usuario = userEvent.setup();
    const { registrar } = renderizarRegistro();
    registrar.mockResolvedValue({
      ok: false,
      mensaje:
        "Ya existe una cuenta con este correo. Prueba a iniciar sesión.",
    });

    await completarDatos(usuario);
    await usuario.click(
      screen.getByRole("button", { name: "Crear cuenta" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya existe una cuenta con este correo. Prueba a iniciar sesión.",
    );
  });

  it("alterna la visibilidad de las contraseñas", async () => {
    const usuario = userEvent.setup();
    renderizarRegistro();

    const contrasena = screen.getByLabelText("Contraseña");
    const confirmacion = screen.getByLabelText("Repite la contraseña");
    expect(contrasena).toHaveAttribute("type", "password");
    expect(confirmacion).toHaveAttribute("type", "password");

    await usuario.click(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    );
    expect(contrasena).toHaveAttribute("type", "text");

    await usuario.click(
      screen.getByRole("button", {
        name: "Mostrar confirmación de contraseña",
      }),
    );
    expect(confirmacion).toHaveAttribute("type", "text");
  });
});
