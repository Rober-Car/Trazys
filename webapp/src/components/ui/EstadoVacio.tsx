import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EstadoVacioProps {
  icono: LucideIcon;
  titulo: string;
  descripcion?: string;
  accion?: ReactNode;
  compacto?: boolean;
}

export function EstadoVacio({
  icono: Icono,
  titulo,
  descripcion,
  accion,
  compacto = false,
}: EstadoVacioProps) {
  return (
    <div
      className={`ui-vacio${compacto ? " ui-vacio--compacto" : ""}`}
      role="status"
    >
      <span className="ui-vacio__icono" aria-hidden="true">
        <Icono size={22} strokeWidth={1.8} />
      </span>
      <strong className="ui-vacio__titulo">{titulo}</strong>
      {descripcion && (
        <p className="ui-vacio__descripcion">{descripcion}</p>
      )}
      {accion && <div className="ui-vacio__accion">{accion}</div>}
    </div>
  );
}
