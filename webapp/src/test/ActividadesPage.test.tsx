import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContextoAutenticacion } from "../app/auth/contextoAuth";
import type { ValorAutenticacionContexto } from "../app/auth/tipos";
import type { Actividad } from "../data/models/actividad";
import type { UsuarioTrazys } from "../data/models/usuario";
import { ActividadesPage } from "../features/admin/ActividadesPage";

const mocks = vi.hoisted(() => ({
  obtenerServiciosFirebase: vi.fn(),
  listarActividades: vi.fn(),
  crearActividad: vi.fn(),
  actualizarActividad: vi.fn(),
  darDeBajaActividad: vi.fn(),
  eliminarActividad: vi.fn(),
  reactivarActividad: vi.fn(),
}));

vi.mock("../app/firebase/cliente", () => ({
  obtenerServiciosFirebase: mocks.obtenerServiciosFirebase,
}));

vi.mock("../data/repositories/actividadRepository", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../data/repositories/actividadRepository")
    >();
  return {
    ...actual,
    listarActividades: mocks.listarActividades,
    crearActividad: mocks.crearActividad,
    actualizarActividad: mocks.actualizarActividad,
    darDeBajaActividad: mocks.darDeBajaActividad,
    eliminarActividad: mocks.eliminarActividad,
    reactivarActividad: mocks.reactivarActividad,
  };
});

const CROSSFIT: Actividad = {
  idServicio: 2_000_000_001,
  negocioId: "uid-admin",
  nombre: "CrossFit",
  descripcion: "Entrenamiento funcional",
  activo: true,
  precio: 30,
  permiteCombinarDia: true,
};

const PILATES: Actividad = {
  idServicio: 2_000_000_002,
  negocioId: "uid-admin",
  nombre: "Pilates",
  descripcion: "Trabajo de core",
  activo: false,
  precio: 12.5,
  permiteCombinarDia: false,
};

function renderizarActividades(
  opciones: { negocioId?: string | null } = {},
) {
  const { negocioId = "uid-admin" } = opciones;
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
    <MemoryRouter initialEntries={["/admin/actividades"]}>
      <ContextoAutenticacion.Provider value={valor}>
        <ActividadesPage />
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
    app: {},
    configuracion: {},
  });
  mocks.listarActividades.mockResolvedValue({
    ok: true,
    actividades: [],
  });
  mocks.crearActividad.mockResolvedValue({ ok: true });
  mocks.actualizarActividad.mockResolvedValue({ ok: true });
  mocks.darDeBajaActividad.mockResolvedValue({ ok: true });
  mocks.eliminarActividad.mockResolvedValue({ ok: true });
  mocks.reactivarActividad.mockResolvedValue({ ok: true });
});

describe("ActividadesPage", () => {
  it("pide crear el centro cuando la cuenta no tiene negocio", () => {
    renderizarActividades({ negocioId: null });

    expect(
      screen.getByRole("heading", { name: "Actividades" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Crea tu centro para empezar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a Centro" }),
    ).toHaveAttribute("href", "/admin/centro");
    expect(mocks.listarActividades).not.toHaveBeenCalled();
  });

  it("carga las actividades activas y de baja", async () => {
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [CROSSFIT, PILATES],
    });
    renderizarActividades();

    expect(
      await screen.findByRole("heading", { name: "CrossFit" }),
    ).toBeInTheDocument();
    expect(mocks.listarActividades).toHaveBeenCalledWith(
      {},
      "uid-admin",
    );
    expect(screen.getByRole("heading", { name: "Pilates" })).toBeInTheDocument();
    expect(screen.getByText("30 €")).toBeInTheDocument();
    expect(screen.getByText("12,50 €")).toBeInTheDocument();
    expect(
      screen.getByText("No permite combinar con otras actividades el mismo día."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Editar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reactivar" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Sesiones" })[0],
    ).toHaveAttribute(
      "href",
      `/admin/sesiones?servicio=${CROSSFIT.idServicio}`,
    );
  });

  it("valida el formulario antes de crear una actividad", async () => {
    const usuario = userEvent.setup();
    renderizarActividades();

    await usuario.click(
      await screen.findByRole("button", { name: "Nueva actividad" }),
    );
    await usuario.click(
      screen.getByRole("button", { name: "Crear actividad" }),
    );

    expect(
      screen.getByText("El nombre de la actividad es obligatorio."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Introduce un precio válido (0 o mayor)."),
    ).toBeInTheDocument();
    expect(mocks.crearActividad).not.toHaveBeenCalled();

    await usuario.type(screen.getByLabelText("Nombre"), "CrossFit");
    await usuario.type(screen.getByLabelText("Precio (€)"), "abc");
    await usuario.click(
      screen.getByRole("button", { name: "Crear actividad" }),
    );
    expect(
      screen.queryByText("El nombre de la actividad es obligatorio."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Introduce un precio válido (0 o mayor)."),
    ).toBeInTheDocument();
    expect(mocks.crearActividad).not.toHaveBeenCalled();
  });

  it("crea una actividad y la añade al catálogo", async () => {
    const usuario = userEvent.setup();
    mocks.crearActividad.mockResolvedValue({
      ok: true,
      actividad: {
        ...CROSSFIT,
        idServicio: 3_000_000_000,
        precio: 12.5,
        permiteCombinarDia: false,
      },
    });
    renderizarActividades();

    await usuario.click(
      await screen.findByRole("button", { name: "Nueva actividad" }),
    );
    await usuario.type(screen.getByLabelText("Nombre"), "CrossFit");
    await usuario.type(
      screen.getByLabelText("Descripción"),
      "Entrenamiento funcional",
    );
    await usuario.type(screen.getByLabelText("Precio (€)"), "12,50");
    const combinar = screen.getByRole("checkbox", {
      name: /Permitir combinar/,
    });
    expect(combinar).toBeChecked();
    await usuario.click(combinar);
    await usuario.click(
      screen.getByRole("button", { name: "Crear actividad" }),
    );

    await waitFor(() => {
      expect(mocks.crearActividad).toHaveBeenCalledWith(
        {},
        "uid-admin",
        {
          nombre: "CrossFit",
          descripcion: "Entrenamiento funcional",
          precio: 12.5,
          permiteCombinarDia: false,
        },
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Actividad creada correctamente.",
    );
    expect(
      screen.getByRole("heading", { name: "CrossFit" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("12,50 €"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Nueva actividad" }),
    ).toBeInTheDocument();
  });

  it("muestra el error de creación y conserva el formulario", async () => {
    const usuario = userEvent.setup();
    mocks.crearActividad.mockResolvedValue({
      ok: false,
      mensaje: "No tienes permisos para gestionar las actividades.",
    });
    renderizarActividades();

    await usuario.click(
      await screen.findByRole("button", { name: "Nueva actividad" }),
    );
    await usuario.type(screen.getByLabelText("Nombre"), "CrossFit");
    await usuario.type(screen.getByLabelText("Precio (€)"), "30");
    await usuario.click(
      screen.getByRole("button", { name: "Crear actividad" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No tienes permisos para gestionar las actividades.",
    );
    expect(
      screen.getByRole("heading", { name: "Nueva actividad" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre")).toHaveValue("CrossFit");
    expect(screen.getByLabelText("Precio (€)")).toHaveValue("30");
  });

  it("edita una actividad activa", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [CROSSFIT, PILATES],
    });
    renderizarActividades();
    await screen.findByRole("heading", { name: "CrossFit" });

    await usuario.click(
      screen.getByRole("button", { name: "Editar" }),
    );
    expect(
      screen.getByRole("heading", { name: "Editar actividad" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre")).toHaveValue("CrossFit");
    expect(screen.getByLabelText("Precio (€)")).toHaveValue("30");
    expect(
      screen.getByRole("checkbox", { name: /Permitir combinar/ }),
    ).toBeChecked();

    const nombre = screen.getByLabelText("Nombre");
    const precio = screen.getByLabelText("Precio (€)");
    await usuario.clear(nombre);
    await usuario.type(nombre, "CrossFit Avanzado");
    await usuario.clear(precio);
    await usuario.type(precio, "35,5");
    await usuario.click(
      screen.getByRole("checkbox", { name: /Permitir combinar/ }),
    );
    await usuario.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    await waitFor(() => {
      expect(mocks.actualizarActividad).toHaveBeenCalledWith(
        {},
        CROSSFIT.idServicio,
        {
          nombre: "CrossFit Avanzado",
          descripcion: "Entrenamiento funcional",
          precio: 35.5,
          permiteCombinarDia: false,
        },
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Cambios guardados correctamente.",
    );
    expect(
      screen.getByRole("heading", { name: "CrossFit Avanzado" }),
    ).toBeInTheDocument();
    expect(screen.getByText("35,50 €")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Nueva actividad" }),
    ).toBeInTheDocument();
  });

  it("da de baja una actividad tras confirmar y avisa de la cascada", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [CROSSFIT],
    });
    renderizarActividades();
    await screen.findByRole("heading", { name: "CrossFit" });

    await usuario.click(
      screen.getByRole("button", { name: "Dar de baja" }),
    );
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText(/Se eliminarán sus sesiones futuras/),
    ).toBeInTheDocument();
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Dar de baja" }),
    );

    await waitFor(() => {
      expect(mocks.darDeBajaActividad).toHaveBeenCalledWith(
        {},
        "uid-admin",
        CROSSFIT.idServicio,
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha dado de baja «CrossFit».",
    );
    expect(
      screen.getByRole("button", { name: "Reactivar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Editar" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("muestra el error si falla la baja y conserva la actividad activa", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [CROSSFIT],
    });
    mocks.darDeBajaActividad.mockResolvedValue({
      ok: false,
      mensaje: "No se ha podido dar de baja la actividad. Inténtalo de nuevo.",
    });
    renderizarActividades();
    await screen.findByRole("heading", { name: "CrossFit" });

    await usuario.click(
      screen.getByRole("button", { name: "Dar de baja" }),
    );
    await usuario.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Dar de baja",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido dar de baja la actividad. Inténtalo de nuevo.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Editar" }),
    ).toBeInTheDocument();
  });

  it("reactiva una actividad de baja", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [PILATES],
    });
    renderizarActividades();
    await screen.findByRole("heading", { name: "Pilates" });

    await usuario.click(
      screen.getByRole("button", { name: "Reactivar" }),
    );

    await waitFor(() => {
      expect(mocks.reactivarActividad).toHaveBeenCalledWith(
        {},
        PILATES.idServicio,
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha reactivado «Pilates».",
    );
    expect(
      screen.getByRole("button", { name: "Editar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reactivar" }),
    ).not.toBeInTheDocument();
  });

  it("elimina una actividad de baja tras confirmar", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades.mockResolvedValue({
      ok: true,
      actividades: [PILATES],
    });
    renderizarActividades();
    await screen.findByRole("heading", { name: "Pilates" });

    await usuario.click(
      screen.getByRole("button", { name: "Eliminar" }),
    );
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText(/Se eliminarán todas sus sesiones y reservas/),
    ).toBeInTheDocument();
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" }),
    );

    await waitFor(() => {
      expect(mocks.eliminarActividad).toHaveBeenCalledWith(
        {},
        "uid-admin",
        PILATES.idServicio,
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se ha eliminado «Pilates».",
    );
    expect(
      screen.queryByRole("heading", { name: "Pilates" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("No hay actividades de baja."),
    ).toBeInTheDocument();
  });

  it("permite reintentar la carga cuando falla", async () => {
    const usuario = userEvent.setup();
    mocks.listarActividades
      .mockResolvedValueOnce({
        ok: false,
        mensaje: "No se han podido cargar las actividades. Inténtalo de nuevo.",
      })
      .mockResolvedValueOnce({
        ok: true,
        actividades: [CROSSFIT],
      });
    renderizarActividades();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se han podido cargar las actividades. Inténtalo de nuevo.",
    );
    await usuario.click(
      screen.getByRole("button", { name: "Reintentar" }),
    );

    expect(
      await screen.findByRole("heading", { name: "CrossFit" }),
    ).toBeInTheDocument();
    expect(mocks.listarActividades).toHaveBeenCalledTimes(2);
  });
});
