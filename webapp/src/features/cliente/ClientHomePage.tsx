import { useEffect, useState } from "react";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { TarjetaModulo } from "../../components/TarjetaModulo";
import { formatearFechaLocal } from "../../data/models/fecha";
import {
  estadoIndicadorHome,
  type IndicadorHomeCliente,
  type PerfilCliente,
} from "../../data/models/perfilCliente";
import {
  obtenerNegocioPublico,
  type NegocioPublico,
} from "../../data/repositories/negocioPublicoRepository";
import { obtenerPerfilCliente } from "../../data/repositories/perfilClienteRepository";
import { listarNotificacionesCliente } from "../../data/repositories/notificacionClienteRepository";
import { Link } from "react-router-dom";

export function ClientHomePage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const clienteId = usuario?.clienteId ?? null;
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);
  const [negocio, setNegocio] = useState<NegocioPublico | null>(null);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(
    Boolean(usuario && clienteId !== null && baseDatos),
  );

  useEffect(() => {
    if (!usuario || !baseDatos || clienteId === null || !negocioId) {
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
      obtenerNegocioPublico(baseDatos, negocioId).catch(() => ({
        ok: false,
        negocio: undefined,
      })),
      listarNotificacionesCliente(
        baseDatos,
        negocioId,
        clienteId,
      ).catch(() => ({ ok: false, notificaciones: [] })),
    ]).then(([resultadoPerfil, resultadoNegocio, resultadoNotificaciones]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (resultadoPerfil.ok && resultadoPerfil.perfil) {
        setPerfil(resultadoPerfil.perfil);
      }
      if (resultadoNegocio.ok && resultadoNegocio.negocio) {
        setNegocio(resultadoNegocio.negocio);
      }
      if (
        resultadoNotificaciones.ok &&
        resultadoNotificaciones.notificaciones
      ) {
        setNoLeidas(
          resultadoNotificaciones.notificaciones.filter(
            (notificacion) => !notificacion.leida,
          ).length,
        );
      }
    });
    return () => {
      cancelado = true;
    };
  }, [usuario, baseDatos, clienteId, negocioId]);

  const vinculado = clienteId !== null;
  const indicador: IndicadorHomeCliente | null = estadoIndicadorHome(perfil);

  return (
    <section className="pagina-inicio" aria-labelledby="titulo-cliente">
      <header className="pagina-inicio__cabecera">
        {negocio?.logo && (
          <img
            className="cliente-home__logo"
            src={negocio.logo}
            alt={t("Logo de {nombre}", { nombre: negocio.nombre })}
          />
        )}
        <p className="sobrelinea">{t("Área de cliente")}</p>
        <h1 id="titulo-cliente">{t("Tu espacio Trazys")}</h1>
        <p>
          {negocio?.nombre
            ? t(
                "Bienvenido/a a {nombre}. Consulta tus reservas, horarios y avisos.",
                { nombre: negocio.nombre },
              )
            : t(
                "Consulta tus reservas, rutinas y la información de tu centro desde cualquier dispositivo.",
              )}
        </p>
        {cargando && (
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando tu espacio…")}
          </p>
        )}
      </header>

      {!vinculado && (
        <div className="alerta alerta--aviso" role="status">
          {t("Aún no estás vinculado a un centro.")}{" "}
          <Link to="/cliente/vincular">
            {t("Vincúlate con tu centro")}
          </Link>{" "}
          {t("o")}{" "}
          <Link to="/cliente/perfil">{t("completa tu perfil")}</Link>{" "}
          {t("para empezar.")}
        </div>
      )}

      <div className="rejilla-modulos">
        <TarjetaModulo
          titulo="Reservas"
          descripcion="Consulta tus próximas reservas y gestiona tus plazas."
          estado="Disponible"
          to="/cliente/reservas"
        />
        <TarjetaModulo
          titulo="Rutinas"
          descripcion="Tus rutinas de entrenamiento estarán disponibles aquí."
          estado="Disponible"
          to="/cliente/rutinas"
        />
        <TarjetaModulo
          titulo="Horario del centro"
          descripcion="Consulta los horarios de apertura y los días especiales."
          estado="Disponible"
          to="/cliente/horario"
        />
        <TarjetaModulo
          titulo="Actividades"
          descripcion="Descubre el horario habitual de las actividades."
          estado="Disponible"
          to="/cliente/actividades"
        />
        <TarjetaModulo
          titulo="Trazys Access"
          descripcion="Tu código de acceso y el historial de entradas."
          estado="Disponible"
          to="/cliente/access"
        />
        <TarjetaModulo
          titulo="Ajustes"
          descripcion="Gestiona tu perfil y la configuración de tu cuenta."
          estado="Disponible"
          to="/cliente/ajustes"
        />
        <TarjetaModulo
          titulo="Notificaciones"
          descripcion="Revisa tus avisos y el buzón de notificaciones."
          estado="Disponible"
          to="/cliente/notificaciones"
          badge={noLeidas}
        />
      </div>

      {vinculado && indicador && (
        <div className="cliente-home__estado">
          <span
            className={`cliente-home__estado-punto cliente-home__estado-punto--${indicador.estado.toLowerCase()}`}
            aria-hidden="true"
          />
          <div className="cliente-home__estado-texto">
            <strong>
              {indicador.estado === "ACTIVO" && indicador.fechaRelevante !== null
                ? t("Activo hasta el {fecha}", {
                    fecha: formatearFechaLocal(indicador.fechaRelevante),
                  })
                : indicador.estado === "PAGO_VENCIDO" &&
                    indicador.fechaRelevante !== null
                  ? t("Pago vencido el {fecha}", {
                      fecha: formatearFechaLocal(indicador.fechaRelevante),
                    })
                  : indicador.estado === "ACTIVO"
                    ? t("Activo")
                    : indicador.estado === "PAGO_VENCIDO"
                      ? t("Pago vencido")
                      : indicador.estado === "BAJA"
                        ? t("Baja")
                        : indicador.estado === "ARCHIVADO"
                          ? t("Archivado")
                          : t("Registrado")}
            </strong>
            {indicador.estado === "BAJA" &&
              indicador.fechaRelevante !== null && (
                <span>
                  {t("Baja desde el {fecha}", {
                    fecha: formatearFechaLocal(indicador.fechaRelevante),
                  })}
                </span>
              )}
            {indicador.estado === "PAGO_VENCIDO" && (
              <>
                <span>
                  {t(
                    "Ponte en contacto con tu centro para renovar. Puedes solicitar la baja desde",
                  )}{" "}
                  <Link to="/cliente/ajustes">{t("Ajustes")}</Link>.
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
