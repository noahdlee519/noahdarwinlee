// Usage: node chronia/tools/na-frame.mjs [data folder] [first year] [last year] [--names year] [--top n] [--json file]
//
// How much of North America changes from one year to the next, measured as the page sees it. A grid of points on the land of North America
// north of Mexico and Greenland (FRAME: 170° W to 10° W and 24° N to 85° N, less Mexico, the Atlantic islands, Europe, and Iceland) is read in every year from the
// dated files (data/dated/*.json and data/eras.json, or the folder a fast build of North America writes; see NA_ONLY in build-eras.mjs). At
// each point the polity is the smallest shape that holds it, as the page's own hit test picks it (polityAtLL in app.js), and its key is its
// name and its holder (its ruler, or itself). For each year it prints the share of the points whose key differs from the year before, with
// the largest changes named, and with --names the names in the frame in that year and how many points each holds. The defaults are the
// repository's data folder and the years 1445 to 1830, the years the colonial North America design watches (docs/superpowers/specs/
// 2026-12-04-chronia-colonial-north-america-design.md).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const d3 = require("d3-geo");
const client = require("topojson-client");

// The frame: North America north of Mexico from 24° N (the edge of the box the design measured in), and Greenland. Points east of
// 50° W south of 59° N (the Azores, Madeira, the Canaries, Europe) and Iceland are left out.
export const FRAME = [-170, 24, -10, 85];
const ICELAND = [-25, 63, -13, 67.5];
// A point every STEP degrees of latitude, and every STEP / cos(latitude) degrees of longitude, so each stands for about the same area
// (about 160 km apart).
export const STEP = 1.5;
// Mexico is left out too (the design leaves Mexico and the Caribbean to another piece): the points south of today's border, the line
// from the Pacific at Tijuana to El Paso and down the Rio Grande to the Gulf, to within about 20 km.
const BORDER = [[-117.13, 32.53], [-114.72, 32.72], [-111.07, 31.33], [-108.21, 31.33], [-108.21, 31.78], [-106.5, 31.78], [-105.0, 30.68],
  [-104.45, 29.6], [-103.2, 28.98], [-102.4, 29.78], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.4], [-97.15, 25.95]];
const southOfBorder = (x, y) => {
  if (x < BORDER[0][0]) return y < BORDER[0][1];
  if (x > BORDER[BORDER.length - 1][0]) return x < -96 && y < 25.95;
  for (let i = 1; i < BORDER.length; i++) {
    const [x0, y0] = BORDER[i - 1], [x1, y1] = BORDER[i];
    if (x >= x0 && x <= x1) return y < y0 + ((x - x0) / (x1 - x0 || 1)) * (y1 - y0);
  }
  return false;
};
const inFrame = (x, y) => x >= FRAME[0] && x <= FRAME[2] && y >= FRAME[1] && y <= FRAME[3] && !(x > -50 && y < 59) && !southOfBorder(x, y) &&
  !(x >= ICELAND[0] && x <= ICELAND[2] && y >= ICELAND[1] && y <= ICELAND[3]);

const bboxOf = (g) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const p of polys) for (const q of p[0]) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  return [x0, y0, x1, y1];
};

// The grid's points on land (data/land.json's coarse level, as the page's land test reads it).
export function gridPoints(dataDir) {
  const land = JSON.parse(readFileSync(resolve(dataDir, "land.json"), "utf8"));
  const topo = land.lo, obj = Object.values(topo.objects)[0];
  const geos = (obj.type === "GeometryCollection" ? obj.geometries : [obj]).map((g) => client.feature(topo, g).geometry).filter(Boolean)
    .flatMap((g) => (g.type === "MultiPolygon" ? g.coordinates.map((c) => ({ type: "Polygon", coordinates: c })) : [g]))
    .map((g) => ({ g, b: bboxOf(g) })).filter(({ b }) => b[2] >= FRAME[0] && b[0] <= FRAME[2] && b[3] >= FRAME[1] && b[1] <= FRAME[3]);
  const pts = [];
  for (let y = FRAME[1] + STEP / 2; y < FRAME[3]; y += STEP) {
    const dx = STEP / Math.max(0.2, Math.cos((y * Math.PI) / 180));
    for (let x = FRAME[0] + dx / 2; x < FRAME[2]; x += dx) {
      if (!inFrame(x, y)) continue;
      if (geos.some(({ g, b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && d3.geoContains(g, [x, y]))) pts.push([+x.toFixed(3), +y.toFixed(3)]);
    }
  }
  return pts;
}

// The polity (name and holder) at named points in given years, as the page's hit test picks it: { name: [key per year] }.
export function pointsAt(dataDir, points, years) {
  const eras = JSON.parse(readFileSync(resolve(dataDir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const out = {};
  for (const n of Object.keys(points)) out[n] = years.map(() => null);
  for (const [from, file] of eras.dated.chunks) {
    const body = JSON.parse(readFileSync(resolve(dataDir, file), "utf8"));
    const ys = years.map((y, k) => [y, k]).filter(([y]) => y >= from && y <= body.to);
    if (!ys.length) continue;
    body.rows.forEach((r, i) => {
      if (!ys.some(([y]) => r[2] <= y && y <= r[3])) return;
      const g = body.lo.objects.p.geometries[i] && client.feature(body.lo, body.lo.objects.p.geometries[i]).geometry;
      if (!g) return;
      const area = d3.geoArea(g), key = names[r[0]];
      for (const [n, ll] of Object.entries(points)) {
        if (!d3.geoContains(g, ll)) continue;
        for (const [y, k] of ys) if (r[2] <= y && y <= r[3] && (!out[n][k] || area < out[n][k].area)) out[n][k] = { area, key };
      }
    });
  }
  for (const n of Object.keys(out)) out[n] = out[n].map((c) => (c ? c.key : ""));
  return out;
}

// The key at every point in every year from first to last: for each year, an array of keys ("" where nothing holds the point).
export function measure(dataDir, first = 1445, last = 1830) {
  const eras = JSON.parse(readFileSync(resolve(dataDir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const pts = gridPoints(dataDir);
  const years = [];
  for (let y = first; y <= last; y++) years.push({ y, best: new Array(pts.length).fill(null) });
  for (const [from, file] of eras.dated.chunks) {
    const body = JSON.parse(readFileSync(resolve(dataDir, file), "utf8"));
    const to = body.to;
    if (to < first || from > last) continue;
    const geoms = body.lo.objects.p.geometries;
    body.rows.forEach((r, i) => {
      const a = Math.max(r[2], from, first), b = Math.min(r[3], to, last);
      if (b < a || !geoms[i] || !geoms[i].type) return;
      const g = client.feature(body.lo, geoms[i]).geometry;
      if (!g) return;
      const bb = bboxOf(g);
      if (bb[2] < FRAME[0] || bb[0] > FRAME[2] || bb[3] < FRAME[1] || bb[1] > FRAME[3]) return;
      const area = d3.geoArea(g);
      const key = names[r[0]] + (r[1] >= 0 ? " [" + names[r[1]] + "]" : "");
      pts.forEach((p, k) => {
        if (p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3] || !d3.geoContains(g, p)) return;
        for (let y = a; y <= b; y++) { const Y = years[y - first], c = Y.best[k]; if (!c || area < c.area) Y.best[k] = { area, key }; }
      });
    });
  }
  return { pts, years: years.map(({ y, best }) => ({ y, keys: best.map((c) => (c ? c.key : "")) })) };
}

// Year by year: the share of points that changed, and the changes by pair of keys, largest first.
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
  if (!Y) return [];
  const c = new Map();
  for (const k of Y.keys) c.set(k || "(nothing)", (c.get(k || "(nothing)") || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const namesYear = opt("--names"), top = +(opt("--top") || 3), json = opt("--json");
  const dataDir = resolve(args[0] || resolve(here, "../data")), first = +(args[1] || 1445), last = +(args[2] || 1830);
  if (!existsSync(resolve(dataDir, "eras.json"))) throw new Error("no eras.json in " + dataDir);
  const m = measure(dataDir, first, last), ch = changes(m);
  console.log(m.pts.length + " points in the frame, " + first + " to " + last + " (" + dataDir + ")");
  for (const c of ch) {
    if (!c.n) continue;
    console.log(c.y - 1 + " → " + c.y + ": " + (100 * c.share).toFixed(1) + "% (" + c.n + ")  " + c.pairs.slice(0, top).map(([p, n]) => p + " " + n).join("; "));
  }
  const worst = ch.slice().sort((a, b) => b.share - a.share).slice(0, 10);
  console.log("largest: " + worst.map((c) => c.y + " " + (100 * c.share).toFixed(1) + "%").join(", "));
  if (namesYear) for (const [k, n] of namesAt(m, +namesYear)) console.log(namesYear + "  " + n + "  " + k);
  if (json) writeFileSync(json, JSON.stringify({ points: m.pts.length, changes: ch.map((c) => ({ y: c.y, share: c.share, pairs: c.pairs.slice(0, 10) })) }));
}
