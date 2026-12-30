import { useEffect, useState, type FormEvent } from "react";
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
import { DialogoDenuncia } from "../../components/DialogoDenuncia";
import type { EstadoCliente } from "../../data/models/cliente";
import type { MotivoDenuncia } from "../../data/models/denuncia";
import type { SolicitudBaja } from "../../data/models/solicitud";
import {
  cambiarContrasena,
  eliminarCuenta,
  validarCambioContrasena,
} from "../../data/repositories/cuentaRepository";
import { crearDenuncia } from "../../data/repositories/denunciaRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";
import {
  MENSAJE_CREAR_SOLICITUD_CLIENTE,
  crearSolicitudBajaCliente,
  listarSolicitudesCliente,
} from "../../data/repositories/solicitudClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function ClienteAjustesPage() {
  const { estado, cerrarSesion } = useAuth();
  const { idioma, cambiarIdioma, t } = useIdioma();
  const navigate = useNavigate();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const auth = servicios.disponible ? servicios.auth : null;
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [estadoCliente, setEstadoCliente] =
    useState<EstadoCliente | null>(null);
  const [solicitudes, setSolicitudes] = useState<SolicitudBaja[]>([]);
  const [cargandoBaja, setCargandoBaja] = useState(
    Boolean(usuario && clienteId !== null && baseDatos),
  );
  const [mostrarConfirmarBaja, setMostrarConfirmarBaja] = useState(false);
  const [enviandoBaja, setEnviandoBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState<string | null>(null);
  const [exitoBaja, setExitoBaja] = useState<string | null>(null);
  const [recargaBaja, setRecargaBaja] = useState(0);
  const [denunciarLogo, setDenunciarLogo] = useState(false);
  const [exitoDenuncia, setExitoDenuncia] = useState<string | null>(null);
  const [errorDenuncia, setErrorDenuncia] = useState<string | null>(null);
  const [confirmarEliminarCuenta, setConfirmarEliminarCuenta] =
    useState(false);
  const [eliminandoCuenta, setEliminandoCuenta] = useState(false);
  const [errorEliminarCuenta, setErrorEliminarCuenta] = useState<
    string | null
  >(null);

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

  useEffect(() => {
    if (
      !usuario ||
      usuario.rol !== "CLIENTE" ||
      !baseDatos ||
      clienteId === null ||
      !negocioId
    ) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      obtenerPerfilCliente(
        baseDatos,
        usuario.uid,
        clienteId,
        negocioId,
      ).catch(() => ({ ok: false, perfil: null })),
      listarSolicitudesCliente(
        baseDatos,
        negocioId,
        clienteId,
      ).catch(() => ({ ok: false, solicitudes: [] })),
    ]).then(([resultadoPerfil, resultadoSolicitudes]) => {
      if (cancelado) {
        return;
      }
      setCargandoBaja(false);
      if (resultadoPerfil.ok && resultadoPerfil.perfil?.estado) {
        setEstadoCliente(resultadoPerfil.perfil.estado);
      }
      if (
        resultadoSolicitudes.ok &&
        resultadoSolicitudes.solicitudes
      ) {
        setSolicitudes(resultadoSolicitudes.solicitudes);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, recargaBaja]);

  function limpiarMensajes() {
    setError(null);
    setMensajeExito(null);
  }

  async function enviarDenunciaLogo(
    motivo: MotivoDenuncia,
    descripcion: string | null,
  ) {
    if (!baseDatos || !usuario || !negocioId) {
      return {
        ok: false,
        mensaje: "No se ha podido enviar la denuncia.",
      };
    }
    const resultado = await crearDenuncia(
      baseDatos,
      negocioId,
      usuario.uid,
      "LOGO_NEGOCIO",
      `negocios/${negocioId}/logo.jpg`,
      negocioId,
      motivo,
      descripcion,
    );
    if (resultado.ok) {
      setExitoDenuncia(
        "Denuncia enviada. Gracias por tu colaboración.",
      );
      setErrorDenuncia(null);
    } else {
      setErrorDenuncia(
        resultado.mensaje ??
          "No se ha podido enviar la denuncia. Inténtalo de nuevo.",
      );
    }
    return resultado;
  }

  async function confirmarSolicitudBaja() {
    if (
      enviandoBaja ||
      !baseDatos ||
      !usuario ||
      clienteId === null ||
      !negocioId
    ) {
      return;
    }
    setEnviandoBaja(true);
    setErrorBaja(null);
    setExitoBaja(null);
    try {
      const resultado = await crearSolicitudBajaCliente(
        baseDatos,
        negocioId,
        clienteId,
        usuario.uid,
      );
      setMostrarConfirmarBaja(false);
      if (!resultado.ok) {
        setErrorBaja(
          resultado.mensaje ?? MENSAJE_CREAR_SOLICITUD_CLIENTE,
        );
        return;
      }
      setExitoBaja(
        "Solicitud de baja enviada. El centro la revisará.",
      );
      setRecargaBaja((valor) => valor + 1);
    } catch {
      setMostrarConfirmarBaja(false);
      setErrorBaja(MENSAJE_CREAR_SOLICITUD_CLIENTE);
    } finally {
      setEnviandoBaja(false);
    }
  }

  async function confirmarEliminarCuentaCliente() {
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
      const resultado = await cambiarContrasena(auth, actual, nueva);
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
      setMensajeExito("Contraseña actualizada correctamente.");
    } catch {
      setError(
        "No se ha podido cambiar la contraseña. Inténtalo de nuevo.",
      );
    } finally {
      setCambiando(false);
    }
  }

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-ajustes"
        aria-labelledby="titulo-ajustes-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-ajustes-cliente">{t("Ajustes")}</h1>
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
      aria-labelledby="titulo-ajustes-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-ajustes-cliente">{t("Ajustes")}</h1>
        <p>
          {t("Gestiona tu perfil, tu contraseña y la información legal.")}
        </p>
      </header>

      <div className="tarjeta-centro">
        <h2>{t("Mi cuenta")}</h2>
        <dl className="ajustes-datos">
          <div>
            <dt>{t("Correo electrónico")}</dt>
            <dd>{usuario.email ?? t("Sin correo")}</dd>
          </div>
          <div>
            <dt>{t("Rol")}</dt>
            <dd>{t("Cliente")}</dd>
          </div>
        </dl>
        <div className="acciones-formulario">
          <Link className="boton boton--primario" to="/cliente/perfil">
            {t("Mi perfil")}
          </Link>
          {usuario.clienteId === null && (
            <Link
              className="boton boton--primario"
              to="/cliente/vincular"
            >
              {t("Vincularme a un centro")}
            </Link>
          )}
          <Link className="boton boton--secundario" to="/cliente/horario">
            {t("Horario del centro")}
          </Link>
          <BotonCerrarSesion />
        </div>
      </div>

      <div className="tarjeta-centro">
        <h2>{t("Preferencias")}</h2>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="cliente-tema">
            {t("Tema")}
          </label>
          <select
            id="cliente-tema"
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
          <label className="campo__etiqueta" htmlFor="cliente-idioma">
            {t("Idioma")}
          </label>
          <select
            id="cliente-idioma"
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
              htmlFor="cliente-contrasena-actual"
            >
              {t("Contraseña actual")}
            </label>
            <input
              id="cliente-contrasena-actual"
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
              htmlFor="cliente-contrasena-nueva"
            >
              {t("Nueva contraseña")}
            </label>
            <input
              id="cliente-contrasena-nueva"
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
              htmlFor="cliente-contrasena-repetida"
            >
              {t("Repetir nueva contraseña")}
            </label>
            <input
              id="cliente-contrasena-repetida"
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
        <h2>{t("Solicitud de baja")}</h2>
        {exitoBaja && (
          <div className="alerta alerta--exito" role="status">
            {t(exitoBaja)}
          </div>
        )}
        {errorBaja && (
          <div className="alerta alerta--error" role="alert">
            {t(errorBaja)}
          </div>
        )}
        {cargandoBaja && (
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Comprobando solicitudes…")}
          </p>
        )}
        {!cargandoBaja && (
          <>
            {clienteId === null && (
              <p className="tarjeta-centro__descripcion">
                {t(
                  "Necesitas estar vinculado a un centro para solicitar la baja.",
                )}{" "}
                <Link to="/cliente/vincular">
                  {t("Vincularme a un centro")}
                </Link>
              </p>
            )}
            {clienteId !== null && estadoCliente === "BAJA" && (
              <p className="tarjeta-centro__descripcion">
                {t("Ya estás dado de baja en tu centro.")}
              </p>
            )}
            {clienteId !== null && estadoCliente === "ARCHIVADO" && (
              <p className="tarjeta-centro__descripcion">
                {t(
                  "Tu cuenta está archivada. Contacta con tu centro para más información.",
                )}
              </p>
            )}
            {clienteId !== null &&
              estadoCliente !== "BAJA" &&
              estadoCliente !== "ARCHIVADO" &&
              solicitudes.some(
                (solicitud) => solicitud.estado === "PENDIENTE",
              ) && (
                <p className="tarjeta-centro__descripcion">
                  {t(
                    "Tienes una solicitud de baja pendiente de revisión por tu centro.",
                  )}
                </p>
              )}
            {clienteId !== null &&
              estadoCliente !== "BAJA" &&
              estadoCliente !== "ARCHIVADO" &&
              !solicitudes.some(
                (solicitud) => solicitud.estado === "PENDIENTE",
              ) && (
                <>
                  <p className="tarjeta-centro__descripcion">
                    {t(
                      "Si quieres darte de baja del centro, envía una solicitud. Seguirás activo hasta que la administración la acepte.",
                    )}
                  </p>
                  <div className="acciones-formulario">
                    <button
                      type="button"
                      className="boton boton--advertencia"
                      onClick={() => setMostrarConfirmarBaja(true)}
                      disabled={enviandoBaja}
                    >
                      {t("Solicitar baja")}
                    </button>
                  </div>
                </>
              )}
          </>
        )}
      </div>

      {clienteId !== null && negocioId !== null && (
        <div className="tarjeta-centro">
          <h2>{t("Denunciar contenido")}</h2>
          {exitoDenuncia && (
            <div className="alerta alerta--exito" role="status">
              {t(exitoDenuncia)}
            </div>
          )}
          {errorDenuncia && (
            <div className="alerta alerta--error" role="alert">
              {t(errorDenuncia)}
            </div>
          )}
          <p className="tarjeta-centro__descripcion">
            {t(
              "Si el logo de tu centro incumple las normas, puedes denunciarlo para que quede registrado.",
            )}
          </p>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => {
                setExitoDenuncia(null);
                setErrorDenuncia(null);
                setDenunciarLogo(true);
              }}
            >
              {t("Denunciar logo del centro")}
            </button>
          </div>
        </div>
      )}

      <div className="tarjeta-centro">
        <h2>{t("Términos de uso")}</h2>
        <p className="tarjeta-centro__descripcion">
          {terminosOk
            ? t(
                "Términos de uso aceptados. Puedes subir tu foto de perfil.",
              )
            : t(
                "Debes aceptar los Términos de uso para subir tu foto de perfil.",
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
        <h2>{t("Eliminar cuenta")}</h2>
        {errorEliminarCuenta && (
          <div className="alerta alerta--error" role="alert">
            {t(errorEliminarCuenta)}
          </div>
        )}
        <p className="tarjeta-centro__descripcion">
          {t(
            "Esta acción elimina permanentemente tu cuenta y tus datos personales. No se puede deshacer.",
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
        </div>
      </div>

      {denunciarLogo && (
        <DialogoDenuncia
          titulo="Denunciar logo del centro"
          onCerrar={() => setDenunciarLogo(false)}
          onEnviar={enviarDenunciaLogo}
        />
      )}

      {mostrarConfirmarBaja && (
        <DialogoConfirmacion
          titulo="Solicitar baja"
          mensaje="¿Seguro que quieres enviar una solicitud de baja a tu centro? Seguirás activo hasta que la administración la acepte."
          textoConfirmar="Solicitar baja"
          textoOcupado="Enviando…"
          peligro
          ocupado={enviandoBaja}
          onConfirmar={() => void confirmarSolicitudBaja()}
          onCancelar={() => setMostrarConfirmarBaja(false)}
        />
      )}

      {confirmarEliminarCuenta && (
        <DialogoConfirmacion
          titulo="Eliminar cuenta"
          mensaje="¿Seguro que quieres eliminar permanentemente tu cuenta? Se borrarán tus datos personales y no se puede deshacer."
          textoConfirmar="Eliminar definitivamente"
          textoOcupado="Eliminando…"
          peligro
          ocupado={eliminandoCuenta}
          onConfirmar={() => void confirmarEliminarCuentaCliente()}
          onCancelar={() => setConfirmarEliminarCuenta(false)}
        />
      )}
    </section>
  );
}
