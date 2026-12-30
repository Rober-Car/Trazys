import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  codigoAccesoCliente,
  normalizarCodigoAcceso,
  type Acceso,
} from "../../data/models/acceso";
import { nombreCompletoCliente, type Cliente } from "../../data/models/cliente";
import { formatearFechaHoraLocal } from "../../data/models/notificacion";
import { crearAcceso, listarAccesos } from "../../data/repositories/accesoRepository";
import { listarClientes } from "../../data/repositories/clienteRepository";

export function AccessAdminPage() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [accesos, setAccesos] = useState<Acceso[]>([]);
  const [cargando, setCargando] = useState(
    esAdmin && negocioId !== null && baseDatos !== null,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [entrada, setEntrada] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [ultimoAcceso, setUltimoAcceso] = useState<Acceso | null>(null);

  useEffect(() => {
    if (!esAdmin || negocioId === null || !baseDatos) {
      return;
    }
    let cancelado = false;
    void Promise.all([
      listarAccesos(baseDatos, negocioId),
      listarClientes(baseDatos, negocioId),
    ]).then(([resultadoAccesos, resultadoClientes]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      setClientes(resultadoClientes.clientes ?? []);
      if (resultadoAccesos.ok && resultadoAccesos.accesos) {
        setAccesos(resultadoAccesos.accesos);
        setErrorCarga(null);
        return;
      }
      setErrorCarga(
        resultadoAccesos.mensaje ??
          "No se han podido cargar los accesos. Inténtalo de nuevo.",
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

  async function manejarCheckIn(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (procesando || !baseDatos || !negocioId || !usuario) {
      return;
    }
    setMensajeError(null);
    setUltimoAcceso(null);
    const codigo = normalizarCodigoAcceso(entrada);
    if (codigo === "") {
      setMensajeError(t("Introduce el código o DNI del cliente."));
      return;
    }
    const cliente = clientes.find(
      (elemento) =>
        normalizarCodigoAcceso(codigoAccesoCliente(elemento.idCliente)) ===
          codigo ||
        elemento.dni.trim().toUpperCase() === codigo,
    );
    if (!cliente) {
      setMensajeError(t("No se ha encontrado ningún cliente con ese código o DNI."));
      return;
    }
    let motivo: string | null = null;
    if (cliente.estado !== "ACTIVO") {
      motivo = t("La cuenta del cliente no está activa.");
    } else if (cliente.moroso) {
      motivo = t("El cliente tiene un pago pendiente o vencido.");
    }
    const resultado = motivo === null ? "PERMITIDO" : "DENEGADO";
    setProcesando(true);
    try {
      const respuesta = await crearAcceso(baseDatos, negocioId, {
        idCliente: cliente.idCliente,
        nombreCliente: nombreCompletoCliente(cliente),
        dniCliente: cliente.dni,
        resultado,
        motivo,
        registradoPor: usuario.uid,
      });
      if (!respuesta.ok || !respuesta.acceso) {
        setMensajeError(
          t(
            respuesta.mensaje ??
              "No se ha podido registrar el acceso. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setUltimoAcceso(respuesta.acceso);
      setAccesos((anteriores) => [respuesta.acceso!, ...anteriores]);
      setEntrada("");
    } catch {
      setMensajeError(
        t("No se ha podido registrar el acceso. Inténtalo de nuevo."),
      );
    } finally {
      setProcesando(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section className="pagina-centro" aria-labelledby="titulo-access-admin">
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-access-admin">{t("Trazys Access")}</h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar los accesos.")}
        </div>
      </section>
    );
  }

  return (
    <section className="pagina-centro" aria-labelledby="titulo-access-admin">
      <Link className="enlace-volver" to="/admin">
        {t("← Volver al panel")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Administración")}</p>
        <h1 id="titulo-access-admin">{t("Trazys Access")}</h1>
        <p>
          {t(
            "Valida la entrada de un cliente mediante su DNI o su código de acceso.",
          )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Primero debes crear tu centro para poder validar accesos.",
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
            {t("Cargando accesos…")}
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
                onClick={() => {
                  setErrorCarga(null);
                  setCargando(true);
                  setReintento((valor) => valor + 1);
                }}
              >
                {t("Reintentar")}
              </button>
            </div>
          )}
        </div>
      )}

      {negocioId !== null && !cargando && !errorVisible && (
        <>
          <div className="tarjeta-centro">
            <h2>{t("Validar entrada")}</h2>
            <form className="formulario" onSubmit={manejarCheckIn} noValidate>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="access-codigo">
                  {t("Código de acceso o DNI")}
                </label>
                <input
                  id="access-codigo"
                  className="campo__control"
                  autoComplete="off"
                  placeholder={t("Ej: TA-1 o 12345678A")}
                  value={entrada}
                  onChange={(evento) => {
                    setEntrada(evento.target.value);
                    setMensajeError(null);
                  }}
                  disabled={procesando}
                />
              </div>
              {mensajeError && (
                <div className="alerta alerta--error" role="alert">
                  {mensajeError}
                </div>
              )}
              <div className="acciones-formulario">
                <button
                  type="submit"
                  className="boton boton--primario"
                  disabled={procesando}
                  aria-busy={procesando}
                >
                  {procesando ? t("Validando…") : t("Validar acceso")}
                </button>
              </div>
            </form>
          </div>

          {ultimoAcceso && (
            <div
              className={`tarjeta-centro alerta--${
                ultimoAcceso.resultado === "PERMITIDO"
                  ? "exito"
                  : "error"
              }`}
              role="status"
            >
              <h2>
                {ultimoAcceso.resultado === "PERMITIDO"
                  ? t("Acceso permitido")
                  : t("Acceso denegado")}
              </h2>
              <p>
                {ultimoAcceso.nombreCliente} · {ultimoAcceso.dniCliente}
              </p>
              {ultimoAcceso.motivo && <p>{ultimoAcceso.motivo}</p>}
            </div>
          )}

          <div className="tarjeta-centro">
            <h2>{t("Últimos accesos")}</h2>
            {accesos.length === 0 ? (
              <p className="tarjeta-centro__descripcion">
                {t("Todavía no hay accesos registrados.")}
              </p>
            ) : (
              <ul className="lista-clientes">
                {accesos.slice(0, 50).map((acceso) => (
                  <li key={acceso.idAcceso} className="cliente">
                    <div className="cliente__cabecera">
                      <div>
                        <h3>{acceso.nombreCliente}</h3>
                        <p className="notificacion__meta">
                          {acceso.dniCliente} ·{" "}
                          {formatearFechaHoraLocal(acceso.fecha)}
                        </p>
                      </div>
                      <span
                        className={`etiqueta-solicitud etiqueta-solicitud--${
                          acceso.resultado === "PERMITIDO"
                            ? "aceptada"
                            : "rechazada"
                        }`}
                      >
                        {acceso.resultado === "PERMITIDO"
                          ? t("Permitido")
                          : t("Denegado")}
                      </span>
                    </div>
                    {acceso.motivo && (
                      <p className="cliente__observaciones">
                        {acceso.motivo}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
