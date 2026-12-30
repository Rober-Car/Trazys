import type { ReactNode } from "react";

export type TonoInsignia =
  | "neutro"
  | "primario"
  | "exito"
  | "aviso"
  | "peligro";

interface InsigniaEstadoProps {
  children: ReactNode;
  tono?: TonoInsignia;
}

export function InsigniaEstado({
  children,
  tono = "neutro",
}: InsigniaEstadoProps) {
  return (
    <span className={`ui-insignia ui-insignia--${tono}`}>{children}</span>
  );
}
