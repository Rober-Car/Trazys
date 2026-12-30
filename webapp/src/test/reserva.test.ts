import { describe, expect, it } from "vitest";
import { normalizarReservaDocumento } from "../data/models/reserva";

describe("normalizarReservaDocumento", () => {
  it("normaliza una reserva válida y convierte la fecha a milisegundos", () => {
    expect(
      normalizarReservaDocumento(
        "1000000001_2000000001",
        {
          idReserva: "1000000001_2000000001",
          negocioId: "uid-admin",
          sesionId: 2_000_000_001,
          clienteId: 1_000_000_001,
          fechaReserva: { toMillis: () => 1_700_000_000_000 },
        },
        "uid-admin",
        2_000_000_001,
      ),
    ).toEqual({
      idReserva: "1000000001_2000000001",
      negocioId: "uid-admin",
      sesionId: 2_000_000_001,
      clienteId: 1_000_000_001,
      fechaReserva: 1_700_000_000_000,
    });
  });

  it("usa el id del documento si falta idReserva y acepta Timestamp con seconds", () => {
    const reserva = normalizarReservaDocumento(
      "10_20",
      {
        negocioId: "uid-admin",
        sesionId: 20,
        clienteId: 10,
        fechaReserva: { seconds: 1_700_000_000, nanoseconds: 500_000_000 },
      },
      "uid-admin",
    );
    expect(reserva?.idReserva).toBe("10_20");
    expect(reserva?.fechaReserva).toBe(1_700_000_000_500);
  });

  it("rechaza reservas de otro negocio, de otra sesión o con datos inválidos", () => {
    expect(
      normalizarReservaDocumento(
        "10_20",
        { negocioId: "otro", sesionId: 20, clienteId: 10 },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarReservaDocumento(
        "10_20",
        { negocioId: "uid-admin", sesionId: 21, clienteId: 10 },
        "uid-admin",
        20,
      ),
    ).toBeNull();
    expect(
      normalizarReservaDocumento(
        "10_20",
        { negocioId: "uid-admin", sesionId: "20", clienteId: 10 },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarReservaDocumento(
        "10_20",
        { negocioId: "uid-admin", sesionId: 20, clienteId: 10.5 },
        "uid-admin",
      ),
    ).toBeNull();
  });
});
