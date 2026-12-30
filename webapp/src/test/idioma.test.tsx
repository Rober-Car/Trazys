import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import {
  IdiomaProvider,
  traducirTexto,
  useIdioma,
} from "../app/idioma/contextoIdioma";

function EjemploIdioma() {
  const { idioma, cambiarIdioma, t } = useIdioma();
  return (
    <div>
      <p>{idioma}</p>
      <p>{t("Iniciar sesión")}</p>
      <p>{t("Grupo (3)")}</p>
      <p>{t("2/4 leídas")}</p>
      <p>{t("Activo hasta el {fecha}", { fecha: "31/12/2026" })}</p>
      <button type="button" onClick={() => cambiarIdioma("en")}>
        Cambiar
      </button>
    </div>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "es";
});

describe("preferencia de idioma", () => {
  it("traduce textos y patrones dinámicos al inglés", () => {
    expect(traducirTexto("en", "Iniciar sesión")).toBe("Sign in");
    expect(traducirTexto("en", "Grupo (3)")).toBe("Group (3)");
    expect(traducirTexto("en", "2/4 leídas")).toBe("2/4 read");
    expect(
      traducirTexto("en", "Activo hasta el {fecha}", {
        fecha: "31/12/2026",
      }),
    ).toBe("Active until 31/12/2026");
    expect(traducirTexto("es", "Iniciar sesión")).toBe("Iniciar sesión");
  });

  it("por defecto usa español y permite cambiar a inglés persistido", async () => {
    const usuario = userEvent.setup();
    render(
      <IdiomaProvider>
        <EjemploIdioma />
      </IdiomaProvider>,
    );
    expect(screen.getByText("es")).toBeInTheDocument();
    expect(screen.getByText("Iniciar sesión")).toBeInTheDocument();
    expect(screen.getByText("Grupo (3)")).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Cambiar" }),
    );

    expect(screen.getByText("en")).toBeInTheDocument();
    expect(screen.getByText("Sign in")).toBeInTheDocument();
    expect(screen.getByText("Group (3)")).toBeInTheDocument();
    expect(screen.getByText("2/4 read")).toBeInTheDocument();
    expect(screen.getByText("Active until 31/12/2026")).toBeInTheDocument();
    expect(window.localStorage.getItem("trazys_idioma")).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
