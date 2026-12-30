import { useIdioma } from "../app/idioma/contextoIdioma";
import { Logo } from "./Logo";

interface PantallaSinConfiguracionProps {
  variablesFaltantes: readonly string[];
}

export function PantallaSinConfiguracion({
  variablesFaltantes,
}: PantallaSinConfiguracionProps) {
  const { t } = useIdioma();
  return (
    <div className="pantalla-auth">
      <section className="tarjeta-auth" role="alert">
        <div className="tarjeta-auth__marca">
          <Logo tamano="grande" />
        </div>
        <h1>{t("Configuración pendiente")}</h1>
        <p>
          {t(
            "Trazys Web no puede conectar con Firebase porque faltan variables de entorno.",
          )}
        </p>
        {variablesFaltantes.length > 0 && (
          <>
            <p className="texto-secundario">{t("Variables sin definir:")}</p>
            <ul className="lista-variables">
              {variablesFaltantes.map((variable) => (
                <li key={variable}>
                  <code>{variable}</code>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="texto-secundario">
          {t(
            "Define las variables en el archivo .env.local (toma .env.example como referencia) y vuelve a compilar la aplicación.",
          )}
        </p>
      </section>
    </div>
  );
}
