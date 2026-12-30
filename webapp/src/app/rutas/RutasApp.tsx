import { Navigate, Route, Routes } from "react-router-dom";
import { AccessAdminPage } from "../../features/admin/AccessAdminPage";
import { ActividadesPage } from "../../features/admin/ActividadesPage";
import { AdminHomePage } from "../../features/admin/AdminHomePage";
import { AjustesPage } from "../../features/admin/AjustesPage";
import { BackupsPage } from "../../features/admin/BackupsPage";
import { CentroPage } from "../../features/admin/CentroPage";
import { ClienteFormPage } from "../../features/admin/ClienteFormPage";
import { ClientesPage } from "../../features/admin/ClientesPage";
import { ConfiguracionNotificacionesPage } from "../../features/admin/ConfiguracionNotificacionesPage";
import { CrearNotificacionPage } from "../../features/admin/CrearNotificacionPage";
import { DenunciasPage } from "../../features/admin/DenunciasPage";
import { EconomiaPage } from "../../features/admin/EconomiaPage";
import { HorarioPage } from "../../features/admin/HorarioPage";
import { NotificacionesPage } from "../../features/admin/NotificacionesPage";
import { ReservasPage } from "../../features/admin/ReservasPage";
import { RutinasAdminPage } from "../../features/admin/RutinasAdminPage";
import { SesionesPage } from "../../features/admin/SesionesPage";
import { SolicitudesPage } from "../../features/admin/SolicitudesPage";
import { LoginPage } from "../../features/auth/LoginPage";
import { RegistroPage } from "../../features/auth/RegistroPage";
import { AccessClientePage } from "../../features/cliente/AccessClientePage";
import { AsistentesSesionClientePage } from "../../features/cliente/AsistentesSesionClientePage";
import { ClienteAjustesPage } from "../../features/cliente/ClienteAjustesPage";
import { ClientHomePage } from "../../features/cliente/ClientHomePage";
import { NotificacionesClientePage } from "../../features/cliente/NotificacionesClientePage";
import { ReservasClientePage } from "../../features/cliente/ReservasClientePage";
import { RutinasClientePage } from "../../features/cliente/RutinasClientePage";
import { VinculacionPage } from "../../features/cliente/VinculacionPage";
import {
  HorarioActividadesClientePage,
  HorarioCentroClientePage,
} from "../../features/cliente/HorarioClientePage";
import { PerfilClientePage } from "../../features/cliente/PerfilClientePage";
import { LayoutArea } from "../../layouts/LayoutArea";
import { RutaInicio, RutaProtegida, RutaPublica } from "./guardas";

export function RutasApp() {
  return (
    <Routes>
      <Route path="/" element={<RutaInicio />} />
      <Route
        path="/login"
        element={
          <RutaPublica>
            <LoginPage />
          </RutaPublica>
        }
      />
      <Route
        path="/registro"
        element={
          <RutaPublica>
            <RegistroPage />
          </RutaPublica>
        }
      />
      <Route
        path="/admin"
        element={
          <RutaProtegida rolPermitido="ADMIN">
            <LayoutArea tituloArea="Administración" />
          </RutaProtegida>
        }
      >
        <Route index element={<AdminHomePage />} />
        <Route path="centro" element={<CentroPage />} />
        <Route path="centro/horario" element={<HorarioPage />} />
        <Route path="actividades" element={<ActividadesPage />} />
        <Route path="sesiones" element={<SesionesPage />} />
        <Route path="reservas" element={<ReservasPage />} />
        <Route path="rutinas" element={<RutinasAdminPage />} />
        <Route path="access" element={<AccessAdminPage />} />
        <Route path="economia" element={<EconomiaPage />} />
        <Route path="notificaciones" element={<NotificacionesPage />} />
        <Route
          path="notificaciones/nueva"
          element={<CrearNotificacionPage />}
        />
        <Route
          path="notificaciones/configuracion"
          element={<ConfiguracionNotificacionesPage />}
        />
        <Route path="clientes" element={<ClientesPage />} />
        <Route path="clientes/nuevo" element={<ClienteFormPage />} />
        <Route
          path="clientes/:idCliente/editar"
          element={<ClienteFormPage />}
        />
        <Route path="solicitudes" element={<SolicitudesPage />} />
        <Route path="ajustes" element={<AjustesPage />} />
        <Route path="backups" element={<BackupsPage />} />
        <Route path="denuncias" element={<DenunciasPage />} />
      </Route>
      <Route
        path="/cliente"
        element={
          <RutaProtegida rolPermitido="CLIENTE">
            <LayoutArea tituloArea="Cliente" />
          </RutaProtegida>
        }
      >
        <Route index element={<ClientHomePage />} />
        <Route path="reservas" element={<ReservasClientePage />} />
        <Route
          path="reservas/asistentes/:idSesion"
          element={<AsistentesSesionClientePage />}
        />
        <Route path="vincular" element={<VinculacionPage />} />
        <Route path="rutinas" element={<RutinasClientePage />} />
        <Route path="access" element={<AccessClientePage />} />
        <Route path="notificaciones" element={<NotificacionesClientePage />} />
        <Route path="perfil" element={<PerfilClientePage />} />
        <Route path="horario" element={<HorarioCentroClientePage />} />
        <Route
          path="actividades"
          element={<HorarioActividadesClientePage />}
        />
        <Route path="ajustes" element={<ClienteAjustesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
