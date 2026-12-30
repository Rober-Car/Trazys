import type { FirebaseStorage } from "firebase/storage";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { prepararFotoCliente } from "./fotoCliente";

export type ResultadoSubidaLogo =
  | { ok: true; url: string }
  | { ok: false; mensaje: string };

export function rutaLogoNegocio(negocioId: string): string {
  return `negocios/${negocioId}/logo.jpg`;
}

export async function subirLogoNegocio(
  storage: FirebaseStorage,
  negocioId: string,
  archivo: File,
): Promise<ResultadoSubidaLogo> {
  const preparada = await prepararFotoCliente(archivo);
  if (!preparada.ok) {
    return preparada;
  }
  const referencia = ref(storage, rutaLogoNegocio(negocioId));
  try {
    const instantanea = await uploadBytes(referencia, preparada.blob, {
      contentType: "image/jpeg",
    });
    try {
      const url = await getDownloadURL(instantanea.ref);
      const separador = url.includes("?") ? "&" : "?";
      return { ok: true, url: `${url}${separador}rev=${Date.now()}` };
    } catch {
      try {
        await deleteObject(referencia);
      } catch {
        // La limpieza del logo es best-effort.
      }
      return {
        ok: false,
        mensaje: "No se ha podido obtener la URL del logo.",
      };
    }
  } catch {
    return {
      ok: false,
      mensaje: "No se ha podido subir el logo. Inténtalo de nuevo.",
    };
  }
}
