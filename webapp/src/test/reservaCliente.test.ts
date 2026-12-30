import { describe, expect, it } from "vitest";
import {
  aperturaAlcanzada,
  construirSesionesVisiblesCliente,
  estadoReservaCliente,
  normalizarReservaClienteDocumento,
  normalizarServicioCliente,
  normalizarSesionClienteDocumento,
  type ReservaCliente,
  type SesionCliente,
} from "../data/models/reservaCliente";

const SESION: SesionCliente = {
  idSesion: 200,
  negocioId: "uid-admin",
  idServicio: 2,
  fecha: 1000,
  hora: "18:00",
  duracionMinutos: 60,
  capacidad: 10,
  plazasDisponibles: 3,
  horaDesdeReserva: "09:00",
  asistentes: { "1": "Ana" },
};

const RESERVA: ReservaCliente = {
  idReserva: "1_200",
  negocioId: "uid-admin",
  sesionId: 200,
  clienteId: 1,
  fechaReserva: 500,
};

describe("modelo de reservas del cliente", () => {
  it("normaliza servicio, sesión y reserva", () => {
    expect(
      normalizarServicioCliente(
        "2",
        { negocioId: "uid-admin", nombre: "CrossFit", activo: true },
        "uid-admin",
      ),
    ).toEqual({
      idServicio: 2,
      negocioId: "uid-admin",
      nombre: "CrossFit",
      descripcion: "",
      activo: true,
      permiteCombinarDia: true,
    });
    expect(
      normalizarServicioCliente(
        "2",
        { negocioId: "uid-admin", activo: false },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarSesionClienteDocumento(
        "200",
        {
          idSesion: 200,
          negocioId: "uid-admin",
          idServicio: 2,
          fecha: 1000,
          hora: "18:00",
          duracionMinutos: 60,
          capacidad: 10,
          plazasDisponibles: 3,
          horaDesdeReserva: "09:00",
          asistentes: { "1": "Ana", "2": 3 },
        },
        "uid-admin",
        2,
      ),
    ).toEqual(SESION);
    expect(
      normalizarReservaClienteDocumento(
        "1_200",
        {
          negocioId: "uid-admin",
          sesionId: 200,
          clienteId: 1,
          fechaReserva: { toMillis: () => 500 },
        },
        "uid-admin",
      ),
    ).toEqual(RESERVA);
    expect(
      normalizarReservaClienteDocumento(
        "1_200",
        { negocioId: "otro", sesionId: 200, clienteId: 1 },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("calcula apertura, estado y sesiones visibles de hoy", () => {
    const fecha = new Date(2026, 11, 29).getTime();
    expect(aperturaAlcanzada(fecha, null, fecha)).toBe(true);
    expect(
      aperturaAlcanzada(
        fecha,
        "09:00",
        fecha + 8 * 60 * 60 * 1000,
      ),
    ).toBe(false);
    expect(
      aperturaAlcanzada(
        fecha,
        "09:00",
        fecha + 10 * 60 * 60 * 1000,
      ),
    ).toBe(true);
    expect(estadoReservaCliente(true, 0)).toBe("RESERVADA");
    expect(estadoReservaCliente(false, 0)).toBe("COMPLETA");
    expect(estadoReservaCliente(false, 2)).toBe("RESERVAR");

    const visibles = construirSesionesVisiblesCliente(
      [
        {
          sesion: {
            ...SESION,
            idSesion: 201,
            fecha: fecha + 86_400_000,
          },
          nombreServicio: "Mañana",
        },
        {
          sesion: { ...SESION, fecha },
          nombreServicio: "CrossFit",
        },
      ],
      [{ ...RESERVA, sesionId: 200 }],
      fecha,
      fecha + 10 * 60 * 60 * 1000,
    );
    expect(visibles).toHaveLength(1);
    expect(visibles[0]).toMatchObject({
      idSesion: 200,
      nombreServicio: "CrossFit",
      reservada: true,
      estado: "RESERVADA",
      reservable: true,
    });
  });
});
