import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  codigoAccesoCliente,
  type Acceso,
} from "../../data/models/acceso";
import { formatearFechaHoraLocal } from "../../data/models/notificacion";
import type { PerfilCliente } from "../../data/models/perfilCliente";
import { listarAccesosCliente } from "../../data/repositories/accesoRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";

type VistaAccess = "cargando" | "no-vinculado" | "error" | "datos";

export function AccessClientePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<VistaAccess>(
    baseDatos ? "cargando" : "error",
  );
  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);
  const [accesos, setAccesos] = useState<Acceso[]>([]);
  const [errorCarga, setErrorCarga] = useState<string | null>(
    baseDatos
      ? null
      : "La aplicación web no tiene configurada la conexión con Firebase.",
  );
  const [reintento, setReintento] = useState(0);

  useEffect(() => {
    if (!usuario || usuario.rol !== "CLIENTE" || !baseDatos) {
      return;
    }
    let cancelado = false;
    void (async () => {
      if (clienteId === null || !negocioId) {
        if (!cancelado) {
          setVista("no-vinculado");
        }
        return;
      }
      try {
        const resultadoPerfil = await obtenerPerfilCliente(
          baseDatos,
          usuario.uid,
          clienteId,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoPerfil.ok || !resultadoPerfil.perfil?.vinculado) {
          setVista("no-vinculado");
          return;
        }
        setPerfil(resultadoPerfil.perfil);
        const resultadoAccesos = await listarAccesosCliente(
          baseDatos,
          negocioId,
          clienteId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoAccesos.ok || !resultadoAccesos.accesos) {
          setErrorCarga(
            resultadoAccesos.mensaje ??
              "No se han podido cargar tus accesos. Inténtalo de nuevo.",
          );
          setVista("error");
          return;
        }
        setAccesos(resultadoAccesos.accesos);
        setVista("datos");
      } catch {
        if (!cancelado) {
          setErrorCarga(
            "No se han podido cargar tus accesos. Inténtalo de nuevo.",
          );
          setVista("error");
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, reintento]);

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section className="pagina-centro" aria-labelledby="titulo-access-cliente">
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-access-cliente">{t("Trazys Access")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar tus accesos.")}
        </div>
      </section>
    );
  }

  return (
    <section className="pagina-centro" aria-labelledby="titulo-access-cliente">
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-access-cliente">{t("Trazys Access")}</h1>
        <p>
          {t(
            "Muestra tu código de acceso en recepción para registrar tu entrada.",
          )}
        </p>
      </header>

      {vista === "cargando" && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando accesos…")}
          </p>
        </div>
      )}

      {vista === "no-vinculado" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para usar Trazys Access.",
            )}
          </p>
        </div>
      )}

      {vista === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCarga ?? "No se han podido cargar tus accesos.")}
          </div>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => {
                setErrorCarga(null);
                setVista("cargando");
                setReintento((valor) => valor + 1);
              }}
            >
              {t("Reintentar")}
            </button>
          </div>
        </div>
      )}

      {vista === "datos" && clienteId !== null && (
        <>
          <div className="tarjeta-centro">
            <h2>{t("Tu código de acceso")}</h2>
            <p className="access-codigo">
              {codigoAccesoCliente(clienteId)}
            </p>
            <p className="tarjeta-centro__descripcion">
              {t("DNI:")} {perfil?.dni ?? "—"}
            </p>
            <p className="tarjeta-centro__descripcion">
              {t(
                "El personal del centro validará este código o tu DNI al entrar.",
              )}
            </p>
            {perfil?.estado !== "ACTIVO" && (
              <div className="alerta alerta--aviso" role="status">
                {t(
                  "Tu cuenta no está activa; el acceso podría ser denegado.",
                )}
              </div>
            )}

          </div>

          <div className="tarjeta-centro">
            <h2>{t("Mis últimos accesos")}</h2>
            {accesos.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("Todavía no tienes accesos registrados.")}
              </p>
            ) : (
              <ul className="lista-clientes">
                {accesos.map((acceso) => (
                  <li key={acceso.idAcceso} className="cliente">
                    <div className="cliente__cabecera">
                      <div>
                        <h3>
                          {formatearFechaHoraLocal(acceso.fecha)}
                        </h3>
                        {acceso.motivo && (
                          <p className="notificacion__meta">
                            {acceso.motivo}
                          </p>
                        )}
                      </div>
                      <span
                        className={`etiqueta-solicitud etiqueta-solicitud--${
                          acceso.resultado === "PERMITIDO"
                            ? "aceptada"
                            : "rechazada"
                        }`}
                      >
                        {acceso.resultado === "PERMITIDO"
                          ? t("Permitido")
                          : t("Denegado")}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
