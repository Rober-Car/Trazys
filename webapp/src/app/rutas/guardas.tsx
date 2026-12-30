import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { PantallaCargando } from "../../components/PantallaCargando";
import { PantallaSinConfiguracion } from "../../components/PantallaSinConfiguracion";
import {
  rutaInicialParaRol,
  type RolUsuario,
} from "../../data/models/usuario";
import { useAuth } from "../auth/contextoAuth";

interface RutaProtegidaProps {
  rolPermitido: RolUsuario;
  children: ReactNode;
}

export function RutaInicio() {
  const { estado } = useAuth();

  if (estado.tipo === "cargando") {
    return <PantallaCargando mensaje="Comprobando tu sesión…" />;
  }

  if (estado.tipo === "sin-configuracion") {
    return (
      <PantallaSinConfiguracion
        variablesFaltantes={estado.variablesFaltantes}
      />
    );
  }

  if (estado.tipo === "no-autenticado") {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={rutaInicialParaRol(estado.usuario.rol)} replace />;
}

export function RutaPublica({ children }: { children: ReactNode }) {
  const { estado } = useAuth();

  if (estado.tipo === "cargando") {
    return <PantallaCargando mensaje="Comprobando tu sesión…" />;
  }

  if (estado.tipo === "sin-configuracion") {
    return (
      <PantallaSinConfiguracion
        variablesFaltantes={estado.variablesFaltantes}
      />
    );
  }

  if (estado.tipo === "autenticado") {
    return <Navigate to={rutaInicialParaRol(estado.usuario.rol)} replace />;
  }

  return <>{children}</>;
}

export function RutaProtegida({
  rolPermitido,
  children,
}: RutaProtegidaProps) {
  const { estado } = useAuth();

  if (estado.tipo === "cargando") {
    return <PantallaCargando mensaje="Comprobando tu sesión…" />;
  }

  if (estado.tipo === "sin-configuracion") {
    return (
      <PantallaSinConfiguracion
        variablesFaltantes={estado.variablesFaltantes}
      />
    );
  }

  if (estado.tipo === "no-autenticado") {
    return <Navigate to="/login" replace />;
  }

  if (estado.usuario.rol !== rolPermitido) {
    return <Navigate to={rutaInicialParaRol(estado.usuario.rol)} replace />;
  }

  return <>{children}</>;
}
