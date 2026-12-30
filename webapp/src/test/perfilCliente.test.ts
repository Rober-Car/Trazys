import { describe, expect, it } from "vitest";
import {
  estadoIndicadorHome,
  etiquetaEstadoPerfil,
  formularioDesdePerfil,
  normalizarPerfilClienteDocumento,
  normalizarPerfilPendienteDocumento,
  perfilVacio,
  validarPerfilCliente,
} from "../data/models/perfilCliente";

describe("modelo de perfil de cliente", () => {
  it("normaliza la ficha vinculada sin exponer campos económicos", () => {
    const perfil = normalizarPerfilClienteDocumento(
      "1000000001",
      {
        idCliente: 1000000001,
        negocioId: "uid-admin",
        firebaseUid: "uid-1",
        nombre: "Ana",
        apellidos: "García",
        dni: "ANA123",
        telefono: "612345678",
        email: "ana@example.com",
        foto: "https://example.com/foto.jpg",
        fechaNacimiento: { toMillis: () => 1000 },
        fechaRegistro: { toMillis: () => 2000 },
        fechaAlta: { toMillis: () => 3000 },
        fechaBaja: null,
        estado: "ACTIVO",
        serviciosContratados: [3, 2, 2],
        fechaInicioActual: { toMillis: () => 4000 },
        fechaFinActual: { toMillis: () => 5000 },
        moroso: true,
        deuda: 99,
      },
      "uid-admin",
    );
    expect(perfil).toEqual({
      vinculado: true,
      idCliente: 1000000001,
      negocioId: "uid-admin",
      firebaseUid: "uid-1",
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      telefono: "612345678",
      email: "ana@example.com",
      foto: "https://example.com/foto.jpg",
      fechaNacimiento: 1000,
      fechaRegistro: 2000,
      fechaAlta: 3000,
      fechaBaja: null,
      estado: "ACTIVO",
      serviciosContratados: [2, 3],
      fechaInicioActual: 4000,
      fechaFinActual: 5000,
    });
    expect(perfil).not.toHaveProperty("moroso");
    expect(perfil).not.toHaveProperty("deuda");
    expect(
      normalizarPerfilClienteDocumento(
        "100",
        { negocioId: "otro", idCliente: 100 },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("normaliza el perfil pendiente y un formulario", () => {
    const pendiente = normalizarPerfilPendienteDocumento({
      nombre: "Luis",
      apellidos: "Pérez",
      dni: "LUIS1",
      telefono: "622345678",
      email: "luis@example.com",
      fechaNacimiento: 1000,
      negocioId: "uid-admin",
    });
    expect(pendiente).toMatchObject({
      vinculado: false,
      idCliente: null,
      negocioId: "uid-admin",
      nombre: "Luis",
      estado: null,
    });
    expect(normalizarPerfilPendienteDocumento(undefined)).toEqual(
      perfilVacio(),
    );
    expect(
      formularioDesdePerfil({
        ...perfilVacio(),
        fechaNacimiento: new Date(1990, 4, 10).getTime(),
      }).fechaNacimiento,
    ).toBe("1990-05-10");
  });

  it("calcula el indicador del Home sin usar datos económicos", () => {
    const base = {
      ...perfilVacio(),
      vinculado: true,
      idCliente: 1,
      negocioId: "uid-admin",
      estado: "ACTIVO" as const,
    };
    expect(
      estadoIndicadorHome(
        { ...base, fechaFinActual: 2000 },
        1000,
      ),
    ).toEqual({ estado: "ACTIVO", fechaRelevante: 2000 });
    expect(
      estadoIndicadorHome(
        { ...base, fechaFinActual: 500 },
        1000,
      ),
    ).toEqual({ estado: "PAGO_VENCIDO", fechaRelevante: 500 });
    expect(
      estadoIndicadorHome({ ...base, estado: "BAJA", fechaBaja: 300 }, 1000),
    ).toEqual({ estado: "BAJA", fechaRelevante: 300 });
    expect(estadoIndicadorHome({ ...base, estado: "REGISTRADO" })).toEqual({
      estado: "REGISTRADO",
      fechaRelevante: null,
    });
    expect(estadoIndicadorHome(null)).toBeNull();
    expect(etiquetaEstadoPerfil(base)).toBe("Activo");
    expect(etiquetaEstadoPerfil(perfilVacio())).toBe("Sin vincular");
  });

  it("valida formulario vinculado y no vinculado", () => {
    expect(
      validarPerfilCliente(
        {
          nombre: " ",
          apellidos: "",
          dni: "ANA123",
          telefono: "123",
          email: "mal",
          fechaNacimiento: "2999-01-01",
        },
        true,
      ),
    ).toMatchObject({
      nombre: "El nombre es obligatorio.",
      apellidos: "Los apellidos son obligatorios.",
      telefono: "Introduce un teléfono válido.",
      email: "Introduce un email válido.",
      fechaNacimiento: "La fecha de nacimiento no puede ser futura.",
    });
    expect(
      validarPerfilCliente(
        {
          nombre: "Ana",
          apellidos: "García",
          dni: "ANA123",
          telefono: "612345678",
          email: "",
          fechaNacimiento: "1990-05-10",
        },
        true,
      ),
    ).toEqual({});
  });
});
