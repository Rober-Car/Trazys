import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../app/firebase/cliente";
import { useIdioma } from "../app/idioma/contextoIdioma";
import { obtenerNegocio } from "../data/repositories/negocioRepository";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { AdminTopbar } from "../components/admin/AdminTopbar";
import { FooterLegal } from "../components/FooterLegal";

const CLAVE_SIDEBAR = "trazys_admin_sidebar_contraido";

function leerSidebarContraido(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_SIDEBAR) === "1";
  } catch {
    return false;
  }
}

function guardarSidebarContraido(contraido: boolean): void {
  try {
    window.localStorage.setItem(CLAVE_SIDEBAR, contraido ? "1" : "0");
  } catch {
    // Sin almacenamiento local se conserva solo en memoria.
  }
}

export function AdminLayout() {
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario =
    estado.tipo === "autenticado" ? estado.usuario : null;
  const [contraido, setContraido] = useState(leerSidebarContraido);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [nombreNegocio, setNombreNegocio] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!usuario || usuario.rol !== "ADMIN" || !usuario.negocioId) {
      return;
    }
    const servicios = obtenerServiciosFirebase();
    if (!servicios.disponible) {
      return;
    }
    let cancelado = false;
    void obtenerNegocio(servicios.db, usuario.negocioId)
      .then((resultado) => {
        if (!cancelado && resultado.ok && resultado.negocio) {
          setNombreNegocio(resultado.negocio.nombre);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  if (!usuario || usuario.rol !== "ADMIN") {
    return null;
  }

  function alternarContraido() {
    setContraido((anterior) => {
      const nuevo = !anterior;
      guardarSidebarContraido(nuevo);
      return nuevo;
    });
  }

  return (
    <div
      className={`admin-shell${
        contraido ? " admin-shell--contraido" : ""
      }${menuAbierto ? " admin-shell--menu-abierto" : ""}`}
    >
      <a className="salto-contenido" href="#contenido-principal">
        {t("Saltar al contenido")}
      </a>
      <AdminSidebar
        contraido={contraido}
        onAlternarContraido={alternarContraido}
        onCerrarMenu={() => setMenuAbierto(false)}
      />
      <button
        type="button"
        className="admin-overlay"
        aria-label={t("Cerrar menú")}
        onClick={() => setMenuAbierto(false)}
      />
      <div className="admin-principal">
        <AdminTopbar
          usuario={usuario}
          nombreNegocio={nombreNegocio}
          onAbrirMenu={() => setMenuAbierto(true)}
        />
        <main
          id="contenido-principal"
          className="admin-contenido"
          tabIndex={-1}
        >
          <Outlet />
        </main>
        <FooterLegal />
      </div>
    </div>
  );
}
