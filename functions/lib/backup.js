"use strict";

const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");

const FORMATO_BACKUP = "trazys-web-backup";
const VERSION_BACKUP = 1;
const COLECCIONES = [
  "servicios",
  "clientes",
  "clientes_privados",
  "sesiones",
  "movimientos",
  "gastos",
  "reservas",
];
const ORDEN_IMPORTACION = [
  "servicios",
  "clientes",
  "clientes_privados",
  "sesiones",
  "movimientos",
  "gastos",
  "reservas",
];

function db() {
  return getFirestore();
}

function esObjetoPlano(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function deserializar(valor) {
  if (Array.isArray(valor)) {
    return valor.map(deserializar);
  }
  if (valor !== null && typeof valor === "object") {
    if (
      valor.__tipo === "timestamp" &&
      typeof valor.segundos === "number" &&
      typeof valor.nanosegundos === "number"
    ) {
      return new Timestamp(valor.segundos, valor.nanosegundos);
    }
    const resultado = {};
    for (const [clave, contenido] of Object.entries(valor)) {
      resultado[clave] = deserializar(contenido);
    }
    return resultado;
  }
  return valor;
}

function validarBackup(valor, negocioId) {
  if (!esObjetoPlano(valor)) {
    return "El archivo no contiene un backup válido.";
  }
  if (valor.formato !== FORMATO_BACKUP) {
    return "El archivo no es una copia de seguridad de Trazys Web.";
  }
  if (valor.version !== VERSION_BACKUP) {
    return "La versión de la copia de seguridad no es compatible.";
  }
  if (valor.negocioId !== negocioId) {
    return "La copia de seguridad pertenece a otro negocio y no se puede importar.";
  }
  if (!esObjetoPlano(valor.colecciones)) {
    return "La copia de seguridad no contiene colecciones válidas.";
  }
  for (const nombre of COLECCIONES) {
    const lista = valor.colecciones[nombre];
    if (!Array.isArray(lista)) {
      return `Falta la colección «${nombre}» en la copia de seguridad.`;
    }
    for (const elemento of lista) {
      if (
        !esObjetoPlano(elemento) ||
        typeof elemento.id !== "string" ||
        elemento.id.trim() === "" ||
        !esObjetoPlano(elemento.datos)
      ) {
        return `La colección «${nombre}» contiene documentos inválidos.`;
      }
      const negocioDocumento = elemento.datos.negocioId;
      if (
        negocioDocumento !== undefined &&
        negocioDocumento !== negocioId
      ) {
        return `La colección «${nombre}» contiene datos de otro negocio.`;
      }
    }
  }
  return null;
}

function indiceId(negocioId, dni) {
  return `${negocioId}_${String(dni).trim().toUpperCase()}`;
}

async function importarCliente(negocioId, documento) {
  const datos = deserializar(documento.datos);
  const idDocumento = documento.id.trim();
  const idCliente = Number(idDocumento);
  if (!Number.isInteger(idCliente) || idCliente <= 0) {
    throw new Error("idCliente inválido");
  }
  const dni =
    typeof datos.dni === "string" ? datos.dni.trim().toUpperCase() : "";
  if (dni === "") {
    throw new Error("DNI inválido");
  }
  datos.negocioId = negocioId;
  datos.idCliente = idCliente;
  datos.dni = dni;

  const refCliente = db().collection("clientes").doc(String(idCliente));
  const existente = await refCliente.get();
  const refIndiceNuevo = db()
    .collection("indices_clientes")
    .doc(indiceId(negocioId, dni));
  const indiceNuevo = await refIndiceNuevo.get();
  if (
    indiceNuevo.exists &&
    Number(indiceNuevo.data().clienteId) !== idCliente
  ) {
    const error = new Error("conflicto");
    error.codigoBackup = "conflicto";
    throw error;
  }

  if (existente.exists) {
    const dniAnterior =
      typeof existente.data().dni === "string"
        ? existente.data().dni.trim().toUpperCase()
        : "";
    if (dniAnterior !== "" && dniAnterior !== dni) {
      const refIndiceAnterior = db()
        .collection("indices_clientes")
        .doc(indiceId(negocioId, dniAnterior));
      const indiceAnterior = await refIndiceAnterior.get();
      if (
        indiceAnterior.exists &&
        Number(indiceAnterior.data().clienteId) === idCliente
      ) {
        await refIndiceAnterior.delete();
      }
    }
  }

  await refIndiceNuevo.set({ negocioId, dni, clienteId: idCliente });
  await refCliente.set(datos);
}

async function importarDocumento(negocioId, coleccion, documento) {
  if (coleccion === "clientes") {
    await importarCliente(negocioId, documento);
    return;
  }
  const datos = deserializar(documento.datos);
  const id = documento.id.trim();
  const coleccionRef = db().collection(coleccion);
  if (coleccion === "clientes_privados") {
    await coleccionRef.doc(id).set({
      negocioId,
      observaciones:
        typeof datos.observaciones === "string"
          ? datos.observaciones
          : "",
    });
    return;
  }
  await coleccionRef.doc(id).set({ ...datos, negocioId });
}

async function leerAdmin(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError(
      "unauthenticated",
      "No hay ningún usuario autenticado.",
    );
  }
  const uid = request.auth.uid;
  const usuarioSnap = await db().collection("usuarios").doc(uid).get();
  if (!usuarioSnap.exists) {
    throw new HttpsError("permission-denied", "No tienes permisos para realizar esta operación.");
  }
  const usuario = usuarioSnap.data();
  if (
    usuario.rol !== "ADMIN" ||
    usuario.activo !== true ||
    typeof usuario.negocioId !== "string" ||
    usuario.negocioId.trim() === ""
  ) {
    throw new HttpsError("permission-denied", "No tienes permisos para realizar esta operación.");
  }
  return usuario.negocioId;
}

async function importarBackupWeb(request) {
  const negocioId = await leerAdmin(request);
  const backup = request.data && request.data.backup;
  const errorValidacion = validarBackup(backup, negocioId);
  if (errorValidacion) {
    return {
      ok: false,
      mensaje: errorValidacion,
      importados: 0,
      omitidos: 0,
      errores: 0,
    };
  }
  let importados = 0;
  let omitidos = 0;
  let errores = 0;
  for (const coleccion of ORDEN_IMPORTACION) {
    for (const documento of backup.colecciones[coleccion]) {
      try {
        await importarDocumento(negocioId, coleccion, documento);
        importados += 1;
      } catch (error) {
        if (error && error.codigoBackup === "conflicto") {
          omitidos += 1;
        } else {
          errores += 1;
        }
      }
    }
  }
  const mensaje =
    errores === 0
      ? `Importación completada: ${importados} documentos importados y ${omitidos} omitidos.`
      : `Importación completada con incidencias: ${importados} importados, ${omitidos} omitidos y ${errores} con error.`;
  return {
    ok: errores === 0,
    mensaje,
    importados,
    omitidos,
    errores,
  };
}

module.exports = {
  FORMATO_BACKUP,
  VERSION_BACKUP,
  COLECCIONES,
  deserializar,
  validarBackup,
  importarBackupWeb,
};
