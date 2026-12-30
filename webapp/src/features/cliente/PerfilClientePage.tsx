import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  aceptarTerminos,
  terminosAceptados,
} from "../../app/preferencias/terminos";
import { subirFotoCliente } from "../../data/firebase/fotoCliente";
import {
  formularioDesdePerfil,
  etiquetaEstadoPerfil,
  normalizarDniPerfil,
  perfilVacio,
  validarPerfilCliente,
  type ErroresPerfilCliente,
  type FormularioPerfilCliente,
  type PerfilCliente,
} from "../../data/models/perfilCliente";
import { parsearFechaLocalInput } from "../../data/models/fecha";
import { inicialesCliente } from "../../data/models/cliente";
import {
  MENSAJE_CARGA_PERFIL_CLIENTE,
  MENSAJE_FOTO_PERFIL_CLIENTE,
  MENSAJE_GUARDAR_PERFIL_CLIENTE,
  actualizarFotoPerfilCliente,
  guardarPerfilCliente,
  obtenerPerfilCliente,
} from "../../data/repositories/perfilClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function PerfilClientePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const storage = servicios.disponible ? servicios.storage : null;

  const [perfil, setPerfil] = useState<PerfilCliente>(perfilVacio);
  const [formulario, setFormulario] = useState<FormularioPerfilCliente>({
    nombre: "",
    apellidos: "",
    dni: "",
    telefono: "",
    email: "",
    fechaNacimiento: "",
  });
  const [errores, setErrores] = useState<ErroresPerfilCliente>({});
  const [cargando, setCargando] = useState(
    Boolean(usuario && baseDatos),
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [terminosOkFoto, setTerminosOkFoto] = useState(() =>
    usuario ? terminosAceptados(usuario.uid) : false,
  );

  useEffect(() => {
    if (!usuario || !baseDatos) {
      return;
    }
    let cancelado = false;
    void obtenerPerfilCliente(
      baseDatos,
      usuario.uid,
      clienteId,
      negocioId,
    ).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (!resultado.ok) {
        setErrorCarga(resultado.mensaje ?? MENSAJE_CARGA_PERFIL_CLIENTE);
        return;
      }
      const cargado = resultado.perfil ?? perfilVacio();
      setPerfil(cargado);
      setFormulario(formularioDesdePerfil(cargado));
      setErrorCarga(null);
    });
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (baseDatos === null && usuario ? MENSAJE_CONFIGURACION : null);

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function actualizarCampo(
    campo: keyof FormularioPerfilCliente,
    valor: string,
  ) {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }));
    setErrores((anterior) => ({ ...anterior, [campo]: undefined }));
    setMensajeError(null);
    setMensajeExito(null);
  }

  function manejarSeleccionFoto(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0] ?? null;
    setErrorFoto(null);
    if (!archivo) {
      setFotoArchivo(null);
      return;
    }
    if (!archivo.type.startsWith("image/")) {
      setErrorFoto("Selecciona una imagen válida.");
      setFotoArchivo(null);
      evento.target.value = "";
      return;
    }
    setFotoArchivo(archivo);
  }

  async function manejarSubirFoto() {
    if (
      subiendoFoto ||
      !fotoArchivo ||
      !baseDatos ||
      !storage ||
      !perfil.vinculado ||
      perfil.idCliente === null
    ) {
      return;
    }
    if (!usuario || !terminosOkFoto) {
      setErrorFoto(
        "Debes aceptar los Términos de uso en Ajustes antes de subir tu foto.",
      );
      return;
    }
    setSubiendoFoto(true);
    setErrorFoto(null);
    setMensajeExito(null);
    try {
      const subida = await subirFotoCliente(
        storage,
        perfil.idCliente,
        fotoArchivo,
      );
      if (!subida.ok) {
        setErrorFoto(subida.mensaje);
        return;
      }
      const guardado = await actualizarFotoPerfilCliente(
        baseDatos,
        perfil.idCliente,
        subida.url,
      );
      if (!guardado.ok) {
        setErrorFoto(guardado.mensaje ?? MENSAJE_FOTO_PERFIL_CLIENTE);
        return;
      }
      setPerfil((anterior) => ({ ...anterior, foto: subida.url }));
      setFotoArchivo(null);
      setMensajeExito("Foto de perfil actualizada correctamente.");
    } catch {
      setErrorFoto(MENSAJE_FOTO_PERFIL_CLIENTE);
    } finally {
      setSubiendoFoto(false);
    }
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando || !usuario || !baseDatos) {
      return;
    }
    setMensajeError(null);
    setMensajeExito(null);
    const erroresActuales = validarPerfilCliente(
      formulario,
      perfil.vinculado,
    );
    setErrores(erroresActuales);
    if (Object.keys(erroresActuales).length > 0) {
      return;
    }
    const fechaNacimiento =
      formulario.fechaNacimiento.trim() === ""
        ? null
        : parsearFechaLocalInput(formulario.fechaNacimiento);
    if (
      formulario.fechaNacimiento.trim() !== "" &&
      fechaNacimiento === null
    ) {
      setErrores((anterior) => ({
        ...anterior,
        fechaNacimiento: "Introduce una fecha válida.",
      }));
      return;
    }
    setGuardando(true);
    try {
      const resultado = await guardarPerfilCliente(
        baseDatos,
        usuario.uid,
        clienteId,
        perfil.vinculado,
        {
          nombre: formulario.nombre,
          apellidos: formulario.apellidos,
          dni: formulario.dni,
          telefono: formulario.telefono,
          email: formulario.email,
          fechaNacimiento,
        },
        perfil.foto,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_GUARDAR_PERFIL_CLIENTE);
        return;
      }
      setPerfil((anterior) => ({
        ...anterior,
        nombre: formulario.nombre.trim(),
        apellidos: formulario.apellidos.trim(),
        dni: normalizarDniPerfil(formulario.dni),
        telefono: formulario.telefono.trim(),
        email: formulario.email.trim(),
        fechaNacimiento,
      }));
      setMensajeExito("Datos personales guardados correctamente.");
    } catch {
      setMensajeError(MENSAJE_GUARDAR_PERFIL_CLIENTE);
    } finally {
      setGuardando(false);
    }
  }

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-perfil-cliente"
        aria-labelledby="titulo-perfil-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-perfil-cliente">{t("Mi perfil")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para ver este perfil.")}
        </div>
      </section>
    );
  }

  const nombreVisible =
    `${perfil.nombre} ${perfil.apellidos}`.trim() ||
    usuario.email ||
    "Mi perfil";

  return (
    <section
      className="pagina-centro pagina-perfil-cliente"
      aria-labelledby="titulo-perfil-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-perfil-cliente">{t("Mi perfil")}</h1>
        <p>
          {t(
            "Consulta y actualiza tus datos personales. No se muestran datos económicos ni observaciones internas.",
          )}
        </p>
      </header>

      {cargando && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando perfil…")}
          </p>
        </div>
      )}

      {!cargando && errorVisible && (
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

      {!cargando && !errorVisible && (
        <>
          <div className="tarjeta-centro perfil-cliente__cabecera">
            {perfil.foto ? (
              <img
                className="perfil-cliente__foto"
                src={perfil.foto}
                alt={t("Foto de perfil")}
              />
            ) : (
              <span
                className="perfil-cliente__foto perfil-cliente__foto--vacia"
                aria-hidden="true"
              >
                {inicialesCliente({
                  nombre: perfil.nombre || "?",
                  apellidos: perfil.apellidos || "",
                })}
              </span>
            )}
            <div>
              <h2>{nombreVisible}</h2>
              <p className="perfil-cliente__estado">
                {perfil.vinculado
                  ? perfil.estado
                    ? t(etiquetaEstadoPerfil(perfil))
                    : t("Vinculado")
                  : t("Sin vincular")}
              </p>
            </div>
          </div>

          {perfil.vinculado && (
            <div className="tarjeta-centro">
              <h2>{t("Foto de perfil")}</h2>
              <div className="centro-logo__acciones">
                <input
                  id="perfil-foto"
                  type="file"
                  accept="image/*"
                  className="campo__control centro-logo__archivo"
                  onChange={manejarSeleccionFoto}
                  disabled={subiendoFoto}
                  aria-label={t("Seleccionar foto de perfil")}
                />
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => void manejarSubirFoto()}
                  disabled={!fotoArchivo || subiendoFoto}
                  aria-busy={subiendoFoto}
                >
                  {subiendoFoto ? t("Subiendo…") : t("Subir foto")}
                </button>
                {errorFoto && (
                  <p className="campo__error" role="alert">
                    {t(errorFoto)}
                  </p>
                )}
                {!terminosOkFoto && (
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={() => {
                      aceptarTerminos(usuario.uid);
                      setTerminosOkFoto(true);
                      setErrorFoto(null);
                    }}
                  >
                    {t("Aceptar términos de uso")}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="tarjeta-centro">
            <h2>{t("Datos personales")}</h2>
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
            <form
              className="formulario"
              onSubmit={manejarEnvio}
              noValidate
            >
              <div className="rejilla-fechas">
                <div className="campo">
                  <label className="campo__etiqueta" htmlFor="perfil-nombre">
                    {t("Nombre")}
                  </label>
                  <input
                    id="perfil-nombre"
                    className="campo__control"
                    value={formulario.nombre}
                    onChange={(evento) =>
                      actualizarCampo("nombre", evento.target.value)
                    }
                    disabled={guardando}
                    aria-invalid={Boolean(errores.nombre)}
                  />
                  {errores.nombre && (
                    <p className="campo__error">{t(errores.nombre)}</p>
                  )}
                </div>
                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="perfil-apellidos"
                  >
                    {t("Apellidos")}
                  </label>
                  <input
                    id="perfil-apellidos"
                    className="campo__control"
                    value={formulario.apellidos}
                    onChange={(evento) =>
                      actualizarCampo("apellidos", evento.target.value)
                    }
                    disabled={guardando}
                    aria-invalid={Boolean(errores.apellidos)}
                  />
                  {errores.apellidos && (
                    <p className="campo__error">{t(errores.apellidos)}</p>
                  )}
                </div>
              </div>

              <div className="campo">
                <label className="campo__etiqueta" htmlFor="perfil-dni">
                  {t("DNI")}
                </label>
                <input
                  id="perfil-dni"
                  className="campo__control"
                  value={formulario.dni}
                  onChange={(evento) =>
                    actualizarCampo("dni", evento.target.value)
                  }
                  disabled={guardando || perfil.vinculado}
                  aria-invalid={Boolean(errores.dni)}
                />
                {perfil.vinculado && (
                  <p className="campo__ayuda">
                    {t(
                      "El DNI solo puede cambiarlo la administración del centro.",
                    )}
                  </p>
                )}
                {errores.dni && (
                  <p className="campo__error">{t(errores.dni)}</p>
                )}
              </div>

              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="perfil-telefono"
                >
                  {t("Teléfono")}
                </label>
                <input
                  id="perfil-telefono"
                  className="campo__control"
                  value={formulario.telefono}
                  onChange={(evento) =>
                    actualizarCampo("telefono", evento.target.value)
                  }
                  disabled={guardando}
                  aria-invalid={Boolean(errores.telefono)}
                />
                {errores.telefono && (
                  <p className="campo__error">{t(errores.telefono)}</p>
                )}
              </div>

              <div className="campo">
                <label className="campo__etiqueta" htmlFor="perfil-email">
                  {t("Email")}
                </label>
                <input
                  id="perfil-email"
                  type="email"
                  className="campo__control"
                  placeholder={t("Opcional")}
                  value={formulario.email}
                  onChange={(evento) =>
                    actualizarCampo("email", evento.target.value)
                  }
                  disabled={guardando}
                  aria-invalid={Boolean(errores.email)}
                />
                {errores.email && (
                  <p className="campo__error">{t(errores.email)}</p>
                )}
              </div>

              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="perfil-fecha-nacimiento"
                >
                  {t("Fecha de nacimiento (opcional)")}
                </label>
                <input
                  id="perfil-fecha-nacimiento"
                  type="date"
                  className="campo__control"
                  value={formulario.fechaNacimiento}
                  onChange={(evento) =>
                    actualizarCampo("fechaNacimiento", evento.target.value)
                  }
                  disabled={guardando}
                  aria-invalid={Boolean(errores.fechaNacimiento)}
                />
                {errores.fechaNacimiento && (
                  <p className="campo__error">
                    {t(errores.fechaNacimiento)}
                  </p>
                )}
              </div>

              <div className="acciones-formulario">
                <button
                  type="submit"
                  className="boton boton--primario"
                  disabled={guardando}
                  aria-busy={guardando}
                >
                  {guardando ? t("Guardando…") : t("Guardar cambios")}
                </button>
                <Link className="boton boton--secundario" to="/cliente">
                  {t("Volver")}
                </Link>
              </div>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
