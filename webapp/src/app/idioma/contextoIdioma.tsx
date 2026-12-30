import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  aplicarIdioma,
  guardarIdioma,
  leerIdioma,
  type Idioma,
} from "../preferencias/idioma";
import { TRADUCCIONES_EN } from "./traducciones";

export type ParametrosTraduccion = Record<
  string,
  string | number | undefined
>;

export interface ValorIdioma {
  idioma: Idioma;
  cambiarIdioma: (idioma: Idioma) => void;
  t: (texto: string, parametros?: ParametrosTraduccion) => string;
}

function interpolar(
  plantilla: string,
  parametros?: ParametrosTraduccion,
): string {
  if (!parametros) {
    return plantilla;
  }
  return plantilla.replace(/\{([a-zA-Z0-9_]+)\}/g, (coincidencia, clave) => {
    const valor = parametros[clave];
    return valor === undefined ? coincidencia : String(valor);
  });
}

function traducirPatron(texto: string): string | null {
  let coincidencia = /^Grupo \((\d+)\)$/.exec(texto);
  if (coincidencia) {
    return `Group (${coincidencia[1]})`;
  }
  coincidencia = /^Todos \((\d+)\)$/.exec(texto);
  if (coincidencia) {
    return `All (${coincidencia[1]})`;
  }
  coincidencia = /^(\d+)\/(\d+) leídas$/.exec(texto);
  if (coincidencia) {
    return `${coincidencia[1]}/${coincidencia[2]} read`;
  }
  coincidencia = /^Cliente #(\d+)$/.exec(texto);
  if (coincidencia) {
    return `Client #${coincidencia[1]}`;
  }
  coincidencia = /^Actividad #(\d+)$/.exec(texto);
  if (coincidencia) {
    return `Activity #${coincidencia[1]}`;
  }
  coincidencia =
    /^(\d+) (?:notificación|notificaciones) sin leer\.$/.exec(texto);
  if (coincidencia) {
    return `${coincidencia[1]} unread notification${coincidencia[1] === "1" ? "" : "s"}.`;
  }
  return null;
}

// eslint-disable-next-line react-refresh/only-export-components
export function traducirTexto(
  idioma: Idioma,
  texto: string,
  parametros?: ParametrosTraduccion,
): string {
  if (idioma === "en") {
    const plantilla =
      TRADUCCIONES_EN[texto] ?? traducirPatron(texto) ?? texto;
    return interpolar(plantilla, parametros);
  }
  return interpolar(texto, parametros);
}

const VALOR_POR_DEFECTO: ValorIdioma = {
  idioma: "es",
  cambiarIdioma: () => undefined,
  t: (texto, parametros) => interpolar(texto, parametros),
};

const ContextoIdioma = createContext<ValorIdioma>(VALOR_POR_DEFECTO);

export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(() => leerIdioma());

  useEffect(() => {
    aplicarIdioma(idioma);
  }, [idioma]);

  const cambiarIdioma = useCallback((nuevo: Idioma) => {
    setIdioma(nuevo);
    guardarIdioma(nuevo);
  }, []);

  const t = useCallback(
    (texto: string, parametros?: ParametrosTraduccion) =>
      traducirTexto(idioma, texto, parametros),
    [idioma],
  );

  const valor = useMemo(
    () => ({ idioma, cambiarIdioma, t }),
    [idioma, cambiarIdioma, t],
  );

  return (
    <ContextoIdioma.Provider value={valor}>
      {children}
    </ContextoIdioma.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useIdioma(): ValorIdioma {
  return useContext(ContextoIdioma);
}
