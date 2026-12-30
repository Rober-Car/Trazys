import { existsSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const raiz = dirname(fileURLToPath(import.meta.url));
const directorioSalida = resolve(raiz, "../web");
const PAGINAS_LEGALES = ["privacidad", "terminos", "eliminar-cuenta"] as const;

function crearManejadorPaginasLegales(directorioBase: string) {
  return (
    peticion: IncomingMessage,
    respuesta: ServerResponse,
    siguiente: () => void,
  ) => {
    const metodo = peticion.method ?? "GET";
    if (metodo !== "GET" && metodo !== "HEAD") {
      siguiente();
      return;
    }

    const rutaSolicitada = (peticion.url ?? "").split("?")[0] ?? "";
    const rutaNormalizada = rutaSolicitada.replace(/\/+$/, "");
    const pagina = PAGINAS_LEGALES.find(
      (nombre) => rutaNormalizada === `/${nombre}`,
    );

    if (!pagina) {
      siguiente();
      return;
    }

    const archivo = resolve(directorioBase, pagina, "index.html");
    if (!existsSync(archivo)) {
      siguiente();
      return;
    }

    respuesta.statusCode = 200;
    respuesta.setHeader("Content-Type", "text/html; charset=UTF-8");
    respuesta.end(metodo === "HEAD" ? undefined : readFileSync(archivo));
  };
}

function paginasLegalesConUrlLimpias(): Plugin {
  return {
    name: "trazys-paginas-legales-url-limpias",
    configureServer(servidor) {
      servidor.middlewares.use(
        crearManejadorPaginasLegales(resolve(raiz, "public")),
      );
    },
    configurePreviewServer(servidor) {
      servidor.middlewares.use(
        crearManejadorPaginasLegales(directorioSalida),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), paginasLegalesConUrlLimpias()],
  build: {
    outDir: directorioSalida,
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }
          if (
            id.includes("@firebase/firestore") ||
            id.includes("firebase/firestore") ||
            id.includes("@grpc") ||
            id.includes("protobufjs")
          ) {
            return "firebase-firestore";
          }
          if (
            id.includes("@firebase/auth") ||
            id.includes("firebase/auth")
          ) {
            return "firebase-auth";
          }
          if (
            id.includes("@firebase/storage") ||
            id.includes("firebase/storage")
          ) {
            return "firebase-storage";
          }
          if (
            id.includes("@firebase/messaging") ||
            id.includes("firebase/messaging")
          ) {
            return "firebase-messaging";
          }
          if (
            id.includes("@firebase/functions") ||
            id.includes("firebase/functions") ||
            id.includes("@firebase/app") ||
            id.includes("firebase/app") ||
            id.includes("@firebase/component") ||
            id.includes("@firebase/util") ||
            id.includes("@firebase/logger") ||
            id.includes("@firebase/installations") ||
            id.includes("idb")
          ) {
            return "firebase-core";
          }
          if (
            id.includes("react-router") ||
            id.includes("@remix-run")
          ) {
            return "router";
          }
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "react";
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: false,
    restoreMocks: true,
  },
});
