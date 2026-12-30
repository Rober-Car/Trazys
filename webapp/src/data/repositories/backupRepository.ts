import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { recalcularResumenEconomicoCliente } from "./movimientoRepository";

export const FORMATO_BACKUP = "trazys-web-backup";
export const VERSION_BACKUP = 1;

export const COLECCIONES_BACKUP = [
  "servicios",
  "clientes",
  "clientes_privados",
  "sesiones",
  "movimientos",
  "gastos",
  "reservas",
] as const;

export type ColeccionBackup = (typeof COLECCIONES_BACKUP)[number];

export interface DocumentoBackup {
  id: string;
  datos: Record<string, unknown>;
}

export interface BackupWeb {
  formato: typeof FORMATO_BACKUP;
  version: typeof VERSION_BACKUP;
  negocioId: string;
  exportadoEn: string;
  colecciones: Record<ColeccionBackup, DocumentoBackup[]>;
}

export interface ResultadoBackup {
  ok: boolean;
  mensaje?: string;
  backup?: BackupWeb;
}

export interface ResultadoImportacionBackup {
  ok: boolean;
  mensaje?: string;
  importados: number;
  omitidos: number;
  errores: number;
}

const CAMPOS_CLIENTE_RESTAURABLES = [
  "nombre",
  "apellidos",
  "dni",
  "telefono",
  "email",
  "foto",
  "fechaNacimiento",
  "serviciosContratados",
  "estado",
  "fechaAlta",
  "fechaBaja",
  "fechaInicioActual",
  "fechaFinActual",
  "moroso",
  "deuda",
  "fechaEntradaMorosidad",
  "exentoMorosidad",
] as const;

const ORDEN_IMPORTACION: readonly ColeccionBackup[] = [
  "servicios",
  "clientes",
  "clientes_privados",
  "sesiones",
  "movimientos",
  "gastos",
  "reservas",
];

export function serializarParaBackup(valor: unknown): unknown {
  if (valor instanceof Timestamp) {
    return {
      __tipo: "timestamp",
      segundos: valor.seconds,
      nanosegundos: valor.nanoseconds,
    };
  }
  if (Array.isArray(valor)) {
    return valor.map(serializarParaBackup);
  }
  if (valor !== null && typeof valor === "object") {
    const resultado: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(
      valor as Record<string, unknown>,
    )) {
      resultado[clave] = serializarParaBackup(contenido);
    }
    return resultado;
  }
  return valor;
}

export function deserializarDesdeBackup(valor: unknown): unknown {
  if (Array.isArray(valor)) {
    return valor.map(deserializarDesdeBackup);
  }
  if (valor !== null && typeof valor === "object") {
    const objeto = valor as Record<string, unknown>;
    if (
      objeto.__tipo === "timestamp" &&
      typeof objeto.segundos === "number" &&
      typeof objeto.nanosegundos === "number"
    ) {
      return new Timestamp(objeto.segundos, objeto.nanosegundos);
    }
    const resultado: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(objeto)) {
      resultado[clave] = deserializarDesdeBackup(contenido);
    }
    return resultado;
  }
  return valor;
}

export async function exportarBackup(
  db: Firestore,
  negocioId: string,
): Promise<ResultadoBackup> {
  try {
    const colecciones = {} as Record<ColeccionBackup, DocumentoBackup[]>;
    for (const nombre of COLECCIONES_BACKUP) {
      const instantanea = await getDocs(
        query(
          collection(db, nombre),
          where("negocioId", "==", negocioId),
        ),
      );
      colecciones[nombre] = instantanea.docs.map((documento) => ({
        id: documento.id,
        datos: serializarParaBackup(documento.data()) as Record<
          string,
          unknown
        >,
      }));
    }
    return {
      ok: true,
      backup: {
        formato: FORMATO_BACKUP,
        version: VERSION_BACKUP,
        negocioId,
        exportadoEn: new Date().toISOString(),
        colecciones,
      },
    };
  } catch {
    return {
      ok: false,
      mensaje: "No se ha podido exportar la copia de seguridad.",
    };
  }
}

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

export function validarBackup(
  valor: unknown,
  negocioId: string,
): { ok: true; backup: BackupWeb } | { ok: false; mensaje: string } {
  if (!esObjetoPlano(valor)) {
    return { ok: false, mensaje: "El archivo no contiene un backup válido." };
  }
  if (valor.formato !== FORMATO_BACKUP) {
    return {
      ok: false,
      mensaje:
        "El archivo no es una copia de seguridad de Trazys Web.",
    };
  }
  if (valor.version !== VERSION_BACKUP) {
    return {
      ok: false,
      mensaje: "La versión de la copia de seguridad no es compatible.",
    };
  }
  if (valor.negocioId !== negocioId) {
    return {
      ok: false,
      mensaje:
        "La copia de seguridad pertenece a otro negocio y no se puede importar.",
    };
  }
  if (!esObjetoPlano(valor.colecciones)) {
    return {
      ok: false,
      mensaje: "La copia de seguridad no contiene colecciones válidas.",
    };
  }
  const colecciones = valor.colecciones;
  for (const nombre of COLECCIONES_BACKUP) {
    const lista = colecciones[nombre];
    if (!Array.isArray(lista)) {
      return {
        ok: false,
        mensaje: `Falta la colección «${nombre}» en la copia de seguridad.`,
      };
    }
    for (const elemento of lista) {
      if (
        !esObjetoPlano(elemento) ||
        typeof elemento.id !== "string" ||
        elemento.id.trim() === "" ||
        !esObjetoPlano(elemento.datos)
      ) {
        return {
          ok: false,
          mensaje: `La colección «${nombre}» contiene documentos inválidos.`,
        };
      }
      const negocioDocumento = elemento.datos.negocioId;
      if (
        negocioDocumento !== undefined &&
        negocioDocumento !== negocioId
      ) {
        return {
          ok: false,
          mensaje: `La colección «${nombre}» contiene datos de otro negocio.`,
        };
      }
    }
  }
  return { ok: true, backup: valor as unknown as BackupWeb };
}

async function importarDocumento(
  db: Firestore,
  negocioId: string,
  coleccion: ColeccionBackup,
  documento: DocumentoBackup,
): Promise<"importado" | "omitido"> {
  const datos = deserializarDesdeBackup(documento.datos) as Record<
    string,
    unknown
  >;
  const referencia = doc(db, coleccion, documento.id);

  if (coleccion === "clientes") {
    const existente = await getDoc(referencia);
    if (!existente.exists()) {
      return "omitido";
    }
    const cambios: Record<string, unknown> = {};
    for (const campo of CAMPOS_CLIENTE_RESTAURABLES) {
      if (campo in datos) {
        cambios[campo] = datos[campo];
      }
    }
    if (Object.keys(cambios).length > 0) {
      await updateDoc(referencia, cambios);
    }
    return "importado";
  }

  if (coleccion === "clientes_privados") {
    await setDoc(referencia, {
      negocioId,
      observaciones:
        typeof datos.observaciones === "string"
          ? datos.observaciones
          : "",
    });
    return "importado";
  }

  await setDoc(referencia, {
    ...datos,
    negocioId,
  });
  return "importado";
}

function clientesAfectadosPorBackup(backup: BackupWeb): number[] {
  const ids = new Set<number>();
  for (const documento of backup.colecciones.movimientos) {
    const idCliente = documento.datos.idCliente;
    if (
      typeof idCliente === "number" &&
      Number.isInteger(idCliente)
    ) {
      ids.add(idCliente);
    }
  }
  return [...ids];
}

export async function importarBackup(
  db: Firestore,
  negocioId: string,
  valor: unknown,
  app?: FirebaseApp | null,
): Promise<ResultadoImportacionBackup> {
  const validacion = validarBackup(valor, negocioId);
  if (!validacion.ok) {
    return {
      ok: false,
      mensaje: validacion.mensaje,
      importados: 0,
      omitidos: 0,
      errores: 0,
    };
  }

  if (app) {
    try {
      const funciones = getFunctions(app, "europe-west1");
      const importarEnServidor = httpsCallable<
        { backup: BackupWeb },
        Omit<ResultadoImportacionBackup, "mensaje"> & {
          mensaje?: string;
        }
      >(funciones, "importarBackupWeb");
      const respuesta = await importarEnServidor({
        backup: validacion.backup,
      });
      const datos = respuesta.data;
      for (const idCliente of clientesAfectadosPorBackup(
        validacion.backup,
      )) {
        await recalcularResumenEconomicoCliente(db, negocioId, idCliente);
      }
      return {
        ok: datos.ok,
        mensaje: datos.mensaje,
        importados: datos.importados,
        omitidos: datos.omitidos,
        errores: datos.errores,
      };
    } catch (error) {
      const mensaje =
        typeof error === "object" && error !== null && "message" in error
          ? String((error as { message?: unknown }).message)
          : null;
      return {
        ok: false,
        mensaje:
          mensaje && mensaje.trim() !== ""
            ? mensaje
            : "No se ha podido importar la copia de seguridad en el servidor.",
        importados: 0,
        omitidos: 0,
        errores: 1,
      };
    }
  }

  let importados = 0;
  let omitidos = 0;
  let errores = 0;
  const clientesConMovimientos = new Set<number>();
  for (const coleccion of ORDEN_IMPORTACION) {
    for (const documento of validacion.backup.colecciones[coleccion]) {
      try {
        const resultado = await importarDocumento(
          db,
          negocioId,
          coleccion,
          documento,
        );
        if (resultado === "omitido") {
          omitidos += 1;
          continue;
        }
        importados += 1;
        if (coleccion === "movimientos") {
          const idCliente = documento.datos.idCliente;
          if (
            typeof idCliente === "number" &&
            Number.isInteger(idCliente)
          ) {
            clientesConMovimientos.add(idCliente);
          }
        }
      } catch {
        errores += 1;
      }
    }
  }
  for (const idCliente of clientesConMovimientos) {
    await recalcularResumenEconomicoCliente(db, negocioId, idCliente);
  }
  return {
    ok: errores === 0,
    mensaje:
      errores === 0
        ? `Importación completada: ${importados} documentos importados y ${omitidos} omitidos.`
        : `Importación completada con incidencias: ${importados} importados, ${omitidos} omitidos y ${errores} con error. Las reservas o clientes nuevos pueden requerir la app Android o Cloud Functions por las reglas de Firestore.`,
    importados,
    omitidos,
    errores,
  };
}
