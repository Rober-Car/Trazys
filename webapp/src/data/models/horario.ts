import {
  formatearFechaInput,
  formatearFechaLocal,
  parsearFechaLocalInput,
} from "./fecha";

export type DiaClave =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export interface TramoHorario {
  apertura: string;
  cierre: string;
}

export interface ActividadHorario {
  idServicio: number;
  hora: string;
}

export interface ExcepcionHorario {
  fecha: number;
  tramos: TramoHorario[];
}

export interface HorarioNegocio {
  centro: Partial<Record<DiaClave, TramoHorario[]>>;
  actividades: Partial<Record<DiaClave, ActividadHorario[]>>;
  excepciones: ExcepcionHorario[];
}

export const DIAS_HORARIO: ReadonlyArray<{
  clave: DiaClave;
  nombre: string;
  corto: string;
}> = [
  { clave: "MONDAY", nombre: "Lunes", corto: "L" },
  { clave: "TUESDAY", nombre: "Martes", corto: "M" },
  { clave: "WEDNESDAY", nombre: "Miércoles", corto: "X" },
  { clave: "THURSDAY", nombre: "Jueves", corto: "J" },
  { clave: "FRIDAY", nombre: "Viernes", corto: "V" },
  { clave: "SATURDAY", nombre: "Sábado", corto: "S" },
  { clave: "SUNDAY", nombre: "Domingo", corto: "D" },
];

export function horarioVacio(): HorarioNegocio {
  return { centro: {}, actividades: {}, excepciones: [] };
}

export function esHoraHorario(valor: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(valor.trim());
}

function horaAMinutos(hora: string): number | null {
  if (!esHoraHorario(hora)) {
    return null;
  }
  const [h, m] = hora.trim().split(":").map(Number);
  return h * 60 + m;
}

export function validarTramos(tramos: TramoHorario[]): string | null {
  const rangos: Array<[number, number]> = [];
  for (const tramo of tramos) {
    const apertura = horaAMinutos(tramo.apertura);
    const cierre = horaAMinutos(tramo.cierre);
    if (apertura === null || cierre === null) {
      return "Introduce horas válidas (HH:mm) en todos los tramos.";
    }
    if (apertura >= cierre) {
      return "La apertura de cada tramo debe ser anterior al cierre.";
    }
    rangos.push([apertura, cierre]);
  }
  const ordenados = [...rangos].sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < ordenados.length - 1; i += 1) {
    if (ordenados[i][1] > ordenados[i + 1][0]) {
      return "Los tramos de un mismo día no pueden solaparse.";
    }
  }
  return null;
}

export function validarHorarioSemanal(
  centro: Partial<Record<DiaClave, TramoHorario[]>>,
): string | null {
  for (const { clave, nombre } of DIAS_HORARIO) {
    const error = validarTramos(centro[clave] ?? []);
    if (error) {
      return `${nombre}: ${error}`;
    }
  }
  return null;
}

export function validarExcepciones(
  excepciones: ExcepcionHorario[],
): string | null {
  for (const excepcion of excepciones) {
    const error = validarTramos(excepcion.tramos);
    if (error) {
      return `${formatearFechaLocal(excepcion.fecha)}: ${error}`;
    }
  }
  return null;
}

function tramoDesdeValor(valor: unknown): TramoHorario | null {
  if (typeof valor !== "object" || valor === null) {
    return null;
  }
  const datos = valor as Record<string, unknown>;
  return {
    apertura:
      typeof datos.apertura === "string" ? datos.apertura : "",
    cierre: typeof datos.cierre === "string" ? datos.cierre : "",
  };
}

function tramosDesdeValor(valor: unknown): TramoHorario[] {
  if (Array.isArray(valor)) {
    return valor
      .map(tramoDesdeValor)
      .filter((tramo): tramo is TramoHorario => tramo !== null);
  }
  if (typeof valor === "object" && valor !== null) {
    const datos = valor as Record<string, unknown>;
    if (datos.cerrado === true) {
      return [];
    }
    return [
      {
        apertura:
          typeof datos.apertura === "string" ? datos.apertura : "",
        cierre:
          typeof datos.cierre === "string" ? datos.cierre : "",
      },
    ];
  }
  return [];
}

function esDiaClave(valor: string): valor is DiaClave {
  return DIAS_HORARIO.some((dia) => dia.clave === valor);
}

export function parsearHorarioCentro(
  valor: unknown,
): Partial<Record<DiaClave, TramoHorario[]>> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return {};
  }
  const resultado: Partial<Record<DiaClave, TramoHorario[]>> = {};
  for (const [clave, tramos] of Object.entries(
    valor as Record<string, unknown>,
  )) {
    if (esDiaClave(clave)) {
      resultado[clave] = tramosDesdeValor(tramos);
    }
  }
  return resultado;
}

export function parsearHorarioActividades(
  valor: unknown,
): Partial<Record<DiaClave, ActividadHorario[]>> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return {};
  }
  const resultado: Partial<Record<DiaClave, ActividadHorario[]>> = {};
  for (const [clave, lista] of Object.entries(
    valor as Record<string, unknown>,
  )) {
    if (!esDiaClave(clave) || !Array.isArray(lista)) {
      continue;
    }
    const entradas: ActividadHorario[] = [];
    for (const entrada of lista) {
      if (typeof entrada !== "object" || entrada === null) {
        continue;
      }
      const datos = entrada as Record<string, unknown>;
      const idServicio = datos.idServicio;
      const hora = datos.hora;
      if (
        typeof idServicio === "number" &&
        Number.isInteger(idServicio) &&
        typeof hora === "string"
      ) {
        entradas.push({ idServicio, hora });
      }
    }
    if (entradas.length > 0) {
      resultado[clave] = entradas;
    }
  }
  return resultado;
}

export function parsearHorarioExcepciones(
  valor: unknown,
): ExcepcionHorario[] {
  if (!Array.isArray(valor)) {
    return [];
  }
  const excepciones: ExcepcionHorario[] = [];
  for (const entrada of valor) {
    if (typeof entrada !== "object" || entrada === null) {
      continue;
    }
    const datos = entrada as Record<string, unknown>;
    const fecha = datos.fecha;
    if (typeof fecha !== "number" || !Number.isFinite(fecha)) {
      continue;
    }
    const tramos = Object.prototype.hasOwnProperty.call(datos, "tramos")
      ? tramosDesdeValor(datos.tramos)
      : datos.cerrado === true
        ? []
        : [
            {
              apertura:
                typeof datos.apertura === "string"
                  ? datos.apertura
                  : "",
              cierre:
                typeof datos.cierre === "string" ? datos.cierre : "",
            },
          ];
    excepciones.push({ fecha, tramos });
  }
  return excepciones.sort((a, b) => a.fecha - b.fecha);
}

export function horarioCentroAMapa(
  centro: Partial<Record<DiaClave, TramoHorario[]>>,
): Record<string, Array<{ apertura: string; cierre: string }>> {
  const mapa: Record<
    string,
    Array<{ apertura: string; cierre: string }>
  > = {};
  for (const { clave } of DIAS_HORARIO) {
    const tramos = centro[clave];
    if (tramos !== undefined) {
      mapa[clave] = tramos.map((tramo) => ({
        apertura: tramo.apertura.trim(),
        cierre: tramo.cierre.trim(),
      }));
    }
  }
  return mapa;
}

export function horarioActividadesAMapa(
  actividades: Partial<Record<DiaClave, ActividadHorario[]>>,
): Record<string, Array<{ idServicio: number; hora: string }>> {
  const mapa: Record<
    string,
    Array<{ idServicio: number; hora: string }>
  > = {};
  for (const { clave } of DIAS_HORARIO) {
    const entradas = actividades[clave];
    if (entradas !== undefined && entradas.length > 0) {
      mapa[clave] = entradas.map((entrada) => ({
        idServicio: entrada.idServicio,
        hora: entrada.hora.trim(),
      }));
    }
  }
  return mapa;
}

export function horarioExcepcionesALista(
  excepciones: ExcepcionHorario[],
): Array<{
  fecha: number;
  tramos: Array<{ apertura: string; cierre: string }>;
}> {
  return [...excepciones]
    .sort((a, b) => a.fecha - b.fecha)
    .map((excepcion) => ({
      fecha: excepcion.fecha,
      tramos: excepcion.tramos.map((tramo) => ({
        apertura: tramo.apertura.trim(),
        cierre: tramo.cierre.trim(),
      })),
    }));
}

export function resumenTramos(tramos: TramoHorario[]): string {
  if (tramos.length === 0) {
    return "Cerrado";
  }
  return tramos
    .map((tramo) => `${tramo.apertura} - ${tramo.cierre}`)
    .join(" · ");
}

export function fechaExcepcionInput(fecha: number): string {
  return formatearFechaInput(fecha);
}

export function parsearFechaExcepcion(valor: string): number | null {
  return parsearFechaLocalInput(valor);
}

export function aplicarHorarioGlobal(
  centro: Partial<Record<DiaClave, TramoHorario[]>>,
  tramosGlobales: TramoHorario[],
): Partial<Record<DiaClave, TramoHorario[]>> {
  const resultado: Partial<Record<DiaClave, TramoHorario[]>> = {
    ...centro,
  };
  for (const { clave } of DIAS_HORARIO) {
    if ((resultado[clave]?.length ?? 0) > 0) {
      resultado[clave] = tramosGlobales.map((tramo) => ({ ...tramo }));
    }
  }
  return resultado;
}
