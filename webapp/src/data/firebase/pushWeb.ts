import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import { doc, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import type { ConfiguracionFirebaseWeb } from "../../app/firebase/configuracion";

export interface ResultadoPushWeb {
  ok: boolean;
  mensaje?: string;
  token?: string;
}

const CLAVE_TOKEN_PUSH = "trazys_push_token";

export function pushWebConfigurado(): boolean {
  const clave = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  return typeof clave === "string" && clave.trim() !== "";
}

export function leerTokenPushLocal(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_TOKEN_PUSH);
  } catch {
    return null;
  }
}

function guardarTokenPushLocal(token: string | null): void {
  try {
    if (token === null) {
      window.localStorage.removeItem(CLAVE_TOKEN_PUSH);
    } else {
      window.localStorage.setItem(CLAVE_TOKEN_PUSH, token);
    }
  } catch {
    // Sin almacenamiento local el token se mantiene solo en memoria.
  }
}

export async function activarPushWeb(
  app: FirebaseApp,
  db: Firestore,
  configuracion: ConfiguracionFirebaseWeb,
  clienteId: number,
): Promise<ResultadoPushWeb> {
  if (!pushWebConfigurado()) {
    return {
      ok: false,
      mensaje:
        "Los avisos push web no están configurados (falta VITE_FIREBASE_VAPID_KEY).",
    };
  }
  if (
    !("serviceWorker" in navigator) ||
    !("Notification" in window)
  ) {
    return {
      ok: false,
      mensaje: "Este navegador no admite notificaciones push web.",
    };
  }
  try {
    const soportado = await isSupported().catch(() => false);
    if (!soportado) {
      return {
        ok: false,
        mensaje: "Este navegador no admite notificaciones push web.",
      };
    }
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") {
      return {
        ok: false,
        mensaje:
          "No se ha concedido permiso para mostrar notificaciones.",
      };
    }
    const parametros = new URLSearchParams({
      apiKey: configuracion.apiKey,
      authDomain: configuracion.authDomain,
      projectId: configuracion.projectId,
      storageBucket: configuracion.storageBucket,
      messagingSenderId: configuracion.messagingSenderId,
      appId: configuracion.appId,
    });
    const registro = await navigator.serviceWorker.register(
      `/firebase-messaging-sw.js?${parametros.toString()}`,
      { scope: "/" },
    );
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: String(import.meta.env.VITE_FIREBASE_VAPID_KEY).trim(),
      serviceWorkerRegistration: registro,
    });
    if (!token) {
      return {
        ok: false,
        mensaje: "No se ha podido obtener el token de notificaciones.",
      };
    }
    await setDoc(
      doc(
        db,
        "clientes",
        String(clienteId),
        "dispositivos",
        token,
      ),
      {
        token,
        plataforma: "web",
        notificacionesActivadas: true,
        updatedAt: Timestamp.now(),
      },
      { merge: true },
    );
    guardarTokenPushLocal(token);
    return { ok: true, token };
  } catch {
    return {
      ok: false,
      mensaje:
        "No se han podido activar los avisos push. Inténtalo de nuevo.",
    };
  }
}

export async function desactivarPushWeb(
  db: Firestore,
  clienteId: number,
): Promise<ResultadoPushWeb> {
  const token = leerTokenPushLocal();
  if (!token) {
    return { ok: true };
  }
  try {
    await updateDoc(
      doc(
        db,
        "clientes",
        String(clienteId),
        "dispositivos",
        token,
      ),
      { notificacionesActivadas: false },
    );
    guardarTokenPushLocal(null);
    return { ok: true };
  } catch {
    return {
      ok: false,
      mensaje:
        "No se han podido desactivar los avisos push. Inténtalo de nuevo.",
    };
  }
}
