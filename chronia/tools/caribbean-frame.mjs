// Usage: node chronia/tools/caribbean-frame.mjs [data folder] [first year] [last year] [--names year] [--top n] [--json file] [--at place,place]
//
// How much of the Caribbean changes from one year to the next, measured as the page sees it: the twin of tools/na-frame.mjs for the
// Caribbean frame (docs/superpowers/specs/2026-12-06-chronia-caribbean-colonisation-design.md). The islands are small, so the points are
// a named point on every inhabited island and foothold (ISLANDS), and a grid every 0.25° (about 27 km) over the land of the table's
// zones (tools/caribbean-zones.json), which puts several points on each large island and on the mainland footholds. At each point the
// polity is the smallest shape that holds it, as the page's own hit test picks it (polityAtLL in app.js), and its key is its name and
// its holder. For each year it prints the share of the points whose key differs from the year before, with the largest changes named;
// with --names the names in the frame in that year; with --at the keys at named places in the years of the table in the brief. The
// shapes are the fine level's where the data has one. The defaults are the repository's data folder and the years 1445 to 1885.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const MODULES = process.env.NODE_MODULES || resolve(here, "../../node_modules");
const require = createRequire(existsSync(MODULES) ? MODULES + "/x.js" : import.meta.url);
const d3 = require("d3-geo");
const client = require("topojson-client");

// A point on every inhabited island and foothold in the frame (longitude, latitude), on its main town or its middle.
export const ISLANDS = {
  Havana: [-82.36, 23.12], "Santiago de Cuba": [-75.82, 20.02], Baracoa: [-74.5, 20.35], "Isle of Pines": [-82.85, 21.75],
  Léogâne: [-72.63, 18.51], "Cap-Haïtien": [-72.25, 19.7], "Port-de-Paix": [-72.83, 19.94], Jérémie: [-74.05, 18.6], Hinche: [-72.0, 19.15],
  Tortuga: [-72.8, 20.04], "Santo Domingo": [-69.93, 18.48], Santiago: [-70.7, 19.45], "Puerto Plata": [-70.69, 19.79], Higüey: [-68.7, 18.62],
  Jamaica: [-77.3, 18.1], "Cockpit Country": [-77.65, 18.3], "Blue Mountains": [-76.55, 18.07], "Spanish Town": [-76.96, 18.0],
  "San Juan": [-66.1, 18.42], "Puerto Rico": [-66.5, 18.25], Mayagüez: [-67.14, 18.2], Vieques: [-65.43, 18.12],
  "New Providence": [-77.4, 25.04], Eleuthera: [-76.24, 25.2], Andros: [-77.9, 24.5], Abaco: [-77.1, 26.4], Inagua: [-73.4, 21.05], "Grand Turk": [-71.14, 21.47],
  "Grand Cayman": [-81.25, 19.32], Bermuda: [-64.75, 32.3],
  "St Thomas": [-64.93, 18.34], "St John": [-64.75, 18.34], "St Croix": [-64.75, 17.73], Tortola: [-64.62, 18.43], Anguilla: [-63.06, 18.22],
  "Saint-Martin": [-63.06, 18.07], "Sint Maarten": [-63.06, 18.03], "St Barthélemy": [-62.83, 17.9], Saba: [-63.23, 17.63], "Sint Eustatius": [-62.98, 17.49],
  "St Kitts (Basseterre)": [-62.72, 17.3], "St Kitts (Old Road)": [-62.8, 17.32], "St Kitts (Capesterre)": [-62.8, 17.39], Nevis: [-62.58, 17.15],
  Antigua: [-61.8, 17.07], Barbuda: [-61.8, 17.63], Montserrat: [-62.19, 16.74], Guadeloupe: [-61.6, 16.2], "Grande-Terre": [-61.4, 16.3],
  "Marie-Galante": [-61.27, 15.93], Dominica: [-61.35, 15.42], Martinique: [-61.0, 14.65], "St Lucia": [-60.97, 13.9], "St Vincent (Kingstown)": [-61.22, 13.16],
  "St Vincent (windward)": [-61.15, 13.3], Grenada: [-61.67, 12.12], Carriacou: [-61.45, 12.48], Barbados: [-59.55, 13.17], Tobago: [-60.68, 11.25],
  "Tobago (Courland Bay)": [-60.78, 11.22], Trinidad: [-61.3, 10.45], Curaçao: [-68.93, 12.17], Aruba: [-70.0, 12.5], Bonaire: [-68.27, 12.17], Margarita: [-63.9, 11.0],
  "Providence Island": [-81.37, 13.35], "San Andrés": [-81.7, 12.55], Roatán: [-86.5, 16.33], Belize: [-88.4, 17.3], "Belize (Cayo)": [-88.9, 16.9],
  Corozal: [-88.4, 18.3], Toledo: [-88.9, 16.3], "Mosquito Coast": [-83.6, 14.5], Bluefields: [-83.9, 12.0], "Gracias a Dios": [-84.5, 15.2],
  Paramaribo: [-55.2, 5.83], Nickerie: [-56.9, 5.9], Cayenne: [-52.33, 4.92], Kourou: [-52.65, 5.16], Oyapock: [-51.8, 4.0], Demerara: [-58.17, 6.6],
  Essequibo: [-58.6, 6.9], Berbice: [-57.6, 6.1], "Guyana (Rupununi)": [-59.3, 3.0], "Suriname (interior)": [-56.0, 3.0], "French Guiana (interior)": [-53.2, 3.5],
};
// The places of the brief's table, in its years.
export const TABLE_PLACES = ["Havana", "Léogâne", "Santo Domingo", "Tortuga", "Jamaica", "Puerto Rico", "New Providence", "Grand Cayman", "Providence Island",
  "St Croix", "St Thomas", "St Kitts (Basseterre)", "Sint Eustatius", "Antigua", "Guadeloupe", "Dominica", "Martinique", "St Lucia", "St Vincent (Kingstown)",
  "Grenada", "Barbados", "Tobago", "Trinidad", "Curaçao", "Belize", "Mosquito Coast", "Paramaribo", "Cayenne", "Demerara", "Bermuda"];
export const TABLE_YEARS = [1490, 1500, 1550, 1630, 1660, 1700, 1750, 1790, 1810, 1850];
export const STEP = 0.25;

const bboxOf = (g) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const p of polys) for (const q of p[0]) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  return [x0, y0, x1, y1];
};

// The named points and the grid over the zones' land.
export function framePoints(zonesPath = resolve(here, "caribbean-zones.json")) {
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const zones = topo.objects.zones.geometries.map((g) => client.feature(topo, g)).map((f) => ({ f, b: bboxOf(f.geometry) }));
  const all = zones.reduce((a, { b }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const pts = Object.entries(ISLANDS).map(([n, ll]) => ({ n, ll }));
  for (let y = Math.ceil(all[1] / STEP) * STEP; y <= all[3]; y += STEP) for (let x = Math.ceil(all[0] / STEP) * STEP; x <= all[2]; x += STEP) {
    const ll = [+x.toFixed(3), +y.toFixed(3)];
    if (zones.some(({ f, b }) => ll[0] >= b[0] && ll[0] <= b[2] && ll[1] >= b[1] && ll[1] <= b[3] && d3.geoContains(f, ll))) pts.push({ n: "", ll });
  }
  return pts;
}

// The key at every point in every year from first to last.
export function measure(dataDir, pts, first = 1445, last = 1885) {
  const eras = JSON.parse(readFileSync(resolve(dataDir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const years = [];
  for (let y = first; y <= last; y++) years.push({ y, best: new Array(pts.length).fill(null) });
  const fb = pts.reduce((a, { ll }) => [Math.min(a[0], ll[0]), Math.min(a[1], ll[1]), Math.max(a[2], ll[0]), Math.max(a[3], ll[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  for (const [from, file] of eras.dated.chunks) {
    const body = JSON.parse(readFileSync(resolve(dataDir, file), "utf8"));
    if (body.to < first || from > last) continue;
    // The fine level (the "-hi" file, as the page draws when zoomed in), where there is one: the coarse level's 0.018° grid loses
    // the small islands and the coasts' towns.
    const hiPath = resolve(dataDir, file.replace(/\.json$/, "-hi.json"));
    const topo = existsSync(hiPath) ? JSON.parse(readFileSync(hiPath, "utf8")).hi : body.lo;
    const geoms = topo.objects.p.geometries;
    body.rows.forEach((r, i) => {
      const a = Math.max(r[2], from, first), b = Math.min(r[3], body.to, last);
      if (b < a || !geoms[i] || !geoms[i].type) return;
      const g = client.feature(topo, geoms[i]).geometry;
      if (!g) return;
      const bb = bboxOf(g);
      if (bb[2] < fb[0] || bb[0] > fb[2] || bb[3] < fb[1] || bb[1] > fb[3]) return;
      const area = d3.geoArea(g);
      const key = names[r[0]] + (r[1] >= 0 ? " [" + names[r[1]] + "]" : "") + (r[7] ? " (people)" : "");
      pts.forEach(({ ll }, k) => {
        if (ll[0] < bb[0] || ll[0] > bb[2] || ll[1] < bb[1] || ll[1] > bb[3] || !d3.geoContains(g, ll)) return;
        for (let y = a; y <= b; y++) { const Y = years[y - first], c = Y.best[k]; if (!c || area < c.area) Y.best[k] = { area, key }; }
      });
    });
  }
  return { pts, years: years.map(({ y, best }) => ({ y, keys: best.map((c) => (c ? c.key : "")) })) };
}

export function changes(m) {
  const out = [];
  for (let i = 1; i < m.years.length; i++) {
    const a = m.years[i - 1].keys, b = m.years[i].keys, pairs = new Map();
    let n = 0;
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) { n++; const p = (a[k] || "(nothing)") + " → " + (b[k] || "(nothing)"); pairs.set(p, (pairs.get(p) || 0) + 1); }
    out.push({ y: m.years[i].y, share: n / a.length, n, pairs: [...pairs].sort((x, y) => y[1] - x[1]) });
  }
  return out;
}

export function namesAt(m, y) {
  const Y = m.years.find((x) => x.y === y);
  const c = new Map();
  for (const k of Y ? Y.keys : []) c.set(k || "(nothing)", (c.get(k || "(nothing)") || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const namesYear = opt("--names"), top = +(opt("--top") || 3), json = opt("--json"), atArg = opt("--at");
  const dataDir = resolve(args[0] || resolve(here, "../data")), first = +(args[1] || 1445), last = +(args[2] || 1885);
  if (!existsSync(resolve(dataDir, "eras.json"))) throw new Error("no eras.json in " + dataDir);
  const pts = framePoints();
  const m = measure(dataDir, pts, first, last), ch = changes(m);
  console.log(pts.length + " points in the frame (" + Object.keys(ISLANDS).length + " named), " + first + " to " + last + " (" + dataDir + ")");
  for (const c of ch) {
    if (!c.n) continue;
    console.log(c.y - 1 + " → " + c.y + ": " + (100 * c.share).toFixed(1) + "% (" + c.n + ")  " + c.pairs.slice(0, top).map(([p, n]) => p + " " + n).join("; "));
  }
  const worst = ch.slice().sort((a, b) => b.share - a.share).slice(0, 12);
  console.log("largest: " + worst.map((c) => c.y + " " + (100 * c.share).toFixed(1) + "%").join(", "));
  const nothing = m.years.map(({ y, keys }) => [y, pts.filter((p, k) => p.n && !keys[k]).map((p) => p.n)]).filter(([, l]) => l.length);
  console.log("named places held by nobody, in years ending in 0: " + nothing.filter(([y]) => y % 50 === 0).map(([y, l]) => y + ": " + l.join(", ")).join(" | "));
  if (namesYear) for (const [k, n] of namesAt(m, +namesYear)) console.log(namesYear + "  " + n + "  " + k);
  if (atArg !== null) {
    const want = atArg ? atArg.split(",") : TABLE_PLACES;
    for (const n of want) {
      const k = pts.findIndex((p) => p.n === n);
      if (k < 0) { console.log(n + ": no such place"); continue; }
      console.log(n + ": " + TABLE_YEARS.filter((y) => y >= first && y <= last).map((y) => y + " " + (m.years[y - first].keys[k] || "nobody")).join(" | "));
    }
  }
  if (json) writeFileSync(json, JSON.stringify({ points: pts.length, changes: ch.map((c) => ({ y: c.y, share: c.share, pairs: c.pairs.slice(0, 10) })) }));
}
