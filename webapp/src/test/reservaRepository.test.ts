import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  deleteField: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  runTransaction: vi.fn(),
  Timestamp: {
    fromMillis: vi.fn(),
    now: vi.fn(),
  },
  updateDoc: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  deleteField: mocks.deleteField,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  runTransaction: mocks.runTransaction,
  Timestamp: mocks.Timestamp,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
  writeBatch: mocks.writeBatch,
}));

import {
  MENSAJE_CARGA_RESERVAS,
  MENSAJE_PERMISOS_RESERVAS,
  listarReservasSesion,
} from "../data/repositories/reservaRepository";

const db = {} as Firestore;

function documento(
  existe: boolean,
  datos: Record<string, unknown> = {},
  id?: string,
) {
  return {
    id,
    exists: () => existe,
    data: () => datos,
  };
}

function reservaDoc(
  id: string,
  datos: Record<string, unknown>,
) {
  return { id, data: () => datos };
}

function errorConCodigo(code: string) {
  return Object.assign(new Error(code), { code });
}

function docRef(segmentos: string[]) {
  return {
    tipo: "doc",
    segmentos,
    coleccion: segmentos[0],
    id: segmentos[1],
  };
}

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
});

describe("listarReservasSesion", () => {
  it("combina reservas y clientes, omite huérfanas y ordena por apellidos", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        reservaDoc("1000000002_2000000001", {
          negocioId: "uid-admin",
          sesionId: 2_000_000_001,
          clienteId: 1_000_000_002,
          fechaReserva: { toMillis: () => 2000 },
        }),
        reservaDoc("1000000001_2000000001", {
          negocioId: "uid-admin",
          sesionId: 2_000_000_001,
          clienteId: 1_000_000_001,
          fechaReserva: { toMillis: () => 1000 },
        }),
        reservaDoc("1000000003_2000000001", {
          negocioId: "uid-admin",
          sesionId: 2_000_000_001,
          clienteId: 1_000_000_003,
          fechaReserva: { toMillis: () => 3000 },
        }),
        reservaDoc("invalida", {
          negocioId: "uid-admin",
          sesionId: 2_000_000_001,
          clienteId: "1000000004",
        }),
      ],
    });
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(
          true,
          {
            negocioId: "uid-admin",
            nombre: "Luis",
            apellidos: "Pérez",
            telefono: "622345678",
            estado: "ACTIVO",
          },
          "1000000002",
        ),
      )
      .mockResolvedValueOnce(
        documento(
          true,
          {
            negocioId: "uid-admin",
            nombre: "Ana",
            apellidos: "García",
            telefono: "612345678",
            estado: "ACTIVO",
            moroso: true,
          },
          "1000000001",
        ),
      )
      .mockResolvedValueOnce(documento(false));

    const resultado = await listarReservasSesion(
      db,
      "uid-admin",
      2_000_000_001,
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.reservas).toHaveLength(2);
    expect(resultado.reservas?.map((r) => r.cliente.nombre)).toEqual([
      "Ana",
      "Luis",
    ]);
    expect(resultado.reservas?.[0]).toMatchObject({
      idReserva: "1000000001_2000000001",
      sesionId: 2_000_000_001,
      clienteId: 1_000_000_001,
      fechaReserva: 1000,
      cliente: {
        idCliente: 1_000_000_001,
        telefono: "612345678",
        moroso: true,
      },
    });
    expect(mocks.where).toHaveBeenCalledWith("negocioId", "==", "uid-admin");
    expect(mocks.where).toHaveBeenCalledWith(
      "sesionId",
      "==",
      2_000_000_001,
    );
  });

  it("traduce errores de permisos, conexión y genéricos", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(
      await listarReservasSesion(db, "uid-admin", 2_000_000_001),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_RESERVAS,
    });

    mocks.getDocs.mockRejectedValueOnce(errorConCodigo("unavailable"));
    expect(
      await listarReservasSesion(db, "uid-admin", 2_000_000_001),
    ).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });

    mocks.getDocs.mockRejectedValueOnce(new Error("fallo"));
    expect(
      await listarReservasSesion(db, "uid-admin", 2_000_000_001),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_RESERVAS,
    });
  });
});
