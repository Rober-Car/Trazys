import type { Firestore } from "firebase/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  runTransaction: vi.fn(),
  txDelete: vi.fn(),
  txGet: vi.fn(),
  txSet: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  deleteDoc: mocks.deleteDoc,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  runTransaction: mocks.runTransaction,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
}));

import {
  MENSAJE_CONEXION_ACTIVIDADES,
  MENSAJE_CREAR_ACTIVIDAD,
  MENSAJE_DEMASIADAS_RESERVAS,
  MENSAJE_PERMISOS_ACTIVIDADES,
  MENSAJE_SESION_INCONSISTENTE,
  actualizarActividad,
  crearActividad,
  darDeBajaActividad,
  eliminarActividad,
  listarActividades,
  reactivarActividad,
} from "../data/repositories/actividadRepository";
import { MENSAJE_PERMISOS_SESIONES } from "../data/repositories/sesionRepository";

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

function sesionSnapshot(id: string, datos: Record<string, unknown>) {
  return {
    id,
    data: () => datos,
    ref: docRef(["sesiones", id]),
  };
}

function reservaSnapshot(
  id: string,
  datos: Record<string, unknown>,
) {
  const ref = { tipo: "reserva", id };
  return {
    id,
    data: () => datos,
    ref,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.collection.mockImplementation(
    (_db: unknown, nombre: string) => ({
      tipo: "coleccion",
      nombre,
    }),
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
  mocks.getDoc.mockResolvedValue(documento(false));
  mocks.getDocs.mockResolvedValue({ docs: [] });
  mocks.deleteDoc.mockResolvedValue(undefined);
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.runTransaction.mockImplementation(
    async (
      _db: unknown,
      callback: (transaccion: unknown) => unknown,
    ) =>
      callback({
        get: mocks.txGet,
        set: mocks.txSet,
        delete: mocks.txDelete,
      }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listarActividades", () => {
  it("carga, normaliza y ordena las actividades del negocio", async () => {
    mocks.getDocs.mockResolvedValue({
      docs: [
        {
          id: "2000000002",
          data: () => ({
            idServicio: 2000000002,
            negocioId: "uid-admin",
            nombre: "Zumba",
            descripcion: "Baile",
            activo: true,
            precio: 12.5,
            permiteCombinarDia: false,
          }),
        },
        {
          id: "2000000003",
          data: () => ({
            idServicio: 2000000003,
            negocioId: "uid-admin",
            nombre: "Yoga",
            activo: false,
          }),
        },
        {
          id: "2000000001",
          data: () => ({
            idServicio: 2000000001,
            negocioId: "uid-admin",
            nombre: "CrossFit",
            descripcion: "",
            activo: true,
            precio: 30,
            permiteCombinarDia: true,
          }),
        },
      ],
    });

    const resultado = await listarActividades(db, "uid-admin");

    expect(resultado.ok).toBe(true);
    expect(resultado.actividades?.map((a) => a.nombre)).toEqual([
      "CrossFit",
      "Zumba",
      "Yoga",
    ]);
    expect(resultado.actividades?.[1]).toEqual({
      idServicio: 2000000002,
      negocioId: "uid-admin",
      nombre: "Zumba",
      descripcion: "Baile",
      activo: true,
      precio: 12.5,
      permiteCombinarDia: false,
    });
    expect(resultado.actividades?.[2]).toEqual({
      idServicio: 2000000003,
      negocioId: "uid-admin",
      nombre: "Yoga",
      descripcion: "",
      activo: false,
      precio: 0,
      permiteCombinarDia: true,
    });
    expect(mocks.where).toHaveBeenCalledWith(
      "negocioId",
      "==",
      "uid-admin",
    );
    expect(mocks.collection).toHaveBeenCalledWith(db, "servicios");
  });

  it("descarta documentos incoherentes y traduce errores de permisos", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "1",
          data: () => ({
            idServicio: 2,
            negocioId: "uid-admin",
            nombre: "Inválida",
          }),
        },
      ],
    });
    const vacia = await listarActividades(db, "uid-admin");
    expect(vacia).toEqual({ ok: true, actividades: [] });

    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    const denegada = await listarActividades(db, "uid-admin");
    expect(denegada).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_ACTIVIDADES,
    });
  });
});

describe("crearActividad", () => {
  it("crea la actividad con id alto y los campos permitidos", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    mocks.txGet.mockResolvedValueOnce(documento(false));

    const resultado = await crearActividad(db, "uid-admin", {
      nombre: "  CrossFit  ",
      descripcion: "  Entrenamiento  ",
      precio: 30,
      permiteCombinarDia: false,
    });

    expect(resultado).toEqual({
      ok: true,
      actividad: {
        idServicio: 1_000_000_000,
        negocioId: "uid-admin",
        nombre: "CrossFit",
        descripcion: "Entrenamiento",
        activo: true,
        precio: 30,
        permiteCombinarDia: false,
      },
    });
    expect(mocks.doc).toHaveBeenCalledWith(
      db,
      "servicios",
      "1000000000",
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["servicios", "1000000000"]),
      {
        idServicio: 1_000_000_000,
        negocioId: "uid-admin",
        nombre: "CrossFit",
        descripcion: "Entrenamiento",
        activo: true,
        precio: 30,
        permiteCombinarDia: false,
      },
    );
  });

  it("reintenta con otro id si el documento ya existe", async () => {
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.5);
    mocks.txGet
      .mockResolvedValueOnce(documento(true))
      .mockResolvedValueOnce(documento(false));

    const resultado = await crearActividad(db, "uid-admin", {
      nombre: "CrossFit",
      descripcion: "",
      precio: 0,
      permiteCombinarDia: true,
    });

    expect(resultado.ok).toBe(true);
    expect(resultado.actividad?.idServicio).toBe(1_500_000_000);
    expect(mocks.txGet).toHaveBeenCalledTimes(2);
    expect(mocks.txSet).toHaveBeenCalledTimes(1);
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["servicios", "1500000000"]),
      expect.objectContaining({ idServicio: 1_500_000_000 }),
    );
  });

  it("reintenta si Firestore deniega la lectura y falla tras agotar intentos", async () => {
    mocks.txGet.mockRejectedValue(
      errorConCodigo("permission-denied"),
    );

    const resultado = await crearActividad(db, "uid-admin", {
      nombre: "CrossFit",
      descripcion: "",
      precio: 30,
      permiteCombinarDia: true,
    });

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CREAR_ACTIVIDAD,
    });
    expect(mocks.runTransaction).toHaveBeenCalledTimes(3);
    expect(mocks.txSet).not.toHaveBeenCalled();
  });

  it("valida los datos antes de abrir la transacción", async () => {
    const resultado = await crearActividad(db, "uid-admin", {
      nombre: "   ",
      descripcion: "",
      precio: 30,
      permiteCombinarDia: true,
    });

    expect(resultado).toEqual({
      ok: false,
      mensaje: "El nombre de la actividad es obligatorio.",
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it("traduce un fallo de conexión", async () => {
    mocks.runTransaction.mockRejectedValue(
      errorConCodigo("unavailable"),
    );

    const resultado = await crearActividad(db, "uid-admin", {
      nombre: "CrossFit",
      descripcion: "",
      precio: 30,
      permiteCombinarDia: true,
    });

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CONEXION_ACTIVIDADES,
    });
  });
});

describe("actualizarActividad y reactivarActividad", () => {
  it("actualiza solo los campos editables", async () => {
    const resultado = await actualizarActividad(db, 42, {
      nombre: "  CrossFit  ",
      descripcion: "  Nueva descripción  ",
      precio: 25.5,
      permiteCombinarDia: false,
    });

    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["servicios", "42"]),
      {
        nombre: "CrossFit",
        descripcion: "Nueva descripción",
        precio: 25.5,
        permiteCombinarDia: false,
      },
    );
  });

  it("no actualiza si los datos no son válidos", async () => {
    const resultado = await actualizarActividad(db, 42, {
      nombre: "CrossFit",
      descripcion: "",
      precio: -5,
      permiteCombinarDia: true,
    });

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Introduce un precio válido (0 o mayor).",
    });
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it("reactiva la actividad", async () => {
    const resultado = await reactivarActividad(db, 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["servicios", "42"]),
      { activo: true },
    );
  });
});

describe("darDeBajaActividad", () => {
  const ahora = new Date();
  const inicio = new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate(),
  ).getTime();
  const manana = inicio + 24 * 60 * 60 * 1000;
  const ayer = inicio - 24 * 60 * 60 * 1000;

  it("elimina solo las sesiones futuras con sus reservas y da de baja la actividad", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [
          sesionSnapshot("100", { fecha: ayer, negocioId: "uid-admin" }),
          sesionSnapshot("200", { fecha: manana, negocioId: "uid-admin" }),
        ],
      })
      .mockResolvedValueOnce({ docs: [] });
    mocks.txGet.mockResolvedValueOnce(
      documento(true, { fecha: manana, negocioId: "uid-admin" }),
    );

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.getDocs).toHaveBeenCalledTimes(2);
    expect(mocks.where).toHaveBeenCalledWith("negocioId", "==", "uid-admin");
    expect(mocks.where).toHaveBeenCalledWith("idServicio", "==", 42);
    expect(mocks.where).toHaveBeenCalledWith("sesionId", "==", 200);
    expect(mocks.txDelete).toHaveBeenCalledTimes(1);
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["sesiones", "200"]),
    );
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["servicios", "42"]),
      { activo: false },
    );
  });

  it("borra las reservas, la sesión y actualiza la agenda derivada", async () => {
    const reservaRef = { tipo: "reserva", id: "5_200" };
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: manana })],
      })
      .mockResolvedValueOnce({
        docs: [
          {
            id: "5_200",
            data: () => ({ clienteId: 5 }),
            ref: reservaRef,
          },
        ],
      });
    mocks.txGet.mockResolvedValueOnce(
      documento(true, { fecha: manana, negocioId: "uid-admin" }),
    );
    mocks.getDoc.mockResolvedValueOnce(
      documento(true, {
        negocioId: "uid-admin",
        fecha: manana,
        sesiones: { "200": 42, "999": 7 },
      }),
    );

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txDelete).toHaveBeenCalledWith(reservaRef);
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["sesiones", "200"]),
    );
    expect(mocks.getDoc).toHaveBeenCalledWith(
      docRef(["clientes", "5", "agenda", String(manana)]),
    );
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["clientes", "5", "agenda", String(manana)]),
      { sesiones: { "999": 7 } },
    );
  });

  it("elimina el documento de agenda si ya no quedan sesiones", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: manana })],
      })
      .mockResolvedValueOnce({
        docs: [reservaSnapshot("5_200", { clienteId: 5 })],
      });
    mocks.txGet.mockResolvedValueOnce(
      documento(true, { fecha: manana }),
    );
    mocks.getDoc.mockResolvedValueOnce(
      documento(true, {
        negocioId: "uid-admin",
        fecha: manana,
        sesiones: { "200": 42 },
      }),
    );

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.deleteDoc).toHaveBeenCalledWith(
      docRef(["clientes", "5", "agenda", String(manana)]),
    );
  });

  it("falla de forma segura si la sesión no existe pero conserva reservas", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: manana })],
      })
      .mockResolvedValueOnce({
        docs: [reservaSnapshot("5_200", { clienteId: 5 })],
      });
    mocks.txGet.mockResolvedValueOnce(documento(false));

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_SESION_INCONSISTENTE,
    });
    expect(mocks.txDelete).not.toHaveBeenCalled();
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it("rechaza sesiones con demasiadas reservas para la cascada atómica", async () => {
    const reservas = Array.from({ length: 499 }, (_, indice) =>
      reservaSnapshot(`${indice}_200`, { clienteId: indice }),
    );
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: manana })],
      })
      .mockResolvedValueOnce({ docs: reservas });

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_DEMASIADAS_RESERVAS,
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it("reintenta la cascada si la transacción se aborta por contención", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: manana })],
      })
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({ docs: [] });
    mocks.runTransaction.mockRejectedValueOnce(
      errorConCodigo("aborted"),
    );
    mocks.txGet.mockResolvedValueOnce(
      documento(true, { fecha: manana }),
    );

    const resultado = await darDeBajaActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.runTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.getDocs).toHaveBeenCalledTimes(3);
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["servicios", "42"]),
      { activo: false },
    );
  });
});

describe("eliminarActividad", () => {
  it("elimina todas las sesiones y después la actividad", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [
          sesionSnapshot("100", { fecha: 1000 }),
          sesionSnapshot("200", { fecha: 2000 }),
        ],
      })
      .mockResolvedValue({ docs: [] });
    mocks.txGet.mockResolvedValue(
      documento(true, { fecha: 1000 }),
    );

    const resultado = await eliminarActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({ ok: true });
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["sesiones", "100"]),
    );
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["sesiones", "200"]),
    );
    expect(mocks.deleteDoc).toHaveBeenCalledWith(
      docRef(["servicios", "42"]),
    );
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it("no elimina la actividad si falla la cascada de una sesión", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [sesionSnapshot("200", { fecha: 2000 })],
      })
      .mockResolvedValueOnce({ docs: [] });
    mocks.txGet.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );

    const resultado = await eliminarActividad(db, "uid-admin", 42);

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SESIONES,
    });
    expect(mocks.deleteDoc).not.toHaveBeenCalled();
  });
});
