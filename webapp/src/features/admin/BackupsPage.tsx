import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import {
  COLECCIONES_BACKUP,
  exportarBackup,
  importarBackup,
  validarBackup,
  type BackupWeb,
  type ResultadoImportacionBackup,
} from "../../data/repositories/backupRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

function nombreArchivo(negocioId: string): string {
  const fecha = new Date();
  const dos = (valor: number) => String(valor).padStart(2, "0");
  const marca = `${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(
    fecha.getDate(),
  )}-${dos(fecha.getHours())}${dos(fecha.getMinutes())}`;
  return `trazys-backup-${negocioId}-${marca}.json`;
}

function descargarJson(contenido: unknown, nombre: string) {
  const archivo = new Blob([JSON.stringify(contenido, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

export function BackupsPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const app = servicios.disponible ? servicios.app : null;

  const [exportando, setExportando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [backupPendiente, setBackupPendiente] =
    useState<BackupWeb | null>(null);
  const [resultadoImportacion, setResultadoImportacion] =
    useState<ResultadoImportacionBackup | null>(null);
  const entradaArchivo = useRef<HTMLInputElement | null>(null);
  const archivoSeleccionado = useRef<File | null>(null);

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro"
        aria-labelledby="titulo-backups"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-backups">{t("Copias de seguridad")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las copias de seguridad.")}
        </div>
      </section>
    );
  }

  const configuracionInvalida = negocioId !== null && baseDatos === null;

  async function manejarExportar() {
    if (exportando || !baseDatos || !negocioId) {
      return;
    }
    setExportando(true);
    setError(null);
    setExito(null);
    const resultado = await exportarBackup(baseDatos, negocioId);
    if (!resultado.ok || !resultado.backup) {
      setError(
        resultado.mensaje ??
          "No se ha podido exportar la copia de seguridad.",
      );
      setExportando(false);
      return;
    }
    const total = COLECCIONES_BACKUP.reduce(
      (suma, coleccion) =>
        suma + resultado.backup!.colecciones[coleccion].length,
      0,
    );
    descargarJson(resultado.backup, nombreArchivo(negocioId));
    setExito(
      t(
        "Copia exportada con {total} documentos. Guarda el archivo en un lugar seguro.",
        { total },
      ),
    );
    setExportando(false);
  }

  function manejarSeleccionArchivo(evento: ChangeEvent<HTMLInputElement>) {
    setError(null);
    setExito(null);
    setResultadoImportacion(null);
    archivoSeleccionado.current = evento.target.files?.[0] ?? null;
  }

  async function manejarPrepararImportacion() {
    if (importando || !negocioId) {
      return;
    }
    setError(null);
    setExito(null);
    setResultadoImportacion(null);
    const archivo = archivoSeleccionado.current;
    if (!archivo) {
      setError("Selecciona primero un archivo de copia de seguridad.");
      return;
    }
    if (archivo.size > 15 * 1024 * 1024) {
      setError("El archivo es demasiado grande (máximo 15 MB).");
      return;
    }
    let contenido: unknown;
    try {
      contenido = JSON.parse(await archivo.text());
    } catch {
      setError("El archivo no contiene un JSON válido.");
      return;
    }
    const validacion = validarBackup(contenido, negocioId);
    if (!validacion.ok) {
      setError(validacion.mensaje);
      return;
    }
    setBackupPendiente(validacion.backup);
  }

  async function manejarConfirmarImportacion() {
    if (importando || !baseDatos || !negocioId || !backupPendiente) {
      return;
    }
    setImportando(true);
    setError(null);
    setExito(null);
    try {
      const resultado = await importarBackup(
        baseDatos,
        negocioId,
        backupPendiente,
        app,
      );
      setResultadoImportacion(resultado);
      setBackupPendiente(null);
      if (entradaArchivo.current) {
        entradaArchivo.current.value = "";
      }
      archivoSeleccionado.current = null;
      if (resultado.ok) {
        setExito(
          t(
            "Importación completada: {importados} documentos importados y {omitidos} omitidos.",
            {
              importados: resultado.importados,
              omitidos: resultado.omitidos,
            },
          ),
        );
      } else {
        setError(
          t(
            "Importación completada con incidencias: {importados} importados, {omitidos} omitidos y {errores} con error. Las reservas o clientes nuevos pueden requerir la app Android o Cloud Functions por las reglas de Firestore.",
            {
              importados: resultado.importados,
              omitidos: resultado.omitidos,
              errores: resultado.errores,
            },
          ),
        );
      }
    } catch {
      setBackupPendiente(null);
      setError("No se ha podido importar la copia de seguridad.");
    } finally {
      setImportando(false);
    }
  }

  const resumenBackup = backupPendiente
    ? COLECCIONES_BACKUP.map(
        (coleccion) =>
          `${coleccion}: ${backupPendiente.colecciones[coleccion].length}`,
      ).join(" · ")
    : "";

  return (
    <section
      className="pagina-centro"
      aria-labelledby="titulo-backups"
    >
      <Link className="enlace-volver" to="/admin/ajustes">
        {t("← Volver a Ajustes")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-backups">{t("Copias de seguridad")}</h1>
        <p>
          {t(
            "Exporta o restaura en JSON los datos de tu negocio guardados en Firestore.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Las copias de seguridad estarán disponibles cuando tu centro tenga un negocio asociado.",
            )}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {configuracionInvalida && (
        <div className="alerta alerta--error" role="alert">
          {t(MENSAJE_CONFIGURACION)}
        </div>
      )}

      {exito && (
        <div className="alerta alerta--exito" role="status">
          {t(exito)}
        </div>
      )}
      {error && (
        <div className="alerta alerta--error" role="alert">
          {t(error)}
        </div>
      )}

      {resultadoImportacion && (
        <div className="tarjeta-centro">
          <h2>{t("Resultado de la importación")}</h2>
          <dl className="movimiento__datos">
            <div>
              <dt>{t("Importados")}</dt>
              <dd>{resultadoImportacion.importados}</dd>
            </div>
            <div>
              <dt>{t("Omitidos")}</dt>
              <dd>{resultadoImportacion.omitidos}</dd>
            </div>
            <div>
              <dt>{t("Con error")}</dt>
              <dd>{resultadoImportacion.errores}</dd>
            </div>
          </dl>
        </div>
      )}

      {negocioId !== null && baseDatos && (
        <>
          <div className="tarjeta-centro">
            <h2>{t("Exportar copia de seguridad")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Se descargará un archivo JSON con tus servicios, clientes, observaciones privadas, sesiones, reservas, movimientos y gastos. No incluye usuarios, contraseñas, fotografías ni el logo.",
              )}
            </p>
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={() => void manejarExportar()}
                disabled={exportando}
                aria-busy={exportando}
              >
                {exportando ? t("Exportando…") : t("Exportar copia")}
              </button>
            </div>
          </div>

          <div className="tarjeta-centro">
            <h2>{t("Importar copia de seguridad")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "La importación combina los datos del archivo con los existentes: actualiza los documentos con el mismo identificador y añade los que falten. No elimina nada.",
              )}
            </p>
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="backup-archivo"
              >
                {t("Archivo JSON de copia de seguridad")}
              </label>
              <input
                ref={entradaArchivo}
                id="backup-archivo"
                type="file"
                className="campo__control"
                accept="application/json,.json"
                onChange={manejarSeleccionArchivo}
                disabled={importando}
              />
            </div>
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={() => void manejarPrepararImportacion()}
                disabled={importando}
              >
                {importando ? t("Importando…") : t("Importar copia")}
              </button>
            </div>
            <div
              className="alerta alerta--aviso"
              role="status"
            >
              {t(
                "La importación se ejecuta en el servidor con permisos de administración: puede crear clientes, índices y reservas nuevas.",
              )}
            </div>
          </div>
        </>
      )}

      {backupPendiente && (
        <DialogoConfirmacion
          titulo="Importar copia de seguridad"
          mensaje={t(
            "Se combinarán los datos del archivo con tu negocio actual sin borrar nada. {resumen}. ¿Quieres continuar?",
            { resumen: resumenBackup },
          )}
          textoConfirmar="Importar"
          textoOcupado="Importando…"
          ocupado={importando}
          onConfirmar={() => void manejarConfirmarImportacion()}
          onCancelar={() => setBackupPendiente(null)}
        />
      )}
    </section>
  );
}
