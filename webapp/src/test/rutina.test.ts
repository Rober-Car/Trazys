import { describe, expect, it } from "vitest";
import {
  compararRutinas,
  etiquetaDia,
  normalizarDatosRutina,
  normalizarRutinaDocumento,
  parsearEjercicios,
  validarDatosRutina,
  type Rutina,
} from "../data/models/rutina";

const BASE: Rutina = {
  idRutina: 1_000_000_001,
  negocioId: "uid-admin",
  nombre: "Fuerza",
  descripcion: "Rutina general",
  idCliente: null,
  dias: ["MONDAY", "WEDNESDAY"],
  ejercicios: ["Press banca 4x10"],
  activa: true,
  fechaCreacion: 100,
  fechaActualizacion: 100,
};

describe("modelo de rutinas", () => {
  it("valida nombre, días y ejercicios", () => {
    expect(
      validarDatosRutina({
        nombre: " ",
        descripcion: "",
        idCliente: null,
        dias: [],
        ejercicios: [],
        activa: true,
      }),
    ).toEqual({
      nombre: "El nombre de la rutina es obligatorio.",
      dias: "Selecciona al menos un día.",
      ejercicios: "Añade al menos un ejercicio.",
    });
    expect(
      validarDatosRutina({
        nombre: "Fuerza",
        descripcion: "",
        idCliente: null,
        dias: ["MONDAY"],
        ejercicios: ["Sentadillas"],
        activa: true,
      }),
    ).toEqual({});
  });

  it("normaliza datos, ordena días y limpia ejercicios", () => {
    expect(
      normalizarDatosRutina({
        nombre: "  Fuerza  ",
        descripcion: "  General ",
        idCliente: 4,
        dias: ["FRIDAY", "MONDAY", "FRIDAY"],
        ejercicios: [" Press banca ", "  ", "Sentadillas"],
        activa: false,
      }),
    ).toEqual({
      nombre: "Fuerza",
      descripcion: "General",
      idCliente: 4,
      dias: ["MONDAY", "FRIDAY"],
      ejercicios: ["Press banca", "Sentadillas"],
      activa: false,
    });
    expect(
      normalizarDatosRutina({
        nombre: "Fuerza",
        descripcion: "",
        idCliente: 0,
        dias: [],
        ejercicios: [],
        activa: true,
      }).idCliente,
    ).toBeNull();
  });

  it("parsea ejercicios por líneas", () => {
    expect(parsearEjercicios("Press banca\n\nSentadillas\r\n")).toEqual([
      "Press banca",
      "Sentadillas",
    ]);
  });

  it("normaliza documentos válidos y rechaza inválidos", () => {
    expect(
      normalizarRutinaDocumento(
        "1000000001",
        {
          negocioId: "uid-admin",
          idRutina: 1_000_000_001,
          nombre: "Fuerza",
          descripcion: "General",
          idCliente: 3,
          dias: ["WEDNESDAY", "MONDAY"],
          ejercicios: ["Press"],
          activa: true,
          fechaCreacion: 10,
          fechaActualizacion: 20,
        },
        "uid-admin",
      ),
    ).toEqual({
      ...BASE,
      descripcion: "General",
      idCliente: 3,
      dias: ["MONDAY", "WEDNESDAY"],
      ejercicios: ["Press"],
      fechaCreacion: 10,
      fechaActualizacion: 20,
    });
    expect(
      normalizarRutinaDocumento(
        "1",
        { negocioId: "otro", nombre: "X", descripcion: "", dias: [], ejercicios: [], activa: true },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarRutinaDocumento(
        "1",
        { negocioId: "uid-admin", nombre: " ", descripcion: "", dias: [], ejercicios: [], activa: true },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("ordena por nombre y etiqueta los días", () => {
    const otra: Rutina = { ...BASE, idRutina: 2, nombre: "Cardio" };
    expect([BASE, otra].sort(compararRutinas)).toEqual([otra, BASE]);
    expect(etiquetaDia("MONDAY")).toBe("Lunes");
  });
});
