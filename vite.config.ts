import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(rootDir, "src/client");
const packsDir = path.resolve(rootDir, "src/engine/content/packs");
const packedDir = path.resolve(packsDir, "packed");
const inflateModule = path.resolve(rootDir, "src/engine/content/inflatePacked.ts").replace(/\\/g, "/");

function packedModulePath(jsonFile: string) {
  return path.join(packedDir, path.basename(jsonFile).replace(/\.json$/, ".ts"));
}

function writePackedP5Modules() {
  fs.mkdirSync(packedDir, { recursive: true });
  for (const file of fs.readdirSync(packsDir)) {
    if (!/^p5.+\.json$/.test(file)) continue;
    const packed = gzipSync(fs.readFileSync(path.join(packsDir, file)), { level: 9 }).toString("base64");
    fs.writeFileSync(
      packedModulePath(file),
      `import { inflatePacked } from ${JSON.stringify(inflateModule)};\nexport default inflatePacked(${JSON.stringify(packed)});\n`,
    );
  }
}

function compressP5Packs(offline: boolean): Plugin {
  return {
    name: "compress-p5-packs",
    enforce: "pre",
    buildStart() {
      if (offline) writePackedP5Modules();
    },
    resolveId(source, importer) {
      if (!offline || !importer || !/p5[^/\\]+\.json$/.test(source)) return;
      const jsonFile = path.resolve(path.dirname(importer), source);
      if (!jsonFile.startsWith(packsDir) || !fs.existsSync(jsonFile)) return;
      writePackedP5Modules();
      return packedModulePath(jsonFile);
    },
  };
}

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
    plugins: [compressP5Packs(offline)],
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
