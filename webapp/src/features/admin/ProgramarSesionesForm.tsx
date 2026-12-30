import { useState, type FormEvent } from "react";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  formatearFechaInput,
  inicioDeHoy,
  parsearFechaLocalInput,
} from "../../data/models/fecha";
import {
  DIAS_SEMANA,
  validarProgramacion,
  type DatosProgramacion,
  type DiaSemana,
  type ErroresProgramacion,
} from "../../data/models/sesion";

interface ProgramarSesionesFormProps {
  generando: boolean;
  onGenerar: (datos: DatosProgramacion) => void | Promise<void>;
}

export function ProgramarSesionesForm({
  generando,
  onGenerar,
}: ProgramarSesionesFormProps) {
  const { t } = useIdioma();
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [horarios, setHorarios] = useState<
    Partial<Record<DiaSemana, string>>
  >({});
  const [horaGlobal, setHoraGlobal] = useState("");
  const [apertura, setApertura] = useState("");
  const [duracion, setDuracion] = useState("60");
  const [capacidad, setCapacidad] = useState("20");
  const [errores, setErrores] = useState<ErroresProgramacion>({});

  const hoyInput = formatearFechaInput(inicioDeHoy());

  function limpiarError(campo: keyof ErroresProgramacion) {
    setErrores((anteriores) => ({ ...anteriores, [campo]: undefined }));
  }

  function alternarDia(dia: DiaSemana, marcado: boolean) {
    setHorarios((anteriores) => {
      const siguientes = { ...anteriores };
      if (marcado) {
        siguientes[dia] =
          anteriores[dia] ?? (horaGlobal || "18:00");
      } else {
        delete siguientes[dia];
      }
      return siguientes;
    });
    limpiarError("dias");
  }

  function cambiarHoraDia(dia: DiaSemana, hora: string) {
    setHorarios((anteriores) => ({ ...anteriores, [dia]: hora }));
    limpiarError("dias");
  }

  function aplicarHoraGlobal() {
    if (!horaGlobal) {
      return;
    }
    setHorarios((anteriores) => {
      const siguientes = { ...anteriores };
      for (const { dia } of DIAS_SEMANA) {
        if (anteriores[dia] !== undefined) {
          siguientes[dia] = horaGlobal;
        }
      }
      return siguientes;
    });
    limpiarError("dias");
  }

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (generando) {
      return;
    }

    const datos: DatosProgramacion = {
      desde: parsearFechaLocalInput(desde),
      hasta: parsearFechaLocalInput(hasta),
      horariosPorDia: horarios,
      aperturaReserva:
        apertura.trim() === "" ? null : apertura.trim(),
      duracion,
      capacidad,
    };
    const erroresValidacion = validarProgramacion(datos);
    setErrores(erroresValidacion);
    if (Object.keys(erroresValidacion).length > 0) {
      return;
    }
    void onGenerar(datos);
  }

  const diasSeleccionados = Object.values(horarios).some(
    (hora) => hora !== undefined,
  );

  return (
    <section
      className="tarjeta-centro"
      aria-labelledby="titulo-programar-sesiones"
    >
      <h2 id="titulo-programar-sesiones">{t("Programar sesiones")}</h2>
      <p className="tarjeta-centro__descripcion">
        {t(
          "Al generar se eliminarán las sesiones futuras de esta actividad y sus reservas asociadas, y se crearán las nuevas en el rango indicado. Las sesiones pasadas se conservan.",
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
              htmlFor="sesiones-desde"
            >
              {t("Fecha desde")}
            </label>
            <input
              id="sesiones-desde"
              name="desde"
              type="date"
              className="campo__control"
              min={hoyInput}
              value={desde}
              onChange={(evento) => {
                setDesde(evento.target.value);
                limpiarError("desde");
                limpiarError("hasta");
              }}
              aria-invalid={Boolean(errores.desde)}
              aria-describedby={
                errores.desde ? "sesiones-desde-error" : undefined
              }
              disabled={generando}
            />
            {errores.desde && (
              <p id="sesiones-desde-error" className="campo__error">
                {t(errores.desde)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesiones-hasta"
            >
              {t("Fecha hasta")}
            </label>
            <input
              id="sesiones-hasta"
              name="hasta"
              type="date"
              className="campo__control"
              min={desde || hoyInput}
              value={hasta}
              onChange={(evento) => {
                setHasta(evento.target.value);
                limpiarError("hasta");
              }}
              aria-invalid={Boolean(errores.hasta)}
              aria-describedby={
                errores.hasta ? "sesiones-hasta-error" : undefined
              }
              disabled={generando}
            />
            {errores.hasta && (
              <p id="sesiones-hasta-error" className="campo__error">
                {t(errores.hasta)}
              </p>
            )}
          </div>
        </div>

        <fieldset
          className="grupo-dias"
          aria-describedby={
            errores.dias ? "sesiones-dias-error" : undefined
          }
        >
          <legend className="campo__etiqueta">
            {t("Días de la semana")}
          </legend>
          <p className="campo__ayuda">
            {t("Selecciona los días y asigna una hora a cada uno.")}
          </p>
          <div className="lista-dias">
            {DIAS_SEMANA.map(({ dia, nombre, corto }) => {
              const seleccionado = horarios[dia] !== undefined;
              return (
                <div className="dia-semana" key={dia}>
                  <label className="dia-semana__seleccion">
                    <input
                      type="checkbox"
                      aria-label={t(nombre)}
                      checked={seleccionado}
                      onChange={(evento) =>
                        alternarDia(dia, evento.target.checked)
                      }
                      disabled={generando}
                    />
                    <span className="dia-semana__corto" aria-hidden="true">
                      {t(corto)}
                    </span>
                    <span>{t(nombre)}</span>
                  </label>
                  {seleccionado && (
                    <input
                      type="time"
                      className="campo__control dia-semana__hora"
                      aria-label={t("Hora del {dia}", {
                        dia: t(nombre).toLowerCase(),
                      })}
                      value={horarios[dia] ?? ""}
                      onChange={(evento) =>
                        cambiarHoraDia(dia, evento.target.value)
                      }
                      disabled={generando}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {errores.dias && (
            <p id="sesiones-dias-error" className="campo__error">
              {t(errores.dias)}
            </p>
          )}
        </fieldset>

        <div className="fila-hora-global">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesiones-hora-global"
            >
              {t("Hora para todos los días")}
            </label>
            <input
              id="sesiones-hora-global"
              name="horaGlobal"
              type="time"
              className="campo__control"
              value={horaGlobal}
              onChange={(evento) => setHoraGlobal(evento.target.value)}
              disabled={generando}
            />
            <p className="campo__ayuda">
              {t("Aplica la misma hora a todos los días seleccionados.")}
            </p>
          </div>
          <button
            type="button"
            className="boton boton--secundario"
            onClick={aplicarHoraGlobal}
            disabled={generando || !horaGlobal || !diasSeleccionados}
          >
            {t("Aplicar a todos")}
          </button>
        </div>

        <div className="campo">
          <label
            className="campo__etiqueta"
            htmlFor="sesiones-apertura"
          >
            {t("Apertura de reservas (opcional)")}
          </label>
          <input
            id="sesiones-apertura"
            name="aperturaReserva"
            type="time"
            className="campo__control"
            value={apertura}
            onChange={(evento) => {
              setApertura(evento.target.value);
              limpiarError("apertura");
            }}
            aria-invalid={Boolean(errores.apertura)}
            aria-describedby={
              errores.apertura
                ? "sesiones-apertura-error"
                : "sesiones-apertura-ayuda"
            }
            disabled={generando}
          />
          <p id="sesiones-apertura-ayuda" className="campo__ayuda">
            {t(
              "Déjalo vacío para permitir reservas desde el inicio del día.",
            )}
          </p>
          {errores.apertura && (
            <p id="sesiones-apertura-error" className="campo__error">
              {t(errores.apertura)}
            </p>
          )}
        </div>

        <div className="rejilla-numeros">
          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesiones-duracion"
            >
              {t("Duración (min)")}
            </label>
            <input
              id="sesiones-duracion"
              name="duracion"
              type="text"
              inputMode="numeric"
              className="campo__control"
              value={duracion}
              onChange={(evento) => {
                setDuracion(evento.target.value);
                limpiarError("duracion");
              }}
              aria-invalid={Boolean(errores.duracion)}
              aria-describedby={
                errores.duracion ? "sesiones-duracion-error" : undefined
              }
              disabled={generando}
            />
            {errores.duracion && (
              <p id="sesiones-duracion-error" className="campo__error">
                {t(errores.duracion)}
              </p>
            )}
          </div>

          <div className="campo">
            <label
              className="campo__etiqueta"
              htmlFor="sesiones-capacidad"
            >
              {t("Capacidad")}
            </label>
            <input
              id="sesiones-capacidad"
              name="capacidad"
              type="text"
              inputMode="numeric"
              className="campo__control"
              value={capacidad}
              onChange={(evento) => {
                setCapacidad(evento.target.value);
                limpiarError("capacidad");
              }}
              aria-invalid={Boolean(errores.capacidad)}
              aria-describedby={
                errores.capacidad ? "sesiones-capacidad-error" : undefined
              }
              disabled={generando}
            />
            {errores.capacidad && (
              <p id="sesiones-capacidad-error" className="campo__error">
                {t(errores.capacidad)}
              </p>
            )}
          </div>
        </div>

        <div className="acciones-formulario">
          <button
            type="submit"
            className="boton boton--primario"
            disabled={generando}
            aria-busy={generando}
          >
            {generando
              ? t("Generando sesiones…")
              : t("Generar sesiones")}
          </button>
        </div>
      </form>
    </section>
  );
}
