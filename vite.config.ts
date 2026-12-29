import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "src/client");

export default defineConfig(({ mode }) => {
  const offline = mode === "offline" || process.env.VITE_OFFLINE_ONLY === "1";
  const newBuild = process.env.VITE_NEW_BUILD === "1";
  const define: Record<string, string> = {};
  if (offline) define["import.meta.env.VITE_OFFLINE_ONLY"] = JSON.stringify("1");
  if (newBuild) {
    define["import.meta.env.VITE_NEW_BUILD"] = JSON.stringify("1");
    define["import.meta.env.VITE_BUILD_SHA"] = JSON.stringify(process.env.VITE_BUILD_SHA || "");
  }
  return {
    root: "src/client",
    base: "./",
    publicDir: "public",
    define: Object.keys(define).length ? define : undefined,
    resolve: offline
      ? {
          alias: [
            {
              find: path.join(clientDir, "livePoll.ts"),
              replacement: path.join(clientDir, "livePoll.offline.ts"),
            },
            {
              find: "./livePoll.ts",
              replacement: path.join(clientDir, "livePoll.offline.ts"),
            },
          ],
        }
      : undefined,
    build: {
      outDir: "../../dist",
      emptyOutDir: true,
      assetsInlineLimit: offline ? 100000000 : 100000,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          ...(offline
            ? {
                format: "iife" as const,
                name: "WarRoom",
                entryFileNames: "assets/index.js",
                assetFileNames: "assets/[name][extname]",
              }
            : {}),
        },
      },
    },
    server: {
      port: 5173,
    },
  };
});
