export const TERMINOS_VERSION = "1.0";

function claveTerminos(uid: string): string {
  return `trazys_terminos_${uid}`;
}

export function terminosAceptados(uid: string): boolean {
  try {
    return window.localStorage.getItem(claveTerminos(uid)) === TERMINOS_VERSION;
  } catch {
    return false;
  }
}

export function aceptarTerminos(uid: string): void {
  try {
    window.localStorage.setItem(claveTerminos(uid), TERMINOS_VERSION);
  } catch {
    // Si no hay almacenamiento local, la aceptación no se puede persistir.
  }
}
