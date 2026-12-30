import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { vincularClienteConCodigoYDni } from "../../data/repositories/vinculacionClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function VinculacionPage() {
  const { estado, actualizarVinculo } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [codigoMaestro, setCodigoMaestro] = useState("");
  const [dni, setDni] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [requierePerfil, setRequierePerfil] = useState(false);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || !usuario) {
      return;
    }
    setError(null);
    setMensajeExito(null);
    setRequierePerfil(false);
    if (codigoMaestro.trim() === "") {
      setError("Introduce el código maestro.");
      return;
    }
    if (dni.trim() === "") {
      setError("Introduce un DNI válido.");
      return;
    }
    if (!baseDatos) {
      setError(MENSAJE_CONFIGURACION);
      return;
    }
    setEnviando(true);
    try {
      const resultado = await vincularClienteConCodigoYDni(
        baseDatos,
        usuario.uid,
        codigoMaestro,
        dni,
      );
      if (!resultado.ok) {
        setError(resultado.mensaje);
        setRequierePerfil(resultado.requiereCompletarPerfil === true);
        return;
      }
      setMensajeExito(resultado.mensaje);
      if (
        resultado.clienteId !== undefined &&
        resultado.negocioId !== undefined
      ) {
        actualizarVinculo?.(
          resultado.clienteId,
          resultado.negocioId,
        );
      }
    } catch {
      setError("No se ha podido completar la vinculación. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-vinculacion-cliente"
        aria-labelledby="titulo-vincular-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-vincular-cliente">
            {t("Vincularme a un centro")}
          </h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para realizar esta acción.")}
        </div>
      </section>
    );
  }

  if (usuario.clienteId !== null) {
    return (
      <section
        className="pagina-centro pagina-vinculacion-cliente"
        aria-labelledby="titulo-vincular-cliente"
      >
        <Link className="enlace-volver" to="/cliente">
          {t("← Volver a mi espacio")}
        </Link>
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-vincular-cliente">
            {t("Vincularme a un centro")}
          </h1>
        </header>
        <div className="tarjeta-centro">
          <h2>{t("Ya estás vinculado")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t("Tu cuenta ya está vinculada a un centro.")}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/cliente">
              {t("Ir a mi espacio")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-vinculacion-cliente"
      aria-labelledby="titulo-vincular-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-vincular-cliente">
          {t("Vincularme a un centro")}
        </h1>
        <p>
          {t(
            "Introduce el código maestro de tu centro y tu DNI. Si el centro ya creó tu ficha, se vinculará; si no, podrás completar tu perfil para registrarte.",
          )}
        </p>
      </header>

      <div className="tarjeta-centro">
        {mensajeExito && (
          <div className="alerta alerta--exito" role="status">
            {t(mensajeExito)}
          </div>
        )}
        {error && (
          <div className="alerta alerta--error" role="alert">
            {t(error)}
            {requierePerfil && (
              <>
                {" "}
                <Link to="/cliente/perfil">{t("Completar mi perfil")}</Link>
              </>
            )}
          </div>
        )}
        {mensajeExito ? (
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/cliente">
              {t("Ir a mi espacio")}
            </Link>
          </div>
        ) : (
          <form className="formulario" onSubmit={manejarEnvio} noValidate>
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="vinculacion-codigo"
              >
                {t("Código maestro")}
              </label>
              <input
                id="vinculacion-codigo"
                className="campo__control"
                autoComplete="off"
                spellCheck={false}
                value={codigoMaestro}
                onChange={(evento) => {
                  setCodigoMaestro(evento.target.value);
                  setError(null);
                }}
                disabled={enviando}
              />
            </div>
            <div className="campo">
              <label className="campo__etiqueta" htmlFor="vinculacion-dni">
                {t("DNI")}
              </label>
              <input
                id="vinculacion-dni"
                className="campo__control"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={dni}
                onChange={(evento) => {
                  setDni(evento.target.value);
                  setError(null);
                }}
                disabled={enviando}
              />
            </div>
            <div className="acciones-formulario">
              <button
                type="submit"
                className="boton boton--primario"
                disabled={enviando}
                aria-busy={enviando}
              >
                {enviando ? t("Vinculando…") : t("Vincularme")}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
