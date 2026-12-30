import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { Cliente } from "../models/cliente";
import {
  calcularResumenEconomicoCliente,
  compararMovimientosDescendente,
  generarIdMovimiento,
  normalizarDatosMovimiento,
  normalizarMovimientoDocumento,
  validarDatosMovimiento,
  type DatosMovimiento,
  type Movimiento,
  type ResumenEconomicoCliente,
} from "../models/movimiento";
import { normalizarClienteDocumento } from "./clienteRepository";

export interface ResultadoOperacionMovimiento {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaMovimientos
  extends ResultadoOperacionMovimiento {
  movimientos?: Movimiento[];
}

const COLECCION_MOVIMIENTOS = "movimientos";

export const MENSAJE_PERMISOS_MOVIMIENTOS =
  "No tienes permisos para consultar la economía.";
export const MENSAJE_CONEXION_MOVIMIENTOS =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_MOVIMIENTOS =
  "No se han podido cargar los movimientos. Inténtalo de nuevo.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeFirestore(error: unknown): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS_MOVIMIENTOS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_MOVIMIENTOS;
  }
  return MENSAJE_CARGA_MOVIMIENTOS;
}

function mensajeGuardarMovimiento(error: unknown): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS_MOVIMIENTOS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_MOVIMIENTOS;
  }
  return MENSAJE_GUARDAR_MOVIMIENTO;
}

export interface ResultadoMovimiento
  extends ResultadoOperacionMovimiento {
  movimiento?: Movimiento;
}

export const MENSAJE_GUARDAR_MOVIMIENTO =
  "No se ha podido guardar el movimiento. Inténtalo de nuevo.";
export const MENSAJE_ELIMINAR_MOVIMIENTO =
  "No se ha podido eliminar el movimiento. Inténtalo de nuevo.";

function timestampDe(ms: number | null): Timestamp | null {
  return ms === null ? null : Timestamp.fromMillis(ms);
}

function documentoMovimiento(
  negocioId: string,
  movimiento: Movimiento,
): Record<string, unknown> {
  return {
    idMovimiento: movimiento.idMovimiento,
    negocioId,
    idCliente: movimiento.idCliente,
    nombreCliente: movimiento.nombreCliente,
    apellidosCliente: movimiento.apellidosCliente,
    dniCliente: movimiento.dniCliente,
    servicios: movimiento.servicios,
    fechaInicio: Timestamp.fromMillis(movimiento.fechaInicio),
    fechaFin: Timestamp.fromMillis(movimiento.fechaFin),
    fechaRegistro: Timestamp.fromMillis(movimiento.fechaRegistro),
    precioFinal: movimiento.precioFinal,
    estado: movimiento.estado,
    fechaPago: timestampDe(movimiento.fechaPago),
    metodoPago: movimiento.metodoPago,
    observaciones: movimiento.observaciones,
  };
}

export async function recalcularResumenEconomicoCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<void> {
  try {
    const [movimientosSnap, clienteSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "movimientos"),
          where("negocioId", "==", negocioId),
        ),
      ),
      getDoc(doc(db, "clientes", String(clienteId))),
    ]);
    if (!clienteSnap.exists()) {
      return;
    }
    const cliente = normalizarClienteDocumento(
      clienteSnap.id,
      clienteSnap.data() as Record<string, unknown> | undefined,
      negocioId,
      null,
    );
    if (!cliente) {
      return;
    }
    const movimientos: Movimiento[] = [];
    for (const documento of movimientosSnap.docs) {
      const movimiento = normalizarMovimientoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (movimiento && movimiento.idCliente === clienteId) {
        movimientos.push(movimiento);
      }
    }
    const resumen = calcularResumenEconomicoCliente(movimientos, cliente);
    await updateDoc(doc(db, "clientes", String(clienteId)), {
      moroso: resumen.moroso,
      deuda: resumen.deuda,
      fechaEntradaMorosidad: timestampDe(
        resumen.fechaEntradaMorosidad,
      ),
      fechaInicioActual: timestampDe(resumen.fechaInicioActual),
      fechaFinActual: timestampDe(resumen.fechaFinActual),
    });
  } catch {
    // El movimiento ya está guardado; el resumen se reintenta con la próxima mutación.
  }
}

export interface ResultadoReconciliacionEconomica {
  ok: boolean;
  actualizaciones: Record<number, ResumenEconomicoCliente>;
}

/**
 * Recalcula el resumen económico remoto de los clientes cuya copia guardada
 * está desfasada respecto a sus movimientos actuales (por ejemplo tras un
 * cambio de regla o ediciones desde otro dispositivo). Solo escribe los que
 * cambian y es best-effort.
 */
export async function reconciliarResumenesEconomicosClientes(
  db: Firestore,
  negocioId: string,
  clientes: Cliente[],
): Promise<ResultadoReconciliacionEconomica> {
  const actualizaciones: Record<number, ResumenEconomicoCliente> = {};
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_MOVIMIENTOS),
        where("negocioId", "==", negocioId),
      ),
    );
    const movimientos: Movimiento[] = [];
    for (const documento of instantanea.docs) {
      const movimiento = normalizarMovimientoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (movimiento) {
        movimientos.push(movimiento);
      }
    }
    const porCliente = new Map<number, Movimiento[]>();
    for (const movimiento of movimientos) {
      const lista = porCliente.get(movimiento.idCliente) ?? [];
      lista.push(movimiento);
      porCliente.set(movimiento.idCliente, lista);
    }
    const ahora = Date.now();
    for (const cliente of clientes) {
      const resumen = calcularResumenEconomicoCliente(
        porCliente.get(cliente.idCliente) ?? [],
        cliente,
        ahora,
      );
      const cambia =
        resumen.moroso !== cliente.moroso ||
        resumen.deuda !== cliente.deuda ||
        resumen.fechaEntradaMorosidad !==
          cliente.fechaEntradaMorosidad ||
        resumen.fechaInicioActual !== cliente.fechaInicioActual ||
        resumen.fechaFinActual !== cliente.fechaFinActual;
      if (!cambia) {
        continue;
      }
      await updateDoc(
        doc(db, "clientes", String(cliente.idCliente)),
        {
          moroso: resumen.moroso,
          deuda: resumen.deuda,
          fechaEntradaMorosidad: timestampDe(
            resumen.fechaEntradaMorosidad,
          ),
          fechaInicioActual: timestampDe(resumen.fechaInicioActual),
          fechaFinActual: timestampDe(resumen.fechaFinActual),
        },
      );
      actualizaciones[cliente.idCliente] = resumen;
    }
    return { ok: true, actualizaciones };
  } catch {
    return { ok: false, actualizaciones };
  }
}

export async function crearMovimiento(
  db: Firestore,
  negocioId: string,
  cliente: Cliente,
  datos: DatosMovimiento,
): Promise<ResultadoMovimiento> {
  const errores = validarDatosMovimiento(datos);
  const primerError =
    errores.cliente ??
    errores.servicios ??
    errores.fechaInicio ??
    errores.fechaFin ??
    errores.precioFinal ??
    errores.pago ??
    null;
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const limpios = normalizarDatosMovimiento({
    ...datos,
    idCliente: cliente.idCliente,
  });
  const ahora = Date.now();
  const idMovimiento = generarIdMovimiento();
  const movimiento: Movimiento = {
    idMovimiento,
    negocioId,
    idCliente: cliente.idCliente,
    nombreCliente: cliente.nombre,
    apellidosCliente: cliente.apellidos,
    dniCliente: cliente.dni,
    servicios: limpios.servicios,
    fechaInicio: limpios.fechaInicio,
    fechaFin: limpios.fechaFin,
    fechaRegistro: ahora,
    precioFinal: limpios.precioFinal,
    estado: limpios.estado,
    fechaPago: limpios.fechaPago,
    metodoPago: limpios.metodoPago,
    observaciones: limpios.observaciones,
  };
  try {
    await setDoc(
      doc(db, "movimientos", String(idMovimiento)),
      documentoMovimiento(negocioId, movimiento),
    );
    await recalcularResumenEconomicoCliente(
      db,
      negocioId,
      cliente.idCliente,
    );
    return { ok: true, movimiento };
  } catch (error) {
    return { ok: false, mensaje: mensajeGuardarMovimiento(error) };
  }
}

export async function actualizarMovimiento(
  db: Firestore,
  negocioId: string,
  original: Movimiento,
  datos: DatosMovimiento,
): Promise<ResultadoMovimiento> {
  const errores = validarDatosMovimiento(datos);
  const primerError =
    errores.cliente ??
    errores.servicios ??
    errores.fechaInicio ??
    errores.fechaFin ??
    errores.precioFinal ??
    errores.pago ??
    null;
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const limpios = normalizarDatosMovimiento({
    ...datos,
    idCliente: original.idCliente,
  });
  const actualizado: Movimiento = {
    ...original,
    servicios: limpios.servicios,
    fechaInicio: limpios.fechaInicio,
    fechaFin: limpios.fechaFin,
    precioFinal: limpios.precioFinal,
    estado: limpios.estado,
    fechaPago: limpios.fechaPago,
    metodoPago: limpios.metodoPago,
    observaciones: limpios.observaciones,
  };
  try {
    await updateDoc(
      doc(db, "movimientos", String(original.idMovimiento)),
      {
        servicios: actualizado.servicios,
        fechaInicio: Timestamp.fromMillis(actualizado.fechaInicio),
        fechaFin: Timestamp.fromMillis(actualizado.fechaFin),
        precioFinal: actualizado.precioFinal,
        estado: actualizado.estado,
        fechaPago: timestampDe(actualizado.fechaPago),
        metodoPago: actualizado.metodoPago,
        observaciones: actualizado.observaciones,
      },
    );
    await recalcularResumenEconomicoCliente(
      db,
      negocioId,
      original.idCliente,
    );
    return { ok: true, movimiento: actualizado };
  } catch (error) {
    return { ok: false, mensaje: mensajeGuardarMovimiento(error) };
  }
}

export async function eliminarMovimiento(
  db: Firestore,
  negocioId: string,
  movimiento: Movimiento,
): Promise<ResultadoOperacionMovimiento> {
  try {
    const lote = writeBatch(db);
    lote.delete(
      doc(db, "movimientos", String(movimiento.idMovimiento)),
    );
    lote.set(
      doc(
        db,
        "movimientos_eliminados",
        String(movimiento.idMovimiento),
      ),
      {
        negocioId,
        idMovimiento: movimiento.idMovimiento,
        fechaEliminacion: Timestamp.now(),
      },
    );
    await lote.commit();
    await recalcularResumenEconomicoCliente(
      db,
      negocioId,
      movimiento.idCliente,
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje:
        codigoDeError(error) === "permission-denied"
          ? MENSAJE_PERMISOS_MOVIMIENTOS
          : MENSAJE_ELIMINAR_MOVIMIENTO,
    };
  }
}

export async function listarMovimientos(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaMovimientos> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_MOVIMIENTOS),
        where("negocioId", "==", negocioId),
      ),
    );
    const movimientos: Movimiento[] = [];
    for (const documento of instantanea.docs) {
      const movimiento = normalizarMovimientoDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (movimiento) {
        movimientos.push(movimiento);
      }
    }
    movimientos.sort(compararMovimientosDescendente);
    return { ok: true, movimientos };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error) };
  }
}
