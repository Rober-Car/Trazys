export type ResultadoAcceso = "PERMITIDO" | "DENEGADO";

export interface Acceso {
  idAcceso: number;
  negocioId: string;
  idCliente: number;
  nombreCliente: string;
  dniCliente: string;
  resultado: ResultadoAcceso;
  motivo: string | null;
  fecha: number;
  registradoPor: string;
}

export interface DatosAcceso {
  idCliente: number;
  nombreCliente: string;
  dniCliente: string;
  resultado: ResultadoAcceso;
  motivo: string | null;
  registradoPor: string;
}

export function generarIdAcceso(): number {
  return (
    1_000_000_000 + Math.floor(Math.random() * 1_000_000_000)
  );
}

export function codigoAccesoCliente(idCliente: number): string {
  return `TA-${idCliente}`;
}

export function normalizarCodigoAcceso(valor: string): string {
  return valor.trim().toUpperCase();
}

export function normalizarAccesoDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Acceso | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idAcceso =
    typeof datos.idAcceso === "number" &&
    Number.isInteger(datos.idAcceso) &&
    datos.idAcceso > 0
      ? datos.idAcceso
      : Number(idDocumento);
  if (
    !Number.isInteger(idAcceso) ||
    typeof datos.idCliente !== "number" ||
    !Number.isInteger(datos.idCliente) ||
    typeof datos.nombreCliente !== "string" ||
    typeof datos.dniCliente !== "string" ||
    (datos.resultado !== "PERMITIDO" &&
      datos.resultado !== "DENEGADO") ||
    typeof datos.fecha !== "number"
  ) {
    return null;
  }
  return {
    idAcceso,
    negocioId,
    idCliente: datos.idCliente,
    nombreCliente: datos.nombreCliente,
    dniCliente: datos.dniCliente,
    resultado: datos.resultado,
    motivo: typeof datos.motivo === "string" ? datos.motivo : null,
    fecha: datos.fecha,
    registradoPor:
      typeof datos.registradoPor === "string"
        ? datos.registradoPor
        : "",
  };
}

export function compararAccesosDescendente(a: Acceso, b: Acceso): number {
  if (a.fecha !== b.fecha) {
    return b.fecha - a.fecha;
  }
  return b.idAcceso - a.idAcceso;
}
