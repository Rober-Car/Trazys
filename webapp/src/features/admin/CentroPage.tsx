import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { aceptarTerminos, terminosAceptados } from "../../app/preferencias/terminos";
import { subirLogoNegocio } from "../../data/firebase/logoNegocio";
import { horarioVacio } from "../../data/models/horario";
import {
  normalizarCodigoMaestro,
  normalizarNombreNegocio,
  validarCodigoMaestro,
  validarNombreNegocio,
  type Negocio,
} from "../../data/models/negocio";
import {
  MENSAJE_LOGO_NEGOCIO,
  actualizarLogoNegocio,
  actualizarNegocio,
  crearNegocio,
  obtenerNegocio,
} from "../../data/repositories/negocioRepository";

type ErroresCampos = Partial<Record<"nombre" | "codigoMaestro", string>>;

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";
const MENSAJE_CARGA =
  "No se han podido cargar los datos del centro. Inténtalo de nuevo.";
const MENSAJE_CREAR =
  "No se ha podido crear el centro. Inténtalo de nuevo.";
const MENSAJE_ACTUALIZAR =
  "No se han podido guardar los cambios del centro. Inténtalo de nuevo.";
const MENSAJE_CUENTA_INVALIDA =
  "No se ha podido identificar tu cuenta de administración.";

export function CentroPage() {
  const { estado, actualizarNegocioId } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const uid = usuario?.uid ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const storage = servicios.disponible ? servicios.storage : null;

  const [negocio, setNegocio] = useState<Negocio | null>(null);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [nombre, setNombre] = useState("");
  const [codigoMaestro, setCodigoMaestro] = useState("");
  const [erroresCampos, setErroresCampos] = useState<ErroresCampos>({});
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [logoArchivo, setLogoArchivo] = useState<File | null>(null);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [errorLogo, setErrorLogo] = useState<string | null>(null);
  const [terminosOk, setTerminosOk] = useState(() =>
    usuario ? terminosAceptados(usuario.uid) : false,
  );
  const logoInputRef = useRef<HTMLInputElement>(null);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  useEffect(() => {
    if (!esAdmin || !uid || !negocioId || !baseDatos) {
      return;
    }

    let cancelado = false;

    void obtenerNegocio(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultado.ok && resultado.negocio) {
        setNegocio(resultado.negocio);
        setNombre(resultado.negocio.nombre);
        setCodigoMaestro(resultado.negocio.codigoMaestro);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CARGA);
    });

    return () => {
      cancelado = true;
    };
  }, [esAdmin, uid, negocioId, baseDatos, reintento]);

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function cambiarNombre(valor: string) {
    setNombre(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      nombre: undefined,
    }));
    setMensajeError(null);
    setMensajeExito(null);
  }

  function cambiarCodigoMaestro(valor: string) {
    setCodigoMaestro(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      codigoMaestro: undefined,
    }));
    setMensajeError(null);
    setMensajeExito(null);
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) {
      return;
    }

    setMensajeError(null);
    setMensajeExito(null);

    const errorNombre = validarNombreNegocio(nombre);
    const errorCodigo = validarCodigoMaestro(codigoMaestro);
    setErroresCampos({
      nombre: errorNombre ?? undefined,
      codigoMaestro: errorCodigo ?? undefined,
    });
    if (errorNombre || errorCodigo) {
      return;
    }

    if (!uid || !esAdmin) {
      setMensajeError(MENSAJE_CUENTA_INVALIDA);
      return;
    }

    if (!baseDatos) {
      setMensajeError(MENSAJE_CONFIGURACION);
      return;
    }

    setEnviando(true);
    try {
      if (negocio) {
        const resultado = await actualizarNegocio(
          baseDatos,
          negocio.negocioId,
          nombre,
          codigoMaestro,
          negocio.codigoMaestro,
        );
        if (!resultado.ok) {
          setMensajeError(resultado.mensaje ?? MENSAJE_ACTUALIZAR);
          return;
        }

        const nombreLimpio = normalizarNombreNegocio(nombre);
        const codigoLimpio = normalizarCodigoMaestro(codigoMaestro);
        setNegocio({
          ...negocio,
          nombre: nombreLimpio,
          codigoMaestro: codigoLimpio,
        });
        setNombre(nombreLimpio);
        setCodigoMaestro(codigoLimpio);
        setMensajeExito("Cambios guardados correctamente.");
        return;
      }

      const resultado = await crearNegocio(
        baseDatos,
        uid,
        nombre,
        codigoMaestro,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_CREAR);
        return;
      }

      const nombreLimpio = normalizarNombreNegocio(nombre);
      const codigoLimpio = normalizarCodigoMaestro(codigoMaestro);
      setNegocio({
        negocioId: uid,
        nombre: nombreLimpio,
        codigoMaestro: codigoLimpio,
        logo: "",
        horario: horarioVacio(),
      });
      setNombre(nombreLimpio);
      setCodigoMaestro(codigoLimpio);
      setMensajeExito("Centro creado correctamente.");
      actualizarNegocioId(uid);
    } catch {
      setMensajeError(negocio ? MENSAJE_ACTUALIZAR : MENSAJE_CREAR);
    } finally {
      setEnviando(false);
    }
  }

  function manejarSeleccionLogo(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0] ?? null;
    setErrorLogo(null);
    setMensajeError(null);
    setMensajeExito(null);
    if (!archivo) {
      setLogoArchivo(null);
      return;
    }
    if (!archivo.type.startsWith("image/")) {
      setErrorLogo("Selecciona una imagen válida.");
      setLogoArchivo(null);
      evento.target.value = "";
      return;
    }
    setLogoArchivo(archivo);
  }

  async function manejarSubirLogo() {
    if (
      subiendoLogo ||
      !logoArchivo ||
      !negocio ||
      !baseDatos ||
      !negocioId
    ) {
      return;
    }
    if (!usuario || !terminosOk) {
      setErrorLogo(
        "Debes aceptar los Términos de uso en Ajustes antes de subir el logo.",
      );
      return;
    }
    if (!storage) {
      setErrorLogo(
        "La aplicación web no tiene configurado Firebase Storage.",
      );
      return;
    }
    setSubiendoLogo(true);
    setErrorLogo(null);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const subida = await subirLogoNegocio(
        storage,
        negocioId,
        logoArchivo,
      );
      if (!subida.ok) {
        setErrorLogo(subida.mensaje);
        return;
      }
      const guardado = await actualizarLogoNegocio(
        baseDatos,
        negocioId,
        subida.url,
      );
      if (!guardado.ok) {
        setErrorLogo(guardado.mensaje ?? MENSAJE_LOGO_NEGOCIO);
        return;
      }
      setNegocio({ ...negocio, logo: subida.url });
      setLogoArchivo(null);
      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
      setMensajeExito("Logo actualizado correctamente.");
    } catch {
      setErrorLogo(MENSAJE_LOGO_NEGOCIO);
    } finally {
      setSubiendoLogo(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section className="pagina-centro" aria-labelledby="titulo-centro">
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-centro">{t("Centro")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar los datos del centro.")}
        </div>
      </section>
    );
  }

  const sinCambios =
    negocio !== null &&
    normalizarNombreNegocio(nombre) === negocio.nombre &&
    normalizarCodigoMaestro(codigoMaestro) === negocio.codigoMaestro;

  return (
    <section className="pagina-centro" aria-labelledby="titulo-centro">
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-centro">{t("Centro")}</h1>
        <p>
          {t(
            "Gestiona el nombre y el código maestro de tu centro. Este código permite que tus clientes se vinculen desde Trazys.",
          )}
        </p>
      </header>

      {cargando && !negocio && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando datos del centro…")}
          </p>
        </div>
      )}

      {!cargando && !negocio && errorVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorVisible)}
          </div>
          {baseDatos && (
            <div className="acciones-formulario">
              <button
                type="button"
                className="boton boton--primario"
                onClick={manejarReintento}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {!cargando && (negocio || !errorVisible) && (
        <div className="tarjeta-centro">
          <h2>{negocio ? t("Datos del centro") : t("Configura tu centro")}</h2>
          <p className="tarjeta-centro__descripcion">
            {negocio
              ? t(
                  "Actualiza el nombre de tu centro o cambia el código maestro que compartes con tus clientes.",
                )
              : t(
                  "Tu cuenta todavía no tiene un centro asociado. Crea tu centro con un nombre y un código maestro para empezar a trabajar.",
                )}
          </p>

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
          {errorVisible && negocio && (
            <div className="alerta alerta--error" role="alert">
              {t(errorVisible)}
            </div>
          )}

          <form
            className="formulario"
            onSubmit={manejarEnvio}
            noValidate
          >
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="centro-nombre"
              >
                {t("Nombre del centro")}
              </label>
              <input
                id="centro-nombre"
                name="nombre"
                type="text"
                className="campo__control"
                autoComplete="organization"
                value={nombre}
                onChange={(evento) =>
                  cambiarNombre(evento.target.value)
                }
                aria-invalid={Boolean(erroresCampos.nombre)}
                aria-describedby={
                  erroresCampos.nombre
                    ? "centro-nombre-error"
                    : undefined
                }
                disabled={enviando}
              />
              {erroresCampos.nombre && (
                <p id="centro-nombre-error" className="campo__error">
                  {t(erroresCampos.nombre)}
                </p>
              )}
            </div>

            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="centro-codigo-maestro"
              >
                {t("Código maestro")}
              </label>
              <input
                id="centro-codigo-maestro"
                name="codigoMaestro"
                type="text"
                className="campo__control"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={codigoMaestro}
                onChange={(evento) =>
                  cambiarCodigoMaestro(evento.target.value)
                }
                aria-invalid={Boolean(erroresCampos.codigoMaestro)}
                aria-describedby={
                  erroresCampos.codigoMaestro
                    ? "centro-codigo-maestro-error"
                    : "centro-codigo-maestro-ayuda"
                }
                disabled={enviando}
              />
              <p
                id="centro-codigo-maestro-ayuda"
                className="campo__ayuda"
              >
                {t(
                  "Los clientes introducen este código junto con su DNI para vincularse al centro.",
                )}
              </p>
              {erroresCampos.codigoMaestro && (
                <p
                  id="centro-codigo-maestro-error"
                  className="campo__error"
                >
                  {t(erroresCampos.codigoMaestro)}
                </p>
              )}
            </div>

            <div className="acciones-formulario">
              <button
                type="submit"
                className="boton boton--primario"
                disabled={enviando || sinCambios}
                aria-busy={enviando}
              >
                {enviando
                  ? negocio
                    ? t("Guardando cambios…")
                    : t("Creando centro…")
                  : negocio
                    ? t("Guardar cambios")
                    : t("Crear centro")}
              </button>
            </div>
          </form>
        </div>
      )}

      {negocio && (
        <>
          <div className="tarjeta-centro">
            <h2>{t("Logo del centro")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t("Este logo se muestra a los clientes en Trazys.")}
            </p>
            <div className="centro-logo">
              {negocio.logo ? (
                <img
                  className="centro-logo__imagen"
                  src={negocio.logo}
                  alt={t("Logo del centro")}
                />
              ) : (
                <span className="centro-logo__vacia">{t("Sin logo")}</span>
              )}
              <div className="centro-logo__acciones">
                <input
                  ref={logoInputRef}
                  id="centro-logo"
                  type="file"
                  accept="image/*"
                  className="campo__control centro-logo__archivo"
                  onChange={manejarSeleccionLogo}
                  disabled={subiendoLogo}
                  aria-label={t("Seleccionar logo del centro")}
                />
                <button
                  type="button"
                  className="boton boton--primario"
                  onClick={() => void manejarSubirLogo()}
                  disabled={!logoArchivo || subiendoLogo}
                  aria-busy={subiendoLogo}
                >
                  {subiendoLogo ? t("Subiendo…") : t("Subir logo")}
                </button>
                <p className="campo__ayuda">
                  {t(
                    "La imagen se redimensiona automáticamente antes de subirla.",
                  )}
                </p>
                {errorLogo && (
                  <p className="campo__error" role="alert">
                    {t(errorLogo)}
                  </p>
                )}
                {usuario && !terminosOk && (
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={() => {
                      aceptarTerminos(usuario.uid);
                      setTerminosOk(true);
                      setErrorLogo(null);
                    }}
                  >
                    {t("Aceptar términos de uso")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="tarjeta-centro">
            <h2>{t("Horario del centro y actividades")}</h2>
            <p className="tarjeta-centro__descripcion">
              {t(
                "Configura el horario semanal del centro, los días especiales y el horario habitual de tus actividades.",
              )}
            </p>
            <div className="acciones-formulario">
              <Link
                className="boton boton--secundario"
                to="/admin/centro/horario"
              >
                {t("Gestionar horarios")}
              </Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
