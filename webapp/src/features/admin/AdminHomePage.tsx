import {
  Activity,
  Bell,
  CalendarDays,
  Clock3,
  Inbox,
  RefreshCw,
  ScanLine,
  UserX,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { CabeceraPagina } from "../../components/ui/CabeceraPagina";
import { EstadoVacio } from "../../components/ui/EstadoVacio";
import { InsigniaEstado } from "../../components/ui/InsigniaEstado";
import { TarjetaKpi } from "../../components/ui/TarjetaKpi";
import { TarjetaPanel } from "../../components/ui/TarjetaPanel";
import type { Actividad } from "../../data/models/actividad";
import {
  nombreCompletoCliente,
  type Cliente,
} from "../../data/models/cliente";
import {
  fechaActualMs,
  formatearFechaLocal,
  inicioDeHoy,
} from "../../data/models/fecha";
import type { Gasto } from "../../data/models/gasto";
import {
  formatearImporteMovimiento,
  type Movimiento,
} from "../../data/models/movimiento";
import {
  etiquetaTipoNotificacion,
  fechaRelevanteNotificacion,
  formatearFechaHoraLocal,
  type NotificacionAdmin,
} from "../../data/models/notificacion";
import type { Sesion } from "../../data/models/sesion";
import {
  etiquetaEstadoSolicitud,
  type SolicitudBaja,
} from "../../data/models/solicitud";
import { listarActividades } from "../../data/repositories/actividadRepository";
import { listarClientes } from "../../data/repositories/clienteRepository";
import { listarGastos } from "../../data/repositories/gastoRepository";
import { listarMovimientos } from "../../data/repositories/movimientoRepository";
import { listarNotificaciones } from "../../data/repositories/notificacionRepository";
import { listarSesionesActividad } from "../../data/repositories/sesionRepository";
import { listarSolicitudes } from "../../data/repositories/solicitudRepository";

interface DatosPanel {
  clientes: Cliente[];
  actividades: Actividad[];
  sesiones: Sesion[];
  movimientos: Movimiento[];
  gastos: Gasto[];
  solicitudes: SolicitudBaja[];
  notificaciones: NotificacionAdmin[];
}

const DATOS_VACIOS: DatosPanel = {
  clientes: [],
  actividades: [],
  sesiones: [],
  movimientos: [],
  gastos: [],
  solicitudes: [],
  notificaciones: [],
};

type ElementoActividad = {
  id: string;
  icono: LucideIcon;
  titulo: string;
  detalle: string;
  importe: string;
  fecha: number;
};

export function AdminHomePage() {
  const { estado } = useAuth();
  const { t, idioma } = useIdioma();
  const usuario =
    estado.tipo === "autenticado" ? estado.usuario : null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [datos, setDatos] = useState<DatosPanel>(DATOS_VACIOS);
  const [cargando, setCargando] = useState(
    Boolean(negocioId && baseDatos),
  );
  const [errorParcial, setErrorParcial] = useState(false);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!negocioId || !baseDatos) {
      return;
    }
    let cancelado = false;
    void (async () => {
      const [
        clientes,
        actividades,
        movimientos,
        gastos,
        solicitudes,
        notificaciones,
      ] = await Promise.all([
        listarClientes(baseDatos, negocioId).catch(() => null),
        listarActividades(baseDatos, negocioId).catch(() => null),
        listarMovimientos(baseDatos, negocioId).catch(() => null),
        listarGastos(baseDatos, negocioId).catch(() => null),
        listarSolicitudes(baseDatos, negocioId).catch(() => null),
        listarNotificaciones(baseDatos, negocioId).catch(() => null),
      ]);
      const listaActividades = actividades?.ok
        ? (actividades.actividades ?? [])
        : [];
      const resultadosSesiones = await Promise.all(
        listaActividades.map((actividad) =>
          listarSesionesActividad(
            baseDatos,
            negocioId,
            actividad.idServicio,
          ).catch(() => null),
        ),
      );
      if (cancelado) {
        return;
      }
      const sesiones = resultadosSesiones.flatMap((resultado) =>
        resultado?.ok ? (resultado.sesiones ?? []) : [],
      );
      const hayError =
        !clientes?.ok ||
        !actividades?.ok ||
        !movimientos?.ok ||
        !gastos?.ok ||
        !solicitudes?.ok ||
        !notificaciones?.ok ||
        resultadosSesiones.some((resultado) => !resultado?.ok);
      setErrorParcial(hayError);
      setDatos({
        clientes: clientes?.ok ? (clientes.clientes ?? []) : [],
        actividades: listaActividades,
        sesiones,
        movimientos: movimientos?.ok
          ? (movimientos.movimientos ?? [])
          : [],
        gastos: gastos?.ok ? (gastos.gastos ?? []) : [],
        solicitudes: solicitudes?.ok
          ? (solicitudes.solicitudes ?? [])
          : [],
        notificaciones: notificaciones?.ok
          ? (notificaciones.notificaciones ?? [])
          : [],
      });
      setCargando(false);
    })();
    return () => {
      cancelado = true;
    };
  }, [negocioId, baseDatos, recarga]);

  function recargarPanel() {
    setCargando(true);
    setErrorParcial(false);
    setRecarga((valor) => valor + 1);
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return null;
  }

  if (negocioId === null) {
    return (
      <div className="ui-pagina">
        <CabeceraPagina
          sobrelinea={t("Administración")}
          titulo={t("Panel principal")}
          descripcion={t(
            "Crea tu centro para empezar a gestionar clientes, sesiones y economía.",
          )}
          idTitulo="titulo-admin"
        />
        <div className="ui-panel">
          <EstadoVacio
            icono={ScanLine}
            titulo={t("Crea tu centro para empezar")}
            descripcion={t(
              "Tu cuenta todavía no tiene un centro asociado. Configúralo para activar el panel.",
            )}
            accion={
              <Link
                className="ui-boton ui-boton--primario"
                to="/admin/centro"
              >
                {t("Ir a Centro")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const inicioHoy = inicioDeHoy();
  const ahora = fechaActualMs();

  const clientesActivos = datos.clientes.filter(
    (cliente) => cliente.estado === "ACTIVO",
  );
  const clientesMorosos = datos.clientes.filter(
    (cliente) => cliente.moroso,
  );
  const proximasSesiones = [...datos.sesiones]
    .filter((sesion) => sesion.fecha >= inicioHoy)
    .sort(
      (a, b) =>
        a.fecha - b.fecha || a.hora.localeCompare(b.hora),
    );
  const solicitudesPendientes = datos.solicitudes.filter(
    (solicitud) => solicitud.estado === "PENDIENTE",
  );

  const actividadesPorId = new Map(
    datos.actividades.map((actividad) => [
      actividad.idServicio,
      actividad.nombre,
    ]),
  );
  const clientesPorId = new Map(
    datos.clientes.map((cliente) => [cliente.idCliente, cliente]),
  );

  const nombreUsuario =
    usuario.email?.split("@")[0]?.trim() || t("Administración");
  const fechaHoy = new Intl.DateTimeFormat(
    idioma === "en" ? "en-GB" : "es-ES",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  ).format(ahora);
  const fechaHoyCapitalizada =
    fechaHoy.charAt(0).toUpperCase() + fechaHoy.slice(1);

  const actividadReciente: ElementoActividad[] = [
    ...datos.movimientos.map((movimiento) => {
      const cliente =
        `${movimiento.nombreCliente} ${movimiento.apellidosCliente}`.trim() ||
        t("Cliente #{id}", { id: movimiento.idCliente });
      return {
        id: `mov-${movimiento.idMovimiento}`,
        icono: Wallet,
        titulo: t("Cobro de {cliente}", { cliente }),
        detalle: formatearFechaLocal(movimiento.fechaInicio),
        importe: formatearImporteMovimiento(movimiento.precioFinal),
        fecha: movimiento.fechaRegistro || movimiento.fechaInicio,
      };
    }),
    ...datos.gastos.map((gasto) => ({
      id: `gasto-${gasto.idGasto}`,
      icono: Wallet,
      titulo: t("Gasto: {concepto}", { concepto: gasto.concepto }),
      detalle: formatearFechaLocal(gasto.fecha),
      importe: `-${formatearImporteMovimiento(gasto.importe)}`,
      fecha: gasto.fecha,
    })),
  ]
    .sort((a, b) => b.fecha - a.fecha)
    .slice(0, 5);

  return (
    <div className="ui-pagina ui-panel-principal">
      <CabeceraPagina
        sobrelinea={t("Hola, {nombre}", { nombre: nombreUsuario })}
        titulo={t("Panel principal")}
        descripcion={t(
          "Resumen operativo de tu centro en tiempo real.",
        )}
        idTitulo="titulo-admin"
        meta={
          <>
            <CalendarDays size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>{fechaHoyCapitalizada}</span>
          </>
        }
        acciones={
          <button
            type="button"
            className="ui-boton ui-boton--secundario"
            onClick={recargarPanel}
            disabled={cargando}
          >
            <RefreshCw
              size={16}
              strokeWidth={1.9}
              aria-hidden="true"
            />
            {t("Actualizar")}
          </button>
        }
      />

      {errorParcial && (
        <div className="ui-alerta ui-alerta--aviso" role="status">
          {t(
            "Algunos datos del panel no se han podido cargar. Pulsa Actualizar para reintentar.",
          )}
        </div>
      )}

      <div
        className="ui-kpis ui-kpis--dos"
        aria-label={t("Indicadores principales")}
      >
        <TarjetaKpi
          titulo={t("Clientes activos")}
          valor={clientesActivos.length}
          icono={Users}
          tono="exito"
          compacto
          cargando={cargando}
        />
        <TarjetaKpi
          titulo={t("Clientes morosos")}
          valor={clientesMorosos.length}
          icono={UserX}
          tono="peligro"
          compacto
          cargando={cargando}
        />
      </div>

      <div className="ui-panel-grid ui-panel-grid--parejo">
        <TarjetaPanel
          titulo={t("Próximas sesiones")}
          descripcion={t("Sesiones programadas desde hoy")}
          icono={CalendarDays}
          accion={
            <Link className="ui-enlace-panel" to="/admin/sesiones">
              {t("Ver todas")}
            </Link>
          }
        >
          {cargando ? (
            <p className="ui-panel__cargando" role="status">
              <span className="cargador" aria-hidden="true" />
              {t("Cargando sesiones…")}
            </p>
          ) : proximasSesiones.length === 0 ? (
            <EstadoVacio
              icono={CalendarDays}
              titulo={t("No hay próximas sesiones")}
              descripcion={t(
                "Programa sesiones en tus actividades para verlas aquí.",
              )}
              compacto
              accion={
                <Link
                  className="ui-boton ui-boton--secundario ui-boton--pequeno"
                  to="/admin/sesiones"
                >
                  {t("Programar sesiones")}
                </Link>
              }
            />
          ) : (
            <ul className="ui-lista-panel">
              {proximasSesiones.slice(0, 5).map((sesion) => (
                <li key={sesion.idSesion} className="ui-fila-panel">
                  <span className="ui-fila-panel__icono" aria-hidden="true">
                    <Clock3 size={16} strokeWidth={1.9} />
                  </span>
                  <div className="ui-fila-panel__texto">
                    <strong>
                      {actividadesPorId.get(sesion.idServicio) ??
                        t("Actividad #{id}", {
                          id: sesion.idServicio,
                        })}
                    </strong>
                    <span>
                      {formatearFechaLocal(sesion.fecha)} · {sesion.hora}
                    </span>
                  </div>
                  <InsigniaEstado
                    tono={
                      sesion.plazasDisponibles > 0
                        ? "primario"
                        : "neutro"
                    }
                  >
                    {t("{cantidad} plazas", {
                      cantidad: Math.max(
                        0,
                        sesion.plazasDisponibles,
                      ),
                    })}
                  </InsigniaEstado>
                </li>
              ))}
            </ul>
          )}
        </TarjetaPanel>

        <TarjetaPanel
          titulo={t("Solicitudes pendientes")}
          descripcion={t("Pendientes de revisar")}
          icono={Inbox}
          accion={
            <Link className="ui-enlace-panel" to="/admin/solicitudes">
              {t("Ver todas")}
            </Link>
          }
        >
          {cargando ? (
            <p className="ui-panel__cargando" role="status">
              <span className="cargador" aria-hidden="true" />
              {t("Cargando solicitudes…")}
            </p>
          ) : solicitudesPendientes.length === 0 ? (
            <EstadoVacio
              icono={Inbox}
              titulo={t("No hay solicitudes pendientes")}
              descripcion={t(
                "Cuando un cliente solicite la baja aparecerá aquí.",
              )}
              compacto
            />
          ) : (
            <ul className="ui-lista-panel">
              {solicitudesPendientes.slice(0, 3).map((solicitud) => {
                const cliente = clientesPorId.get(solicitud.idCliente);
                return (
                  <li
                    key={solicitud.idSolicitud}
                    className="ui-fila-panel"
                  >
                    <span
                      className="ui-fila-panel__icono"
                      aria-hidden="true"
                    >
                      <Inbox size={16} strokeWidth={1.9} />
                    </span>
                    <div className="ui-fila-panel__texto">
                      <strong>
                        {cliente
                          ? nombreCompletoCliente(cliente)
                          : t("Cliente #{id}", {
                              id: solicitud.idCliente,
                            })}
                      </strong>
                      <span>
                        {formatearFechaHoraLocal(
                          solicitud.fechaSolicitud,
                        )}
                      </span>
                    </div>
                    <InsigniaEstado tono="aviso">
                      {t(etiquetaEstadoSolicitud(solicitud.estado))}
                    </InsigniaEstado>
                  </li>
                );
              })}
            </ul>
          )}
        </TarjetaPanel>

        <TarjetaPanel
          titulo={t("Notificaciones recientes")}
          descripcion={t("Últimos avisos del centro")}
          icono={Bell}
          accion={
            <Link
              className="ui-enlace-panel"
              to="/admin/notificaciones"
            >
              {t("Ver todas")}
            </Link>
          }
        >
          {cargando ? (
            <p className="ui-panel__cargando" role="status">
              <span className="cargador" aria-hidden="true" />
              {t("Cargando notificaciones…")}
            </p>
          ) : datos.notificaciones.length === 0 ? (
            <EstadoVacio
              icono={Bell}
              titulo={t("No hay notificaciones")}
              descripcion={t(
                "Crea un aviso para tus clientes cuando lo necesites.",
              )}
              compacto
            />
          ) : (
            <ul className="ui-lista-panel">
              {datos.notificaciones.slice(0, 3).map((notificacion) => (
                <li
                  key={notificacion.id}
                  className="ui-fila-panel"
                >
                  <span
                    className="ui-fila-panel__icono"
                    aria-hidden="true"
                  >
                    <Bell size={16} strokeWidth={1.9} />
                  </span>
                  <div className="ui-fila-panel__texto">
                    <strong>{notificacion.titulo}</strong>
                    <span>
                      {t(etiquetaTipoNotificacion(notificacion.tipo))} ·{" "}
                      {formatearFechaHoraLocal(
                        fechaRelevanteNotificacion(notificacion),
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TarjetaPanel>

        <TarjetaPanel
          titulo={t("Actividad reciente")}
          descripcion={t("Últimos cobros y gastos registrados")}
          icono={Activity}
        >
          {cargando ? (
            <p className="ui-panel__cargando" role="status">
              <span className="cargador" aria-hidden="true" />
              {t("Cargando actividad…")}
            </p>
          ) : actividadReciente.length === 0 ? (
            <EstadoVacio
              icono={Activity}
              titulo={t("Sin actividad reciente")}
              descripcion={t(
                "Los movimientos y gastos que registres aparecerán aquí.",
              )}
              compacto
            />
          ) : (
            <ul className="ui-lista-panel">
              {actividadReciente.map((elemento) => {
                const Icono = elemento.icono;
                return (
                  <li key={elemento.id} className="ui-fila-panel">
                    <span
                      className="ui-fila-panel__icono"
                      aria-hidden="true"
                    >
                      <Icono size={16} strokeWidth={1.9} />
                    </span>
                    <div className="ui-fila-panel__texto">
                      <strong>{elemento.titulo}</strong>
                      <span>{elemento.detalle}</span>
                    </div>
                    <span className="ui-fila-panel__importe">
                      {elemento.importe}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </TarjetaPanel>
      </div>
    </div>
  );
}
