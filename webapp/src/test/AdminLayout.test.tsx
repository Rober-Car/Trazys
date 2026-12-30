import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { UsuarioTrazys } from "../data/models/usuario";
import { LayoutArea } from "../layouts/LayoutArea";

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: () => ({
    disponible: false,
    db: null,
    auth: null,
    storage: null,
    app: null,
    configuracion: null,
  }),
}));

function renderizarAdmin() {
  const usuario: UsuarioTrazys = {
    uid: "uid-admin",
    email: "admin@example.com",
    rol: "ADMIN",
    activo: true,
    clienteId: null,
    negocioId: null,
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
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <Routes>
          <Route
            path="/admin"
            element={<LayoutArea tituloArea="Administración" />}
          >
            <Route index element={<p>Contenido del panel</p>} />
          </Route>
        </Routes>
      </ContextoAutenticacion.Provider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("layout de administración", () => {
  it("muestra sidebar, topbar y contenido", () => {
    renderizarAdmin();
    expect(
      screen.getByRole("complementary", {
        name: "Menú de administración",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Contenido del panel")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Panel principal" }),
    ).toHaveAttribute("href", "/admin");
    expect(
      screen.getByRole("link", { name: "Clientes" }),
    ).toHaveAttribute("href", "/admin/clientes");
    expect(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeInTheDocument();
  });

  it("permite contraer el menú y abrir el menú móvil", async () => {
    const usuario = userEvent.setup();
    const { container } = renderizarAdmin();
    const shell = container.querySelector(".admin-shell");
    expect(shell).not.toHaveClass("admin-shell--contraido");

    await usuario.click(
      screen.getByRole("button", { name: "Contraer menú" }),
    );
    expect(shell).toHaveClass("admin-shell--contraido");
    expect(
      screen.getByRole("button", { name: "Expandir menú" }),
    ).toHaveAttribute("aria-expanded", "false");

    await usuario.click(
      screen.getByRole("button", { name: "Expandir menú" }),
    );
    expect(shell).not.toHaveClass("admin-shell--contraido");

    await usuario.click(
      screen.getByRole("button", { name: "Abrir menú" }),
    );
    expect(shell).toHaveClass("admin-shell--menu-abierto");
    await usuario.click(
      screen.getAllByRole("button", { name: "Cerrar menú" })[0],
    );
    expect(shell).not.toHaveClass("admin-shell--menu-abierto");
  });
});
