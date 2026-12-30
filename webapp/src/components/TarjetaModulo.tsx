import { Link } from "react-router-dom";
import { useIdioma } from "../app/idioma/contextoIdioma";

interface TarjetaModuloProps {
  titulo: string;
  descripcion: string;
  estado?: string;
  to?: string;
  badge?: number;
}

export function TarjetaModulo({
  titulo,
  descripcion,
  estado = "Próximamente",
  to,
  badge,
}: TarjetaModuloProps) {
  const { t } = useIdioma();
  const contenido = (
    <>
      <span className="tarjeta-modulo__estado">{t(estado)}</span>
      {badge !== undefined && badge > 0 && (
        <span
          className="tarjeta-modulo__badge"
          aria-label={t("{cantidad} sin leer", { cantidad: badge })}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      <h2>{t(titulo)}</h2>
      <p>{t(descripcion)}</p>
    </>
  );

  if (to) {
    return (
      <Link className="tarjeta-modulo tarjeta-modulo--enlace" to={to}>
        {contenido}
      </Link>
    );
  }

  return <article className="tarjeta-modulo">{contenido}</article>;
}
