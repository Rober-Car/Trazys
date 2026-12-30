import type { Cliente } from "./cliente";

export interface Reserva {
  idReserva: string;
  negocioId: string;
  sesionId: number;
  clienteId: number;
  fechaReserva: number | null;
}

export interface ReservaCliente extends Reserva {
  cliente: Cliente;
}

function fechaAMilisegundos(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  if (typeof valor !== "object" || valor === null) {
    return null;
  }
  const candidato = valor as {
    toMillis?: unknown;
    seconds?: unknown;
    nanoseconds?: unknown;
  };
  if (typeof candidato.toMillis === "function") {
    const ms = (candidato.toMillis as () => unknown)();
    if (typeof ms === "number" && Number.isFinite(ms)) {
      return ms;
    }
  }
  if (typeof candidato.seconds === "number") {
    const nanos =
      typeof candidato.nanoseconds === "number"
        ? candidato.nanoseconds
        : 0;
    return candidato.seconds * 1000 + Math.floor(nanos / 1_000_000);
  }
  return null;
}

export function normalizarReservaDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
  sesionEsperada?: number,
): Reserva | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const sesionId = datos.sesionId;
  const clienteId = datos.clienteId;
  if (
    typeof sesionId !== "number" ||
    !Number.isInteger(sesionId) ||
    sesionId <= 0 ||
    typeof clienteId !== "number" ||
    !Number.isInteger(clienteId) ||
    clienteId <= 0
  ) {
    return null;
  }
  if (sesionEsperada !== undefined && sesionId !== sesionEsperada) {
    return null;
  }
  return {
    idReserva: idDocumento,
    negocioId,
    sesionId,
    clienteId,
    fechaReserva: fechaAMilisegundos(datos.fechaReserva),
  };
}
