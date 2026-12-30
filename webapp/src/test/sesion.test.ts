import { describe, expect, it } from "vitest";
import {
  formatearFechaInput,
  formatearFechaLocal,
  inicioDeHoy,
  parsearFechaLocalInput,
} from "../data/models/fecha";
import {
  DIAS_SEMANA,
  compararSesiones,
  construirSesionesProgramadas,
  esHoraValida,
  formularioDesdeSesion,
  normalizarFormularioEdicionSesion,
  normalizarProgramacion,
  parsearEnteroPositivo,
  validarDatosEdicionSesion,
  validarFormularioEdicionSesion,
  validarProgramacion,
  type DatosEdicionSesion,
  type DatosProgramacion,
  type DiaSemana,
  type Sesion,
} from "../data/models/sesion";

const AHORA = new Date(2026, 11, 29, 12, 0, 0);
const HOY = inicioDeHoy(AHORA);
const MANANA = new Date(2026, 11, 30).getTime();

function datosValidos(
  extras: Partial<DatosProgramacion> = {},
): DatosProgramacion {
  return {
    desde: HOY,
    hasta: MANANA,
    horariosPorDia: { 1: "18:00" },
    aperturaReserva: null,
    duracion: "60",
    capacidad: "20",
    ...extras,
  };
}

function sesion(
  idSesion: number,
  fecha: number,
  hora: string,
): Sesion {
  return {
    idSesion,
    negocioId: "uid-admin",
    idServicio: 42,
    fecha,
    hora,
    duracionMinutos: 60,
    capacidad: 20,
    plazasDisponibles: 20,
    horaDesdeReserva: null,
  };
}

describe("utilidades de fecha", () => {
  it("formatea y parsea fechas locales de input", () => {
    const fecha = new Date(2026, 11, 29).getTime();
    expect(formatearFechaInput(fecha)).toBe("2026-12-29");
    expect(formatearFechaLocal(fecha)).toBe("29/12/2026");
    expect(parsearFechaLocalInput("2026-12-29")).toBe(fecha);
  });

  it("rechaza fechas inválidas", () => {
    expect(parsearFechaLocalInput("2026-02-30")).toBeNull();
    expect(parsearFechaLocalInput("29/12/2026")).toBeNull();
    expect(parsearFechaLocalInput("")).toBeNull();
  });
});

describe("validaciones de sesión", () => {
  it("valida horas y enteros positivos", () => {
    expect(esHoraValida("09:30")).toBe(true);
    expect(esHoraValida("23:59")).toBe(true);
    expect(esHoraValida("24:00")).toBe(false);
    expect(esHoraValida("9:30")).toBe(false);
    expect(parsearEnteroPositivo(" 20 ")).toBe(20);
    expect(parsearEnteroPositivo("0")).toBeNull();
    expect(parsearEnteroPositivo("-2")).toBeNull();
    expect(parsearEnteroPositivo("1,5")).toBeNull();
  });

  it("acepta una programación válida", () => {
    expect(validarProgramacion(datosValidos(), AHORA)).toEqual({});
  });

  it("informa de fechas obligatorias, pasadas o invertidas", () => {
    expect(
      validarProgramacion(
        datosValidos({ desde: null, hasta: null }),
        AHORA,
      ),
    ).toEqual({
      desde: "La fecha desde es obligatoria.",
      hasta: "La fecha hasta es obligatoria.",
    });

    expect(
      validarProgramacion(
        datosValidos({
          desde: new Date(2026, 11, 28).getTime(),
          hasta: HOY,
        }),
        AHORA,
      ).desde,
    ).toBe("La fecha desde no puede ser anterior a hoy.");

    expect(
      validarProgramacion(
        datosValidos({
          desde: MANANA,
          hasta: HOY,
        }),
        AHORA,
      ).hasta,
    ).toBe(
      "La fecha hasta debe ser igual o posterior a la fecha desde.",
    );
  });

  it("valida días, apertura, duración y capacidad", () => {
    const errores = validarProgramacion(
      datosValidos({
        horariosPorDia: {},
        aperturaReserva: "25:99",
        duracion: "0",
        capacidad: "-3",
      }),
      AHORA,
    );
    expect(errores).toEqual({
      dias: "Selecciona al menos un día.",
      apertura: "Introduce una hora de apertura válida (HH:mm).",
      duracion: "La duración debe ser un número entero mayor que 0.",
      capacidad: "La capacidad debe ser un número entero mayor que 0.",
    });

    expect(
      validarProgramacion(
        datosValidos({ horariosPorDia: { 1: "" } }),
        AHORA,
      ).dias,
    ).toBe(
      "Introduce una hora válida (HH:mm) para cada día seleccionado.",
    );
  });

  it("normaliza una programación válida", () => {
    expect(
      normalizarProgramacion(
        datosValidos({
          horariosPorDia: { 1: "18:00", 3: " 10:30 " },
          aperturaReserva: " 09:00 ",
          duracion: "45",
          capacidad: "15",
        }),
        AHORA,
      ),
    ).toEqual({
      desde: HOY,
      hasta: MANANA,
      horariosPorDia: { 1: "18:00", 3: "10:30" },
      aperturaReserva: "09:00",
      duracionMinutos: 45,
      capacidad: 15,
    });
    expect(
      normalizarProgramacion(datosValidos({ duracion: "0" }), AHORA),
    ).toBeNull();
  });

  it("construye las sesiones del rango según los días seleccionados", () => {
    const inicio = new Date(2026, 0, 5);
    const diaUno = inicio.getDay() as DiaSemana;
    const diaDos = new Date(2026, 0, 7).getDay() as DiaSemana;
    const sesiones = construirSesionesProgramadas("uid-admin", 42, {
      desde: inicio.getTime(),
      hasta: new Date(2026, 0, 7).getTime(),
      horariosPorDia: {
        [diaUno]: "18:00",
        [diaDos]: "10:00",
      },
      aperturaReserva: "09:00",
      duracionMinutos: 60,
      capacidad: 20,
    });

    expect(sesiones).toEqual([
      {
        negocioId: "uid-admin",
        idServicio: 42,
        fecha: new Date(2026, 0, 5).getTime(),
        hora: "18:00",
        duracionMinutos: 60,
        capacidad: 20,
        plazasDisponibles: 20,
        horaDesdeReserva: "09:00",
      },
      {
        negocioId: "uid-admin",
        idServicio: 42,
        fecha: new Date(2026, 0, 7).getTime(),
        hora: "10:00",
        duracionMinutos: 60,
        capacidad: 20,
        plazasDisponibles: 20,
        horaDesdeReserva: "09:00",
      },
    ]);
  });

  it("no construye sesiones si ningún día del rango está seleccionado", () => {
    const dia = new Date(2026, 0, 5).getDay() as DiaSemana;
    const otroDia = ((dia + 1) % 7) as DiaSemana;
    expect(
      construirSesionesProgramadas("uid-admin", 42, {
        desde: new Date(2026, 0, 5).getTime(),
        hasta: new Date(2026, 0, 5).getTime(),
        horariosPorDia: { [otroDia]: "18:00" },
        aperturaReserva: null,
        duracionMinutos: 60,
        capacidad: 20,
      }),
    ).toEqual([]);
  });
});

describe("edición de sesión", () => {
  it("valida y normaliza el formulario de edición", () => {
    expect(
      validarFormularioEdicionSesion({
        fecha: "2026-12-29",
        hora: "18:00",
        aperturaReserva: "",
        duracion: "60",
        capacidad: "20",
      }),
    ).toEqual({});
    expect(
      normalizarFormularioEdicionSesion({
        fecha: "2026-12-29",
        hora: "18:00",
        aperturaReserva: " 09:00 ",
        duracion: "45",
        capacidad: "12",
      }),
    ).toEqual({
      fecha: new Date(2026, 11, 29).getTime(),
      hora: "18:00",
      duracionMinutos: 45,
      capacidad: 12,
      horaDesdeReserva: "09:00",
    });
    expect(
      normalizarFormularioEdicionSesion({
        fecha: "2026-02-30",
        hora: "99:00",
        aperturaReserva: "mal",
        duracion: "0",
        capacidad: "0",
      }),
    ).toBeNull();
  });

  it("valida los datos tipados de edición", () => {
    const validos: DatosEdicionSesion = {
      fecha: new Date(2026, 11, 29).getTime(),
      hora: "18:00",
      duracionMinutos: 60,
      capacidad: 20,
      horaDesdeReserva: null,
    };
    expect(validarDatosEdicionSesion(validos)).toEqual({});
    expect(
      validarDatosEdicionSesion({
        ...validos,
        hora: "mal",
        duracionMinutos: 0,
        capacidad: 0,
      }),
    ).toEqual({
      hora: "Introduce una hora válida (HH:mm).",
      duracion: "La duración debe ser un número entero mayor que 0.",
      capacidad: "La capacidad debe ser un número entero mayor que 0.",
    });
  });

  it("convierte una sesión a formulario y ordena sesiones", () => {
    const original = {
      ...sesion(3, new Date(2026, 11, 29).getTime(), "18:00"),
      horaDesdeReserva: "09:00",
    };
    expect(formularioDesdeSesion(original)).toEqual({
      fecha: "2026-12-29",
      hora: "18:00",
      aperturaReserva: "09:00",
      duracion: "60",
      capacidad: "20",
    });

    const lista = [
      sesion(2, new Date(2026, 11, 30).getTime(), "10:00"),
      sesion(3, new Date(2026, 11, 29).getTime(), "19:00"),
      sesion(1, new Date(2026, 11, 29).getTime(), "10:00"),
    ];
    expect([...lista].sort(compararSesiones).map((s) => s.idSesion)).toEqual([
      1, 3, 2,
    ]);
  });

  it("expone los días de la semana de lunes a domingo", () => {
    expect(DIAS_SEMANA.map((d) => d.nombre)).toEqual([
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
      "Domingo",
    ]);
  });
});
