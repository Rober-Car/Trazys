import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface TarjetaPanelProps {
  titulo: string;
  descripcion?: string;
  icono?: LucideIcon;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function TarjetaPanel({
  titulo,
  descripcion,
  icono: Icono,
  accion,
  children,
  className = "",
}: TarjetaPanelProps) {
  return (
    <section className={`ui-panel ${className}`.trim()}>
      <header className="ui-panel__cabecera">
        <div className="ui-panel__titulo-wrap">
          {Icono && (
            <span className="ui-panel__icono" aria-hidden="true">
              <Icono size={18} strokeWidth={1.9} />
            </span>
          )}
          <div>
            <h2 className="ui-panel__titulo">{titulo}</h2>
            {descripcion && (
              <p className="ui-panel__descripcion">{descripcion}</p>
            )}
          </div>
        </div>
        {accion && <div className="ui-panel__accion">{accion}</div>}
      </header>
      <div className="ui-panel__contenido">{children}</div>
    </section>
  );
}
