import {
  Archive,
  ArrowDownAZ,
  ArrowUpAZ,
  Building2,
  Eye,
  Pencil,
  Phone,
  RotateCcw,
  Search,
  Undo2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import { CabeceraPagina } from "../../components/ui/CabeceraPagina";
import { EstadoVacio } from "../../components/ui/EstadoVacio";
import { InsigniaEstado } from "../../components/ui/InsigniaEstado";
import {
  MenuAcciones,
  type AccionMenu,
} from "../../components/ui/MenuAcciones";
import { TarjetaPanel } from "../../components/ui/TarjetaPanel";
import {
  coincideBusquedaCliente,
  compararClientes,
  cumpleFiltroCliente,
  esMorosoActual,
  etiquetaEstadoCliente,
  inicialesCliente,
  nombreCompletoCliente,
  type Cliente,
  type FiltroClientes,
  type FiltroVinculacion,
} from "../../data/models/cliente";
import {
  fechaActualMs,
  formatearFechaInput,
  inicioDeHoy,
  parsearFechaLocalInput,
} from "../../data/models/fecha";
import {
  MENSAJE_BAJA_CLIENTE,
  MENSAJE_CARGA_CLIENTES,
  MENSAJE_ESTADO_CLIENTE,
  activarCliente,
  archivarCliente,
  darDeBajaCliente,
  listarClientes,
  restaurarCliente,
} from "../../data/repositories/clienteRepository";
import { reconciliarResumenesEconomicosClientes } from "../../data/repositories/movimientoRepository";

type AccionEstado =
  | "baja"
  | "archivar"
  | "activar"
  | "reactivar"
  | "restaurar";

interface Confirmacion {
  tipo: AccionEstado;
  cliente: Cliente;
}

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

const FILTROS: ReadonlyArray<{ valor: FiltroClientes; etiqueta: string }> = [
  { valor: "TODOS", etiqueta: "Todos" },
  { valor: "ACTIVO", etiqueta: "Activos" },
  { valor: "BAJA", etiqueta: "Bajas" },
  { valor: "MOROSO", etiqueta: "Morosos" },
  { valor: "POR_IMPAGO", etiqueta: "Por impago" },
  { valor: "ARCHIVADO", etiqueta: "Archivados" },
];

function contarPorFiltro(
  clientes: Cliente[],
  filtro: FiltroClientes,
  ahora: number,
): number {
  return clientes.filter((cliente) =>
    cumpleFiltroCliente(cliente, filtro, "TODOS", ahora),
  ).length;
}

export function ClientesPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroClientes>("TODOS");
  const [vinculacion, setVinculacion] =
    useState<FiltroVinculacion>("TODOS");
  const [ordenDescendente, setOrdenDescendente] = useState(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] =
    useState<Confirmacion | null>(null);
  const [fechaBaja, setFechaBaja] = useState("");
  const [errorFechaBaja, setErrorFechaBaja] = useState<string | null>(
    null,
  );
  const [procesando, setProcesando] = useState(false);
  const [menuAbiertoId, setMenuAbiertoId] = useState<number | null>(null);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }

    let cancelado = false;
    void listarClientes(baseDatos, negocioId).then((resultado) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultado.ok && resultado.clientes) {
        const cargados = resultado.clientes;
        setClientes(cargados);
        setErrorCarga(null);
        void reconciliarResumenesEconomicosClientes(
          baseDatos,
          negocioId,
          cargados,
        ).then((reconciliacion) => {
          if (cancelado || !reconciliacion.ok) {
            return;
          }
          const actualizaciones = reconciliacion.actualizaciones;
          if (Object.keys(actualizaciones).length === 0) {
            return;
          }
          setClientes((anteriores) =>
            anteriores.map((cliente) => {
              const resumen = actualizaciones[cliente.idCliente];
              return resumen ? { ...cliente, ...resumen } : cliente;
            }),
          );
        });
        return;
      }
      setErrorCarga(resultado.mensaje ?? MENSAJE_CARGA_CLIENTES);
    });

    return () => {
      cancelado = true;
    };
  }, [esAdmin, negocioId, baseDatos, reintento]);

  const errorVisible =
    errorCarga ??
    (negocioId !== null && baseDatos === null
      ? MENSAJE_CONFIGURACION
      : null);

  const ahora = fechaActualMs();
  const filtrados = clientes
    .filter(
      (cliente) =>
        cumpleFiltroCliente(cliente, filtro, vinculacion, ahora) &&
        coincideBusquedaCliente(cliente, busqueda),
    )
    .sort((a, b) => compararClientes(a, b, ordenDescendente));

  const hoyInput = formatearFechaInput(inicioDeHoy());

  function limpiarMensajes() {
    setMensajeError(null);
    setMensajeExito(null);
  }

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function abrirConfirmacion(tipo: AccionEstado, cliente: Cliente) {
    limpiarMensajes();
    setFechaBaja(hoyInput);
    setErrorFechaBaja(null);
    setConfirmacion({ tipo, cliente });
  }

  function cerrarConfirmacion() {
    if (procesando) {
      return;
    }
    setConfirmacion(null);
    setErrorFechaBaja(null);
  }

  async function confirmarAccion() {
    if (!confirmacion || procesando || !baseDatos || !negocioId) {
      return;
    }
    const { tipo, cliente } = confirmacion;
    limpiarMensajes();
    setErrorFechaBaja(null);

    if (tipo === "baja") {
      const fechaMs = parsearFechaLocalInput(fechaBaja);
      if (fechaMs === null) {
        setErrorFechaBaja("Introduce una fecha de baja válida.");
        return;
      }
      if (fechaMs > inicioDeHoy()) {
        setErrorFechaBaja(
          "La fecha de baja no puede ser futura.",
        );
        return;
      }
      setProcesando(true);
      try {
        const resultado = await darDeBajaCliente(
          baseDatos,
          negocioId,
          cliente,
          fechaMs,
        );
        setConfirmacion(null);
        if (!resultado.ok) {
          setMensajeError(resultado.mensaje ?? MENSAJE_BAJA_CLIENTE);
          return;
        }
        setClientes((anteriores) =>
          anteriores.map((elemento) =>
            elemento.idCliente === cliente.idCliente
              ? { ...elemento, estado: "BAJA", fechaBaja: fechaMs }
              : elemento,
          ),
        );
        setMensajeExito(
          t("Se ha dado de baja a «{nombre}».", {
            nombre: nombreCompletoCliente(cliente),
          }),
        );
      } catch {
        setConfirmacion(null);
        setMensajeError(MENSAJE_BAJA_CLIENTE);
      } finally {
        setProcesando(false);
      }
      return;
    }

    setProcesando(true);
    try {
      const resultado =
        tipo === "archivar"
          ? await archivarCliente(baseDatos, cliente)
          : tipo === "restaurar"
            ? await restaurarCliente(baseDatos, cliente)
            : await activarCliente(baseDatos, cliente);
      setConfirmacion(null);
      if (!resultado.ok) {
        setMensajeError(resultado.mensaje ?? MENSAJE_ESTADO_CLIENTE);
        return;
      }
      const nuevoEstado = tipo === "archivar" ? "ARCHIVADO" : "ACTIVO";
      const fechaAlta =
        tipo === "activar" || tipo === "reactivar"
          ? Date.now()
          : cliente.fechaAlta;
      setClientes((anteriores) =>
        anteriores.map((elemento) =>
          elemento.idCliente === cliente.idCliente
            ? { ...elemento, estado: nuevoEstado, fechaAlta }
            : elemento,
        ),
      );
      const nombre = nombreCompletoCliente(cliente);
      setMensajeExito(
        tipo === "archivar"
          ? t("Se ha archivado a «{nombre}».", { nombre })
          : tipo === "restaurar"
            ? t("Se ha restaurado a «{nombre}».", { nombre })
            : tipo === "reactivar"
              ? t("Se ha reactivado a «{nombre}».", { nombre })
              : t("Se ha activado a «{nombre}».", { nombre }),
      );
    } catch {
      setConfirmacion(null);
      setMensajeError(MENSAJE_ESTADO_CLIENTE);
    } finally {
      setProcesando(false);
    }
  }

  function contenidoConfirmacion(): {
    titulo: string;
    mensaje: string;
    textoConfirmar: string;
    textoOcupado: string;
    peligro: boolean;
    children?: ReactNode;
  } | null {
    if (!confirmacion) {
      return null;
    }
    const nombre = nombreCompletoCliente(confirmacion.cliente);
    switch (confirmacion.tipo) {
      case "baja":
        return {
          titulo: t("Dar de baja al cliente"),
          mensaje: t(
            "¿Seguro que quieres dar de baja a «{nombre}»? Se cancelarán sus reservas futuras y se conservarán los servicios contratados.",
            { nombre },
          ),
          textoConfirmar: "Dar de baja",
          textoOcupado: "Dando de baja…",
          peligro: true,
          children: (
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="cliente-baja-fecha"
              >
                {t("Fecha de baja")}
              </label>
              <input
                id="cliente-baja-fecha"
                name="fechaBaja"
                type="date"
                className="campo__control"
                max={hoyInput}
                value={fechaBaja}
                onChange={(evento) => {
                  setFechaBaja(evento.target.value);
                  setErrorFechaBaja(null);
                }}
                aria-invalid={Boolean(errorFechaBaja)}
                aria-describedby={
                  errorFechaBaja ? "cliente-baja-fecha-error" : undefined
                }
                disabled={procesando}
              />
              {errorFechaBaja && (
                <p id="cliente-baja-fecha-error" className="campo__error">
                  {t(errorFechaBaja)}
                </p>
              )}
            </div>
          ),
        };
      case "archivar":
        return {
          titulo: t("Archivar cliente"),
          mensaje: t(
            "¿Seguro que quieres archivar a «{nombre}»? Dejará de mostrarse en la lista principal y podrás restaurarlo.",
            { nombre },
          ),
          textoConfirmar: "Archivar",
          textoOcupado: "Archivando…",
          peligro: false,
        };
      case "activar":
        return {
          titulo: t("Activar cliente"),
          mensaje: t(
            "¿Quieres activar a «{nombre}» como cliente activo?",
            { nombre },
          ),
          textoConfirmar: "Activar",
          textoOcupado: "Activando…",
          peligro: false,
        };
      case "reactivar":
        return {
          titulo: t("Reactivar cliente"),
          mensaje: t(
            "¿Quieres reactivar a «{nombre}»? Se conservará la fecha de baja anterior como histórico.",
            { nombre },
          ),
          textoConfirmar: "Reactivar",
          textoOcupado: "Reactivando…",
          peligro: false,
        };
      case "restaurar":
        return {
          titulo: t("Restaurar cliente"),
          mensaje: t(
            "¿Quieres restaurar a «{nombre}» como cliente activo?",
            { nombre },
          ),
          textoConfirmar: "Restaurar",
          textoOcupado: "Restaurando…",
          peligro: false,
        };
    }
  }

  const dialogo = contenidoConfirmacion();

  function tonoEstado(cliente: Cliente) {
    switch (cliente.estado) {
      case "ACTIVO":
        return "exito" as const;
      case "BAJA":
        return "aviso" as const;
      case "REGISTRADO":
        return "primario" as const;
      case "ARCHIVADO":
        return "neutro" as const;
    }
  }

  function accionesCliente(cliente: Cliente): AccionMenu[] {
    const rutaFicha = `/admin/clientes/${cliente.idCliente}/editar`;
    const acciones: AccionMenu[] = [
      {
        clave: "ver",
        etiqueta: t("Ver ficha"),
        icono: Eye,
        to: rutaFicha,
      },
      {
        clave: "editar",
        etiqueta: t("Editar"),
        icono: Pencil,
        to: rutaFicha,
      },
    ];

    if (cliente.estado === "ACTIVO") {
      acciones.push(
        {
          clave: "baja",
          etiqueta: t("Dar de baja"),
          icono: UserMinus,
          peligro: true,
          disabled: procesando,
          onClick: () => abrirConfirmacion("baja", cliente),
        },
        {
          clave: "archivar",
          etiqueta: t("Archivar"),
          icono: Archive,
          disabled: procesando,
          onClick: () => abrirConfirmacion("archivar", cliente),
        },
      );
    }

    if (cliente.estado === "REGISTRADO") {
      acciones.push(
        {
          clave: "activar",
          etiqueta: t("Activar"),
          icono: UserCheck,
          disabled: procesando,
          onClick: () => abrirConfirmacion("activar", cliente),
        },
        {
          clave: "archivar",
          etiqueta: t("Archivar"),
          icono: Archive,
          disabled: procesando,
          onClick: () => abrirConfirmacion("archivar", cliente),
        },
      );
    }

    if (cliente.estado === "BAJA") {
      acciones.push({
        clave: "reactivar",
        etiqueta: t("Reactivar"),
        icono: RotateCcw,
        disabled: procesando,
        onClick: () => abrirConfirmacion("reactivar", cliente),
      });
    }

    if (cliente.estado === "ARCHIVADO") {
      acciones.push({
        clave: "restaurar",
        etiqueta: t("Restaurar"),
        icono: Undo2,
        disabled: procesando,
        onClick: () => abrirConfirmacion("restaurar", cliente),
      });
    }

    return acciones;
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <div className="ui-pagina clientes-pagina">
        <CabeceraPagina
          sobrelinea={t("Administración")}
          titulo={t("Clientes")}
          idTitulo="titulo-clientes"
        />
        <div className="ui-alerta ui-alerta--error" role="alert">
          {t("No tienes permisos para gestionar los clientes.")}
        </div>
      </div>
    );
  }

  const mostrarListado =
    negocioId !== null && !cargando && !errorVisible;

  return (
    <div className="ui-pagina clientes-pagina">
      <CabeceraPagina
        sobrelinea={t("Administración")}
        titulo={t("Clientes")}
        descripcion={t(
          "Consulta, crea y edita las fichas de tus clientes.",
        )}
        idTitulo="titulo-clientes"
        acciones={
          mostrarListado ? (
            <Link
              className="ui-boton ui-boton--primario"
              to="/admin/clientes/nuevo"
            >
              <UserPlus size={16} strokeWidth={1.9} aria-hidden="true" />
              {t("Nuevo cliente")}
            </Link>
          ) : undefined
        }
      />

      {negocioId === null && (
        <TarjetaPanel
          titulo={t("Crea tu centro para empezar")}
          icono={Building2}
        >
          <div className="clientes-estado">
            <p className="clientes-estado__texto">
              {t(
                "No puedes gestionar clientes todavía. Primero debes crear tu centro para poder dar de alta clientes.",
              )}
            </p>
            <Link className="ui-boton ui-boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </TarjetaPanel>
      )}

      {negocioId !== null && cargando && (
        <div className="ui-panel clientes-estado">
          <p className="ui-panel__cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando clientes…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargando && errorVisible && (
        <div className="ui-panel clientes-estado">
          <div className="ui-alerta ui-alerta--error" role="alert">
            {t(errorVisible)}
          </div>
          {baseDatos && (
            <div className="clientes-estado__acciones">
              <button
                type="button"
                className="ui-boton ui-boton--primario"
                onClick={manejarReintento}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {mostrarListado && (
        <>
          {mensajeExito && (
            <div className="ui-alerta ui-alerta--exito" role="status">
              {t(mensajeExito)}
            </div>
          )}
          {mensajeError && (
            <div className="ui-alerta ui-alerta--error" role="alert">
              {t(mensajeError)}
            </div>
          )}

          <section
            className="ui-panel clientes-controles"
            aria-label={t("Buscar y filtrar clientes")}
          >
            <div className="clientes-controles__fila">
              <div className="campo clientes-busqueda">
                <label
                  className="campo__etiqueta"
                  htmlFor="clientes-busqueda"
                >
                  {t("Buscar")}
                </label>
                <div className="clientes-busqueda__caja">
                  <Search
                    className="clientes-busqueda__icono"
                    size={16}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <input
                    id="clientes-busqueda"
                    name="busqueda"
                    type="search"
                    className="campo__control clientes-busqueda__control"
                    placeholder={t(
                      "Nombre, apellidos, DNI, teléfono o email",
                    )}
                    value={busqueda}
                    onChange={(evento) =>
                      setBusqueda(evento.target.value)
                    }
                  />
                </div>
              </div>
              <div className="campo clientes-vinculacion">
                <label
                  className="campo__etiqueta"
                  htmlFor="clientes-vinculacion"
                >
                  {t("Vinculación")}
                </label>
                <select
                  id="clientes-vinculacion"
                  className="campo__control"
                  value={vinculacion}
                  onChange={(evento) =>
                    setVinculacion(
                      evento.target.value as FiltroVinculacion,
                    )
                  }
                >
                  <option value="TODOS">{t("Todos")}</option>
                  <option value="VINCULADOS">{t("Vinculados")}</option>
                  <option value="NO_VINCULADOS">
                    {t("No vinculados")}
                  </option>
                </select>
              </div>
              <button
                type="button"
                className="ui-boton ui-boton--secundario clientes-orden"
                onClick={() =>
                  setOrdenDescendente((valor) => !valor)
                }
              >
                {ordenDescendente ? (
                  <ArrowUpAZ
                    size={16}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowDownAZ
                    size={16}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                )}
                {t("Orden:")} {ordenDescendente ? "Z → A" : "A → Z"}
              </button>
            </div>

            <div
              className="clientes-filtros"
              role="group"
              aria-label={t("Filtrar por estado")}
            >
              {FILTROS.map(({ valor, etiqueta }) => (
                <button
                  key={valor}
                  type="button"
                  className={`clientes-filtro${
                    filtro === valor
                      ? " clientes-filtro--activo"
                      : ""
                  }`}
                  aria-pressed={filtro === valor}
                  onClick={() => setFiltro(valor)}
                >
                  {t(etiqueta)} ({contarPorFiltro(clientes, valor, ahora)})
                </button>
              ))}
            </div>
          </section>

          {clientes.length === 0 && (
            <TarjetaPanel
              titulo={t("Todavía no hay clientes")}
              icono={Users}
            >
              <p className="clientes-estado__texto">
                {t(
                  "Pulsa «Nuevo cliente» para crear la primera ficha.",
                )}
              </p>
            </TarjetaPanel>
          )}

          {clientes.length > 0 && filtrados.length === 0 && (
            <div className="ui-panel">
              <EstadoVacio
                icono={Search}
                titulo={t("No se encontraron resultados.")}
                compacto
              />
            </div>
          )}

          {filtrados.length > 0 && (
            <ul className="clientes-lista" aria-label={t("Clientes")}>
              {filtrados.map((cliente) => {
                const nombre = nombreCompletoCliente(cliente);
                return (
                  <li key={cliente.idCliente} className="clientes-fila">
                    <div className="clientes-fila__identidad">
                      {cliente.foto ? (
                        <img
                          className="clientes-avatar clientes-avatar--foto"
                          src={cliente.foto}
                          alt={t("Foto de {nombre}", { nombre })}
                        />
                      ) : (
                        <span
                          className="clientes-avatar clientes-avatar--iniciales"
                          aria-hidden="true"
                        >
                          {inicialesCliente(cliente)}
                        </span>
                      )}
                      <div className="clientes-fila__datos">
                        <h3>{nombre}</h3>
                        <p className="clientes-fila__telefono">
                          <Phone
                            size={13}
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span>{cliente.telefono || "—"}</span>
                        </p>
                      </div>
                    </div>

                    <div className="clientes-fila__estado">
                      <InsigniaEstado tono={tonoEstado(cliente)}>
                        {t(etiquetaEstadoCliente(cliente.estado))}
                      </InsigniaEstado>
                      {esMorosoActual(cliente, ahora) && (
                        <InsigniaEstado tono="peligro">
                          {t("Moroso")}
                        </InsigniaEstado>
                      )}
                    </div>

                    <div className="clientes-fila__acciones">
                      <MenuAcciones
                        etiqueta={t("Acciones de {nombre}", {
                          nombre,
                        })}
                        abierto={menuAbiertoId === cliente.idCliente}
                        acciones={accionesCliente(cliente)}
                        onAlternar={() =>
                          setMenuAbiertoId((actual) =>
                            actual === cliente.idCliente
                              ? null
                              : cliente.idCliente,
                          )
                        }
                        onCerrar={() => setMenuAbiertoId(null)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {dialogo && confirmacion && (
        <DialogoConfirmacion
          titulo={dialogo.titulo}
          mensaje={dialogo.mensaje}
          textoConfirmar={dialogo.textoConfirmar}
          textoOcupado={dialogo.textoOcupado}
          peligro={dialogo.peligro}
          ocupado={procesando}
          onConfirmar={() => void confirmarAccion()}
          onCancelar={cerrarConfirmacion}
        >
          {dialogo.children}
        </DialogoConfirmacion>
      )}
    </div>
  );
}
