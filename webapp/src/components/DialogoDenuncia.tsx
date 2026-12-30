import { useEffect, useId, useState, type FormEvent } from "react";
import { useIdioma } from "../app/idioma/contextoIdioma";
import {
  MAX_DESCRIPCION_DENUNCIA,
  MOTIVOS_DENUNCIA,
  etiquetaMotivoDenuncia,
  type MotivoDenuncia,
} from "../data/models/denuncia";

interface DialogoDenunciaProps {
  titulo: string;
  onCerrar: () => void;
  onEnviar: (
    motivo: MotivoDenuncia,
    descripcion: string | null,
  ) => Promise<{ ok: boolean; mensaje?: string }>;
}

export function DialogoDenuncia({
  titulo,
  onCerrar,
  onEnviar,
}: DialogoDenunciaProps) {
  const { t } = useIdioma();
  const idBase = useId();
  const idTitulo = `${idBase}-titulo`;
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function manejarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape" && !enviando && !enviada) {
        onCerrar();
      }
    }
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [enviando, enviada, onCerrar]);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || !motivo) {
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const resultado = await onEnviar(
        motivo,
        descripcion.trim() === "" ? null : descripcion.trim(),
      );
      if (!resultado.ok) {
        setError(
          t(
            resultado.mensaje ??
              "No se ha podido enviar la denuncia. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setEnviada(true);
    } catch {
      setError(
        t("No se ha podido enviar la denuncia. Inténtalo de nuevo."),
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="dialogo-fondo" role="presentation">
      <div
        className="dialogo-confirmacion dialogo-denuncia"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <h2 id={idTitulo}>{t(titulo)}</h2>
        {enviada ? (
          <>
            <p>{t("Denuncia enviada. Gracias por tu colaboración.")}</p>
            <div className="dialogo-confirmacion__acciones">
              <button
                type="button"
                className="boton boton--primario"
                onClick={onCerrar}
                autoFocus
              >
                {t("Aceptar")}
              </button>
            </div>
          </>
        ) : (
          <form className="formulario" onSubmit={manejarEnvio} noValidate>
            <fieldset className="grupo-dias">
              <legend className="campo__etiqueta">
                {t("Selecciona el motivo de la denuncia")}
              </legend>
              <div className="lista-servicios-contratados">
                {MOTIVOS_DENUNCIA.map((opcion) => (
                  <label
                    key={opcion}
                    className="servicio-contratado"
                  >
                    <input
                      type="radio"
                      name="motivo-denuncia"
                      value={opcion}
                      checked={motivo === opcion}
                      onChange={() => {
                        setMotivo(opcion);
                        setError(null);
                      }}
                      disabled={enviando}
                    />
                    <span className="servicio-contratado__nombre">
                      {t(etiquetaMotivoDenuncia(opcion))}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="campo">
              <label
                className="campo__etiqueta"
                htmlFor={`${idBase}-descripcion`}
              >
                {t("Descripción (opcional)")}
              </label>
              <textarea
                id={`${idBase}-descripcion`}
                className="campo__control campo__area"
                rows={3}
                maxLength={MAX_DESCRIPCION_DENUNCIA}
                value={descripcion}
                onChange={(evento) => {
                  setDescripcion(evento.target.value);
                  setError(null);
                }}
                disabled={enviando}
              />
              <p className="campo__ayuda">
                {descripcion.length}/{MAX_DESCRIPCION_DENUNCIA}
              </p>
            </div>
            {error && (
              <div className="alerta alerta--error" role="alert">
                {t(error)}
              </div>
            )}
            <div className="dialogo-confirmacion__acciones">
              <button
                type="button"
                className="boton boton--secundario"
                onClick={onCerrar}
                disabled={enviando}
              >
                {t("Cancelar")}
              </button>
              <button
                type="submit"
                className="boton boton--primario"
                disabled={motivo === null || enviando}
              >
                {enviando ? t("Enviando…") : t("Enviar denuncia")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
