import { describe, expect, it } from "vitest";
import {
  aplicarHorarioGlobal,
  horarioActividadesAMapa,
  horarioCentroAMapa,
  horarioExcepcionesALista,
  parsearHorarioActividades,
  parsearHorarioCentro,
  parsearHorarioExcepciones,
  resumenTramos,
  validarExcepciones,
  validarHorarioSemanal,
  validarTramos,
} from "../data/models/horario";

describe("modelo de horario", () => {
  it("parsea el formato nuevo y el antiguo del horario del centro", () => {
    expect(
      parsearHorarioCentro({
        MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
        TUESDAY: { cerrado: true },
        WEDNESDAY: { cerrado: false, apertura: "10:00", cierre: "13:00" },
        INVALIDO: [{ apertura: "x", cierre: "y" }],
      }),
    ).toEqual({
      MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
      TUESDAY: [],
      WEDNESDAY: [{ apertura: "10:00", cierre: "13:00" }],
    });
  });

  it("parsea actividades y excepciones nuevas y antiguas", () => {
    expect(
      parsearHorarioActividades({
        FRIDAY: [
          { idServicio: 2, hora: "18:00" },
          { idServicio: "2", hora: "19:00" },
          { idServicio: 3, hora: "20:00" },
        ],
      }),
    ).toEqual({
      FRIDAY: [
        { idServicio: 2, hora: "18:00" },
        { idServicio: 3, hora: "20:00" },
      ],
    });
    expect(
      parsearHorarioExcepciones([
        { fecha: 2000, tramos: [{ apertura: "10:00", cierre: "12:00" }] },
        { fecha: 1000, cerrado: true },
        { fecha: 3000, cerrado: false, apertura: "09:00", cierre: "11:00" },
      ]),
    ).toEqual([
      { fecha: 1000, tramos: [] },
      { fecha: 2000, tramos: [{ apertura: "10:00", cierre: "12:00" }] },
      { fecha: 3000, tramos: [{ apertura: "09:00", cierre: "11:00" }] },
    ]);
  });

  it("serializa al formato nuevo y aplica el horario global solo a días abiertos", () => {
    const centro = {
      MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
      TUESDAY: [],
    };
    expect(horarioCentroAMapa(centro)).toEqual({
      MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
      TUESDAY: [],
    });
    expect(
      horarioActividadesAMapa({
        WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
      }),
    ).toEqual({
      WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
    });
    expect(
      horarioExcepcionesALista([
        { fecha: 2000, tramos: [] },
        {
          fecha: 1000,
          tramos: [{ apertura: "10:00", cierre: "12:00" }],
        },
      ]),
    ).toEqual([
      { fecha: 1000, tramos: [{ apertura: "10:00", cierre: "12:00" }] },
      { fecha: 2000, tramos: [] },
    ]);
    expect(
      aplicarHorarioGlobal(centro, [
        { apertura: "08:00", cierre: "15:00" },
        { apertura: "17:00", cierre: "22:00" },
      ]),
    ).toEqual({
      MONDAY: [
        { apertura: "08:00", cierre: "15:00" },
        { apertura: "17:00", cierre: "22:00" },
      ],
      TUESDAY: [],
    });
  });

  it("valida horas, orden, solapes y días especiales", () => {
    expect(
      validarTramos([{ apertura: "09:00", cierre: "14:00" }]),
    ).toBeNull();
    expect(
      validarTramos([{ apertura: "25:00", cierre: "14:00" }]),
    ).toContain("horas válidas");
    expect(
      validarTramos([{ apertura: "14:00", cierre: "09:00" }]),
    ).toContain("anterior al cierre");
    expect(
      validarTramos([
        { apertura: "09:00", cierre: "14:00" },
        { apertura: "13:00", cierre: "18:00" },
      ]),
    ).toContain("solaparse");
    expect(
      validarHorarioSemanal({ MONDAY: [{ apertura: "09:00", cierre: "14:00" }] }),
    ).toBeNull();
    expect(
      validarHorarioSemanal({ MONDAY: [{ apertura: "14:00", cierre: "09:00" }] }),
    ).toContain("Lunes");
    expect(
      validarExcepciones([
        { fecha: 1000, tramos: [{ apertura: "14:00", cierre: "09:00" }] },
      ]),
    ).not.toBeNull();
    expect(resumenTramos([])).toBe("Cerrado");
    expect(
      resumenTramos([
        { apertura: "09:00", cierre: "14:00" },
        { apertura: "17:00", cierre: "22:00" },
      ]),
    ).toBe("09:00 - 14:00 · 17:00 - 22:00");
  });
});
