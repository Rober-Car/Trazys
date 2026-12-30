import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, coleccion: string, id: string) => ({
    coleccion,
    id,
  })),
  getDoc: vi.fn(),
  runTransaction: vi.fn(),
  txGet: vi.fn(),
  txSet: vi.fn(),
  txUpdate: vi.fn(),
  txDelete: vi.fn(),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(),
  batchUpdate: vi.fn(),
  batchCommit: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  runTransaction: mocks.runTransaction,
  updateDoc: mocks.updateDoc,
  writeBatch: mocks.writeBatch,
}));

import {
  actualizarLogoNegocio,
  actualizarNegocio,
  crearNegocio,
  guardarHorarioNegocio,
  MENSAJE_CODIGO_EN_USO,
  MENSAJE_CODIGO_INCOHERENTE,
  MENSAJE_GUARDAR_HORARIO,
  MENSAJE_LOGO_NEGOCIO,
  obtenerNegocio,
} from "../data/repositories/negocioRepository";

const db = {} as Firestore;

function documento(
  existe: boolean,
  datos: Record<string, unknown> = {},
) {
  return {
    exists: () => existe,
    data: () => datos,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.doc.mockImplementation(
    (_db: unknown, coleccion: string, id: string) => ({
      coleccion,
      id,
    }),
  );
  mocks.runTransaction.mockImplementation(
    async (
      _db: unknown,
      callback: (transaccion: unknown) => unknown,
    ) =>
      callback({
        get: mocks.txGet,
        set: mocks.txSet,
        update: mocks.txUpdate,
        delete: mocks.txDelete,
      }),
  );
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.writeBatch.mockImplementation(() => ({
    update: mocks.batchUpdate,
    commit: mocks.batchCommit,
  }));
  mocks.batchCommit.mockResolvedValue(undefined);
});

describe("obtenerNegocio", () => {
  it("devuelve los datos combinados del negocio privado y el público", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, {
          adminUid: "uid-admin",
          nombre: "Centro Norte",
          codigoMaestro: "123456",
        }),
      )
      .mockResolvedValueOnce(
        documento(true, {
          nombre: "Centro Norte",
          codigoMaestro: "123456",
          logo: "https://example.com/logo.jpg?rev=1",
          horarioCentro: {
            MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
            TUESDAY: [],
          },
          horarioActividades: {
            WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
          },
          horarioExcepciones: [
            { fecha: 1000, tramos: [{ apertura: "10:00", cierre: "13:00" }] },
          ],
        }),
      );

    const resultado = await obtenerNegocio(db, "uid-admin");

    expect(resultado).toEqual({
      ok: true,
      negocio: {
        negocioId: "uid-admin",
        nombre: "Centro Norte",
        codigoMaestro: "123456",
        logo: "https://example.com/logo.jpg?rev=1",
        horario: {
          centro: {
            MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
            TUESDAY: [],
          },
          actividades: {
            WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
          },
          excepciones: [
            {
              fecha: 1000,
              tramos: [{ apertura: "10:00", cierre: "13:00" }],
            },
          ],
        },
      },
    });
    expect(mocks.doc).toHaveBeenNthCalledWith(
      1,
      db,
      "negocios",
      "uid-admin",
    );
    expect(mocks.doc).toHaveBeenNthCalledWith(
      2,
      db,
      "negocios_publicos",
      "uid-admin",
    );
  });

  it("informa cuando falta alguno de los documentos del centro", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, {
          adminUid: "uid-admin",
          nombre: "Centro Norte",
          codigoMaestro: "123456",
        }),
      )
      .mockResolvedValueOnce(documento(false));

    const resultado = await obtenerNegocio(db, "uid-admin");

    expect(resultado).toEqual({
      ok: false,
      mensaje: "No se han encontrado los datos del centro.",
    });
  });

  it("rechaza documentos con campos no válidos", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, { nombre: 42, codigoMaestro: "123456" }),
      )
      .mockResolvedValueOnce(
        documento(true, { nombre: "Centro", codigoMaestro: "123456" }),
      );

    const resultado = await obtenerNegocio(db, "uid-admin");

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Los datos del centro no son válidos. Contacta con soporte.",
    });
  });

  it("traduce los errores de permisos de Firestore", async () => {
    mocks.getDoc.mockRejectedValue(
      Object.assign(new Error("denegado"), {
        code: "permission-denied",
      }),
    );

    const resultado = await obtenerNegocio(db, "uid-admin");

    expect(resultado).toEqual({
      ok: false,
      mensaje: "No tienes permisos para gestionar los datos del centro.",
    });
  });
});

describe("crearNegocio", () => {
  it("crea el centro, lo publica, reserva el código y actualiza el usuario", async () => {
    mocks.txGet.mockResolvedValue(documento(false));

    const resultado = await crearNegocio(
      db,
      "uid-admin",
      "  Centro Norte  ",
      " 123456 ",
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txGet).toHaveBeenCalledWith({
      coleccion: "codigos_maestros",
      id: "123456",
    });
    expect(mocks.txSet).toHaveBeenCalledWith(
      { coleccion: "negocios", id: "uid-admin" },
      {
        adminUid: "uid-admin",
        nombre: "Centro Norte",
        codigoMaestro: "123456",
      },
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      { coleccion: "negocios_publicos", id: "uid-admin" },
      { nombre: "Centro Norte", codigoMaestro: "123456" },
    );
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      { coleccion: "usuarios", id: "uid-admin" },
      { negocioId: "uid-admin" },
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      { coleccion: "codigos_maestros", id: "123456" },
      { negocioId: "uid-admin" },
    );
    expect(mocks.txSet).toHaveBeenCalledTimes(3);
  });

  it("rechaza un código maestro ya reservado sin escribir nada", async () => {
    mocks.txGet.mockResolvedValue(
      documento(true, { negocioId: "otro-admin" }),
    );

    const resultado = await crearNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "123456",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CODIGO_EN_USO,
    });
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txUpdate).not.toHaveBeenCalled();
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });

  it("valida el nombre y el código antes de abrir la transacción", async () => {
    const sinNombre = await crearNegocio(
      db,
      "uid-admin",
      "   ",
      "123456",
    );
    const sinCodigo = await crearNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "   ",
    );

    expect(sinNombre).toEqual({
      ok: false,
      mensaje: "Introduce el nombre del centro.",
    });
    expect(sinCodigo).toEqual({
      ok: false,
      mensaje: "Introduce el código maestro.",
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it("traduce un fallo de conexión de Firestore", async () => {
    mocks.runTransaction.mockRejectedValue(
      Object.assign(new Error("sin conexión"), {
        code: "unavailable",
      }),
    );

    const resultado = await crearNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "123456",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });
  });
});

describe("actualizarNegocio", () => {
  it("actualiza solo el nombre cuando el código maestro no cambia", async () => {
    const resultado = await actualizarNegocio(
      db,
      "uid-admin",
      "  Centro Norte  ",
      " 123456 ",
      "123456",
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txGet).not.toHaveBeenCalled();
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios", id: "uid-admin" },
      { nombre: "Centro Norte" },
    );
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios_publicos", id: "uid-admin" },
      { nombre: "Centro Norte" },
    );
    expect(mocks.txUpdate).toHaveBeenCalledTimes(2);
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });

  it("cambia el código maestro reservando el nuevo y borrando el anterior", async () => {
    mocks.txGet
      .mockResolvedValueOnce(documento(false))
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin" }),
      );

    const resultado = await actualizarNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "654321",
      "123456",
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txGet).toHaveBeenCalledWith({
      coleccion: "codigos_maestros",
      id: "654321",
    });
    expect(mocks.txGet).toHaveBeenCalledWith({
      coleccion: "codigos_maestros",
      id: "123456",
    });
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios", id: "uid-admin" },
      { nombre: "Centro Norte", codigoMaestro: "654321" },
    );
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios_publicos", id: "uid-admin" },
      { nombre: "Centro Norte", codigoMaestro: "654321" },
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      { coleccion: "codigos_maestros", id: "654321" },
      { negocioId: "uid-admin" },
    );
    expect(mocks.txDelete).toHaveBeenCalledWith({
      coleccion: "codigos_maestros",
      id: "123456",
    });
  });

  it("no duplica la reserva del nuevo código si ya era propia", async () => {
    mocks.txGet
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin" }),
      )
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin" }),
      );

    const resultado = await actualizarNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "654321",
      "123456",
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txDelete).toHaveBeenCalledWith({
      coleccion: "codigos_maestros",
      id: "123456",
    });
  });

  it("rechaza el cambio si el nuevo código pertenece a otro centro", async () => {
    mocks.txGet
      .mockResolvedValueOnce(
        documento(true, { negocioId: "otro-admin" }),
      )
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin" }),
      );

    const resultado = await actualizarNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "654321",
      "123456",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CODIGO_EN_USO,
    });
    expect(mocks.txUpdate).not.toHaveBeenCalled();
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });

  it("rechaza el cambio si la reserva del código anterior es incoherente", async () => {
    mocks.txGet
      .mockResolvedValueOnce(documento(false))
      .mockResolvedValueOnce(
        documento(true, { negocioId: "otro-admin" }),
      );

    const resultado = await actualizarNegocio(
      db,
      "uid-admin",
      "Centro Norte",
      "654321",
      "123456",
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CODIGO_INCOHERENTE,
    });
    expect(mocks.txUpdate).not.toHaveBeenCalled();
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });
});

describe("logo y horario del negocio", () => {
  it("actualiza el logo en negocios y negocios_publicos en un lote", async () => {
    const resultado = await actualizarLogoNegocio(
      db,
      "uid-admin",
      "https://example.com/logo.jpg?rev=1",
    );
    expect(resultado).toEqual({ ok: true });
    expect(mocks.batchUpdate).toHaveBeenCalledTimes(2);
    expect(mocks.batchUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios", id: "uid-admin" },
      { logo: "https://example.com/logo.jpg?rev=1" },
    );
    expect(mocks.batchUpdate).toHaveBeenCalledWith(
      { coleccion: "negocios_publicos", id: "uid-admin" },
      { logo: "https://example.com/logo.jpg?rev=1" },
    );
    expect(mocks.batchCommit).toHaveBeenCalled();
  });

  it("traduce errores al guardar el logo", async () => {
    mocks.batchCommit.mockRejectedValueOnce(new Error("fallo"));
    expect(await actualizarLogoNegocio(db, "uid-admin", "url")).toEqual({
      ok: false,
      mensaje: MENSAJE_LOGO_NEGOCIO,
    });
  });

  it("guarda el horario solo en negocios_publicos con el formato nuevo", async () => {
    const resultado = await guardarHorarioNegocio(db, "uid-admin", {
      centro: {
        MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
      },
      actividades: {
        WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
      },
      excepciones: [
        { fecha: 1000, tramos: [{ apertura: "10:00", cierre: "13:00" }] },
      ],
    });
    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      { coleccion: "negocios_publicos", id: "uid-admin" },
      {
        horarioCentro: {
          MONDAY: [{ apertura: "09:00", cierre: "14:00" }],
        },
        horarioActividades: {
          WEDNESDAY: [{ idServicio: 2, hora: "18:00" }],
        },
        horarioExcepciones: [
          {
            fecha: 1000,
            tramos: [{ apertura: "10:00", cierre: "13:00" }],
          },
        ],
      },
    );
  });

  it("traduce errores al guardar el horario", async () => {
    mocks.updateDoc.mockRejectedValueOnce(new Error("fallo"));
    expect(
      await guardarHorarioNegocio(db, "uid-admin", {
        centro: {},
        actividades: {},
        excepciones: [],
      }),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_GUARDAR_HORARIO,
    });
  });
});
