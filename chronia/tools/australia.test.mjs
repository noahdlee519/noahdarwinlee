// node --test chronia/tools/australia.test.mjs
// Australia's frontier of settlement (tools/australia.mjs and tools/australia-zones.json; Noah, 23 December 2026: "and australia
// next"): beyond it the nations of the sources keep their land, with the colony whose bounds they lie in as their claimant.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { COLONIES, NEVER, frontierAtoms, readFrontier, AUSTRALIA_FROM, AUSTRALIA_TO } from "./australia.mjs";
import { joinAtoms } from "./na-cessions.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const boxOf = (polys) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const sq = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const cut = (a, b) => { const A = boxOf(a), B = boxOf(b), x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), y1 = Math.min(A[3], B[3]); return x0 < x1 && y0 < y1 ? sq(x0, y0, x1, y1) : []; };
const widthOf = (polys) => polys.reduce((t, p) => { const b = boxOf([p]); return t + (b[2] - b[0]); }, 0);
const ops = { intersect: cut, boxHit }, join = { union: (list) => list.flat() };
// The atoms' colonies by year, as buildAustralia works them out (in force on 1 July).
const yearOn = (iso, after) => { const y = +iso.slice(0, 4); return after ? (iso.slice(5) <= "07-01" ? y : y + 1) : (iso.slice(5) >= "07-01" ? y : y - 1); };
const erasOf = (k) => COLONIES.filter((c) => c[4].includes(k)).map(([name, , from, to]) => [yearOn(from, true), yearOn(to, false), name]).filter(([a, b]) => a <= b).sort((x, y) => x[0] - y[0]);
const eras = Object.fromEntries(["WA", "NSW", "NTw", "QLDn", "SAe", "TAS", "VIC"].map((k) => [k, erasOf(k)]));
const lay = (cells, first = AUSTRALIA_FROM, last = AUSTRALIA_TO) => {
  const polys = sq(0, 0, 10, 10), atoms = frontierAtoms({ polys, box: boxOf(polys), first, last, cells: cells.map((c) => ({ ...c, box: boxOf(c.polys) })), eras, ops });
  const pieces = joinAtoms(atoms, first, last, join);
  return (y) => pieces.filter((p) => p.first <= y && y <= p.last).map((p) => [p.claimant, widthOf(p.polys)]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
};

test("a nation in New South Wales: claimed from 1788, and gone from each zone in the zone's year", () => {
  const at = lay([{ key: "NSW", year: 1827, polys: sq(0, 0, 4, 10) }, { key: "NSW", year: 1850, polys: sq(4, 0, 10, 10) }]);
  assert.deepEqual(at(1788), [["New South Wales", 10]]);
  assert.deepEqual(at(1826), [["New South Wales", 10]]);
  assert.deepEqual(at(1827), [["New South Wales", 6]]);
  assert.deepEqual(at(1849), [["New South Wales", 6]]);
  assert.deepEqual(at(1850), []);
});

test("a nation in the west has no claimant until the Swan River Colony, and keeps the land the frontier never reached", () => {
  const at = lay([{ key: "WA", year: 1829, polys: sq(0, 0, 2, 10) }, { key: "WA", year: NEVER, polys: sq(2, 0, 10, 10) }]);
  assert.deepEqual(at(1788), [[null, 10]]);
  assert.deepEqual(at(1828), [[null, 10]]);
  // Fremantle's possession of 2 May 1829: the colony claims all of it, and holds the Swan River.
  assert.deepEqual(at(1829), [["Swan River Colony", 8]]);
  assert.deepEqual(at(1831), [["Swan River Colony", 8]]);
  assert.deepEqual(at(1832), [["Western Australia", 8]]);
  assert.deepEqual(at(1885), [["Western Australia", 8]]);
});

test("the claimant changes with the colonies: the Top End under New South Wales, then South Australia from 1864", () => {
  const at = lay([{ key: "NTw", year: 1869, polys: sq(0, 0, 3, 10) }, { key: "NTw", year: NEVER, polys: sq(3, 0, 10, 10) }]);
  assert.deepEqual(at(1800), [[null, 10]]);
  assert.deepEqual(at(1826), [["New South Wales", 10]]);
  assert.deepEqual(at(1846), [["North Australia", 10]]);
  assert.deepEqual(at(1863), [["New South Wales", 10]]);
  assert.deepEqual(at(1864), [["South Australia", 10]]);
  assert.deepEqual(at(1869), [["South Australia", 7]]);
  assert.deepEqual(at(1885), [["South Australia", 7]]);
});

test("the zones: nine states and territories, years from 1788 to 1885 or never, and the anchors where they should be", () => {
  const require = createRequire(import.meta.url);
  let client;
  try { client = require("topojson-client"); } catch { try { client = createRequire(resolve(process.env.NODE_MODULES || "", "x.js"))("topojson-client"); } catch { return; } }
  const polysOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const zones = readFrontier({ topo: JSON.parse(readFileSync(resolve(here, "australia-zones.json"), "utf8")), client, rewind: (p) => p, polysOf });
  assert.equal(new Set(zones.map((z) => z.state)).size, 9);
  for (const z of zones) assert.ok(z.year === NEVER || (z.year >= AUSTRALIA_FROM && z.year <= AUSTRALIA_TO), z.state + " " + z.year);
  const inRing = (r, [x, y]) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
  const yearAt = (pt) => { for (const z of zones) for (const poly of z.polys) if (inRing(poly[0], pt) && !poly.slice(1).some((h) => inRing(h, pt))) return z.year; return null; };
  const want = { Sydney: [[151.0, -33.85], 1788], Bathurst: [[149.58, -33.42], 1827], Armidale: [[151.67, -30.51], 1839], Wilcannia: [[143.38, -31.56], 1866], Melbourne: [[144.96, -37.6], 1837],
    Hobart: [[147.3, -42.85], 1804], Brisbane: [[152.9, -27.47], 1825], Toowoomba: [[151.95, -27.56], 1843], Rockhampton: [[150.3, -23.4], 1854], Townsville: [[146.6, -19.4], 1860],
    Cooktown: [[145.1, -15.6], 1874], "Cape York": [[142.5, -12.5], NEVER], Adelaide: [[138.7, -34.9], 1837], Oodnadatta: [[135.4, -27.5], 1873], "the Great Victoria Desert": [[130.5, -28.5], NEVER],
    Perth: [[115.95, -31.95], 1829], Albany: [[117.9, -34.9], 1827], Roebourne: [[117.1, -20.9], 1866], Derby: [[124.2, -17.6], 1884], "the Gibson Desert": [[125.0, -24.5], NEVER],
    Darwin: [[131.0, -12.6], 1869], "Alice Springs": [[133.87, -23.7], 1873], "Arnhem Land": [[135.5, -12.8], NEVER], "the Tanami": [[130.5, -20.5], NEVER] };
  for (const [name, [pt, year]] of Object.entries(want)) assert.equal(yearAt(pt), year, name);
});
