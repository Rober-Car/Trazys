import { describe, expect, it } from "vitest";
import {
  compararActividades,
  formatearPrecioActividad,
  inicioDeHoy,
  normalizarDatosActividad,
  parsearPrecioActividad,
  precioActividadParaCampo,
  validarDatosActividad,
  type Actividad,
} from "../data/models/actividad";

function actividad(
  idServicio: number,
  nombre: string,
  activo = true,
): Actividad {
  return {
    idServicio,
    negocioId: "uid-admin",
    nombre,
    descripcion: "",
    activo,
    precio: 0,
    permiteCombinarDia: true,
  };
}

describe("modelo de actividad", () => {
  it("normaliza nombre y descripción con recorte de espacios", () => {
    expect(
      normalizarDatosActividad({
        nombre: "  CrossFit  ",
        descripcion: "  Entrenamiento funcional  ",
        precio: 30,
        permiteCombinarDia: false,
      }),
    ).toEqual({
      nombre: "CrossFit",
      descripcion: "Entrenamiento funcional",
      precio: 30,
      permiteCombinarDia: false,
    });
  });

  it("valida nombre y precio", () => {
    const errores = validarDatosActividad({
      nombre: "   ",
      descripcion: "",
      precio: -1,
      permiteCombinarDia: true,
    });

    expect(errores).toEqual({
      nombre: "El nombre de la actividad es obligatorio.",
      precio: "Introduce un precio válido (0 o mayor).",
    });
  });

  it("acepta datos válidos sin errores", () => {
    expect(
      validarDatosActividad({
        nombre: "CrossFit",
        descripcion: "",
        precio: 0,
        permiteCombinarDia: true,
      }),
    ).toEqual({});
  });

  it.each([
    ["30", 30],
    [" 12,50 ", 12.5],
    ["12.5", 12.5],
    ["0", 0],
    ["1.234", 1.234],
  ])("interpreta el precio %j como %s", (texto, esperado) => {
    expect(parsearPrecioActividad(texto)).toBe(esperado);
  });

  it.each(["", "   ", "abc", "-1", "12,3,4", "12.", ".5"])(
    "rechaza el precio inválido %j",
    (texto) => {
      expect(parsearPrecioActividad(texto)).toBeNull();
    },
  );

  it("formatea precios para mostrar y para editar", () => {
    expect(formatearPrecioActividad(30)).toBe("30 €");
    expect(formatearPrecioActividad(12.5)).toBe("12,50 €");
    expect(precioActividadParaCampo(30)).toBe("30");
    expect(precioActividadParaCampo(12.5)).toBe("12.5");
  });

  it("ordena con las activas primero y después por nombre", () => {
    const lista = [
      actividad(1, "Zumba", true),
      actividad(2, "CrossFit", false),
      actividad(3, "CrossFit", true),
      actividad(4, "Pilates", true),
    ];

    expect([...lista].sort(compararActividades).map((a) => a.idServicio)).toEqual(
      [3, 4, 1, 2],
    );
  });

  it("calcula el inicio del día local", () => {
    const ahora = new Date(2026, 11, 29, 15, 30, 45);
    expect(inicioDeHoy(ahora)).toBe(new Date(2026, 11, 29).getTime());
  });
});
