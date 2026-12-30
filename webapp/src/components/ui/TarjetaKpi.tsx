import type { LucideIcon } from "lucide-react";

interface TarjetaKpiProps {
  titulo: string;
  valor: string | number;
  descripcion?: string;
  icono: LucideIcon;
  tono?: "primario" | "exito" | "aviso" | "peligro" | "neutro";
  cargando?: boolean;
  compacto?: boolean;
}

export function TarjetaKpi({
  titulo,
  valor,
  descripcion,
  icono: Icono,
  tono = "primario",
  cargando = false,
  compacto = false,
}: TarjetaKpiProps) {
  return (
    <article
      className={`ui-kpi ui-kpi--${tono}${compacto ? " ui-kpi--compacta" : ""}`}
    >
      <div className="ui-kpi__cabecera">
        <span className="ui-kpi__titulo">{titulo}</span>
        <span className="ui-kpi__icono" aria-hidden="true">
          <Icono size={18} strokeWidth={1.9} />
        </span>
      </div>
      {cargando ? (
        <span className="ui-esqueleto ui-esqueleto--kpi" aria-hidden="true" />
      ) : (
        <strong className="ui-kpi__valor">{valor}</strong>
      )}
      {descripcion && (
        <p className="ui-kpi__descripcion">{descripcion}</p>
      )}
    </article>
  );
}
