import { useState, type FormEvent } from "react";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  formularioDesdeSesion,
  normalizarFormularioEdicionSesion,
  parsearEnteroPositivo,
  validarFormularioEdicionSesion,
  type DatosEdicionSesion,
  type ErroresEdicionSesion,
  type FormularioEdicionSesion,
  type Sesion,
} from "../../data/models/sesion";

interface EditarSesionFormProps {
  sesion: Sesion;
  inscritos: number;
  cargandoInscritos: boolean;
  guardando: boolean;
  onGuardar: (datos: DatosEdicionSesion) => void | Promise<void>;
  onCancelar: () => void;
}

export function EditarSesionForm({
  sesion,
  inscritos,
  cargandoInscritos,
  guardando,
  onGuardar,
  onCancelar,
}: EditarSesionFormProps) {
  const { t } = useIdioma();
  const [formulario, setFormulario] = useState<FormularioEdicionSesion>(
    () => formularioDesdeSesion(sesion),
  );
  const [errores, setErrores] = useState<ErroresEdicionSesion>({});

  function actualizarCampo(
    campo: keyof FormularioEdicionSesion,
    valor: string,
    errorCampo: keyof ErroresEdicionSesion,
  ) {
    setFormulario((anteriores) => ({ ...anteriores, [campo]: valor }));
    setErrores((anteriores) => ({ ...anteriores, [errorCampo]: undefined }));
  }

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando) {
      return;
    }
    const erroresValidacion = validarFormularioEdicionSesion(formulario);
    setErrores(erroresValidacion);
    if (Object.keys(erroresValidacion).length > 0) {
      return;
    }
    const datos = normalizarFormularioEdicionSesion(formulario);
    if (datos) {
      void onGuardar(datos);
    }
  }

  const capacidadNumero = parsearEnteroPositivo(formulario.capacidad);
  const plazasDisponibles = Math.max(
    0,
    (capacidadNumero ?? sesion.capacidad) - inscritos,
  );

  return (
    <section
      className="tarjeta-centro"
      aria-labelledby="titulo-editar-sesion"
    >
      <h2 id="titulo-editar-sesion">{t("Editar sesión")}</h2>
      <p className="tarjeta-centro__descripcion">
        {t(
          "Modifica la fecha, la hora, la apertura de reservas, la duración o la capacidad. Las reservas existentes se conservan.",
        )}
      </p>
      <form
        className="formulario"
        onSubmit={manejarEnvio}
        noValidate
      >
        <div className="rejilla-fechas">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesion-editar-fecha"
            >
              {t("Fecha")}
            </label>
            <input
              id="sesion-editar-fecha"
              name="fecha"
              type="date"
              className="campo__control"
              value={formulario.fecha}
              onChange={(evento) =>
                actualizarCampo("fecha", evento.target.value, "fecha")
              }
              aria-invalid={Boolean(errores.fecha)}
              aria-describedby={
                errores.fecha ? "sesion-editar-fecha-error" : undefined
              }
              disabled={guardando}
            />
            {errores.fecha && (
              <p id="sesion-editar-fecha-error" className="campo__error">
                {t(errores.fecha)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesion-editar-hora"
            >
              {t("Hora")}
            </label>
            <input
              id="sesion-editar-hora"
              name="hora"
              type="time"
              className="campo__control"
              value={formulario.hora}
              onChange={(evento) =>
                actualizarCampo("hora", evento.target.value, "hora")
              }
              aria-invalid={Boolean(errores.hora)}
              aria-describedby={
                errores.hora ? "sesion-editar-hora-error" : undefined
              }
              disabled={guardando}
            />
            {errores.hora && (
              <p id="sesion-editar-hora-error" className="campo__error">
                {t(errores.hora)}
              </p>
            )}
          </div>
        </div>

        <div className="campo">
          <label
            className="campo__etiqueta"
            htmlFor="sesion-editar-apertura"
          >
            {t("Apertura de reservas (opcional)")}
          </label>
          <input
            id="sesion-editar-apertura"
            name="aperturaReserva"
            type="time"
            className="campo__control"
            value={formulario.aperturaReserva}
            onChange={(evento) =>
              actualizarCampo(
                "aperturaReserva",
                evento.target.value,
                "apertura",
              )
            }
            aria-invalid={Boolean(errores.apertura)}
            aria-describedby={
              errores.apertura
                ? "sesion-editar-apertura-error"
                : "sesion-editar-apertura-ayuda"
            }
            disabled={guardando}
          />
          <p id="sesion-editar-apertura-ayuda" className="campo__ayuda">
            {t(
              "Déjalo vacío para permitir reservas desde el inicio del día.",
            )}
          </p>
          {errores.apertura && (
            <p id="sesion-editar-apertura-error" className="campo__error">
              {t(errores.apertura)}
            </p>
          )}
        </div>

        <div className="rejilla-numeros">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesion-editar-duracion"
            >
              {t("Duración (min)")}
            </label>
            <input
              id="sesion-editar-duracion"
              name="duracion"
              type="text"
              inputMode="numeric"
              className="campo__control"
              value={formulario.duracion}
              onChange={(evento) =>
                actualizarCampo(
                  "duracion",
                  evento.target.value,
                  "duracion",
                )
              }
              aria-invalid={Boolean(errores.duracion)}
              aria-describedby={
                errores.duracion
                  ? "sesion-editar-duracion-error"
                  : undefined
              }
              disabled={guardando}
            />
            {errores.duracion && (
              <p
                id="sesion-editar-duracion-error"
                className="campo__error"
              >
                {t(errores.duracion)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesion-editar-capacidad"
            >
              {t("Capacidad")}
            </label>
            <input
              id="sesion-editar-capacidad"
              name="capacidad"
              type="text"
              inputMode="numeric"
              className="campo__control"
              value={formulario.capacidad}
              onChange={(evento) =>
                actualizarCampo(
                  "capacidad",
                  evento.target.value,
                  "capacidad",
                )
              }
              aria-invalid={Boolean(errores.capacidad)}
              aria-describedby={
                errores.capacidad
                  ? "sesion-editar-capacidad-error"
                  : undefined
              }
              disabled={guardando}
            />
            {errores.capacidad && (
              <p
                id="sesion-editar-capacidad-error"
                className="campo__error"
              >
                {t(errores.capacidad)}
              </p>
            )}
          </div>
        </div>

        <p className="sesion-plazas" aria-live="polite">
          {cargandoInscritos
            ? t("Calculando reservas activas…")
            : t(
                "Reservas activas: {inscritos} · Plazas disponibles: {plazas}",
                { inscritos, plazas: plazasDisponibles },
              )}
        </p>

        <div className="acciones-formulario">
          <button
            type="submit"
            className="boton boton--primario"
            disabled={guardando}
            aria-busy={guardando}
          >
            {guardando
              ? t("Guardando cambios…")
              : t("Guardar cambios")}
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
