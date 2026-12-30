export function fechaActualMs(): number {
  return Date.now();
}

export function inicioDeHoy(ahora: Date = new Date()): number {
  return new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate(),
  ).getTime();
}

export function inicioDeManana(ahora: Date = new Date()): number {
  return new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate() + 1,
  ).getTime();
}

export function inicioDeMesActual(ahora: Date = new Date()): number {
  return new Date(ahora.getFullYear(), ahora.getMonth(), 1).getTime();
}

export function inicioDeMesSiguiente(ahora: Date = new Date()): number {
  return new Date(
    ahora.getFullYear(),
    ahora.getMonth() + 1,
    1,
  ).getTime();
}

export function fechaAMilisegundos(valor: unknown): number | null {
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

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

export function formatearFechaInput(fecha: number): string {
  const valor = new Date(fecha);
  return `${valor.getFullYear()}-${dosDigitos(valor.getMonth() + 1)}-${dosDigitos(valor.getDate())}`;
}

export function formatearFechaLocal(fecha: number): string {
  const valor = new Date(fecha);
  return `${dosDigitos(valor.getDate())}/${dosDigitos(valor.getMonth() + 1)}/${valor.getFullYear()}`;
}

export function parsearFechaLocalInput(valor: string): number | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!coincidencia) {
    return null;
  }
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const fecha = new Date(anio, mes - 1, dia);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }
  return fecha.getTime();
}
