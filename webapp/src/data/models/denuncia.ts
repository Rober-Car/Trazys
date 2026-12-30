import { fechaAMilisegundos } from "./fecha";

export type TipoDenuncia =
  | "FOTO_CLIENTE"
  | "NOTIFICACION"
  | "LOGO_NEGOCIO";
export type MotivoDenuncia =
  | "INAPROPIADO"
  | "ACOSO"
  | "OFENSIVO"
  | "SUPLANTACION"
  | "OTRO";
export type EstadoDenuncia = "PENDIENTE" | "REVISADA";

export interface Denuncia {
  id: string;
  negocioId: string;
  denuncianteUid: string;
  usuarioDenunciadoUid: string | null;
  tipo: TipoDenuncia;
  referencia: string;
  motivo: MotivoDenuncia;
  descripcion: string | null;
  fecha: number;
  estado: EstadoDenuncia;
}

export const TIPOS_DENUNCIA: ReadonlyArray<TipoDenuncia> = [
  "FOTO_CLIENTE",
  "NOTIFICACION",
  "LOGO_NEGOCIO",
];

export const MOTIVOS_DENUNCIA: ReadonlyArray<MotivoDenuncia> = [
  "INAPROPIADO",
  "ACOSO",
  "OFENSIVO",
  "SUPLANTACION",
  "OTRO",
];

export const MAX_DESCRIPCION_DENUNCIA = 500;

export function esTipoDenuncia(valor: unknown): valor is TipoDenuncia {
  return (
    typeof valor === "string" &&
    (TIPOS_DENUNCIA as ReadonlyArray<string>).includes(valor)
  );
}

export function esMotivoDenuncia(valor: unknown): valor is MotivoDenuncia {
  return (
    typeof valor === "string" &&
    (MOTIVOS_DENUNCIA as ReadonlyArray<string>).includes(valor)
  );
}

export function etiquetaMotivoDenuncia(motivo: MotivoDenuncia): string {
  switch (motivo) {
    case "INAPROPIADO":
      return "Contenido inapropiado";
    case "ACOSO":
      return "Acoso o amenazas";
    case "OFENSIVO":
      return "Contenido ofensivo";
    case "SUPLANTACION":
      return "Suplantación";
    case "OTRO":
      return "Otro";
  }
}

export function etiquetaTipoDenuncia(tipo: TipoDenuncia): string {
  switch (tipo) {
    case "FOTO_CLIENTE":
      return "Foto de cliente";
    case "NOTIFICACION":
      return "Notificación";
    case "LOGO_NEGOCIO":
      return "Logo del centro";
  }
}

export function validarDatosDenuncia(
  tipo: TipoDenuncia,
  motivo: MotivoDenuncia,
  referencia: string,
): string | null {
  if (!esTipoDenuncia(tipo)) {
    return "Este contenido no se puede denunciar.";
  }
  if (!esMotivoDenuncia(motivo)) {
    return "Selecciona un motivo válido.";
  }
  if (referencia.trim() === "") {
    return "La referencia del contenido no es válida.";
  }
  return null;
}

export function normalizarDenunciaDocumento(
  id: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Denuncia | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const fecha = fechaAMilisegundos(datos.fecha);
  if (
    fecha === null ||
    typeof datos.denuncianteUid !== "string" ||
    typeof datos.referencia !== "string" ||
    !esTipoDenuncia(datos.tipo) ||
    !esMotivoDenuncia(datos.motivo)
  ) {
    return null;
  }
  return {
    id,
    negocioId,
    denuncianteUid: datos.denuncianteUid,
    usuarioDenunciadoUid:
      typeof datos.usuarioDenunciadoUid === "string"
        ? datos.usuarioDenunciadoUid
        : null,
    tipo: datos.tipo,
    referencia: datos.referencia,
    motivo: datos.motivo,
    descripcion:
      typeof datos.descripcion === "string" ? datos.descripcion : null,
    fecha,
    estado: datos.estado === "REVISADA" ? "REVISADA" : "PENDIENTE",
  };
}
