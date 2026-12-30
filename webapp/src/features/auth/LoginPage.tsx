import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { FooterLegal } from "../../components/FooterLegal";
import { Logo } from "../../components/Logo";
import { validarEmail } from "./validaciones";

type ModoAcceso = "inicio" | "recuperacion";

interface ErroresCampos {
  email?: string;
  contrasena?: string;
}

export function LoginPage() {
  const {
    iniciarSesion,
    recuperarContrasena,
    errorSesion,
    limpiarErrorSesion,
  } = useAuth();
  const { t } = useIdioma();
  const [modo, setModo] = useState<ModoAcceso>("inicio");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [erroresCampos, setErroresCampos] = useState<ErroresCampos>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [avisoRecuperacion, setAvisoRecuperacion] = useState<string | null>(
    null,
  );
  const [enviando, setEnviando] = useState(false);
  const [recuperando, setRecuperando] = useState(false);

  const mensajeError = errorGeneral ?? errorSesion;

  function cambiarModo(nuevoModo: ModoAcceso) {
    setModo(nuevoModo);
    setErroresCampos({});
    setErrorGeneral(null);
    setAvisoRecuperacion(null);
    setMostrarContrasena(false);
    limpiarErrorSesion();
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
    }));
    setErrorGeneral(null);
  }

  async function manejarInicio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) {
      return;
    }

    const errorEmail = validarEmail(email);
    const errorContrasena =
      contrasena.length === 0 ? "Introduce tu contraseña." : null;

    setErroresCampos({
      email: errorEmail ?? undefined,
      contrasena: errorContrasena ?? undefined,
    });
    setErrorGeneral(null);

    if (errorEmail || errorContrasena) {
      return;
    }

    setEnviando(true);
    try {
      limpiarErrorSesion();
      const resultado = await iniciarSesion(email.trim(), contrasena);
      if (!resultado.ok) {
        setErrorGeneral(
          resultado.mensaje ??
            "No se ha podido iniciar sesión. Inténtalo de nuevo.",
        );
      }
    } catch {
      setErrorGeneral(
        "No se ha podido iniciar sesión. Inténtalo de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  }

  async function manejarRecuperacion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (recuperando) {
      return;
    }

    const errorEmail = validarEmail(email);
    setErroresCampos({ email: errorEmail ?? undefined });
    setErrorGeneral(null);
    setAvisoRecuperacion(null);

    if (errorEmail) {
      return;
    }

    setRecuperando(true);
    try {
      const resultado = await recuperarContrasena(email.trim());
      if (resultado.ok) {
        setAvisoRecuperacion(
          resultado.mensaje ??
            "Si el correo está registrado, recibirás un enlace para restablecer la contraseña.",
        );
      } else {
        setErrorGeneral(
          resultado.mensaje ??
            "No se ha podido enviar el correo. Inténtalo de nuevo.",
        );
      }
    } catch {
      setErrorGeneral(
        "No se ha podido enviar el correo. Inténtalo de nuevo.",
      );
    } finally {
      setRecuperando(false);
    }
  }

  return (
    <div className="pantalla-auth">
      <section className="tarjeta-auth" aria-labelledby="titulo-auth">
        <div className="tarjeta-auth__marca">
          <Logo tamano="grande" />
          <span>{t("Trazys")}</span>
        </div>
        <div className="tarjeta-auth__cabecera">
          <p className="sobrelinea">
            {modo === "inicio" ? t("Acceso") : t("Recuperar acceso")}
          </p>
          <h1 id="titulo-auth">
            {modo === "inicio"
              ? t("Iniciar sesión")
              : t("Recuperar contraseña")}
          </h1>
          <p>
            {modo === "inicio"
              ? t("Accede con la cuenta que usas en Trazys.")
              : t(
                  "Te enviaremos un enlace para restablecer tu contraseña.",
                )}
          </p>
        </div>

        {mensajeError && (
          <div className="alerta alerta--error" role="alert">
            {t(mensajeError)}
          </div>
        )}

        {modo === "inicio" ? (
          <form className="formulario" onSubmit={manejarInicio} noValidate>
            <div className="campo">
              <label className="campo__etiqueta" htmlFor="email">
                {t("Correo electrónico")}
              </label>
              <input
                id="email"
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
                  erroresCampos.email ? "email-error" : undefined
                }
                disabled={enviando}
              />
              {erroresCampos.email && (
                <p id="email-error" className="campo__error">
                  {t(erroresCampos.email)}
                </p>
              )}
            </div>

            <div className="campo">
              <label className="campo__etiqueta" htmlFor="contrasena">
                {t("Contraseña")}
              </label>
              <div className="campo-password">
                <input
                  id="contrasena"
                  name="contrasena"
                  type={mostrarContrasena ? "text" : "password"}
                  className="campo__control"
                  autoComplete="current-password"
                  value={contrasena}
                  onChange={(evento) =>
                    cambiarContrasena(evento.target.value)
                  }
                  aria-invalid={Boolean(erroresCampos.contrasena)}
                  aria-describedby={
                    erroresCampos.contrasena
                      ? "contrasena-error"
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
                <p id="contrasena-error" className="campo__error">
                  {t(erroresCampos.contrasena)}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="boton boton--primario boton--ancho"
              disabled={enviando}
              aria-busy={enviando}
            >
              {enviando ? t("Iniciando sesión…") : t("Iniciar sesión")}
            </button>

            <button
              type="button"
              className="boton-enlace"
              onClick={() => cambiarModo("recuperacion")}
              disabled={enviando}
            >
              {t("¿Has olvidado tu contraseña?")}
            </button>

            <p className="auth-pie">
              {t("¿No tienes cuenta?")}{" "}
              <Link to="/registro" className="enlace-auth">
                {t("Crear cuenta")}
              </Link>
            </p>
          </form>
        ) : (
          <form
            className="formulario"
            onSubmit={manejarRecuperacion}
            noValidate
          >
            {avisoRecuperacion && (
              <div className="alerta alerta--exito" role="status">
                {t(avisoRecuperacion)}
              </div>
            )}
            <div className="campo">
              <label className="campo__etiqueta" htmlFor="email">
                {t("Correo electrónico")}
              </label>
              <input
                id="email"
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
                  erroresCampos.email ? "email-error" : undefined
                }
                disabled={recuperando}
              />
              {erroresCampos.email && (
                <p id="email-error" className="campo__error">
                  {t(erroresCampos.email)}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="boton boton--primario boton--ancho"
              disabled={recuperando}
              aria-busy={recuperando}
            >
              {recuperando
                ? t("Enviando enlace…")
                : t("Enviar enlace de recuperación")}
            </button>

            <button
              type="button"
              className="boton-enlace"
              onClick={() => cambiarModo("inicio")}
              disabled={recuperando}
            >
              {t("Volver a iniciar sesión")}
            </button>
          </form>
        )}
      </section>
      <FooterLegal />
    </div>
  );
}
