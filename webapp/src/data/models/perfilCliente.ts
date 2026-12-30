import {
  esDniValido,
  esEmailValido,
  esTelefonoValido,
  normalizarDni,
  type EstadoCliente,
} from "./cliente";
import {
  fechaAMilisegundos,
  formatearFechaInput,
  parsearFechaLocalInput,
} from "./fecha";

export interface PerfilCliente {
  vinculado: boolean;
  idCliente: number | null;
  negocioId: string | null;
  firebaseUid: string | null;
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  foto: string;
  fechaNacimiento: number | null;
  fechaRegistro: number | null;
  fechaAlta: number | null;
  fechaBaja: number | null;
  estado: EstadoCliente | null;
  serviciosContratados: number[];
  fechaInicioActual: number | null;
  fechaFinActual: number | null;
}

export interface FormularioPerfilCliente {
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  fechaNacimiento: string;
}

export type ErroresPerfilCliente = Partial<
  Record<
    "nombre" | "apellidos" | "dni" | "telefono" | "email" | "fechaNacimiento",
    string
  >
>;

export type EstadoIndicadorHome =
  | "ACTIVO"
  | "PAGO_VENCIDO"
  | "BAJA"
  | "REGISTRADO"
  | "ARCHIVADO";

export interface IndicadorHomeCliente {
  estado: EstadoIndicadorHome;
  fechaRelevante: number | null;
}

function enteroPositivo(valor: unknown): number | null {
  return typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor > 0
    ? valor
    : null;
}

function parsearEstado(valor: unknown): EstadoCliente | null {
  return valor === "ACTIVO" ||
    valor === "BAJA" ||
    valor === "ARCHIVADO" ||
    valor === "REGISTRADO"
    ? valor
    : null;
}

export function normalizarPerfilClienteDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): PerfilCliente | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idCliente =
    enteroPositivo(datos.idCliente) ?? enteroPositivo(Number(idDocumento));
  if (idCliente === null) {
    return null;
  }
  const servicios = Array.isArray(datos.serviciosContratados)
    ? datos.serviciosContratados.filter(
        (valor): valor is number =>
          typeof valor === "number" && Number.isInteger(valor),
      )
    : [];
  return {
    vinculado: true,
    idCliente,
    negocioId,
    firebaseUid:
      typeof datos.firebaseUid === "string" ? datos.firebaseUid : null,
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    apellidos:
      typeof datos.apellidos === "string" ? datos.apellidos : "",
    dni: typeof datos.dni === "string" ? datos.dni : "",
    telefono:
      typeof datos.telefono === "string" ? datos.telefono : "",
    email: typeof datos.email === "string" ? datos.email : "",
    foto: typeof datos.foto === "string" ? datos.foto : "",
    fechaNacimiento: fechaAMilisegundos(datos.fechaNacimiento),
    fechaRegistro: fechaAMilisegundos(datos.fechaRegistro),
    fechaAlta: fechaAMilisegundos(datos.fechaAlta),
    fechaBaja: fechaAMilisegundos(datos.fechaBaja),
    estado: parsearEstado(datos.estado) ?? "REGISTRADO",
    serviciosContratados: [...new Set(servicios)].sort((a, b) => a - b),
    fechaInicioActual: fechaAMilisegundos(datos.fechaInicioActual),
    fechaFinActual: fechaAMilisegundos(datos.fechaFinActual),
  };
}

export function normalizarPerfilPendienteDocumento(
  datos: Record<string, unknown> | undefined,
): PerfilCliente {
  if (!datos) {
    return perfilVacio();
  }
  return {
    vinculado: false,
    idCliente: null,
    negocioId:
      typeof datos.negocioId === "string" ? datos.negocioId : null,
    firebaseUid: null,
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    apellidos:
      typeof datos.apellidos === "string" ? datos.apellidos : "",
    dni: typeof datos.dni === "string" ? datos.dni : "",
    telefono:
      typeof datos.telefono === "string" ? datos.telefono : "",
    email: typeof datos.email === "string" ? datos.email : "",
    foto: typeof datos.foto === "string" ? datos.foto : "",
    fechaNacimiento: fechaAMilisegundos(datos.fechaNacimiento),
    fechaRegistro: null,
    fechaAlta: null,
    fechaBaja: null,
    estado: null,
    serviciosContratados: [],
    fechaInicioActual: null,
    fechaFinActual: null,
  };
}

export function perfilVacio(): PerfilCliente {
  return {
    vinculado: false,
    idCliente: null,
    negocioId: null,
    firebaseUid: null,
    nombre: "",
    apellidos: "",
    dni: "",
    telefono: "",
    email: "",
    foto: "",
    fechaNacimiento: null,
    fechaRegistro: null,
    fechaAlta: null,
    fechaBaja: null,
    estado: null,
    serviciosContratados: [],
    fechaInicioActual: null,
    fechaFinActual: null,
  };
}

export function formularioDesdePerfil(
  perfil: PerfilCliente,
): FormularioPerfilCliente {
  return {
    nombre: perfil.nombre,
    apellidos: perfil.apellidos,
    dni: perfil.dni,
    telefono: perfil.telefono,
    email: perfil.email,
    fechaNacimiento:
      perfil.fechaNacimiento === null
        ? ""
        : formatearFechaInput(perfil.fechaNacimiento),
  };
}

export function validarPerfilCliente(
  formulario: FormularioPerfilCliente,
  vinculado: boolean,
): ErroresPerfilCliente {
  const errores: ErroresPerfilCliente = {};
  if (formulario.nombre.trim() === "") {
    errores.nombre = "El nombre es obligatorio.";
  }
  if (formulario.apellidos.trim() === "") {
    errores.apellidos = "Los apellidos son obligatorios.";
  }
  if (formulario.dni.trim() === "") {
    errores.dni = "Introduce un DNI válido.";
  } else if (!vinculado && !esDniValido(formulario.dni)) {
    errores.dni = "Introduce un DNI válido.";
  }
  if (!esTelefonoValido(formulario.telefono)) {
    errores.telefono = "Introduce un teléfono válido.";
  }
  if (
    formulario.email.trim() !== "" &&
    !esEmailValido(formulario.email)
  ) {
    errores.email = "Introduce un email válido.";
  }
  if (formulario.fechaNacimiento.trim() !== "") {
    const fecha = parsearFechaLocalInput(formulario.fechaNacimiento);
    if (fecha === null) {
      errores.fechaNacimiento = "Introduce una fecha válida.";
    } else if (fecha > Date.now()) {
      errores.fechaNacimiento =
        "La fecha de nacimiento no puede ser futura.";
    }
  }
  return errores;
}

export function estadoIndicadorHome(
  perfil: PerfilCliente | null,
  ahora: number = Date.now(),
): IndicadorHomeCliente | null {
  if (!perfil || !perfil.vinculado || !perfil.estado) {
    return null;
  }
  if (perfil.estado === "ACTIVO") {
    const vencida =
      perfil.fechaFinActual !== null && perfil.fechaFinActual < ahora;
    return {
      estado: vencida ? "PAGO_VENCIDO" : "ACTIVO",
      fechaRelevante: perfil.fechaFinActual,
    };
  }
  if (perfil.estado === "BAJA") {
    return { estado: "BAJA", fechaRelevante: perfil.fechaBaja };
  }
  if (perfil.estado === "ARCHIVADO") {
    return { estado: "ARCHIVADO", fechaRelevante: null };
  }
  return { estado: "REGISTRADO", fechaRelevante: null };
}

export function etiquetaEstadoPerfil(
  perfil: PerfilCliente,
): string {
  if (!perfil.vinculado) {
    return "Sin vincular";
  }
  switch (perfil.estado) {
    case "ACTIVO":
      return "Activo";
    case "BAJA":
      return "Baja";
    case "ARCHIVADO":
      return "Archivado";
    default:
      return "Registrado";
  }
}

export function normalizarDniPerfil(valor: string): string {
  return normalizarDni(valor);
}
