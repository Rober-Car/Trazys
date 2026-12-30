import { describe, expect, it } from "vitest";
import {
  clienteVinculado,
  coincideBusquedaCliente,
  compararClientes,
  cumpleFiltroCliente,
  esDniValido,
  esEmailValido,
  esImpagoPorFecha,
  esMorosoActual,
  esTelefonoValido,
  etiquetaEstadoCliente,
  formularioDesdeCliente,
  formularioVacioCliente,
  nombreCompletoCliente,
  normalizarDatosCliente,
  normalizarDni,
  normalizarFormularioCliente,
  validarDatosCliente,
  validarFormularioCliente,
  type Cliente,
  type FormularioCliente,
} from "../data/models/cliente";
import { inicioDeHoy } from "../data/models/fecha";

const AHORA = new Date(2026, 11, 29, 12, 0, 0);

function cliente(extras: Partial<Cliente> = {}): Cliente {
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
    fechaRegistro: 1,
    fechaAlta: 1,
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

function formulario(
  extras: Partial<FormularioCliente> = {},
): FormularioCliente {
  return {
    nombre: "Ana",
    apellidos: "García",
    dni: "ana123",
    telefono: "612345678",
    email: "ana@example.com",
    fechaNacimiento: "",
    observaciones: "",
    serviciosContratados: [],
    ...extras,
  };
}

describe("validaciones de cliente", () => {
  it("normaliza y valida DNI libre sin barra", () => {
    expect(normalizarDni("  ana123 ")).toBe("ANA123");
    expect(esDniValido("SIN DNI")).toBe(true);
    expect(esDniValido("PASAPORTE-1")).toBe(true);
    expect(esDniValido("")).toBe(false);
    expect(esDniValido("a/b")).toBe(false);
  });

  it("valida teléfono y email", () => {
    expect(esTelefonoValido(" 612345678 ")).toBe(true);
    expect(esTelefonoValido("912345678")).toBe(true);
    expect(esTelefonoValido("512345678")).toBe(false);
    expect(esTelefonoValido("61234567")).toBe(false);
    expect(esEmailValido("ana@example.com")).toBe(true);
    expect(esEmailValido("ana@")).toBe(false);
  });

  it("valida los datos tipados", () => {
    expect(
      validarDatosCliente(
        {
          nombre: "Ana",
          apellidos: "García",
          dni: "ana123",
          telefono: "612345678",
          email: "",
          fechaNacimiento: new Date(1990, 0, 1).getTime(),
          observaciones: null,
          serviciosContratados: [],
        },
        AHORA,
      ),
    ).toEqual({});
    expect(
      validarDatosCliente(
        {
          nombre: " ",
          apellidos: "",
          dni: "a/b",
          telefono: "123",
          email: "mal",
          fechaNacimiento: new Date(2027, 0, 1).getTime(),
          observaciones: null,
          serviciosContratados: [],
        },
        AHORA,
      ),
    ).toEqual({
      nombre: "El nombre es obligatorio.",
      apellidos: "Los apellidos son obligatorios.",
      dni: "Introduce un DNI válido.",
      telefono: "Introduce un teléfono válido.",
      email: "Introduce un email válido.",
      fechaNacimiento: "La fecha de nacimiento no puede ser futura.",
    });
  });

  it("valida la fecha opcional del formulario", () => {
    expect(validarFormularioCliente(formulario(), AHORA)).toEqual({});
    expect(
      validarFormularioCliente(
        formulario({ fechaNacimiento: "2026-02-30" }),
        AHORA,
      ).fechaNacimiento,
    ).toBe("Introduce una fecha de nacimiento válida.");
    expect(
      validarFormularioCliente(
        formulario({ fechaNacimiento: "2027-01-01" }),
        AHORA,
      ).fechaNacimiento,
    ).toBe("La fecha de nacimiento no puede ser futura.");
    expect(
      validarFormularioCliente(
        formulario({ fechaNacimiento: "1900-01-01" }),
        AHORA,
      ).fechaNacimiento,
    ).toBe("La fecha de nacimiento no es válida.");
  });

  it("normaliza datos y formulario", () => {
    expect(
      normalizarDatosCliente({
        nombre: " Ana ",
        apellidos: " García ",
        dni: " ana123 ",
        telefono: " 612345678 ",
        email: " ana@example.com ",
        fechaNacimiento: null,
        observaciones: "  Nota interna  ",
        serviciosContratados: [3, 1, 3, 0],
      }),
    ).toEqual({
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      telefono: "612345678",
      email: "ana@example.com",
      fechaNacimiento: null,
      observaciones: "Nota interna",
      serviciosContratados: [1, 3],
    });

    expect(
      normalizarFormularioCliente(
        formulario({
          fechaNacimiento: "1990-05-10",
          observaciones: "   ",
          serviciosContratados: [2, 2, 1],
        }),
        AHORA,
      ),
    ).toEqual({
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      telefono: "612345678",
      email: "ana@example.com",
      fechaNacimiento: new Date(1990, 4, 10).getTime(),
      observaciones: null,
      serviciosContratados: [1, 2],
    });
    expect(
      normalizarFormularioCliente(formulario({ nombre: " " }), AHORA),
    ).toBeNull();
  });

  it("convierte cliente a formulario y crea formulario vacío", () => {
    const original = cliente({
      fechaNacimiento: new Date(1990, 4, 10).getTime(),
      observaciones: "Nota",
      serviciosContratados: [2],
    });
    expect(formularioDesdeCliente(original)).toEqual({
      nombre: "Ana",
      apellidos: "García",
      dni: "ANA123",
      telefono: "612345678",
      email: "ana@example.com",
      fechaNacimiento: "1990-05-10",
      observaciones: "Nota",
      serviciosContratados: [2],
    });
    expect(formularioVacioCliente()).toEqual({
      nombre: "",
      apellidos: "",
      dni: "",
      telefono: "",
      email: "",
      fechaNacimiento: "",
      observaciones: "",
      serviciosContratados: [],
    });
  });
});

describe("listado y filtros de clientes", () => {
  it("busca por nombre, apellidos, DNI, teléfono y email", () => {
    const original = cliente({ firebaseUid: "uid-cliente" });
    expect(coincideBusquedaCliente(original, "")).toBe(true);
    expect(coincideBusquedaCliente(original, "garcía")).toBe(true);
    expect(coincideBusquedaCliente(original, "ANA GARCIA")).toBe(false);
    expect(coincideBusquedaCliente(original, "ana garcía")).toBe(true);
    expect(coincideBusquedaCliente(original, "ana123")).toBe(true);
    expect(coincideBusquedaCliente(original, "612345")).toBe(true);
    expect(coincideBusquedaCliente(original, "example.com")).toBe(true);
    expect(coincideBusquedaCliente(original, "zzz")).toBe(false);
  });

  it("aplica filtros de estado y vinculación", () => {
    const activo = cliente({ firebaseUid: "uid-cliente" });
    const baja = cliente({ estado: "BAJA", firebaseUid: null });
    const archivado = cliente({ estado: "ARCHIVADO" });
    const moroso = cliente({ estado: "BAJA", moroso: true });

    expect(cumpleFiltroCliente(activo, "TODOS", "TODOS")).toBe(true);
    expect(cumpleFiltroCliente(archivado, "TODOS", "TODOS")).toBe(false);
    expect(cumpleFiltroCliente(baja, "BAJA", "TODOS")).toBe(true);
    expect(cumpleFiltroCliente(activo, "ACTIVO", "VINCULADOS")).toBe(true);
    expect(cumpleFiltroCliente(baja, "ACTIVO", "TODOS")).toBe(false);
    expect(cumpleFiltroCliente(moroso, "MOROSO", "TODOS")).toBe(true);
    expect(cumpleFiltroCliente(activo, "MOROSO", "TODOS")).toBe(false);
    expect(cumpleFiltroCliente(archivado, "ARCHIVADO", "TODOS")).toBe(true);
    expect(cumpleFiltroCliente(baja, "TODOS", "NO_VINCULADOS")).toBe(true);
    expect(cumpleFiltroCliente(activo, "TODOS", "NO_VINCULADOS")).toBe(
      false,
    );
  });

  it("distingue Por impago de otras causas de morosidad", () => {
    const ahora = AHORA.getTime();
    const ayer = inicioDeHoy(AHORA) - 24 * 60 * 60 * 1000;
    const hoy = inicioDeHoy(AHORA);
    const manana = inicioDeHoy(AHORA) + 24 * 60 * 60 * 1000;
    const vencido = cliente({
      estado: "ACTIVO",
      fechaFinActual: ayer,
      moroso: false,
    });
    const venceHoy = cliente({
      estado: "ACTIVO",
      fechaFinActual: hoy,
      moroso: false,
    });
    const vigente = cliente({
      estado: "ACTIVO",
      fechaFinActual: manana,
      moroso: false,
    });
    const deudaVigente = cliente({
      estado: "ACTIVO",
      fechaFinActual: manana,
      moroso: true,
    });
    const bajaMoroso = cliente({
      estado: "BAJA",
      fechaFinActual: ayer,
      moroso: true,
    });
    const exento = cliente({
      estado: "ACTIVO",
      fechaFinActual: ayer,
      exentoMorosidad: true,
      moroso: false,
    });

    expect(esImpagoPorFecha(vencido, ahora)).toBe(true);
    expect(esMorosoActual(vencido, ahora)).toBe(true);
    expect(cumpleFiltroCliente(vencido, "MOROSO", "TODOS", ahora)).toBe(
      true,
    );
    expect(
      cumpleFiltroCliente(vencido, "POR_IMPAGO", "TODOS", ahora),
    ).toBe(true);

    expect(cumpleFiltroCliente(venceHoy, "POR_IMPAGO", "TODOS", ahora)).toBe(
      false,
    );
    expect(cumpleFiltroCliente(vigente, "MOROSO", "TODOS", ahora)).toBe(
      false,
    );
    expect(
      cumpleFiltroCliente(vigente, "POR_IMPAGO", "TODOS", ahora),
    ).toBe(false);

    expect(cumpleFiltroCliente(deudaVigente, "MOROSO", "TODOS", ahora)).toBe(
      true,
    );
    expect(
      cumpleFiltroCliente(deudaVigente, "POR_IMPAGO", "TODOS", ahora),
    ).toBe(false);

    expect(cumpleFiltroCliente(bajaMoroso, "MOROSO", "TODOS", ahora)).toBe(
      true,
    );
    expect(
      cumpleFiltroCliente(bajaMoroso, "POR_IMPAGO", "TODOS", ahora),
    ).toBe(false);

    expect(cumpleFiltroCliente(exento, "MOROSO", "TODOS", ahora)).toBe(false);
    expect(
      cumpleFiltroCliente(exento, "POR_IMPAGO", "TODOS", ahora),
    ).toBe(false);
  });

  it("ordena por apellidos y nombre en ambos sentidos", () => {
    const lista = [
      cliente({ idCliente: 1, nombre: "Ana", apellidos: "García" }),
      cliente({ idCliente: 2, nombre: "Luis", apellidos: "Álvarez" }),
      cliente({ idCliente: 3, nombre: "Pablo", apellidos: "García" }),
    ];
    expect(
      [...lista]
        .sort((a, b) => compararClientes(a, b, false))
        .map((c) => c.idCliente),
    ).toEqual([2, 1, 3]);
    expect(
      [...lista]
        .sort((a, b) => compararClientes(a, b, true))
        .map((c) => c.idCliente),
    ).toEqual([3, 1, 2]);
  });

  it("expone etiquetas, vinculación y nombre completo", () => {
    expect(etiquetaEstadoCliente("ACTIVO")).toBe("Activo");
    expect(etiquetaEstadoCliente("BAJA")).toBe("Baja");
    expect(etiquetaEstadoCliente("ARCHIVADO")).toBe("Archivado");
    expect(etiquetaEstadoCliente("REGISTRADO")).toBe("Registrado");
    expect(clienteVinculado(cliente({ firebaseUid: "uid" }))).toBe(true);
    expect(clienteVinculado(cliente({ firebaseUid: "  " }))).toBe(false);
    expect(nombreCompletoCliente(cliente())).toBe("García, Ana");
  });

  it("el inicio de hoy permite validar fechas futuras", () => {
    expect(inicioDeHoy(AHORA)).toBe(new Date(2026, 11, 29).getTime());
  });
});
