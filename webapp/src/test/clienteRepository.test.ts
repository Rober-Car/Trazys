import type { Firestore } from "firebase/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  txDelete: vi.fn(),
  txGet: vi.fn(),
  txSet: vi.fn(),
  txUpdate: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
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

import type { Cliente, DatosCliente } from "../data/models/cliente";
import {
  MENSAJE_ACTUALIZAR_CLIENTE,
  MENSAJE_BAJA_CLIENTE,
  MENSAJE_CARGA_CLIENTES,
  MENSAJE_CLIENTE_NO_ENCONTRADO,
  MENSAJE_CREAR_CLIENTE,
  MENSAJE_DNI_DUPLICADO,
  MENSAJE_FOTO_CLIENTE,
  MENSAJE_PERMISOS_CLIENTES,
  activarCliente,
  actualizarCliente,
  actualizarFotoCliente,
  archivarCliente,
  crearCliente,
  darDeBajaCliente,
  listarClientes,
  obtenerCliente,
  restaurarCliente,
} from "../data/repositories/clienteRepository";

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

function clienteBase(extras: Partial<Cliente> = {}): Cliente {
  return {
    idCliente: 1_000_000_001,
    negocioId: "uid-admin",
    firebaseUid: null,
    nombre: "Ana",
    apellidos: "García",
    dni: "ANA123",
    telefono: "612345678",
    email: "ana@example.com",
    foto: "",
    fechaNacimiento: null,
    fechaRegistro: 1_700_000_000_000,
    fechaAlta: 1_700_000_000_000,
    fechaBaja: null,
    estado: "ACTIVO",
    serviciosContratados: [],
    moroso: false,
    deuda: 0,
    fechaEntradaMorosidad: null,
    exentoMorosidad: false,
    fechaInicioActual: null,
    fechaFinActual: null,
    observaciones: null,
    ...extras,
  };
}

function datosCliente(extras: Partial<DatosCliente> = {}): DatosCliente {
  return {
    nombre: "Ana",
    apellidos: "García",
    dni: "ana123",
    telefono: "612345678",
    email: "ana@example.com",
    fechaNacimiento: null,
    observaciones: null,
    serviciosContratados: [],
    ...extras,
  };
}

function clienteDoc(id: string, datos: Record<string, unknown>) {
  return { id, data: () => datos };
}

function privadoDoc(id: string, datos: Record<string, unknown>) {
  return { id, data: () => datos };
}

const AHORA_MS = 1_700_000_000_000;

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
    __ms: AHORA_MS,
    toMillis: () => AHORA_MS,
  }));
  mocks.deleteField.mockImplementation(() => ({ __deleteField: true }));
  mocks.getDoc.mockResolvedValue(documento(false));
  mocks.getDocs.mockResolvedValue({ docs: [] });
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.writeBatch.mockImplementation(() => ({
    set: mocks.batchSet,
    commit: mocks.batchCommit,
  }));
  mocks.batchCommit.mockResolvedValue(undefined);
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
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listarClientes", () => {
  it("combina clientes y observaciones privadas normalizando campos", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [
          clienteDoc("1000000001", {
            idCliente: 1000000001,
            negocioId: "uid-admin",
            firebaseUid: "uid-cliente",
            nombre: "Ana",
            apellidos: "García",
            dni: "ANA123",
            telefono: "612345678",
            email: "ana@example.com",
            fechaNacimiento: { toMillis: () => 1000 },
            fechaRegistro: { toMillis: () => 2000 },
            estado: "ACTIVO",
            serviciosContratados: [2, 1, 2],
            moroso: true,
            deuda: 30,
          }),
          clienteDoc("1000000002", {
            idCliente: 1000000002,
            negocioId: "uid-admin",
            nombre: "Luis",
            apellidos: "Pérez",
            dni: "LUIS1",
            telefono: "622345678",
            estado: "ESTADO_DESCONOCIDO",
          }),
        ],
      })
      .mockResolvedValueOnce({
        docs: [
          privadoDoc("1000000001", {
            negocioId: "uid-admin",
            observaciones: "VIP",
          }),
          privadoDoc("1000000002", {
            negocioId: "uid-admin",
            observaciones: null,
          }),
        ],
      });

    const resultado = await listarClientes(db, "uid-admin");

    expect(resultado.ok).toBe(true);
    expect(resultado.clientes).toHaveLength(2);
    expect(resultado.clientes?.[0]).toEqual({
      idCliente: 1000000001,
      negocioId: "uid-admin",
      firebaseUid: "uid-cliente",
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      telefono: "612345678",
      email: "ana@example.com",
      foto: "",
      fechaNacimiento: 1000,
      fechaRegistro: 2000,
      fechaAlta: null,
      fechaBaja: null,
      estado: "ACTIVO",
      serviciosContratados: [1, 2],
      moroso: true,
      deuda: 30,
      fechaEntradaMorosidad: null,
      exentoMorosidad: false,
      fechaInicioActual: null,
      fechaFinActual: null,
      observaciones: "VIP",
    });
    expect(resultado.clientes?.[1]).toMatchObject({
      idCliente: 1000000002,
      estado: "REGISTRADO",
      serviciosContratados: [],
      observaciones: null,
    });
    expect(mocks.where).toHaveBeenCalledWith("negocioId", "==", "uid-admin");
  });

  it("tolera que falle la lectura de clientes_privados", async () => {
    mocks.getDocs
      .mockResolvedValueOnce({
        docs: [
          clienteDoc("1000000001", {
            idCliente: 1000000001,
            negocioId: "uid-admin",
            nombre: "Ana",
            apellidos: "García",
            dni: "ANA123",
            telefono: "612345678",
          }),
        ],
      })
      .mockRejectedValueOnce(errorConCodigo("permission-denied"));

    const resultado = await listarClientes(db, "uid-admin");

    expect(resultado.ok).toBe(true);
    expect(resultado.clientes?.[0].observaciones).toBeNull();
  });

  it("traduce errores de carga y permisos", async () => {
    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await listarClientes(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_CLIENTES,
    });

    mocks.getDocs.mockRejectedValueOnce(
      errorConCodigo("unavailable"),
    );
    expect(await listarClientes(db, "uid-admin")).toEqual({
      ok: false,
      mensaje:
        "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.",
    });

    mocks.getDocs.mockRejectedValueOnce(new Error("fallo"));
    expect(await listarClientes(db, "uid-admin")).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_CLIENTES,
    });
  });
});

describe("obtenerCliente", () => {
  it("devuelve la ficha con sus observaciones privadas", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(
          true,
          {
            idCliente: 1000000001,
            negocioId: "uid-admin",
            nombre: "Ana",
            apellidos: "García",
            dni: "ANA123",
            telefono: "612345678",
            estado: "ACTIVO",
          },
          "1000000001",
        ),
      )
      .mockResolvedValueOnce(
        documento(true, {
          negocioId: "uid-admin",
          observaciones: "Nota",
        }),
      );

    const resultado = await obtenerCliente(db, "uid-admin", 1000000001);

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente).toMatchObject({
      idCliente: 1000000001,
      nombre: "Ana",
      observaciones: "Nota",
      estado: "ACTIVO",
    });
  });

  it("tolera ausencia o error del documento privado", async () => {
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(
          true,
          {
            negocioId: "uid-admin",
            nombre: "Ana",
            apellidos: "García",
            dni: "ANA123",
            telefono: "612345678",
          },
          "1000000001",
        ),
      )
      .mockRejectedValueOnce(errorConCodigo("permission-denied"));

    const resultado = await obtenerCliente(db, "uid-admin", 1000000001);

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente?.observaciones).toBeNull();
  });

  it("informa cuando la ficha no existe", async () => {
    mocks.getDoc.mockResolvedValueOnce(documento(false));
    expect(await obtenerCliente(db, "uid-admin", 99)).toEqual({
      ok: false,
      mensaje: MENSAJE_CLIENTE_NO_ENCONTRADO,
    });
  });
});

describe("crearCliente", () => {
  it("crea ficha, índice y privado en una transacción con id alto", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.spyOn(Date, "now").mockReturnValue(AHORA_MS);
    mocks.txGet.mockResolvedValue(documento(false));

    const resultado = await crearCliente(
      db,
      "uid-admin",
      datosCliente({
        nombre: " Ana ",
        apellidos: " García ",
        dni: " ana123 ",
        observaciones: "  Nota  ",
      }),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente).toMatchObject({
      idCliente: 1_000_000_000,
      negocioId: "uid-admin",
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      estado: "ACTIVO",
      fechaAlta: AHORA_MS,
      serviciosContratados: [],
      observaciones: "Nota",
    });
    expect(mocks.txSet).toHaveBeenCalledTimes(3);
    expect(mocks.txSet).toHaveBeenNthCalledWith(
      1,
      docRef(["clientes", "1000000000"]),
      expect.objectContaining({
        idCliente: 1_000_000_000,
        negocioId: "uid-admin",
        firebaseUid: null,
        nombre: "Ana",
        apellidos: "García",
        dni: "ANA123",
        telefono: "612345678",
        email: "ana@example.com",
        foto: "",
        fechaNacimiento: null,
        fechaRegistro: expect.objectContaining({ __ms: AHORA_MS }),
        fechaAlta: expect.objectContaining({ __ms: AHORA_MS }),
        fechaBaja: null,
        estado: "ACTIVO",
        serviciosContratados: [],
        fechaInicioActual: null,
        fechaFinActual: null,
      }),
    );
    expect(mocks.txSet).toHaveBeenNthCalledWith(
      2,
      docRef(["indices_clientes", "uid-admin_ANA123"]),
      {
        negocioId: "uid-admin",
        dni: "ANA123",
        clienteId: 1_000_000_000,
      },
    );
    expect(mocks.txSet).toHaveBeenNthCalledWith(
      3,
      docRef(["clientes_privados", "1000000000"]),
      { negocioId: "uid-admin", observaciones: "Nota" },
    );
  });

  it("rechaza un DNI duplicado sin escribir", async () => {
    mocks.txGet.mockResolvedValueOnce(
      documento(true, { clienteId: 2 }),
    );

    const resultado = await crearCliente(
      db,
      "uid-admin",
      datosCliente(),
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_DNI_DUPLICADO,
    });
    expect(mocks.txGet).toHaveBeenCalledTimes(1);
    expect(mocks.txSet).not.toHaveBeenCalled();
  });

  it("reintenta con otro id si la transacción falla y luego continúa", async () => {
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.5);
    mocks.runTransaction.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    mocks.txGet.mockResolvedValue(documento(false));

    const resultado = await crearCliente(
      db,
      "uid-admin",
      datosCliente(),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente?.idCliente).toBe(1_500_000_000);
    expect(mocks.runTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.txSet).toHaveBeenCalledTimes(3);
  });

  it("valida los datos antes de abrir la transacción", async () => {
    const resultado = await crearCliente(
      db,
      "uid-admin",
      datosCliente({ nombre: " " }),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: "El nombre es obligatorio.",
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it("reintenta si Firestore deniega la lectura y falla tras agotar intentos", async () => {
    mocks.txGet.mockRejectedValue(
      errorConCodigo("permission-denied"),
    );
    const resultado = await crearCliente(
      db,
      "uid-admin",
      datosCliente(),
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_CREAR_CLIENTE,
    });
    expect(mocks.runTransaction).toHaveBeenCalledTimes(3);
    expect(mocks.txSet).not.toHaveBeenCalled();
  });
});

describe("actualizarCliente", () => {
  const original = clienteBase();

  it("actualiza ficha y privado sin tocar índices si el DNI no cambia", async () => {
    mocks.txGet.mockResolvedValueOnce(
      documento(true, {
        negocioId: "uid-admin",
        dni: "ANA123",
      }),
    );

    const resultado = await actualizarCliente(
      db,
      "uid-admin",
      original,
      datosCliente({
        nombre: "Ana María",
        fechaNacimiento: 123456,
        observaciones: "Nueva nota",
        serviciosContratados: [3, 1, 3],
      }),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente).toMatchObject({
      nombre: "Ana María",
      fechaNacimiento: 123456,
      observaciones: "Nueva nota",
      serviciosContratados: [1, 3],
    });
    expect(mocks.txGet).toHaveBeenCalledTimes(1);
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      docRef(["clientes", "1000000001"]),
      {
        nombre: "Ana María",
        apellidos: "García",
        dni: "ANA123",
        telefono: "612345678",
        email: "ana@example.com",
        fechaNacimiento: expect.objectContaining({ __ms: 123456 }),
        serviciosContratados: [1, 3],
      },
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["clientes_privados", "1000000001"]),
      { negocioId: "uid-admin", observaciones: "Nueva nota" },
    );
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });

  it("cambia el DNI creando el nuevo índice y borrando el anterior", async () => {
    mocks.txGet
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin", dni: "ANA123" }),
      )
      .mockResolvedValueOnce(documento(false))
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin", clienteId: 1000000001 }),
      );

    const resultado = await actualizarCliente(
      db,
      "uid-admin",
      original,
      datosCliente({ dni: "nuevo456" }),
    );

    expect(resultado.ok).toBe(true);
    expect(resultado.cliente?.dni).toBe("NUEVO456");
    expect(mocks.txDelete).toHaveBeenCalledWith(
      docRef(["indices_clientes", "uid-admin_ANA123"]),
    );
    expect(mocks.txSet).toHaveBeenCalledWith(
      docRef(["indices_clientes", "uid-admin_NUEVO456"]),
      {
        negocioId: "uid-admin",
        dni: "NUEVO456",
        clienteId: 1000000001,
      },
    );
  });

  it("rechaza un DNI nuevo ya registrado", async () => {
    mocks.txGet
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin", dni: "ANA123" }),
      )
      .mockResolvedValueOnce(
        documento(true, { negocioId: "uid-admin", clienteId: 99 }),
      );

    const resultado = await actualizarCliente(
      db,
      "uid-admin",
      original,
      datosCliente({ dni: "EXISTE" }),
    );

    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_DNI_DUPLICADO,
    });
    expect(mocks.txUpdate).not.toHaveBeenCalled();
    expect(mocks.txSet).not.toHaveBeenCalled();
    expect(mocks.txDelete).not.toHaveBeenCalled();
  });

  it("informa si el cliente ya no existe o pertenece a otro negocio", async () => {
    mocks.txGet.mockResolvedValueOnce(documento(false));
    expect(
      await actualizarCliente(db, "uid-admin", original, datosCliente()),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_CLIENTE_NO_ENCONTRADO,
    });

    mocks.txGet.mockResolvedValueOnce(
      documento(true, { negocioId: "otro", dni: "ANA123" }),
    );
    expect(
      await actualizarCliente(db, "uid-admin", original, datosCliente()),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_CLIENTES,
    });
  });

  it("valida datos y traduce errores genéricos", async () => {
    expect(
      await actualizarCliente(
        db,
        "uid-admin",
        original,
        datosCliente({ telefono: "123" }),
      ),
    ).toEqual({
      ok: false,
      mensaje: "Introduce un teléfono válido.",
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();

    mocks.runTransaction.mockRejectedValueOnce(new Error("fallo"));
    expect(
      await actualizarCliente(db, "uid-admin", original, datosCliente()),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_ACTUALIZAR_CLIENTE,
    });
  });
});

describe("actualizarFotoCliente", () => {
  it("actualiza solo el campo foto de la ficha", async () => {
    const resultado = await actualizarFotoCliente(
      db,
      1_000_000_001,
      "https://example.com/foto.jpg?rev=1",
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["clientes", "1000000001"]),
      { foto: "https://example.com/foto.jpg?rev=1" },
    );
  });

  it("traduce el error de permisos", async () => {
    mocks.updateDoc.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(
      await actualizarFotoCliente(db, 1_000_000_001, ""),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_CLIENTES,
    });
  });

  it("usa el mensaje de foto para errores genéricos", async () => {
    mocks.updateDoc.mockRejectedValueOnce(new Error("fallo"));
    expect(
      await actualizarFotoCliente(db, 1_000_000_001, ""),
    ).toEqual({
      ok: false,
      mensaje: MENSAJE_FOTO_CLIENTE,
    });
  });
});

describe("cambios de estado", () => {
  const cliente = clienteBase();

  it("activa, archiva y restaura el cliente", async () => {
    expect(await activarCliente(db, cliente)).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenLastCalledWith(
      docRef(["clientes", "1000000001"]),
      {
        estado: "ACTIVO",
        fechaAlta: expect.objectContaining({ __ms: AHORA_MS }),
      },
    );

    expect(await archivarCliente(db, cliente)).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenLastCalledWith(
      docRef(["clientes", "1000000001"]),
      { estado: "ARCHIVADO" },
    );

    expect(await restaurarCliente(db, cliente)).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenLastCalledWith(
      docRef(["clientes", "1000000001"]),
      { estado: "ACTIVO" },
    );
  });

  it("traduce errores de permisos", async () => {
    mocks.updateDoc.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await activarCliente(db, cliente)).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_CLIENTES,
    });
  });
});

describe("darDeBajaCliente", () => {
  it("marca BAJA, cancela reservas futuras y crea la notificación de baja", async () => {
    const cliente = clienteBase({ firebaseUid: "uid-cliente" });
    const fechaBajaMs = new Date(2026, 11, 29).getTime();
    const fechaFutura = Date.now() + 2 * 24 * 60 * 60 * 1000;
    const reservaRef = docRef(["reservas", "1000000001_500"]);
    mocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "1000000001_500",
          ref: reservaRef,
          data: () => ({
            sesionId: 500,
            clienteId: 1000000001,
            negocioId: "uid-admin",
          }),
        },
      ],
    });
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, {
          fecha: fechaFutura,
          hora: "18:00",
          duracionMinutos: 60,
          plazasDisponibles: 9,
          capacidad: 10,
          negocioId: "uid-admin",
        }),
      )
      .mockResolvedValueOnce(documento(false))
      .mockResolvedValueOnce(documento(false));
    mocks.txGet
      .mockResolvedValueOnce(documento(true))
      .mockResolvedValueOnce(
        documento(true, {
          fecha: fechaFutura,
          plazasDisponibles: 9,
          capacidad: 10,
          negocioId: "uid-admin",
        }),
      )
      .mockResolvedValueOnce(documento(false));

    const resultado = await darDeBajaCliente(
      db,
      "uid-admin",
      cliente,
      fechaBajaMs,
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["clientes", "1000000001"]),
      {
        estado: "BAJA",
        fechaBaja: expect.objectContaining({ __ms: fechaBajaMs }),
      },
    );
    expect(mocks.runTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.txDelete).toHaveBeenCalledWith(reservaRef);
    expect(mocks.txUpdate).toHaveBeenCalledWith(
      docRef(["sesiones", "500"]),
      {
        plazasDisponibles: 10,
        "asistentes.1000000001": { __deleteField: true },
      },
    );
    expect(mocks.writeBatch).toHaveBeenCalledTimes(1);
    expect(mocks.batchSet).toHaveBeenCalledTimes(2);
    expect(mocks.batchSet).toHaveBeenCalledWith(
      docRef([
        "notificaciones",
        `baja_confirmada_1000000001_${fechaBajaMs}`,
      ]),
      expect.objectContaining({
        negocioId: "uid-admin",
        titulo: "Baja confirmada",
        tipo: "BAJA_CONFIRMADA",
        origen: "PRECONFIGURADA",
        modoDestino: "INDIVIDUAL",
        idsClientes: [1000000001],
        clienteId: 1000000001,
        programada: false,
        estado: "PENDIENTE",
      }),
    );
    expect(mocks.batchSet).toHaveBeenCalledWith(
      docRef([
        "notificaciones_por_destinatario",
        `1000000001_baja_confirmada_1000000001_${fechaBajaMs}`,
      ]),
      expect.objectContaining({
        negocioId: "uid-admin",
        notificacionId: `baja_confirmada_1000000001_${fechaBajaMs}`,
        clienteId: 1000000001,
        firebaseUid: "uid-cliente",
        tipo: "BAJA_CONFIRMADA",
        leida: false,
      }),
    );
    expect(mocks.batchCommit).toHaveBeenCalled();
  });

  it("no cancela notificación si el cliente no está vinculado", async () => {
    const cliente = clienteBase({ firebaseUid: null });
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });

    const resultado = await darDeBajaCliente(
      db,
      "uid-admin",
      cliente,
      AHORA_MS,
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });

  it("no crea la notificación si está desactivada en la configuración", async () => {
    const cliente = clienteBase({ firebaseUid: "uid-cliente" });
    mocks.getDocs.mockResolvedValueOnce({ docs: [] });
    mocks.getDoc
      .mockResolvedValueOnce(
        documento(true, {
          bajaConfirmada: { activa: false },
        }),
      );

    const resultado = await darDeBajaCliente(
      db,
      "uid-admin",
      cliente,
      AHORA_MS,
    );

    expect(resultado).toEqual({ ok: true });
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });

  it("informa si falla la actualización de la ficha", async () => {
    const cliente = clienteBase();
    mocks.updateDoc.mockRejectedValueOnce(new Error("fallo"));
    const resultado = await darDeBajaCliente(
      db,
      "uid-admin",
      cliente,
      AHORA_MS,
    );
    expect(resultado).toEqual({
      ok: false,
      mensaje: MENSAJE_BAJA_CLIENTE,
    });
  });
});
