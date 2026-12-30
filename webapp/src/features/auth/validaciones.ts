const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validarEmail(email: string): string | null {
  const normalizado = email.trim();
  if (!normalizado) {
    return "Introduce tu correo electrónico.";
  }
  if (!PATRON_EMAIL.test(normalizado)) {
    return "Introduce un correo electrónico válido.";
  }
  return null;
}

export function validarContrasenaRegistro(
  contrasena: string,
): string | null {
  if (contrasena.length === 0) {
    return "Introduce una contraseña.";
  }
  if (contrasena.length < 6) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  return null;
}
