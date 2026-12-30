import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  DatabaseBackup,
  Dumbbell,
  Flag,
  Inbox,
  LayoutDashboard,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  ScanLine,
  Settings,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import { Logo } from "../Logo";

interface ElementoMenu {
  etiqueta: string;
  to: string;
  icono: LucideIcon;
  end?: boolean;
}

interface SeccionMenu {
  titulo: string;
  elementos: ElementoMenu[];
}

const SECCIONES: readonly SeccionMenu[] = [
  {
    titulo: "General",
    elementos: [
      {
        etiqueta: "Panel principal",
        to: "/admin",
        icono: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    titulo: "Gestión",
    elementos: [
      { etiqueta: "Clientes", to: "/admin/clientes", icono: Users },
      {
        etiqueta: "Actividades",
        to: "/admin/actividades",
        icono: Dumbbell,
      },
      {
        etiqueta: "Sesiones",
        to: "/admin/sesiones",
        icono: CalendarDays,
      },
      {
        etiqueta: "Rutinas",
        to: "/admin/rutinas",
        icono: ListChecks,
      },
      {
        etiqueta: "Reservas",
        to: "/admin/reservas",
        icono: CalendarCheck,
      },
    ],
  },
  {
    titulo: "Comunicación",
    elementos: [
      {
        etiqueta: "Notificaciones",
        to: "/admin/notificaciones",
        icono: Bell,
      },
      {
        etiqueta: "Solicitudes",
        to: "/admin/solicitudes",
        icono: Inbox,
      },
      {
        etiqueta: "Denuncias",
        to: "/admin/denuncias",
        icono: Flag,
      },
    ],
  },
  {
    titulo: "Administración",
    elementos: [
      { etiqueta: "Economía", to: "/admin/economia", icono: Wallet },
      {
        etiqueta: "Trazys Access",
        to: "/admin/access",
        icono: ScanLine,
      },
      {
        etiqueta: "Backups",
        to: "/admin/backups",
        icono: DatabaseBackup,
      },
    ],
  },
  {
    titulo: "Configuración",
    elementos: [
      { etiqueta: "Centro", to: "/admin/centro", icono: Building2 },
      { etiqueta: "Ajustes", to: "/admin/ajustes", icono: Settings },
    ],
  },
];

interface AdminSidebarProps {
  contraido: boolean;
  onAlternarContraido: () => void;
  onCerrarMenu: () => void;
}

export function AdminSidebar({
  contraido,
  onAlternarContraido,
  onCerrarMenu,
}: AdminSidebarProps) {
  const { t } = useIdioma();

  return (
    <aside
      id="admin-sidebar"
      className={`admin-sidebar${
        contraido ? " admin-sidebar--contraida" : ""
      }`}
      aria-label={t("Menú de administración")}
    >
      <div className="admin-sidebar__marca">
        <Link
          className="admin-sidebar__logo"
          to="/admin"
          aria-label={t("Trazys, ir al inicio de Administración")}
          onClick={onCerrarMenu}
        >
          <Logo tamano="pequeno" decorativo />
          <span className="admin-sidebar__logo-texto">
            <strong>Trazys</strong>
            <small>{t("Administración")}</small>
          </span>
        </Link>
        <button
          type="button"
          className="admin-sidebar__cerrar-movil"
          onClick={onCerrarMenu}
          aria-label={t("Cerrar menú")}
        >
          <X size={20} />
        </button>
      </div>

      <nav className="admin-sidebar__nav">
        {SECCIONES.map((seccion) => (
          <div className="admin-sidebar__seccion" key={seccion.titulo}>
            <p className="admin-sidebar__seccion-titulo">
              {t(seccion.titulo)}
            </p>
            <ul className="admin-sidebar__lista">
              {seccion.elementos.map(
                ({ etiqueta, to, icono: Icono, end }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      className={({ isActive }) =>
                        `admin-sidebar__enlace${
                          isActive
                            ? " admin-sidebar__enlace--activo"
                            : ""
                        }`
                      }
                      aria-label={t(etiqueta)}
                      title={contraido ? t(etiqueta) : undefined}
                      onClick={onCerrarMenu}
                    >
                      <Icono
                        className="admin-sidebar__icono"
                        size={18}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                      <span className="admin-sidebar__etiqueta">
                        {t(etiqueta)}
                      </span>
                    </NavLink>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </nav>

      <div className="admin-sidebar__pie">
        <button
          type="button"
          className="admin-sidebar__contraer"
          onClick={onAlternarContraido}
          aria-label={t(
            contraido ? "Expandir menú" : "Contraer menú",
          )}
          title={t(contraido ? "Expandir menú" : "Contraer menú")}
          aria-expanded={!contraido}
          aria-controls="admin-sidebar"
        >
          {contraido ? (
            <PanelLeftOpen size={18} strokeWidth={1.9} />
          ) : (
            <PanelLeftClose size={18} strokeWidth={1.9} />
          )}
          <span>{t(contraido ? "Expandir menú" : "Contraer menú")}</span>
        </button>
      </div>
    </aside>
  );
}
