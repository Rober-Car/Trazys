import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class TimestampFalso {
    seconds: number;
    nanoseconds: number;
    constructor(seconds: number, nanoseconds: number) {
      this.seconds = seconds;
      this.nanoseconds = nanoseconds;
    }
  }
  return {
    TimestampFalso,
    collection: vi.fn(),
    doc: vi.fn(),
    getDoc: vi.fn(),
    getDocs: vi.fn(),
    query: vi.fn(),
    setDoc: vi.fn(),
    updateDoc: vi.fn(),
    where: vi.fn(),
    getFunctions: vi.fn(),
    httpsCallable: vi.fn(),
    importarEnServidor: vi.fn(),
    recalcularResumenEconomicoCliente: vi.fn(),
  };
});

const TimestampFalso = mocks.TimestampFalso;

vi.mock("firebase/firestore", () => ({
  Timestamp: mocks.TimestampFalso,
  collection: mocks.collection,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  setDoc: mocks.setDoc,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
}));

vi.mock("firebase/functions", () => ({
  getFunctions: mocks.getFunctions,
  httpsCallable: mocks.httpsCallable,
}));

vi.mock("../data/repositories/movimientoRepository", () => ({
  recalcularResumenEconomicoCliente:
    mocks.recalcularResumenEconomicoCliente,
}));

import {
  COLECCIONES_BACKUP,
  FORMATO_BACKUP,
  VERSION_BACKUP,
  deserializarDesdeBackup,
  exportarBackup,
  importarBackup,
  serializarParaBackup,
  validarBackup,
  type BackupWeb,
} from "../data/repositories/backupRepository";

const db = {} as Firestore;

function backupVacio(negocioId = "uid-admin"): BackupWeb {
  return {
    formato: FORMATO_BACKUP,
    version: VERSION_BACKUP,
    negocioId,
    exportadoEn: "2026-12-29T10:00:00.000Z",
    colecciones: Object.fromEntries(
      COLECCIONES_BACKUP.map((coleccion) => [coleccion, []]),
    ) as unknown as BackupWeb["colecciones"],
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.collection.mockImplementation(
    (_db: unknown, nombre: string) => ({ nombre }),
  );
  mocks.where.mockImplementation(
    (campo: string, op: string, valor: unknown) => ({
      campo,
      op,
      valor,
    }),
  );
  mocks.query.mockImplementation((...args: unknown[]) => args);
  mocks.doc.mockImplementation(
    (_db: unknown, coleccion: string, id: string) => ({
      coleccion,
      id,
    }),
  );
  mocks.getDoc.mockResolvedValue({ exists: () => true, data: () => ({}) });
  mocks.getDocs.mockResolvedValue({ docs: [] });
  mocks.setDoc.mockResolvedValue(undefined);
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.getFunctions.mockReturnValue({});
  mocks.httpsCallable.mockReturnValue(mocks.importarEnServidor);
  mocks.recalcularResumenEconomicoCliente.mockResolvedValue(undefined);
});

describe("serialización del backup", () => {
  it("convierte Timestamp a marcador JSON y lo reconstruye", () => {
    const original = new TimestampFalso(100, 250);
    const serializado = serializarParaBackup({
      fecha: original,
      lista: [original],
    });
    expect(serializado).toEqual({
      fecha: { __tipo: "timestamp", segundos: 100, nanosegundos: 250 },
      lista: [
        { __tipo: "timestamp", segundos: 100, nanosegundos: 250 },
      ],
    });
    const reconstruido = deserializarDesdeBackup(serializado) as {
      fecha: { seconds: number; nanoseconds: number };
    };
    expect(reconstruido.fecha).toBeInstanceOf(TimestampFalso);
    expect(reconstruido.fecha.seconds).toBe(100);
    expect(reconstruido.fecha.nanoseconds).toBe(250);
  });
});

describe("exportarBackup", () => {
  it("exporta las colecciones del negocio y serializa sus documentos", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "1",
          data: () => ({
            negocioId: "uid-admin",
            fecha: new TimestampFalso(10, 0),
          }),
        },
      ],
    });
    const resultado = await exportarBackup(db, "uid-admin");
    expect(resultado.ok).toBe(true);
    expect(resultado.backup?.colecciones.servicios).toEqual([
      {
        id: "1",
        datos: {
          negocioId: "uid-admin",
          fecha: {
            __tipo: "timestamp",
            segundos: 10,
            nanosegundos: 0,
          },
        },
      },
    ]);
    expect(mocks.getDocs).toHaveBeenCalledTimes(COLECCIONES_BACKUP.length);
  });

  it("devuelve error si falla Firestore", async () => {
    mocks.getDocs.mockRejectedValueOnce(new Error("sin conexión"));
    const resultado = await exportarBackup(db, "uid-admin");
    expect(resultado.ok).toBe(false);
    expect(resultado.mensaje).toContain("No se ha podido exportar");
  });
});

describe("validarBackup", () => {
  it("acepta un backup correcto del mismo negocio", () => {
    const backup = backupVacio();
    expect(validarBackup(backup, "uid-admin")).toEqual({
      ok: true,
      backup,
    });
  });

  it("rechaza formato, versión, negocio o colecciones inválidas", () => {
    expect(validarBackup(null, "uid-admin").ok).toBe(false);
    expect(
      validarBackup(
        { ...backupVacio(), formato: "otro" },
        "uid-admin",
      ).ok,
    ).toBe(false);
    expect(
      validarBackup(
        { ...backupVacio(), version: 2 },
        "uid-admin",
      ).ok,
    ).toBe(false);
    expect(validarBackup(backupVacio(), "otro-negocio").ok).toBe(false);
    const sinGastos = backupVacio() as unknown as {
      colecciones: Record<string, unknown>;
    };
    delete sinGastos.colecciones.gastos;
    expect(validarBackup(sinGastos, "uid-admin").ok).toBe(false);
    const ajeno = backupVacio();
    ajeno.colecciones.movimientos = [
      { id: "1", datos: { negocioId: "otro" } },
    ];
    expect(validarBackup(ajeno, "uid-admin").ok).toBe(false);
  });
});

describe("importarBackup", () => {
  it("importa gastos y movimientos y recalcula los clientes afectados", async () => {
    const backup = backupVacio();
    backup.colecciones.gastos = [
      {
        id: "2000000001",
        datos: {
          negocioId: "uid-admin",
          idGasto: 2000000001,
          concepto: "Luz",
          importe: 80,
          fecha: { __tipo: "timestamp", segundos: 10, nanosegundos: 0 },
          observaciones: null,
        },
      },
    ];
    backup.colecciones.movimientos = [
      {
        id: "1000000001",
        datos: {
          negocioId: "uid-admin",
          idMovimiento: 1000000001,
          idCliente: 5,
          precioFinal: 30,
        },
      },
    ];
    const resultado = await importarBackup(db, "uid-admin", backup);
    expect(resultado).toEqual({
      ok: true,
      mensaje:
        "Importación completada: 2 documentos importados y 0 omitidos.",
      importados: 2,
      omitidos: 0,
      errores: 0,
    });
    expect(mocks.setDoc).toHaveBeenCalledWith(
      { coleccion: "movimientos", id: "1000000001" },
      expect.objectContaining({ negocioId: "uid-admin", idCliente: 5 }),
    );
    expect(
      mocks.recalcularResumenEconomicoCliente,
    ).toHaveBeenCalledWith(db, "uid-admin", 5);
  });

  it("actualiza clientes existentes solo con campos permitidos y omite nuevos", async () => {
    mocks.getDoc
      .mockResolvedValueOnce({ exists: () => true, data: () => ({}) })
      .mockResolvedValueOnce({ exists: () => false, data: () => ({}) });
    const backup = backupVacio();
    backup.colecciones.clientes = [
      {
        id: "1",
        datos: {
          negocioId: "uid-admin",
          idCliente: 1,
          nombre: "Ana",
          apellidos: "García",
          dni: "ANA1",
          fechaRegistro: 100,
        },
      },
      {
        id: "2",
        datos: {
          negocioId: "uid-admin",
          idCliente: 2,
          nombre: "Luis",
          apellidos: "Pérez",
          dni: "LUIS1",
        },
      },
    ];
    const resultado = await importarBackup(db, "uid-admin", backup);
    expect(resultado.importados).toBe(1);
    expect(resultado.omitidos).toBe(1);
    expect(resultado.errores).toBe(0);
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      { coleccion: "clientes", id: "1" },
      expect.objectContaining({
        nombre: "Ana",
        apellidos: "García",
        dni: "ANA1",
      }),
    );
    expect(
      (mocks.updateDoc.mock.calls[0][1] as Record<string, unknown>)
        .fechaRegistro,
    ).toBeUndefined();
  });

  it("no importa nada si el backup es de otro negocio", async () => {
    const resultado = await importarBackup(
      db,
      "uid-admin",
      backupVacio("otro"),
    );
    expect(resultado.ok).toBe(false);
    expect(resultado.importados).toBe(0);
    expect(mocks.setDoc).not.toHaveBeenCalled();
  });

  it("usa la Cloud Function cuando se pasa app y recalcula clientes", async () => {
    mocks.importarEnServidor.mockResolvedValue({
      data: {
        ok: true,
        mensaje: "Importación completada en servidor.",
        importados: 3,
        omitidos: 0,
        errores: 0,
      },
    });
    const backup = backupVacio();
    backup.colecciones.movimientos = [
      { id: "1", datos: { negocioId: "uid-admin", idCliente: 9 } },
    ];
    const resultado = await importarBackup(
      db,
      "uid-admin",
      backup,
      {} as FirebaseApp,
    );
    expect(resultado).toEqual({
      ok: true,
      mensaje: "Importación completada en servidor.",
      importados: 3,
      omitidos: 0,
      errores: 0,
    });
    expect(mocks.httpsCallable).toHaveBeenCalledWith(
      {},
      "importarBackupWeb",
    );
    expect(mocks.importarEnServidor).toHaveBeenCalledWith({ backup });
    expect(mocks.setDoc).not.toHaveBeenCalled();
    expect(
      mocks.recalcularResumenEconomicoCliente,
    ).toHaveBeenCalledWith(db, "uid-admin", 9);
  });
});
