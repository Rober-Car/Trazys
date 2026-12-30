import { useState } from "react";
import { useAuth } from "../app/auth/contextoAuth";
import { useIdioma } from "../app/idioma/contextoIdioma";

export function BotonCerrarSesion() {
  const { cerrarSesion } = useAuth();
  const { t } = useIdioma();
  const [cerrando, setCerrando] = useState(false);

  async function manejarCierre() {
    if (cerrando) {
      return;
    }

    setCerrando(true);
    try {
      await cerrarSesion();
    } finally {
      setCerrando(false);
    }
  }

  return (
    <button
      type="button"
      className="boton boton--secundario"
      onClick={() => void manejarCierre()}
      disabled={cerrando}
      aria-busy={cerrando}
    >
      {cerrando ? t("Cerrando sesión…") : t("Cerrar sesión")}
    </button>
  );
}
