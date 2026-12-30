import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  getDocs: mocks.getDocs,
  query: mocks.query,
  where: mocks.where,
}));

import {
  MENSAJE_CARGA_MOVIMIENTOS,
  MENSAJE_PERMISOS_MOVIMIENTOS,
  listarMovimientos,
} from "../data/repositories/movimientoRepository";

const db = {} as Firestore;

function errorConCodigo(code: string) {
  return Object.assign(new Error(code), { code });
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
});

describe("listarMovimientos", () => {
  it("normaliza, descarta inválidos y ordena por fecha descendente", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "100",
          data: () => ({
            negocioId: "uid-admin",
            idMovimiento: 100,
            idCliente: 1,
            nombreCliente: "Ana",
            apellidosCliente: "García",
            fechaInicio: 1000,
            fechaFin: 2000,
            precioFinal: 30,
            estado: "PAGADO",
          }),
        },
        {
          id: "101",
          data: () => ({
            negocioId: "uid-admin",
            idMovimiento: 101,
            idCliente: 2,
            nombreCliente: "Luis",
            apellidosCliente: "Pérez",
            fechaInicio: 3000,
            fechaFin: 4000,
            precioFinal: 20,
            estado: "PENDIENTE",
          }),
        },
        {
          id: "invalido",
          data: () => ({
            negocioId: "uid-admin",
            idCliente: 3,
            fechaInicio: 1,
            estado: "OTRO",
          }),
        },
      ],
    });

    const resultado = await listarMovimientos(db, "uid-admin");

    expect(resultado.ok).toBe(true);
    expect(resultado.movimientos?.map((m) => m.idMovimiento)).toEqual([
      101, 100,
    ]);
    expect(mocks.where).toHaveBeenCalledWith(
      "negocioId",
      "==",
      "uid-admin",
    );
  });

  it("traduce errores de permisos, conexión y carga", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await listarMovimientos(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_MOVIMIENTOS,
    });
    mocks.getDocs.mockRejectedValueOnce(errorConCodigo("unavailable"));
    expect(await listarMovimientos(db, "uid-admin")).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });
    mocks.getDocs.mockRejectedValueOnce(new Error("fallo"));
    expect(await listarMovimientos(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_MOVIMIENTOS,
    });
  });
});
