// CHRONIA: the first-level divisions' files are sound, and how much of the map's history they cover.
//   node tools/chronia-divisions-check.mjs [node_modules] [--cover]
// Reads chronia/data/divisions.json and each country's file (rows of [name, first day, last day or null, shape], the
// shapes a TopoJSON collection "d"; days count from 1 January 1886). It fails where a file is missing or does not
// parse, a row's days run backwards or its shape is not in the file, one name has the same shape twice on one day, a shape is
// empty, or the index's days are not the file's. With --cover it also lists, for every state that is on the map for
// ten years or more from 1700, the years it has divisions (Noah, 1 January 2027: "i would love a dedicated effort to
// find first level subdivision borders … whenever there arent subdivisions on the map").
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), data = resolve(here, "../chronia/data");
const mods = resolve(process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : resolve(here, "../node_modules"));
const client = createRequire(mods + "/")("topojson-client");
const ZERO = Date.UTC(1886, 0, 1), iso = (d) => d === null ? "now" : new Date(ZERO + d * 864e5).toISOString().slice(0, 10);
const yearAt = (d) => { const t = new Date(ZERO + d * 864e5); return t.getUTCFullYear() + t.getUTCMonth() / 12; };
let bad = 0;
const fail = (m) => { bad++; if (bad <= 40) console.log("FAIL " + m); };
const index = JSON.parse(readFileSync(resolve(data, "divisions.json"), "utf8")).regions, seenKey = new Set();
let spans = 0;
for (const [key, names, from, to, bbox, file] of index) {
  if (seenKey.has(key)) fail(key + ": listed twice"); seenKey.add(key);
  if (!Array.isArray(names) || !names.length || names.some((n) => !n)) fail(key + ": no names");
  const path = resolve(data, file);
  if (!existsSync(path)) { fail(key + ": no file " + file); continue; }
  let D; try { D = JSON.parse(readFileSync(path, "utf8")); } catch (e) { fail(key + ": " + e.message); continue; }
  const geoms = D.topo.objects.d.geometries, byName = new Map();
  let lo = Infinity, hi = -Infinity, open = false;
  for (const [name, a, b, g] of D.rows) {
    spans++;
    if (!name || typeof name !== "string") fail(key + ": a row without a name");
    if (b !== null && b < a) fail(key + ": " + name + " runs backwards, " + iso(a) + " to " + iso(b));
    if (!geoms[g]) fail(key + ": " + name + " has no shape " + g);
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push([a, b === null ? Infinity : b, g]);
    lo = Math.min(lo, a); if (b === null) open = true; else hi = Math.max(hi, b);
  }
  for (const [name, list] of byName) {
    list.sort((x, y) => x[0] - y[0]);
    // A division may be drawn as two shapes on one day (HistoGIS's Province of Saxony and its exclaves), but not the same shape twice.
    for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) if (list[i][2] === list[j][2] && list[i][0] <= list[j][1]) fail(key + ": " + name + " has the same shape twice on " + iso(list[i][0]));
  }
  geoms.forEach((g, i) => { if (!g.arcs || !g.arcs.length) fail(key + ": shape " + i + " is empty"); });
  try { client.feature(D.topo, D.topo.objects.d); } catch (e) { fail(key + ": its shapes do not decode, " + e.message); }
  if (lo !== from) fail(key + ": the index begins " + iso(from) + ", the file " + iso(lo));
  if ((open ? null : hi) !== to) fail(key + ": the index ends " + iso(to) + ", the file " + iso(open ? null : hi));
  if (!bbox || bbox.length !== 4 || bbox.some((v) => !isFinite(v))) fail(key + ": no bounds");
}
console.log(index.length + " regions, " + spans + " spans" + (bad ? "" : ", all sound"));

// Coverage: the years each state is on the map, against the regions that answer to its name.
const eras = JSON.parse(readFileSync(resolve(data, "eras.json"), "utf8"));
const byName = new Map();
index.forEach((r) => r[1].forEach((n) => { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(r); }));
let total = 0, have = 0; const rows = [];
for (const p of eras.polities) {
  if (p[4]) continue;
  const sp = [p[5], p[6]].filter(Boolean);
  if (!sp.length) continue;
  const a = Math.max(1700, Math.min(...sp.map((s) => s[0]))), b = Math.min(2026, Math.max(...sp.map((s) => s[1])));
  if (b < a) continue;
  const years = b - a + 1; let cov = 0; const parts = [];
  (byName.get(p[0]) || []).forEach((r) => { const f = Math.max(a, yearAt(r[2])), t = Math.min(b + 1, r[3] === null ? 2027 : yearAt(r[3]) + 1 / 12); if (t > f) { cov += t - f; parts.push(Math.floor(f) + " to " + (r[3] === null ? "now" : Math.floor(t))); } });
  cov = Math.min(years, Math.round(cov)); total += years; have += cov;
  rows.push([p[0], a, b, years, cov, parts.join(", ")]);
}
console.log("states on the map from 1700: " + rows.length + ", with divisions in some year: " + rows.filter((r) => r[4] > 0).length + "; of " + total + " state-years, " + have + " have divisions (" + (100 * have / total).toFixed(1) + "%)");
if (process.argv.includes("--cover")) rows.filter((r) => r[3] >= 10).sort((x, y) => (y[3] - y[4]) - (x[3] - x[4])).forEach((r) => console.log(r[0] + " | " + r[1] + " to " + r[2] + " | " + (r[5] || "none")));
process.exit(bad ? 1 : 0);
