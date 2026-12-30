import type { FirebaseStorage } from "firebase/storage";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";

export const MAX_BYTES_FOTO_CLIENTE = 10 * 1024 * 1024;
const MAX_BYTES_ENTRADA_FOTO = 25 * 1024 * 1024;
const MAX_DIMENSION_FOTO = 1280;
const CALIDAD_JPEG = 0.85;

export type ResultadoPreparacionFoto =
  | { ok: true; blob: Blob }
  | { ok: false; mensaje: string };

export type ResultadoSubidaFoto =
  | { ok: true; url: string }
  | { ok: false; mensaje: string };

export function rutaFotoCliente(idCliente: number): string {
  return `clientes/${idCliente}/foto.jpg`;
}

export async function prepararFotoCliente(
  archivo: File,
): Promise<ResultadoPreparacionFoto> {
  if (archivo.size <= 0) {
    return { ok: false, mensaje: "La imagen seleccionada está vacía." };
  }
  if (!archivo.type.startsWith("image/")) {
    return { ok: false, mensaje: "Selecciona una imagen válida." };
  }
  if (archivo.size > MAX_BYTES_ENTRADA_FOTO) {
    return {
      ok: false,
      mensaje: "La imagen es demasiado grande. Elige una de menos de 25 MB.",
    };
  }

  let mapaBits: ImageBitmap;
  try {
    mapaBits = await createImageBitmap(archivo, {
      imageOrientation: "from-image",
    });
  } catch {
    return { ok: false, mensaje: "No se ha podido leer la imagen." };
  }

  try {
    const escala = Math.min(
      1,
      MAX_DIMENSION_FOTO / Math.max(mapaBits.width, mapaBits.height),
    );
    const ancho = Math.max(1, Math.round(mapaBits.width * escala));
    const alto = Math.max(1, Math.round(mapaBits.height * escala));
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext("2d");
    if (!contexto) {
      return { ok: false, mensaje: "No se ha podido procesar la imagen." };
    }
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, ancho, alto);
    contexto.drawImage(mapaBits, 0, 0, ancho, alto);

    const blob = await new Promise<Blob | null>((resolver) => {
      lienzo.toBlob(resolver, "image/jpeg", CALIDAD_JPEG);
    });
    if (!blob) {
      return { ok: false, mensaje: "No se ha podido procesar la imagen." };
    }
    if (blob.size > MAX_BYTES_FOTO_CLIENTE) {
      return {
        ok: false,
        mensaje: "La foto resultante supera el tamaño máximo permitido.",
      };
    }
    return { ok: true, blob };
  } finally {
    mapaBits.close();
  }
}

export async function subirFotoCliente(
  storage: FirebaseStorage,
  idCliente: number,
  archivo: File,
): Promise<ResultadoSubidaFoto> {
  const preparada = await prepararFotoCliente(archivo);
  if (!preparada.ok) {
    return preparada;
  }
  const referencia = ref(storage, rutaFotoCliente(idCliente));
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
        // Si tampoco se puede limpiar, no se pierde el error principal.
      }
      return {
        ok: false,
        mensaje: "No se ha podido obtener la URL de la foto.",
      };
    }
  } catch {
    return {
      ok: false,
      mensaje: "No se ha podido subir la foto. Inténtalo de nuevo.",
    };
  }
}

export async function eliminarFotoCliente(
  storage: FirebaseStorage,
  idCliente: number,
): Promise<void> {
  try {
    await deleteObject(ref(storage, rutaFotoCliente(idCliente)));
  } catch {
    // La referencia de Firestore ya se ha limpiado; borrar el objeto es best-effort.
  }
}
