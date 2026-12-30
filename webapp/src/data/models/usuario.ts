export const ROLES_USUARIO = ["ADMIN", "CLIENTE"] as const;

export type RolUsuario = (typeof ROLES_USUARIO)[number];

export interface PerfilUsuario {
  uid: string;
  rol: RolUsuario;
  activo: true;
  clienteId: number | null;
  negocioId: string | null;
}

export interface UsuarioTrazys extends PerfilUsuario {
  email: string | null;
}

export interface DatosPerfilUsuario {
  rol?: unknown;
  activo?: unknown;
  clienteId?: unknown;
  negocioId?: unknown;
}

export type MotivoPerfilInvalido =
  | "sin-perfil"
  | "inactivo"
  | "rol-invalido"
  | "datos-invalidos";

export type ResultadoPerfilUsuario =
  | { valido: true; usuario: PerfilUsuario }
  | { valido: false; motivo: MotivoPerfilInvalido };

export const MENSAJES_PERFIL_INVALIDO: Record<MotivoPerfilInvalido, string> = {
  "sin-perfil": "Tu cuenta no tiene un perfil de Trazys configurado.",
  inactivo: "Tu cuenta está desactivada. Contacta con el centro.",
  "rol-invalido": "Tu cuenta no tiene un rol válido para acceder a Trazys.",
  "datos-invalidos": "Tu perfil de Trazys no es válido. Contacta con soporte.",
};

export function esRolUsuario(valor: unknown): valor is RolUsuario {
  return (
    typeof valor === "string" &&
    (ROLES_USUARIO as readonly string[]).includes(valor)
  );
}

function normalizarClienteId(
  valor: unknown,
): { valido: true; valor: number | null } | { valido: false } {
  if (valor === null || valor === undefined) {
    return { valido: true, valor: null };
  }
  if (typeof valor === "number" && Number.isInteger(valor) && valor >= 0) {
    return { valido: true, valor };
  }
  return { valido: false };
}

function normalizarNegocioId(
  valor: unknown,
): { valido: true; valor: string | null } | { valido: false } {
  if (valor === null || valor === undefined || valor === "") {
    return { valido: true, valor: null };
  }
  if (typeof valor === "string") {
    return { valido: true, valor };
  }
  return { valido: false };
}

export function interpretarPerfilUsuario(
  uid: string,
  datos: DatosPerfilUsuario | null | undefined,
): ResultadoPerfilUsuario {
  if (!datos) {
    return { valido: false, motivo: "sin-perfil" };
  }

  if (datos.activo !== true) {
    return { valido: false, motivo: "inactivo" };
  }

  if (!esRolUsuario(datos.rol)) {
    return { valido: false, motivo: "rol-invalido" };
  }

  const clienteId = normalizarClienteId(datos.clienteId);
  const negocioId = normalizarNegocioId(datos.negocioId);

  if (!clienteId.valido || !negocioId.valido) {
    return { valido: false, motivo: "datos-invalidos" };
  }

  return {
    valido: true,
    usuario: {
      uid,
      rol: datos.rol,
      activo: true,
      clienteId: clienteId.valor,
      negocioId: negocioId.valor,
    },
  };
}

export function rutaInicialParaRol(rol: RolUsuario): "/admin" | "/cliente" {
  return rol === "ADMIN" ? "/admin" : "/cliente";
}
