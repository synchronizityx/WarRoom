import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "dist");
const forbidden = ["PLAY ONLINE", "YOU'VE GOT MAIL", "workers.dev", "WebSocket("];
const externalRef = /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;

if (!fs.existsSync(dist)) {
  throw new Error(`dist folder is missing: ${dist}`);
}

const hits = [];

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walk(full);
      continue;
    }
    const text = fs.readFileSync(full, "utf8");
    for (const needle of forbidden) {
      if (text.includes(needle)) hits.push(`${path.relative(dist, full)} contains ${needle}`);
    }
    if (externalRef.test(text)) hits.push(`${path.relative(dist, full)} contains an external src/href`);
  }
}

walk(dist);

if (hits.length) {
  for (const hit of hits) console.error(hit);
  process.exit(1);
}

console.log(`dist check passed: ${dist}`);
