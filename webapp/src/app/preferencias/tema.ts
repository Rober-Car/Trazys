export type TemaPreferido = "claro" | "oscuro" | "sistema";

const CLAVE_TEMA = "trazys_tema";

export function leerTemaPreferido(): TemaPreferido {
  try {
    const valor = window.localStorage.getItem(CLAVE_TEMA);
    if (valor === "claro" || valor === "oscuro" || valor === "sistema") {
      return valor;
    }
  } catch {
    // Sin almacenamiento local accesible se usa el tema claro.
  }
  return "claro";
}

export function temaEfectivo(preferido: TemaPreferido): "claro" | "oscuro" {
  if (preferido === "oscuro") {
    return "oscuro";
  }
  if (
    preferido === "sistema" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "oscuro";
  }
  return "claro";
}

export function aplicarTema(preferido: TemaPreferido): void {
  document.documentElement.dataset.tema = temaEfectivo(preferido);
}

export function guardarTemaPreferido(
  preferido: TemaPreferido,
): void {
  try {
    window.localStorage.setItem(CLAVE_TEMA, preferido);
  } catch {
    // Si no se puede persistir, al menos se aplica en esta sesión.
  }
  aplicarTema(preferido);
}

export function inicializarTema(): void {
  aplicarTema(leerTemaPreferido());
}
