import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  getFunctions: vi.fn(),
  httpsCallable: vi.fn(),
  callable: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  where: mocks.where,
}));

vi.mock("firebase/functions", () => ({
  getFunctions: mocks.getFunctions,
  httpsCallable: mocks.httpsCallable,
}));

import {
  MENSAJE_CANCELAR_CLIENTE,
  MENSAJE_RESERVAR_CLIENTE,
  cancelarReservaSesion,
  listarReservasCliente,
  listarServiciosContratadosCliente,
  listarSesionesServicioCliente,
  obtenerSesionClientePorId,
  reservarSesion,
  traducirMensajeReserva,
} from "../data/repositories/reservaClienteRepository";

const db = {} as Firestore;
const app = {} as FirebaseApp;

function documento(
  existe: boolean,
  datos: Record<string, unknown> = {},
  id = "x",
) {
  return { id, exists: () => existe, data: () => datos };
}

function docRef(segmentos: string[]) {
  return { tipo: "doc", segmentos, coleccion: segmentos[0], id: segmentos[1] };
}

describe("traducirMensajeReserva", () => {
  it("traduce mensajes de negocio del backend", () => {
    expect(traducirMensajeReserva("No hay plazas disponibles")).toBe(
      "No quedan plazas disponibles.",
    );
    expect(
      traducirMensajeReserva("Las reservas se abren a las 09:30"),
    ).toBe("Las reservas se abren a las 09:30.");
    expect(
      traducirMensajeReserva("El servicio no permite combinarse"),
    ).toContain("combinarse");
    expect(traducirMensajeReserva("otro")).toBeNull();
  });
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.collection.mockImplementation(
    (_db: unknown, nombre: string) => ({ tipo: "coleccion", nombre }),
  );
  mocks.where.mockImplementation(
    (campo: string, op: string, valor: unknown) => ({
      tipo: "where",
      campo,
      op,
      valor,
    }),
  );
  mocks.query.mockImplementation((...args: unknown[]) => ({
    tipo: "query",
    args,
  }));
  mocks.doc.mockImplementation(
    (_db: unknown, ...segmentos: string[]) =>
      docRef(segmentos.map(String)),
  );
  mocks.getFunctions.mockReturnValue({});
  mocks.httpsCallable.mockReturnValue(mocks.callable);
  mocks.callable.mockResolvedValue({ data: {} });
});

describe("lecturas de reservas del cliente", () => {
  it("lee servicios contratados activos y omite los no legibles", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(
          true,
          {
            negocioId: "uid-admin",
            nombre: "CrossFit",
            activo: true,
          },
          "2",
        ),
      )
      .mockRejectedValueOnce(
        Object.assign(new Error("denied"), { code: "permission-denied" }),
      );
    const resultado = await listarServiciosContratadosCliente(
      db,
      "uid-admin",
      [2, 3],
    );
    expect(resultado.ok).toBe(true);
    expect(resultado.servicios).toHaveLength(1);
    expect(resultado.servicios?.[0].nombre).toBe("CrossFit");
  });

  it("lista sesiones por servicio y reservas del cliente", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "200",
          data: () => ({
            idSesion: 200,
            negocioId: "uid-admin",
            idServicio: 2,
            fecha: 1000,
            hora: "18:00",
            duracionMinutos: 60,
            capacidad: 10,
            plazasDisponibles: 3,
          }),
        },
      ],
    });
    const sesiones = await listarSesionesServicioCliente(
      db,
      "uid-admin",
      2,
    );
    expect(sesiones.ok).toBe(true);
    expect(sesiones.sesiones?.[0].idSesion).toBe(200);

    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "1_200",
          data: () => ({
            negocioId: "uid-admin",
            sesionId: 200,
            clienteId: 1,
            fechaReserva: { toMillis: () => 500 },
          }),
        },
      ],
    });
    const reservas = await listarReservasCliente(db, "uid-admin", 1);
    expect(reservas.ok).toBe(true);
    expect(reservas.reservas?.[0].sesionId).toBe(200);
    expect(mocks.where).toHaveBeenCalledWith("negocioId", "==", "uid-admin");
    expect(mocks.where).toHaveBeenCalledWith("clienteId", "==", 1);
  });

  it("lee una sesión por id y devuelve null si no es legible", async () => {
    mocks.getDoc.mockResolvedValueOnce(
      documento(
        true,
        {
          negocioId: "uid-admin",
          idServicio: 2,
          fecha: 1000,
          hora: "18:00",
          duracionMinutos: 60,
          capacidad: 10,
          plazasDisponibles: 2,
          asistentes: { "1": "Ana" },
        },
        "200",
      ),
    );
    const sesion = await obtenerSesionClientePorId(db, "uid-admin", 200);
    expect(sesion.sesion?.asistentes).toEqual({ "1": "Ana" });

    mocks.getDoc.mockRejectedValueOnce(
      Object.assign(new Error("denied"), { code: "permission-denied" }),
    );
    expect(await obtenerSesionClientePorId(db, "uid-admin", 200)).toEqual({
      ok: true,
      sesion: null,
    });
  });
});

describe("callables de reserva", () => {
  it("invoca reservar y cancelar con la región europe-west1", async () => {
    expect(await reservarSesion(app, 200)).toEqual({ ok: true });
    expect(mocks.getFunctions).toHaveBeenCalledWith(app, "europe-west1");
    expect(mocks.httpsCallable).toHaveBeenCalledWith({}, "reservar");
    expect(mocks.callable).toHaveBeenCalledWith({ sesionId: 200 });

    expect(await cancelarReservaSesion(app, 200)).toEqual({ ok: true });
    expect(mocks.httpsCallable).toHaveBeenCalledWith({}, "cancelarReserva");
  });

  it("traduce errores de la callable", async () => {
    mocks.callable.mockRejectedValueOnce(
      Object.assign(new Error("No hay plazas disponibles"), {
        code: "functions/failed-precondition",
      }),
    );
    expect(await reservarSesion(app, 200)).toEqual({
      ok: false,
      mensaje: "No quedan plazas disponibles.",
    });

    mocks.callable.mockRejectedValueOnce(
      Object.assign(new Error("error"), { code: "functions/unavailable" }),
    );
    expect(await reservarSesion(app, 200)).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });

    mocks.callable.mockRejectedValueOnce(new Error("desconocido"));
    expect(await reservarSesion(app, 200)).toEqual({
      ok: false,
      mensaje: MENSAJE_RESERVAR_CLIENTE,
    });
    mocks.callable.mockRejectedValueOnce(new Error("desconocido"));
    expect(await cancelarReservaSesion(app, 200)).toEqual({
      ok: false,
      mensaje: MENSAJE_CANCELAR_CLIENTE,
    });
  });
});
