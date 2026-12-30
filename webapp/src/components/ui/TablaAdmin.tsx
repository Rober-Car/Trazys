import type { ReactNode } from "react";
import { useIdioma } from "../../app/idioma/contextoIdioma";

export interface ColumnaTabla<T> {
  clave: string;
  encabezado: string;
  render: (fila: T) => ReactNode;
  alineacion?: "izquierda" | "centro" | "derecha";
}

interface TablaAdminProps<T> {
  columnas: readonly ColumnaTabla<T>[];
  filas: readonly T[];
  obtenerClave: (fila: T) => string | number;
  vacio?: ReactNode;
  cargando?: boolean;
  etiqueta?: string;
}

export function TablaAdmin<T>({
  columnas,
  filas,
  obtenerClave,
  vacio,
  cargando = false,
  etiqueta,
}: TablaAdminProps<T>) {
  const { t } = useIdioma();
  if (cargando) {
    return (
      <p className="ui-panel__cargando" role="status">
        <span className="cargador" aria-hidden="true" />
        {t("Cargando…")}
      </p>
    );
  }
  if (filas.length === 0) {
    return <>{vacio ?? null}</>;
  }
  return (
    <div className="ui-tabla-wrap">
      <table className="ui-tabla" aria-label={etiqueta}>
        <thead>
          <tr>
            {columnas.map((columna) => (
              <th
                key={columna.clave}
                scope="col"
                className={
                  columna.alineacion
                    ? `ui-tabla__celda--${columna.alineacion}`
                    : undefined
                }
              >
                {columna.encabezado}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={obtenerClave(fila)}>
              {columnas.map((columna) => (
                <td
                  key={columna.clave}
                  className={
                    columna.alineacion
                      ? `ui-tabla__celda--${columna.alineacion}`
                      : undefined
                  }
                >
                  {columna.render(fila)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
