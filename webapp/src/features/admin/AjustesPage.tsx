import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import type { Idioma } from "../../app/preferencias/idioma";
import {
  guardarTemaPreferido,
  leerTemaPreferido,
  type TemaPreferido,
} from "../../app/preferencias/tema";
import {
  aceptarTerminos,
  terminosAceptados,
} from "../../app/preferencias/terminos";
import { BotonCerrarSesion } from "../../components/BotonCerrarSesion";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import {
  cambiarContrasena,
  eliminarCuenta,
  validarCambioContrasena,
} from "../../data/repositories/cuentaRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function AjustesPage() {
  const { estado, cerrarSesion } = useAuth();
  const { idioma, cambiarIdioma, t } = useIdioma();
  const navigate = useNavigate();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const servicios = obtenerServiciosFirebase();
  const auth = servicios.disponible ? servicios.auth : null;

  const [tema, setTema] = useState<TemaPreferido>(() =>
    leerTemaPreferido(),
  );
  const [terminosOk, setTerminosOk] = useState(() =>
    usuario ? terminosAceptados(usuario.uid) : false,
  );
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [mostrarContrasenas, setMostrarContrasenas] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [confirmarEliminarCuenta, setConfirmarEliminarCuenta] =
    useState(false);
  const [eliminandoCuenta, setEliminandoCuenta] = useState(false);
  const [errorEliminarCuenta, setErrorEliminarCuenta] = useState<
    string | null
  >(null);

  function limpiarMensajes() {
    setError(null);
    setMensajeExito(null);
  }

  async function confirmarEliminarCuentaAdmin() {
    if (eliminandoCuenta || !servicios.disponible || !usuario) {
      return;
    }
    setEliminandoCuenta(true);
    setErrorEliminarCuenta(null);
    try {
      const resultado = await eliminarCuenta(servicios.app);
      if (!resultado.ok) {
        setConfirmarEliminarCuenta(false);
        setErrorEliminarCuenta(
          resultado.mensaje ??
            "No se ha podido eliminar la cuenta. Inténtalo de nuevo.",
        );
        return;
      }
      await cerrarSesion();
      navigate("/login", { replace: true });
    } catch {
      setConfirmarEliminarCuenta(false);
      setErrorEliminarCuenta(
        "No se ha podido eliminar la cuenta. Inténtalo de nuevo.",
      );
    } finally {
      setEliminandoCuenta(false);
    }
  }

  async function manejarCambioContrasena(
    evento: FormEvent<HTMLFormElement>,
  ) {
    evento.preventDefault();
    if (cambiando) {
      return;
    }
    limpiarMensajes();
    const validacion = validarCambioContrasena(actual, nueva, repetida);
    if (validacion) {
      setError(validacion);
      return;
    }
    if (!auth) {
      setError(MENSAJE_CONFIGURACION);
      return;
    }
    setCambiando(true);
    try {
      const resultado = await cambiarContrasena(
        auth,
        actual,
        nueva,
      );
      if (!resultado.ok) {
        setError(
          resultado.mensaje ??
            "No se ha podido cambiar la contraseña. Inténtalo de nuevo.",
        );
        return;
      }
      setActual("");
      setNueva("");
      setRepetida("");
      setMensajeExito(
        "Contraseña actualizada correctamente.",
      );
    } catch {
      setError(
        "No se ha podido cambiar la contraseña. Inténtalo de nuevo.",
      );
    } finally {
      setCambiando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-ajustes"
        aria-labelledby="titulo-ajustes"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-ajustes">{t("Ajustes")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para acceder a los ajustes.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-ajustes"
      aria-labelledby="titulo-ajustes"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-ajustes">{t("Ajustes")}</h1>
        <p>
          {t("Gestiona tu cuenta, la seguridad y la información legal.")}
        </p>
      </header>

      <div className="tarjeta-centro">
        <h2>{t("Cuenta")}</h2>
        <dl className="ajustes-datos">
          <div>
            <dt>{t("Correo electrónico")}</dt>
            <dd>{usuario.email ?? t("Sin correo")}</dd>
          </div>
          <div>
            <dt>{t("Rol")}</dt>
            <dd>{t("Administración")}</dd>
          </div>
        </dl>
        <div className="acciones-formulario">
          <BotonCerrarSesion />
        </div>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Preferencias")}</h2>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="admin-tema">
            {t("Tema")}
          </label>
          <select
            id="admin-tema"
            className="campo__control"
            value={tema}
            onChange={(evento) => {
              const nuevo = evento.target.value as TemaPreferido;
              setTema(nuevo);
              guardarTemaPreferido(nuevo);
            }}
          >
            <option value="claro">{t("Claro")}</option>
            <option value="oscuro">{t("Oscuro")}</option>
            <option value="sistema">
              {t("Seguir configuración del sistema")}
            </option>
          </select>
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="admin-idioma">
            {t("Idioma")}
          </label>
          <select
            id="admin-idioma"
            className="campo__control"
            value={idioma}
            onChange={(evento) =>
              cambiarIdioma(evento.target.value as Idioma)
            }
          >
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Cambiar contraseña")}</h2>
        <p className="tarjeta-centro__descripcion">
          {t(
            "Se solicitará tu contraseña actual antes de guardar la nueva.",
          )}
        </p>
        {mensajeExito && (
          <div className="alerta alerta--exito" role="status">
            {t(mensajeExito)}
          </div>
        )}
        {error && (
          <div className="alerta alerta--error" role="alert">
            {t(error)}
          </div>
        )}
        <form
          className="formulario"
          onSubmit={manejarCambioContrasena}
          noValidate
        >
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="ajustes-contrasena-actual"
            >
              {t("Contraseña actual")}
            </label>
            <input
              id="ajustes-contrasena-actual"
              type={mostrarContrasenas ? "text" : "password"}
              className="campo__control"
              autoComplete="current-password"
              value={actual}
              onChange={(evento) => {
                setActual(evento.target.value);
                limpiarMensajes();
              }}
              disabled={cambiando}
            />
          </div>
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="ajustes-contrasena-nueva"
            >
              {t("Nueva contraseña")}
            </label>
            <input
              id="ajustes-contrasena-nueva"
              type={mostrarContrasenas ? "text" : "password"}
              className="campo__control"
              autoComplete="new-password"
              value={nueva}
              onChange={(evento) => {
                setNueva(evento.target.value);
                limpiarMensajes();
              }}
              disabled={cambiando}
            />
          </div>
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="ajustes-contrasena-repetida"
            >
              {t("Repetir nueva contraseña")}
            </label>
            <input
              id="ajustes-contrasena-repetida"
              type={mostrarContrasenas ? "text" : "password"}
              className="campo__control"
              autoComplete="new-password"
              value={repetida}
              onChange={(evento) => {
                setRepetida(evento.target.value);
                limpiarMensajes();
              }}
              disabled={cambiando}
            />
          </div>
          <label className="campo-opcion">
            <input
              type="checkbox"
              checked={mostrarContrasenas}
              onChange={(evento) =>
                setMostrarContrasenas(evento.target.checked)
              }
              disabled={cambiando}
            />
            <span>{t("Mostrar contraseñas")}</span>
          </label>
          <div className="acciones-formulario">
            <button
              type="submit"
              className="boton boton--primario"
              disabled={cambiando}
              aria-busy={cambiando}
            >
              {cambiando ? t("Cambiando…") : t("Guardar contraseña")}
            </button>
          </div>
        </form>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Términos de uso")}</h2>
        <p className="tarjeta-centro__descripcion">
          {terminosOk
            ? t(
                "Términos de uso aceptados. Puedes publicar contenido y fotos.",
              )
            : t(
                "Debes aceptar los Términos de uso para publicar notificaciones, logos o fotos.",
              )}
        </p>
        <div className="acciones-formulario">
          <Link className="boton boton--secundario" to="/terminos">
            {t("Ver términos")}
          </Link>
          {!terminosOk && (
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => {
                aceptarTerminos(usuario.uid);
                setTerminosOk(true);
              }}
            >
              {t("Aceptar términos de uso")}
            </button>
          )}
        </div>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Eliminar cuenta y centro")}</h2>
        {errorEliminarCuenta && (
          <div className="alerta alerta--error" role="alert">
            {t(errorEliminarCuenta)}
          </div>
        )}
        <p className="tarjeta-centro__descripcion">
          {t(
            "Esta acción elimina permanentemente tu cuenta, tu centro y sus datos. No se puede deshacer.",
          )}
        </p>
        <div className="acciones-formulario">
          <button
            type="button"
            className="boton boton--peligro"
            onClick={() => {
              setErrorEliminarCuenta(null);
              setConfirmarEliminarCuenta(true);
            }}
            disabled={eliminandoCuenta}
          >
            {t("Eliminar cuenta")}
          </button>
        </div>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Información")}</h2>
        <div className="ajustes-enlaces">
          <Link to="/privacidad">{t("Política de privacidad")}</Link>
          <Link to="/terminos">{t("Términos y condiciones")}</Link>
          <Link to="/eliminar-cuenta">{t("Eliminar cuenta")}</Link>
          <Link to="/admin/notificaciones/configuracion">
            {t("Configuración de notificaciones")}
          </Link>
          <Link to="/admin/centro/horario">
            {t("Horarios del centro")}
          </Link>
          <Link to="/admin/denuncias">{t("Denuncias")}</Link>
          <Link to="/admin/backups">{t("Copias de seguridad")}</Link>
        </div>
      </div>

      {confirmarEliminarCuenta && (
        <DialogoConfirmacion
          titulo="Eliminar cuenta y centro"
          mensaje="¿Seguro que quieres eliminar permanentemente tu cuenta y tu centro? Se borrarán todos los datos del negocio y no se puede deshacer."
          textoConfirmar="Eliminar definitivamente"
          textoOcupado="Eliminando…"
          peligro
          ocupado={eliminandoCuenta}
          onConfirmar={() => void confirmarEliminarCuentaAdmin()}
          onCancelar={() => setConfirmarEliminarCuenta(false)}
        />
      )}
    </section>
  );
}
