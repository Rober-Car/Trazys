import { fechaAMilisegundos } from "./fecha";

export interface NotificacionBuzon {
  id: string;
  negocioId: string;
  notificacionId: string;
  clienteId: number;
  firebaseUid: string;
  titulo: string;
  mensaje: string;
  tipo: string;
  origen: string;
  fechaEnvio: number;
  leida: boolean;
  fechaLeida: number | null;
  tituloEn: string | null;
  mensajeEn: string | null;
  subtipo: string | null;
}

export function normalizarNotificacionBuzon(
  id: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
  clienteId: number,
): NotificacionBuzon | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idCliente = datos.clienteId;
  const fechaEnvio = fechaAMilisegundos(datos.fechaEnvio);
  if (
    idCliente !== clienteId ||
    fechaEnvio === null ||
    typeof datos.titulo !== "string" ||
    typeof datos.mensaje !== "string" ||
    typeof datos.notificacionId !== "string"
  ) {
    return null;
  }
  return {
    id,
    negocioId,
    notificacionId: datos.notificacionId,
    clienteId,
    firebaseUid:
      typeof datos.firebaseUid === "string" ? datos.firebaseUid : "",
    titulo: datos.titulo,
    mensaje: datos.mensaje,
    tipo: typeof datos.tipo === "string" ? datos.tipo : "MANUAL",
    origen: typeof datos.origen === "string" ? datos.origen : "MANUAL",
    fechaEnvio,
    leida: datos.leida === true,
    fechaLeida: fechaAMilisegundos(datos.fechaLeida),
    tituloEn:
      typeof datos.tituloEn === "string" ? datos.tituloEn : null,
    mensajeEn:
      typeof datos.mensajeEn === "string" ? datos.mensajeEn : null,
    subtipo: typeof datos.subtipo === "string" ? datos.subtipo : null,
  };
}
