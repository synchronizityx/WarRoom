import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const htmlPath = path.join(dist, "index.html");
if (!fs.existsSync(htmlPath)) {
  throw new Error("dist/index.html is missing. Run npm run build:offline first.");
}

let html = fs.readFileSync(htmlPath, "utf8");
const assetDir = path.join(dist, "assets");
const files = fs.existsSync(assetDir) ? fs.readdirSync(assetDir) : [];

for (const file of files) {
  const full = path.join(assetDir, file);
  const buf = fs.readFileSync(full);
  if (file.endsWith(".css")) {
    const css = buf.toString("utf8");
    html = html.replace(/<link[^>]*href="[^"]+"[^>]*>/i, `<style>${css}</style>`);
  } else if (file.endsWith(".js")) {
    const js = buf.toString("utf8").replace(/<\/script/gi, "<\\/script");
    html = html.replace(/<script[^>]*src="[^"]+"[^>]*><\/script>/i, `<script>${js}</script>`);
  } else if (file.endsWith(".svg")) {
    const uri = `data:image/svg+xml;base64,${buf.toString("base64")}`;
    html = html.replaceAll(`./assets/${file}`, uri).replaceAll(`/assets/${file}`, uri).replaceAll(`assets/${file}`, uri);
  }
}

html = html.replace(/PLAY ONLINE/g, "");
html = html.replace(/YOU'VE GOT MAIL[^<]*/g, "");
html = html.replace(/\.mail-toast\s*\{[^}]*\}/g, "");
html = html.replace(/<script type="module"/g, "<script");
html = html.replace(/<link rel="stylesheet"[^>]*>/g, "");
const scriptMatch = html.match(/<script>[\s\S]*<\/script>/);
if (scriptMatch) {
  html = html.replace(scriptMatch[0], "");
  html = html.replace("</body>", `${scriptMatch[0]}\n  </body>`);
}

const outDir = process.env.WARROOM_OFFLINE_DIR || path.join(root, "offline-out");
fs.mkdirSync(outDir, { recursive: true });
const htmlOut = path.join(outDir, "WarRoom_Offline.html");
fs.writeFileSync(htmlOut, html);

const readme = `WarRoom Offline

Open WarRoom_Offline.html in any browser. No server and no internet needed.

Windows: double-click PLAY_WarRoom.bat, or double-click the HTML file.

Solo / local modes on the title screen:
- WWIII
- WWII
- Revolution (1776)
- Cold War
- Open World

Sound starts after the first tap or key. Use SFX ON / OFF on the board.

This file is the whole game. Keep it with this README if you copy the folder.
`;
fs.writeFileSync(path.join(outDir, "README.txt"), readme);

const bat = `@echo off
cd /d "%~dp0"
start "" "%~dp0WarRoom_Offline.html"
`;
fs.writeFileSync(path.join(outDir, "PLAY_WarRoom.bat"), bat);

console.log(htmlOut);
