import {
  formatearFechaInput,
  inicioDeHoy,
  parsearFechaLocalInput,
} from "./fecha";

export type EstadoCliente =
  | "ACTIVO"
  | "BAJA"
  | "ARCHIVADO"
  | "REGISTRADO";

export type FiltroClientes =
  | "TODOS"
  | "ACTIVO"
  | "BAJA"
  | "MOROSO"
  | "POR_IMPAGO"
  | "ARCHIVADO";

export type FiltroVinculacion = "TODOS" | "VINCULADOS" | "NO_VINCULADOS";

export interface Cliente {
  idCliente: number;
  negocioId: string;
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
  estado: EstadoCliente;
  serviciosContratados: number[];
  moroso: boolean;
  deuda: number;
  fechaEntradaMorosidad: number | null;
  exentoMorosidad: boolean;
  fechaInicioActual: number | null;
  fechaFinActual: number | null;
  observaciones: string | null;
}

export interface DatosCliente {
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  fechaNacimiento: number | null;
  observaciones: string | null;
  serviciosContratados: number[];
}

export interface FormularioCliente {
  nombre: string;
  apellidos: string;
  dni: string;
  telefono: string;
  email: string;
  fechaNacimiento: string;
  observaciones: string;
  serviciosContratados: number[];
}

export type ErroresCliente = Partial<
  Record<
    "nombre" | "apellidos" | "dni" | "telefono" | "email" | "fechaNacimiento",
    string
  >
>;

const ESTADOS_CLIENTE: ReadonlyArray<EstadoCliente> = [
  "ACTIVO",
  "BAJA",
  "ARCHIVADO",
  "REGISTRADO",
];

export function esEstadoCliente(valor: unknown): valor is EstadoCliente {
  return (
    typeof valor === "string" &&
    (ESTADOS_CLIENTE as ReadonlyArray<string>).includes(valor)
  );
}

export function normalizarNombreCliente(valor: string): string {
  return valor.trim();
}

export function normalizarDni(valor: string): string {
  return valor.trim().toUpperCase();
}

export function normalizarTelefono(valor: string): string {
  return valor.trim();
}

export function normalizarEmail(valor: string): string {
  return valor.trim();
}

export function esDniValido(dni: string): boolean {
  const valor = normalizarDni(dni);
  return valor.length > 0 && !valor.includes("/");
}

export function esTelefonoValido(telefono: string): boolean {
  return /^[6789]\d{8}$/.test(normalizarTelefono(telefono));
}

export function esEmailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizarEmail(email));
}

function validarFechaNacimiento(
  fecha: number | null,
  ahora: Date,
): string | null {
  if (fecha === null) {
    return null;
  }
  if (!Number.isFinite(fecha) || !Number.isInteger(fecha)) {
    return "Introduce una fecha de nacimiento válida.";
  }
  if (fecha > inicioDeHoy(ahora)) {
    return "La fecha de nacimiento no puede ser futura.";
  }
  const fechaMinima = new Date(
    ahora.getFullYear() - 120,
    ahora.getMonth(),
    ahora.getDate(),
  ).getTime();
  if (fecha < fechaMinima) {
    return "La fecha de nacimiento no es válida.";
  }
  return null;
}

export function validarDatosCliente(
  datos: DatosCliente,
  ahora: Date = new Date(),
): ErroresCliente {
  const errores: ErroresCliente = {};
  if (!normalizarNombreCliente(datos.nombre)) {
    errores.nombre = "El nombre es obligatorio.";
  }
  if (!normalizarNombreCliente(datos.apellidos)) {
    errores.apellidos = "Los apellidos son obligatorios.";
  }
  if (!esDniValido(datos.dni)) {
    errores.dni = "Introduce un DNI válido.";
  }
  if (!esTelefonoValido(datos.telefono)) {
    errores.telefono = "Introduce un teléfono válido.";
  }
  if (normalizarEmail(datos.email) !== "" && !esEmailValido(datos.email)) {
    errores.email = "Introduce un email válido.";
  }
  const errorFecha = validarFechaNacimiento(datos.fechaNacimiento, ahora);
  if (errorFecha) {
    errores.fechaNacimiento = errorFecha;
  }
  return errores;
}

export function validarFormularioCliente(
  formulario: FormularioCliente,
  ahora: Date = new Date(),
): ErroresCliente {
  const fechaTexto = formulario.fechaNacimiento.trim();
  const fecha = fechaTexto === "" ? null : parsearFechaLocalInput(fechaTexto);
  const errores = validarDatosCliente(
    {
      nombre: formulario.nombre,
      apellidos: formulario.apellidos,
      dni: formulario.dni,
      telefono: formulario.telefono,
      email: formulario.email,
      fechaNacimiento: fecha,
      observaciones: null,
      serviciosContratados: [],
    },
    ahora,
  );
  if (fechaTexto !== "" && fecha === null) {
    errores.fechaNacimiento = "Introduce una fecha de nacimiento válida.";
  }
  return errores;
}

export function normalizarDatosCliente(datos: DatosCliente): DatosCliente {
  const observaciones = (datos.observaciones ?? "").trim();
  return {
    nombre: normalizarNombreCliente(datos.nombre),
    apellidos: normalizarNombreCliente(datos.apellidos),
    dni: normalizarDni(datos.dni),
    telefono: normalizarTelefono(datos.telefono),
    email: normalizarEmail(datos.email),
    fechaNacimiento: datos.fechaNacimiento,
    observaciones: observaciones === "" ? null : observaciones,
    serviciosContratados: [...new Set(datos.serviciosContratados)]
      .filter((id) => Number.isInteger(id) && id > 0)
      .sort((a, b) => a - b),
  };
}

export function normalizarFormularioCliente(
  formulario: FormularioCliente,
  ahora: Date = new Date(),
): DatosCliente | null {
  if (Object.keys(validarFormularioCliente(formulario, ahora)).length > 0) {
    return null;
  }
  const fechaTexto = formulario.fechaNacimiento.trim();
  return normalizarDatosCliente({
    nombre: formulario.nombre,
    apellidos: formulario.apellidos,
    dni: formulario.dni,
    telefono: formulario.telefono,
    email: formulario.email,
    fechaNacimiento:
      fechaTexto === ""
        ? null
        : parsearFechaLocalInput(fechaTexto),
    observaciones: formulario.observaciones,
    serviciosContratados: formulario.serviciosContratados,
  });
}

export function formularioVacioCliente(): FormularioCliente {
  return {
    nombre: "",
    apellidos: "",
    dni: "",
    telefono: "",
    email: "",
    fechaNacimiento: "",
    observaciones: "",
    serviciosContratados: [],
  };
}

export function formularioDesdeCliente(
  cliente: Cliente,
): FormularioCliente {
  return {
    nombre: cliente.nombre,
    apellidos: cliente.apellidos,
    dni: cliente.dni,
    telefono: cliente.telefono,
    email: cliente.email,
    fechaNacimiento:
      cliente.fechaNacimiento === null
        ? ""
        : formatearFechaInput(cliente.fechaNacimiento),
    observaciones: cliente.observaciones ?? "",
    serviciosContratados: [...cliente.serviciosContratados],
  };
}

export function clienteVinculado(cliente: Cliente): boolean {
  return (
    typeof cliente.firebaseUid === "string" &&
    cliente.firebaseUid.trim() !== ""
  );
}

export function coincideBusquedaCliente(
  cliente: Cliente,
  texto: string,
): boolean {
  const consulta = texto.trim().toLocaleLowerCase("es");
  if (consulta === "") {
    return true;
  }
  const campos = [
    cliente.nombre,
    cliente.apellidos,
    `${cliente.nombre} ${cliente.apellidos}`,
    `${cliente.apellidos} ${cliente.nombre}`,
    cliente.dni,
    cliente.telefono,
    cliente.email,
  ];
  return campos.some((campo) =>
    campo.toLocaleLowerCase("es").includes(consulta),
  );
}

export function esImpagoPorFecha(
  cliente: Pick<
    Cliente,
    "estado" | "exentoMorosidad" | "fechaFinActual"
  >,
  ahora: number = Date.now(),
): boolean {
  if (cliente.estado !== "ACTIVO" || cliente.exentoMorosidad) {
    return false;
  }
  if (cliente.fechaFinActual === null) {
    return false;
  }
  return (
    inicioDeHoy(new Date(cliente.fechaFinActual)) <
    inicioDeHoy(new Date(ahora))
  );
}

export function esMorosoActual(
  cliente: Pick<
    Cliente,
    "estado" | "moroso" | "exentoMorosidad" | "fechaFinActual"
  >,
  ahora: number = Date.now(),
): boolean {
  if (cliente.exentoMorosidad) {
    return false;
  }
  return cliente.moroso || esImpagoPorFecha(cliente, ahora);
}

export function cumpleFiltroCliente(
  cliente: Cliente,
  filtro: FiltroClientes,
  vinculacion: FiltroVinculacion,
  ahora: number = Date.now(),
): boolean {
  const vinculacionOk =
    vinculacion === "TODOS" ||
    (vinculacion === "VINCULADOS"
      ? clienteVinculado(cliente)
      : !clienteVinculado(cliente));
  if (!vinculacionOk) {
    return false;
  }
  switch (filtro) {
    case "TODOS":
      return cliente.estado !== "ARCHIVADO";
    case "ACTIVO":
      return cliente.estado === "ACTIVO";
    case "BAJA":
      return cliente.estado === "BAJA";
    case "MOROSO":
      return esMorosoActual(cliente, ahora);
    case "POR_IMPAGO":
      return esImpagoPorFecha(cliente, ahora);
    case "ARCHIVADO":
      return cliente.estado === "ARCHIVADO";
  }
}

export function compararClientes(
  a: Cliente,
  b: Cliente,
  descendente: boolean,
): number {
  const porApellidos = a.apellidos.localeCompare(b.apellidos, "es", {
    sensitivity: "base",
  });
  const porNombre = a.nombre.localeCompare(b.nombre, "es", {
    sensitivity: "base",
  });
  const base =
    porApellidos !== 0
      ? porApellidos
      : porNombre !== 0
        ? porNombre
        : a.idCliente - b.idCliente;
  return descendente ? -base : base;
}

export function etiquetaEstadoCliente(estado: EstadoCliente): string {
  switch (estado) {
    case "ACTIVO":
      return "Activo";
    case "BAJA":
      return "Baja";
    case "ARCHIVADO":
      return "Archivado";
    case "REGISTRADO":
      return "Registrado";
  }
}

export function nombreCompletoCliente(cliente: Cliente): string {
  return [cliente.apellidos, cliente.nombre]
    .filter((parte) => parte.trim() !== "")
    .join(", ");
}

export function inicialesCliente(
  cliente: Pick<Cliente, "nombre" | "apellidos">,
): string {
  const iniciales = `${cliente.nombre.trim().charAt(0)}${cliente.apellidos
    .trim()
    .charAt(0)}`.toUpperCase();
  return iniciales === "" ? "?" : iniciales;
}
