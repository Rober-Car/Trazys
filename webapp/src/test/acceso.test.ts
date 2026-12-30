import { describe, expect, it } from "vitest";
import {
  codigoAccesoCliente,
  compararAccesosDescendente,
  normalizarAccesoDocumento,
  normalizarCodigoAcceso,
  type Acceso,
} from "../data/models/acceso";

const BASE: Acceso = {
  idAcceso: 1_000_000_001,
  negocioId: "uid-admin",
  idCliente: 7,
  nombreCliente: "Ana García",
  dniCliente: "ANA7",
  resultado: "PERMITIDO",
  motivo: null,
  fecha: 1000,
  registradoPor: "uid-admin",
};

describe("modelo de accesos", () => {
  it("genera y normaliza el código de acceso", () => {
    expect(codigoAccesoCliente(7)).toBe("TA-7");
    expect(normalizarCodigoAcceso("  ta-7  ")).toBe("TA-7");
  });

  it("normaliza documentos válidos y rechaza inválidos", () => {
    expect(
      normalizarAccesoDocumento(
        String(BASE.idAcceso),
        {
          negocioId: "uid-admin",
          idAcceso: BASE.idAcceso,
          idCliente: 7,
          nombreCliente: "Ana García",
          dniCliente: "ANA7",
          resultado: "PERMITIDO",
          motivo: null,
          fecha: 1000,
          registradoPor: "uid-admin",
        },
        "uid-admin",
      ),
    ).toEqual(BASE);
    expect(
      normalizarAccesoDocumento(
        "1",
        { negocioId: "otro", idAcceso: 1, idCliente: 1, resultado: "PERMITIDO", fecha: 1 },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarAccesoDocumento(
        "1",
        {
          negocioId: "uid-admin",
          idAcceso: 1,
          idCliente: 1,
          nombreCliente: "A",
          dniCliente: "A",
          resultado: "OTRO",
          fecha: 1,
        },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("ordena por fecha y luego por identificador descendente", () => {
    const otro: Acceso = { ...BASE, idAcceso: 2, fecha: 2000 };
    const mismo: Acceso = { ...BASE, idAcceso: 3 };
    expect([BASE, otro, mismo].sort(compararAccesosDescendente)).toEqual([
      otro,
      BASE,
      mismo,
    ]);
  });
});
