import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  crearRepositorioAutenticacion,
  type RepositorioAutenticacion,
} from "../../data/repositories/autenticacionRepository";
import { obtenerServiciosFirebase } from "../firebase/cliente";
import { ContextoAutenticacion } from "./contextoAuth";
import type {
  EstadoAutenticacion,
  ValorAutenticacionContexto,
} from "./tipos";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const servicios = useMemo(() => obtenerServiciosFirebase(), []);
  const repositorio = useMemo<RepositorioAutenticacion | null>(() => {
    if (!servicios.disponible) {
      return null;
    }
    return crearRepositorioAutenticacion(
      servicios.auth,
      servicios.db,
    );
  }, [servicios]);

  const [estado, setEstado] = useState<EstadoAutenticacion>(() =>
    servicios.disponible
      ? { tipo: "cargando" }
      : {
          tipo: "sin-configuracion",
          variablesFaltantes: servicios.variablesFaltantes,
        },
  );
  const [errorSesion, setErrorSesion] = useState<string | null>(null);

  useEffect(() => {
    if (!repositorio) {
      return;
    }

    return repositorio.observarSesion((evento) => {
      if (evento.tipo === "usuario") {
        setErrorSesion(null);
        setEstado({ tipo: "autenticado", usuario: evento.usuario });
        return;
      }

      if (evento.tipo === "perfil-invalido") {
        setErrorSesion(evento.mensaje);
        setEstado({ tipo: "no-autenticado" });
        return;
      }

      setEstado({ tipo: "no-autenticado" });
    });
  }, [repositorio]);

  const registrar = useCallback(
    async (
      email: string,
      contrasena: string,
      rol: Parameters<RepositorioAutenticacion["registrar"]>[2],
    ) => {
      if (!repositorio) {
        return {
          ok: false,
          mensaje:
            "La aplicación web no tiene configurada la conexión con Firebase.",
        };
      }

      setErrorSesion(null);
      const resultado = await repositorio.registrar(
        email,
        contrasena,
        rol,
      );

      if (resultado.ok && resultado.usuario) {
        setEstado({ tipo: "autenticado", usuario: resultado.usuario });
      }

      return resultado;
    },
    [repositorio],
  );

  const iniciarSesion = useCallback(
    async (email: string, contrasena: string) => {
      if (!repositorio) {
        return {
          ok: false,
          mensaje:
            "La aplicación web no tiene configurada la conexión con Firebase.",
        };
      }

      setErrorSesion(null);
      const resultado = await repositorio.iniciarSesion(
        email,
        contrasena,
      );

      if (resultado.ok && resultado.usuario) {
        setEstado({ tipo: "autenticado", usuario: resultado.usuario });
      }

      return resultado;
    },
    [repositorio],
  );

  const cerrarSesion = useCallback(async () => {
    if (!repositorio) {
      return;
    }

    setErrorSesion(null);
    try {
      await repositorio.cerrarSesion();
    } catch {
      setErrorSesion(
        "No se ha podido cerrar la sesión. Inténtalo de nuevo.",
      );
    }
  }, [repositorio]);

  const recuperarContrasena = useCallback(
    async (email: string) => {
      if (!repositorio) {
        return {
          ok: false,
          mensaje:
            "La aplicación web no tiene configurada la conexión con Firebase.",
        };
      }
      return repositorio.recuperarContrasena(email);
    },
    [repositorio],
  );

  const limpiarErrorSesion = useCallback(() => {
    setErrorSesion(null);
  }, []);

  const actualizarNegocioId = useCallback((negocioId: string) => {
    setEstado((actual) => {
      if (actual.tipo !== "autenticado") {
        return actual;
      }
      return {
        ...actual,
        usuario: { ...actual.usuario, negocioId },
      };
    });
  }, []);

  const actualizarVinculo = useCallback(
    (clienteId: number, negocioId: string) => {
      setEstado((actual) => {
        if (actual.tipo !== "autenticado") {
          return actual;
        }
        return {
          ...actual,
          usuario: { ...actual.usuario, clienteId, negocioId },
        };
      });
    },
    [],
  );

  const valor = useMemo<ValorAutenticacionContexto>(
    () => ({
      estado,
      errorSesion,
      registrar,
      iniciarSesion,
      cerrarSesion,
      recuperarContrasena,
      limpiarErrorSesion,
      actualizarNegocioId,
      actualizarVinculo,
    }),
    [
      estado,
      errorSesion,
      registrar,
      iniciarSesion,
      cerrarSesion,
      recuperarContrasena,
      limpiarErrorSesion,
      actualizarNegocioId,
      actualizarVinculo,
    ],
  );

  return (
    <ContextoAutenticacion.Provider value={valor}>
      {children}
    </ContextoAutenticacion.Provider>
  );
}
