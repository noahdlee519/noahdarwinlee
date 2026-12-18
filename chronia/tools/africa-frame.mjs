// Usage: node chronia/tools/africa-frame.mjs [data folder] [first day] [last day] [--step degrees] [--share 0.02] [--json file]
//
// Who holds each point of a grid over Africa on any day from 1880 to 1914, on both sides of 1 January 1886, as the page sees it (the
// partition of Africa, docs/superpowers/specs/2026-12-17-chronia-africa-partition-design.md). It reads the last dated file (the years
// 1860 to 1885, with its rows' days) and modern.json (from 1886), both at their detailed level (AFRICA_FRAME_LEVEL=lo for the coarse), from data/ or from a fast build's folder
// (CHRONIA_NA with CHRONIA_BOX; see build-eras.mjs). A holder is the owner's name, its ruler, and the colony that claims it, if any
// (the claimant: the twelfth item of a dated row and the eleventh of a row of modern.json, since 17 December 2026); where shapes
// overlap the smallest is taken, as the page's own hit test picks it. Days are counted from 1 January 1886, as the data counts them,
// so the days of 1885 are negative.
//
// Run on its own, it prints every day between the two given (ISO dates; by default 1880-01-01 and 1914-12-31) on which more than a
// share of the grid's points (2% by default) change holder, with the share and the three largest kinds of change. Made from the
// measure that found the fault (/home/claude/work/partition/seam.mjs, 16 December 2026).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const d3 = require("d3-geo");
const client = require("topojson-client");

// Africa and its islands close inshore, with the edge of Arabia that the box cannot help taking in (the points there count, as they
// did in the measure of 16 December 2026; they rarely change).
export const BOX = [-19, -36, 53, 38];
const LEVEL = process.env.AFRICA_FRAME_LEVEL || "hi";
const DAY0 = Date.UTC(1886, 0, 1), DAY_MS = 86400000;
export const dayOf = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - DAY0) / DAY_MS); };
export const isoOf = (day) => new Date(DAY0 + day * DAY_MS).toISOString().slice(0, 10);

// A point every `step` degrees, from 17.5° W to 51.5° E and from 34.5° S to 37° N (the measure's own grid).
export function grid(step = 1) {
  const pts = [];
  for (let lat = -34.5; lat <= 37; lat += step) for (let lon = -17.5; lon <= 51.5; lon += step) pts.push([+lon.toFixed(4), +lat.toFixed(4)]);
  return pts;
}

const bboxOf = (g) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const p of polys) for (const q of p[0]) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  return [x0, y0, x1, y1];
};

// Every shape in Africa that is on the map on some day from `from` to `to` (days from 1886): { file, row, a, z, name, ruler, claimant,
// people, label, g, b, area }. A dated row's days are its own (the file's `days`) or 1 January of its first year and 31 December of its last.
export function loadShapes(dir, from = dayOf("1880-01-01"), to = dayOf("1914-12-31")) {
  const eras = JSON.parse(readFileSync(resolve(dir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const shapes = [];
  // The detailed lines (the "-hi" file beside each, which the page draws once it has them) unless AFRICA_FRAME_LEVEL=lo: at the coarse
  // level a point within a few kilometres of a border can read differently in the dated file and in modern.json for no reason but the
  // simplification.
  const hiOf = (file) => (LEVEL === "lo" ? null : JSON.parse(readFileSync(resolve(dir, file.replace(/\.json$/, "-hi.json")), "utf8")).hi);
  const take = (body, file, i, a, z, meta) => {
    if (z < from || a > to) return;
    const topo = body.hi || body.lo, gm = topo.objects.p.geometries[i];
    if (!gm || gm.type == null) return;
    const g = client.feature(topo, gm).geometry;
    if (!g) return;
    const b = bboxOf(g);
    if (b[2] < BOX[0] || b[0] > BOX[2] || b[3] < BOX[1] || b[1] > BOX[3]) return;
    shapes.push({ file, row: i, a, z, ...meta, g, b, area: d3.geoArea(g) });
  };
  const y0 = +isoOf(from).slice(0, 4);
  for (const [cFrom, file] of eras.dated.chunks) {
    if (from >= 0) break;
    const body = JSON.parse(readFileSync(resolve(dir, file), "utf8"));
    if (body.to < y0) continue;
    body.hi = hiOf(file);
    const days = new Map((body.days || []).map((d) => [d[0], d]));
    body.rows.forEach((r, i) => {
      const d = days.get(i), a = d && d[1] != null ? d[1] : dayOf(r[2] + "-01-01"), z = d && d[2] != null ? d[2] : dayOf(r[3] + "-12-31");
      take(body, file, i, a, z, { name: names[r[0]], ruler: r[1] >= 0 ? names[r[1]] : "", claimant: r[11] != null && r[11] >= 0 ? names[r[11]] : "", people: r[7] || 0, label: r[6] || null });
    });
  }
  if (to >= 0 && existsSync(resolve(dir, "modern.json"))) {
    const body = JSON.parse(readFileSync(resolve(dir, "modern.json"), "utf8"));
    body.hi = hiOf("modern.json");
    const end = dayOf(body.to);
    body.rows.forEach((r, i) => take(body, "modern.json", i, r[2], r[3] < 0 ? end : r[3], { name: names[r[0]], ruler: r[1] >= 0 ? names[r[1]] : "", claimant: r[10] != null && r[10] >= 0 ? names[r[10]] : "", people: r[9] || 0, label: r[6] || null }));
  }
  return { names, shapes };
}

export const keyOf = (s) => (s ? s.name + (s.ruler ? " [" + s.ruler + "]" : "") + (s.claimant ? " {claimed by " + s.claimant + "}" : "") : "");

// The frame: for each point, the shapes that hold it on some day, so that a point's holder on any day is a short search.
export function frame(dir, pts = grid(1), from, to) {
  const { names, shapes } = loadShapes(dir, from, to);
  const at = pts.map(() => []);
  for (const s of shapes) pts.forEach((p, k) => { if (p[0] >= s.b[0] && p[0] <= s.b[2] && p[1] >= s.b[1] && p[1] <= s.b[3] && d3.geoContains(s.g, p)) at[k].push(s); });
  // The holder on a day: the smallest shape on the map that day (the page's pick).
  const holder = (k, day) => { let best = null; for (const s of at[k]) if (s.a <= day && day <= s.z && (!best || s.area < best.area)) best = s; return best; };
  return { names, shapes, pts, at, holder, key: (k, day) => keyOf(holder(k, day)) };
}

// Every day from `from` to `to` on which some shape in the frame begins or follows one that ends.
export function changeDays(F, from, to) {
  const days = new Set();
  for (const s of F.shapes) { if (s.a > from && s.a <= to) days.add(s.a); if (s.z + 1 > from && s.z + 1 <= to) days.add(s.z + 1); }
  return [...days].sort((a, b) => a - b);
}

// The days on which more than `share` of the points held on either side change holder: { day, iso, share, n, kinds: [[kind, n]] }.
export function bigDays(F, from = dayOf("1880-01-01"), to = dayOf("1914-12-31"), share = 0.02) {
  const held = F.pts.map((p, k) => F.at[k].some((s) => s.z >= from && s.a <= to));
  const total = held.filter(Boolean).length;
  const out = [];
  for (const day of changeDays(F, from, to)) {
    const kinds = new Map();
    let n = 0;
    F.pts.forEach((p, k) => {
      if (!held[k]) return;
      const a = F.key(k, day - 1), b = F.key(k, day);
      if (a === b) return;
      n++;
      const kind = (a || "(nothing)") + " → " + (b || "(nothing)");
      kinds.set(kind, (kinds.get(kind) || 0) + 1);
    });
    if (n / total > share) out.push({ day, iso: isoOf(day), share: n / total, n, kinds: [...kinds].sort((x, y) => y[1] - x[1]).slice(0, 3) });
  }
  return { total, days: out };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const step = +(opt("--step") || 1), share = +(opt("--share") || 0.02), json = opt("--json");
  const dir = resolve(args[0] || resolve(here, "../data")), from = dayOf(args[1] || "1880-01-01"), to = dayOf(args[2] || "1914-12-31");
  const F = frame(dir, grid(step), from - 1, to);
  const res = bigDays(F, from, to, share);
  console.log(res.total + " points held between " + isoOf(from) + " and " + isoOf(to) + " (" + dir + ")");
  for (const d of res.days) console.log(d.iso + ": " + (100 * d.share).toFixed(1) + "% (" + d.n + ")  " + d.kinds.map(([k, n]) => k + " " + n).join("; "));
  if (json) writeFileSync(json, JSON.stringify(res));
}
