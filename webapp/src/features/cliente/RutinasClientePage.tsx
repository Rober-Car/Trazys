import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { etiquetaDia, type Rutina } from "../../data/models/rutina";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";
import { listarRutinasCliente } from "../../data/repositories/rutinaRepository";

type VistaRutinas = "cargando" | "no-vinculado" | "error" | "datos";

export function RutinasClientePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<VistaRutinas>(
    baseDatos ? "cargando" : "error",
  );
  const [rutinas, setRutinas] = useState<Rutina[]>([]);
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
        const perfil = await obtenerPerfilCliente(
          baseDatos,
          usuario.uid,
          clienteId,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!perfil.ok || !perfil.perfil?.vinculado) {
          setVista("no-vinculado");
          return;
        }
        const resultado = await listarRutinasCliente(
          baseDatos,
          negocioId,
          clienteId,
        );
        if (cancelado) {
          return;
        }
        if (!resultado.ok || !resultado.rutinas) {
          setErrorCarga(
            resultado.mensaje ??
              "No se han podido cargar las rutinas. Inténtalo de nuevo.",
          );
          setVista("error");
          return;
        }
        setRutinas(resultado.rutinas);
        setVista("datos");
      } catch {
        if (!cancelado) {
          setErrorCarga(
            "No se han podido cargar las rutinas. Inténtalo de nuevo.",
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
      <section
        className="pagina-centro pagina-rutinas-cliente"
        aria-labelledby="titulo-rutinas-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-rutinas-cliente">{t("Rutinas")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar las rutinas.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-rutinas-cliente"
      aria-labelledby="titulo-rutinas-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-rutinas-cliente">{t("Rutinas")}</h1>
        <p>{t("Consulta las rutinas que tu centro ha preparado para ti.")}</p>
      </header>

      {vista === "cargando" && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando rutinas…")}
          </p>
        </div>
      )}

      {vista === "no-vinculado" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para consultar tus rutinas.",
            )}
          </p>
        </div>
      )}

      {vista === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCarga ?? "No se han podido cargar las rutinas.")}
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

      {vista === "datos" &&
        (rutinas.length === 0 ? (
          <div className="tarjeta-centro">
            <h2>{t("No tienes rutinas asignadas")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Cuando tu centro te asigne una rutina aparecerá aquí.",
              )}
            </p>
          </div>
        ) : (
          <ul className="lista-clientes">
            {rutinas.map((rutina) => (
              <li key={rutina.idRutina} className="cliente">
                <div className="cliente__cabecera">
                  <div>
                    <h3>{rutina.nombre}</h3>
                    <p className="notificacion__meta">
                      {rutina.idCliente === null
                        ? t("Rutina general del centro")
                        : t("Rutina asignada a ti")}
                    </p>
                  </div>
                </div>
                {rutina.descripcion && (
                  <p className="cliente__observaciones">
                    {rutina.descripcion}
                  </p>
                )}
                <p className="notificacion__meta">
                  {rutina.dias.map((dia) => t(etiquetaDia(dia))).join(", ")}
                </p>
                {rutina.ejercicios.length > 0 && (
                  <ol>
                    {rutina.ejercicios.map((ejercicio, indice) => (
                      <li key={`${rutina.idRutina}-${indice}`}>
                        {ejercicio}
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
