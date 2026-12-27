import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const offline = mode === "offline" || process.env.VITE_OFFLINE_ONLY === "1";
  return {
    root: "src/client",
    base: "./",
    publicDir: "public",
    define: offline ? { "import.meta.env.VITE_OFFLINE_ONLY": JSON.stringify("1") } : undefined,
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
