import { defineConfig } from "vite";

export default defineConfig({
  root: "src/client",
  publicDir: false,
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
    assetsInlineLimit: 100000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  server: {
    port: 5173,
  },
});
