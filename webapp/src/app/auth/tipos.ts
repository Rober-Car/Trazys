import type {
  RolUsuario,
  UsuarioTrazys,
} from "../../data/models/usuario";
import type {
  ResultadoInicioSesion,
  ResultadoOperacion,
} from "../../data/repositories/autenticacionRepository";

export type EstadoAutenticacion =
  | { tipo: "cargando" }
  | { tipo: "sin-configuracion"; variablesFaltantes: string[] }
  | { tipo: "no-autenticado" }
  | { tipo: "autenticado"; usuario: UsuarioTrazys };

export interface ValorAutenticacionContexto {
  estado: EstadoAutenticacion;
  errorSesion: string | null;
  registrar: (
    email: string,
    contrasena: string,
    rol: RolUsuario,
  ) => Promise<ResultadoInicioSesion>;
  iniciarSesion: (
    email: string,
    contrasena: string,
  ) => Promise<ResultadoInicioSesion>;
  cerrarSesion: () => Promise<void>;
  recuperarContrasena: (email: string) => Promise<ResultadoOperacion>;
  limpiarErrorSesion: () => void;
  actualizarNegocioId: (negocioId: string) => void;
  actualizarVinculo?: (clienteId: number, negocioId: string) => void;
}
