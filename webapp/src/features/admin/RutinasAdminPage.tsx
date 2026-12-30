import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import {
  coincideBusquedaCliente,
  nombreCompletoCliente,
  type Cliente,
} from "../../data/models/cliente";
import { DIAS_HORARIO, type DiaClave } from "../../data/models/horario";
import {
  compararRutinas,
  etiquetaDia,
  normalizarDatosRutina,
  parsearEjercicios,
  validarDatosRutina,
  type DatosRutina,
  type ErroresRutina,
  type Rutina,
} from "../../data/models/rutina";
import { listarClientes } from "../../data/repositories/clienteRepository";
import {
  actualizarRutina,
  crearRutina,
  eliminarRutina,
  listarRutinas,
} from "../../data/repositories/rutinaRepository";

interface FormularioRutina {
  nombre: string;
  descripcion: string;
  idCliente: string;
  dias: DiaClave[];
  ejercicios: string;
  activa: boolean;
}

const FORMULARIO_VACIO: FormularioRutina = {
  nombre: "",
  descripcion: "",
  idCliente: "",
  dias: [],
  ejercicios: "",
  activa: true,
};

function formularioDesdeRutina(rutina: Rutina): FormularioRutina {
  return {
    nombre: rutina.nombre,
    descripcion: rutina.descripcion,
    idCliente: rutina.idCliente === null ? "" : String(rutina.idCliente),
    dias: rutina.dias,
    ejercicios: rutina.ejercicios.join("\n"),
    activa: rutina.activa,
  };
}

export function RutinasAdminPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [rutinas, setRutinas] = useState<Rutina[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<FormularioRutina | null>(
    null,
  );
  const [rutinaEditar, setRutinaEditar] = useState<Rutina | null>(null);
  const [errores, setErrores] = useState<ErroresRutina>({});
  const [guardando, setGuardando] = useState(false);
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [rutinaEliminar, setRutinaEliminar] = useState<Rutina | null>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      listarRutinas(baseDatos, negocioId),
      listarClientes(baseDatos, negocioId).catch(() => ({
        ok: false,
        mensaje: "No se han podido cargar los clientes.",
        clientes: [] as Cliente[],
      })),
    ]).then(([resultadoRutinas, resultadoClientes]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      setClientes(resultadoClientes.clientes ?? []);
      if (resultadoRutinas.ok && resultadoRutinas.rutinas) {
        setRutinas(resultadoRutinas.rutinas);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(
        resultadoRutinas.mensaje ??
          "No se han podido cargar las rutinas. Inténtalo de nuevo.",
      );
    });
    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? "La aplicación web no tiene configurada la conexión con Firebase."
      : null);
  const clientesFiltrados = clientes.filter((cliente) =>
    coincideBusquedaCliente(cliente, busquedaCliente),
  );

  function recargar() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function abrirCrear() {
    setMensajeError(null);
    setMensajeExito(null);
    setRutinaEditar(null);
    setErrores({});
    setBusquedaCliente("");
    setFormulario({ ...FORMULARIO_VACIO, dias: [] });
  }

  function abrirEditar(rutina: Rutina) {
    setMensajeError(null);
    setMensajeExito(null);
    setRutinaEditar(rutina);
    setErrores({});
    setBusquedaCliente("");
    setFormulario(formularioDesdeRutina(rutina));
  }

  function cerrarFormulario() {
    setFormulario(null);
    setRutinaEditar(null);
    setErrores({});
  }

  function alternarDia(dia: DiaClave) {
    if (!formulario) {
      return;
    }
    setFormulario({
      ...formulario,
      dias: formulario.dias.includes(dia)
        ? formulario.dias.filter((elemento) => elemento !== dia)
        : [...formulario.dias, dia],
    });
    setErrores((anteriores) => ({ ...anteriores, dias: undefined }));
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!formulario || guardando || !baseDatos || !negocioId) {
      return;
    }
    setMensajeError(null);
    setMensajeExito(null);
    const datos: DatosRutina = normalizarDatosRutina({
      nombre: formulario.nombre,
      descripcion: formulario.descripcion,
      idCliente:
        formulario.idCliente === ""
          ? null
          : Number(formulario.idCliente),
      dias: formulario.dias,
      ejercicios: parsearEjercicios(formulario.ejercicios),
      activa: formulario.activa,
    });
    const erroresActuales = validarDatosRutina(datos);
    setErrores(erroresActuales);
    if (Object.keys(erroresActuales).length > 0) {
      return;
    }
    setGuardando(true);
    try {
      const resultado = rutinaEditar
        ? await actualizarRutina(baseDatos, rutinaEditar, datos)
        : await crearRutina(baseDatos, negocioId, datos);
      if (!resultado.ok || !resultado.rutina) {
        setMensajeError(
          t(
            resultado.mensaje ??
              "No se ha podido guardar la rutina. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      const guardada = resultado.rutina;
      setRutinas((anteriores) =>
        (rutinaEditar
          ? anteriores.map((elemento) =>
              elemento.idRutina === guardada.idRutina
                ? guardada
                : elemento,
            )
          : [...anteriores, guardada]
        ).sort(compararRutinas),
      );
      cerrarFormulario();
      setMensajeExito(
        rutinaEditar
          ? t("Rutina actualizada correctamente.")
          : t("Rutina creada correctamente."),
      );
    } catch {
      setMensajeError(
        t("No se ha podido guardar la rutina. Inténtalo de nuevo."),
      );
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarEliminar() {
    if (!baseDatos || !rutinaEliminar || eliminando) {
      return;
    }
    setEliminando(true);
    setMensajeError(null);
    setMensajeExito(null);
    try {
      const resultado = await eliminarRutina(baseDatos, rutinaEliminar);
      const eliminada = rutinaEliminar;
      setRutinaEliminar(null);
      if (!resultado.ok) {
        setMensajeError(
          t(
            resultado.mensaje ??
              "No se ha podido eliminar la rutina. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setRutinas((anteriores) =>
        anteriores.filter(
          (elemento) => elemento.idRutina !== eliminada.idRutina,
        ),
      );
      setMensajeExito(
        t("Rutina «{nombre}» eliminada.", { nombre: eliminada.nombre }),
      );
    } catch {
      setRutinaEliminar(null);
      setMensajeError(
        t("No se ha podido eliminar la rutina. Inténtalo de nuevo."),
      );
    } finally {
      setEliminando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section className="pagina-centro" aria-labelledby="titulo-rutinas-admin">
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-rutinas-admin">{t("Rutinas")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar las rutinas.")}
        </div>
      </section>
    );
  }

  const nombreCliente = (idCliente: number | null): string => {
    if (idCliente === null) {
      return t("Todos los clientes");
    }
    const cliente = clientes.find(
      (elemento) => elemento.idCliente === idCliente,
    );
    return cliente
      ? nombreCompletoCliente(cliente)
      : t("Cliente #{id}", { id: idCliente });
  };

  return (
    <section className="pagina-centro" aria-labelledby="titulo-rutinas-admin">
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-rutinas-admin">{t("Rutinas")}</h1>
        <p>
          {t(
            "Crea rutinas generales para el centro o asígnalas a un cliente concreto.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Primero debes crear tu centro para poder gestionar rutinas.",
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
            {t("Cargando rutinas…")}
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
                onClick={recargar}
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

          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={abrirCrear}
              disabled={guardando}
            >
              {t("Nueva rutina")}
            </button>
          </div>

          {formulario && (
            <div className="tarjeta-centro">
              <h2>
                {rutinaEditar ? t("Editar rutina") : t("Nueva rutina")}
              </h2>
              <form className="formulario" onSubmit={manejarEnvio} noValidate>
                <div className="campo">
                  <label className="campo__etiqueta" htmlFor="rutina-nombre">
                    {t("Nombre")}
                  </label>
                  <input
                    id="rutina-nombre"
                    className="campo__control"
                    value={formulario.nombre}
                    onChange={(evento) => {
                      setFormulario({
                        ...formulario,
                        nombre: evento.target.value,
                      });
                      setErrores((anteriores) => ({
                        ...anteriores,
                        nombre: undefined,
                      }));
                    }}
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
                    htmlFor="rutina-descripcion"
                  >
                    {t("Descripción")}
                  </label>
                  <textarea
                    id="rutina-descripcion"
                    className="campo__control campo__area"
                    rows={2}
                    value={formulario.descripcion}
                    onChange={(evento) =>
                      setFormulario({
                        ...formulario,
                        descripcion: evento.target.value,
                      })
                    }
                    disabled={guardando}
                  />
                </div>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="rutina-cliente-buscar"
                  >
                    {t("Asignar a")}
                  </label>
                  <input
                    id="rutina-cliente-buscar"
                    type="search"
                    className="campo__control"
                    placeholder={t("Buscar cliente por nombre o DNI")}
                    value={busquedaCliente}
                    onChange={(evento) =>
                      setBusquedaCliente(evento.target.value)
                    }
                    disabled={guardando}
                  />
                  <select
                    id="rutina-cliente"
                    className="campo__control"
                    aria-label={t("Asignar a")}
                    value={formulario.idCliente}
                    onChange={(evento) =>
                      setFormulario({
                        ...formulario,
                        idCliente: evento.target.value,
                      })
                    }
                    disabled={guardando}
                  >
                    <option value="">{t("Todos los clientes")}</option>
                    {clientesFiltrados.map((cliente) => (
                      <option
                        key={cliente.idCliente}
                        value={cliente.idCliente}
                      >
                        {nombreCompletoCliente(cliente)} · {cliente.dni}
                      </option>
                    ))}
                  </select>
                </div>

                <fieldset className="grupo-dias">
                  <legend className="campo__etiqueta">
                    {t("Días de la semana")}
                  </legend>
                  <div className="clientes-filtros">
                    {DIAS_HORARIO.map(({ clave }) => (
                      <button
                        key={clave}
                        type="button"
                        className={`filtro-chip${
                          formulario.dias.includes(clave)
                            ? " filtro-chip--activo"
                            : ""
                        }`}
                        aria-pressed={formulario.dias.includes(clave)}
                        onClick={() => alternarDia(clave)}
                        disabled={guardando}
                      >
                        {t(etiquetaDia(clave))}
                      </button>
                    ))}
                  </div>
                  {errores.dias && (
                    <p className="campo__error">{t(errores.dias)}</p>
                  )}
                </fieldset>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="rutina-ejercicios"
                  >
                    {t("Ejercicios (uno por línea)")}
                  </label>
                  <textarea
                    id="rutina-ejercicios"
                    className="campo__control campo__area"
                    rows={5}
                    placeholder={t("Ej: Press banca 4x10")}
                    value={formulario.ejercicios}
                    onChange={(evento) => {
                      setFormulario({
                        ...formulario,
                        ejercicios: evento.target.value,
                      });
                      setErrores((anteriores) => ({
                        ...anteriores,
                        ejercicios: undefined,
                      }));
                    }}
                    disabled={guardando}
                    aria-invalid={Boolean(errores.ejercicios)}
                  />
                  {errores.ejercicios && (
                    <p className="campo__error">{t(errores.ejercicios)}</p>
                  )}
                </div>

                <label className="campo-opcion">
                  <input
                    type="checkbox"
                    checked={formulario.activa}
                    onChange={(evento) =>
                      setFormulario({
                        ...formulario,
                        activa: evento.target.checked,
                      })
                    }
                    disabled={guardando}
                  />
                  <span>{t("Rutina activa")}</span>
                </label>

                <div className="acciones-formulario">
                  <button
                    type="submit"
                    className="boton boton--primario"
                    disabled={guardando}
                    aria-busy={guardando}
                  >
                    {guardando
                      ? t("Guardando…")
                      : rutinaEditar
                        ? t("Guardar cambios")
                        : t("Crear rutina")}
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

          {rutinas.length === 0 ? (
            <div className="tarjeta-centro">
              <h2>{t("Todavía no hay rutinas")}</h2>
              <p className="tarjeta-centro__descripcion">
                {t("Pulsa «Nueva rutina» para crear la primera.")}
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
                        {nombreCliente(rutina.idCliente)} ·{" "}
                        {rutina.activa
                          ? t("Activa")
                          : t("Inactiva")}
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
                    <ul>
                      {rutina.ejercicios.map((ejercicio, indice) => (
                        <li key={`${rutina.idRutina}-${indice}`}>
                          {ejercicio}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="cliente__acciones">
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() => abrirEditar(rutina)}
                      disabled={guardando}
                    >
                      {t("Editar")}
                    </button>
                    <button
                      type="button"
                      className="boton boton--peligro"
                      onClick={() => setRutinaEliminar(rutina)}
                      disabled={guardando}
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {rutinaEliminar && (
        <DialogoConfirmacion
          titulo={t("Eliminar rutina")}
          mensaje={t(
            "¿Seguro que quieres eliminar la rutina «{nombre}»? Esta acción no se puede deshacer.",
            { nombre: rutinaEliminar.nombre },
          )}
          textoConfirmar="Eliminar"
          textoOcupado="Eliminando…"
          peligro
          ocupado={eliminando}
          onConfirmar={() => void confirmarEliminar()}
          onCancelar={() => setRutinaEliminar(null)}
        />
      )}
    </section>
  );
}
