import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  setDoc: vi.fn(),
  Timestamp: {
    fromMillis: vi.fn(),
    now: vi.fn(),
  },
  updateDoc: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  deleteDoc: mocks.deleteDoc,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  setDoc: mocks.setDoc,
  Timestamp: mocks.Timestamp,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
  writeBatch: mocks.writeBatch,
}));

import {
  MENSAJE_CARGA_NOTIFICACIONES,
  MENSAJE_PERMISOS_NOTIFICACIONES,
  MENSAJE_SIN_DESTINATARIOS,
  cancelarNotificacion,
  crearNotificacion,
  guardarConfiguracion,
  listarLecturasNotificaciones,
  listarNotificaciones,
  obtenerConfiguracion,
  resolverDestinatarios,
  retirarNotificacion,
} from "../data/repositories/notificacionRepository";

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

function docRef(segmentos: string[]) {
  return {
    tipo: "doc",
    segmentos,
    coleccion: segmentos[0],
    id: segmentos[1],
  };
}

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
  mocks.doc.mockImplementation(
    (_db: unknown, ...segmentos: string[]) =>
      docRef(segmentos.map(String)),
  );
  mocks.Timestamp.fromMillis.mockImplementation((ms: number) => ({
    __ms: ms,
    toMillis: () => ms,
  }));
  mocks.Timestamp.now.mockImplementation(() => ({
    __ms: 5_000,
    toMillis: () => 5_000,
  }));
  mocks.setDoc.mockResolvedValue(undefined);
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.deleteDoc.mockResolvedValue(undefined);
  mocks.getDoc.mockResolvedValue(documento(false));
  mocks.writeBatch.mockImplementation(() => ({
    set: mocks.batchSet,
    commit: mocks.batchCommit,
  }));
  mocks.batchCommit.mockResolvedValue(undefined);
  vi.spyOn(Date, "now").mockReturnValue(10_000);
  vi.spyOn(Math, "random").mockReturnValue(0);
});

describe("listarNotificaciones", () => {
  it("normaliza, descarta inválidas y ordena por fecha relevante descendente", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "n1",
          data: () => ({
            titulo: "Antigua",
            mensaje: "A",
            fechaCreacion: 1000,
            estado: "ENVIADA",
          }),
        },
        {
          id: "n2",
          data: () => ({
            titulo: "Programada",
            mensaje: "B",
            fechaCreacion: 2000,
            fechaProgramada: 9000,
            programada: true,
            estado: "PROGRAMADA",
          }),
        },
        { id: "n3", data: () => ({ titulo: "Invalida" }) },
        {
          id: "n4",
          data: () => ({
            titulo: "Enviada",
            mensaje: "C",
            fechaCreacion: 3000,
            fechaEnvio: 5000,
            estado: "ENVIADA",
          }),
        },
      ],
    });

    const resultado = await listarNotificaciones(db, "uid-admin");

    expect(resultado.ok).toBe(true);
    expect(resultado.notificaciones?.map((n) => n.id)).toEqual([
      "n2",
      "n4",
      "n1",
    ]);
    expect(mocks.where).toHaveBeenCalledWith(
      "negocioId",
      "==",
      "uid-admin",
    );
  });

  it("traduce errores de carga y permisos", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await listarNotificaciones(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_NOTIFICACIONES,
    });

    mocks.getDocs.mockRejectedValueOnce(new Error("fallo"));
    expect(await listarNotificaciones(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_NOTIFICACIONES,
    });
  });
});

describe("listarLecturasNotificaciones", () => {
  it("agrupa los buzones por notificación", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          data: () => ({ notificacionId: "n1", leida: true }),
        },
        {
          data: () => ({ notificacionId: "n1", leida: false }),
        },
        {
          data: () => ({ notificacionId: "n2", leida: false }),
        },
        { data: () => ({ sinId: true }) },
      ],
    });
    expect(
      await listarLecturasNotificaciones(db, "uid-admin"),
    ).toEqual({
      n1: { leidas: 1, total: 2 },
      n2: { leidas: 0, total: 1 },
    });
  });

  it("devuelve vacío si falla la lectura", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(
      await listarLecturasNotificaciones(db, "uid-admin"),
    ).toEqual({});
  });
});

describe("resolverDestinatarios", () => {
  it("resuelve vinculados y cuenta omitidos por modo de destino", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "1",
          data: () => ({
            idCliente: 1,
            firebaseUid: "uid-1",
          }),
        },
        {
          id: "2",
          data: () => ({
            idCliente: 2,
            firebaseUid: null,
          }),
        },
        {
          id: "3",
          data: () => ({
            idCliente: 3,
            firebaseUid: "uid-3",
          }),
        },
      ],
    });

    expect(
      await resolverDestinatarios(db, "uid-admin", "TODOS", []),
    ).toEqual({
      ok: true,
      resolucion: {
        destinatarios: [
          { idCliente: 1, firebaseUid: "uid-1" },
          { idCliente: 3, firebaseUid: "uid-3" },
        ],
        omitidos: 1,
        totalObjetivo: 3,
      },
    });

    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        { id: "2", data: () => ({ idCliente: 2, firebaseUid: null }) },
      ],
    });
    expect(
      await resolverDestinatarios(db, "uid-admin", "GRUPO", [2]),
    ).toEqual({
      ok: true,
      resolucion: {
        destinatarios: [],
        omitidos: 1,
        totalObjetivo: 1,
      },
    });
  });
});

describe("crearNotificacion", () => {
  const entrada = {
    titulo: " Aviso ",
    mensaje: " Mensaje ",
    modoDestino: "INDIVIDUAL" as const,
    clienteId: 1,
    idsObjetivo: [1],
    programada: false,
    fechaProgramada: null,
  };

  it("crea la notificación inmediata y los buzones de destinatarios", async () => {
    const resultado = await crearNotificacion(
      db,
      "uid-admin",
      entrada,
      [
        { idCliente: 1, firebaseUid: "uid-1" },
        { idCliente: 2, firebaseUid: "uid-2" },
      ],
    );

    expect(resultado).toEqual({
      ok: true,
      notificacionId: "n_10000_1000",
      mensaje: "Notificación creada",
    });
    expect(mocks.setDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "n_10000_1000"]),
      {
        negocioId: "uid-admin",
        titulo: "Aviso",
        mensaje: "Mensaje",
        tipo: "MANUAL",
        origen: "MANUAL",
        modoDestino: "INDIVIDUAL",
        idsClientes: [1, 2],
        fechaCreacion: expect.objectContaining({ __ms: 5_000 }),
        programada: false,
        estado: "PENDIENTE",
        clienteId: 1,
      },
    );
    expect(mocks.batchSet).toHaveBeenCalledTimes(2);
    expect(mocks.batchSet).toHaveBeenCalledWith(
      docRef(["notificaciones_por_destinatario", "1_n_10000_1000"]),
      expect.objectContaining({
        negocioId: "uid-admin",
        notificacionId: "n_10000_1000",
        clienteId: 1,
        firebaseUid: "uid-1",
        titulo: "Aviso",
        mensaje: "Mensaje",
        tipo: "MANUAL",
        origen: "MANUAL",
        leida: false,
      }),
    );
    expect(mocks.batchCommit).toHaveBeenCalledTimes(1);
  });

  it("marca ERROR y falla si no hay destinatarios vinculados", async () => {
    const resultado = await crearNotificacion(
      db,
      "uid-admin",
      entrada,
      [],
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_SIN_DESTINATARIOS,
    });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "n_10000_1000"]),
      { estado: "ERROR" },
    );
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });

  it("crea una programada sin buzones con tipo y estado PROGRAMADA", async () => {
    const resultado = await crearNotificacion(
      db,
      "uid-admin",
      {
        ...entrada,
        modoDestino: "GRUPO",
        clienteId: null,
        idsObjetivo: [1, 2, 2],
        programada: true,
        fechaProgramada: 9_000,
      },
      [],
    );
    expect(resultado).toEqual({
      ok: true,
      notificacionId: "n_10000_1000",
      mensaje: "Notificación programada",
    });
    expect(mocks.setDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "n_10000_1000"]),
      expect.objectContaining({
        tipo: "PROGRAMADA",
        estado: "PROGRAMADA",
        idsClientes: [1, 2],
        programada: true,
        fechaProgramada: expect.objectContaining({ __ms: 9_000 }),
      }),
    );
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });
});

describe("cancelar y retirar notificaciones", () => {
  it("cancela actualizando el estado", async () => {
    expect(await cancelarNotificacion(db, "n1")).toEqual({
      ok: true,
      mensaje: "Notificación cancelada",
    });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "n1"]),
      { estado: "CANCELADA" },
    );
  });

  it("retira una notificación publicada y valida estados", async () => {
    mocks.getDoc.mockResolvedValueOnce(
      documento(true, { estado: "ENVIADA" }),
    );
    expect(await retirarNotificacion(db, "n1")).toEqual({
      ok: true,
      mensaje: "Notificación eliminada",
    });
    expect(mocks.deleteDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "n1"]),
    );

    mocks.getDoc.mockResolvedValueOnce(
      documento(true, { estado: "PROGRAMADA" }),
    );
    expect(await retirarNotificacion(db, "n2")).toEqual({
      ok: false,
      mensaje:
        "Solo se pueden eliminar notificaciones enviadas o pendientes",
    });
    expect(mocks.deleteDoc).toHaveBeenCalledTimes(1);

    mocks.getDoc.mockResolvedValueOnce(documento(false));
    expect(await retirarNotificacion(db, "n3")).toEqual({
      ok: true,
      mensaje: "La notificación ya no existe",
    });
  });
});

describe("configuración de notificaciones", () => {
  it("devuelve la configuración por defecto si no existe", async () => {
    mocks.getDoc.mockResolvedValueOnce(documento(false));
    expect(await obtenerConfiguracion(db, "uid-admin")).toEqual({
      ok: true,
      configuracion: {
        morosidadActiva: false,
        recordatorioHoras: 0,
        bajaConfirmadaActiva: true,
        bajaRechazadaActiva: true,
        cambioHorarioActiva: false,
      },
    });
  });

  it("crea o actualiza la configuración", async () => {
    const config = {
      morosidadActiva: true,
      recordatorioHoras: 24,
      bajaConfirmadaActiva: false,
      bajaRechazadaActiva: true,
      cambioHorarioActiva: true,
    };
    mocks.getDoc.mockResolvedValueOnce(documento(false));
    expect(await guardarConfiguracion(db, "uid-admin", config)).toEqual({
      ok: true,
      mensaje: "Configuración guardada",
    });
    expect(mocks.setDoc).toHaveBeenCalledWith(
      docRef(["configuracion_notificaciones", "uid-admin"]),
      {
        negocioId: "uid-admin",
        morosidad: { activa: true, recordatorioHoras: 24 },
        bajaConfirmada: { activa: false },
        bajaRechazada: { activa: true },
        cambioHorario: { activa: true },
      },
    );

    mocks.getDoc.mockResolvedValueOnce(
      documento(true, { negocioId: "uid-admin" }),
    );
    await guardarConfiguracion(db, "uid-admin", config);
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["configuracion_notificaciones", "uid-admin"]),
      {
        morosidad: { activa: true, recordatorioHoras: 24 },
        bajaConfirmada: { activa: false },
        bajaRechazada: { activa: true },
        cambioHorario: { activa: true },
      },
    );
  });
});
