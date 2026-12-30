import type { Firestore } from "firebase/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inicioDeHoy } from "../data/models/fecha";
import {
  DIAS_SEMANA,
  type DatosProgramacion,
  type DiaSemana,
  type Sesion,
} from "../data/models/sesion";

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
  MENSAJE_ACTIVIDAD_INACTIVA_SESIONES,
  MENSAJE_ACTUALIZAR_SESION,
  MENSAJE_DEMASIADAS_SESIONES,
  MENSAJE_GENERAR_SESIONES,
  MENSAJE_PERMISOS_SESIONES,
  MENSAJE_SIN_SESIONES,
  actualizarSesion,
  contarReservasSesion,
  generarSesionesActividad,
  listarSesionesActividad,
} from "../data/repositories/sesionRepository";

const db = {} as Firestore;
const ahora = new Date();
const HOY = inicioDeHoy(ahora);
const AYER = new Date(
  ahora.getFullYear(),
  ahora.getMonth(),
  ahora.getDate() - 1,
).getTime();
const MANANA = new Date(
  ahora.getFullYear(),
  ahora.getMonth(),
  ahora.getDate() + 1,
).getTime();
const DIA_HOY = new Date(HOY).getDay() as DiaSemana;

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

function sesionDoc(id: string, datos: Record<string, unknown>) {
  return {
    id,
    data: () => datos,
    ref: docRef(["sesiones", id]),
  };
}

function datosProgramacion(
  extras: Partial<DatosProgramacion> = {},
): DatosProgramacion {
  return {
    desde: HOY,
    hasta: HOY,
    horariosPorDia: { [DIA_HOY]: "18:00" },
    aperturaReserva: "09:00",
    duracion: "60",
    capacidad: "20",
    ...extras,
  };
}

function sesionBase(
  extras: Partial<Sesion> = {},
): Sesion {
  return {
    idSesion: 1_000_000_001,
    negocioId: "uid-admin",
    idServicio: 42,
    fecha: HOY,
    hora: "18:00",
    duracionMinutos: 60,
    capacidad: 20,
    plazasDisponibles: 17,
    horaDesdeReserva: "08:00",
    ...extras,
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

describe("listarSesionesActividad", () => {
  it("normaliza y ordena las sesiones del servicio", async () => {
    mocks.getDocs.mockResolvedValue({
      docs: [
        sesionDoc("2", {
          idSesion: 2,
          negocioId: "uid-admin",
          idServicio: 42,
          fecha: MANANA,
          hora: "10:00",
          duracionMinutos: 45,
          capacidad: 15,
          plazasDisponibles: 10,
        }),
        sesionDoc("1", {
          idSesion: 1,
          negocioId: "uid-admin",
          idServicio: 42,
          fecha: HOY,
          hora: "18:00",
          duracionMinutos: 60,
          capacidad: 20,
          plazasDisponibles: 20,
          horaDesdeReserva: "09:00",
        }),
      ],
    });

    const resultado = await listarSesionesActividad(db, "uid-admin", 42);

    expect(resultado.ok).toBe(true);
    expect(resultado.sesiones?.map((s) => s.idSesion)).toEqual([1, 2]);
    expect(resultado.sesiones?.[1].horaDesdeReserva).toBeNull();
    expect(mocks.where).toHaveBeenCalledWith("negocioId", "==", "uid-admin");
    expect(mocks.where).toHaveBeenCalledWith("idServicio", "==", 42);
  });

  it("descarta documentos incoherentes y traduce permisos", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        sesionDoc("1", {
          idSesion: 2,
          negocioId: "uid-admin",
          idServicio: 42,
          fecha: HOY,
          hora: "18:00",
          duracionMinutos: 60,
          capacidad: 20,
          plazasDisponibles: 20,
        }),
      ],
    });
    expect(
      await listarSesionesActividad(db, "uid-admin", 42),
    ).toEqual({ ok: true, sesiones: [] });

    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(
      await listarSesionesActividad(db, "uid-admin", 42),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SESIONES,
    });
  });
});

describe("contarReservasSesion", () => {
  it("cuenta las reservas y devuelve null si falla la consulta", async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [{}, {}] });
    expect(await contarReservasSesion(db, "uid-admin", 7)).toBe(2);
    expect(mocks.where).toHaveBeenCalledWith("sesionId", "==", 7);

    mocks.getDocs.mockRejectedValueOnce(errorConCodigo("unavailable"));
    expect(await contarReservasSesion(db, "uid-admin", 7)).toBeNull();
  });
});

describe("generarSesionesActividad", () => {
  it("rechaza actividades de baja sin tocar Firestore", async () => {
    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: false },
      datosProgramacion(),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_ACTIVIDAD_INACTIVA_SESIONES,
    });
    expect(mocks.getDocs).not.toHaveBeenCalled();
  });

  it("valida la programación antes de consultar Firestore", async () => {
    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion({ duracion: "0" }),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: "La duración debe ser un número entero mayor que 0.",
    });
    expect(mocks.getDocs).not.toHaveBeenCalled();
  });

  it("rechaza rangos que no generan ninguna sesión", async () => {
    const otroDia = ((DIA_HOY + 1) % 7) as DiaSemana;
    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion({ horariosPorDia: { [otroDia]: "18:00" } }),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_SIN_SESIONES,
    });
    expect(mocks.getDocs).not.toHaveBeenCalled();
  });

  it("rechaza rangos con demasiadas sesiones", async () => {
    const hasta = new Date(
      ahora.getFullYear(),
      ahora.getMonth(),
      ahora.getDate() + 400,
    ).getTime();
    const todos: Partial<Record<DiaSemana, string>> = {};
    for (const { dia } of DIAS_SEMANA) {
      todos[dia] = "18:00";
    }
    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion({
        hasta,
        horariosPorDia: todos,
        aperturaReserva: null,
      }),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_DEMASIADAS_SESIONES,
    });
    expect(mocks.getDocs).not.toHaveBeenCalled();
  });

  it("elimina sesiones futuras y crea las nuevas en una transacción", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [
          sesionDoc("1", { fecha: AYER }),
          sesionDoc("2", { fecha: MANANA }),
        ],
      })
      .mockResolvedValueOnce({ docs: [] });
    mocks.txGet
      .mockResolvedValueOnce(documento(true, { fecha: MANANA }))
      .mockResolvedValueOnce(documento(false));

    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion(),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.sesiones).toHaveLength(1);
    expect(resultado.sesiones?.[0]).toEqual({
      idSesion: 1_000_000_000,
      negocioId: "uid-admin",
      idServicio: 42,
      fecha: HOY,
      hora: "18:00",
      duracionMinutos: 60,
      capacidad: 20,
      plazasDisponibles: 20,
      horaDesdeReserva: "09:00",
    });
    expect(mocks.txDelete).toHaveBeenCalledTimes(1);
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["sesiones", "2"]),
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["sesiones", "1000000000"]),
      {
        idSesion: 1_000_000_000,
        negocioId: "uid-admin",
        idServicio: 42,
        fecha: HOY,
        hora: "18:00",
        duracionMinutos: 60,
        capacidad: 20,
        plazasDisponibles: 20,
        horaDesdeReserva: "09:00",
      },
    );
    expect(mocks.runTransaction).toHaveBeenCalledTimes(2);
  });

  it("reintenta con nuevos ids si el documento ya existe", async () => {
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.5);
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });
    mocks.txGet
      .mockResolvedValueOnce(documento(true))
      .mockResolvedValueOnce(documento(false));

    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion(),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.sesiones?.[0].idSesion).toBe(1_500_000_000);
    expect(mocks.runTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.txSet).toHaveBeenCalledTimes(1);
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["sesiones", "1500000000"]),
      expect.objectContaining({ idSesion: 1_500_000_000 }),
    );
  });

  it("traduce errores de permisos al leer las sesiones existentes", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );

    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion(),
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SESIONES,
    });
  });

  it("traduce un fallo de conexión al crear las sesiones", async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });
    mocks.runTransaction.mockRejectedValueOnce(
      errorConCodigo("unavailable"),
    );

    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion(),
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });
  });

  it("devuelve el error genérico si se agotan los intentos de id", async () => {
    mocks.getDocs.mockResolvedValue({ docs: [] });
    mocks.txGet.mockResolvedValue(documento(true));

    const resultado = await generarSesionesActividad(
      db,
      "uid-admin",
      { idServicio: 42, activo: true },
      datosProgramacion(),
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_GENERAR_SESIONES,
    });
    expect(mocks.runTransaction).toHaveBeenCalledTimes(3);
    expect(mocks.txSet).not.toHaveBeenCalled();
  });
});

describe("actualizarSesion", () => {
  it("recalcula plazas con el número real de reservas y actualiza la sesión", async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [{}, {}] });
    const original = sesionBase();

    const resultado = await actualizarSesion(
      db,
      "uid-admin",
      original,
      {
        fecha: HOY,
        hora: "10:00",
        duracionMinutos: 45,
        capacidad: 10,
        horaDesdeReserva: null,
      },
    );

    expect(resultado).toEqual({
      ok: true,
      inscritos: 2,
      sesion: {
        ...original,
        fecha: HOY,
        hora: "10:00",
        duracionMinutos: 45,
        capacidad: 10,
        plazasDisponibles: 8,
        horaDesdeReserva: null,
      },
    });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["sesiones", String(original.idSesion)]),
      {
        fecha: HOY,
        hora: "10:00",
        duracionMinutos: 45,
        capacidad: 10,
        plazasDisponibles: 8,
        horaDesdeReserva: null,
      },
    );
  });

  it("usa las plazas almacenadas como respaldo si falla el conteo de reservas", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("unavailable"),
    );
    const original = sesionBase({
      capacidad: 20,
      plazasDisponibles: 15,
    });

    const resultado = await actualizarSesion(
      db,
      "uid-admin",
      original,
      {
        fecha: HOY,
        hora: "18:00",
        duracionMinutos: 60,
        capacidad: 10,
        horaDesdeReserva: "08:00",
      },
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.inscritos).toBe(5);
    expect(resultado.sesion?.plazasDisponibles).toBe(5);
  });

  it("no actualiza si los datos no son válidos", async () => {
    const resultado = await actualizarSesion(
      db,
      "uid-admin",
      sesionBase(),
      {
        fecha: HOY,
        hora: "25:00",
        duracionMinutos: 60,
        capacidad: 20,
        horaDesdeReserva: null,
      },
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: "Introduce una hora válida (HH:mm).",
    });
    expect(mocks.getDocs).not.toHaveBeenCalled();
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it("traduce errores de permisos al guardar", async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });
    mocks.updateDoc.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );

    const resultado = await actualizarSesion(
      db,
      "uid-admin",
      sesionBase(),
      {
        fecha: HOY,
        hora: "18:00",
        duracionMinutos: 60,
        capacidad: 20,
        horaDesdeReserva: null,
      },
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SESIONES,
    });
  });

  it("traduce un fallo genérico al guardar", async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });
    mocks.updateDoc.mockRejectedValueOnce(new Error("fallo"));

    const resultado = await actualizarSesion(
      db,
      "uid-admin",
      sesionBase(),
      {
        fecha: HOY,
        hora: "18:00",
        duracionMinutos: 60,
        capacidad: 20,
        horaDesdeReserva: null,
      },
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_ACTUALIZAR_SESION,
    });
  });
});
