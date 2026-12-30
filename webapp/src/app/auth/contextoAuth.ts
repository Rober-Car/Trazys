import { createContext, useContext } from "react";
import type { ValorAutenticacionContexto } from "./tipos";

export const ContextoAutenticacion =
  createContext<ValorAutenticacionContexto | null>(null);

export function useAuth(): ValorAutenticacionContexto {
  const contexto = useContext(ContextoAutenticacion);

  if (!contexto) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }

  return contexto;
}
