import { fechaAMilisegundos, inicioDeHoy } from "./fecha";

export type EstadoMovimiento = "PENDIENTE" | "PAGADO";
export type MetodoPago = "EFECTIVO" | "BIZUM" | "TRANSFERENCIA";
export type FiltroEstadoMovimiento = "TODOS" | EstadoMovimiento;

export interface Movimiento {
  idMovimiento: number;
  negocioId: string;
  idCliente: number;
  nombreCliente: string;
  apellidosCliente: string;
  dniCliente: string;
  servicios: number[];
  fechaInicio: number;
  fechaFin: number;
  fechaRegistro: number;
  precioFinal: number;
  estado: EstadoMovimiento;
  fechaPago: number | null;
  metodoPago: MetodoPago | null;
  observaciones: string | null;
}

export interface ResumenEconomia {
  cantidad: number;
  total: number;
  cobrado: number;
  pendiente: number;
}

function esEstadoMovimiento(valor: unknown): valor is EstadoMovimiento {
  return valor === "PENDIENTE" || valor === "PAGADO";
}

function esMetodoPago(valor: unknown): valor is MetodoPago {
  return (
    valor === "EFECTIVO" ||
    valor === "BIZUM" ||
    valor === "TRANSFERENCIA"
  );
}

function enteroPositivo(valor: unknown): number | null {
  return typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor > 0
    ? valor
    : null;
}

export function normalizarMovimientoDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
): Movimiento | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idMovimiento =
    enteroPositivo(datos.idMovimiento) ?? enteroPositivo(Number(idDocumento));
  const idCliente = enteroPositivo(datos.idCliente);
  const fechaInicio = fechaAMilisegundos(datos.fechaInicio);
  const fechaFin = fechaAMilisegundos(datos.fechaFin);
  const estado = datos.estado;
  if (
    idMovimiento === null ||
    idCliente === null ||
    fechaInicio === null ||
    fechaFin === null ||
    !esEstadoMovimiento(estado)
  ) {
    return null;
  }
  const precioFinal =
    typeof datos.precioFinal === "number" &&
    Number.isFinite(datos.precioFinal) &&
    datos.precioFinal >= 0
      ? datos.precioFinal
      : 0;
  const servicios = Array.isArray(datos.servicios)
    ? [
        ...new Set(
          datos.servicios.filter(
            (valor): valor is number =>
              typeof valor === "number" &&
              Number.isInteger(valor) &&
              valor > 0,
          ),
        ),
      ].sort((a, b) => a - b)
    : [];

  return {
    idMovimiento,
    negocioId,
    idCliente,
    nombreCliente:
      typeof datos.nombreCliente === "string" ? datos.nombreCliente : "",
    apellidosCliente:
      typeof datos.apellidosCliente === "string"
        ? datos.apellidosCliente
        : "",
    dniCliente:
      typeof datos.dniCliente === "string" ? datos.dniCliente : "",
    servicios,
    fechaInicio,
    fechaFin,
    fechaRegistro: fechaAMilisegundos(datos.fechaRegistro) ?? 0,
    precioFinal,
    estado,
    fechaPago: fechaAMilisegundos(datos.fechaPago),
    metodoPago: esMetodoPago(datos.metodoPago) ? datos.metodoPago : null,
    observaciones:
      typeof datos.observaciones === "string" &&
      datos.observaciones.trim() !== ""
        ? datos.observaciones
        : null,
  };
}

export function nombreClienteMovimiento(movimiento: Movimiento): string {
  const nombre = `${movimiento.nombreCliente} ${movimiento.apellidosCliente}`.trim();
  return nombre === "" ? `Cliente #${movimiento.idCliente}` : nombre;
}

export function etiquetaEstadoMovimiento(estado: EstadoMovimiento): string {
  return estado === "PAGADO" ? "Pagado" : "Pendiente";
}

export function etiquetaMetodoPago(metodo: MetodoPago | null): string {
  switch (metodo) {
    case "EFECTIVO":
      return "Efectivo";
    case "BIZUM":
      return "Bizum";
    case "TRANSFERENCIA":
      return "Transferencia";
    default:
      return "Sin método";
  }
}

export function formatearImporteMovimiento(importe: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(importe);
}

export function compararMovimientosDescendente(
  a: Movimiento,
  b: Movimiento,
): number {
  if (a.fechaInicio !== b.fechaInicio) {
    return b.fechaInicio - a.fechaInicio;
  }
  if (a.fechaFin !== b.fechaFin) {
    return b.fechaFin - a.fechaFin;
  }
  return b.idMovimiento - a.idMovimiento;
}

export function filtrarMovimientos(
  movimientos: Movimiento[],
  busqueda: string,
  estado: FiltroEstadoMovimiento,
  desdeInclusive: number | null,
  hastaInclusive: number | null,
): Movimiento[] {
  const consulta = busqueda.trim().toLocaleLowerCase("es");
  return movimientos.filter((movimiento) => {
    if (estado !== "TODOS" && movimiento.estado !== estado) {
      return false;
    }
    if (desdeInclusive !== null && movimiento.fechaInicio < desdeInclusive) {
      return false;
    }
    if (hastaInclusive !== null && movimiento.fechaInicio > hastaInclusive) {
      return false;
    }
    if (consulta === "") {
      return true;
    }
    const campos = [
      movimiento.nombreCliente,
      movimiento.apellidosCliente,
      nombreClienteMovimiento(movimiento),
      movimiento.dniCliente,
      movimiento.observaciones ?? "",
      ...movimiento.servicios.map(String),
    ];
    return campos.some((campo) =>
      campo.toLocaleLowerCase("es").includes(consulta),
    );
  });
}

export function resumenEconomia(
  movimientos: Movimiento[],
): ResumenEconomia {
  let total = 0;
  let cobrado = 0;
  let pendiente = 0;
  for (const movimiento of movimientos) {
    total += movimiento.precioFinal;
    if (movimiento.estado === "PAGADO") {
      cobrado += movimiento.precioFinal;
    } else {
      pendiente += movimiento.precioFinal;
    }
  }
  return {
    cantidad: movimientos.length,
    total,
    cobrado,
    pendiente,
  };
}

export interface DatosMovimiento {
  idCliente: number;
  servicios: number[];
  fechaInicio: number;
  fechaFin: number;
  precioFinal: number;
  estado: EstadoMovimiento;
  fechaPago: number | null;
  metodoPago: MetodoPago | null;
  observaciones: string | null;
}

export type ErroresMovimiento = Partial<
  Record<
    | "cliente"
    | "servicios"
    | "fechaInicio"
    | "fechaFin"
    | "precioFinal"
    | "pago",
    string
  >
>;

export const ID_MOVIMIENTO_MIN = 1_000_000_000;
export const ID_MOVIMIENTO_MAX = 2_000_000_000;

export function generarIdMovimiento(): number {
  return (
    ID_MOVIMIENTO_MIN +
    Math.floor(
      Math.random() * (ID_MOVIMIENTO_MAX - ID_MOVIMIENTO_MIN),
    )
  );
}

export function validarDatosMovimiento(
  datos: DatosMovimiento,
): ErroresMovimiento {
  const errores: ErroresMovimiento = {};
  if (
    !Number.isInteger(datos.idCliente) ||
    datos.idCliente <= 0
  ) {
    errores.cliente = "Selecciona un cliente.";
  }
  if (
    !Array.isArray(datos.servicios) ||
    datos.servicios.some(
      (id) => !Number.isInteger(id) || id <= 0,
    )
  ) {
    errores.servicios = "Los servicios seleccionados no son válidos.";
  }
  if (
    !Number.isFinite(datos.fechaInicio) ||
    !Number.isInteger(datos.fechaInicio)
  ) {
    errores.fechaInicio = "Introduce una fecha de inicio válida.";
  }
  if (
    !Number.isFinite(datos.fechaFin) ||
    !Number.isInteger(datos.fechaFin)
  ) {
    errores.fechaFin = "Introduce una fecha de fin válida.";
  } else if (
    Number.isFinite(datos.fechaInicio) &&
    datos.fechaFin < datos.fechaInicio
  ) {
    errores.fechaFin =
      "La fecha de fin debe ser igual o posterior a la de inicio.";
  }
  if (
    typeof datos.precioFinal !== "number" ||
    !Number.isFinite(datos.precioFinal) ||
    datos.precioFinal < 0
  ) {
    errores.precioFinal = "Introduce un precio final válido.";
  }
  if (
    datos.estado !== "PENDIENTE" &&
    datos.estado !== "PAGADO"
  ) {
    errores.pago = "El estado del movimiento no es válido.";
  }
  if (
    datos.fechaPago !== null &&
    (!Number.isFinite(datos.fechaPago) ||
      !Number.isInteger(datos.fechaPago))
  ) {
    errores.pago = "La fecha de pago no es válida.";
  }
  if (
    datos.metodoPago !== null &&
    !esMetodoPago(datos.metodoPago)
  ) {
    errores.pago = "El método de pago no es válido.";
  }
  return errores;
}

export function normalizarDatosMovimiento(
  datos: DatosMovimiento,
): DatosMovimiento {
  const observaciones = (datos.observaciones ?? "").trim();
  return {
    idCliente: datos.idCliente,
    servicios: [
      ...new Set(
        datos.servicios.filter(
          (id) => Number.isInteger(id) && id > 0,
        ),
      ),
    ].sort((a, b) => a - b),
    fechaInicio: datos.fechaInicio,
    fechaFin: datos.fechaFin,
    precioFinal: datos.precioFinal,
    estado: datos.estado,
    fechaPago: datos.estado === "PAGADO" ? datos.fechaPago : null,
    metodoPago: datos.estado === "PAGADO" ? datos.metodoPago : null,
    observaciones: observaciones === "" ? null : observaciones,
  };
}

export interface ResumenEconomicoCliente {
  deuda: number;
  moroso: boolean;
  fechaEntradaMorosidad: number | null;
  fechaInicioActual: number | null;
  fechaFinActual: number | null;
}

export function calcularResumenEconomicoCliente(
  movimientos: Movimiento[],
  cliente: {
    estado: "ACTIVO" | "BAJA" | "ARCHIVADO" | "REGISTRADO";
    exentoMorosidad: boolean;
    moroso: boolean;
    fechaEntradaMorosidad: number | null;
    fechaBaja: number | null;
  },
  ahora: number = Date.now(),
): ResumenEconomicoCliente {
  const deuda = movimientos
    .filter((movimiento) => movimiento.estado === "PENDIENTE")
    .reduce((total, movimiento) => total + movimiento.precioFinal, 0);
  const porDeuda = movimientos.some(
    (movimiento) => movimiento.estado === "PENDIENTE",
  );
  const corte = cliente.fechaBaja ?? Number.NEGATIVE_INFINITY;
  const deEtapa = movimientos.filter(
    (movimiento) => movimiento.fechaRegistro >= corte,
  );
  const periodo = deEtapa.reduce<Movimiento | null>(
    (mejor, movimiento) =>
      mejor === null || movimiento.fechaFin > mejor.fechaFin
        ? movimiento
        : mejor,
    null,
  );
  const fechaInicioActual = periodo?.fechaInicio ?? null;
  const fechaFinActual = periodo?.fechaFin ?? null;
  const porFecha =
    cliente.estado === "ACTIVO" &&
    fechaFinActual !== null &&
    inicioDeHoy(new Date(fechaFinActual)) <
      inicioDeHoy(new Date(ahora));
  const morosoCalculado =
    cliente.estado === "ACTIVO"
      ? porDeuda || porFecha
      : cliente.estado === "BAJA"
        ? porDeuda
        : false;
  const moroso = cliente.exentoMorosidad
    ? false
    : morosoCalculado;
  const fechaEntradaMorosidad =
    moroso && cliente.moroso && cliente.fechaEntradaMorosidad !== null
      ? cliente.fechaEntradaMorosidad
      : moroso
        ? ahora
        : null;
  return {
    deuda,
    moroso,
    fechaEntradaMorosidad,
    fechaInicioActual,
    fechaFinActual,
  };
}
