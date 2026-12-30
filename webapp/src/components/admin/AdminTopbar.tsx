import { Menu, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import type { UsuarioTrazys } from "../../data/models/usuario";
import { BotonCerrarSesion } from "../BotonCerrarSesion";

interface AdminTopbarProps {
  usuario: UsuarioTrazys;
  nombreNegocio: string | null;
  onAbrirMenu: () => void;
}

export function AdminTopbar({
  usuario,
  nombreNegocio,
  onAbrirMenu,
}: AdminTopbarProps) {
  const { t } = useIdioma();
  return (
    <header className="admin-topbar">
      <div className="admin-topbar__contexto">
        <button
          type="button"
          className="admin-topbar__menu-movil"
          onClick={onAbrirMenu}
          aria-label={t("Abrir menú")}
          aria-controls="admin-sidebar"
        >
          <Menu size={20} />
        </button>
        <div className="admin-topbar__contexto-texto">
          <strong>{nombreNegocio ?? t("Administración")}</strong>
          <span>{t("Panel de administración")}</span>
        </div>
      </div>

      <div className="admin-topbar__usuario">
        <div className="admin-topbar__datos">
          <span className="admin-topbar__email">
            {usuario.email ?? t("Sin correo")}
          </span>
          <span className="etiqueta-rol">{t("Administración")}</span>
        </div>
        <Link
          className="admin-topbar__cuenta"
          to="/admin/ajustes"
          aria-label={t("Cuenta")}
          title={t("Cuenta")}
        >
          <UserRound size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>{t("Cuenta")}</span>
        </Link>
        <BotonCerrarSesion />
      </div>
    </header>
  );
}
