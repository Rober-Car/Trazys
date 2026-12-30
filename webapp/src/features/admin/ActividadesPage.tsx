import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import {
  compararActividades,
  formatearPrecioActividad,
  normalizarDatosActividad,
  parsearPrecioActividad,
  precioActividadParaCampo,
  validarNombreActividad,
  type Actividad,
  type ErroresActividad,
} from "../../data/models/actividad";
import {
  MENSAJE_ACTUALIZAR_ACTIVIDAD,
  MENSAJE_BAJA_ACTIVIDAD,
  MENSAJE_CARGA_ACTIVIDADES,
  MENSAJE_CREAR_ACTIVIDAD,
  MENSAJE_ELIMINAR_ACTIVIDAD,
  MENSAJE_REACTIVAR_ACTIVIDAD,
  actualizarActividad,
  crearActividad,
  darDeBajaActividad,
  eliminarActividad,
  listarActividades,
  reactivarActividad,
} from "../../data/repositories/actividadRepository";

type ModoFormulario = "crear" | "editar";
type TipoConfirmacion = "baja" | "eliminar";

interface Confirmacion {
  tipo: TipoConfirmacion;
  actividad: Actividad;
}

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";
const MENSAJE_PRECIO = "Introduce un precio válido (0 o mayor).";

function ordenarActividades(actividades: Actividad[]): Actividad[] {
  return [...actividades].sort(compararActividades);
}

export function ActividadesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [modoFormulario, setModoFormulario] =
    useState<ModoFormulario | null>(null);
  const [actividadEditar, setActividadEditar] = useState<Actividad | null>(
    null,
  );
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [precio, setPrecio] = useState("");
  const [permiteCombinarDia, setPermiteCombinarDia] = useState(true);
  const [erroresCampos, setErroresCampos] = useState<ErroresActividad>({});
  const [guardando, setGuardando] = useState(false);

  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [reactivandoId, setReactivandoId] = useState<number | null>(null);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }

    let cancelado = false;
    void listarActividades(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultado.ok && resultado.actividades) {
        setActividades(resultado.actividades);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CARGA_ACTIVIDADES);
    });

    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintento]);

  const errorCargaVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function limpiarMensajes() {
    setMensajeError(null);
    setMensajeExito(null);
  }

  function abrirCrear() {
    limpiarMensajes();
    setModoFormulario("crear");
    setActividadEditar(null);
    setNombre("");
    setDescripcion("");
    setPrecio("");
    setPermiteCombinarDia(true);
    setErroresCampos({});
  }

  function abrirEditar(actividad: Actividad) {
    limpiarMensajes();
    setModoFormulario("editar");
    setActividadEditar(actividad);
    setNombre(actividad.nombre);
    setDescripcion(actividad.descripcion);
    setPrecio(precioActividadParaCampo(actividad.precio));
    setPermiteCombinarDia(actividad.permiteCombinarDia);
    setErroresCampos({});
  }

  function cerrarFormulario() {
    setModoFormulario(null);
    setActividadEditar(null);
    setErroresCampos({});
    setMensajeError(null);
  }

  function cambiarNombre(valor: string) {
    setNombre(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      nombre: undefined,
    }));
    setMensajeError(null);
  }

  function cambiarPrecio(valor: string) {
    setPrecio(valor);
    setErroresCampos((anteriores) => ({
      ...anteriores,
      precio: undefined,
    }));
    setMensajeError(null);
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando || !modoFormulario) {
      return;
    }

    limpiarMensajes();
    const errorNombre = validarNombreActividad(nombre);
    const precioNumero = parsearPrecioActividad(precio);
    const errorPrecio = precioNumero === null ? MENSAJE_PRECIO : null;
    setErroresCampos({
      nombre: errorNombre ?? undefined,
      precio: errorPrecio ?? undefined,
    });
    if (errorNombre || precioNumero === null) {
      return;
    }

    if (!esAdmin || !negocioId) {
      setMensajeError("No se ha podido identificar tu cuenta de administración.");
      return;
    }
    if (!baseDatos) {
      setMensajeError(MENSAJE_CONFIGURACION);
      return;
    }

    const datos = normalizarDatosActividad({
      nombre,
      descripcion,
      precio: precioNumero,
      permiteCombinarDia,
    });

    setGuardando(true);
    try {
      if (modoFormulario === "crear") {
        const resultado = await crearActividad(
          baseDatos,
          negocioId,
          datos,
        );
        const nuevaActividad = resultado.actividad;
        if (!resultado.ok || !nuevaActividad) {
          setMensajeError(resultado.mensaje ?? MENSAJE_CREAR_ACTIVIDAD);
          return;
        }
        setActividades((anteriores) =>
          ordenarActividades([...anteriores, nuevaActividad]),
        );
        setModoFormulario(null);
        setActividadEditar(null);
        setMensajeExito("Actividad creada correctamente.");
        return;
      }

      if (!actividadEditar) {
        setMensajeError(MENSAJE_ACTUALIZAR_ACTIVIDAD);
        return;
      }
      const resultado = await actualizarActividad(
        baseDatos,
        actividadEditar.idServicio,
        datos,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_ACTUALIZAR_ACTIVIDAD);
        return;
      }
      const actualizada: Actividad = {
        ...actividadEditar,
        ...datos,
      };
      setActividades((anteriores) =>
        ordenarActividades(
          anteriores.map((actividad) =>
            actividad.idServicio === actualizada.idServicio
              ? actualizada
              : actividad,
          ),
        ),
      );
      setModoFormulario(null);
      setActividadEditar(null);
      setMensajeExito("Cambios guardados correctamente.");
    } catch {
      setMensajeError(
        modoFormulario === "crear"
          ? MENSAJE_CREAR_ACTIVIDAD
          : MENSAJE_ACTUALIZAR_ACTIVIDAD,
      );
    } finally {
      setGuardando(false);
    }
  }

  function pedirConfirmacion(tipo: TipoConfirmacion, actividad: Actividad) {
    limpiarMensajes();
    setConfirmacion({ tipo, actividad });
  }

  async function confirmarAccion() {
    if (!confirmacion || !baseDatos || !negocioId || procesandoAccion) {
      return;
    }
    const { tipo, actividad } = confirmacion;
    limpiarMensajes();
    setProcesandoAccion(true);
    try {
      if (tipo === "baja") {
        const resultado = await darDeBajaActividad(
          baseDatos,
          negocioId,
          actividad.idServicio,
        );
        setConfirmacion(null);
        if (!resultado.ok) {
          setMensajeError(resultado.mensaje ?? MENSAJE_BAJA_ACTIVIDAD);
          return;
        }
        setActividades((anteriores) =>
          ordenarActividades(
            anteriores.map((elemento) =>
              elemento.idServicio === actividad.idServicio
                ? { ...elemento, activo: false }
                : elemento,
            ),
          ),
        );
        setMensajeExito(
          t("Se ha dado de baja «{nombre}».", {
            nombre: actividad.nombre,
          }),
        );
        return;
      }

      const resultado = await eliminarActividad(
        baseDatos,
        negocioId,
        actividad.idServicio,
      );
      setConfirmacion(null);
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_ELIMINAR_ACTIVIDAD);
        return;
      }
      setActividades((anteriores) =>
        anteriores.filter(
          (elemento) => elemento.idServicio !== actividad.idServicio,
        ),
      );
      setMensajeExito(
        t("Se ha eliminado «{nombre}».", { nombre: actividad.nombre }),
      );
    } catch {
      setConfirmacion(null);
      setMensajeError(
        tipo === "baja" ? MENSAJE_BAJA_ACTIVIDAD : MENSAJE_ELIMINAR_ACTIVIDAD,
      );
    } finally {
      setProcesandoAccion(false);
    }
  }

  async function manejarReactivar(actividad: Actividad) {
    if (
      !baseDatos ||
      !negocioId ||
      procesandoAccion ||
      reactivandoId !== null
    ) {
      return;
    }
    limpiarMensajes();
    setReactivandoId(actividad.idServicio);
    try {
      const resultado = await reactivarActividad(
        baseDatos,
        actividad.idServicio,
      );
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_REACTIVAR_ACTIVIDAD);
        return;
      }
      setActividades((anteriores) =>
        ordenarActividades(
          anteriores.map((elemento) =>
            elemento.idServicio === actividad.idServicio
              ? { ...elemento, activo: true }
              : elemento,
          ),
        ),
      );
      setMensajeExito(
        t("Se ha reactivado «{nombre}».", { nombre: actividad.nombre }),
      );
    } catch {
      setMensajeError(MENSAJE_REACTIVAR_ACTIVIDAD);
    } finally {
      setReactivandoId(null);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro"
        aria-labelledby="titulo-actividades"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-actividades">{t("Actividades")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las actividades.")}
        </div>
      </section>
    );
  }

  const activas = actividades.filter((actividad) => actividad.activo);
  const deBaja = actividades.filter((actividad) => !actividad.activo);
  const accionesBloqueadas =
    guardando || procesandoAccion || reactivandoId !== null;

  return (
    <section
      className="pagina-centro pagina-actividades"
      aria-labelledby="titulo-actividades"
    >
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-actividades">{t("Actividades")}</h1>
        <p>
          {t(
            "Gestiona el catálogo de actividades de tu centro: crea, edita, da de baja o reactiva servicios.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes crear actividades todavía. Primero debes crear tu centro para poder gestionar actividades.",
            )}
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
            {t("Cargando actividades…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargando && errorCargaVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCargaVisible)}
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

      {negocioId !== null && !cargando && !errorCargaVisible && (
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

          {!modoFormulario && (
            <div className="actividades-cabecera">
              <p className="texto-secundario">
                {actividades.length === 0
                  ? t("Todavía no hay actividades creadas.")
                  : actividades.length === 1
                    ? t("1 actividad en el catálogo.")
                    : t("{cantidad} actividades en el catálogo.", {
                        cantidad: actividades.length,
                      })}
              </p>
              <button
                type="button"
                className="boton boton--primario"
                onClick={abrirCrear}
                disabled={accionesBloqueadas}
              >
                {t("Nueva actividad")}
              </button>
            </div>
          )}

          {modoFormulario && (
            <div className="tarjeta-centro">
              <h2>
                {modoFormulario === "crear"
                  ? t("Nueva actividad")
                  : t("Editar actividad")}
              </h2>
              <p className="tarjeta-centro__descripcion">
                {modoFormulario === "crear"
                  ? t(
                      "Crea una actividad para que tus clientes puedan reservarla.",
                    )
                  : t(
                      "Actualiza los datos de la actividad. Los cambios no alteran las reservas ya realizadas.",
                    )}
              </p>
              <form
                className="formulario"
                onSubmit={manejarEnvio}
                noValidate
              >
                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="actividad-nombre"
                  >
                    {t("Nombre")}
                  </label>
                  <input
                    id="actividad-nombre"
                    name="nombre"
                    type="text"
                    className="campo__control"
                    placeholder={t("Ej: CrossFit, Sala de máquinas…")}
                    autoComplete="off"
                    value={nombre}
                    onChange={(evento) => cambiarNombre(evento.target.value)}
                    aria-invalid={Boolean(erroresCampos.nombre)}
                    aria-describedby={
                      erroresCampos.nombre
                        ? "actividad-nombre-error"
                        : undefined
                    }
                    disabled={guardando}
                  />
                  {erroresCampos.nombre && (
                    <p id="actividad-nombre-error" className="campo__error">
                      {t(erroresCampos.nombre)}
                    </p>
                  )}
                </div>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="actividad-descripcion"
                  >
                    {t("Descripción")}
                  </label>
                  <textarea
                    id="actividad-descripcion"
                    name="descripcion"
                    className="campo__control campo__area"
                    placeholder={t(
                      "Descripción opcional de la actividad",
                    )}
                    rows={3}
                    value={descripcion}
                    onChange={(evento) => setDescripcion(evento.target.value)}
                    disabled={guardando}
                  />
                </div>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="actividad-precio"
                  >
                    {t("Precio (€)")}
                  </label>
                  <input
                    id="actividad-precio"
                    name="precio"
                    type="text"
                    inputMode="decimal"
                    className="campo__control"
                    placeholder={t("Ej: 30")}
                    autoComplete="off"
                    value={precio}
                    onChange={(evento) => cambiarPrecio(evento.target.value)}
                    aria-invalid={Boolean(erroresCampos.precio)}
                    aria-describedby={
                      erroresCampos.precio
                        ? "actividad-precio-error"
                        : undefined
                    }
                    disabled={guardando}
                  />
                  {erroresCampos.precio && (
                    <p id="actividad-precio-error" className="campo__error">
                      {t(erroresCampos.precio)}
                    </p>
                  )}
                </div>

                <div className="campo-checkbox">
                  <input
                    id="actividad-combinar"
                    name="permiteCombinarDia"
                    type="checkbox"
                    checked={permiteCombinarDia}
                    onChange={(evento) =>
                      setPermiteCombinarDia(evento.target.checked)
                    }
                    disabled={guardando}
                  />
                  <label htmlFor="actividad-combinar">
                    {t(
                      "Permitir combinar con otras actividades el mismo día",
                    )}
                  </label>
                </div>

                <div className="acciones-formulario">
                  <button
                    type="submit"
                    className="boton boton--primario"
                    disabled={guardando}
                    aria-busy={guardando}
                  >
                    {guardando
                      ? modoFormulario === "crear"
                        ? t("Creando actividad…")
                        : t("Guardando cambios…")
                      : modoFormulario === "crear"
                        ? t("Crear actividad")
                        : t("Guardar cambios")}
                  </button>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={cerrarFormulario}
                    disabled={guardando}
                  >
                    {t("Cancelar")}
                  </button>
                </div>
              </form>
            </div>
          )}

          <section
            className="tarjeta-centro"
            aria-labelledby="titulo-actividades-activas"
          >
            <h2 id="titulo-actividades-activas">
              {t("Actividades activas")}
            </h2>
            {activas.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("No hay actividades activas.")}
              </p>
            ) : (
              <ul className="lista-actividades">
                {activas.map((actividad) => (
                  <li key={actividad.idServicio} className="actividad">
                    <div className="actividad__cabecera">
                      <h3>{actividad.nombre}</h3>
                      <span className="actividad__precio">
                        {formatearPrecioActividad(actividad.precio)}
                      </span>
                    </div>
                    {actividad.descripcion && (
                      <p className="actividad__descripcion">
                        {actividad.descripcion}
                      </p>
                    )}
                    <p className="actividad__meta">
                      {actividad.permiteCombinarDia
                        ? t(
                            "Permite combinar con otras actividades el mismo día.",
                          )
                        : t(
                            "No permite combinar con otras actividades el mismo día.",
                          )}
                    </p>
                    <div className="actividad__acciones">
                      <Link
                        className="boton boton--secundario"
                        to={`/admin/sesiones?servicio=${actividad.idServicio}`}
                      >
                        {t("Sesiones")}
                      </Link>
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={() => abrirEditar(actividad)}
                        disabled={accionesBloqueadas}
                      >
                        {t("Editar")}
                      </button>
                      <button
                        type="button"
                        className="boton boton--advertencia"
                        onClick={() => pedirConfirmacion("baja", actividad)}
                        disabled={accionesBloqueadas}
                      >
                        {t("Dar de baja")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="tarjeta-centro"
            aria-labelledby="titulo-actividades-baja"
          >
            <h2 id="titulo-actividades-baja">
              {t("Actividades de baja")}
            </h2>
            {deBaja.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("No hay actividades de baja.")}
              </p>
            ) : (
              <ul className="lista-actividades">
                {deBaja.map((actividad) => (
                  <li key={actividad.idServicio} className="actividad">
                    <div className="actividad__cabecera">
                      <h3>{actividad.nombre}</h3>
                      <span className="actividad__precio">
                        {formatearPrecioActividad(actividad.precio)}
                      </span>
                    </div>
                    {actividad.descripcion && (
                      <p className="actividad__descripcion">
                        {actividad.descripcion}
                      </p>
                    )}
                    <p className="actividad__meta">
                      {actividad.permiteCombinarDia
                        ? t(
                            "Permite combinar con otras actividades el mismo día.",
                          )
                        : t(
                            "No permite combinar con otras actividades el mismo día.",
                          )}
                    </p>
                    <div className="actividad__acciones">
                      <Link
                        className="boton boton--secundario"
                        to={`/admin/sesiones?servicio=${actividad.idServicio}`}
                      >
                        {t("Sesiones")}
                      </Link>
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={() => manejarReactivar(actividad)}
                        disabled={accionesBloqueadas}
                      >
                        {reactivandoId === actividad.idServicio
                          ? t("Reactivando…")
                          : t("Reactivar")}
                      </button>
                      <button
                        type="button"
                        className="boton boton--peligro"
                        onClick={() =>
                          pedirConfirmacion("eliminar", actividad)
                        }
                        disabled={accionesBloqueadas}
                      >
                        {t("Eliminar")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {confirmacion && (
        <DialogoConfirmacion
          titulo={
            confirmacion.tipo === "baja"
              ? t("Dar de baja la actividad")
              : t("Eliminar la actividad")
          }
          mensaje={
            confirmacion.tipo === "baja"
              ? t(
                  "¿Seguro que quieres dar de baja «{nombre}»? Se eliminarán sus sesiones futuras y las reservas asociadas. Las sesiones pasadas se conservarán.",
                  { nombre: confirmacion.actividad.nombre },
                )
              : t(
                  "¿Seguro que quieres eliminar «{nombre}»? Se eliminarán todas sus sesiones y reservas. Esta acción no se puede deshacer.",
                  { nombre: confirmacion.actividad.nombre },
                )
          }
          textoConfirmar={
            confirmacion.tipo === "baja" ? "Dar de baja" : "Eliminar"
          }
          textoOcupado={
            confirmacion.tipo === "baja"
              ? "Dando de baja…"
              : "Eliminando…"
          }
          peligro
          ocupado={procesandoAccion}
          onConfirmar={() => void confirmarAccion()}
          onCancelar={() => setConfirmacion(null)}
        />
      )}
    </section>
  );
}
