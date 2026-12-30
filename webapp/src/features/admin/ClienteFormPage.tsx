import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useAuth } from "../../app/auth/contextoAuth";
import { obtenerServiciosFirebase } from "../../app/firebase/cliente";
import { useIdioma } from "../../app/idioma/contextoIdioma";
import {
  aceptarTerminos,
  terminosAceptados,
} from "../../app/preferencias/terminos";
import { DialogoConfirmacion } from "../../components/DialogoConfirmacion";
import { DialogoDenuncia } from "../../components/DialogoDenuncia";
import {
  eliminarFotoCliente,
  subirFotoCliente,
} from "../../data/firebase/fotoCliente";
import type { MotivoDenuncia } from "../../data/models/denuncia";
import { crearDenuncia } from "../../data/repositories/denunciaRepository";
import { formatearPrecioActividad, type Actividad } from "../../data/models/actividad";
import {
  formularioDesdeCliente,
  formularioVacioCliente,
  normalizarFormularioCliente,
  validarFormularioCliente,
  type Cliente,
  type ErroresCliente,
  type FormularioCliente,
} from "../../data/models/cliente";
import {
  fechaActualMs,
  formatearFechaInput,
  formatearFechaLocal,
  inicioDeHoy,
} from "../../data/models/fecha";
import {
  etiquetaEstadoMovimiento,
  etiquetaMetodoPago,
  formatearImporteMovimiento,
  resumenEconomia,
  type DatosMovimiento,
  type Movimiento,
} from "../../data/models/movimiento";
import { listarActividades } from "../../data/repositories/actividadRepository";
import {
  MENSAJE_ACTUALIZAR_CLIENTE,
  MENSAJE_CLIENTE_NO_ENCONTRADO,
  MENSAJE_CREAR_CLIENTE,
  MENSAJE_DNI_DUPLICADO,
  MENSAJE_FOTO_CLIENTE,
  actualizarCliente,
  actualizarExentoMorosidadCliente,
  actualizarFotoCliente,
  crearCliente,
  obtenerCliente,
} from "../../data/repositories/clienteRepository";
import {
  actualizarMovimiento,
  crearMovimiento,
  eliminarMovimiento,
  listarMovimientos,
  recalcularResumenEconomicoCliente,
} from "../../data/repositories/movimientoRepository";
import { MovimientoFormulario } from "./MovimientoFormulario";

const MENSAJE_CONFIGURACION =
  "La aplicación web no tiene configurada la conexión con Firebase.";
const MENSAJE_STORAGE_NO_CONFIGURADO =
  "La aplicación web no tiene configurado Firebase Storage.";

interface EstadoNavegacionCliente {
  mensajeFoto?: string;
  mensajeClienteCreado?: string;
  abrirNuevoMovimiento?: boolean;
}

export function ClienteFormPage() {
  const { idCliente } = useParams<{ idCliente: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { estado } = useAuth();
  const { t } = useIdioma();
  const usuario = estado.tipo === "autenticado" ? estado.usuario : null;
  const esAdmin = usuario?.rol === "ADMIN";
  const negocioId = usuario?.negocioId ?? null;
  const servicios = obtenerServiciosFirebase();
  const baseDatos = servicios.disponible ? servicios.db : null;
  const storage = servicios.disponible ? servicios.storage : null;

  const esEdicion = idCliente !== undefined;
  const idClienteNumero = esEdicion ? Number(idCliente) : null;
  const idValido =
    idClienteNumero !== null &&
    Number.isInteger(idClienteNumero) &&
    idClienteNumero > 0;
  const estadoNavegacion = location.state as
    | EstadoNavegacionCliente
    | null;

  const [formulario, setFormulario] = useState<FormularioCliente>(
    formularioVacioCliente,
  );
  const [clienteOriginal, setClienteOriginal] = useState<Cliente | null>(
    null,
  );
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [errores, setErrores] = useState<ErroresCliente>({});
  const [cargando, setCargando] = useState(
    esEdicion &&
      esAdmin &&
      negocioId !== null &&
      baseDatos !== null &&
      idValido,
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [mensajeError, setMensajeError] = useState<string | null>(
    () => estadoNavegacion?.mensajeFoto ?? null,
  );
  const [guardando, setGuardando] = useState(false);
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [terminosOkFoto, setTerminosOkFoto] = useState(() =>
    usuario ? terminosAceptados(usuario.uid) : false,
  );
  const [tipoDenuncia, setTipoDenuncia] = useState<
    "contenido" | "usuario" | null
  >(null);
  const [movimientosCliente, setMovimientosCliente] = useState<
    Movimiento[]
  >([]);
  const [cargandoMovimientos, setCargandoMovimientos] = useState(
    esEdicion &&
      esAdmin &&
      idClienteNumero !== null &&
      baseDatos !== null,
  );
  const [errorEconomia, setErrorEconomia] = useState<string | null>(null);
  const [mensajeEconomia, setMensajeEconomia] = useState<string | null>(
    () => estadoNavegacion?.mensajeClienteCreado ?? null,
  );
  const [recargaMovimientos, setRecargaMovimientos] = useState(0);
  const [movimientoFormulario, setMovimientoFormulario] = useState<
    Movimiento | "nuevo" | null
  >(() =>
    esEdicion && estadoNavegacion?.abrirNuevoMovimiento
      ? "nuevo"
      : null,
  );
  const [volverAListaTrasMovimiento, setVolverAListaTrasMovimiento] =
    useState(
      () =>
        esEdicion &&
        Boolean(estadoNavegacion?.abrirNuevoMovimiento),
    );
  const [guardandoMovimiento, setGuardandoMovimiento] = useState(false);
  const [confirmacionMovimiento, setConfirmacionMovimiento] =
    useState<Movimiento | null>(null);
  const [eliminandoMovimiento, setEliminandoMovimiento] = useState(false);
  const [renovacion, setRenovacion] = useState<{
    movimiento: Movimiento;
    desdeHoy: boolean;
  } | null>(null);
  const [renovando, setRenovando] = useState(false);
  const [exentoMorosidad, setExentoMorosidad] = useState(false);
  const [actualizandoExento, setActualizandoExento] = useState(false);
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const abrirNuevoMovimiento = Boolean(
    estadoNavegacion?.abrirNuevoMovimiento,
  );
  const mensajeClienteCreado =
    estadoNavegacion?.mensajeClienteCreado;
  const mensajeFotoNavegacion = estadoNavegacion?.mensajeFoto;

  useEffect(() => {
    if (
      !abrirNuevoMovimiento &&
      !mensajeClienteCreado &&
      !mensajeFotoNavegacion
    ) {
      return;
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [
    abrirNuevoMovimiento,
    mensajeClienteCreado,
    mensajeFotoNavegacion,
    location.pathname,
    navigate,
  ]);

  useEffect(() => {
    if (
      !esEdicion ||
      !esAdmin ||
      negocioId === null ||
      !baseDatos ||
      !idValido ||
      idClienteNumero === null
    ) {
      return;
    }

    let cancelado = false;
    void Promise.all([
      obtenerCliente(baseDatos, negocioId, idClienteNumero),
      listarActividades(baseDatos, negocioId).catch(() => ({
        ok: false,
        actividades: [] as Actividad[],
      })),
    ]).then(([resultadoCliente, resultadoActividades]) => {
      if (cancelado) {
        return;
      }
      setCargando(false);
      if (!resultadoCliente.ok || !resultadoCliente.cliente) {
        setErrorCarga(
          resultadoCliente.mensaje ?? MENSAJE_CLIENTE_NO_ENCONTRADO,
        );
        return;
      }
      setClienteOriginal(resultadoCliente.cliente);
      setExentoMorosidad(resultadoCliente.cliente.exentoMorosidad);
      setFormulario(formularioDesdeCliente(resultadoCliente.cliente));
      setActividades(
        resultadoActividades.ok && resultadoActividades.actividades
          ? resultadoActividades.actividades
          : [],
      );
      setErrorCarga(null);
    });

    return () => {
      cancelado = true;
    };
  }, [
    esEdicion,
    esAdmin,
    negocioId,
    baseDatos,
    idValido,
    idClienteNumero,
    reintento,
  ]);

  const errorVisible =
    errorCarga ??
    (esEdicion && !idValido
      ? "El cliente indicado no es válido."
      : negocioId !== null && baseDatos === null
        ? MENSAJE_CONFIGURACION
        : null);

  useEffect(() => {
    if (
      !esEdicion ||
      !esAdmin ||
      negocioId === null ||
      !baseDatos ||
      !idValido ||
      idClienteNumero === null
    ) {
      return;
    }
    let cancelado = false;
    void listarMovimientos(baseDatos, negocioId)
      .then((resultado) => {
        if (cancelado) {
          return;
        }
        setCargandoMovimientos(false);
        if (!resultado.ok || !resultado.movimientos) {
          setErrorEconomia(
            resultado.mensaje ??
              "No se han podido cargar los movimientos del cliente.",
          );
          return;
        }
        setMovimientosCliente(
          resultado.movimientos
            .filter(
              (movimiento) =>
                movimiento.idCliente === idClienteNumero,
            )
            .sort((a, b) => b.fechaInicio - a.fechaInicio),
        );
      })
      .catch(() => {
        if (!cancelado) {
          setCargandoMovimientos(false);
          setErrorEconomia(
            "No se han podido cargar los movimientos del cliente.",
          );
        }
      });
    return () => {
      cancelado = true;
    };
  }, [
    esEdicion,
    esAdmin,
    negocioId,
    baseDatos,
    idValido,
    idClienteNumero,
    recargaMovimientos,
  ]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        try {
          URL.revokeObjectURL(previewUrlRef.current);
        } catch {
          // La vista previa local es opcional; no debe impedir el cierre.
        }
        previewUrlRef.current = null;
      }
    };
  }, []);

  const serviciosActivos = actividades.filter(
    (actividad) => actividad.activo,
  );
  const idsActivos = new Set(
    serviciosActivos.map((actividad) => actividad.idServicio),
  );
  const serviciosInactivosPreservados = formulario.serviciosContratados.filter(
    (idServicio) => !idsActivos.has(idServicio),
  ).length;
  const fotoActual = clienteOriginal?.foto.trim() ?? "";
  const fotoVisible =
    fotoPreviewUrl ?? (quitarFoto ? "" : fotoActual);

  function limpiarError() {
    setMensajeError(null);
  }

  function liberarPreviewAnterior() {
    if (previewUrlRef.current) {
      try {
        URL.revokeObjectURL(previewUrlRef.current);
      } catch {
        // La vista previa local es opcional.
      }
      previewUrlRef.current = null;
    }
  }

  function manejarSeleccionFoto(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0] ?? null;
    setErrorFoto(null);
    limpiarError();
    if (!archivo) {
      liberarPreviewAnterior();
      setFotoArchivo(null);
      setFotoPreviewUrl(null);
      return;
    }
    if (!archivo.type.startsWith("image/")) {
      setErrorFoto("Selecciona una imagen válida.");
      evento.target.value = "";
      return;
    }
    liberarPreviewAnterior();
    let preview: string | null = null;
    if (typeof URL.createObjectURL === "function") {
      try {
        preview = URL.createObjectURL(archivo);
        previewUrlRef.current = preview;
      } catch {
        preview = null;
      }
    }
    setFotoArchivo(archivo);
    setFotoPreviewUrl(preview);
    setQuitarFoto(false);
  }

  function quitarFotoSeleccionada() {
    liberarPreviewAnterior();
    setFotoArchivo(null);
    setFotoPreviewUrl(null);
    setQuitarFoto(true);
    setErrorFoto(null);
    limpiarError();
    if (fotoInputRef.current) {
      fotoInputRef.current.value = "";
    }
  }

  async function aplicarFotoCliente(
    idClienteDestino: number,
    esEdicionCliente: boolean,
  ): Promise<string | null> {
    if (!baseDatos) {
      return MENSAJE_CONFIGURACION;
    }
    try {
      if (fotoArchivo) {
        if (!usuario || !terminosOkFoto) {
          return "Debes aceptar los Términos de uso en Ajustes antes de subir fotos.";
        }
        if (!storage) {
          return MENSAJE_STORAGE_NO_CONFIGURADO;
        }
        const subida = await subirFotoCliente(
          storage,
          idClienteDestino,
          fotoArchivo,
        );
        if (!subida.ok) {
          return subida.mensaje;
        }
        const guardado = await actualizarFotoCliente(
          baseDatos,
          idClienteDestino,
          subida.url,
        );
        if (!guardado.ok) {
          return guardado.mensaje ?? MENSAJE_FOTO_CLIENTE;
        }
        return null;
      }
      if (quitarFoto && esEdicionCliente) {
        const guardado = await actualizarFotoCliente(
          baseDatos,
          idClienteDestino,
          "",
        );
        if (!guardado.ok) {
          return guardado.mensaje ?? MENSAJE_FOTO_CLIENTE;
        }
        if (storage) {
          await eliminarFotoCliente(storage, idClienteDestino);
        }
      }
      return null;
    } catch {
      return MENSAJE_FOTO_CLIENTE;
    }
  }

  function manejarReintento() {
    setErrorCarga(null);
    setCargando(true);
    setReintento((valor) => valor + 1);
  }

  function actualizarCampo(
    campo:
      | "nombre"
      | "apellidos"
      | "dni"
      | "telefono"
      | "email"
      | "fechaNacimiento"
      | "observaciones",
    valor: string,
    errorCampo: keyof ErroresCliente | null,
  ) {
    setFormulario((anteriores) => ({ ...anteriores, [campo]: valor }));
    if (errorCampo) {
      setErrores((anteriores) => ({
        ...anteriores,
        [errorCampo]: undefined,
      }));
    }
    limpiarError();
  }

  function alternarServicio(idServicio: number, marcado: boolean) {
    setFormulario((anteriores) => {
      const siguientes = marcado
        ? [...new Set([...anteriores.serviciosContratados, idServicio])].sort(
            (a, b) => a - b,
          )
        : anteriores.serviciosContratados.filter(
            (id) => id !== idServicio,
          );
      return { ...anteriores, serviciosContratados: siguientes };
    });
    limpiarError();
  }

  async function enviarDenunciaCliente(
    motivo: MotivoDenuncia,
    descripcion: string | null,
  ) {
    if (
      !baseDatos ||
      !negocioId ||
      !usuario ||
      !clienteOriginal ||
      tipoDenuncia === null
    ) {
      return {
        ok: false,
        mensaje: "No se ha podido enviar la denuncia.",
      };
    }
    return crearDenuncia(
      baseDatos,
      negocioId,
      usuario.uid,
      "FOTO_CLIENTE",
      `clientes/${clienteOriginal.idCliente}`,
      tipoDenuncia === "usuario"
        ? clienteOriginal.firebaseUid
        : null,
      motivo,
      descripcion,
    );
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando) {
      return;
    }
    limpiarError();
    const erroresValidacion = validarFormularioCliente(formulario);
    setErrores(erroresValidacion);
    if (Object.keys(erroresValidacion).length > 0) {
      return;
    }
    const datos = normalizarFormularioCliente(formulario);
    if (!datos) {
      return;
    }
    if (!esAdmin || !negocioId) {
      setMensajeError("No se ha podido identificar tu cuenta de administración.");
      return;
    }
    if (!baseDatos) {
      setMensajeError(MENSAJE_CONFIGURACION);
      return;
    }

    setGuardando(true);
    try {
      if (esEdicion) {
        if (!clienteOriginal) {
          setMensajeError(MENSAJE_CLIENTE_NO_ENCONTRADO);
          return;
        }
        const resultado = await actualizarCliente(
          baseDatos,
          negocioId,
          clienteOriginal,
          datos,
        );
        if (!resultado.ok) {
          if (resultado.mensaje === MENSAJE_DNI_DUPLICADO) {
            setErrores((anteriores) => ({
              ...anteriores,
              dni: MENSAJE_DNI_DUPLICADO,
            }));
          }
          setMensajeError(resultado.mensaje ?? MENSAJE_ACTUALIZAR_CLIENTE);
          return;
        }
        const errorFoto = await aplicarFotoCliente(
          clienteOriginal.idCliente,
          true,
        );
        if (errorFoto) {
          if (resultado.cliente) {
            setClienteOriginal(resultado.cliente);
            setFormulario(formularioDesdeCliente(resultado.cliente));
          }
          setMensajeError(
            t(
              "Los datos se han guardado, pero no se ha podido guardar la foto: {error}",
              { error: t(errorFoto) },
            ),
          );
          return;
        }
        navigate("/admin/clientes");
        return;
      }

      const resultado = await crearCliente(baseDatos, negocioId, {
        ...datos,
        serviciosContratados: [],
      });
      if (!resultado.ok) {
        if (resultado.mensaje === MENSAJE_DNI_DUPLICADO) {
          setErrores((anteriores) => ({
            ...anteriores,
            dni: MENSAJE_DNI_DUPLICADO,
          }));
        }
        setMensajeError(resultado.mensaje ?? MENSAJE_CREAR_CLIENTE);
        return;
      }
      const idNuevo = resultado.cliente?.idCliente;
      if (idNuevo === undefined) {
        setMensajeError(MENSAJE_CREAR_CLIENTE);
        return;
      }
      const errorFoto = await aplicarFotoCliente(idNuevo, false);
      const estadoNuevoCliente: EstadoNavegacionCliente = {
        abrirNuevoMovimiento: true,
      };
      if (errorFoto) {
        const mensajeFoto = t(
          "El cliente se ha creado, pero no se ha podido guardar la foto: {error}",
          { error: t(errorFoto) },
        );
        estadoNuevoCliente.mensajeFoto = mensajeFoto;
        setMensajeError(mensajeFoto);
        setMensajeEconomia(null);
      } else {
        const mensajeCreado = t("Cliente creado correctamente.");
        estadoNuevoCliente.mensajeClienteCreado = mensajeCreado;
        setMensajeError(null);
        setMensajeEconomia(mensajeCreado);
      }
      setMovimientoFormulario("nuevo");
      setVolverAListaTrasMovimiento(true);
      navigate(`/admin/clientes/${idNuevo}/editar`, {
        replace: true,
        state: estadoNuevoCliente,
      });
      return;
    } catch {
      setMensajeError(
        esEdicion ? MENSAJE_ACTUALIZAR_CLIENTE : MENSAJE_CREAR_CLIENTE,
      );
    } finally {
      setGuardando(false);
    }
  }

  function nombresServiciosMovimiento(movimiento: Movimiento): string {
    if (movimiento.servicios.length === 0) {
      return t("Sin servicio asociado");
    }
    return movimiento.servicios
      .map((idServicio) => {
        const actividad = actividades.find(
          (elemento) => elemento.idServicio === idServicio,
        );
        return (
          actividad?.nombre ??
          t("Actividad #{id}", { id: idServicio })
        );
      })
      .join(" + ");
  }

  function recargarMovimientosCliente() {
    setCargandoMovimientos(true);
    setErrorEconomia(null);
    setRecargaMovimientos((valor) => valor + 1);
  }

  function cerrarFormularioMovimiento() {
    setMovimientoFormulario(null);
    if (volverAListaTrasMovimiento) {
      navigate("/admin/clientes");
    }
  }

  async function manejarGuardarMovimiento(datos: DatosMovimiento) {
    if (
      guardandoMovimiento ||
      !baseDatos ||
      !negocioId ||
      !clienteOriginal ||
      movimientoFormulario === null
    ) {
      return;
    }
    setGuardandoMovimiento(true);
    setMensajeEconomia(null);
    setErrorEconomia(null);
    try {
      const resultado =
        movimientoFormulario === "nuevo"
          ? await crearMovimiento(
              baseDatos,
              negocioId,
              clienteOriginal,
              datos,
            )
          : await actualizarMovimiento(
              baseDatos,
              negocioId,
              movimientoFormulario,
              datos,
            );
      if (!resultado.ok) {
        setErrorEconomia(
          t(
            resultado.mensaje ??
              "No se ha podido guardar el movimiento. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      const esPrimerMovimiento =
        movimientoFormulario === "nuevo" &&
        volverAListaTrasMovimiento;
      setMovimientoFormulario(null);
      if (esPrimerMovimiento) {
        navigate("/admin/clientes");
        return;
      }
      setMensajeEconomia(
        movimientoFormulario === "nuevo"
          ? t("Cobro creado correctamente.")
          : t("Cobro actualizado correctamente."),
      );
      recargarMovimientosCliente();
    } catch {
      setErrorEconomia(
        t("No se ha podido guardar el movimiento. Inténtalo de nuevo."),
      );
    } finally {
      setGuardandoMovimiento(false);
    }
  }

  async function cambiarEstadoMovimiento(
    movimiento: Movimiento,
    nuevoEstado: "PAGADO" | "PENDIENTE",
  ) {
    if (guardandoMovimiento || !baseDatos || !negocioId) {
      return;
    }
    setGuardandoMovimiento(true);
    setErrorEconomia(null);
    setMensajeEconomia(null);
    try {
      const resultado = await actualizarMovimiento(
        baseDatos,
        negocioId,
        movimiento,
        {
          idCliente: movimiento.idCliente,
          servicios: movimiento.servicios,
          fechaInicio: movimiento.fechaInicio,
          fechaFin: movimiento.fechaFin,
          precioFinal: movimiento.precioFinal,
          estado: nuevoEstado,
          fechaPago:
            nuevoEstado === "PAGADO"
              ? (movimiento.fechaPago ?? fechaActualMs())
              : null,
          metodoPago:
            nuevoEstado === "PAGADO" ? movimiento.metodoPago : null,
          observaciones: movimiento.observaciones,
        },
      );
      if (!resultado.ok) {
        setErrorEconomia(
          t(
            resultado.mensaje ??
              "No se ha podido guardar el movimiento. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setMensajeEconomia(
        nuevoEstado === "PAGADO"
          ? t("Cobro marcado como pagado.")
          : t("Cobro marcado como pendiente."),
      );
      recargarMovimientosCliente();
    } catch {
      setErrorEconomia(
        t("No se ha podido guardar el movimiento. Inténtalo de nuevo."),
      );
    } finally {
      setGuardandoMovimiento(false);
    }
  }

  async function confirmarEliminarMovimiento() {
    if (
      eliminandoMovimiento ||
      !baseDatos ||
      !negocioId ||
      !confirmacionMovimiento
    ) {
      return;
    }
    setEliminandoMovimiento(true);
    setErrorEconomia(null);
    setMensajeEconomia(null);
    try {
      const eliminado = confirmacionMovimiento;
      const resultado = await eliminarMovimiento(
        baseDatos,
        negocioId,
        eliminado,
      );
      setConfirmacionMovimiento(null);
      if (!resultado.ok) {
        setErrorEconomia(
          t(
            resultado.mensaje ??
              "No se ha podido eliminar el movimiento. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setMensajeEconomia(t("Cobro eliminado correctamente."));
      recargarMovimientosCliente();
    } catch {
      setConfirmacionMovimiento(null);
      setErrorEconomia(
        t("No se ha podido eliminar el movimiento. Inténtalo de nuevo."),
      );
    } finally {
      setEliminandoMovimiento(false);
    }
  }

  function abrirRenovacion() {
    const ultimo = [...movimientosCliente].sort(
      (a, b) => b.fechaFin - a.fechaFin,
    )[0];
    if (!ultimo) {
      return;
    }
    if (ultimo.fechaFin <= ultimo.fechaInicio) {
      setErrorEconomia(
        t(
          "El último movimiento tiene un periodo no válido y no se puede renovar.",
        ),
      );
      return;
    }
    setErrorEconomia(null);
    setMensajeEconomia(null);
    setRenovacion({
      movimiento: ultimo,
      desdeHoy: ultimo.fechaFin < fechaActualMs(),
    });
  }

  async function confirmarRenovacion() {
    if (
      renovando ||
      !renovacion ||
      !baseDatos ||
      !negocioId ||
      !clienteOriginal
    ) {
      return;
    }
    const ultimo = renovacion.movimiento;
    const duracion = ultimo.fechaFin - ultimo.fechaInicio;
    if (duracion <= 0) {
      setRenovacion(null);
      setErrorEconomia(
        t(
          "El último movimiento tiene un periodo no válido y no se puede renovar.",
        ),
      );
      return;
    }
    setRenovando(true);
    setErrorEconomia(null);
    setMensajeEconomia(null);
    try {
      const ahora = fechaActualMs();
      const nuevaFechaInicio = renovacion.desdeHoy
        ? ahora
        : ultimo.fechaFin;
      const resultado = await crearMovimiento(
        baseDatos,
        negocioId,
        clienteOriginal,
        {
          idCliente: clienteOriginal.idCliente,
          servicios: ultimo.servicios,
          fechaInicio: nuevaFechaInicio,
          fechaFin: nuevaFechaInicio + duracion,
          precioFinal: ultimo.precioFinal,
          estado: "PAGADO",
          fechaPago: ahora,
          metodoPago: ultimo.metodoPago,
          observaciones: null,
        },
      );
      setRenovacion(null);
      if (!resultado.ok) {
        setErrorEconomia(
          t(
            resultado.mensaje ??
              "No se ha podido guardar el movimiento. Inténtalo de nuevo.",
          ),
        );
        return;
      }
      setMensajeEconomia(t("Cobro renovado correctamente."));
      recargarMovimientosCliente();
    } catch {
      setRenovacion(null);
      setErrorEconomia(
        t("No se ha podido guardar el movimiento. Inténtalo de nuevo."),
      );
    } finally {
      setRenovando(false);
    }
  }

  async function cambiarExentoMorosidad(valor: boolean) {
    if (actualizandoExento || !baseDatos || !negocioId || !clienteOriginal) {
      return;
    }
    setActualizandoExento(true);
    setErrorEconomia(null);
    setMensajeEconomia(null);
    try {
      const resultado = await actualizarExentoMorosidadCliente(
        baseDatos,
        clienteOriginal,
        valor,
      );
      if (!resultado.ok) {
        setErrorEconomia(
          t(
            resultado.mensaje ??
              "No se ha podido actualizar la exención de morosidad.",
          ),
        );
        return;
      }
      setExentoMorosidad(valor);
      setClienteOriginal({ ...clienteOriginal, exentoMorosidad: valor });
      await recalcularResumenEconomicoCliente(
        baseDatos,
        negocioId,
        clienteOriginal.idCliente,
      );
      setMensajeEconomia(
        valor
          ? t("Cliente marcado como exento de morosidad.")
          : t("Exención de morosidad desactivada."),
      );
    } catch {
      setErrorEconomia(
        t("No se ha podido actualizar la exención de morosidad."),
      );
    } finally {
      setActualizandoExento(false);
    }
  }

  if (!usuario || usuario.rol !== "ADMIN") {
    return (
      <section
        className="pagina-centro pagina-clientes"
        aria-labelledby="titulo-formulario-cliente"
      >
        <header className="pagina-centro__cabecera">
          <p className="sobrelinea">{t("Administración")}</p>
          <h1 id="titulo-formulario-cliente">
            {esEdicion ? t("Editar cliente") : t("Nuevo cliente")}
          </h1>
        </header>
        <div className="alerta alerta--error" role="alert">
          {t("No tienes permisos para gestionar los clientes.")}
        </div>
      </section>
    );
  }

  const titulo = esEdicion ? t("Editar cliente") : t("Nuevo cliente");
  const duracionRenovacion = renovacion
    ? renovacion.movimiento.fechaFin - renovacion.movimiento.fechaInicio
    : 0;
  const inicioRenovacion = renovacion
    ? renovacion.desdeHoy
      ? fechaActualMs()
      : renovacion.movimiento.fechaFin
    : 0;

  return (
    <section
      className="pagina-centro pagina-clientes"
      aria-labelledby="titulo-formulario-cliente"
    >
      <Link className="enlace-volver" to="/admin/clientes">
        {t("← Volver a clientes")}
      </Link>
      <header className="pagina-centro__cabecera">
        <p className="sobrelinea">{t("Clientes")}</p>
        <h1 id="titulo-formulario-cliente">{titulo}</h1>
        <p>
          {esEdicion
            ? t(
                "Actualiza los datos personales, las observaciones o los servicios contratados del cliente.",
              )
            : t(
                "Completa los datos para crear una nueva ficha de cliente.",
              )}
        </p>
      </header>

      {negocioId === null && (
        <div className="tarjeta-centro">
          <h2>{t("Crea tu centro para empezar")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "No puedes gestionar clientes todavía. Primero debes crear tu centro para poder dar de alta clientes.",
            )}
          </p>
          <div className="acciones-formulario">
            <Link className="boton boton--primario" to="/admin/centro">
              {t("Ir a Centro")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null && esEdicion && cargando && (
        <div className="tarjeta-centro">
          <p className="centro-cargando" role="status">
            <span className="cargador" aria-hidden="true" />
            {t("Cargando cliente…")}
          </p>
        </div>
      )}

      {negocioId !== null && !cargando && errorVisible && (
        <div className="tarjeta-centro">
          <div className="alerta alerta--error" role="alert">
            {t(errorVisible)}
          </div>
          <div className="acciones-formulario">
            {baseDatos && idValido && esEdicion && (
              <button
                type="button"
                className="boton boton--primario"
                onClick={manejarReintento}
              >
                {t("Reintentar")}
              </button>
            )}
            <Link className="boton boton--secundario" to="/admin/clientes">
              {t("Volver a clientes")}
            </Link>
          </div>
        </div>
      )}

      {negocioId !== null &&
        !cargando &&
        !errorVisible &&
        (!esEdicion || clienteOriginal !== null) && (
          <div className="tarjeta-centro">
            <h2>
              {esEdicion ? t("Datos del cliente") : t("Datos personales")}
            </h2>

            {mensajeError && (
              <div className="alerta alerta--error" role="alert">
                {t(mensajeError)}
              </div>
            )}

            <form
              className="formulario"
              onSubmit={manejarEnvio}
              noValidate
            >
              <div className="campo cliente-foto">
                <label
                  className="campo__etiqueta"
                  htmlFor="cliente-foto"
                >
                  {t("Foto del cliente (opcional)")}
                </label>
                <div className="cliente-foto__contenido">
                  <div className="cliente-foto__vista">
                    {fotoVisible ? (
                      <img
                        src={fotoVisible}
                        alt={t("Vista previa del cliente")}
                      />
                    ) : (
                      <span aria-hidden="true">{t("Sin foto")}</span>
                    )}
                  </div>
                  <div className="cliente-foto__acciones">
                    <input
                      ref={fotoInputRef}
                      id="cliente-foto"
                      name="foto"
                      type="file"
                      accept="image/*"
                      className="campo__control cliente-foto__archivo"
                      onChange={manejarSeleccionFoto}
                      disabled={guardando}
                      aria-invalid={Boolean(errorFoto)}
                      aria-describedby={
                        errorFoto ? "cliente-foto-error" : "cliente-foto-ayuda"
                      }
                    />
                    {fotoVisible && (
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={quitarFotoSeleccionada}
                        disabled={guardando}
                      >
                        {t("Quitar foto")}
                      </button>
                    )}
                    {!terminosOkFoto && usuario && (
                      <button
                        type="button"
                        className="boton boton--secundario"
                        onClick={() => {
                          aceptarTerminos(usuario.uid);
                          setTerminosOkFoto(true);
                        }}
                      >
                        {t("Aceptar términos de uso")}
                      </button>
                    )}
                    <p id="cliente-foto-ayuda" className="campo__ayuda">
                      {t(
                        "La imagen se redimensiona automáticamente antes de subirla a Firebase Storage.",
                      )}
                    </p>
                  </div>
                </div>
                {errorFoto && (
                  <p id="cliente-foto-error" className="campo__error">
                    {t(errorFoto)}
                  </p>
                )}
              </div>

              <div className="rejilla-fechas">
                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="cliente-nombre"
                  >
                    {t("Nombre")}
                  </label>
                  <input
                    id="cliente-nombre"
                    name="nombre"
                    type="text"
                    className="campo__control"
                    autoComplete="given-name"
                    value={formulario.nombre}
                    onChange={(evento) =>
                      actualizarCampo(
                        "nombre",
                        evento.target.value,
                        "nombre",
                      )
                    }
                    aria-invalid={Boolean(errores.nombre)}
                    aria-describedby={
                      errores.nombre ? "cliente-nombre-error" : undefined
                    }
                    disabled={guardando}
                  />
                  {errores.nombre && (
                    <p id="cliente-nombre-error" className="campo__error">
                      {t(errores.nombre)}
                    </p>
                  )}
                </div>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="cliente-apellidos"
                  >
                    {t("Apellidos")}
                  </label>
                  <input
                    id="cliente-apellidos"
                    name="apellidos"
                    type="text"
                    className="campo__control"
                    autoComplete="family-name"
                    value={formulario.apellidos}
                    onChange={(evento) =>
                      actualizarCampo(
                        "apellidos",
                        evento.target.value,
                        "apellidos",
                      )
                    }
                    aria-invalid={Boolean(errores.apellidos)}
                    aria-describedby={
                      errores.apellidos
                        ? "cliente-apellidos-error"
                        : undefined
                    }
                    disabled={guardando}
                  />
                  {errores.apellidos && (
                    <p id="cliente-apellidos-error" className="campo__error">
                      {t(errores.apellidos)}
                    </p>
                  )}
                </div>
              </div>

              <div className="rejilla-fechas">
                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="cliente-dni"
                  >
                    {t("DNI")}
                  </label>
                  <input
                    id="cliente-dni"
                    name="dni"
                    type="text"
                    className="campo__control"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={formulario.dni}
                    onChange={(evento) =>
                      actualizarCampo("dni", evento.target.value, "dni")
                    }
                    aria-invalid={Boolean(errores.dni)}
                    aria-describedby={
                      errores.dni ? "cliente-dni-error" : undefined
                    }
                    disabled={guardando}
                  />
                  {errores.dni && (
                    <p id="cliente-dni-error" className="campo__error">
                      {t(errores.dni)}
                    </p>
                  )}
                </div>

                <div className="campo">
                  <label
                    className="campo__etiqueta"
                    htmlFor="cliente-telefono"
                  >
                    {t("Teléfono")}
                  </label>
                  <input
                    id="cliente-telefono"
                    name="telefono"
                    type="tel"
                    className="campo__control"
                    autoComplete="tel"
                    value={formulario.telefono}
                    onChange={(evento) =>
                      actualizarCampo(
                        "telefono",
                        evento.target.value,
                        "telefono",
                      )
                    }
                    aria-invalid={Boolean(errores.telefono)}
                    aria-describedby={
                      errores.telefono
                        ? "cliente-telefono-error"
                        : undefined
                    }
                    disabled={guardando}
                  />
                  {errores.telefono && (
                    <p id="cliente-telefono-error" className="campo__error">
                      {t(errores.telefono)}
                    </p>
                  )}
                </div>
              </div>

              <div className="campo">
                <label className="campo__etiqueta" htmlFor="cliente-email">
                  {t("Email")}
                </label>
                <input
                  id="cliente-email"
                  name="email"
                  type="email"
                  className="campo__control"
                  placeholder={t("Opcional")}
                  autoComplete="email"
                  value={formulario.email}
                  onChange={(evento) =>
                    actualizarCampo("email", evento.target.value, "email")
                  }
                  aria-invalid={Boolean(errores.email)}
                  aria-describedby={
                    errores.email ? "cliente-email-error" : undefined
                  }
                  disabled={guardando}
                />
                {errores.email && (
                  <p id="cliente-email-error" className="campo__error">
                    {t(errores.email)}
                  </p>
                )}
              </div>

              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="cliente-fecha-nacimiento"
                >
                  {t("Fecha de nacimiento (opcional)")}
                </label>
                <input
                  id="cliente-fecha-nacimiento"
                  name="fechaNacimiento"
                  type="date"
                  className="campo__control"
                  max={formatearFechaInput(inicioDeHoy())}
                  value={formulario.fechaNacimiento}
                  onChange={(evento) =>
                    actualizarCampo(
                      "fechaNacimiento",
                      evento.target.value,
                      "fechaNacimiento",
                    )
                  }
                  aria-invalid={Boolean(errores.fechaNacimiento)}
                  aria-describedby={
                    errores.fechaNacimiento
                      ? "cliente-fecha-nacimiento-error"
                      : undefined
                  }
                  disabled={guardando}
                />
                {errores.fechaNacimiento && (
                  <p
                    id="cliente-fecha-nacimiento-error"
                    className="campo__error"
                  >
                    {t(errores.fechaNacimiento)}
                  </p>
                )}
              </div>

              {esEdicion && (
                <fieldset className="grupo-dias">
                  <legend className="campo__etiqueta">
                    {t("Servicios contratados")}
                  </legend>
                  {serviciosActivos.length === 0 ? (
                    <p className="campo__ayuda">
                      {t("No hay actividades activas disponibles.")}
                    </p>
                  ) : (
                    <div className="lista-servicios-contratados">
                      {serviciosActivos.map((actividad) => (
                        <label
                          key={actividad.idServicio}
                          className="servicio-contratado"
                        >
                          <input
                            type="checkbox"
                            checked={formulario.serviciosContratados.includes(
                              actividad.idServicio,
                            )}
                            onChange={(evento) =>
                              alternarServicio(
                                actividad.idServicio,
                                evento.target.checked,
                              )
                            }
                            disabled={guardando}
                          />
                          <span className="servicio-contratado__nombre">
                            {actividad.nombre}
                          </span>
                          <span className="servicio-contratado__precio">
                            {formatearPrecioActividad(actividad.precio)}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                  {serviciosInactivosPreservados > 0 && (
                    <p className="campo__ayuda">
                      {serviciosInactivosPreservados === 1
                        ? t(
                            "Se conserva 1 servicio contratado que ya no está activo.",
                          )
                        : t(
                            "Se conservan {cantidad} servicios contratados que ya no están activos.",
                            { cantidad: serviciosInactivosPreservados },
                          )}
                    </p>
                  )}
                </fieldset>
              )}

              <div className="campo">
                <label
                  className="campo__etiqueta"
                  htmlFor="cliente-observaciones"
                >
                  {t("Observaciones")}
                </label>
                <textarea
                  id="cliente-observaciones"
                  name="observaciones"
                  className="campo__control campo__area"
                  rows={3}
                  placeholder={t(
                    "Observaciones internas (solo visibles para administración)",
                  )}
                  value={formulario.observaciones}
                  onChange={(evento) =>
                    actualizarCampo(
                      "observaciones",
                      evento.target.value,
                      null,
                    )
                  }
                  disabled={guardando}
                />
              </div>

              <div className="acciones-formulario">
                <button
                  type="submit"
                  className="boton boton--primario"
                  disabled={guardando}
                  aria-busy={guardando}
                >
                  {guardando
                    ? t("Guardando…")
                    : esEdicion
                      ? t("Guardar cambios")
                      : t("Crear cliente")}
                </button>
                <Link
                  className="boton boton--secundario"
                  to="/admin/clientes"
                >
                  {t("Cancelar")}
                </Link>
              </div>
            </form>
          </div>
        )}

      {esEdicion && clienteOriginal && (
        <div className="tarjeta-centro">
          <h2>{t("Economía")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Crea, edita, renueva o elimina los cobros y movimientos de este cliente.",
            )}
          </p>

          {mensajeEconomia && (
            <div className="alerta alerta--exito" role="status">
              {t(mensajeEconomia)}
            </div>
          )}
          {errorEconomia && (
            <div className="alerta alerta--error" role="alert">
              {t(errorEconomia)}
            </div>
          )}

          <div className="economia-resumen">
            <div className="economia-resumen__tarjeta economia-resumen__tarjeta--pendiente">
              <span>{t("Deuda total")}</span>
              <strong>
                {formatearImporteMovimiento(
                  resumenEconomia(movimientosCliente).pendiente,
                )}
              </strong>
            </div>
            <div className="economia-resumen__tarjeta">
              <span>{t("Movimientos")}</span>
              <strong>{movimientosCliente.length}</strong>
            </div>
          </div>

          <label className="campo-opcion">
            <input
              type="checkbox"
              checked={exentoMorosidad}
              onChange={(evento) =>
                void cambiarExentoMorosidad(evento.target.checked)
              }
              disabled={actualizandoExento || guardandoMovimiento}
            />
            <span>{t("Exento de morosidad")}</span>
          </label>

          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => {
                setErrorEconomia(null);
                setMensajeEconomia(null);
                setMovimientoFormulario("nuevo");
              }}
              disabled={guardandoMovimiento || cargandoMovimientos}
            >
              {t("Nuevo movimiento")}
            </button>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={abrirRenovacion}
              disabled={
                movimientosCliente.length === 0 ||
                guardandoMovimiento ||
                cargandoMovimientos
              }
            >
              {t("Renovar")}
            </button>
          </div>

          {movimientoFormulario !== null && (
            <MovimientoFormulario
              key={
                movimientoFormulario === "nuevo"
                  ? "nuevo-movimiento-cliente"
                  : movimientoFormulario.idMovimiento
              }
              clientes={[clienteOriginal]}
              actividades={actividades}
              movimiento={
                movimientoFormulario === "nuevo"
                  ? null
                  : movimientoFormulario
              }
              bloquearCliente
              guardando={guardandoMovimiento}
              onGuardar={(datos) => void manejarGuardarMovimiento(datos)}
              onCancelar={cerrarFormularioMovimiento}
            />
          )}

          {cargandoMovimientos ? (
            <p className="centro-cargando" role="status">
              <span className="cargador" aria-hidden="true" />
              {t("Cargando movimientos…")}
            </p>
          ) : movimientosCliente.length === 0 ? (
            <p className="tarjeta-centro__descripcion">
              {t("Este cliente todavía no tiene movimientos.")}
            </p>
          ) : (
            <ul className="lista-movimientos">
              {movimientosCliente.map((movimiento) => (
                <li
                  key={movimiento.idMovimiento}
                  className={`movimiento movimiento--${movimiento.estado.toLowerCase()}`}
                >
                  <div className="movimiento__cabecera">
                    <div>
                      <h3>
                        {nombresServiciosMovimiento(movimiento)}
                      </h3>
                      <p className="notificacion__meta">
                        {formatearFechaLocal(movimiento.fechaInicio)} –{" "}
                        {formatearFechaLocal(movimiento.fechaFin)}
                      </p>
                    </div>
                    <span
                      className={`etiqueta-movimiento etiqueta-movimiento--${movimiento.estado.toLowerCase()}`}
                    >
                      {t(etiquetaEstadoMovimiento(movimiento.estado))}
                    </span>
                  </div>
                  <dl className="movimiento__datos">
                    <div>
                      <dt>{t("Importe")}</dt>
                      <dd className="movimiento__importe">
                        {formatearImporteMovimiento(
                          movimiento.precioFinal,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Pago")}</dt>
                      <dd>
                        {movimiento.estado === "PAGADO"
                          ? movimiento.fechaPago !== null
                            ? `${formatearFechaLocal(movimiento.fechaPago)} · ${t(etiquetaMetodoPago(movimiento.metodoPago))}`
                            : t(
                                etiquetaMetodoPago(movimiento.metodoPago),
                              )
                          : t("Pendiente de cobro")}
                      </dd>
                    </div>
                  </dl>
                  {movimiento.observaciones && (
                    <p className="movimiento__observaciones">
                      {movimiento.observaciones}
                    </p>
                  )}
                  <div className="cliente__acciones">
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() => {
                        setErrorEconomia(null);
                        setMensajeEconomia(null);
                        setMovimientoFormulario(movimiento);
                      }}
                      disabled={guardandoMovimiento}
                    >
                      {t("Editar")}
                    </button>
                    <button
                      type="button"
                      className="boton boton--secundario"
                      onClick={() =>
                        void cambiarEstadoMovimiento(
                          movimiento,
                          movimiento.estado === "PAGADO"
                            ? "PENDIENTE"
                            : "PAGADO",
                        )
                      }
                      disabled={guardandoMovimiento}
                    >
                      {movimiento.estado === "PAGADO"
                        ? t("Marcar pendiente")
                        : t("Marcar pagado")}
                    </button>
                    <button
                      type="button"
                      className="boton boton--peligro"
                      onClick={() =>
                        setConfirmacionMovimiento(movimiento)
                      }
                      disabled={guardandoMovimiento}
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {esEdicion && clienteOriginal && (
        <div className="tarjeta-centro">
          <h2>{t("Moderación")}</h2>
          <p className="tarjeta-centro__descripcion">
            {t(
              "Si el contenido o la cuenta de este cliente incumple las normas, puedes enviar una denuncia para que quede registrada.",
            )}
          </p>
          <div className="acciones-formulario">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => setTipoDenuncia("contenido")}
            >
              {t("Denunciar contenido")}
            </button>
            {clienteOriginal.firebaseUid && (
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => setTipoDenuncia("usuario")}
              >
                {t("Denunciar usuario")}
              </button>
            )}
          </div>
        </div>
      )}

      {tipoDenuncia !== null && (
        <DialogoDenuncia
          titulo={
            tipoDenuncia === "usuario"
              ? "Denunciar usuario"
              : "Denunciar contenido"
          }
          onCerrar={() => setTipoDenuncia(null)}
          onEnviar={enviarDenunciaCliente}
        />
      )}

      {confirmacionMovimiento && (
        <DialogoConfirmacion
          titulo={t("Eliminar movimiento")}
          mensaje={t(
            "¿Seguro que quieres eliminar este movimiento? Esta acción no se puede deshacer.",
          )}
          textoConfirmar="Eliminar"
          textoOcupado="Eliminando…"
          peligro
          ocupado={eliminandoMovimiento}
          onConfirmar={() => void confirmarEliminarMovimiento()}
          onCancelar={() => setConfirmacionMovimiento(null)}
        />
      )}

      {renovacion && (
        <DialogoConfirmacion
          titulo={t("Renovar movimiento")}
          mensaje={t(
            "Se creará un nuevo movimiento pagado copiando servicios, precio y duración del último periodo.",
          )}
          textoConfirmar="Renovar movimiento"
          textoOcupado="Renovando…"
          ocupado={renovando}
          onConfirmar={() => void confirmarRenovacion()}
          onCancelar={() => setRenovacion(null)}
        >
          <div className="campo">
            <label className="campo-opcion">
              <input
                type="radio"
                name="renovar-inicio"
                checked={renovacion.desdeHoy}
                onChange={() =>
                  setRenovacion({ ...renovacion, desdeHoy: true })
                }
                disabled={renovando}
              />
              <span>{t("Empezar hoy")}</span>
            </label>
            <label className="campo-opcion">
              <input
                type="radio"
                name="renovar-inicio"
                checked={!renovacion.desdeHoy}
                onChange={() =>
                  setRenovacion({ ...renovacion, desdeHoy: false })
                }
                disabled={renovando}
              />
              <span>
                {t(
                  "Empezar al terminar el periodo anterior ({fecha})",
                  {
                    fecha: formatearFechaLocal(
                      renovacion.movimiento.fechaFin,
                    ),
                  },
                )}
              </span>
            </label>
            {duracionRenovacion > 0 && (
              <p className="campo__ayuda">
                {formatearFechaLocal(inicioRenovacion)} –{" "}
                {formatearFechaLocal(
                  inicioRenovacion + duracionRenovacion,
                )}
              </p>
            )}
          </div>
        </DialogoConfirmacion>
      )}
    </section>
  );
}
