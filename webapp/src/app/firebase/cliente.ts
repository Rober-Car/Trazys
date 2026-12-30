import type { FirebaseApp } from "firebase/app";
import { getApp, getApps, initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getAuth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";
import type { FirebaseStorage } from "firebase/storage";
import { getStorage } from "firebase/storage";
import {
  leerConfiguracionFirebase,
  variablesFirebaseFaltantes,
  type ConfiguracionFirebaseWeb,
  type EntornoFirebase,
} from "./configuracion";

export type ServiciosFirebase =
  | {
      disponible: true;
      app: FirebaseApp;
      auth: Auth;
      db: Firestore;
      storage: FirebaseStorage;
      configuracion: ConfiguracionFirebaseWeb;
    }
  | {
      disponible: false;
      variablesFaltantes: string[];
    };

let serviciosEnCache: ServiciosFirebase | null = null;

export function obtenerServiciosFirebase(
  entorno: EntornoFirebase = import.meta.env,
): ServiciosFirebase {
  if (serviciosEnCache) {
    return serviciosEnCache;
  }

  const configuracion = leerConfiguracionFirebase(entorno);

  if (!configuracion) {
    serviciosEnCache = {
      disponible: false,
      variablesFaltantes: variablesFirebaseFaltantes(entorno),
    };
    return serviciosEnCache;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(configuracion);

  serviciosEnCache = {
    disponible: true,
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    storage: getStorage(app),
    configuracion,
  };

  return serviciosEnCache;
}

export function reiniciarServiciosFirebaseParaPruebas(): void {
  serviciosEnCache = null;
}
