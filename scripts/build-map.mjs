import fs from "node:fs";
import path from "node:path";

const src = path.resolve("data/ne_110m_admin_0_countries.geojson");
const geo = JSON.parse(fs.readFileSync(src, "utf8"));

const W = 1000;
const H = 500;

function project(lon, lat) {
  const x = ((lon + 180) / 360) * W;
  const y = ((90 - lat) / 180) * H;
  return [x, y];
}

function simplify(ring, step) {
  if (ring.length <= 8) return ring;
  const out = [];
  for (let i = 0; i < ring.length; i += step) out.push(ring[i]);
  const last = ring[ring.length - 1];
  const prev = out[out.length - 1];
  if (prev[0] !== last[0] || prev[1] !== last[1]) out.push(last);
  return out;
}

function ringPath(ring) {
  const pts = simplify(ring, ring.length > 80 ? 3 : ring.length > 30 ? 2 : 1);
  if (pts.length < 3) return "";
  return pts
    .map((c, i) => {
      const [x, y] = project(c[0], c[1]);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("") + "Z";
}

function geomPaths(geom) {
  const paths = [];
  if (!geom) return paths;
  if (geom.type === "Polygon") {
    for (const ring of geom.coordinates) paths.push(ringPath(ring));
  } else if (geom.type === "MultiPolygon") {
    for (const poly of geom.coordinates) {
      for (const ring of poly) paths.push(ringPath(ring));
    }
  }
  return paths.filter(Boolean);
}

const NAME_ISO = {
  France: "FRA",
  Norway: "NOR",
  "N. Cyprus": "CYP",
  Somaliland: "SOM",
  Kosovo: "XKX",
};

function cleanIso(props) {
  const a3 = String(props?.ISO_A3 || "").trim();
  if (/^[A-Z]{3}$/.test(a3)) return a3;
  const adm = String(props?.ADM0_A3 || props?.SOV_A3 || "").trim();
  if (/^[A-Z]{3}$/.test(adm) && adm !== "-99") return adm;
  const name = props?.NAME || props?.ADMIN || "";
  return NAME_ISO[name] || a3 || "UNK";
}

function centroid(geom) {
  let sx = 0, sy = 0, n = 0;
  const eat = (ring) => {
    for (const c of ring) {
      sx += c[0];
      sy += c[1];
      n += 1;
    }
  };
  if (!geom) return [0, 0];
  if (geom.type === "Polygon") eat(geom.coordinates[0] || []);
  else if (geom.type === "MultiPolygon") {
    for (const poly of geom.coordinates) eat(poly[0] || []);
  }
  return n ? [sx / n, sy / n] : [0, 0];
}

const features = [];
const catalog = [];
const seen = new Set();
for (const f of geo.features) {
  const name = f.properties?.NAME || f.properties?.ADMIN || "Land";
  const iso = cleanIso(f.properties);
  const d = geomPaths(f.geometry).join("");
  if (!d) continue;
  features.push({ name, iso, d });
  if (iso === "ATA" || seen.has(iso)) continue;
  seen.add(iso);
  const [lon, lat] = centroid(f.geometry);
  catalog.push({ iso, name, lon: Number(lon.toFixed(2)), lat: Number(lat.toFixed(2)) });
}

const out = `export const MAP_W = ${W};\nexport const MAP_H = ${H};\nexport const LAND = ${JSON.stringify(features)} as { name: string; iso: string; d: string }[];\n`;
fs.mkdirSync("src/client", { recursive: true });
fs.writeFileSync("src/client/land.ts", out);

const cat = `export interface IsoPlace { iso: string; name: string; lon: number; lat: number }\nexport const ISO_CATALOG: IsoPlace[] = ${JSON.stringify(catalog)};\n`;
fs.mkdirSync("src/engine", { recursive: true });
fs.writeFileSync("src/engine/isoCatalog.ts", cat);
console.log(`Wrote ${features.length} land shapes and ${catalog.length} iso places`);
