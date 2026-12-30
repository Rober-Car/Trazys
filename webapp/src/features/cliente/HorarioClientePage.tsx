import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  DIAS_HORARIO,
  resumenTramos,
  type DiaClave,
  type HorarioNegocio,
} from "../../data/models/horario";
import { formatearFechaLocal } from "../../data/models/fecha";
import {
  obtenerNegocioPublico,
  obtenerNombreActividadActiva,
} from "../../data/repositories/negocioPublicoRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

type EstadoHorarioCliente =
  | { tipo: "cargando" }
  | { tipo: "no-vinculado" }
  | { tipo: "no-activo" }
  | { tipo: "error"; mensaje: string }
  | {
      tipo: "datos";
      horario: HorarioNegocio;
      nombres: Record<number, string>;
    };

const DIA_JS: Record<DiaClave, number> = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 0,
};

function proximaFechaDeDia(clave: DiaClave): number {
  const hoy = new Date();
  for (let desplazamiento = 0; desplazamiento <= 6; desplazamiento += 1) {
    const fecha = new Date(
      hoy.getFullYear(),
      hoy.getMonth(),
      hoy.getDate() + desplazamiento,
    );
    if (fecha.getDay() === DIA_JS[clave]) {
      return new Date(
        fecha.getFullYear(),
        fecha.getMonth(),
        fecha.getDate(),
      ).getTime();
    }
  }
  return new Date(
    hoy.getFullYear(),
    hoy.getMonth(),
    hoy.getDate(),
  ).getTime();
}

function HorarioClientePage({ tipo }: { tipo: "centro" | "actividades" }) {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<EstadoHorarioCliente>({
    tipo: "cargando",
  });
  const [reintento, setReintento] = useState(0);
  const [diaSeleccionado, setDiaSeleccionado] =
    useState<DiaClave>("MONDAY");

  useEffect(() => {
    if (!usuario || usuario.rol !== "CLIENTE" || !baseDatos) {
      return;
    }
    if (clienteId === null || !negocioId) {
      return;
    }
    let cancelado = false;
    void (async () => {
      try {
        const resultadoPerfil = await obtenerPerfilCliente(
          baseDatos,
          usuario.uid,
          clienteId,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoPerfil.ok) {
          setVista({
            tipo: "error",
            mensaje:
              resultadoPerfil.mensaje ??
              "No se ha podido cargar tu perfil.",
          });
          return;
        }
        const perfil = resultadoPerfil.perfil;
        if (!perfil || !perfil.vinculado) {
          setVista({ tipo: "no-vinculado" });
          return;
        }
        if (perfil.estado !== "ACTIVO") {
          setVista({ tipo: "no-activo" });
          return;
        }
        const resultadoNegocio = await obtenerNegocioPublico(
          baseDatos,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!resultadoNegocio.ok || !resultadoNegocio.negocio) {
          setVista({
            tipo: "error",
            mensaje:
              resultadoNegocio.mensaje ??
              "No se ha podido cargar el horario.",
          });
          return;
        }
        const horario = resultadoNegocio.negocio.horario;
        const nombres: Record<number, string> = {};
        if (tipo === "actividades") {
          const ids = [
            ...new Set(
              Object.values(horario.actividades)
                .flat()
                .map((entrada) => entrada.idServicio),
            ),
          ];
          const nombresResueltos = await Promise.all(
            ids.map(async (idServicio) => ({
              idServicio,
              nombre: await obtenerNombreActividadActiva(
                baseDatos,
                negocioId,
                idServicio,
              ),
            })),
          );
          for (const { idServicio, nombre } of nombresResueltos) {
            if (nombre) {
              nombres[idServicio] = nombre;
            }
          }
        }
        if (!cancelado) {
          setVista({ tipo: "datos", horario, nombres });
        }
      } catch {
        if (!cancelado) {
          setVista({
            tipo: "error",
            mensaje: "No se ha podido cargar el horario.",
          });
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, tipo, reintento]);

  const titulo =
    tipo === "centro" ? t("Horario del centro") : t("Horario de actividades");
  const sinVinculo = clienteId === null || negocioId === null;

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-horario-cliente"
        aria-labelledby="titulo-horario-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-horario-cliente">{titulo}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para consultar el horario.")}
        </div>
      </section>
    );
  }

  if (!baseDatos) {
    return (
      <section
        className="pagina-centro pagina-horario-cliente"
        aria-labelledby="titulo-horario-cliente"
      >
        <Link className="enlace-volver" to="/cliente">
          {t("← Volver a mi espacio")}
        </Link>
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-horario-cliente">{titulo}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t(MENSAJE_CONFIGURACION)}
        </div>
      </section>
    );
  }

  function contenidoDatos(
    horario: HorarioNegocio,
    nombres: Record<number, string>,
  ) {
    if (tipo === "centro") {
      const fechaProxima = proximaFechaDeDia(diaSeleccionado);
      const excepcion = horario.excepciones.find(
        (elemento) => elemento.fecha === fechaProxima,
      );
      const tramos = excepcion
        ? excepcion.tramos
        : (horario.centro[diaSeleccionado] ?? []);
      const sinConfigurar =
        Object.keys(horario.centro).length === 0 &&
        horario.excepciones.length === 0;
      return (
        <>
          {sinConfigurar ? (
            <p className="tarjeta-centro__descripcion">
              {t("El centro todavía no ha configurado su horario.")}
            </p>
          ) : (
            <div className="tarjeta-centro">
              <h2>
                {
                  t(
                    DIAS_HORARIO.find(
                      (dia) => dia.clave === diaSeleccionado,
                    )?.nombre ?? "",
                  )
                }
              </h2>
              {tramos.length === 0 ? (
                <p className="horario-cliente__cerrado">{t("Cerrado")}</p>
              ) : (
                <ul className="horario-cliente__tramos">
                  {[...tramos]
                    .sort((a, b) => a.apertura.localeCompare(b.apertura))
                    .map((tramo, indice) => (
                      <li key={`${tramo.apertura}-${indice}`}>
                        {tramo.apertura} - {tramo.cierre}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}

          <div className="tarjeta-centro">
            <h2>{t("Próximos días especiales")}</h2>
            {horario.excepciones.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("No hay días especiales configurados.")}
              </p>
            ) : (
              <ul className="horario-cliente__excepciones">
                {[...horario.excepciones]
                  .sort((a, b) => a.fecha - b.fecha)
                  .map((excepcion) => (
                    <li key={excepcion.fecha}>
                      <strong>
                        {formatearFechaLocal(excepcion.fecha)}
                      </strong>
                      <span>{t(resumenTramos(excepcion.tramos))}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </>
      );
    }

    const lista = [...(horario.actividades[diaSeleccionado] ?? [])].sort(
      (a, b) => a.hora.localeCompare(b.hora),
    );
    if (Object.keys(horario.actividades).length === 0) {
      return (
        <p className="tarjeta-centro__descripcion">
          {t(
            "El centro todavía no ha configurado el horario de actividades.",
          )}
        </p>
      );
    }
    return (
      <div className="tarjeta-centro">
        <h2>
          {
            t(
              DIAS_HORARIO.find(
                (dia) => dia.clave === diaSeleccionado,
              )?.nombre ?? "",
            )
          }
        </h2>
        {lista.length === 0 ? (
          <p className="tarjeta-centro__descripcion">
            {t("No hay actividades programadas para este día.")}
          </p>
        ) : (
          <ul className="horario-cliente__actividades">
            {lista.map((entrada, indice) => (
              <li key={`${entrada.idServicio}-${indice}`}>
                <strong>
                  {nombres[entrada.idServicio] ??
                    t("Actividad #{id}", { id: entrada.idServicio })}
                </strong>
                <span>{entrada.hora}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <section
      className="pagina-centro pagina-horario-cliente"
      aria-labelledby="titulo-horario-cliente"
    >
      <Link className="enlace-volver" to="/cliente">
        {t("← Volver a mi espacio")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-horario-cliente">{titulo}</h1>
        <p>
          {tipo === "centro"
            ? t(
                "Horario de apertura y cierre del centro y días especiales.",
              )
            : t(
                "Horario habitual semanal de las actividades del centro.",
              )}
        </p>
      </header>

      {!sinVinculo && vista.tipo === "cargando" && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando horario…")}
          </p>
        </div>
      )}

      {(sinVinculo || vista.tipo === "no-vinculado") && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para consultar sus horarios.",
            )}
          </p>
        </div>
      )}

      {vista.tipo === "no-activo" && (
        <div className="tarjeta-centro">
          <h2>{t("Cuenta no activa")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Tu cuenta no está activa; consulta con la administración de tu centro.",
            )}
          </p>
        </div>
      )}

      {vista.tipo === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(vista.mensaje)}
          </div>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => {
                setVista({ tipo: "cargando" });
                setReintento((valor) => valor + 1);
              }}
            >
              {t("Reintentar")}
            </button>
          </div>
        </div>
      )}

      {vista.tipo === "datos" && (
        <>
          <div
            className="horario-dias-selector"
            role="group"
            aria-label={t("Día de la semana")}
          >
            {DIAS_HORARIO.map(({ clave, nombre }) => (
              <button
                key={clave}
                type="button"
                className={`filtro-chip${
                  diaSeleccionado === clave
                    ? " filtro-chip--activo"
                    : ""
                }`}
                aria-pressed={diaSeleccionado === clave}
                onClick={() => setDiaSeleccionado(clave)}
              >
                {t(nombre)}
              </button>
            ))}
          </div>
          {contenidoDatos(vista.horario, vista.nombres)}
        </>
      )}
    </section>
  );
}

export function HorarioCentroClientePage() {
  return <HorarioClientePage tipo="centro" />;
}

export function HorarioActividadesClientePage() {
  return <HorarioClientePage tipo="actividades" />;
}
