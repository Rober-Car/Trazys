import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  runTransaction: vi.fn(),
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
  aplicarConsecuenciasBajaCliente: vi.fn(),
  obtenerConfiguracion: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.collection,
  deleteDoc: mocks.deleteDoc,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  getDocs: mocks.getDocs,
  query: mocks.query,
  runTransaction: mocks.runTransaction,
  setDoc: mocks.setDoc,
  Timestamp: mocks.Timestamp,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
  writeBatch: mocks.writeBatch,
}));

vi.mock("../data/repositories/clienteRepository", () => ({
  aplicarConsecuenciasBajaCliente: mocks.aplicarConsecuenciasBajaCliente,
}));

vi.mock("../data/repositories/notificacionRepository", () => ({
  obtenerConfiguracion: mocks.obtenerConfiguracion,
}));

import {
  MENSAJE_CARGA_SOLICITUDES,
  MENSAJE_PERMISOS_SOLICITUDES,
  MENSAJE_SOLICITUD_GESTIONADA,
  MENSAJE_SOLICITUD_NO_ENCONTRADA,
  aceptarSolicitud,
  eliminarSolicitud,
  generarAvisosSolicitudesPendientes,
  listarSolicitudes,
  rechazarSolicitud,
} from "../data/repositories/solicitudRepository";
import type { SolicitudBaja } from "../data/models/solicitud";

const db = {} as Firestore;

function documento(
  existe: boolean,
  datos: Record<string, unknown> = {},
  id?: string,
) {
  return { id, exists: () => existe, data: () => datos };
}

function docRef(segmentos: string[]) {
  return { tipo: "doc", segmentos, coleccion: segmentos[0], id: segmentos[1] };
}

function errorConCodigo(code: string) {
  return Object.assign(new Error(code), { code });
}

const SOLICITUD: SolicitudBaja = {
  idSolicitud: "baja_1_100",
  negocioId: "uid-admin",
  idCliente: 1,
  firebaseUid: "uid-1",
  fechaSolicitud: 1000,
  estado: "PENDIENTE",
  fechaResolucion: null,
  resueltaPor: null,
  motivo: null,
};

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
    __ms: 5000,
    toMillis: () => 5000,
  }));
  mocks.writeBatch.mockImplementation(() => ({
    set: mocks.batchSet,
    commit: mocks.batchCommit,
  }));
  mocks.batchCommit.mockResolvedValue(undefined);
  mocks.deleteDoc.mockResolvedValue(undefined);
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.setDoc.mockResolvedValue(undefined);
  mocks.aplicarConsecuenciasBajaCliente.mockResolvedValue(undefined);
  mocks.obtenerConfiguracion.mockResolvedValue({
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

describe("listarSolicitudes", () => {
  it("normaliza, descarta inválidas y ordena por fecha descendente", async () => {
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "baja_1_100",
          data: () => ({
            idSolicitud: "baja_1_100",
            negocioId: "uid-admin",
            idCliente: 1,
            fechaSolicitud: 1000,
            estado: "PENDIENTE",
          }),
        },
        {
          id: "baja_2_200",
          data: () => ({
            idSolicitud: "baja_2_200",
            negocioId: "uid-admin",
            idCliente: 2,
            fechaSolicitud: 3000,
            estado: "ACEPTADA",
          }),
        },
        { id: "mala", data: () => ({ negocioId: "uid-admin" }) },
      ],
    });
    const resultado = await listarSolicitudes(db, "uid-admin");
    expect(resultado.ok).toBe(true);
    expect(resultado.solicitudes?.map((s) => s.idSolicitud)).toEqual([
      "baja_2_200",
      "baja_1_100",
    ]);
  });

  it("traduce errores de carga y permisos", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await listarSolicitudes(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SOLICITUDES,
    });
    mocks.getDocs.mockRejectedValueOnce(new Error("fallo"));
    expect(await listarSolicitudes(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_SOLICITUDES,
    });
  });
});

describe("aceptarSolicitud", () => {
  it("actualiza solicitud y cliente en transacción y aplica la baja efectiva", async () => {
    mocks.runTransaction.mockImplementation(
      async (_db: unknown, callback: (tx: unknown) => unknown) =>
        callback({
          get: vi.fn().mockResolvedValue(
            documento(true, {
              negocioId: "uid-admin",
              estado: "PENDIENTE",
            }),
          ),
          update: vi.fn(),
        }),
    );
    const resultado = await aceptarSolicitud(
      db,
      "uid-admin",
      SOLICITUD,
      "uid-admin",
      9000,
    );
    expect(resultado).toEqual({ ok: true, mensaje: "Baja aceptada" });
    expect(mocks.aplicarConsecuenciasBajaCliente).toHaveBeenCalledWith(
      db,
      "uid-admin",
      { idCliente: 1, firebaseUid: "uid-1" },
      9000,
    );
  });

  it("rechaza solicitudes inexistentes, ajenas o ya gestionadas", async () => {
    mocks.runTransaction.mockImplementationOnce(async () => "no-existe");
    expect(
      await aceptarSolicitud(db, "uid-admin", SOLICITUD, "uid", 1),
    ).toEqual({ ok: false, mensaje: MENSAJE_SOLICITUD_NO_ENCONTRADA });
    mocks.runTransaction.mockImplementationOnce(async () => "gestionada");
    expect(
      await aceptarSolicitud(db, "uid-admin", SOLICITUD, "uid", 1),
    ).toEqual({ ok: false, mensaje: MENSAJE_SOLICITUD_GESTIONADA });
    mocks.runTransaction.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(
      await aceptarSolicitud(db, "uid-admin", SOLICITUD, "uid", 1),
    ).toEqual({ ok: false, mensaje: MENSAJE_PERMISOS_SOLICITUDES });
    expect(mocks.aplicarConsecuenciasBajaCliente).not.toHaveBeenCalled();
  });
});

describe("rechazarSolicitud", () => {
  it("marca RECHAZADA y crea la notificación de baja rechazada con buzón", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, { firebaseUid: "uid-1" }, "1"),
      )
      .mockResolvedValueOnce(documento(false));
    const resultado = await rechazarSolicitud(
      db,
      "uid-admin",
      SOLICITUD,
      "uid-admin",
    );
    expect(resultado).toEqual({
      ok: true,
      mensaje: "Solicitud rechazada",
    });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["solicitudes", "baja_1_100"]),
      {
        estado: "RECHAZADA",
        fechaResolucion: expect.objectContaining({ __ms: expect.any(Number) }),
        resueltaPor: "uid-admin",
      },
    );
    expect(mocks.batchSet).toHaveBeenCalledWith(
      docRef(["notificaciones", "solicitud_rechazada_baja_1_100"]),
      expect.objectContaining({
        tipo: "SOLICITUD_RECHAZADA",
        origen: "PRECONFIGURADA",
        modoDestino: "INDIVIDUAL",
        subtipo: "RECHAZADA",
        tituloEn: "Cancellation request rejected",
        estado: "PENDIENTE",
      }),
    );
    expect(mocks.batchSet).toHaveBeenCalledWith(
      docRef([
        "notificaciones_por_destinatario",
        "1_solicitud_rechazada_baja_1_100",
      ]),
      expect.objectContaining({
        clienteId: 1,
        firebaseUid: "uid-1",
        tipo: "SOLICITUD_RECHAZADA",
        leida: false,
      }),
    );
    expect(mocks.batchCommit).toHaveBeenCalled();
  });

  it("respeta la configuración desactivada y omite no vinculados", async () => {
    mocks.obtenerConfiguracion.mockResolvedValueOnce({
      ok: true,
      configuracion: {
        morosidadActiva: false,
        recordatorioHoras: 0,
        bajaConfirmadaActiva: true,
        bajaRechazadaActiva: false,
        cambioHorarioActiva: false,
      },
    });
    await rechazarSolicitud(db, "uid-admin", SOLICITUD, "uid-admin");
    expect(mocks.getDoc).not.toHaveBeenCalled();
    expect(mocks.writeBatch).not.toHaveBeenCalled();

    mocks.getDoc.mockResolvedValueOnce(
      documento(true, { firebaseUid: null }, "1"),
    );
    await rechazarSolicitud(db, "uid-admin", SOLICITUD, "uid-admin");
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });
});

describe("generarAvisosSolicitudesPendientes", () => {
  it("crea un aviso idempotente por solicitud pendiente", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(documento(false))
      .mockResolvedValueOnce(
        documento(true, { estado: "PENDIENTE" }),
      );
    await generarAvisosSolicitudesPendientes(
      db,
      "uid-admin",
      [
        SOLICITUD,
        { ...SOLICITUD, idSolicitud: "baja_2_200", idCliente: 2 },
        { ...SOLICITUD, estado: "ACEPTADA" },
      ],
      new Map([[1, "García, Ana"]]),
    );
    expect(mocks.setDoc).toHaveBeenCalledTimes(1);
    expect(mocks.setDoc).toHaveBeenCalledWith(
      docRef(["notificaciones", "solicitud_baja_1_1000"]),
      expect.objectContaining({
        negocioId: "uid-admin",
        titulo: "Solicitud de baja",
        mensaje: "García, Ana ha solicitado la baja.",
        tipo: "SOLICITUD_BAJA",
        origen: "AUTOMATICA",
        clienteId: 1,
        estado: "PENDIENTE",
      }),
    );
  });
});

describe("eliminarSolicitud", () => {
  it("elimina del historial y traduce errores", async () => {
    expect(await eliminarSolicitud(db, "baja_1_100")).toEqual({
      ok: true,
      mensaje: "Solicitud eliminada del historial",
    });
    expect(mocks.deleteDoc).toHaveBeenCalledWith(
      docRef(["solicitudes", "baja_1_100"]),
    );
    mocks.deleteDoc.mockRejectedValueOnce(errorConCodigo("permission-denied"));
    expect(await eliminarSolicitud(db, "baja_1_100")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_SOLICITUDES,
    });
  });
});
