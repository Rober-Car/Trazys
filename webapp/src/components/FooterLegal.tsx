import { useIdioma } from "../app/idioma/contextoIdioma";

const ANIO_ACTUAL = new Date().getFullYear();

export function FooterLegal() {
  const { t } = useIdioma();
  return (
    <footer className="pie-legal">
      <nav aria-label={t("Información legal")}>
        <a href="/privacidad">{t("Privacidad")}</a>
        <span aria-hidden="true">·</span>
        <a href="/terminos">{t("Términos")}</a>
        <span aria-hidden="true">·</span>
        <a href="/eliminar-cuenta">{t("Eliminar cuenta")}</a>
      </nav>
      <p>
        {t("© {anio} Trazys. Todos los derechos reservados.", {
          anio: ANIO_ACTUAL,
        })}
      </p>
    </footer>
  );
}
