import { describe, expect, it } from "vitest";
import {
  configuracionPorDefecto,
  esCancelableNotificacion,
  esRetirableNotificacion,
  etiquetaFiltroTipo,
  etiquetaTipoNotificacion,
  filtrarNotificaciones,
  formatearFechaHoraInput,
  formatearFechaHoraLocal,
  idDeBuzon,
  normalizarConfiguracionDocumento,
  normalizarNotificacionDocumento,
  parsearFechaHoraLocalInput,
  textoLecturaNotificacion,
  validarBorradorNotificacion,
  type NotificacionAdmin,
} from "../data/models/notificacion";

const BASE: NotificacionAdmin = {
  id: "n1",
  titulo: "Aviso",
  mensaje: "Mensaje",
  tipo: "MANUAL",
  origen: "MANUAL",
  modoDestino: "TODOS",
  idsClientes: [1, 2],
  clienteId: null,
  fechaCreacion: 1000,
  fechaEnvio: null,
  programada: false,
  fechaProgramada: null,
  estado: "PENDIENTE",
};

describe("modelo de notificaciones", () => {
  it("normaliza una notificación y rechaza documentos inválidos", () => {
    expect(
      normalizarNotificacionDocumento("n1", {
        titulo: "Aviso",
        mensaje: "Mensaje",
        tipo: "PROGRAMADA",
        origen: "MANUAL",
        modoDestino: "GRUPO",
        idsClientes: [1, "2", 3.5],
        clienteId: 4,
        fechaCreacion: { toMillis: () => 1000 },
        programada: true,
        fechaProgramada: { seconds: 2, nanoseconds: 0 },
        estado: "PROGRAMADA",
      }),
    ).toEqual({
      id: "n1",
      titulo: "Aviso",
      mensaje: "Mensaje",
      tipo: "PROGRAMADA",
      origen: "MANUAL",
      modoDestino: "GRUPO",
      idsClientes: [1],
      clienteId: 4,
      fechaCreacion: 1000,
      fechaEnvio: null,
      programada: true,
      fechaProgramada: 2000,
      estado: "PROGRAMADA",
    });
    expect(normalizarNotificacionDocumento("n2", {})).toBeNull();
    expect(
      normalizarNotificacionDocumento("n2", {
        titulo: 1,
        mensaje: "Mensaje",
        fechaCreacion: 1,
      }),
    ).toBeNull();
    expect(
      normalizarNotificacionDocumento("n2", {
        titulo: "A",
        mensaje: "B",
        fechaCreacion: null,
      }),
    ).toBeNull();
  });

  it("normaliza la configuración y aplica los valores por defecto", () => {
    expect(normalizarConfiguracionDocumento(undefined)).toEqual(
      configuracionPorDefecto(),
    );
    expect(
      normalizarConfiguracionDocumento({
        morosidad: { activa: true, recordatorioHoras: 24 },
        bajaConfirmada: { activa: false },
        bajaRechazada: { activa: false },
        cambioHorario: { activa: true },
      }),
    ).toEqual({
      morosidadActiva: true,
      recordatorioHoras: 24,
      bajaConfirmadaActiva: false,
      bajaRechazadaActiva: false,
      cambioHorarioActiva: true,
    });
    expect(
      normalizarConfiguracionDocumento({
        morosidad: { activa: true, recordatorioHoras: "mal" },
      }),
    ).toMatchObject({
      morosidadActiva: true,
      recordatorioHoras: 0,
      bajaConfirmadaActiva: true,
      bajaRechazadaActiva: true,
    });
  });

  it("filtra por tipo y rango de fechas usando la fecha relevante", () => {
    const individual: NotificacionAdmin = {
      ...BASE,
      id: "i",
      modoDestino: "INDIVIDUAL",
      clienteId: 1,
      fechaEnvio: 3000,
    };
    const grupal: NotificacionAdmin = {
      ...BASE,
      id: "g",
      modoDestino: "GRUPO",
      fechaProgramada: 2000,
    };
    const automatica: NotificacionAdmin = {
      ...BASE,
      id: "a",
      origen: "AUTOMATICA",
      tipo: "MOROSIDAD",
      fechaCreacion: 1000,
    };
    const lista = [individual, grupal, automatica];
    expect(
      filtrarNotificaciones(lista, "INDIVIDUALES", null, null),
    ).toEqual([individual]);
    expect(filtrarNotificaciones(lista, "GRUPALES", null, null)).toEqual([
      grupal,
    ]);
    expect(
      filtrarNotificaciones(lista, "AUTOMATICAS", null, null),
    ).toEqual([automatica]);
    expect(filtrarNotificaciones(lista, "TODOS", 1500, 2500)).toEqual([
      grupal,
    ]);
    expect(filtrarNotificaciones(lista, "TODOS", 2501, null)).toEqual([
      individual,
    ]);
  });

  it("valida los datos del borrador", () => {
    expect(
      validarBorradorNotificacion(
        {
          titulo: " ",
          mensaje: " ",
          modoDestino: "INDIVIDUAL",
          clienteId: null,
          idsSeleccionados: [],
          programada: true,
          fechaProgramada: 1000,
        },
        2000,
      ),
    ).toEqual({
      titulo: "El título es obligatorio.",
      mensaje: "El mensaje es obligatorio.",
      destino: "Selecciona un cliente.",
      fechaProgramada: "La fecha programada debe ser futura.",
    });
    expect(
      validarBorradorNotificacion(
        {
          titulo: "A",
          mensaje: "B",
          modoDestino: "GRUPO",
          clienteId: null,
          idsSeleccionados: [],
          programada: false,
          fechaProgramada: null,
        },
        2000,
      ),
    ).toEqual({ destino: "Selecciona al menos un cliente." });
    expect(
      validarBorradorNotificacion(
        {
          titulo: "A",
          mensaje: "B",
          modoDestino: "TODOS",
          clienteId: null,
          idsSeleccionados: [],
          programada: false,
          fechaProgramada: null,
        },
        2000,
      ),
    ).toEqual({});
  });

  it("expone etiquetas, lectura y reglas de estado", () => {
    expect(etiquetaTipoNotificacion("MOROSIDAD")).toBe("Morosidad");
    expect(etiquetaTipoNotificacion("OTRO")).toBe("Manual");
    expect(etiquetaFiltroTipo("AUTOMATICAS")).toBe("Automáticas");
    expect(textoLecturaNotificacion({ leidas: 1, total: 1 })).toBe(
      "Leída",
    );
    expect(textoLecturaNotificacion({ leidas: 0, total: 1 })).toBe(
      "Sin leer",
    );
    expect(textoLecturaNotificacion({ leidas: 2, total: 3 })).toBe(
      "2/3 leídas",
    );
    expect(esCancelableNotificacion(BASE)).toBe(false);
    expect(
      esCancelableNotificacion({
        ...BASE,
        programada: true,
        estado: "PROGRAMADA",
      }),
    ).toBe(true);
    expect(esRetirableNotificacion("PENDIENTE")).toBe(true);
    expect(esRetirableNotificacion("ENVIADA")).toBe(true);
    expect(esRetirableNotificacion("PROGRAMADA")).toBe(false);
    expect(idDeBuzon(7, "n1")).toBe("7_n1");
  });

  it("convierte fechas y horas locales de input", () => {
    const ms = new Date(2026, 11, 29, 18, 30).getTime();
    expect(formatearFechaHoraInput(ms)).toBe("2026-12-29T18:30");
    expect(parsearFechaHoraLocalInput("2026-12-29T18:30")).toBe(ms);
    expect(parsearFechaHoraLocalInput("2026-02-30T18:30")).toBeNull();
    expect(parsearFechaHoraLocalInput("mal")).toBeNull();
    expect(formatearFechaHoraLocal(ms)).toBe("29/12/2026 18:30");
  });
});
