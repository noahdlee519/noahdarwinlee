// The seam of 1 January 1886 in Europe, read from the built data with no browser:
//   NODE_MODULES=<folder with polygon-clipping and topojson-client> node tools/chronia-seam-check.mjs [data folder] [--list]
// The map to 1885 is the table's (chronia/tools/napoleonic.mjs) and from 1886 CShapes 2.0's, and nothing happened to Europe's
// borders that night. The check takes every state's land on 31 December 1885 and on 1 January 1886, inside a box over Europe,
// and measures the land that has one name on the first day and another on the second, piece by piece:
//   hairlines: strips narrower than 0.15 km on average, which no zoom of the page shows;
//   strips: the other pieces under 40 km², or narrower than 3 km on average: two drawings of one line;
//   larger pieces: land the two sides really draw differently, each named with its place.
// Before the seam was closed across Europe (16 December 2026) there were 881 strips of 14,500 km² and 20 larger pieces of
// 17,200 km². The first build with the step (18 December) left 874 of 2,200 km² and 3 larger pieces; with the points of 1886
// kept in the files to 1885, and the strips the step had not reached, 163 hairlines of 145 km², 21 strips of 188 km² (three
// quarters of it round Andorra, Liechtenstein, San Marino, and Monaco, whose outlines are their own), and the 2 larger pieces
// of KNOWN. It fails if the strips come to more than STRIPS_KM2, the hairlines to more than HAIRS_KM2, or a larger piece is not
// one of KNOWN (each a difference that is recorded in the ledger as left out). --list prints every strip of 5 km² or more.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const modules = process.env.NODE_MODULES;
if (!modules) { console.error("set NODE_MODULES to a folder with polygon-clipping and topojson-client"); process.exit(2); }
const require = createRequire(modules + "/"), clip = require("polygon-clipping"), client = require("topojson-client");
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), D = resolve(args.find((a) => !a.startsWith("--")) || resolve(here, "../chronia/data")) + "/";
// A hairline is a strip narrower than HAIR_KM on average, under a pixel at the page's deepest zoom (170 m): what the two files'
// different grids leave of a border that both draw through the same points.
const BOX = [-11, 35, 41, 71.5], STRIPS_KM2 = 400, HAIRS_KM2 = 400, STRIP_KM2 = 40, STRIP_KM = 3, HAIR_KM = 0.15, FLOOR_KM2 = 0.5;
// The larger differences that are known and left as they are: [name of 1885, name of 1886, a point inside, what it is].
const KNOWN = [
  ["Principality of Bulgaria", "Ottoman Empire", [23.3, 42.1], "the Rila Monastery's valley and the land west of it, Bulgarian from 1878, which CShapes gives the Ottomans to 1913"],
  ["Kingdom of Greece", "Ottoman Empire", [26.35, 36.56], "Astypalaia, Ottoman until 1912, which the sources before 1886 draw as Greek"]
];

const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const planar = (ring) => { let a = 0; for (let i = 0; i + 1 < ring.length; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return a / 2; };
const ringKm2 = (ring) => Math.abs(planar(ring)) * Math.cos((ring.reduce((t, p) => t + p[1], 0) / ring.length * Math.PI) / 180) * 111.195 ** 2;
const polyKm2 = (poly) => Math.max(0, ringKm2(poly[0]) - poly.slice(1).reduce((t, r) => t + ringKm2(r), 0));
const ringKm = (ring) => { let s = 0; for (let i = 1; i < ring.length; i++) s += Math.hypot((ring[i][0] - ring[i - 1][0]) * Math.cos((((ring[i][1] + ring[i - 1][1]) / 2) * Math.PI) / 180), ring[i][1] - ring[i - 1][1]) * 111.195; return s; };
const boxOf = (polys) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const poly of polys) for (const p of poly[0]) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const snap = (polys, k) => polys.map((poly) => poly.map((ring) => { const out = []; for (const pt of ring) { const q = [Math.round(pt[0] * k) / k, Math.round(pt[1] * k) / k], l = out[out.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) out.push(q); } return out; })).map((poly) => (poly[0].length >= 4 ? poly.filter((r) => r.length >= 4) : [])).filter((poly) => poly.length);
const tryClip = (op, a, ...bs) => { for (const k of [1e6, 1e5, 1e4]) { try { return op(snap(a, k), ...bs.map((b) => snap(b, k))); } catch (e) {} } return null; };
const inRing = (ring, x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const holds = (polys, pt) => polys.some((poly) => inRing(poly[0], pt[0], pt[1]) && !poly.slice(1).some((r) => inRing(r, pt[0], pt[1])));
const ring = [[[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]], [BOX[0], BOX[1]]]];

const eras = JSON.parse(readFileSync(D + "eras.json", "utf8"));
const sides = { 1885: new Map(), 1886: new Map() };
const add = (side, name, polys) => {
  if (!polys.length || !boxHit(boxOf(polys), BOX)) return;
  const cut = tryClip(clip.intersection, polys, [ring]);
  if (!cut || !cut.length) return;
  const have = sides[side].get(name);
  sides[side].set(name, have ? tryClip(clip.union, have, cut) || have.concat(cut) : cut);
};
{
  const m = JSON.parse(readFileSync(D + "modern.json", "utf8")), hi = JSON.parse(readFileSync(D + "modern-hi.json", "utf8")).hi, g = hi.objects.p.geometries;
  m.rows.forEach((r, i) => { if (r[2] <= 0 && (r[3] >= 0 || r[3] === -1) && r[4] !== 6 && g[i] && g[i].type) add(1886, eras.polities[r[0]][0], polysOf(client.feature(hi, g[i]).geometry)); });
  const d = JSON.parse(readFileSync(D + "dated/1860.json", "utf8")), dh = JSON.parse(readFileSync(D + "dated/1860-hi.json", "utf8")), t = dh.hi || dh.lo, dg = t.objects[Object.keys(t.objects)[0]].geometries;
  const days = new Map((d.days || []).map((x) => [x[0], x]));
  d.rows.forEach((r, i) => {
    if (r[3] < 1885 || r[2] > 1885 || r[4] === 6 || !dg[i] || !dg[i].type) return;
    const x = days.get(i);
    // On the map on 31 December 1885: day -1, counted from 1 January 1886.
    if (x && ((x[2] !== null && x[2] !== undefined && x[2] < -1) || (x[1] !== null && x[1] !== undefined && x[1] > -1))) return;
    add(1885, eras.polities[r[0]][0], polysOf(client.feature(t, dg[i]).geometry));
  });
}
let strips = 0, stripsKm2 = 0, hairs = 0, hairsKm2 = 0, bad = 0;
const larger = [], listed = [];
for (const [a, pa] of sides[1885]) for (const [b, pb] of sides[1886]) {
  if (a === b || !boxHit(boxOf(pa), boxOf(pb))) continue;
  const both = tryClip(clip.intersection, pa, pb);
  for (const q of both || []) {
    const km2 = polyKm2(q);
    if (km2 < FLOOR_KM2) continue;
    const per = q.reduce((t, r) => t + ringKm(r), 0), w = per ? (2 * km2) / per : 0, bq = boxOf([q]);
    if (km2 >= STRIP_KM2 && w >= STRIP_KM) larger.push({ a, b, km2, w, q, bq });
    else if (w < HAIR_KM) { hairs++; hairsKm2 += km2; }
    else { strips++; stripsKm2 += km2; if (km2 >= 5) listed.push({ a, b, km2, w, bq }); }
  }
}
console.log("Europe, 31 December 1885 to 1 January 1886: " + sides[1885].size + " names before and " + sides[1886].size + " after; " + hairs + " hairlines of " + Math.round(hairsKm2) + " km², " + strips + " strips of " + Math.round(stripsKm2) + " km², and " +
  larger.length + " larger pieces of " + Math.round(larger.reduce((t, p) => t + p.km2, 0)) + " km²");
for (const p of larger.sort((x, y) => y.km2 - x.km2)) {
  const known = KNOWN.find(([a, b, pt]) => a === p.a && b === p.b && holds([p.q], pt));
  if (!known) bad++;
  // A piece that is not known is printed with a point inside it, for a row of KNOWN if it is to be left as it is.
  let inside = "";
  if (!known) for (let k = 1; k < 20 && !inside; k++) for (let j = 1; j < 20 && !inside; j++) { const pt = [p.bq[0] + ((p.bq[2] - p.bq[0]) * k) / 20, p.bq[1] + ((p.bq[3] - p.bq[1]) * j) / 20]; if (holds([p.q], pt)) inside = ", with " + pt.map((v) => v.toFixed(3)).join(",") + " inside it"; }
  console.log((known ? "  known  " : "  FAIL   ") + Math.round(p.km2) + " km², " + p.w.toFixed(1) + " km wide: " + p.a + " to " + p.b + " at " + p.bq.map((v) => v.toFixed(2)).join(",") + (known ? " (" + known[3] + ")" : inside));
}
if (args.includes("--list")) for (const p of listed.sort((x, y) => y.km2 - x.km2)) console.log("  strip  " + Math.round(p.km2) + " km², " + p.w.toFixed(1) + " km wide: " + p.a + " to " + p.b + " at " + p.bq.map((v) => v.toFixed(2)).join(","));
if (stripsKm2 > STRIPS_KM2) { bad++; console.log("FAIL the strips come to more than " + STRIPS_KM2 + " km²"); }
if (hairsKm2 > HAIRS_KM2) { bad++; console.log("FAIL the hairlines come to more than " + HAIRS_KM2 + " km²"); }
console.log(bad ? bad + " FAILED" : "passed");
process.exit(bad ? 1 : 0);
