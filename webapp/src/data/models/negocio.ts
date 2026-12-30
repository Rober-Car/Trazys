import type { HorarioNegocio } from "./horario";
import { horarioVacio } from "./horario";

export interface Negocio {
  negocioId: string;
  nombre: string;
  codigoMaestro: string;
  logo: string;
  horario: HorarioNegocio;
}

export function horarioDeNegocioPorDefecto(): HorarioNegocio {
  return horarioVacio();
}

export function normalizarNombreNegocio(nombre: string): string {
  return nombre.trim();
}

export function normalizarCodigoMaestro(codigo: string): string {
  return codigo.trim();
}

export function validarNombreNegocio(nombre: string): string | null {
  if (!normalizarNombreNegocio(nombre)) {
    return "Introduce el nombre del centro.";
  }
  return null;
}

export function validarCodigoMaestro(codigo: string): string | null {
  const normalizado = normalizarCodigoMaestro(codigo);
  if (!normalizado) {
    return "Introduce el código maestro.";
  }
  if (
    normalizado.includes("/") ||
    normalizado === "." ||
    normalizado === ".."
  ) {
    return "El código maestro no es válido.";
  }
  return null;
}
