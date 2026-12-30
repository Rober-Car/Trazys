export interface ConfiguracionFirebaseWeb {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export type EntornoFirebase = Readonly<
  Record<string, string | boolean | undefined>
>;

export const VARIABLES_FIREBASE = {
  apiKey: "VITE_FIREBASE_API_KEY",
  authDomain: "VITE_FIREBASE_AUTH_DOMAIN",
  projectId: "VITE_FIREBASE_PROJECT_ID",
  storageBucket: "VITE_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "VITE_FIREBASE_MESSAGING_SENDER_ID",
  appId: "VITE_FIREBASE_APP_ID",
} as const;

function leerTexto(entorno: EntornoFirebase, clave: string): string | null {
  const valor = entorno[clave];
  if (typeof valor !== "string") {
    return null;
  }
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}

export function variablesFirebaseFaltantes(
  entorno: EntornoFirebase = import.meta.env,
): string[] {
  return Object.values(VARIABLES_FIREBASE).filter(
    (clave) => leerTexto(entorno, clave) === null,
  );
}

export function leerConfiguracionFirebase(
  entorno: EntornoFirebase = import.meta.env,
): ConfiguracionFirebaseWeb | null {
  const apiKey = leerTexto(entorno, VARIABLES_FIREBASE.apiKey);
  const authDomain = leerTexto(entorno, VARIABLES_FIREBASE.authDomain);
  const projectId = leerTexto(entorno, VARIABLES_FIREBASE.projectId);
  const storageBucket = leerTexto(entorno, VARIABLES_FIREBASE.storageBucket);
  const messagingSenderId = leerTexto(
    entorno,
    VARIABLES_FIREBASE.messagingSenderId,
  );
  const appId = leerTexto(entorno, VARIABLES_FIREBASE.appId);

  if (
    !apiKey ||
    !authDomain ||
    !projectId ||
    !storageBucket ||
    !messagingSenderId ||
    !appId
  ) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}
