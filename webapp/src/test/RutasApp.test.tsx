import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: () => ({
    disponible: false,
    variablesFaltantes: ["VITE_FIREBASE_API_KEY"],
  }),
}));
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type {
  EstadoAutenticacion,
  ValorAutenticacionContexto,
} from "../app/auth/tipos";
import { RutasApp } from "../app/rutas/RutasApp";
import type { RolUsuario, UsuarioTrazys } from "../data/models/usuario";

function crearUsuario(rol: RolUsuario): UsuarioTrazys {
  return {
    uid: rol === "ADMIN" ? "uid-admin" : "uid-cliente",
    email: rol === "ADMIN" ? "admin@example.com" : "cliente@example.com",
    rol,
    activo: true,
    clienteId: rol === "ADMIN" ? null : 5,
    negocioId: "negocio-1",
  };
}

function renderizar(
  ruta: string,
  estado: EstadoAutenticacion,
  extras: Partial<ValorAutenticacionContexto> = {},
) {
  const valor: ValorAutenticacionContexto = {
    estado,
    errorSesion: null,
    registrar: async () => ({ ok: true }),
    iniciarSesion: async () => ({ ok: true }),
    cerrarSesion: async () => undefined,
    recuperarContrasena: async () => ({ ok: true }),
    limpiarErrorSesion: () => undefined,
    actualizarNegocioId: () => undefined,
    ...extras,
  };

  return render(
    <ContextoAutenticacion.Provider value={valor}>
      <MemoryRouter initialEntries={[ruta]}>
        <RutasApp />
      </MemoryRouter>
    </ContextoAutenticacion.Provider>,
  );
}

describe("RutasApp", () => {
  it.each(["/", "/login", "/admin", "/admin/otra", "/cliente", "/desconocida"])(
    "redirige a /login sin sesión desde %s",
    async (ruta) => {
      renderizar(ruta, { tipo: "no-autenticado" });

      expect(
        await screen.findByRole("heading", { name: "Iniciar sesión" }),
      ).toBeInTheDocument();
    },
  );

  it.each([
    ["ADMIN", "/", "Panel principal"],
    ["ADMIN", "/login", "Panel principal"],
    ["ADMIN", "/registro", "Panel principal"],
    ["ADMIN", "/admin", "Panel principal"],
    ["ADMIN", "/cliente", "Panel principal"],
    ["CLIENTE", "/", "Tu espacio Trazys"],
    ["CLIENTE", "/login", "Tu espacio Trazys"],
    ["CLIENTE", "/registro", "Tu espacio Trazys"],
    ["CLIENTE", "/cliente", "Tu espacio Trazys"],
    ["CLIENTE", "/admin", "Tu espacio Trazys"],
  ] as const)(
    "lleva al %s autenticado en %s a su área",
    async (rol, ruta, tituloEsperado) => {
      renderizar(ruta, {
        tipo: "autenticado",
        usuario: crearUsuario(rol),
      });

      expect(
        await screen.findByRole("heading", { name: tituloEsperado }),
      ).toBeInTheDocument();
    },
  );

  it("muestra el registro de cuentas sin sesión", async () => {
    renderizar("/registro", { tipo: "no-autenticado" });

    expect(
      await screen.findByRole("heading", { name: "Crear cuenta" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /^Cliente/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /^Administrador/ }),
    ).toBeInTheDocument();
  });

  it("muestra el área de administración con usuario, cierre de sesión y legales", async () => {
    renderizar("/admin", {
      tipo: "autenticado",
      usuario: crearUsuario("ADMIN"),
    });

    expect(
      await screen.findByRole("heading", {
        name: "Panel principal",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("admin@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Privacidad" }),
    ).toHaveAttribute("href", "/privacidad");
    expect(
      screen.getByRole("link", { name: "Términos" }),
    ).toHaveAttribute("href", "/terminos");
    expect(
      screen.getByRole("link", { name: "Eliminar cuenta" }),
    ).toHaveAttribute("href", "/eliminar-cuenta");
    expect(
      screen.getByRole("link", {
        name: "Trazys, ir al inicio de Administración",
      }),
    ).toHaveAttribute("href", "/admin");
    expect(
      screen.getByRole("link", { name: /Centro/ }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(
      screen.getByRole("link", { name: /Actividades/ }),
    ).toHaveAttribute("href", "/admin/actividades");
    expect(
      screen.getByRole("link", { name: /Sesiones/ }),
    ).toHaveAttribute("href", "/admin/sesiones");
    expect(
      screen.getByRole("link", { name: /Reservas/ }),
    ).toHaveAttribute("href", "/admin/reservas");
    expect(
      screen.getByRole("link", { name: /Clientes/ }),
    ).toHaveAttribute("href", "/admin/clientes");
    expect(
      screen.getByRole("link", { name: /Notificaciones/ }),
    ).toHaveAttribute("href", "/admin/notificaciones");
    expect(
      screen.getByRole("link", { name: /Economía/ }),
    ).toHaveAttribute("href", "/admin/economia");
    expect(
      screen.getByRole("link", { name: /Solicitudes/ }),
    ).toHaveAttribute("href", "/admin/solicitudes");
    expect(
      screen.getByRole("link", { name: /Ajustes/ }),
    ).toHaveAttribute("href", "/admin/ajustes");
    expect(
      screen.getByRole("link", { name: /Denuncias/ }),
    ).toHaveAttribute("href", "/admin/denuncias");
  });

  it("muestra el módulo Centro en /admin/centro", async () => {
    renderizar("/admin/centro", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Centro" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Configura tu centro" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("muestra el módulo Actividades en /admin/actividades", async () => {
    renderizar("/admin/actividades", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Actividades" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("muestra el módulo Sesiones en /admin/sesiones", async () => {
    renderizar("/admin/sesiones", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Sesiones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("muestra el módulo Reservas en /admin/reservas", async () => {
    renderizar("/admin/reservas", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Reservas" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("muestra el módulo Notificaciones en /admin/notificaciones", async () => {
    renderizar("/admin/notificaciones", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Notificaciones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
  });

  it("muestra las rutas de crear y configurar notificaciones", async () => {
    const { unmount } = renderizar("/admin/notificaciones/nueva", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Nueva notificación" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Volver a notificaciones" }),
    ).toHaveAttribute("href", "/admin/notificaciones");
    unmount();

    renderizar("/admin/notificaciones/configuracion", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });
    expect(
      await screen.findByRole("heading", {
        name: "Configuración de notificaciones",
      }),
    ).toBeInTheDocument();
  });

  it("muestra el módulo Ajustes en /admin/ajustes", async () => {
    renderizar("/admin/ajustes", {
      tipo: "autenticado",
      usuario: crearUsuario("ADMIN"),
    });

    expect(
      await screen.findByRole("heading", { name: "Ajustes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Volver al panel" }),
    ).toHaveAttribute("href", "/admin");
    expect(
      screen.getAllByText("admin@example.com").length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("muestra el módulo Solicitudes en /admin/solicitudes", async () => {
    renderizar("/admin/solicitudes", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Solicitudes de baja" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
  });

  it("muestra el módulo Economía en /admin/economia", async () => {
    renderizar("/admin/economia", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Economía" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
  });

  it("muestra el módulo Clientes en /admin/clientes", async () => {
    renderizar("/admin/clientes", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Clientes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(
      screen.getByRole("link", { name: "Clientes" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("complementary", {
        name: "Menú de administración",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "← Volver al panel" }),
    ).not.toBeInTheDocument();
  });

  it("muestra el formulario de alta en /admin/clientes/nuevo", async () => {
    renderizar("/admin/clientes/nuevo", {
      tipo: "autenticado",
      usuario: { ...crearUsuario("ADMIN"), negocioId: null },
    });

    expect(
      await screen.findByRole("heading", { name: "Nuevo cliente" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Volver a clientes" }),
    ).toHaveAttribute("href", "/admin/clientes");
  });

  it("muestra el área de cliente con sus módulos base", async () => {
    renderizar("/cliente", {
      tipo: "autenticado",
      usuario: crearUsuario("CLIENTE"),
    });

    expect(
      await screen.findByRole("heading", { name: "Tu espacio Trazys" }),
    ).toBeInTheDocument();
    expect(screen.getByText("cliente@example.com")).toBeInTheDocument();
    for (const titulo of [
      "Reservas",
      "Rutinas",
      "Horario del centro",
      "Actividades",
      "Ajustes",
      "Notificaciones",
    ]) {
      expect(
        screen.getByRole("heading", { name: titulo }),
      ).toBeInTheDocument();
    }
    expect(
      screen.getByRole("link", {
        name: "Trazys, ir al inicio de Cliente",
      }),
    ).toHaveAttribute("href", "/cliente");
    expect(
      screen.getByRole("link", { name: /Reservas/ }),
    ).toHaveAttribute("href", "/cliente/reservas");
    expect(
      screen.getByRole("link", { name: /Horario del centro/ }),
    ).toHaveAttribute("href", "/cliente/horario");
    expect(
      screen.getByRole("link", { name: /Ajustes/ }),
    ).toHaveAttribute("href", "/cliente/ajustes");
    expect(
      screen.getByRole("link", { name: /Notificaciones/ }),
    ).toHaveAttribute("href", "/cliente/notificaciones");
    expect(
      screen.getByRole("link", { name: /Rutinas/ }),
    ).toHaveAttribute("href", "/cliente/rutinas");
  });

  it("muestra las rutas base del cliente", async () => {
    renderizar("/cliente/perfil", {
      tipo: "autenticado",
      usuario: crearUsuario("CLIENTE"),
    });
    expect(
      await screen.findByRole("heading", { name: "Mi perfil" }),
    ).toBeInTheDocument();

    for (const [ruta, titulo] of [
      ["/cliente/reservas", "Reservas"],
      ["/cliente/rutinas", "Rutinas"],
      ["/cliente/notificaciones", "Notificaciones"],
      ["/cliente/vincular", "Vincularme a un centro"],
      ["/cliente/horario", "Horario del centro"],
      ["/cliente/actividades", "Horario de actividades"],
      ["/cliente/ajustes", "Ajustes"],
    ] as const) {
      const { unmount } = renderizar(ruta, {
        tipo: "autenticado",
        usuario: crearUsuario("CLIENTE"),
      });
      expect(
        await screen.findByRole("heading", { name: titulo }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("muestra el estado de carga mientras se comprueba la sesión", () => {
    renderizar("/admin", { tipo: "cargando" });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Comprobando tu sesión…",
    );
    expect(
      screen.queryByRole("heading", { name: "Iniciar sesión" }),
    ).not.toBeInTheDocument();
  });

  it("muestra la configuración pendiente y las variables ausentes", () => {
    renderizar("/login", {
      tipo: "sin-configuracion",
      variablesFaltantes: [
        "VITE_FIREBASE_API_KEY",
        "VITE_FIREBASE_APP_ID",
      ],
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Configuración pendiente",
    );
    expect(screen.getByText("VITE_FIREBASE_API_KEY")).toBeInTheDocument();
    expect(screen.getByText("VITE_FIREBASE_APP_ID")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Iniciar sesión" }),
    ).not.toBeInTheDocument();
  });
});
