export interface Gasto {
  idGasto: number;
  negocioId: string;
  concepto: string;
  importe: number;
  fecha: number;
  observaciones: string | null;
}

export interface DatosGasto {
  concepto: string;
  importe: number;
  fecha: number;
  observaciones: string | null;
}

export type ErroresGasto = Partial<
  Record<"concepto" | "importe" | "fecha", string>
>;

export const ID_GASTO_MIN = 1_000_000_000;
export const ID_GASTO_MAX = 2_000_000_000;

export function generarIdGasto(): number {
  return (
    ID_GASTO_MIN +
    Math.floor(Math.random() * (ID_GASTO_MAX - ID_GASTO_MIN))
  );
}

export function validarDatosGasto(datos: DatosGasto): ErroresGasto {
  const errores: ErroresGasto = {};
  if (datos.concepto.trim() === "") {
    errores.concepto = "El concepto es obligatorio.";
  }
  if (
    typeof datos.importe !== "number" ||
    !Number.isFinite(datos.importe) ||
    datos.importe < 0
  ) {
    errores.importe = "Introduce un importe válido.";
  }
  if (!Number.isFinite(datos.fecha) || !Number.isInteger(datos.fecha)) {
    errores.fecha = "Introduce una fecha válida.";
  }
  return errores;
}

export function normalizarDatosGasto(datos: DatosGasto): DatosGasto {
  const observaciones = (datos.observaciones ?? "").trim();
  return {
    concepto: datos.concepto.trim(),
    importe: datos.importe,
    fecha: datos.fecha,
    observaciones: observaciones === "" ? null : observaciones,
  };
}

export function normalizarGastoDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Gasto | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idGasto =
    typeof datos.idGasto === "number" &&
    Number.isInteger(datos.idGasto) &&
    datos.idGasto > 0
      ? datos.idGasto
      : Number(idDocumento);
  const fecha =
    typeof datos.fecha === "number"
      ? datos.fecha
      : typeof datos.fecha === "object" &&
          datos.fecha !== null &&
          "toMillis" in datos.fecha &&
          typeof (datos.fecha as { toMillis?: unknown }).toMillis ===
            "function"
        ? Number(
            (datos.fecha as { toMillis: () => number }).toMillis(),
          )
        : null;
  if (
    !Number.isInteger(idGasto) ||
    typeof datos.concepto !== "string" ||
    typeof datos.importe !== "number" ||
    !Number.isFinite(datos.importe) ||
    fecha === null ||
    !Number.isFinite(fecha)
  ) {
    return null;
  }
  return {
    idGasto,
    negocioId,
    concepto: datos.concepto,
    importe: datos.importe,
    fecha,
    observaciones:
      typeof datos.observaciones === "string"
        ? datos.observaciones
        : null,
  };
}

export function compararGastosDescendente(a: Gasto, b: Gasto): number {
  if (a.fecha !== b.fecha) {
    return b.fecha - a.fecha;
  }
  return b.idGasto - a.idGasto;
}
