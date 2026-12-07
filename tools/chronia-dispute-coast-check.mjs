// No sliver of a claimant along a disputed region's shore, on today's map (chronia/tools/dispute-fringe.mjs).
// A disputed region is cut out of the state CShapes draws it in, on Natural Earth's outline of it, and the two outlines
// never quite agree, so the cut used to leave bits of the state along the region's coast: 41 pieces of Russia round
// Crimea, and Henichesk, Dzharylhach, and the Tendra Spit as Ukraine off Kherson Oblast (Noah, 6 December 2026).
// This reads the built data: eleven points round the two regions are held by whom they should be, and no piece under 300 km² of a state that claims or holds a disputed region may lie against
// the region (within 1 km) and apart from that state's larger land (more than 2 km from any piece of 300 km² or more).
//
//   node tools/chronia-dispute-coast-check.mjs [data folder]
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const topojson = createRequire(resolve(here, "../package.json"))("topojson-client");
const dir = resolve(process.argv[2] || resolve(here, "../chronia/data"));
const SMALL_KM2 = 300, AGAINST_KM = 1, APART_KM = 2, RAD = Math.PI / 180, KM = 111.195;
// Land that is a state's own though only a disputed region joins it to the rest of the state.
const OWN = [
  { state: "Ukraine", region: "Kherson Oblast", at: [31.73, 46.52], what: "the west of the Kinburn Peninsula, Mykolaiv Oblast's" },
];

const m = JSON.parse(readFileSync(dir + "/modern.json", "utf8")), eras = JSON.parse(readFileSync(dir + "/eras.json", "utf8"));
const ht = JSON.parse(readFileSync(dir + "/modern-hi.json", "utf8")).hi, hg = ht.objects[Object.keys(ht.objects)[0]].geometries;
const nameOf = (i) => (eras.polities[i] ? eras.polities[i][0] : "?");
const today = Math.max(...m.rows.map((r) => r[2])) + 1;
const live = (r) => r[2] <= today && (r[3] < 0 || r[3] >= today);
const boxOf = (ring) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of ring) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; } return b; };
const grow = (b, d) => [b[0] - d * 1.6, b[1] - d, b[2] + d * 1.6, b[3] + d];
const hit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const km2 = (ring) => { let s = 0, lat = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { s += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]); lat += ring[i][1]; } return Math.abs(s / 2) * Math.cos((lat / ring.length) * RAD) * KM * KM; };
const polysOf = (i) => { if (!hg[i] || !hg[i].type) return []; const g = topojson.feature(ht, hg[i]).geometry; return (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((pc) => ({ row: i, ring: pc[0], box: boxOf(pc[0]), km2: Math.max(0, km2(pc[0]) - pc.slice(1).reduce((t, h) => t + km2(h), 0)) })); };
// The least distance in km from the points of one ring to the segments of others, within a box.
const distance = (ring, others, kx) => {
  let best = Infinity;
  const near = grow(boxOf(ring), 0.3);
  for (const o of others) {
    if (!hit(o.box, near)) continue;
    const r = o.ring;
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i];
      if (Math.max(a[0], b[0]) < near[0] || Math.min(a[0], b[0]) > near[2] || Math.max(a[1], b[1]) < near[1] || Math.min(a[1], b[1]) > near[3]) continue;
      const ax = a[0] * kx, bx = b[0] * kx, dx = bx - ax, dy = b[1] - a[1], len = dx * dx + dy * dy;
      for (const p of ring) {
        const px = p[0] * kx, t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (p[1] - a[1]) * dy) / len)) : 0;
        const d = Math.hypot(px - ax - t * dx, p[1] - a[1] - t * dy);
        if (d < best) best = d;
      }
    }
  }
  return best * KM;
};

// Who holds these points today: the land no span covered beside Kherson Oblast and Crimea, which went to the state nearest
// it before the region counted (chronia/tools/adopt-land.mjs), the ring of Russia round Crimea, and the north of the Arabat
// Spit, which CShapes draws with Crimea and is Kherson Oblast's.
const HOLDERS = [
  ["Henichesk", 34.8, 46.17, "Kherson Oblast"], ["Strilkove, on the north of the Arabat Spit", 34.885, 45.895, "Kherson Oblast"], ["the south of the Arabat Spit", 35.05, 45.6, "Crimea"], ["Dzharylhach", 32.92, 46.04, "Kherson Oblast"], ["the Tendra Spit", 31.522, 46.325, "Kherson Oblast"],
  ["the west of the Kinburn Peninsula", 31.73, 46.52, "Ukraine"], ["the coast at Yalta", 34.16, 44.5, "Crimea"], ["Kerch", 36.45, 45.35, "Crimea"],
  ["Sevastopol", 33.55, 44.6, "Crimea"], ["Cape Tarkhankut", 32.6, 45.4, "Crimea"], ["the Taman Peninsula", 36.9, 45.25, "Russia"],
];
const inRing = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], q = ring[j]; if ((a[1] > y) !== (q[1] > y) && x < ((q[0] - a[0]) * (y - a[1])) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
const holderAt = (x, y) => {
  const out = new Set();
  m.rows.forEach((r, i) => { if (!live(r) || !hg[i] || !hg[i].type) return; const g = topojson.feature(ht, hg[i]).geometry; for (const pc of g.type === "Polygon" ? [g.coordinates] : g.coordinates) if (inRing(x, y, pc[0]) && !pc.slice(1).some((h) => inRing(x, y, h))) out.add(nameOf(r[0])); });
  return [...out].join(" and ") || "no one";
};
let wrong = 0;
for (const [what, x, y, want] of HOLDERS) { const got = holderAt(x, y); if (got !== want) { wrong++; console.log("not ok - " + what + " (" + x + ", " + y + ") is held by " + got + ", not " + want); } }
if (!wrong) console.log("ok - " + HOLDERS.length + " points round Kherson Oblast and Crimea are held by the region or state they belong to");

const regions = new Map();
m.rows.forEach((r, i) => { if (r[4] === 6 && live(r)) { if (!regions.has(r[0])) regions.set(r[0], { id: r[0], states: new Set([...(r[7] || []), ...(r[1] >= 0 ? [r[1]] : [])]), polys: [] }); regions.get(r[0]).polys.push(...polysOf(i)); } });
const stateRows = new Map();
m.rows.forEach((r, i) => { if (r[4] !== 6 && live(r)) { if (!stateRows.has(r[0])) stateRows.set(r[0], []); stateRows.get(r[0]).push(i); } });
const statePolys = new Map();
const of = (id) => { if (!statePolys.has(id)) statePolys.set(id, (stateRows.get(id) || []).flatMap(polysOf)); return statePolys.get(id); };

const bad = [];
let looked = 0, own = 0;
for (const g of regions.values()) {
  if (!g.polys.length) continue;
  const gb = g.polys.reduce((b, p) => [Math.min(b[0], p.box[0]), Math.min(b[1], p.box[1]), Math.max(b[2], p.box[2]), Math.max(b[3], p.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  for (const id of g.states) {
    if (id === g.id) continue;
    const all = of(id), large = all.filter((p) => p.km2 >= SMALL_KM2);
    for (const q of all) {
      if (q.km2 >= SMALL_KM2 || !hit(q.box, grow(gb, 0.1))) continue;
      looked++;
      const kx = Math.cos(((q.box[1] + q.box[3]) / 2) * RAD);
      const toRegion = distance(q.ring, g.polys, kx);
      if (toRegion > AGAINST_KM) continue;
      const toOwn = distance(q.ring, large, kx);
      if (OWN.some((o) => o.state === nameOf(id) && o.region === nameOf(g.id) && o.at[0] >= q.box[0] && o.at[0] <= q.box[2] && o.at[1] >= q.box[1] && o.at[1] <= q.box[3])) { own++; continue; }
      if (toOwn > APART_KM) bad.push({ region: nameOf(g.id), state: nameOf(id), km2: q.km2, at: [(q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2], toRegion, toOwn });
    }
  }
}
bad.sort((a, b) => b.km2 - a.km2);
const by = new Map();
for (const b of bad) { const k = b.state + " against " + b.region; if (!by.has(k)) by.set(k, { n: 0, km2: 0, top: b }); const v = by.get(k); v.n++; v.km2 += b.km2; }
for (const [k, v] of by) console.log("not ok - " + v.n + " pieces of " + k + " (" + Math.round(v.km2) + " km²), the largest " + v.top.km2.toFixed(1) + " km² at " + v.top.at.map((x) => x.toFixed(2)).join(", ") + (isFinite(v.top.toOwn) ? ", " + v.top.toOwn.toFixed(1) + " km from the state's larger land" : ", with none of the state's larger land near"));
if (!bad.length) console.log("ok - no sliver of a claimant along the shore of any of today's " + regions.size + " disputed regions (" + looked + " small pieces looked at, " + own + " of " + OWN.length + " known pieces of a state's own land found)");
if (!bad.length && own !== OWN.length) { console.log("not ok - " + (OWN.length - own) + " of the pieces listed as a state's own land are no longer there: " + OWN.map((o) => o.what).join("; ")); process.exit(1); }
process.exit(bad.length || wrong ? 1 : 0);
