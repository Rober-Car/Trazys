import type { ReactNode } from "react";

interface CabeceraPaginaProps {
  sobrelinea?: string;
  titulo: string;
  descripcion?: string;
  meta?: ReactNode;
  acciones?: ReactNode;
  idTitulo?: string;
}

export function CabeceraPagina({
  sobrelinea,
  titulo,
  descripcion,
  meta,
  acciones,
  idTitulo,
}: CabeceraPaginaProps) {
  return (
    <header className="ui-cabecera-pagina">
      <div className="ui-cabecera-pagina__texto">
        {sobrelinea && <p className="ui-cabecera-pagina__sobrelinea">{sobrelinea}</p>}
        <h1 id={idTitulo} className="ui-cabecera-pagina__titulo">
          {titulo}
        </h1>
        {descripcion && (
          <p className="ui-cabecera-pagina__descripcion">{descripcion}</p>
        )}
        {meta && <div className="ui-cabecera-pagina__meta">{meta}</div>}
      </div>
      {acciones && (
        <div className="ui-cabecera-pagina__acciones">{acciones}</div>
      )}
    </header>
  );
}
