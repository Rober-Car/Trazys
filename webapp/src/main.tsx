import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import { App } from "./app/App";
import { inicializarIdioma } from "./app/preferencias/idioma";
import { inicializarTema } from "./app/preferencias/tema";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/auth.css";
import "./styles/app.css";
import "./styles/ui-system.css";

inicializarTema();
inicializarIdioma();

const contenedor = document.getElementById("root");

if (!contenedor) {
  throw new Error("No se ha encontrado el elemento raíz de Trazys Web.");
}

createRoot(contenedor).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
