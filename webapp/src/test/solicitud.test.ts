import { describe, expect, it } from "vitest";
import {
  esSolicitudResuelta,
  etiquetaEstadoSolicitud,
  idNotificacionBajaRechazada,
  normalizarSolicitudDocumento,
} from "../data/models/solicitud";

describe("modelo de solicitudes", () => {
  it("normaliza una solicitud válida y rechaza documentos inválidos", () => {
    expect(
      normalizarSolicitudDocumento(
        "baja_1_100",
        {
          idSolicitud: "baja_1_100",
          negocioId: "uid-admin",
          idCliente: 1,
          firebaseUid: "uid-1",
          fechaSolicitud: { toMillis: () => 1000 },
          estado: "ACEPTADA",
          fechaResolucion: { toMillis: () => 2000 },
          resueltaPor: "uid-admin",
          motivo: "Fin de contrato",
        },
        "uid-admin",
      ),
    ).toEqual({
      idSolicitud: "baja_1_100",
      negocioId: "uid-admin",
      idCliente: 1,
      firebaseUid: "uid-1",
      fechaSolicitud: 1000,
      estado: "ACEPTADA",
      fechaResolucion: 2000,
      resueltaPor: "uid-admin",
      motivo: "Fin de contrato",
    });
    expect(
      normalizarSolicitudDocumento(
        "baja_1_100",
        {
          idSolicitud: "baja_1_100",
          negocioId: "uid-admin",
          idCliente: 1,
          fechaSolicitud: 1000,
          estado: "RARA",
        },
        "uid-admin",
      ),
    ).toMatchObject({ estado: "PENDIENTE", firebaseUid: null });
    expect(
      normalizarSolicitudDocumento(
        "baja_1_100",
        { idSolicitud: "x", negocioId: "otro", idCliente: 1, fechaSolicitud: 1 },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarSolicitudDocumento(
        "baja_1_100",
        { idSolicitud: "x", negocioId: "uid-admin", idCliente: 1.5, fechaSolicitud: 1 },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("expone etiquetas, estado resuelto e id de notificación", () => {
    expect(etiquetaEstadoSolicitud("PENDIENTE")).toBe("Pendiente");
    expect(etiquetaEstadoSolicitud("ACEPTADA")).toBe("Aceptada");
    expect(etiquetaEstadoSolicitud("RECHAZADA")).toBe("Rechazada");
    expect(idNotificacionBajaRechazada("baja_1_100")).toBe(
      "solicitud_rechazada_baja_1_100",
    );
  });

  it("indica si una solicitud está resuelta", () => {
    const base = {
      idSolicitud: "s",
      negocioId: "uid-admin",
      idCliente: 1,
      firebaseUid: null,
      fechaSolicitud: 1,
      fechaResolucion: null,
      resueltaPor: null,
      motivo: null,
    };
    expect(esSolicitudResuelta({ ...base, estado: "PENDIENTE" })).toBe(false);
    expect(esSolicitudResuelta({ ...base, estado: "ACEPTADA" })).toBe(true);
    expect(esSolicitudResuelta({ ...base, estado: "RECHAZADA" })).toBe(true);
  });
});
