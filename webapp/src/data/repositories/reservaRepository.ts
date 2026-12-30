import type { Firestore } from "firebase/firestore";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  compararClientes,
  type Cliente,
} from "../models/cliente";
import {
  normalizarReservaDocumento,
  type Reserva,
  type ReservaCliente,
} from "../models/reserva";
import { normalizarClienteDocumento } from "./clienteRepository";

export interface ResultadoOperacionReserva {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoListaReservas extends ResultadoOperacionReserva {
  reservas?: ReservaCliente[];
}

const COLECCION_RESERVAS = "reservas";
const COLECCION_CLIENTES = "clientes";

export const MENSAJE_PERMISOS_RESERVAS =
  "No tienes permisos para consultar las reservas.";
export const MENSAJE_CONEXION_RESERVAS =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_RESERVAS =
  "No se han podido cargar las reservas. Inténtalo de nuevo.";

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
    return MENSAJE_PERMISOS_RESERVAS;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_RESERVAS;
  }
  return MENSAJE_CARGA_RESERVAS;
}

export interface ResultadoListaReservasNegocio
  extends ResultadoOperacionReserva {
  reservas?: Reserva[];
}

export async function listarReservasNegocio(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaReservasNegocio> {
  try {
    const instantanea = await getDocs(
      query(
        collection(db, COLECCION_RESERVAS),
        where("negocioId", "==", negocioId),
      ),
    );
    const reservas: Reserva[] = [];
    for (const documento of instantanea.docs) {
      const reserva = normalizarReservaDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
      );
      if (reserva) {
        reservas.push(reserva);
      }
    }
    reservas.sort(
      (a, b) =>
        (b.fechaReserva ?? 0) - (a.fechaReserva ?? 0) ||
        a.idReserva.localeCompare(b.idReserva),
    );
    return { ok: true, reservas };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error),
    };
  }
}

export async function listarReservasSesion(
  db: Firestore,
  negocioId: string,
  idSesion: number,
): Promise<ResultadoListaReservas> {
  try {
    const reservasSnap = await getDocs(
      query(
        collection(db, COLECCION_RESERVAS),
        where("negocioId", "==", negocioId),
        where("sesionId", "==", idSesion),
      ),
    );

    const reservas: Reserva[] = [];
    for (const documento of reservasSnap.docs) {
      const reserva = normalizarReservaDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
        idSesion,
      );
      if (reserva) {
        reservas.push(reserva);
      }
    }

    const idsClientes = [
      ...new Set(reservas.map((reserva) => reserva.clienteId)),
    ];
    const clientes = new Map<number, Cliente>();
    await Promise.all(
      idsClientes.map(async (clienteId) => {
        const clienteSnap = await getDoc(
          doc(db, COLECCION_CLIENTES, String(clienteId)),
        );
        if (!clienteSnap.exists()) {
          return;
        }
        const cliente = normalizarClienteDocumento(
          clienteSnap.id,
          clienteSnap.data() as Record<string, unknown> | undefined,
          negocioId,
          null,
        );
        if (cliente) {
          clientes.set(clienteId, cliente);
        }
      }),
    );

    const detalle: ReservaCliente[] = [];
    for (const reserva of reservas) {
      const cliente = clientes.get(reserva.clienteId);
      if (cliente) {
        detalle.push({ ...reserva, cliente });
      }
    }
    detalle.sort(
      (a, b) =>
        compararClientes(a.cliente, b.cliente, false) ||
        a.idReserva.localeCompare(b.idReserva),
    );
    return { ok: true, reservas: detalle };
  } catch (error) {
    return { ok: false, mensaje: mensajeFirestore(error) };
  }
}
