import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { IdiomaProvider } from "./idioma/contextoIdioma";
import { RutasApp } from "./rutas/RutasApp";

export function App() {
  return (
    <IdiomaProvider>
      <BrowserRouter>
        <AuthProvider>
          <RutasApp />
        </AuthProvider>
      </BrowserRouter>
    </IdiomaProvider>
  );
}
