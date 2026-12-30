import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { aceptarTerminos } from "../../app/preferencias/terminos";
import { FooterLegal } from "../../components/FooterLegal";
import { Logo } from "../../components/Logo";
import type { RolUsuario } from "../../data/models/usuario";
import {
  validarContrasenaRegistro,
  validarEmail,
} from "./validaciones";

type CampoRegistro =
  | "email"
  | "contrasena"
  | "confirmarContrasena"
  | "aceptaTerminos";

type ErroresCampos = Partial<Record<CampoRegistro, string>>;

const MENSAJE_TERMINOS =
  "Debes aceptar los Términos de uso y la Política de privacidad para crear una cuenta.";
const MENSAJE_REGISTRO_GENERICO =
  "No se ha podido crear la cuenta. Inténtalo de nuevo.";

function validarConfirmacion(
  contrasena: string,
  confirmacion: string,
): string | null {
  if (confirmacion.length === 0) {
    return "Repite la contraseña.";
  }
  if (confirmacion !== contrasena) {
    return "Las contraseñas no coinciden.";
  }
  return null;
}

export function RegistroPage() {
  const { registrar, limpiarErrorSesion } = useAuth();
  const { t } = useIdioma();
  const [rol, setRol] = useState<RolUsuario>("CLIENTE");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmarContrasena, setConfirmarContrasena] = useState("");
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [erroresCampos, setErroresCampos] = useState<ErroresCampos>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cambiarRol(valor: RolUsuario) {
    setRol(valor);
    setErrorGeneral(null);
  }

  function cambiarEmail(valor: string) {
    setEmail(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      email: undefined,
    }));
    setErrorGeneral(null);
  }

  function cambiarContrasena(valor: string) {
    setContrasena(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      contrasena: undefined,
      confirmarContrasena: undefined,
    }));
    setErrorGeneral(null);
  }

  function cambiarConfirmacion(valor: string) {
    setConfirmarContrasena(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      confirmarContrasena: undefined,
    }));
    setErrorGeneral(null);
  }

  function cambiarAceptaTerminos(valor: boolean) {
    setAceptaTerminos(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      aceptaTerminos: undefined,
    }));
    setErrorGeneral(null);
  }

  async function manejarRegistro(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) {
      return;
    }

    const errorEmail = validarEmail(email);
    const errorContrasena = validarContrasenaRegistro(contrasena);
    const errorConfirmacion = validarConfirmacion(
      contrasena,
      confirmarContrasena,
    );
    const errorTerminos = aceptaTerminos ? null : MENSAJE_TERMINOS;

    setErroresCampos({
      email: errorEmail ?? undefined,
      contrasena: errorContrasena ?? undefined,
      confirmarContrasena: errorConfirmacion ?? undefined,
      aceptaTerminos: errorTerminos ?? undefined,
    });
    setErrorGeneral(null);

    if (
      errorEmail ||
      errorContrasena ||
      errorConfirmacion ||
      errorTerminos
    ) {
      return;
    }

    setEnviando(true);
    try {
      limpiarErrorSesion();
      const resultado = await registrar(email.trim(), contrasena, rol);
      if (!resultado.ok) {
        setErrorGeneral(resultado.mensaje ?? MENSAJE_REGISTRO_GENERICO);
      } else if (resultado.usuario) {
        aceptarTerminos(resultado.usuario.uid);
      }
    } catch {
      setErrorGeneral(MENSAJE_REGISTRO_GENERICO);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pantalla-auth">
      <section
        className="tarjeta-auth tarjeta-auth--registro"
        aria-labelledby="titulo-registro"
      >
        <div className="tarjeta-auth__marca">
          <Logo tamano="grande" />
          <span>{t("Trazys")}</span>
        </div>
        <div className="tarjeta-auth__cabecera">
          <p className="sobrelinea">{t("Nueva cuenta")}</p>
          <h1 id="titulo-registro">{t("Crear cuenta")}</h1>
          <p>
            {t(
              "Elige el tipo de cuenta y crea tus credenciales de acceso a Trazys.",
            )}
          </p>
        </div>

        {errorGeneral && (
          <div className="alerta alerta--error" role="alert">
            {t(errorGeneral)}
          </div>
        )}

        <form
          className="formulario"
          onSubmit={manejarRegistro}
          noValidate
        >
          <fieldset className="selector-rol">
            <legend className="campo__etiqueta">
              {t("Tipo de cuenta")}
            </legend>
            <div className="selector-rol__opciones">
              <label className="selector-rol__opcion">
                <input
                  type="radio"
                  name="rol"
                  value="CLIENTE"
                  checked={rol === "CLIENTE"}
                  onChange={() => cambiarRol("CLIENTE")}
                  disabled={enviando}
                />
                <span className="selector-rol__texto">
                  <strong>{t("Cliente")}</strong>
                  <small>
                    {t("Reservas, horarios y rutinas de tu centro.")}
                  </small>
                </span>
              </label>
              <label className="selector-rol__opcion">
                <input
                  type="radio"
                  name="rol"
                  value="ADMIN"
                  checked={rol === "ADMIN"}
                  onChange={() => cambiarRol("ADMIN")}
                  disabled={enviando}
                />
                <span className="selector-rol__texto">
                  <strong>{t("Administrador")}</strong>
                  <small>
                    {t("Gestión de tu centro y de tus clientes.")}
                  </small>
                </span>
              </label>
            </div>
          </fieldset>

          <div className="campo">
            <label className="campo__etiqueta" htmlFor="registro-email">
              {t("Correo electrónico")}
            </label>
            <input
              id="registro-email"
              name="email"
              type="email"
              className="campo__control"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(evento) => cambiarEmail(evento.target.value)}
              aria-invalid={Boolean(erroresCampos.email)}
              aria-describedby={
                erroresCampos.email ? "registro-email-error" : undefined
              }
              disabled={enviando}
            />
            {erroresCampos.email && (
              <p id="registro-email-error" className="campo__error">
                {t(erroresCampos.email)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="registro-contrasena"
            >
              {t("Contraseña")}
            </label>
            <div className="campo-password">
              <input
                id="registro-contrasena"
                name="contrasena"
                type={mostrarContrasena ? "text" : "password"}
                className="campo__control"
                autoComplete="new-password"
                value={contrasena}
                onChange={(evento) =>
                  cambiarContrasena(evento.target.value)
                }
                aria-invalid={Boolean(erroresCampos.contrasena)}
                aria-describedby={
                  erroresCampos.contrasena
                    ? "registro-contrasena-error"
                    : undefined
                }
                disabled={enviando}
              />
              <button
                type="button"
                className="campo-password__boton"
                onClick={() =>
                  setMostrarContrasena((visible) => !visible)
                }
                aria-label={
                  mostrarContrasena
                    ? t("Ocultar contraseña")
                    : t("Mostrar contraseña")
                }
                aria-pressed={mostrarContrasena}
                disabled={enviando}
              >
                {mostrarContrasena ? t("Ocultar") : t("Mostrar")}
              </button>
            </div>
            {erroresCampos.contrasena && (
              <p id="registro-contrasena-error" className="campo__error">
                {t(erroresCampos.contrasena)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="registro-confirmar-contrasena"
            >
              {t("Repite la contraseña")}
            </label>
            <div className="campo-password">
              <input
                id="registro-confirmar-contrasena"
                name="confirmar-contrasena"
                type={mostrarConfirmacion ? "text" : "password"}
                className="campo__control"
                autoComplete="new-password"
                value={confirmarContrasena}
                onChange={(evento) =>
                  cambiarConfirmacion(evento.target.value)
                }
                aria-invalid={Boolean(erroresCampos.confirmarContrasena)}
                aria-describedby={
                  erroresCampos.confirmarContrasena
                    ? "registro-confirmar-contrasena-error"
                    : undefined
                }
                disabled={enviando}
              />
              <button
                type="button"
                className="campo-password__boton"
                onClick={() =>
                  setMostrarConfirmacion((visible) => !visible)
                }
                aria-label={
                  mostrarConfirmacion
                    ? t("Ocultar confirmación de contraseña")
                    : t("Mostrar confirmación de contraseña")
                }
                aria-pressed={mostrarConfirmacion}
                disabled={enviando}
              >
                {mostrarConfirmacion ? t("Ocultar") : t("Mostrar")}
              </button>
            </div>
            {erroresCampos.confirmarContrasena && (
              <p
                id="registro-confirmar-contrasena-error"
                className="campo__error"
              >
                {t(erroresCampos.confirmarContrasena)}
              </p>
            )}
          </div>

          <div className="campo-checkbox">
            <input
              id="acepta-terminos"
              name="acepta-terminos"
              type="checkbox"
              checked={aceptaTerminos}
              onChange={(evento) =>
                cambiarAceptaTerminos(evento.target.checked)
              }
              aria-invalid={Boolean(erroresCampos.aceptaTerminos)}
              aria-describedby={
                erroresCampos.aceptaTerminos
                  ? "acepta-terminos-error"
                  : undefined
              }
              disabled={enviando}
            />
            <label htmlFor="acepta-terminos">
              {t("Acepto los")}{" "}
              <a href="/terminos" target="_blank" rel="noreferrer">
                {t("Términos de uso")}
              </a>{" "}
              {t("y la")}{" "}
              <a href="/privacidad" target="_blank" rel="noreferrer">
                {t("Política de privacidad")}
              </a>
              .
            </label>
          </div>
          {erroresCampos.aceptaTerminos && (
            <p id="acepta-terminos-error" className="campo__error">
              {t(erroresCampos.aceptaTerminos)}
            </p>
          )}

          <button
            type="submit"
            className="boton boton--primario boton--ancho"
            disabled={enviando}
            aria-busy={enviando}
          >
            {enviando ? t("Creando cuenta…") : t("Crear cuenta")}
          </button>

          <p className="auth-pie">
            {t("¿Ya tienes cuenta?")}{" "}
            <Link to="/login" className="enlace-auth">
              {t("Iniciar sesión")}
            </Link>
          </p>
        </form>
      </section>
      <FooterLegal />
    </div>
  );
}
