import { describe, expect, it } from "vitest";
import {
  etiquetaMotivoDenuncia,
  etiquetaTipoDenuncia,
  normalizarDenunciaDocumento,
  validarDatosDenuncia,
} from "../data/models/denuncia";

describe("modelo de denuncias", () => {
  it("normaliza una denuncia válida", () => {
    expect(
      normalizarDenunciaDocumento(
        "d1",
        {
          negocioId: "uid-admin",
          denuncianteUid: "uid-1",
          usuarioDenunciadoUid: "uid-admin",
          tipo: "NOTIFICACION",
          referencia: "n1",
          motivo: "OFENSIVO",
          descripcion: "Texto",
          fecha: { toMillis: () => 1000 },
          estado: "PENDIENTE",
        },
        "uid-admin",
      ),
    ).toEqual({
      id: "d1",
      negocioId: "uid-admin",
      denuncianteUid: "uid-1",
      usuarioDenunciadoUid: "uid-admin",
      tipo: "NOTIFICACION",
      referencia: "n1",
      motivo: "OFENSIVO",
      descripcion: "Texto",
      fecha: 1000,
      estado: "PENDIENTE",
    });
    expect(
      normalizarDenunciaDocumento(
        "d2",
        { negocioId: "otro", tipo: "NOTIFICACION" },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("valida datos y etiquetas", () => {
    expect(
      validarDatosDenuncia("NOTIFICACION", "OFENSIVO", "n1"),
    ).toBeNull();
    expect(
      validarDatosDenuncia("NOTIFICACION", "OFENSIVO", " "),
    ).toContain("referencia");
    expect(etiquetaMotivoDenuncia("ACOSO")).toBe("Acoso o amenazas");
    expect(etiquetaTipoDenuncia("LOGO_NEGOCIO")).toBe("Logo del centro");
  });
});
