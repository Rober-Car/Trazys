import {
  MoreVertical,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

export interface AccionMenu {
  clave: string;
  etiqueta: string;
  icono?: LucideIcon;
  to?: string;
  onClick?: () => void;
  peligro?: boolean;
  disabled?: boolean;
}

interface MenuAccionesProps {
  etiqueta: string;
  abierto: boolean;
  acciones: readonly AccionMenu[];
  onAlternar: () => void;
  onCerrar: () => void;
}

export function MenuAcciones({
  etiqueta,
  abierto,
  acciones,
  onAlternar,
  onCerrar,
}: MenuAccionesProps) {
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) {
      return;
    }
    function manejarPuntero(evento: PointerEvent) {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(evento.target as Node)
      ) {
        onCerrar();
      }
    }
    function manejarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        onCerrar();
      }
    }
    document.addEventListener("pointerdown", manejarPuntero);
    document.addEventListener("keydown", manejarTecla);
    return () => {
      document.removeEventListener("pointerdown", manejarPuntero);
      document.removeEventListener("keydown", manejarTecla);
    };
  }, [abierto, onCerrar]);

  return (
    <div className="ui-menu-acciones" ref={contenedorRef}>
      <button
        type="button"
        className="ui-boton-icono"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={onAlternar}
      >
        <MoreVertical size={18} strokeWidth={1.9} aria-hidden="true" />
      </button>
      {abierto && (
        <div
          className="ui-menu-acciones__lista"
          role="menu"
          aria-label={etiqueta}
        >
          {acciones.map((accion) => {
            const Icono = accion.icono;
            const clase = `ui-menu-acciones__item${
              accion.peligro ? " ui-menu-acciones__item--peligro" : ""
            }`;
            if (accion.to) {
              return (
                <Link
                  key={accion.clave}
                  className={clase}
                  role="menuitem"
                  to={accion.to}
                  onClick={onCerrar}
                  aria-disabled={accion.disabled || undefined}
                >
                  {Icono && (
                    <Icono size={16} strokeWidth={1.9} aria-hidden="true" />
                  )}
                  {accion.etiqueta}
                </Link>
              );
            }
            return (
              <button
                key={accion.clave}
                type="button"
                className={clase}
                role="menuitem"
                onClick={() => {
                  if (accion.disabled) {
                    return;
                  }
                  onCerrar();
                  accion.onClick?.();
                }}
                disabled={accion.disabled}
              >
                {Icono && (
                  <Icono size={16} strokeWidth={1.9} aria-hidden="true" />
                )}
                {accion.etiqueta}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
