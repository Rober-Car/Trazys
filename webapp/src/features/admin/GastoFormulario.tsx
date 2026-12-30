import { useState, type FormEvent } from "react";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  fechaActualMs,
  formatearFechaInput,
  parsearFechaLocalInput,
} from "../../data/models/fecha";
import {
  validarDatosGasto,
  type DatosGasto,
  type ErroresGasto,
  type Gasto,
} from "../../data/models/gasto";

interface GastoFormularioProps {
  gasto: Gasto | null;
  guardando: boolean;
  onGuardar: (datos: DatosGasto) => void;
  onCancelar: () => void;
}

export function GastoFormulario({
  gasto,
  guardando,
  onGuardar,
  onCancelar,
}: GastoFormularioProps) {
  const { t } = useIdioma();
  const [concepto, setConcepto] = useState(gasto?.concepto ?? "");
  const [importe, setImporte] = useState(
    gasto ? String(gasto.importe) : "",
  );
  const [fecha, setFecha] = useState(
    gasto
      ? formatearFechaInput(gasto.fecha)
      : formatearFechaInput(fechaActualMs()),
  );
  const [observaciones, setObservaciones] = useState(
    gasto?.observaciones ?? "",
  );
  const [errores, setErrores] = useState<ErroresGasto>({});

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const importeNumero = Number(importe.replace(",", "."));
    const fechaMs = parsearFechaLocalInput(fecha);
    const datos: DatosGasto = {
      concepto,
      importe: Number.isFinite(importeNumero)
        ? importeNumero
        : Number.NaN,
      fecha: fechaMs ?? Number.NaN,
      observaciones,
    };
    const erroresActuales = validarDatosGasto(datos);
    setErrores(erroresActuales);
    if (Object.keys(erroresActuales).length > 0) {
      return;
    }
    onGuardar(datos);
  }

  return (
    <section
      className="tarjeta-centro"
      aria-labelledby="titulo-formulario-gasto"
    >
      <h2 id="titulo-formulario-gasto">
        {gasto ? t("Editar gasto") : t("Nuevo gasto")}
      </h2>
      <form className="formulario" onSubmit={manejarEnvio} noValidate>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gasto-concepto">
            {t("Concepto")}
          </label>
          <input
            id="gasto-concepto"
            className="campo__control"
            value={concepto}
            onChange={(evento) => {
              setConcepto(evento.target.value);
              setErrores((anteriores) => ({
                ...anteriores,
                concepto: undefined,
              }));
            }}
            disabled={guardando}
            aria-invalid={Boolean(errores.concepto)}
          />
          {errores.concepto && (
            <p className="campo__error">{t(errores.concepto)}</p>
          )}
        </div>
        <div className="rejilla-fechas">
          <div className="campo">
            <label className="campo__etiqueta" htmlFor="gasto-importe">
              {t("Importe")}
            </label>
            <input
              id="gasto-importe"
              type="text"
              inputMode="decimal"
              className="campo__control"
              value={importe}
              onChange={(evento) => {
                setImporte(evento.target.value);
                setErrores((anteriores) => ({
                  ...anteriores,
                  importe: undefined,
                }));
              }}
              disabled={guardando}
              aria-invalid={Boolean(errores.importe)}
            />
            {errores.importe && (
              <p className="campo__error">{t(errores.importe)}</p>
            )}
          </div>
          <div className="campo">
            <label className="campo__etiqueta" htmlFor="gasto-fecha">
              {t("Fecha")}
            </label>
            <input
              id="gasto-fecha"
              type="date"
              className="campo__control"
              value={fecha}
              onChange={(evento) => {
                setFecha(evento.target.value);
                setErrores((anteriores) => ({
                  ...anteriores,
                  fecha: undefined,
                }));
              }}
              disabled={guardando}
              aria-invalid={Boolean(errores.fecha)}
            />
            {errores.fecha && (
              <p className="campo__error">{t(errores.fecha)}</p>
            )}
          </div>
        </div>
        <div className="campo">
          <label
            className="campo__etiqueta"
            htmlFor="gasto-observaciones"
          >
            {t("Observaciones")}
          </label>
          <textarea
            id="gasto-observaciones"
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
            {guardando ? t("Guardando…") : t("Guardar gasto")}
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
