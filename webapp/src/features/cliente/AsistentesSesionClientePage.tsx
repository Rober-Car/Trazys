import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  MENSAJE_CARGA_RESERVA_CLIENTE,
  listarReservasCliente,
  obtenerSesionClientePorId,
} from "../../data/repositories/reservaClienteRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";

type VistaAsistentes =
  | "cargando"
  | "no-vinculado"
  | "no-reservada"
  | "error"
  | "datos";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";

export function AsistentesSesionClientePage() {
  const { idSesion } = useParams<{ idSesion: string }>();
  const numeroSesion = Number(idSesion);
  const sesionValida =
    Number.isInteger(numeroSesion) && numeroSesion > 0;
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [vista, setVista] = useState<VistaAsistentes>(
    sesionValida && baseDatos ? "cargando" : "error",
  );
  const [asistentes, setAsistentes] = useState<string[]>([]);
  const [errorCarga, setErrorCarga] = useState<string | null>(
    !sesionValida
      ? "La sesión indicada no es válida."
      : baseDatos
        ? null
        : MENSAJE_CONFIGURACION,
  );

  useEffect(() => {
    if (
      !usuario ||
      usuario.rol !== "CLIENTE" ||
      !baseDatos ||
      !sesionValida
    ) {
      return;
    }
    let cancelado = false;
    void (async () => {
      try {
        if (clienteId === null || !negocioId) {
          if (!cancelado) {
            setVista("no-vinculado");
          }
          return;
        }
        const perfil = await obtenerPerfilCliente(
          baseDatos,
          usuario.uid,
          clienteId,
          negocioId,
        );
        if (cancelado) {
          return;
        }
        if (!perfil.ok || !perfil.perfil?.vinculado) {
          setVista("no-vinculado");
          return;
        }
        const reservas = await listarReservasCliente(
          baseDatos,
          negocioId,
          clienteId,
        );
        if (cancelado) {
          return;
        }
        if (
          !reservas.ok ||
          !(reservas.reservas ?? []).some(
            (reserva) => reserva.sesionId === numeroSesion,
          )
        ) {
          setVista("no-reservada");
          return;
        }
        const sesion = await obtenerSesionClientePorId(
          baseDatos,
          negocioId,
          numeroSesion,
        );
        if (cancelado) {
          return;
        }
        if (!sesion.ok || !sesion.sesion) {
          setErrorCarga(
            sesion.mensaje ?? MENSAJE_CARGA_RESERVA_CLIENTE,
          );
          setVista("error");
          return;
        }
        setAsistentes(
          Object.values(sesion.sesion.asistentes).sort((a, b) =>
            a.localeCompare(b, "es", { sensitivity: "base" }),
          ),
        );
        setVista("datos");
      } catch {
        if (!cancelado) {
          setErrorCarga(MENSAJE_CARGA_RESERVA_CLIENTE);
          setVista("error");
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario, clienteId, negocioId, baseDatos, numeroSesion, sesionValida]);

  if (!usuario || usuario.rol !== "CLIENTE") {
    return (
      <section
        className="pagina-centro pagina-reservas-cliente"
        aria-labelledby="titulo-asistentes"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Cliente")}</p>
          <h1 id="titulo-asistentes">{t("Asistentes")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para ver los asistentes.")}
        </div>
      </section>
    );
  }

  return (
    <section
      className="pagina-centro pagina-reservas-cliente"
      aria-labelledby="titulo-asistentes"
    >
      <Link className="enlace-volver" to="/cliente/reservas">
        {t("← Volver a reservas")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Cliente")}</p>
        <h1 id="titulo-asistentes">{t("Asistentes")}</h1>
        <p>
          {t(
            "Solo se muestran los nombres de las personas confirmadas.",
          )}
        </p>
      </header>

      {vista === "cargando" && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando asistentes…")}
          </p>
        </div>
      )}

      {vista === "no-vinculado" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin vinculación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Necesitas estar vinculado a un centro para consultar los asistentes.",
            )}
          </p>
        </div>
      )}

      {vista === "no-reservada" && (
        <div className="tarjeta-centro">
          <h2>{t("Sin reserva")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t("No tienes una reserva en esta sesión.")}
          </p>
        </div>
      )}

      {vista === "error" && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorCarga ?? MENSAJE_CARGA_RESERVA_CLIENTE)}
          </div>
        </div>
      )}

      {vista === "datos" && (
        <div className="tarjeta-centro">
          <h2>
            {t("Asistentes confirmados ({cantidad})", {
              cantidad: asistentes.length,
            })}
          </h2>
          {asistentes.length === 0 ? (
            <p className="tarjeta-centro__descripcion">
              {t("Todavía no hay asistentes confirmados.")}
            </p>
          ) : (
            <ul className="lista-asistentes-cliente">
              {asistentes.map((nombre, indice) => (
                <li key={`${nombre}-${indice}`}>
                  <span className="asistente-avatar" aria-hidden="true">
                    {nombre.trim().charAt(0).toUpperCase() || "?"}
                  </span>
                  <span>{nombre}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
