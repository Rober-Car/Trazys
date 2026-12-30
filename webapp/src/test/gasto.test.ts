import { describe, expect, it } from "vitest";
import {
  compararGastosDescendente,
  normalizarDatosGasto,
  normalizarGastoDocumento,
  validarDatosGasto,
  type Gasto,
} from "../data/models/gasto";

const BASE: Gasto = {
  idGasto: 2_000_000_001,
  negocioId: "uid-admin",
  concepto: "Alquiler",
  importe: 500,
  fecha: 1000,
  observaciones: null,
};

describe("modelo de gastos", () => {
  it("valida concepto, importe y fecha", () => {
    expect(
      validarDatosGasto({
        concepto: "  ",
        importe: -1,
        fecha: 1.5,
        observaciones: "",
      }),
    ).toEqual({
      concepto: "El concepto es obligatorio.",
      importe: "Introduce un importe válido.",
      fecha: "Introduce una fecha válida.",
    });
    expect(
      validarDatosGasto({
        concepto: "Alquiler",
        importe: 0,
        fecha: 1000,
        observaciones: null,
      }),
    ).toEqual({});
  });

  it("normaliza datos y descarta observaciones vacías", () => {
    expect(
      normalizarDatosGasto({
        concepto: "  Alquiler  ",
        importe: 500,
        fecha: 1000,
        observaciones: "  ",
      }),
    ).toEqual({
      concepto: "Alquiler",
      importe: 500,
      fecha: 1000,
      observaciones: null,
    });
  });

  it("normaliza documentos válidos y rechaza inválidos", () => {
    expect(
      normalizarGastoDocumento(
        String(BASE.idGasto),
        {
          negocioId: "uid-admin",
          idGasto: BASE.idGasto,
          concepto: "Alquiler",
          importe: 500,
          fecha: { toMillis: () => 1000 },
          observaciones: "Nota",
        },
        "uid-admin",
      ),
    ).toEqual({ ...BASE, observaciones: "Nota" });
    expect(
      normalizarGastoDocumento(
        "1",
        {
          negocioId: "otro",
          idGasto: 1,
          concepto: "X",
          importe: 1,
          fecha: 1,
        },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarGastoDocumento(
        "1",
        { negocioId: "uid-admin", idGasto: 1, importe: 1, fecha: 1 },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("ordena por fecha y luego por identificador descendente", () => {
    const otro: Gasto = {
      ...BASE,
      idGasto: 2_000_000_002,
      fecha: 2000,
    };
    const mismoDia: Gasto = { ...BASE, idGasto: 2_000_000_005 };
    expect(
      [BASE, otro, mismoDia].sort(compararGastosDescendente),
    ).toEqual([otro, mismoDia, BASE]);
  });
});
