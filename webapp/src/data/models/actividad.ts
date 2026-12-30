export interface Actividad {
  idServicio: number;
  negocioId: string;
  nombre: string;
  descripcion: string;
  activo: boolean;
  precio: number;
  permiteCombinarDia: boolean;
}

export interface DatosActividad {
  nombre: string;
  descripcion: string;
  precio: number;
  permiteCombinarDia: boolean;
}

export type ErroresActividad = Partial<Record<"nombre" | "precio", string>>;

export function normalizarNombreActividad(nombre: string): string {
  return nombre.trim();
}

export function normalizarDescripcionActividad(descripcion: string): string {
  return descripcion.trim();
}

export function normalizarPrecioActividad(precio: number): number {
  return precio;
}

export function normalizarDatosActividad(
  datos: DatosActividad,
): DatosActividad {
  return {
    nombre: normalizarNombreActividad(datos.nombre),
    descripcion: normalizarDescripcionActividad(datos.descripcion),
    precio: normalizarPrecioActividad(datos.precio),
    permiteCombinarDia: datos.permiteCombinarDia,
  };
}

export function validarNombreActividad(nombre: string): string | null {
  if (!normalizarNombreActividad(nombre)) {
    return "El nombre de la actividad es obligatorio.";
  }
  return null;
}

export function validarPrecioActividad(precio: number): string | null {
  if (!Number.isFinite(precio) || precio < 0) {
    return "Introduce un precio válido (0 o mayor).";
  }
  return null;
}

export function validarDatosActividad(
  datos: DatosActividad,
): ErroresActividad {
  const errores: ErroresActividad = {};
  const errorNombre = validarNombreActividad(datos.nombre);
  if (errorNombre) {
    errores.nombre = errorNombre;
  }
  const errorPrecio = validarPrecioActividad(datos.precio);
  if (errorPrecio) {
    errores.precio = errorPrecio;
  }
  return errores;
}

export function parsearPrecioActividad(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(limpio)) {
    return null;
  }
  const precio = Number(limpio.replace(",", "."));
  if (validarPrecioActividad(precio)) {
    return null;
  }
  return precio;
}

export function precioActividadParaCampo(precio: number): string {
  return String(precio);
}

export function formatearPrecioActividad(precio: number): string {
  if (Number.isInteger(precio)) {
    return `${precio} €`;
  }
  return `${precio.toFixed(2).replace(".", ",")} €`;
}

export function compararActividades(a: Actividad, b: Actividad): number {
  if (a.activo !== b.activo) {
    return a.activo ? -1 : 1;
  }
  const porNombre = a.nombre.localeCompare(b.nombre, "es", {
    sensitivity: "base",
  });
  return porNombre !== 0 ? porNombre : a.idServicio - b.idServicio;
}

export { inicioDeHoy } from "./fecha";
