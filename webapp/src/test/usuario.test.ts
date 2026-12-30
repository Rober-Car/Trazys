import { describe, expect, it } from "vitest";
import {
  esRolUsuario,
  interpretarPerfilUsuario,
  MENSAJES_PERFIL_INVALIDO,
  rutaInicialParaRol,
} from "../data/models/usuario";

describe("interpretarPerfilUsuario", () => {
  it("rechaza perfiles inexistentes", () => {
    expect(interpretarPerfilUsuario("uid-1", null)).toEqual({
      valido: false,
      motivo: "sin-perfil",
    });
    expect(interpretarPerfilUsuario("uid-1", undefined)).toEqual({
      valido: false,
      motivo: "sin-perfil",
    });
  });

  it("rechaza cuentas no activas", () => {
    expect(
      interpretarPerfilUsuario("uid-1", {
        rol: "ADMIN",
        activo: false,
        clienteId: null,
        negocioId: "negocio-1",
      }),
    ).toEqual({ valido: false, motivo: "inactivo" });

    expect(
      interpretarPerfilUsuario("uid-1", {
        rol: "ADMIN",
        clienteId: null,
        negocioId: "negocio-1",
      }),
    ).toEqual({ valido: false, motivo: "inactivo" });
  });

  it("rechaza roles no permitidos", () => {
    expect(
      interpretarPerfilUsuario("uid-1", {
        rol: "admin",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      }),
    ).toEqual({ valido: false, motivo: "rol-invalido" });
  });

  it("rechaza identificadores con tipos inválidos", () => {
    expect(
      interpretarPerfilUsuario("uid-1", {
        rol: "CLIENTE",
        activo: true,
        clienteId: "7",
        negocioId: "negocio-1",
      }),
    ).toEqual({ valido: false, motivo: "datos-invalidos" });

    expect(
      interpretarPerfilUsuario("uid-1", {
        rol: "CLIENTE",
        activo: true,
        clienteId: 7,
        negocioId: 123,
      }),
    ).toEqual({ valido: false, motivo: "datos-invalidos" });
  });

  it("acepta un administrador activo y normaliza campos opcionales", () => {
    expect(
      interpretarPerfilUsuario("uid-admin", {
        rol: "ADMIN",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      }),
    ).toEqual({
      valido: true,
      usuario: {
        uid: "uid-admin",
        rol: "ADMIN",
        activo: true,
        clienteId: null,
        negocioId: "negocio-1",
      },
    });

    expect(
      interpretarPerfilUsuario("uid-cliente", {
        rol: "CLIENTE",
        activo: true,
        clienteId: 12,
        negocioId: "",
      }),
    ).toEqual({
      valido: true,
      usuario: {
        uid: "uid-cliente",
        rol: "CLIENTE",
        activo: true,
        clienteId: 12,
        negocioId: null,
      },
    });
  });

  it("acepta un cliente activo", () => {
    expect(
      interpretarPerfilUsuario("uid-cliente", {
        rol: "CLIENTE",
        activo: true,
        clienteId: 0,
        negocioId: "negocio-2",
      }),
    ).toEqual({
      valido: true,
      usuario: {
        uid: "uid-cliente",
        rol: "CLIENTE",
        activo: true,
        clienteId: 0,
        negocioId: "negocio-2",
      },
    });
  });
});

describe("utilidades de usuario", () => {
  it("reconoce solo los roles exactos", () => {
    expect(esRolUsuario("ADMIN")).toBe(true);
    expect(esRolUsuario("CLIENTE")).toBe(true);
    expect(esRolUsuario("admin")).toBe(false);
    expect(esRolUsuario(null)).toBe(false);
  });

  it("asigna la ruta inicial según el rol", () => {
    expect(rutaInicialParaRol("ADMIN")).toBe("/admin");
    expect(rutaInicialParaRol("CLIENTE")).toBe("/cliente");
  });

  it("define un mensaje para cada motivo de perfil inválido", () => {
    expect(MENSAJES_PERFIL_INVALIDO["sin-perfil"]).toBe(
      "Tu cuenta no tiene un perfil de Trazys configurado.",
    );
    expect(MENSAJES_PERFIL_INVALIDO.inactivo).toContain("desactivada");
    expect(MENSAJES_PERFIL_INVALIDO["rol-invalido"]).toContain("rol válido");
    expect(MENSAJES_PERFIL_INVALIDO["datos-invalidos"]).toContain("no es válido");
  });
});
