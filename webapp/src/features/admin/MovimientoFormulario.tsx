import { useState, type FormEvent } from "react";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  formatearPrecioActividad,
  precioActividadParaCampo,
  type Actividad,
} from "../../data/models/actividad";
import type { Cliente } from "../../data/models/cliente";
import {
  fechaActualMs,
  formatearFechaInput,
  parsearFechaLocalInput,
} from "../../data/models/fecha";
import {
  validarDatosMovimiento,
  type DatosMovimiento,
  type ErroresMovimiento,
  type EstadoMovimiento,
  type MetodoPago,
  type Movimiento,
} from "../../data/models/movimiento";

interface MovimientoFormularioProps {
  clientes: Cliente[];
  actividades: Actividad[];
  movimiento: Movimiento | null;
  guardando: boolean;
  bloquearCliente?: boolean;
  onGuardar: (datos: DatosMovimiento) => void;
  onCancelar: () => void;
}

export function MovimientoFormulario({
  clientes,
  actividades,
  movimiento,
  guardando,
  bloquearCliente = false,
  onGuardar,
  onCancelar,
}: MovimientoFormularioProps) {
  const { t } = useIdioma();
  const [idCliente, setIdCliente] = useState<number | null>(
    movimiento?.idCliente ?? clientes[0]?.idCliente ?? null,
  );
  const [servicios, setServicios] = useState<number[]>(
    movimiento?.servicios ?? [],
  );
  const [fechaInicio, setFechaInicio] = useState(
    movimiento
      ? formatearFechaInput(movimiento.fechaInicio)
      : formatearFechaInput(fechaActualMs()),
  );
  const [fechaFin, setFechaFin] = useState(
    movimiento
      ? formatearFechaInput(movimiento.fechaFin)
      : formatearFechaInput(fechaActualMs()),
  );
  const [precioFinal, setPrecioFinal] = useState(
    movimiento ? String(movimiento.precioFinal) : "",
  );
  const [precioManual, setPrecioManual] = useState(false);
  const [estado, setEstado] = useState<EstadoMovimiento>(
    movimiento?.estado ?? "PENDIENTE",
  );
  const [fechaPago, setFechaPago] = useState(
    movimiento?.fechaPago
      ? formatearFechaInput(movimiento.fechaPago)
      : "",
  );
  const [metodoPago, setMetodoPago] = useState<MetodoPago | "">(
    movimiento?.metodoPago ?? "",
  );
  const [observaciones, setObservaciones] = useState(
    movimiento?.observaciones ?? "",
  );
  const [errores, setErrores] = useState<ErroresMovimiento>({});

  const actividadesActivas = actividades.filter(
    (actividad) => actividad.activo,
  );
  const actividadesVisibles = [
    ...new Map(
      [
        ...actividadesActivas,
        ...actividades.filter((actividad) =>
          servicios.includes(actividad.idServicio),
        ),
      ].map((actividad) => [actividad.idServicio, actividad]),
    ).values(),
  ];

  function precioSugerido(idsServicios: number[]): number {
    return actividadesActivas
      .filter((actividad) => idsServicios.includes(actividad.idServicio))
      .reduce((total, actividad) => total + actividad.precio, 0);
  }

  function alternarServicio(idServicio: number, marcado: boolean) {
    const siguientes = marcado
      ? [...new Set([...servicios, idServicio])].sort((a, b) => a - b)
      : servicios.filter((id) => id !== idServicio);
    setServicios(siguientes);
    setErrores((anteriores) => ({
      ...anteriores,
      servicios: undefined,
      precioFinal: undefined,
    }));
    if (!precioManual) {
      setPrecioFinal(precioActividadParaCampo(precioSugerido(siguientes)));
    }
  }

  function usarPrecioCalculado() {
    setPrecioFinal(precioActividadParaCampo(precioSugerido(servicios)));
    setPrecioManual(false);
    setErrores((anteriores) => ({
      ...anteriores,
      precioFinal: undefined,
    }));
  }

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const fechaInicioMs = parsearFechaLocalInput(fechaInicio);
    const fechaFinMs = parsearFechaLocalInput(fechaFin);
    const fechaPagoMs =
      fechaPago.trim() === ""
        ? null
        : parsearFechaLocalInput(fechaPago);
    const precio = Number(precioFinal.replace(",", "."));
    const datos: DatosMovimiento = {
      idCliente: idCliente ?? 0,
      servicios,
      fechaInicio: fechaInicioMs ?? Number.NaN,
      fechaFin: fechaFinMs ?? Number.NaN,
      precioFinal: Number.isFinite(precio) ? precio : Number.NaN,
      estado,
      fechaPago: estado === "PAGADO" ? fechaPagoMs : null,
      metodoPago:
        estado === "PAGADO" && metodoPago !== "" ? metodoPago : null,
      observaciones,
    };
    const erroresActuales = validarDatosMovimiento(datos);
    setErrores(erroresActuales);
    if (Object.keys(erroresActuales).length > 0) {
      return;
    }
    onGuardar(datos);
  }

  return (
    <section
      className="tarjeta-centro"
      aria-labelledby="titulo-formulario-movimiento"
    >
      <h2 id="titulo-formulario-movimiento">
        {movimiento ? t("Editar movimiento") : t("Nuevo movimiento")}
      </h2>
      <form className="formulario" onSubmit={manejarEnvio} noValidate>
        <div className="campo">
          <label
            className="campo__etiqueta"
            htmlFor="movimiento-cliente"
          >
            {t("Cliente")}
          </label>
          <select
            id="movimiento-cliente"
            className="campo__control"
            value={idCliente ?? ""}
            onChange={(evento) => {
              const valor = Number(evento.target.value);
              setIdCliente(
                Number.isInteger(valor) && valor > 0 ? valor : null,
              );
              setErrores((anteriores) => ({
                ...anteriores,
                cliente: undefined,
              }));
            }}
            disabled={
              guardando || movimiento !== null || bloquearCliente
            }
            aria-invalid={Boolean(errores.cliente)}
          >
            <option value="">{t("Selecciona un cliente")}</option>
            {clientes.map((cliente) => (
              <option
                key={cliente.idCliente}
                value={cliente.idCliente}
              >
                {cliente.apellidos}, {cliente.nombre} · {cliente.dni}
              </option>
            ))}
          </select>
          {errores.cliente && (
            <p className="campo__error">{t(errores.cliente)}</p>
          )}
        </div>

        <fieldset className="grupo-dias">
          <legend className="campo__etiqueta">{t("Servicios")}</legend>
          {actividadesVisibles.length === 0 ? (
            <p className="campo__ayuda">
              {t("No hay actividades disponibles.")}
            </p>
          ) : (
            <div className="lista-servicios-contratados">
              {actividadesVisibles.map((actividad) => (
                <label
                  key={actividad.idServicio}
                  className="servicio-contratado"
                >
                  <input
                    type="checkbox"
                    checked={servicios.includes(actividad.idServicio)}
                    onChange={(evento) =>
                      alternarServicio(
                        actividad.idServicio,
                        evento.target.checked,
                      )
                    }
                    disabled={guardando}
                  />
                  <span className="servicio-contratado__nombre">
                    {actividad.nombre}
                    {actividad.activo ? "" : t(" (de baja)")}
                  </span>
                  <span className="servicio-contratado__precio">
                    {formatearPrecioActividad(actividad.precio)}
                  </span>
                </label>
              ))}
            </div>
          )}
          {errores.servicios && (
            <p className="campo__error">{t(errores.servicios)}</p>
          )}
        </fieldset>

        <div className="rejilla-fechas">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="movimiento-fecha-inicio"
            >
              {t("Fecha de inicio")}
            </label>
            <input
              id="movimiento-fecha-inicio"
              type="date"
              className="campo__control"
              value={fechaInicio}
              onChange={(evento) => {
                setFechaInicio(evento.target.value);
                setErrores((anteriores) => ({
                  ...anteriores,
                  fechaInicio: undefined,
                }));
              }}
              disabled={guardando}
              aria-invalid={Boolean(errores.fechaInicio)}
            />
            {errores.fechaInicio && (
              <p className="campo__error">{t(errores.fechaInicio)}</p>
            )}
          </div>
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="movimiento-fecha-fin"
            >
              {t("Fecha de fin")}
            </label>
            <input
              id="movimiento-fecha-fin"
              type="date"
              className="campo__control"
              value={fechaFin}
              onChange={(evento) => {
                setFechaFin(evento.target.value);
                setErrores((anteriores) => ({
                  ...anteriores,
                  fechaFin: undefined,
                }));
              }}
              disabled={guardando}
              aria-invalid={Boolean(errores.fechaFin)}
            />
            {errores.fechaFin && (
              <p className="campo__error">{t(errores.fechaFin)}</p>
            )}
          </div>
        </div>

        <div className="rejilla-fechas">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="movimiento-precio"
            >
              {t("Precio final")}
            </label>
            <input
              id="movimiento-precio"
              type="text"
              inputMode="decimal"
              className="campo__control"
              value={precioFinal}
              onChange={(evento) => {
                setPrecioFinal(evento.target.value);
                setPrecioManual(true);
                setErrores((anteriores) => ({
                  ...anteriores,
                  precioFinal: undefined,
                }));
              }}
              disabled={guardando}
              aria-invalid={Boolean(errores.precioFinal)}
            />
            {servicios.length > 0 && (
              <button
                type="button"
                className="boton-enlace"
                onClick={usarPrecioCalculado}
                disabled={guardando}
              >
                {t("Usar precio calculado")}
              </button>
            )}
            {errores.precioFinal && (
              <p className="campo__error">{t(errores.precioFinal)}</p>
            )}
          </div>
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="movimiento-estado"
            >
              {t("Estado")}
            </label>
            <select
              id="movimiento-estado"
              className="campo__control"
              value={estado}
              onChange={(evento) => {
                const nuevo = evento.target.value as EstadoMovimiento;
                setEstado(nuevo);
                if (nuevo === "PENDIENTE") {
                  setFechaPago("");
                  setMetodoPago("");
                }
                setErrores((anteriores) => ({
                  ...anteriores,
                  pago: undefined,
                }));
              }}
              disabled={guardando}
            >
              <option value="PENDIENTE">{t("Pendiente")}</option>
              <option value="PAGADO">{t("Pagado")}</option>
            </select>
          </div>
        </div>

        {estado === "PAGADO" && (
          <div className="rejilla-fechas">
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="movimiento-fecha-pago"
              >
                {t("Fecha de pago (opcional)")}
              </label>
              <input
                id="movimiento-fecha-pago"
                type="date"
                className="campo__control"
                value={fechaPago}
                onChange={(evento) => {
                  setFechaPago(evento.target.value);
                  setErrores((anteriores) => ({
                    ...anteriores,
                    pago: undefined,
                  }));
                }}
                disabled={guardando}
              />
            </div>
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor="movimiento-metodo"
              >
                {t("Método de pago (opcional)")}
              </label>
              <select
                id="movimiento-metodo"
                className="campo__control"
                value={metodoPago}
                onChange={(evento) => {
                  setMetodoPago(
                    evento.target.value as MetodoPago | "",
                  );
                  setErrores((anteriores) => ({
                    ...anteriores,
                    pago: undefined,
                  }));
                }}
                disabled={guardando}
              >
                <option value="">{t("Sin método")}</option>
                <option value="EFECTIVO">{t("Efectivo")}</option>
                <option value="BIZUM">{t("Bizum")}</option>
                <option value="TRANSFERENCIA">{t("Transferencia")}</option>
              </select>
            </div>
          </div>
        )}
        {errores.pago && (
          <p className="campo__error">{t(errores.pago)}</p>
        )}

        <div className="campo">
          <label
            className="campo__etiqueta"
            htmlFor="movimiento-observaciones"
          >
            {t("Observaciones")}
          </label>
          <textarea
            id="movimiento-observaciones"
            className="campo__control campo__area"
            rows={2}
            value={observaciones}
            onChange={(evento) =>
              setObservaciones(evento.target.value)
            }
            disabled={guardando}
          />
        </div>

        <div className="acciones-formulario">
          <button
            type="submit"
            className="boton boton--primario"
            disabled={guardando}
            aria-busy={guardando}
          >
            {guardando ? t("Guardando…") : t("Guardar movimiento")}
          </button>
          <button
            type="button"
            className="boton boton--secundario"
            onClick={onCancelar}
            disabled={guardando}
          >
            {t("Cancelar")}
          </button>
        </div>
      </form>
    </section>
  );
}
