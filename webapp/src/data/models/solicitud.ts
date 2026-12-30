import { fechaAMilisegundos } from "./fecha";

export type EstadoSolicitud = "PENDIENTE" | "ACEPTADA" | "RECHAZADA";

export interface SolicitudBaja {
  idSolicitud: string;
  negocioId: string;
  idCliente: number;
  firebaseUid: string | null;
  fechaSolicitud: number;
  estado: EstadoSolicitud;
  fechaResolucion: number | null;
  resueltaPor: string | null;
  motivo: string | null;
}

function esEstadoSolicitud(valor: unknown): valor is EstadoSolicitud {
  return (
    valor === "PENDIENTE" ||
    valor === "ACEPTADA" ||
    valor === "RECHAZADA"
  );
}

export function normalizarSolicitudDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): SolicitudBaja | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idCliente = datos.idCliente;
  const fechaSolicitud = fechaAMilisegundos(datos.fechaSolicitud);
  if (
    typeof idCliente !== "number" ||
    !Number.isInteger(idCliente) ||
    idCliente <= 0 ||
    fechaSolicitud === null
  ) {
    return null;
  }
  const estado = esEstadoSolicitud(datos.estado)
    ? datos.estado
    : "PENDIENTE";
  const idSolicitud =
    typeof datos.idSolicitud === "string" &&
    datos.idSolicitud.trim() !== ""
      ? datos.idSolicitud
      : idDocumento;
  return {
    idSolicitud,
    negocioId,
    idCliente,
    firebaseUid:
      typeof datos.firebaseUid === "string" &&
      datos.firebaseUid.trim() !== ""
        ? datos.firebaseUid
        : null,
    fechaSolicitud,
    estado,
    fechaResolucion: fechaAMilisegundos(datos.fechaResolucion),
    resueltaPor:
      typeof datos.resueltaPor === "string" ? datos.resueltaPor : null,
    motivo: typeof datos.motivo === "string" ? datos.motivo : null,
  };
}

export function etiquetaEstadoSolicitud(
  estado: EstadoSolicitud,
): string {
  switch (estado) {
    case "PENDIENTE":
      return "Pendiente";
    case "ACEPTADA":
      return "Aceptada";
    case "RECHAZADA":
      return "Rechazada";
  }
}

export function esSolicitudResuelta(solicitud: SolicitudBaja): boolean {
  return solicitud.estado !== "PENDIENTE";
}

export function idNotificacionBajaRechazada(
  idSolicitud: string,
): string {
  return `solicitud_rechazada_${idSolicitud}`;
}
