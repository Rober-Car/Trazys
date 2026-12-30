import { describe, expect, it } from "vitest";
import {
  leerConfiguracionFirebase,
  VARIABLES_FIREBASE,
  variablesFirebaseFaltantes,
  type EntornoFirebase,
} from "../app/firebase/configuracion";

const ENTORNO_COMPLETO: EntornoFirebase = {
  VITE_FIREBASE_API_KEY: "api-key",
  VITE_FIREBASE_AUTH_DOMAIN: "demo.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "demo",
  VITE_FIREBASE_STORAGE_BUCKET: "demo.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "123456",
  VITE_FIREBASE_APP_ID: "1:123456:web:abc",
};

describe("configuración de Firebase Web", () => {
  it("enumera todas las variables obligatorias", () => {
    expect(Object.values(VARIABLES_FIREBASE)).toEqual([
      "VITE_FIREBASE_API_KEY",
      "VITE_FIREBASE_AUTH_DOMAIN",
      "VITE_FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_STORAGE_BUCKET",
      "VITE_FIREBASE_MESSAGING_SENDER_ID",
      "VITE_FIREBASE_APP_ID",
    ]);
  });

  it("detecta todas las variables ausentes", () => {
    expect(variablesFirebaseFaltantes({})).toEqual(
      Object.values(VARIABLES_FIREBASE),
    );
    expect(leerConfiguracionFirebase({})).toBeNull();
  });

  it("trata valores vacíos o con espacios como ausentes", () => {
    const entorno: EntornoFirebase = {
      ...ENTORNO_COMPLETO,
      VITE_FIREBASE_API_KEY: "   ",
      VITE_FIREBASE_APP_ID: "",
    };

    expect(variablesFirebaseFaltantes(entorno)).toEqual([
      "VITE_FIREBASE_API_KEY",
      "VITE_FIREBASE_APP_ID",
    ]);
    expect(leerConfiguracionFirebase(entorno)).toBeNull();
  });

  it("ignora valores que no son texto", () => {
    const entorno: EntornoFirebase = {
      ...ENTORNO_COMPLETO,
      VITE_FIREBASE_PROJECT_ID: true,
    };

    expect(variablesFirebaseFaltantes(entorno)).toEqual([
      "VITE_FIREBASE_PROJECT_ID",
    ]);
  });

  it("devuelve la configuración completa y recortada", () => {
    const entorno: EntornoFirebase = {
      ...ENTORNO_COMPLETO,
      VITE_FIREBASE_API_KEY: "  api-key  ",
      VITE_FIREBASE_PROJECT_ID: " demo ",
    };

    expect(variablesFirebaseFaltantes(entorno)).toEqual([]);
    expect(leerConfiguracionFirebase(entorno)).toEqual({
      apiKey: "api-key",
      authDomain: "demo.firebaseapp.com",
      projectId: "demo",
      storageBucket: "demo.firebasestorage.app",
      messagingSenderId: "123456",
      appId: "1:123456:web:abc",
    });
  });
});
