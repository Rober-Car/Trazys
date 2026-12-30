import { useIdioma } from "../app/idioma/contextoIdioma";

interface PantallaCargandoProps {
  mensaje?: string;
}

export function PantallaCargando({
  mensaje = "Cargando…",
}: PantallaCargandoProps) {
  const { t } = useIdioma();
  return (
    <div className="pantalla-estado" role="status" aria-live="polite">
      <span className="cargador" aria-hidden="true" />
      <p>{t(mensaje)}</p>
    </div>
  );
}
