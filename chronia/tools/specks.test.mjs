// node --test chronia/tools/specks.test.mjs
// With SPECKS_DATA (a built data folder: data/, or a fast build's, see CHRONIA_BOX in build-eras.mjs) and NODE_PATH (with d3-geo and
// topojson-client), it measures the crumbs of the sources' shapes in empty land (Noah, 14 December 2026, of 15 July 1815: in the Empty
// Quarter west of Oman, "one small dark patch" named "Emirate of Diriyah", "same random diriyah patch here"). Cliopatria draws the
// Emirate of Diriyah (and Nejd after it) with outposts as detached specks of 25 to 170 km2 where no state is drawn. A crumb is a detached
// piece under 400 km2 of a shape that has a larger piece, that lies on a mainland (land 8 km out all round it), and whose ring of land
// touches no other shape in the year: dropCrumbs in tools/build-eras.mjs drops them. SPECKS_BEFORE_DATA (a folder built before that, such
// as the data of 8 December 2026) is counted for the survey's 21 pieces, to see that the count is the one read in the survey.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const DATA = process.env.SPECKS_DATA, BEFORE = process.env.SPECKS_BEFORE_DATA;
const R2 = 6371.0088 ** 2, MAX = 400, RING_KM = 8, DEG = 111.195;
const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const inRing = (x, y, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < r[i][0] + ((y - r[i][1]) * (r[j][0] - r[i][0])) / (r[j][1] - r[i][1])) k = !k; return k; };
const inP = (x, y, p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h));
const boxP = (p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of p[0]) { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; } return [x0, y0, x1, y1]; };

// The shapes of the dated files that reach a year range: { name, first, last, polys: [{ p, b, km2 }] }, from the fine files where they are.
function load(dir, from, to) {
  const require = createRequire(import.meta.url);
  const d3 = require("d3-geo"), client = require("topojson-client");
  const eras = JSON.parse(readFileSync(resolve(dir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const chunks = [];
  for (const [f, file] of eras.dated.chunks) {
    const lo = JSON.parse(readFileSync(resolve(dir, file), "utf8"));
    if (lo.to < from || f > to) continue;
    const hiFile = resolve(dir, file.replace(".json", "-hi.json"));
    const topo = existsSync(hiFile) ? JSON.parse(readFileSync(hiFile, "utf8")).hi : lo.lo;
    const rows = lo.rows.map((r, i) => {
      const geom = topo.objects.p.geometries[i], g = geom && client.feature(topo, geom).geometry;
      return { name: names[r[0]], first: r[2], last: Math.min(r[3], lo.to), polys: polysOf(g).map((p) => ({ p, b: boxP(p), km2: d3.geoArea({ type: "Polygon", coordinates: p }) * R2 })) };
    });
    chunks.push({ from: Math.max(f, from), to: Math.min(lo.to, to), rows });
  }
  return { chunks, d3 };
}
const holders = (chunks, pt, y) => {
  const out = [];
  for (const c of chunks) if (c.from <= y && y <= c.to) for (const r of c.rows) {
    if (r.first > y || r.last < y) continue;
    for (const q of r.polys) if (pt[0] >= q.b[0] && pt[0] <= q.b[2] && pt[1] >= q.b[1] && pt[1] <= q.b[3] && inP(pt[0], pt[1], q.p)) out.push({ name: r.name, km2: q.km2, pieces: r.polys.length });
  }
  return out;
};

// The crumbs of a data folder from 1400 to 1885, by the rule of the builder, as "name | years | km2 | lon,lat" (the land is data/land-detail.json).
function crumbs(dir, box) {
  const here = resolve(import.meta.dirname, "../data");
  const require = createRequire(import.meta.url), client = require("topojson-client");
  const t = JSON.parse(readFileSync(resolve(here, "land-detail.json"), "utf8")), lf = client.feature(t, t.objects.land);
  const land = (lf.type === "FeatureCollection" ? lf.features.map((f) => f.geometry) : [lf.geometry]).flatMap(polysOf).map((p) => ({ p, b: boxP(p) }));
  const onLand = (pt) => land.some((l) => pt[0] >= l.b[0] && pt[0] <= l.b[2] && pt[1] >= l.b[1] && pt[1] <= l.b[3] && inP(pt[0], pt[1], l.p));
  const { chunks, d3 } = load(dir, 1400, 1885);
  const found = new Map();
  for (const ch of chunks) for (const row of ch.rows) {
    if (row.polys.length < 2 || !row.polys.some((q) => q.km2 >= MAX)) continue;
    const y0 = Math.max(row.first, ch.from, 1400), y1 = Math.min(row.last, ch.to, 1885);
    if (y0 > y1) continue;
    for (const q of row.polys) {
      if (q.km2 >= MAX) continue;
      const c = d3.geoCentroid({ type: "Polygon", coordinates: q.p }), cosl = Math.cos((c[1] * Math.PI) / 180);
      if (box && !(c[0] >= box[0] && c[0] <= box[2] && c[1] >= box[1] && c[1] <= box[3])) continue;
      const ring = [];
      for (let k = 0; k < 24; k++) {
        const ux = Math.cos((k * Math.PI) / 12), uy = Math.sin((k * Math.PI) / 12);
        let s = 0;
        for (const v of q.p[0]) s = Math.max(s, (v[0] - c[0]) * cosl * DEG * ux + (v[1] - c[1]) * DEG * uy);
        ring.push([c[0] + ((s + RING_KM) * ux) / DEG / cosl, c[1] + ((s + RING_KM) * uy) / DEG]);
      }
      if (!ring.every(onLand)) continue;
      const lim = [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))];
      const others = ch.rows.filter((o) => o !== row && o.last >= y0 && o.first <= y1 && o.polys.some((z) => z.b[2] >= lim[0] && z.b[0] <= lim[2] && z.b[3] >= lim[1] && z.b[1] <= lim[3]));
      for (let y = y0; y <= y1; y++) {
        const act = others.filter((o) => o.first <= y && y <= o.last);
        if (act.some((o) => o.polys.some((z) => ring.some((pt) => pt[0] >= z.b[0] && pt[0] <= z.b[2] && pt[1] >= z.b[1] && pt[1] <= z.b[3] && inP(pt[0], pt[1], z.p))))) continue;
        const key = row.name + "|" + c[0].toFixed(2) + "," + c[1].toFixed(2) + "|" + q.km2.toFixed(0);
        if (!found.has(key)) found.set(key, new Set());
        found.get(key).add(y);
      }
    }
  }
  return found;
}

test("no crumb of the Emirate of Diriyah in the empty land of Arabia, 1804 to 1818", (t) => {
  if (!DATA) return t.skip("set SPECKS_DATA to a data folder to measure it");
  const { chunks } = load(DATA, 1800, 1820);
  // (The 25 km2 speck at 55.78 E 23.40 N touches Diriyah's own large shape, so the rule keeps it: specks-inside.txt.) (In 1804 and 1810 the point at 54.99 E 19.95 N is inside Diriyah's own large shape, which reached the Empty Quarter then: only a speck is wrong.)
  const empty = { "the Empty Quarter (54.99 E 19.95 N)": [54.99, 19.95], "55.63 E 21.78 N": [55.63, 21.78] };
  const wrong = [];
  for (const y of [1804, 1810, 1815, 1818]) for (const [k, pt] of Object.entries(empty)) for (const h of holders(chunks, pt, y).filter((h) => h.km2 < MAX)) wrong.push(k + " in " + y + " is held by " + h.name + " (" + h.km2.toFixed(0) + " km2 piece)");
  assert.deepEqual(wrong, []);
});

test("the piece at 43.23 E 31.24 N is an enclave in Ottoman land, which the rule keeps", (t) => {
  if (!DATA) return t.skip("set SPECKS_DATA to a data folder to measure it");
  const { chunks } = load(DATA, 1800, 1820);
  // A detached piece that touches another state's land is never dropped (an enclave): this 35 km2 dot of Diriyah, 1805 to 1814, is
  // Cliopatria's, in a hole of the Ottoman Empire's shape in Iraq (specks-inside.txt lists it for Noah to decide). Outside those years the
  // Ottoman Empire holds the point.
  for (const y of [1804, 1815, 1818]) assert.deepEqual(holders(chunks, [43.23, 31.24], y).map((h) => h.name), ["Ottoman Empire"], String(y));
  for (const y of [1805, 1810, 1814]) assert.deepEqual(holders(chunks, [43.23, 31.24], y).map((h) => h.name), ["Emirate of Diriyah"], String(y));
});

test("Diriyah keeps its capital, its islands, and the small real states keep their pieces", (t) => {
  if (!DATA) return t.skip("set SPECKS_DATA to a data folder to measure it");
  const { chunks, d3 } = load(DATA, 1750, 1860);
  for (const y of [1780, 1804, 1815]) assert.ok(holders(chunks, [46.57, 24.73], y).some((h) => h.name === "Emirate of Diriyah"), "Diriyah's capital in " + y);
  const near = (name, y, at) => chunks.some((c) => c.from <= y && y <= c.to && c.rows.some((r) => r.name === name && r.first <= y && y <= r.last &&
    r.polys.some((q) => { const g = d3.geoCentroid({ type: "Polygon", coordinates: q.p }); return Math.abs(g[0] - at[0]) < 0.2 && Math.abs(g[1] - at[1]) < 0.2; })));
  for (const at of [[49.56, 27.33], [50.76, 25.66], [41.92, 16.87]]) assert.ok(near("Emirate of Diriyah", 1810, at), "Diriyah's island at " + at.join(" E ") + " N in 1810");
  const count = (name, y) => chunks.reduce((t, c) => t + (c.from <= y && y <= c.to ? c.rows.filter((r) => r.name === name && r.first <= y && y <= r.last).reduce((u, r) => u + r.polys.length, 0) : 0), 0);
  // Measured in data/ before the rule (8 December 2026), none of them a crumb. (A fast build has not the tables that draw the Gulf's
  // coast, so only a full data folder, SPECKS_ALL=1, is held to the counts.)
  if (process.env.SPECKS_ALL) for (const [name, y, n] of [["Kuwait", 1810, 2], ["House of Khalifa", 1810, 2], ["Sultanate of Muscat and Oman", 1810, 3], ["Qatar dynasty", 1850, 3], ["Trucial States", 1850, 8]]) assert.equal(count(name, y), n, name + " in " + y);
});

// Three of the survey's 21 are left by the full build of 14 December 2026. The Dzungar Khanate's speck of 0.3 km2 is the Central Asia
// table's own shape, which the rule does not read. Tondo's and Jabal Shammar's are Cliopatria's, in rows that have a larger piece, and
// why the rule passed them over is not yet known (a span that held a point of their ring when the rule ran and went later, or the
// builder's land against the land this test reads). None is in the Arabian desert Noah reported. A fourth here means a new crumb.
const LEFT = ["Dzungar Khanate|76.95,42.97|0", "Emirate of Jabal Shammar|41.21,25.45|54", "Tondo|121.27,14.97|26"];
test("the built data holds no crumb but the three known to be left", (t) => {
  if (!DATA || !process.env.SPECKS_ALL) return t.skip("set SPECKS_DATA to a full data folder and SPECKS_ALL=1 to count the crumbs in all of it (about two minutes)");
  const found = crumbs(DATA);
  assert.deepEqual([...found.keys()].sort(), LEFT);
});

test("the survey's count: 21 pieces and 933 years in the data before the rule", (t) => {
  if (!BEFORE) return t.skip("set SPECKS_BEFORE_DATA to a data folder built before the rule (data/ of 8 December 2026) to count its crumbs");
  const found = crumbs(BEFORE);
  assert.equal(found.size, 21);
  assert.equal([...found.values()].reduce((t, s) => t + s.size, 0), 933);
});
