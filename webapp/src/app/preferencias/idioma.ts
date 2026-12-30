export type Idioma = "es" | "en";

const CLAVE_IDIOMA = "trazys_idioma";

export function leerIdioma(): Idioma {
  try {
    const valor = window.localStorage.getItem(CLAVE_IDIOMA);
    if (valor === "es" || valor === "en") {
      return valor;
    }
  } catch {
    // Sin almacenamiento local accesible se usa el español.
  }
  return "es";
}

export function aplicarIdioma(idioma: Idioma): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = idioma;
  }
}

export function guardarIdioma(idioma: Idioma): void {
  try {
    window.localStorage.setItem(CLAVE_IDIOMA, idioma);
  } catch {
    // Si no se puede persistir, al menos se aplica en esta sesión.
  }
  aplicarIdioma(idioma);
}

export function inicializarIdioma(): void {
  aplicarIdioma(leerIdioma());
}
