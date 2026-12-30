import { describe, expect, it } from "vitest";
import {
  calcularResumenEconomicoCliente,
  compararMovimientosDescendente,
  etiquetaEstadoMovimiento,
  etiquetaMetodoPago,
  filtrarMovimientos,
  formatearImporteMovimiento,
  nombreClienteMovimiento,
  normalizarMovimientoDocumento,
  resumenEconomia,
  type Movimiento,
} from "../data/models/movimiento";

const BASE: Movimiento = {
  idMovimiento: 100,
  negocioId: "uid-admin",
  idCliente: 1,
  nombreCliente: "Ana",
  apellidosCliente: "García",
  dniCliente: "ANA123",
  servicios: [2, 1],
  fechaInicio: 1000,
  fechaFin: 2000,
  fechaRegistro: 500,
  precioFinal: 30,
  estado: "PAGADO",
  fechaPago: 1500,
  metodoPago: "EFECTIVO",
  observaciones: "Nota",
};

describe("modelo de movimientos", () => {
  it("normaliza un documento válido y rechaza inválidos", () => {
    expect(
      normalizarMovimientoDocumento(
        "100",
        {
          negocioId: "uid-admin",
          idMovimiento: 100,
          idCliente: 1,
          nombreCliente: "Ana",
          apellidosCliente: "García",
          dniCliente: "ANA123",
          servicios: [2, "1", 2, -1],
          fechaInicio: { toMillis: () => 1000 },
          fechaFin: { seconds: 2, nanoseconds: 0 },
          fechaRegistro: { toMillis: () => 500 },
          precioFinal: 30,
          estado: "PAGADO",
          fechaPago: { toMillis: () => 1500 },
          metodoPago: "EFECTIVO",
          observaciones: "Nota",
        },
        "uid-admin",
      ),
    ).toEqual({
      ...BASE,
      servicios: [2],
    });
    expect(
      normalizarMovimientoDocumento(
        "100",
        {
          negocioId: "uid-admin",
          idCliente: 1,
          fechaInicio: 1,
          fechaFin: 2,
          estado: "PAGADO",
        },
        "uid-admin",
      ),
    ).toMatchObject({
      idMovimiento: 100,
      nombreCliente: "",
      precioFinal: 0,
      servicios: [],
    });
    expect(
      normalizarMovimientoDocumento(
        "x",
        { negocioId: "otro", idCliente: 1, fechaInicio: 1, fechaFin: 2, estado: "PAGADO" },
        "uid-admin",
      ),
    ).toBeNull();
    expect(
      normalizarMovimientoDocumento(
        "x",
        { negocioId: "uid-admin", idCliente: 1, fechaInicio: 1, fechaFin: 2, estado: "MOROSO" },
        "uid-admin",
      ),
    ).toBeNull();
  });

  it("calcula etiquetas, nombre histórico e importe", () => {
    expect(nombreClienteMovimiento(BASE)).toBe("Ana García");
    expect(
      nombreClienteMovimiento({
        ...BASE,
        nombreCliente: "",
        apellidosCliente: "",
        idCliente: 9,
      }),
    ).toBe("Cliente #9");
    expect(etiquetaEstadoMovimiento("PAGADO")).toBe("Pagado");
    expect(etiquetaEstadoMovimiento("PENDIENTE")).toBe("Pendiente");
    expect(etiquetaMetodoPago("EFECTIVO")).toBe("Efectivo");
    expect(etiquetaMetodoPago("BIZUM")).toBe("Bizum");
    expect(etiquetaMetodoPago("TRANSFERENCIA")).toBe("Transferencia");
    expect(etiquetaMetodoPago(null)).toBe("Sin método");
    const importe = formatearImporteMovimiento(30);
    expect(importe).toContain("30,00");
    expect(importe).toContain("€");
  });

  it("filtra por búsqueda, estado y rango de fechas", () => {
    const pendiente: Movimiento = {
      ...BASE,
      idMovimiento: 101,
      nombreCliente: "Luis",
      apellidosCliente: "Pérez",
      dniCliente: "LUIS1",
      fechaInicio: 3000,
      estado: "PENDIENTE",
      fechaPago: null,
      metodoPago: null,
      observaciones: "Pendiente de transferencia",
    };
    const lista = [BASE, pendiente];
    expect(filtrarMovimientos(lista, "luis", "TODOS", null, null)).toEqual([
      pendiente,
    ]);
    expect(filtrarMovimientos(lista, "", "PAGADO", null, null)).toEqual([
      BASE,
    ]);
    expect(filtrarMovimientos(lista, "", "TODOS", 2000, null)).toEqual([
      pendiente,
    ]);
    expect(filtrarMovimientos(lista, "", "TODOS", null, 1500)).toEqual([
      BASE,
    ]);
    expect(filtrarMovimientos(lista, "2", "TODOS", null, null)).toEqual(
      lista,
    );
  });

  it("resume importes y ordena por fecha descendente", () => {
    const pendiente: Movimiento = {
      ...BASE,
      idMovimiento: 101,
      fechaInicio: 3000,
      precioFinal: 20,
      estado: "PENDIENTE",
    };
    expect(resumenEconomia([BASE, pendiente])).toEqual({
      cantidad: 2,
      total: 50,
      cobrado: 30,
      pendiente: 20,
    });
    expect([BASE, pendiente].sort(compararMovimientosDescendente)).toEqual([
      pendiente,
      BASE,
    ]);
  });
});

describe("resumen económico del cliente", () => {
  const CLIENTE_BASE = {
    estado: "ACTIVO" as const,
    exentoMorosidad: false,
    moroso: false,
    fechaEntradaMorosidad: null as number | null,
    fechaBaja: null as number | null,
  };

  it("calcula deuda y morosidad por deuda o por fecha vencida", () => {
    const pendiente: Movimiento = { ...BASE, estado: "PENDIENTE" };
    expect(
      calcularResumenEconomicoCliente(
        [BASE, pendiente],
        CLIENTE_BASE,
        3000,
      ),
    ).toEqual({
      deuda: 30,
      moroso: true,
      fechaEntradaMorosidad: 3000,
      fechaInicioActual: 1000,
      fechaFinActual: 2000,
    });
  });

  it("respeta la exención y conserva la fecha de entrada previa", () => {
    expect(
      calcularResumenEconomicoCliente(
        [BASE],
        { ...CLIENTE_BASE, exentoMorosidad: true },
        3000,
      ),
    ).toEqual({
      deuda: 0,
      moroso: false,
      fechaEntradaMorosidad: null,
      fechaInicioActual: 1000,
      fechaFinActual: 2000,
    });
    expect(
      calcularResumenEconomicoCliente(
        [BASE],
        { ...CLIENTE_BASE, moroso: true, fechaEntradaMorosidad: 120 },
        2000 + 2 * 24 * 60 * 60 * 1000,
      ).fechaEntradaMorosidad,
    ).toBe(120);
  });

  it("no marca moroso por fecha a un cliente de baja", () => {
    const resumen = calcularResumenEconomicoCliente(
      [BASE],
      {
        ...CLIENTE_BASE,
        estado: "BAJA",
        moroso: true,
        fechaEntradaMorosidad: 120,
      },
      3000,
    );
    expect(resumen.moroso).toBe(false);
    expect(resumen.fechaEntradaMorosidad).toBeNull();
    const futura: Movimiento = {
      ...BASE,
      fechaInicio: 4000,
      fechaFin: 5000,
    };
    expect(
      calcularResumenEconomicoCliente([futura], CLIENTE_BASE, 3000)
        .moroso,
    ).toBe(false);
  });

  it("no marca moroso por fecha hasta el día siguiente al vencimiento", () => {
    const hoy = new Date(2026, 11, 29);
    const finHoy = new Date(2026, 11, 29).getTime();
    const pagadoHoy: Movimiento = {
      ...BASE,
      estado: "PAGADO",
      fechaInicio: new Date(2026, 11, 1).getTime(),
      fechaFin: finHoy,
    };
    expect(
      calcularResumenEconomicoCliente(
        [pagadoHoy],
        CLIENTE_BASE,
        new Date(2026, 11, 29, 18, 30).getTime(),
      ).moroso,
    ).toBe(false);
    expect(
      calcularResumenEconomicoCliente(
        [pagadoHoy],
        CLIENTE_BASE,
        new Date(2026, 11, 30, 0, 1).getTime(),
      ).moroso,
    ).toBe(true);
    expect(hoy.getDate()).toBe(29);
  });

  it("usa solo los movimientos de la etapa posterior a la baja", () => {
    const anterior: Movimiento = {
      ...BASE,
      idMovimiento: 90,
      fechaRegistro: 100,
      fechaInicio: 100,
      fechaFin: 9000,
    };
    const resumen = calcularResumenEconomicoCliente(
      [anterior, BASE],
      { ...CLIENTE_BASE, estado: "BAJA", fechaBaja: 400 },
      3000,
    );
    expect(resumen.fechaInicioActual).toBe(1000);
    expect(resumen.fechaFinActual).toBe(2000);
  });
});
