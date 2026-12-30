import {
  formatearFechaInput,
  inicioDeHoy,
  parsearFechaLocalInput,
} from "./fecha";

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DIAS_SEMANA: ReadonlyArray<{
  dia: DiaSemana;
  nombre: string;
  corto: string;
}> = [
  { dia: 1, nombre: "Lunes", corto: "L" },
  { dia: 2, nombre: "Martes", corto: "M" },
  { dia: 3, nombre: "Miércoles", corto: "X" },
  { dia: 4, nombre: "Jueves", corto: "J" },
  { dia: 5, nombre: "Viernes", corto: "V" },
  { dia: 6, nombre: "Sábado", corto: "S" },
  { dia: 0, nombre: "Domingo", corto: "D" },
];

export interface Sesion {
  idSesion: number;
  negocioId: string;
  idServicio: number;
  fecha: number;
  hora: string;
  duracionMinutos: number;
  capacidad: number;
  plazasDisponibles: number;
  horaDesdeReserva: string | null;
}

export interface SesionProgramada {
  negocioId: string;
  idServicio: number;
  fecha: number;
  hora: string;
  duracionMinutos: number;
  capacidad: number;
  plazasDisponibles: number;
  horaDesdeReserva: string | null;
}

export interface ProgramacionSesiones {
  desde: number;
  hasta: number;
  horariosPorDia: Partial<Record<DiaSemana, string>>;
  aperturaReserva: string | null;
  duracionMinutos: number;
  capacidad: number;
}

export interface DatosProgramacion {
  desde: number | null;
  hasta: number | null;
  horariosPorDia: Partial<Record<DiaSemana, string>>;
  aperturaReserva: string | null;
  duracion: string;
  capacidad: string;
}

export interface FormularioEdicionSesion {
  fecha: string;
  hora: string;
  aperturaReserva: string;
  duracion: string;
  capacidad: string;
}

export interface DatosEdicionSesion {
  fecha: number;
  hora: string;
  duracionMinutos: number;
  capacidad: number;
  horaDesdeReserva: string | null;
}

export interface ErroresProgramacion {
  desde?: string;
  hasta?: string;
  dias?: string;
  apertura?: string;
  duracion?: string;
  capacidad?: string;
}

export type ErroresEdicionSesion = Partial<
  Record<"fecha" | "hora" | "apertura" | "duracion" | "capacidad", string>
>;

const MAX_ENTERO = 2_147_483_647;

export function esHoraValida(valor: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(valor.trim());
}

export function parsearEnteroPositivo(valor: string): number | null {
  const limpio = valor.trim();
  if (!/^\d+$/.test(limpio)) {
    return null;
  }
  const numero = Number(limpio);
  if (
    !Number.isSafeInteger(numero) ||
    numero <= 0 ||
    numero > MAX_ENTERO
  ) {
    return null;
  }
  return numero;
}

export function validarProgramacion(
  datos: DatosProgramacion,
  ahora: Date = new Date(),
): ErroresProgramacion {
  const errores: ErroresProgramacion = {};

  if (
    datos.desde === null ||
    !Number.isFinite(datos.desde) ||
    !Number.isInteger(datos.desde)
  ) {
    errores.desde = "La fecha desde es obligatoria.";
  } else if (datos.desde < inicioDeHoy(ahora)) {
    errores.desde = "La fecha desde no puede ser anterior a hoy.";
  }

  if (
    datos.hasta === null ||
    !Number.isFinite(datos.hasta) ||
    !Number.isInteger(datos.hasta)
  ) {
    errores.hasta = "La fecha hasta es obligatoria.";
  } else if (
    datos.desde !== null &&
    Number.isFinite(datos.desde) &&
    datos.hasta < datos.desde
  ) {
    errores.hasta =
      "La fecha hasta debe ser igual o posterior a la fecha desde.";
  }

  let diasSeleccionados = 0;
  let horaInvalida = false;
  for (const { dia } of DIAS_SEMANA) {
    const hora = datos.horariosPorDia[dia];
    if (hora !== undefined) {
      diasSeleccionados += 1;
      if (!esHoraValida(hora)) {
        horaInvalida = true;
      }
    }
  }
  if (diasSeleccionados === 0) {
    errores.dias = "Selecciona al menos un día.";
  } else if (horaInvalida) {
    errores.dias =
      "Introduce una hora válida (HH:mm) para cada día seleccionado.";
  }

  if (
    datos.aperturaReserva !== null &&
    datos.aperturaReserva.trim() !== "" &&
    !esHoraValida(datos.aperturaReserva)
  ) {
    errores.apertura =
      "Introduce una hora de apertura válida (HH:mm).";
  }

  if (parsearEnteroPositivo(datos.duracion) === null) {
    errores.duracion =
      "La duración debe ser un número entero mayor que 0.";
  }

  if (parsearEnteroPositivo(datos.capacidad) === null) {
    errores.capacidad =
      "La capacidad debe ser un número entero mayor que 0.";
  }

  return errores;
}

export function primeraErrorProgramacion(
  errores: ErroresProgramacion,
): string | null {
  return (
    errores.desde ??
    errores.hasta ??
    errores.dias ??
    errores.apertura ??
    errores.duracion ??
    errores.capacidad ??
    null
  );
}

export function normalizarProgramacion(
  datos: DatosProgramacion,
  ahora: Date = new Date(),
): ProgramacionSesiones | null {
  if (Object.keys(validarProgramacion(datos, ahora)).length > 0) {
    return null;
  }
  const duracionMinutos = parsearEnteroPositivo(datos.duracion);
  const capacidad = parsearEnteroPositivo(datos.capacidad);
  if (
    datos.desde === null ||
    datos.hasta === null ||
    duracionMinutos === null ||
    capacidad === null
  ) {
    return null;
  }

  const horariosPorDia: Partial<Record<DiaSemana, string>> = {};
  for (const { dia } of DIAS_SEMANA) {
    const hora = datos.horariosPorDia[dia];
    if (typeof hora === "string" && esHoraValida(hora)) {
      horariosPorDia[dia] = hora.trim();
    }
  }
  const apertura = datos.aperturaReserva?.trim() ?? "";

  return {
    desde: datos.desde,
    hasta: datos.hasta,
    horariosPorDia,
    aperturaReserva: apertura === "" ? null : apertura,
    duracionMinutos,
    capacidad,
  };
}

export function construirSesionesProgramadas(
  negocioId: string,
  idServicio: number,
  programacion: ProgramacionSesiones,
): SesionProgramada[] {
  const inicioBase = new Date(programacion.desde);
  let cursor = new Date(
    inicioBase.getFullYear(),
    inicioBase.getMonth(),
    inicioBase.getDate(),
  );
  const finBase = new Date(programacion.hasta);
  const fin = new Date(
    finBase.getFullYear(),
    finBase.getMonth(),
    finBase.getDate(),
  );

  const sesiones: SesionProgramada[] = [];
  while (cursor.getTime() <= fin.getTime()) {
    const hora = programacion.horariosPorDia[cursor.getDay() as DiaSemana];
    if (hora) {
      sesiones.push({
        negocioId,
        idServicio,
        fecha: cursor.getTime(),
        hora,
        duracionMinutos: programacion.duracionMinutos,
        capacidad: programacion.capacidad,
        plazasDisponibles: programacion.capacidad,
        horaDesdeReserva: programacion.aperturaReserva,
      });
    }
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() + 1,
    );
  }
  return sesiones;
}

export function validarDatosEdicionSesion(
  datos: DatosEdicionSesion,
): ErroresEdicionSesion {
  const errores: ErroresEdicionSesion = {};
  if (!Number.isInteger(datos.fecha)) {
    errores.fecha = "Introduce una fecha válida.";
  }
  if (!esHoraValida(datos.hora)) {
    errores.hora = "Introduce una hora válida (HH:mm).";
  }
  if (
    datos.horaDesdeReserva !== null &&
    !esHoraValida(datos.horaDesdeReserva)
  ) {
    errores.apertura =
      "Introduce una hora de apertura válida (HH:mm).";
  }
  if (
    !Number.isInteger(datos.duracionMinutos) ||
    datos.duracionMinutos <= 0 ||
    datos.duracionMinutos > MAX_ENTERO
  ) {
    errores.duracion =
      "La duración debe ser un número entero mayor que 0.";
  }
  if (
    !Number.isInteger(datos.capacidad) ||
    datos.capacidad <= 0 ||
    datos.capacidad > MAX_ENTERO
  ) {
    errores.capacidad =
      "La capacidad debe ser un número entero mayor que 0.";
  }
  return errores;
}

export function validarFormularioEdicionSesion(
  formulario: FormularioEdicionSesion,
): ErroresEdicionSesion {
  const errores: ErroresEdicionSesion = {};
  if (parsearFechaLocalInput(formulario.fecha) === null) {
    errores.fecha = "Introduce una fecha válida.";
  }
  if (!esHoraValida(formulario.hora)) {
    errores.hora = "Introduce una hora válida (HH:mm).";
  }
  const apertura = formulario.aperturaReserva.trim();
  if (apertura !== "" && !esHoraValida(apertura)) {
    errores.apertura =
      "Introduce una hora de apertura válida (HH:mm).";
  }
  if (parsearEnteroPositivo(formulario.duracion) === null) {
    errores.duracion =
      "La duración debe ser un número entero mayor que 0.";
  }
  if (parsearEnteroPositivo(formulario.capacidad) === null) {
    errores.capacidad =
      "La capacidad debe ser un número entero mayor que 0.";
  }
  return errores;
}

export function normalizarFormularioEdicionSesion(
  formulario: FormularioEdicionSesion,
): DatosEdicionSesion | null {
  if (Object.keys(validarFormularioEdicionSesion(formulario)).length > 0) {
    return null;
  }
  const fecha = parsearFechaLocalInput(formulario.fecha);
  const duracionMinutos = parsearEnteroPositivo(formulario.duracion);
  const capacidad = parsearEnteroPositivo(formulario.capacidad);
  if (fecha === null || duracionMinutos === null || capacidad === null) {
    return null;
  }
  const apertura = formulario.aperturaReserva.trim();
  return {
    fecha,
    hora: formulario.hora.trim(),
    duracionMinutos,
    capacidad,
    horaDesdeReserva: apertura === "" ? null : apertura,
  };
}

export function formularioDesdeSesion(
  sesion: Sesion,
): FormularioEdicionSesion {
  return {
    fecha: formatearFechaInput(sesion.fecha),
    hora: sesion.hora,
    aperturaReserva: sesion.horaDesdeReserva ?? "",
    duracion: String(sesion.duracionMinutos),
    capacidad: String(sesion.capacidad),
  };
}

export function compararSesiones(a: Sesion, b: Sesion): number {
  if (a.fecha !== b.fecha) {
    return a.fecha - b.fecha;
  }
  const porHora = a.hora.localeCompare(b.hora);
  return porHora !== 0 ? porHora : a.idSesion - b.idSesion;
}
