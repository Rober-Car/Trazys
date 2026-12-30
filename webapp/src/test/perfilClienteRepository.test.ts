import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  doc: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  Timestamp: { fromMillis: vi.fn() },
}));

vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  setDoc: mocks.setDoc,
  updateDoc: mocks.updateDoc,
  Timestamp: mocks.Timestamp,
}));

import {
  MENSAJE_CARGA_PERFIL_CLIENTE,
  MENSAJE_PERMISOS_PERFIL_CLIENTE,
  actualizarFotoPerfilCliente,
  guardarPerfilCliente,
  obtenerPerfilCliente,
} from "../data/repositories/perfilClienteRepository";

const db = {} as Firestore;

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

function errorConCodigo(code: string) {
  return Object.assign(new Error(code), { code });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.doc.mockImplementation(
    (_db: unknown, ...segmentos: string[]) =>
      docRef(segmentos.map(String)),
  );
  mocks.setDoc.mockResolvedValue(undefined);
  mocks.updateDoc.mockResolvedValue(undefined);
  mocks.Timestamp.fromMillis.mockImplementation((ms: number) => ({
    __ms: ms,
    toMillis: () => ms,
  }));
});

describe("obtenerPerfilCliente", () => {
  it("lee la ficha vinculada y el perfil pendiente", async () => {
    mocks.getDoc.mockResolvedValueOnce(
      documento(true, {
        negocioId: "uid-admin",
        idCliente: 1,
        nombre: "Ana",
        apellidos: "García",
        dni: "ANA123",
        telefono: "612345678",
        estado: "ACTIVO",
      }),
    );
    const vinculado = await obtenerPerfilCliente(
      db,
      "uid-1",
      1,
      "uid-admin",
    );
    expect(vinculado.perfil).toMatchObject({
      vinculado: true,
      idCliente: 1,
      nombre: "Ana",
    });
    expect(mocks.doc).toHaveBeenCalledWith(db, "clientes", "1");

    mocks.getDoc.mockResolvedValueOnce(
      documento(true, {
        nombre: "Luis",
        apellidos: "Pérez",
        dni: "LUIS1",
        telefono: "622345678",
      }),
    );
    const pendiente = await obtenerPerfilCliente(
      db,
      "uid-2",
      null,
      null,
    );
    expect(pendiente.perfil).toMatchObject({
      vinculado: false,
      nombre: "Luis",
    });
    expect(mocks.doc).toHaveBeenLastCalledWith(
      db,
      "perfiles_pendientes",
      "uid-2",
    );

    mocks.getDoc.mockResolvedValueOnce(documento(false));
    expect(await obtenerPerfilCliente(db, "uid-3", null, null)).toEqual({
      ok: true,
      perfil: null,
    });
  });

  it("traduce errores de permisos y carga", async () => {
    mocks.getDoc.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await obtenerPerfilCliente(db, "uid", null, null)).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_PERFIL_CLIENTE,
    });
    mocks.getDoc.mockRejectedValueOnce(new Error("fallo"));
    expect(await obtenerPerfilCliente(db, "uid", null, null)).toEqual({
      ok: false,
      mensaje: MENSAJE_CARGA_PERFIL_CLIENTE,
    });
  });
});

describe("guardarPerfilCliente y foto", () => {
  it("actualiza solo campos personales en la ficha vinculada", async () => {
    const resultado = await guardarPerfilCliente(
      db,
      "uid-1",
      1,
      true,
      {
        nombre: " Ana ",
        apellidos: " García ",
        dni: "ANA123",
        telefono: "612345678",
        email: "ana@example.com",
        fechaNacimiento: 1000,
      },
      "https://example.com/foto.jpg",
    );
    expect(resultado).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["clientes", "1"]),
      {
        nombre: "Ana",
        apellidos: "García",
        telefono: "612345678",
        email: "ana@example.com",
        foto: "https://example.com/foto.jpg",
        fechaNacimiento: expect.objectContaining({ __ms: 1000 }),
      },
    );
    expect(mocks.updateDoc.mock.calls[0][1]).not.toHaveProperty("dni");
  });

  it("guarda el perfil pendiente con merge y DNI normalizado", async () => {
    const resultado = await guardarPerfilCliente(
      db,
      "uid-2",
      null,
      false,
      {
        nombre: "Luis",
        apellidos: "Pérez",
        dni: " luis1 ",
        telefono: "622345678",
        email: "",
        fechaNacimiento: null,
      },
      "",
    );
    expect(resultado).toEqual({ ok: true });
    expect(mocks.setDoc).toHaveBeenCalledWith(
      docRef(["perfiles_pendientes", "uid-2"]),
      {
        nombre: "Luis",
        apellidos: "Pérez",
        dni: "LUIS1",
        telefono: "622345678",
        email: "",
        foto: "",
        fechaNacimiento: null,
      },
      { merge: true },
    );
  });

  it("actualiza solo la foto y traduce errores", async () => {
    expect(
      await actualizarFotoPerfilCliente(db, 1, "https://example.com/f.jpg"),
    ).toEqual({ ok: true });
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      docRef(["clientes", "1"]),
      { foto: "https://example.com/f.jpg" },
    );
    mocks.updateDoc.mockRejectedValueOnce(
      errorConCodigo("permission-denied"),
    );
    expect(await actualizarFotoPerfilCliente(db, 1, "x")).toEqual({
      ok: false,
      mensaje: MENSAJE_PERMISOS_PERFIL_CLIENTE,
    });
  });
});
