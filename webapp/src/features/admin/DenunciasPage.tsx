import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  etiquetaMotivoDenuncia,
  etiquetaTipoDenuncia,
  type Denuncia,
} from "../../data/models/denuncia";
import { formatearFechaHoraLocal } from "../../data/models/notificacion";
import {
  MENSAJE_CARGAR_DENUNCIAS,
  MENSAJE_REVISAR_DENUNCIA,
  listarDenuncias,
  marcarDenunciaRevisada,
} from "../../data/repositories/denunciaRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function DenunciasPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [denuncias, setDenuncias] = useState<Denuncia[]>([]);
  const [cargando, setCargando] = useState(
    Boolean(usuario && negocioId && baseDatos),
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!usuario || usuario.rol !== "ADMIN" || !negocioId || !baseDatos) {
      return;
    }
    let cancelado = false;
    void listarDenuncias(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultado.ok && resultado.denuncias) {
        setDenuncias(resultado.denuncias);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CARGAR_DENUNCIAS);
    });
    return () => {
      cancelado = true;
    };
  }, [usuario, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  async function marcarRevisada(denuncia: Denuncia) {
    if (procesandoId !== null || !baseDatos) {
      return;
    }
    setProcesandoId(denuncia.id);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await marcarDenunciaRevisada(
        baseDatos,
        denuncia.id,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_REVISAR_DENUNCIA);
        return;
      }
      setDenuncias((anteriores) =>
        anteriores.map((elemento) =>
          elemento.id === denuncia.id
            ? { ...elemento, estado: "REVISADA" }
            : elemento,
        ),
      );
      setMensajeExito("Denuncia marcada como revisada.");
    } catch {
      setMensajeError(MENSAJE_REVISAR_DENUNCIA);
    } finally {
      setProcesandoId(null);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-denuncias"
        aria-labelledby="titulo-denuncias"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-denuncias">{t("Denuncias")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las denuncias.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-denuncias"
      aria-labelledby="titulo-denuncias"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-denuncias">{t("Denuncias")}</h1>
        <p>
          {t(
            "Revisa las denuncias de contenido y usuarios enviadas por tus clientes.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t("Primero debes crear tu centro para gestionar denuncias.")}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null && cargando && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando denuncias…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargando && errorVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorVisible)}
          </div>
          {baseDatos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={() => {
                  setErrorCarga(null);
                  setCargando(true);
                  setReintento((valor) => valor + 1);
                }}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {negocioId !== null && !cargando && !errorVisible && (
        <>
          {mensajeExito && (
            <div className="alerta alerta--exito" role="status">
              {t(mensajeExito)}
            </div>
          )}
          {mensajeError && (
            <div className="alerta alerta--error" role="alert">
              {t(mensajeError)}
            </div>
          )}

          {denuncias.length === 0 ? (
            <div className="tarjeta-centro">
              <h2>{t("No hay denuncias")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t("No hay denuncias de tu centro.")}
              </p>
            </div>
          ) : (
            <ul className="lista-clientes">
              {denuncias.map((denuncia) => {
                const pendiente = denuncia.estado === "PENDIENTE";
                return (
                  <li key={denuncia.id} className="cliente">
                    <div className="cliente__cabecera">
                      <div>
                        <h3>
                          {t(etiquetaMotivoDenuncia(denuncia.motivo))}
                        </h3>
                        <p className="notificacion__meta">
                          {t(etiquetaTipoDenuncia(denuncia.tipo))} ·{" "}
                          {formatearFechaHoraLocal(denuncia.fecha)}
                        </p>
                      </div>
                      <span
                        className={`etiqueta-denuncia etiqueta-denuncia--${denuncia.estado.toLowerCase()}`}
                      >
                        {t(denuncia.estado)}
                      </span>
                    </div>
                    <dl className="ajustes-datos">
                      <div>
                        <dt>{t("Contenido")}</dt>
                        <dd>{denuncia.referencia}</dd>
                      </div>
                      <div>
                        <dt>{t("Denunciante")}</dt>
                        <dd>{denuncia.denuncianteUid}</dd>
                      </div>
                      {denuncia.usuarioDenunciadoUid && (
                        <div>
                          <dt>{t("Usuario denunciado")}</dt>
                          <dd>{denuncia.usuarioDenunciadoUid}</dd>
                        </div>
                      )}
                    </dl>
                    {denuncia.descripcion && (
                      <p className="cliente__observaciones">
                        {denuncia.descripcion}
                      </p>
                    )}
                    {pendiente && (
                      <div className="cliente__acciones">
                        <button
                          type="button"
                          className="boton boton--primario"
                          onClick={() => void marcarRevisada(denuncia)}
                          disabled={procesandoId !== null}
                        >
                          {procesandoId === denuncia.id
                            ? t("Marcando…")
                            : t("Marcar como revisada")}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
