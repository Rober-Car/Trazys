import { fechaAMilisegundos, inicioDeHoy } from "./fecha";

export interface ServicioCliente {
  idServicio: number;
  negocioId: string;
  nombre: string;
  descripcion: string;
  activo: boolean;
  permiteCombinarDia: boolean;
}

export interface SesionCliente {
  idSesion: number;
  negocioId: string;
  idServicio: number;
  fecha: number;
  hora: string;
  duracionMinutos: number;
  capacidad: number;
  plazasDisponibles: number;
  horaDesdeReserva: string | null;
  asistentes: Record<string, string>;
}

export interface ReservaCliente {
  idReserva: string;
  negocioId: string;
  sesionId: number;
  clienteId: number;
  fechaReserva: number;
}

export type EstadoReservaCliente = "RESERVAR" | "RESERVADA" | "COMPLETA";

export interface SesionVisibleCliente extends SesionCliente {
  nombreServicio: string;
  reservada: boolean;
  estado: EstadoReservaCliente;
  reservable: boolean;
}

function enteroPositivo(valor: unknown): number | null {
  return typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor > 0
    ? valor
    : null;
}

function asistentesDe(valor: unknown): Record<string, string> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return {};
  }
  const resultado: Record<string, string> = {};
  for (const [clave, nombre] of Object.entries(
    valor as Record<string, unknown>,
  )) {
    if (typeof nombre === "string") {
      resultado[clave] = nombre;
    }
  }
  return resultado;
}

export function normalizarServicioCliente(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): ServicioCliente | null {
  if (!datos || datos.negocioId !== negocioId || datos.activo !== true) {
    return null;
  }
  const idServicio =
    enteroPositivo(datos.idServicio) ??
    enteroPositivo(Number(idDocumento));
  if (idServicio === null) {
    return null;
  }
  return {
    idServicio,
    negocioId,
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    descripcion:
      typeof datos.descripcion === "string" ? datos.descripcion : "",
    activo: true,
    permiteCombinarDia: datos.permiteCombinarDia !== false,
  };
}

export function normalizarSesionClienteDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
  idServicioEsperado?: number,
): SesionCliente | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idSesion =
    enteroPositivo(datos.idSesion) ??
    enteroPositivo(Number(idDocumento));
  const idServicio = enteroPositivo(datos.idServicio);
  const fecha = fechaAMilisegundos(datos.fecha);
  if (
    idSesion === null ||
    idServicio === null ||
    fecha === null ||
    (idServicioEsperado !== undefined &&
      idServicio !== idServicioEsperado) ||
    typeof datos.hora !== "string" ||
    typeof datos.duracionMinutos !== "number" ||
    typeof datos.capacidad !== "number" ||
    typeof datos.plazasDisponibles !== "number"
  ) {
    return null;
  }
  return {
    idSesion,
    negocioId,
    idServicio,
    fecha,
    hora: datos.hora,
    duracionMinutos: datos.duracionMinutos,
    capacidad: datos.capacidad,
    plazasDisponibles: datos.plazasDisponibles,
    horaDesdeReserva:
      typeof datos.horaDesdeReserva === "string"
        ? datos.horaDesdeReserva
        : null,
    asistentes: asistentesDe(datos.asistentes),
  };
}

export function normalizarReservaClienteDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): ReservaCliente | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const sesionId = enteroPositivo(datos.sesionId);
  const clienteId = enteroPositivo(datos.clienteId);
  if (sesionId === null || clienteId === null) {
    return null;
  }
  return {
    idReserva:
      typeof datos.idReserva === "string"
        ? datos.idReserva
        : idDocumento,
    negocioId,
    sesionId,
    clienteId,
    fechaReserva: fechaAMilisegundos(datos.fechaReserva) ?? 0,
  };
}

export function aperturaAlcanzada(
  fecha: number,
  horaDesdeReserva: string | null,
  ahora: number = Date.now(),
): boolean {
  if (horaDesdeReserva === null || horaDesdeReserva.trim() === "") {
    return true;
  }
  const partes = horaDesdeReserva.split(":");
  const hora = Number(partes[0]);
  const minutos = Number(partes[1]);
  if (!Number.isFinite(hora) || !Number.isFinite(minutos)) {
    return true;
  }
  const apertura = fecha + (hora * 60 + minutos) * 60_000;
  return ahora >= apertura;
}

export function estadoReservaCliente(
  reservadaPorMi: boolean,
  plazasDisponibles: number,
): EstadoReservaCliente {
  if (reservadaPorMi) {
    return "RESERVADA";
  }
  return plazasDisponibles <= 0 ? "COMPLETA" : "RESERVAR";
}

export function construirSesionesVisiblesCliente(
  sesiones: Array<{ sesion: SesionCliente; nombreServicio: string }>,
  reservas: ReservaCliente[],
  fechaHoy: number = inicioDeHoy(),
  ahora: number = Date.now(),
): SesionVisibleCliente[] {
  const reservadas = new Set(reservas.map((reserva) => reserva.sesionId));
  return sesiones
    .filter(({ sesion }) => sesion.fecha === fechaHoy)
    .map(({ sesion, nombreServicio }) => {
      const reservada = reservadas.has(sesion.idSesion);
      return {
        ...sesion,
        nombreServicio,
        reservada,
        estado: estadoReservaCliente(
          reservada,
          sesion.plazasDisponibles,
        ),
        reservable: aperturaAlcanzada(
          sesion.fecha,
          sesion.horaDesdeReserva,
          ahora,
        ),
      };
    })
    .sort((a, b) => a.hora.localeCompare(b.hora));
}
