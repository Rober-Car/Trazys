import { useEffect, useId, type ReactNode } from "react";
import { useIdioma } from "../app/idioma/contextoIdioma";

interface DialogoConfirmacionProps {
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  textoCancelar?: string;
  textoOcupado?: string;
  peligro?: boolean;
  ocupado?: boolean;
  children?: ReactNode;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function DialogoConfirmacion({
  titulo,
  mensaje,
  textoConfirmar,
  textoCancelar = "Cancelar",
  textoOcupado,
  peligro = false,
  ocupado = false,
  children,
  onConfirmar,
  onCancelar,
}: DialogoConfirmacionProps) {
  const { t } = useIdioma();
  const idBase = useId();
  const idTitulo = `${idBase}-titulo`;
  const idMensaje = `${idBase}-mensaje`;

  useEffect(() => {
    function manejarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape" && !ocupado) {
        onCancelar();
      }
    }
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [ocupado, onCancelar]);

  return (
    <div className="dialogo-fondo" role="presentation">
      <div
        className="dialogo-confirmacion"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idMensaje}
      >
        <h2 id={idTitulo}>{t(titulo)}</h2>
        <p id={idMensaje}>{t(mensaje)}</p>
        {children}
        <div className="dialogo-confirmacion__acciones">
          <button
            type="button"
            className="boton boton--secundario"
            onClick={onCancelar}
            disabled={ocupado}
          >
            {t(textoCancelar)}
          </button>
          <button
            type="button"
            className={
              peligro ? "boton boton--peligro" : "boton boton--primario"
            }
            onClick={onConfirmar}
            disabled={ocupado}
            autoFocus
          >
            {ocupado
              ? t(textoOcupado ?? textoConfirmar)
              : t(textoConfirmar)}
          </button>
        </div>
      </div>
    </div>
  );
}
