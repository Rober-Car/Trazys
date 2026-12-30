import {
  DIAS_HORARIO,
  type DiaClave,
} from "./horario";

export interface Rutina {
  idRutina: number;
  negocioId: string;
  nombre: string;
  descripcion: string;
  idCliente: number | null;
  dias: DiaClave[];
  ejercicios: string[];
  activa: boolean;
  fechaCreacion: number;
  fechaActualizacion: number;
}

export interface DatosRutina {
  nombre: string;
  descripcion: string;
  idCliente: number | null;
  dias: DiaClave[];
  ejercicios: string[];
  activa: boolean;
}

export type ErroresRutina = Partial<
  Record<"nombre" | "dias" | "ejercicios", string>
>;

const ORDEN_DIAS: readonly DiaClave[] = DIAS_HORARIO.map(
  (dia) => dia.clave,
);

export function esDiaClave(valor: unknown): valor is DiaClave {
  return (
    typeof valor === "string" &&
    ORDEN_DIAS.includes(valor as DiaClave)
  );
}

export function ordenarDias(dias: DiaClave[]): DiaClave[] {
  return [...new Set(dias)].sort(
    (a, b) => ORDEN_DIAS.indexOf(a) - ORDEN_DIAS.indexOf(b),
  );
}

export function etiquetaDia(dia: DiaClave): string {
  return DIAS_HORARIO.find((elemento) => elemento.clave === dia)?.nombre ?? dia;
}

export function generarIdRutina(): number {
  return (
    1_000_000_000 + Math.floor(Math.random() * 1_000_000_000)
  );
}

export function parsearEjercicios(texto: string): string[] {
  return texto
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter((linea) => linea !== "");
}

export function validarDatosRutina(datos: DatosRutina): ErroresRutina {
  const errores: ErroresRutina = {};
  if (datos.nombre.trim() === "") {
    errores.nombre = "El nombre de la rutina es obligatorio.";
  }
  if (datos.dias.length === 0) {
    errores.dias = "Selecciona al menos un día.";
  }
  if (datos.ejercicios.length === 0) {
    errores.ejercicios = "Añade al menos un ejercicio.";
  }
  return errores;
}

export function normalizarDatosRutina(datos: DatosRutina): DatosRutina {
  return {
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion.trim(),
    idCliente:
      datos.idCliente !== null && Number.isInteger(datos.idCliente) &&
      datos.idCliente > 0
        ? datos.idCliente
        : null,
    dias: ordenarDias(datos.dias.filter(esDiaClave)),
    ejercicios: datos.ejercicios
      .map((ejercicio) => ejercicio.trim())
      .filter((ejercicio) => ejercicio !== ""),
    activa: datos.activa,
  };
}

export function normalizarRutinaDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Rutina | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idRutina =
    typeof datos.idRutina === "number" &&
    Number.isInteger(datos.idRutina) &&
    datos.idRutina > 0
      ? datos.idRutina
      : Number(idDocumento);
  if (
    !Number.isInteger(idRutina) ||
    typeof datos.nombre !== "string" ||
    datos.nombre.trim() === "" ||
    typeof datos.descripcion !== "string" ||
    !Array.isArray(datos.dias) ||
    !Array.isArray(datos.ejercicios) ||
    typeof datos.activa !== "boolean"
  ) {
    return null;
  }
  const idCliente =
    typeof datos.idCliente === "number" &&
    Number.isInteger(datos.idCliente) &&
    datos.idCliente > 0
      ? datos.idCliente
      : null;
  return {
    idRutina,
    negocioId,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion,
    idCliente,
    dias: ordenarDias(datos.dias.filter(esDiaClave)),
    ejercicios: datos.ejercicios
      .filter((elemento): elemento is string => typeof elemento === "string")
      .map((elemento) => elemento.trim())
      .filter((elemento) => elemento !== ""),
    activa: datos.activa,
    fechaCreacion:
      typeof datos.fechaCreacion === "number" ? datos.fechaCreacion : 0,
    fechaActualizacion:
      typeof datos.fechaActualizacion === "number"
        ? datos.fechaActualizacion
        : 0,
  };
}

export function compararRutinas(a: Rutina, b: Rutina): number {
  return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
}
