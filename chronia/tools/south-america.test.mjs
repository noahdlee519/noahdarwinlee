// node --test chronia/tools/south-america.test.mjs
// South America's claims and frontier (tools/south-america.mjs; Noah, 23 December 2026: "colonlian latin america needs an overhaul
// along a similar vein"): a people's land by the line of Tordesillas to 1748, and from 1749 under the state drawn over it until a
// zone's year.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { earlyAtoms, lateAtoms, untilAreas, mergeRuns, readSouthAmerica, inSouthAmerica, nearestShape, ringCentre, transferYears, EARLY_CLAIMS, BRAZIL_STATES, SAM_FROM, SAM_SEAM, SAM_TO, TORDESILLAS } from "./south-america.mjs";
import { joinAtoms } from "./na-cessions.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const boxOf = (polys) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
// Boxes stand in for shapes: the clips here run a box's full height.
const sq = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const cut = (a, b) => { if (!a.length || !b.length) return []; const A = boxOf(a), B = boxOf(b), x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), y1 = Math.min(A[3], B[3]); return x0 < x1 && y0 < y1 ? sq(x0, y0, x1, y1) : []; };
const less = (a, clips) => {
  if (!a.length) return a;
  let [x0, y0, x1, y1] = boxOf(a);
  for (const c of clips) {
    if (!c.length) continue;
    const C = boxOf(c);
    if (C[2] <= x0 || C[0] >= x1 || C[3] <= y0 || C[1] >= y1) continue;
    if (C[0] <= x0 && C[2] >= x1) return [];
    if (C[0] <= x0) x0 = C[2]; else if (C[2] >= x1) x1 = C[0]; else assert.fail("the test's subtraction cannot split a box");
  }
  return x0 < x1 ? sq(x0, y0, x1, y1) : [];
};
const ops = { boxOf, boxHit, intersect: cut, subtract: less }, join = { union: (list) => list.flat() };
const widthOf = (polys) => polys.reduce((t, p) => { const b = boxOf([p]); return t + (b[2] - b[0]); }, 0);
const at = (pieces) => (y) => pieces.filter((p) => p.first <= y && y <= p.last).map((p) => [p.claimant, widthOf(p.polys)]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));

test("the table of early claims: each side's years run in order to the eve of the seam", () => {
  for (const eras of Object.values(EARLY_CLAIMS)) {
    let last = SAM_FROM - 1;
    for (const [a, b] of eras) { assert.equal(a, last + 1); assert.ok(b >= a); last = b; }
    assert.equal(last, SAM_SEAM - 1);
  }
  assert.ok(TORDESILLAS < -46 && TORDESILLAS > -47);
});

test("to 1748 a people's land is claimed by the line: Castile and then Spain to the west, Colonial Brazil to the east from 1502", () => {
  const sides = { west: sq(-60, -10, TORDESILLAS, 0), east: sq(TORDESILLAS, -10, -40, 0) };
  const read = at(joinAtoms(earlyAtoms(sides, SAM_FROM, SAM_SEAM - 1), SAM_FROM, SAM_SEAM - 1, join));
  const w = TORDESILLAS + 60, e = -40 - TORDESILLAS;
  assert.deepEqual(read(1494), [["Crown of Castile", w], [null, e]].sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
  assert.deepEqual(read(1502), [["Colonial Brazil", e], ["Crown of Castile", w]]);
  assert.deepEqual(read(1516), [["Colonial Brazil", e], ["Spanish Empire", w]]);
  assert.deepEqual(read(1748), [["Colonial Brazil", e], ["Spanish Empire", w]]);
  // A people wholly west of the line has one claimant, and one that begins late begins there.
  const west = at(joinAtoms(earlyAtoms({ west: sq(-70, 0, -60, 5), east: [] }, 1600, 1700), 1600, 1700, join));
  assert.deepEqual(west(1600), [["Spanish Empire", 10]]);
  assert.deepEqual(west(1700), [["Spanish Empire", 10]]);
});

test("a shape held until areas' years: the earliest area takes the land two areas share, and one already in force is cut out", () => {
  const areas = [{ from: 1740, polys: sq(0, 0, 1, 10) }, { from: 1778, polys: sq(1, 0, 4, 10) }, { from: 1805, polys: sq(3, 0, 6, 10) }, { from: 1900, polys: sq(9, 0, 10, 10) }].map((a) => ({ ...a, box: boxOf(a.polys) }));
  const got = untilAreas(sq(0, 0, 10, 10), 1749, 1885, areas, ops).map((q) => [q.a, q.b, widthOf(q.polys)]);
  assert.deepEqual(got, [[1749, 1777, 3], [1749, 1804, 2], [1749, 1885, 4]]);
});

test("from 1749 a people keeps its land under the state drawn over it, changes claimant with the states, and loses each zone in its year", () => {
  const land = sq(0, 0, 10, 10);
  const hits = [{ name: "Colonial Brazil", first: 1749, last: 1815, got: sq(0, 0, 8, 10) }, { name: "Kingdom of Brazil", first: 1816, last: 1821, got: sq(0, 0, 8, 10) }, { name: "Empire of Brazil", first: 1822, last: 1885, got: sq(0, 0, 8, 10) }];
  const areas = [{ from: 1778, polys: sq(0, 0, 2, 10) }, { from: 1862, polys: sq(2, 0, 3, 10) }].map((a) => ({ ...a, box: boxOf(a.polys) }));
  const read = at(joinAtoms(lateAtoms({ polys: land, hits, areas, ops }), SAM_SEAM, SAM_TO, join));
  assert.deepEqual(read(1749), [["Colonial Brazil", 8], [null, 2]]);
  assert.deepEqual(read(1777), [["Colonial Brazil", 8], [null, 2]]);
  assert.deepEqual(read(1778), [["Colonial Brazil", 6], [null, 2]]);
  assert.deepEqual(read(1820), [["Kingdom of Brazil", 6], [null, 2]]);
  assert.deepEqual(read(1861), [["Empire of Brazil", 6], [null, 2]]);
  assert.deepEqual(read(1862), [["Empire of Brazil", 5], [null, 2]]);
  assert.deepEqual(read(1885), [["Empire of Brazil", 5], [null, 2]]);
});

test("land no state is drawn over in a year is the people's with no claim that year", () => {
  const hits = [{ name: "Bolivia", first: 1825, last: 1885, got: sq(0, 0, 10, 10) }];
  const read = at(joinAtoms(lateAtoms({ polys: sq(0, 0, 10, 10), hits, areas: [], ops }), SAM_SEAM, SAM_TO, join));
  assert.deepEqual(read(1800), [[null, 10]]);
  assert.deepEqual(read(1825), [["Bolivia", 10]]);
});

test("land no state is drawn over carries a lone claim inside the claim's land in its years, and none outside them", () => {
  const hits = [{ name: "Viceroyalty of the Río de la Plata", first: 1776, last: 1810, got: sq(0, 0, 10, 10) }];
  const lone = [{ claimant: "Viceroyalty of Peru", first: 1749, last: 1775, polys: sq(0, 0, 6, 10) }];
  const read = at(joinAtoms(lateAtoms({ polys: sq(0, 0, 10, 10), hits, areas: [], lone, ops, last: 1820 }), SAM_SEAM, 1820, join));
  assert.deepEqual(read(1749), [[null, 4], ["Viceroyalty of Peru", 6]]);
  assert.deepEqual(read(1775), [[null, 4], ["Viceroyalty of Peru", 6]]);
  assert.deepEqual(read(1776), [["Viceroyalty of the Río de la Plata", 10]]);
  assert.deepEqual(read(1811), [[null, 10]]);
});

test("pieces that follow one another with one claimant and one shape are joined", () => {
  const a = sq(0, 0, 5, 5), key = (polys) => JSON.stringify(boxOf(polys));
  const merged = mergeRuns([{ first: 1749, last: 1751, polys: a, claimant: "Colonial Brazil" }, { first: 1752, last: 1815, polys: sq(0, 0, 5, 5), claimant: "Colonial Brazil" }, { first: 1816, last: 1821, polys: a, claimant: "Kingdom of Brazil" },
    { first: 1822, last: 1861, polys: a, claimant: "Empire of Brazil" }, { first: 1862, last: 1885, polys: sq(0, 0, 4, 5), claimant: "Empire of Brazil" }], key);
  assert.deepEqual(merged.map((q) => [q.first, q.last, q.claimant]), [[1749, 1815, "Colonial Brazil"], [1816, 1821, "Kingdom of Brazil"], [1822, 1861, "Empire of Brazil"], [1862, 1885, "Empire of Brazil"]]);
});

test("the region: the continent with Darién, without the rest of Central America", () => {
  assert.ok(inSouthAmerica([-60, -10]) && inSouthAmerica([-77.0, 8.0]) && inSouthAmerica([-70, -50]));
  assert.ok(!inSouthAmerica([-80, 9]) && !inSouthAmerica([-90, 15]) && !inSouthAmerica([-60, 20]));
});

test("a piece of land with no people on it goes to the people whose land lies nearest its centre", () => {
  const piece = sq(-56, -24, -54, -22)[0];
  assert.deepEqual(ringCentre(piece), [-55, -23]);
  assert.equal(nearestShape(ringCentre(piece), [sq(-70, -10, -65, -5), sq(-54, -25, -50, -20), sq(-40, -5, -35, 0)]), 1);
  assert.equal(nearestShape([0, 0], []), -1);
  // A degree of longitude is shorter away from the equator: at 60° S the shape four degrees east is nearer than the one three north.
  assert.equal(nearestShape([0, -60], [sq(-1, -57, 1, -56), sq(4, -61, 5, -59)]), 1);
});

test("a zone of Brazil's side passes to Brazil from any other state but one that took it by arms, in its years, and the Guianas", () => {
  for (const name of BRAZIL_STATES) assert.deepEqual(transferYears(name, 1749, 1885), []);
  assert.deepEqual(transferYears("Viceroyalty of Peru", 1752, 1810), [[1752, 1810]]);
  assert.deepEqual(transferYears("Bolivia", 1825, 1885), [[1825, 1885]]);
  assert.deepEqual(transferYears("Paraguay", 1811, 1885), [[1811, 1864], [1868, 1885]]);
  assert.deepEqual(transferYears("Paraguay", 1865, 1865), []);
  assert.deepEqual(transferYears("Riograndense Republic", 1836, 1845), []);
  assert.deepEqual(transferYears("British Guiana", 1832, 1885), []);
  assert.deepEqual(transferYears("Peru", 1890, 1885), []);
});

test("the zones: years from 1749 to 1885, the five outposts, and the anchors where they should be", () => {
  let client;
  try { client = createRequire(import.meta.url)("topojson-client"); } catch { try { client = createRequire(resolve(process.env.NODE_MODULES || "", "x.js"))("topojson-client"); } catch { return; } }
  const polysOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const { zones, outposts, lone } = readSouthAmerica({ topo: JSON.parse(readFileSync(resolve(here, "south-america-zones.json"), "utf8")), client, rewind: (p) => p, polysOf });
  for (const z of zones) assert.ok(z.year >= SAM_SEAM && z.year <= SAM_TO, "a zone of " + z.year);
  assert.deepEqual(lone.map((l) => [l.claimant, l.first, l.last]), [["Viceroyalty of Peru", 1749, 1775]]);
  assert.deepEqual(outposts.map((o) => o.name).sort(), ["Camapuã", "Colonia del Sacramento", "Cuiabá", "Porto Real", "Vila Boa de Goiás"]);
  const inRing = (r, [x, y]) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
  const yearAt = (pt) => { for (const z of zones) for (const poly of z.polys) if (inRing(poly[0], pt) && !poly.slice(1).some((h) => inRing(h, pt))) return z.year; return null; };
  const want = { "Vila Boa de Goiás": [[-50.14, -15.93], 1749], "Cuiabá": [[-56.1, -15.6], 1749], "Vila Bela": [[-59.95, -15.0], 1752], "Corumbá": [[-57.65, -19.0], 1776], "Guarapuava": [[-51.46, -25.39], 1819],
    "São Borja": [[-56.0, -28.66], 1801], "Bagé": [[-54.1, -31.33], 1811], "Uberaba": [[-47.93, -19.75], 1811], "Manaus": [[-60.02, -3.1], 1755], "Lábrea": [[-64.8, -7.26], 1871],
    "Angostura": [[-63.55, 8.12], 1764], "Melo": [[-54.18, -32.37], 1795], "the upper Xingu": [[-53.5, -12.0], null], "the Purus's forest": [[-66.5, -5.0], null], "the west of São Paulo": [[-51.4, -22.1], null],
    "the Caquetá": [[-73.0, 0.5], null] };
  for (const [name, [pt, year]] of Object.entries(want)) assert.equal(yearAt(pt), year, name);
  // Each zone has a side, and the forts on Brazil's western line are Brazil's.
  const sideAt = (pt) => { for (const z of zones) for (const poly of z.polys) if (inRing(poly[0], pt) && !poly.slice(1).some((h) => inRing(h, pt))) return z.brazil; return null; };
  for (const [name, pt, year] of [["Vila Bela", [-59.95, -15.0], 1752], ["Corumbá", [-57.65, -19.0], 1776], ["Tabatinga", [-69.94, -4.25], 1767], ["São Gabriel da Cachoeira", [-67.09, -0.13], 1764], ["Boa Vista", [-60.67, 2.82], 1776],
    ["Campo Grande", [-54.62, -20.45], 1875]]) { assert.equal(yearAt(pt), year, name); assert.equal(sideAt(pt), true, name); }
  for (const pt of [[-63.55, 8.12], [-54.18, -32.37], [-60.74, -17.85]]) assert.equal(sideAt(pt), false);
});
