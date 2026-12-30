import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../app/auth/contextoAuth";
import { useIdioma } from "../app/idioma/contextoIdioma";
import { rutaInicialParaRol } from "../data/models/usuario";
import { BotonCerrarSesion } from "../components/BotonCerrarSesion";
import { FooterLegal } from "../components/FooterLegal";
import { Logo } from "../components/Logo";
import { PantallaCargando } from "../components/PantallaCargando";
import { AdminLayout } from "./AdminLayout";

interface LayoutAreaProps {
  tituloArea: string;
}

export function LayoutArea({ tituloArea }: LayoutAreaProps) {
  const { estado } = useAuth();
  const { t } = useIdioma();

  if (estado.tipo !== "autenticado") {
    return <PantallaCargando mensaje="Comprobando tu sesión…" />;
  }

  const { usuario } = estado;
  if (usuario.rol === "ADMIN") {
    return <AdminLayout />;
  }
  const nombreRol = t("Cliente");

  return (
    <div className="layout-area">
      <a className="salto-contenido" href="#contenido-principal">
        {t("Saltar al contenido")}
      </a>
      <header className="layout-cabecera">
        <div className="layout-cabecera__interior">
          <Link
            className="marca"
            to={rutaInicialParaRol(usuario.rol)}
            aria-label={t("Trazys, ir al inicio de {rol}", {
              rol: nombreRol,
            })}
          >
            <Logo tamano="pequeno" decorativo />
            <span className="marca__texto">
              <strong>{t("Trazys")}</strong>
              <span className="marca__area">{t(tituloArea)}</span>
            </span>
          </Link>
          <div className="layout-usuario">
            <div className="layout-usuario__datos">
              <span className="layout-usuario__email">
                {usuario.email ?? t("Sin correo")}
              </span>
              <span className="etiqueta-rol">{nombreRol}</span>
            </div>
            <BotonCerrarSesion />
          </div>
        </div>
      </header>
      <main
        id="contenido-principal"
        className="layout-contenido"
        tabIndex={-1}
      >
        <Outlet />
      </main>
      <FooterLegal />
    </div>
  );
}
