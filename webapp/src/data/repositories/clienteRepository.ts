import type {
  DocumentReference,
  Firestore,
} from "firebase/firestore";
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  esEstadoCliente,
  normalizarDatosCliente,
  normalizarDni,
  validarDatosCliente,
  type Cliente,
  type DatosCliente,
  type ErroresCliente,
} from "../models/cliente";
import { formatearFechaLocal } from "../models/fecha";

export interface ResultadoOperacionCliente {
  ok: boolean;
  mensaje?: string;
}

export interface ResultadoCliente extends ResultadoOperacionCliente {
  cliente?: Cliente;
}

export interface ResultadoListaClientes extends ResultadoOperacionCliente {
  clientes?: Cliente[];
}

const COLECCION_CLIENTES = "clientes";
const COLECCION_PRIVADOS = "clientes_privados";
const COLECCION_INDICES = "indices_clientes";
const COLECCION_RESERVAS = "reservas";
const COLECCION_SESIONES = "sesiones";
const COLECCION_NOTIFICACIONES = "notificaciones";
const COLECCION_BUZON = "notificaciones_por_destinatario";
const COLECCION_CONFIG_NOTIFICACIONES = "configuracion_notificaciones";
const SUBCOLECCION_AGENDA = "agenda";

export const ID_CLIENTE_MIN = 1_000_000_000;
export const ID_CLIENTE_MAX = 2_000_000_000;
const MAX_INTENTOS_ID = 3;
const MAX_INTENTOS_ACTUALIZAR = 3;

export const MENSAJE_PERMISOS_CLIENTES =
  "No tienes permisos para gestionar los clientes.";
export const MENSAJE_CONEXION_CLIENTES =
  "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
export const MENSAJE_CARGA_CLIENTES =
  "No se han podido cargar los clientes. Inténtalo de nuevo.";
export const MENSAJE_CLIENTE_NO_ENCONTRADO =
  "No se ha encontrado el cliente.";
export const MENSAJE_CLIENTE_INVALIDO =
  "Los datos del cliente no son válidos. Contacta con soporte.";
export const MENSAJE_DNI_DUPLICADO = "El DNI ya está registrado.";
export const MENSAJE_CREAR_CLIENTE =
  "No se ha podido crear el cliente. Inténtalo de nuevo.";
export const MENSAJE_ACTUALIZAR_CLIENTE =
  "No se han podido guardar los cambios del cliente. Inténtalo de nuevo.";
export const MENSAJE_ESTADO_CLIENTE =
  "No se ha podido cambiar el estado del cliente. Inténtalo de nuevo.";
export const MENSAJE_BAJA_CLIENTE =
  "No se ha podido dar de baja al cliente. Inténtalo de nuevo.";
export const MENSAJE_FOTO_CLIENTE =
  "No se ha podido guardar la foto del cliente. Inténtalo de nuevo.";

function codigoDeError(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const codigo = (error as { code?: unknown }).code;
  return typeof codigo === "string" ? codigo : null;
}

function mensajeFirestore(error: unknown, mensajeGenerico: string): string {
  const codigo = codigoDeError(error);
  if (codigo === "permission-denied") {
    return MENSAJE_PERMISOS_CLIENTES;
  }
  if (codigo === "unavailable" || codigo === "deadline-exceeded") {
    return MENSAJE_CONEXION_CLIENTES;
  }
  return mensajeGenerico;
}

function primerErrorCliente(errores: ErroresCliente): string | null {
  return (
    errores.nombre ??
    errores.apellidos ??
    errores.dni ??
    errores.telefono ??
    errores.email ??
    errores.fechaNacimiento ??
    null
  );
}

function fechaAMilisegundos(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  if (typeof valor !== "object" || valor === null) {
    return null;
  }
  const candidato = valor as {
    toMillis?: unknown;
    seconds?: unknown;
    nanoseconds?: unknown;
  };
  if (typeof candidato.toMillis === "function") {
    const ms = (candidato.toMillis as () => unknown)();
    if (typeof ms === "number" && Number.isFinite(ms)) {
      return ms;
    }
  }
  if (typeof candidato.seconds === "number") {
    const nanos =
      typeof candidato.nanoseconds === "number"
        ? candidato.nanoseconds
        : 0;
    return candidato.seconds * 1000 + Math.floor(nanos / 1_000_000);
  }
  return null;
}

function timestampDe(ms: number | null): Timestamp | null {
  return ms === null ? null : Timestamp.fromMillis(ms);
}

export function indiceClienteId(negocioId: string, dni: string): string {
  return `${negocioId}_${normalizarDni(dni)}`;
}

export function generarIdCliente(): number {
  return (
    ID_CLIENTE_MIN +
    Math.floor(Math.random() * (ID_CLIENTE_MAX - ID_CLIENTE_MIN))
  );
}

export function normalizarClienteDocumento(
  idDocumento: string,
  datos: Record<string, unknown> | undefined,
  negocioId: string,
  observaciones: string | null,
): Cliente | null {
  if (!datos || datos.negocioId !== negocioId) {
    return null;
  }
  const idDocumentoNumero = Number(idDocumento);
  const idCliente =
    Number.isInteger(idDocumentoNumero) && idDocumentoNumero > 0
      ? idDocumentoNumero
      : typeof datos.idCliente === "number" &&
          Number.isInteger(datos.idCliente) &&
          datos.idCliente > 0
        ? datos.idCliente
        : null;
  if (idCliente === null) {
    return null;
  }
  const estado = esEstadoCliente(datos.estado)
    ? datos.estado
    : "REGISTRADO";
  const servicios = Array.isArray(datos.serviciosContratados)
    ? [
        ...new Set(
          datos.serviciosContratados.filter(
            (valor): valor is number =>
              typeof valor === "number" && Number.isInteger(valor),
          ),
        ),
      ].sort((a, b) => a - b)
    : [];
  const deuda =
    typeof datos.deuda === "number" &&
    Number.isFinite(datos.deuda) &&
    datos.deuda >= 0
      ? datos.deuda
      : 0;

  return {
    idCliente,
    negocioId,
    firebaseUid:
      typeof datos.firebaseUid === "string" ? datos.firebaseUid : null,
    nombre: typeof datos.nombre === "string" ? datos.nombre : "",
    apellidos: typeof datos.apellidos === "string" ? datos.apellidos : "",
    dni: typeof datos.dni === "string" ? datos.dni : "",
    telefono: typeof datos.telefono === "string" ? datos.telefono : "",
    email: typeof datos.email === "string" ? datos.email : "",
    foto: typeof datos.foto === "string" ? datos.foto : "",
    fechaNacimiento: fechaAMilisegundos(datos.fechaNacimiento),
    fechaRegistro: fechaAMilisegundos(datos.fechaRegistro),
    fechaAlta: fechaAMilisegundos(datos.fechaAlta),
    fechaBaja: fechaAMilisegundos(datos.fechaBaja),
    estado,
    serviciosContratados: servicios,
    moroso: datos.moroso === true,
    deuda,
    fechaEntradaMorosidad: fechaAMilisegundos(
      datos.fechaEntradaMorosidad,
    ),
    exentoMorosidad: datos.exentoMorosidad === true,
    fechaInicioActual: fechaAMilisegundos(datos.fechaInicioActual),
    fechaFinActual: fechaAMilisegundos(datos.fechaFinActual),
    observaciones,
  };
}

export async function listarClientes(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoListaClientes> {
  try {
    const [clientesSnap, privadosSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, COLECCION_CLIENTES),
          where("negocioId", "==", negocioId),
        ),
      ),
      getDocs(
        query(
          collection(db, COLECCION_PRIVADOS),
          where("negocioId", "==", negocioId),
        ),
      ).catch(() => null),
    ]);

    const observacionesPorId = new Map<string, string>();
    if (privadosSnap) {
      for (const documento of privadosSnap.docs) {
        const datos = documento.data() as
          | Record<string, unknown>
          | undefined;
        if (typeof datos?.observaciones === "string") {
          observacionesPorId.set(documento.id, datos.observaciones);
        }
      }
    }

    const clientes: Cliente[] = [];
    for (const documento of clientesSnap.docs) {
      const cliente = normalizarClienteDocumento(
        documento.id,
        documento.data() as Record<string, unknown> | undefined,
        negocioId,
        observacionesPorId.get(documento.id) ?? null,
      );
      if (cliente) {
        clientes.push(cliente);
      }
    }
    return { ok: true, clientes };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CARGA_CLIENTES),
    };
  }
}

export async function obtenerCliente(
  db: Firestore,
  negocioId: string,
  idCliente: number,
): Promise<ResultadoCliente> {
  try {
    const clienteSnap = await getDoc(
      doc(db, COLECCION_CLIENTES, String(idCliente)),
    );
    if (!clienteSnap.exists()) {
      return { ok: false, mensaje: MENSAJE_CLIENTE_NO_ENCONTRADO };
    }
    let observaciones: string | null = null;
    try {
      const privadoSnap = await getDoc(
        doc(db, COLECCION_PRIVADOS, String(idCliente)),
      );
      if (privadoSnap.exists()) {
        const datosPrivados = privadoSnap.data() as
          | Record<string, unknown>
          | undefined;
        if (typeof datosPrivados?.observaciones === "string") {
          observaciones = datosPrivados.observaciones;
        }
      }
    } catch {
      // Las fichas creadas por VÍA 2 pueden no tener documento privado.
    }
    const cliente = normalizarClienteDocumento(
      clienteSnap.id,
      clienteSnap.data() as Record<string, unknown> | undefined,
      negocioId,
      observaciones,
    );
    if (!cliente) {
      return { ok: false, mensaje: MENSAJE_CLIENTE_INVALIDO };
    }
    return { ok: true, cliente };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_CLIENTE_NO_ENCONTRADO),
    };
  }
}

export async function crearCliente(
  db: Firestore,
  negocioId: string,
  datos: DatosCliente,
): Promise<ResultadoCliente> {
  const errores = validarDatosCliente(datos);
  const primerError = primerErrorCliente(errores);
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const datosLimpios = normalizarDatosCliente(datos);

  for (let intento = 0; intento < MAX_INTENTOS_ID; intento += 1) {
    const idCliente = generarIdCliente();
    const ahoraMs = Date.now();
    const clienteRef = doc(db, COLECCION_CLIENTES, String(idCliente));
    const indiceRef = doc(
      db,
      COLECCION_INDICES,
      indiceClienteId(negocioId, datosLimpios.dni),
    );
    const privadoRef = doc(db, COLECCION_PRIVADOS, String(idCliente));
    try {
      const estado = await runTransaction(db, async (transaccion) => {
        const indiceSnap = await transaccion.get(indiceRef);
        if (indiceSnap.exists()) {
          return "dni-duplicado";
        }
        transaccion.set(clienteRef, {
          idCliente,
          negocioId,
          firebaseUid: null,
          nombre: datosLimpios.nombre,
          apellidos: datosLimpios.apellidos,
          dni: datosLimpios.dni,
          telefono: datosLimpios.telefono,
          email: datosLimpios.email,
          foto: "",
          fechaNacimiento: timestampDe(datosLimpios.fechaNacimiento),
          fechaRegistro: Timestamp.fromMillis(ahoraMs),
          fechaAlta: Timestamp.fromMillis(ahoraMs),
          fechaBaja: null,
          estado: "ACTIVO",
          serviciosContratados: datosLimpios.serviciosContratados,
          fechaInicioActual: null,
          fechaFinActual: null,
        });
        transaccion.set(indiceRef, {
          negocioId,
          dni: datosLimpios.dni,
          clienteId: idCliente,
        });
        transaccion.set(privadoRef, {
          negocioId,
          observaciones: datosLimpios.observaciones,
        });
        return "creado";
      });

      if (estado === "dni-duplicado") {
        return { ok: false, mensaje: MENSAJE_DNI_DUPLICADO };
      }
      if (estado === "creado") {
        return {
          ok: true,
          cliente: {
            idCliente,
            negocioId,
            firebaseUid: null,
            nombre: datosLimpios.nombre,
            apellidos: datosLimpios.apellidos,
            dni: datosLimpios.dni,
            telefono: datosLimpios.telefono,
            email: datosLimpios.email,
            foto: "",
            fechaNacimiento: datosLimpios.fechaNacimiento,
            fechaRegistro: ahoraMs,
            fechaAlta: ahoraMs,
            fechaBaja: null,
            estado: "ACTIVO",
            serviciosContratados: datosLimpios.serviciosContratados,
            moroso: false,
            deuda: 0,
            fechaEntradaMorosidad: null,
            exentoMorosidad: false,
            fechaInicioActual: null,
            fechaFinActual: null,
            observaciones: datosLimpios.observaciones,
          },
        };
      }
    } catch (error) {
      const codigo = codigoDeError(error);
      if (
        codigo === "permission-denied" ||
        codigo === "aborted"
      ) {
        continue;
      }
      return {
        ok: false,
        mensaje: mensajeFirestore(error, MENSAJE_CREAR_CLIENTE),
      };
    }
  }

  return { ok: false, mensaje: MENSAJE_CREAR_CLIENTE };
}

export async function actualizarExentoMorosidadCliente(
  db: Firestore,
  cliente: Cliente,
  exentoMorosidad: boolean,
): Promise<{ ok: boolean; mensaje?: string }> {
  try {
    await updateDoc(doc(db, COLECCION_CLIENTES, String(cliente.idCliente)), {
      exentoMorosidad,
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(
        error,
        "No se ha podido actualizar la exención de morosidad.",
      ),
    };
  }
}

export async function actualizarCliente(
  db: Firestore,
  negocioId: string,
  clienteOriginal: Cliente,
  datos: DatosCliente,
): Promise<ResultadoCliente> {
  const errores = validarDatosCliente(datos);
  const primerError = primerErrorCliente(errores);
  if (primerError) {
    return { ok: false, mensaje: primerError };
  }
  const datosLimpios = normalizarDatosCliente(datos);
  const idCliente = clienteOriginal.idCliente;
  const clienteRef = doc(db, COLECCION_CLIENTES, String(idCliente));
  const privadoRef = doc(db, COLECCION_PRIVADOS, String(idCliente));
  const indiceNuevoRef = doc(
    db,
    COLECCION_INDICES,
    indiceClienteId(negocioId, datosLimpios.dni),
  );

  for (
    let intento = 0;
    intento < MAX_INTENTOS_ACTUALIZAR;
    intento += 1
  ) {
    try {
      const estado = await runTransaction(db, async (transaccion) => {
        const clienteSnap = await transaccion.get(clienteRef);
        if (!clienteSnap.exists()) {
          return "no-existe";
        }
        const datosActuales = clienteSnap.data() as
          | Record<string, unknown>
          | undefined;
        if (!datosActuales || datosActuales.negocioId !== negocioId) {
          return "ajeno";
        }
        const dniActual =
          typeof datosActuales.dni === "string"
            ? normalizarDni(datosActuales.dni)
            : "";
        const cambiaDni = datosLimpios.dni !== dniActual;

        let indiceAnteriorRef: DocumentReference | null = null;
        let indiceAnteriorExiste = false;
        if (cambiaDni) {
          const nuevoSnap = await transaccion.get(indiceNuevoRef);
          if (nuevoSnap.exists()) {
            return "dni-duplicado";
          }
          if (dniActual !== "") {
            indiceAnteriorRef = doc(
              db,
              COLECCION_INDICES,
              indiceClienteId(negocioId, dniActual),
            );
            const anteriorSnap =
              await transaccion.get(indiceAnteriorRef);
            indiceAnteriorExiste = anteriorSnap.exists();
          }
        }

        transaccion.update(clienteRef, {
          nombre: datosLimpios.nombre,
          apellidos: datosLimpios.apellidos,
          dni: datosLimpios.dni,
          telefono: datosLimpios.telefono,
          email: datosLimpios.email,
          fechaNacimiento: timestampDe(datosLimpios.fechaNacimiento),
          serviciosContratados: datosLimpios.serviciosContratados,
        });
        transaccion.set(privadoRef, {
          negocioId,
          observaciones: datosLimpios.observaciones,
        });
        if (cambiaDni) {
          if (indiceAnteriorExiste && indiceAnteriorRef) {
            transaccion.delete(indiceAnteriorRef);
          }
          transaccion.set(indiceNuevoRef, {
            negocioId,
            dni: datosLimpios.dni,
            clienteId: idCliente,
          });
        }
        return "actualizado";
      });

      if (estado === "dni-duplicado") {
        return { ok: false, mensaje: MENSAJE_DNI_DUPLICADO };
      }
      if (estado === "no-existe") {
        return { ok: false, mensaje: MENSAJE_CLIENTE_NO_ENCONTRADO };
      }
      if (estado === "ajeno") {
        return { ok: false, mensaje: MENSAJE_PERMISOS_CLIENTES };
      }
      if (estado === "actualizado") {
        return {
          ok: true,
          cliente: {
            ...clienteOriginal,
            nombre: datosLimpios.nombre,
            apellidos: datosLimpios.apellidos,
            dni: datosLimpios.dni,
            telefono: datosLimpios.telefono,
            email: datosLimpios.email,
            fechaNacimiento: datosLimpios.fechaNacimiento,
            serviciosContratados: datosLimpios.serviciosContratados,
            observaciones: datosLimpios.observaciones,
          },
        };
      }
    } catch (error) {
      if (codigoDeError(error) === "aborted") {
        continue;
      }
      return {
        ok: false,
        mensaje: mensajeFirestore(error, MENSAJE_ACTUALIZAR_CLIENTE),
      };
    }
  }

  return { ok: false, mensaje: MENSAJE_ACTUALIZAR_CLIENTE };
}

async function actualizarEstadoCliente(
  db: Firestore,
  idCliente: number,
  cambios: Record<string, unknown>,
): Promise<ResultadoOperacionCliente> {
  try {
    await updateDoc(
      doc(db, COLECCION_CLIENTES, String(idCliente)),
      cambios,
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_ESTADO_CLIENTE),
    };
  }
}

export async function actualizarFotoCliente(
  db: Firestore,
  idCliente: number,
  foto: string,
): Promise<ResultadoOperacionCliente> {
  try {
    await updateDoc(doc(db, COLECCION_CLIENTES, String(idCliente)), {
      foto,
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_FOTO_CLIENTE),
    };
  }
}

export async function activarCliente(
  db: Firestore,
  cliente: Cliente,
): Promise<ResultadoOperacionCliente> {
  return actualizarEstadoCliente(db, cliente.idCliente, {
    estado: "ACTIVO",
    fechaAlta: Timestamp.now(),
  });
}

export async function archivarCliente(
  db: Firestore,
  cliente: Cliente,
): Promise<ResultadoOperacionCliente> {
  return actualizarEstadoCliente(db, cliente.idCliente, {
    estado: "ARCHIVADO",
  });
}

export async function restaurarCliente(
  db: Firestore,
  cliente: Cliente,
): Promise<ResultadoOperacionCliente> {
  return actualizarEstadoCliente(db, cliente.idCliente, {
    estado: "ACTIVO",
  });
}

function horaEnMinutos(hora: string): number {
  const coincidencia = /^(\d{2}):(\d{2})$/.exec(hora.trim());
  if (!coincidencia) {
    return 0;
  }
  return Number(coincidencia[1]) * 60 + Number(coincidencia[2]);
}

export async function darDeBajaCliente(
  db: Firestore,
  negocioId: string,
  cliente: Cliente,
  fechaBajaMs: number,
): Promise<ResultadoOperacionCliente> {
  try {
    await updateDoc(
      doc(db, COLECCION_CLIENTES, String(cliente.idCliente)),
      {
        estado: "BAJA",
        fechaBaja: Timestamp.fromMillis(fechaBajaMs),
      },
    );
  } catch (error) {
    return {
      ok: false,
      mensaje: mensajeFirestore(error, MENSAJE_BAJA_CLIENTE),
    };
  }

  await aplicarConsecuenciasBajaCliente(
    db,
    negocioId,
    cliente,
    fechaBajaMs,
  );

  return { ok: true };
}

export async function aplicarConsecuenciasBajaCliente(
  db: Firestore,
  negocioId: string,
  cliente: Pick<Cliente, "idCliente" | "firebaseUid">,
  fechaBajaMs: number,
): Promise<void> {
  try {
    await cancelarReservasFuturasCliente(
      db,
      negocioId,
      cliente.idCliente,
    );
  } catch {
    // La baja de la ficha ya está aplicada; la cancelación es best-effort.
  }

  try {
    await crearBajaConfirmadaSiProcede(
      db,
      negocioId,
      cliente,
      fechaBajaMs,
    );
  } catch {
    // La notificación no revierte la baja.
  }
}

async function cancelarReservasFuturasCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
): Promise<void> {
  const reservasSnap = await getDocs(
    query(
      collection(db, COLECCION_RESERVAS),
      where("negocioId", "==", negocioId),
      where("clienteId", "==", clienteId),
    ),
  );
  const ahora = Date.now();
  for (const reservaDoc of reservasSnap.docs) {
    try {
      const datosReserva = reservaDoc.data() as
        | Record<string, unknown>
        | undefined;
      const sesionId = datosReserva?.sesionId;
      if (typeof sesionId !== "number" || !Number.isInteger(sesionId)) {
        continue;
      }
      const sesionSnap = await getDoc(
        doc(db, COLECCION_SESIONES, String(sesionId)),
      );
      if (!sesionSnap.exists()) {
        continue;
      }
      const datosSesion = sesionSnap.data() as
        | Record<string, unknown>
        | undefined;
      const fecha = datosSesion?.fecha;
      const hora = datosSesion?.hora;
      const duracion = datosSesion?.duracionMinutos;
      if (
        typeof fecha !== "number" ||
        typeof hora !== "string" ||
        typeof duracion !== "number"
      ) {
        continue;
      }
      const fin =
        fecha +
        horaEnMinutos(hora) * 60_000 +
        duracion * 60_000;
      if (fin <= ahora) {
        continue;
      }
      await cancelarReservaCliente(
        db,
        negocioId,
        clienteId,
        sesionId,
        reservaDoc.ref,
      );
    } catch {
      continue;
    }
  }
}

async function cancelarReservaCliente(
  db: Firestore,
  negocioId: string,
  clienteId: number,
  sesionId: number,
  reservaRef: DocumentReference,
): Promise<void> {
  await runTransaction(db, async (transaccion) => {
    const reservaSnap = await transaccion.get(reservaRef);
    const sesionRef = doc(db, COLECCION_SESIONES, String(sesionId));
    const sesionSnap = await transaccion.get(sesionRef);
    if (!reservaSnap.exists() || !sesionSnap.exists()) {
      return;
    }
    const datosSesion = sesionSnap.data() as
      | Record<string, unknown>
      | undefined;
    if (!datosSesion) {
      return;
    }
    const plazas =
      typeof datosSesion.plazasDisponibles === "number"
        ? datosSesion.plazasDisponibles
        : 0;
    const capacidad =
      typeof datosSesion.capacidad === "number"
        ? datosSesion.capacidad
        : plazas;
    if (plazas >= capacidad) {
      return;
    }

    const fecha =
      typeof datosSesion.fecha === "number" ? datosSesion.fecha : null;
    let agendaRef: DocumentReference | null = null;
    let agendaExiste = false;
    let agendaRestante: Record<string, unknown> = {};
    let agendaQuedaVacia = false;
    if (fecha !== null) {
      agendaRef = doc(
        db,
        COLECCION_CLIENTES,
        String(clienteId),
        SUBCOLECCION_AGENDA,
        String(fecha),
      );
      const agendaSnap = await transaccion.get(agendaRef);
      agendaExiste = agendaSnap.exists();
      if (agendaExiste) {
        const datosAgenda = agendaSnap.data() as
          | Record<string, unknown>
          | undefined;
        const sesiones =
          datosAgenda &&
          typeof datosAgenda.sesiones === "object" &&
          datosAgenda.sesiones !== null
            ? (datosAgenda.sesiones as Record<string, unknown>)
            : {};
        const restantes = { ...sesiones };
        delete restantes[String(sesionId)];
        agendaRestante = restantes;
        agendaQuedaVacia = Object.keys(restantes).length === 0;
      }
    }

    transaccion.delete(reservaRef);
    transaccion.update(sesionRef, {
      plazasDisponibles: plazas + 1,
      [`asistentes.${clienteId}`]: deleteField(),
    });
    if (fecha !== null && agendaRef && agendaExiste) {
      if (agendaQuedaVacia) {
        transaccion.delete(agendaRef);
      } else {
        transaccion.set(agendaRef, {
          negocioId,
          fecha,
          sesiones: agendaRestante,
        });
      }
    }
  });
}

async function crearBajaConfirmadaSiProcede(
  db: Firestore,
  negocioId: string,
  cliente: Pick<Cliente, "idCliente" | "firebaseUid">,
  fechaBajaMs: number,
): Promise<void> {
  const firebaseUid = cliente.firebaseUid?.trim() ?? "";
  if (firebaseUid === "") {
    return;
  }

  const configSnap = await getDoc(
    doc(db, COLECCION_CONFIG_NOTIFICACIONES, negocioId),
  );
  if (configSnap.exists()) {
    const config = configSnap.data() as
      | Record<string, unknown>
      | undefined;
    const bajaConfirmada = config?.bajaConfirmada;
    if (
      typeof bajaConfirmada === "object" &&
      bajaConfirmada !== null &&
      "activa" in bajaConfirmada &&
      (bajaConfirmada as Record<string, unknown>).activa === false
    ) {
      return;
    }
  }

  const notificacionId = `baja_confirmada_${cliente.idCliente}_${fechaBajaMs}`;
  const notificacionRef = doc(
    db,
    COLECCION_NOTIFICACIONES,
    notificacionId,
  );
  try {
    const existente = await getDoc(notificacionRef);
    if (existente.exists()) {
      return;
    }
  } catch {
    // Las Rules pueden denegar el get de un documento que aún no existe.
  }

  const titulo = "Baja confirmada";
  const mensaje = `Tu baja se ha realizado con fecha ${formatearFechaLocal(fechaBajaMs)}.`;
  const ahora = Timestamp.now();
  const buzonRef = doc(
    db,
    COLECCION_BUZON,
    `${cliente.idCliente}_${notificacionId}`,
  );
  const lote = writeBatch(db);
  lote.set(notificacionRef, {
    negocioId,
    titulo,
    mensaje,
    tipo: "BAJA_CONFIRMADA",
    origen: "PRECONFIGURADA",
    modoDestino: "INDIVIDUAL",
    idsClientes: [cliente.idCliente],
    clienteId: cliente.idCliente,
    fechaCreacion: ahora,
    programada: false,
    estado: "PENDIENTE",
  });
  lote.set(buzonRef, {
    negocioId,
    notificacionId,
    clienteId: cliente.idCliente,
    firebaseUid,
    titulo,
    mensaje,
    tipo: "BAJA_CONFIRMADA",
    origen: "PRECONFIGURADA",
    fechaEnvio: ahora,
    leida: false,
  });
  await lote.commit();
}
