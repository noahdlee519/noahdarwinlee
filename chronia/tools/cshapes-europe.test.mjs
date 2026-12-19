import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { europeFromCShapes, statesOfDay } from "./cshapes-europe.mjs";

// The seam of 1 January 1886 across Europe: the options of europeFromCShapes that it uses (sov, near, thin, wide, round), and
// statesOfDay. polygon-clipping is the builder's own clipper, and is not in the repository: NODE_MODULES names the folder
// it is installed in, as for the other tests that clip.
const modules = process.env.NODE_MODULES;
const clip = modules ? createRequire(modules + "/")("polygon-clipping") : null;
const need = (t) => { if (!clip) t.skip("set NODE_MODULES to a folder with polygon-clipping"); return !clip; };

const KM = 111.195;
const planar = (ring) => { let a = 0; for (let i = 0; i + 1 < ring.length; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return a / 2; };
const ringKm2 = (ring) => Math.abs(planar(ring)) * Math.cos((ring.reduce((t, p) => t + p[1], 0) / ring.length * Math.PI) / 180) * KM ** 2;
const polyKm2 = (poly) => Math.max(0, ringKm2(poly[0]) - poly.slice(1).reduce((t, r) => t + ringKm2(r), 0));
const km2Of = (polys) => polys.reduce((t, q) => t + polyKm2(q), 0);
const boxOf = (polys) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const poly of polys) for (const p of poly[0]) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const rewind = (polys) => polys.map((poly) => poly.map((ring, k) => ((planar(ring) > 0) === (k === 0) ? ring.slice().reverse() : ring)));
const tryClip = (op, a, ...bs) => { try { return op(a, ...bs); } catch (e) { return null; } };
const withBox = (s) => ({ ...s, box: boxOf(s.polys) });
const helpers = () => ({ clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: () => {} });
const rect = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
const area = (list, name, year) => list.filter((s) => s.name === name && s.first <= year && s.last >= year).reduce((t, s) => t + km2Of(s.polys), 0);
const has = (list, name, year, pt) => list.some((s) => s.name === name && s.first <= year && s.last >= year && clip.intersection(s.polys, [rect(pt[0] - 1e-4, pt[1] - 1e-4, pt[0] + 1e-4, pt[1] + 1e-4)]).length > 0);

// The map of 1886: West holds the land west of 10° E and East the land east of it, from 45° to 47° N.
const day1886 = () => [{ name: "West of 1886", polys: [rect(8, 45, 10, 47)] }, { name: "East of 1886", polys: [rect(10, 45, 12, 47)] }];
// The table before 1886 draws the same border a little off it, as two drawings of one line do, crossing it: north of 46° N at
// 10.02° E (a strip about 1.5 km wide that the west holds), and south of it at 9.98° E (a strip the east holds). Until 1860 the
// western state also held a block east of the line (10.1° to 10.6° E between 45.5° and 45.9° N, about 1,700 km²).
const westLand = () => rewind(clip.union([rect(8, 45, 9.98, 46)], [rect(8, 46, 10.02, 47)])), eastLand = () => rewind(clip.union([rect(9.98, 45, 12, 46)], [rect(10.02, 46, 12, 47)]));
const BLOCK = rect(10.1, 45.5, 10.6, 45.9);
const table = () => [
  withBox({ name: "Old West", first: 1800, last: 1860, src: "napoleonic", polys: westLand().concat([BLOCK]) }),
  withBox({ name: "Old East", first: 1800, last: 1860, src: "napoleonic", polys: rewind(clip.difference(eastLand(), [BLOCK])) }),
  withBox({ name: "West", first: 1861, last: 1885, src: "napoleonic", polys: westLand() }),
  withBox({ name: "East", first: 1861, last: 1885, src: "napoleonic", polys: eastLand() })
];
const run = (o = {}) => {
  const h = helpers(), day = statesOfDay(day1886(), [0, 40, 20, 50], h);
  return { day, list: europeFromCShapes(table(), day.features(1648, 1885), h, { from: 1648, to: 1885, sov: (s) => day.sov(s), near: (s, c) => day.near(s, c), round: true, keep: new Set(), refuse: () => false, stay: [], pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, thin: { km2: 40, widthKm: 4 }, tag: "csl", label: "test", ...o }) };
};

test("each span is measured against the state of the day that holds most of its land, whatever its name", (t) => {
  if (need(t)) return;
  const h = helpers(), day = statesOfDay(day1886(), [0, 40, 20, 50], h), [oldWest, oldEast, west, east] = table();
  const code = Object.fromEntries(day.states.map((s) => [s.name, s.code]));
  assert.equal(day.sov(oldWest), code["West of 1886"]);
  assert.equal(day.sov(oldEast), code["East of 1886"]);
  assert.equal(day.sov(west), code["West of 1886"]);
  assert.equal(day.sov(east), code["East of 1886"]);
  // Each lies near the other's land, and a span far from the border does not.
  assert.equal(day.near(west, code["East of 1886"]), true);
  assert.equal(day.near(withBox({ polys: [rect(8.1, 45.1, 8.3, 45.3)] }), code["East of 1886"]), false);
  // A span outside the box, or mostly on land no state of the day holds, belongs to none.
  assert.equal(day.sov(withBox({ polys: [rect(30, 45, 31, 46)] })), null);
  assert.equal(day.sov(withBox({ polys: [rect(8, 47, 10, 49.5)] })), null);
  // One smaller than a cell is read at its middle.
  assert.equal(day.sov(withBox({ polys: [rect(11.01, 46.01, 11.03, 46.03)] })), code["East of 1886"]);
});

test("the strip between two drawings of one border moves to the line of 1886, in every year", (t) => {
  if (need(t)) return;
  const { list } = run();
  for (const year of [1800, 1860, 1861, 1885]) {
    const w = year <= 1860 ? "Old West" : "West", e = year <= 1860 ? "Old East" : "East";
    assert.equal(has(list, w, year, [10.01, 46.5]), false, w + " no longer holds the northern strip in " + year);
    assert.equal(has(list, e, year, [10.01, 46.5]), true, e + " holds the northern strip in " + year);
    assert.equal(has(list, e, year, [9.99, 45.2]), false, e + " no longer holds the southern strip in " + year);
    assert.equal(has(list, w, year, [9.99, 45.2]), true, w + " holds the southern strip in " + year);
  }
  // From 1861 the two are exactly the states of 1886.
  assert.ok(Math.abs(area(list, "West", 1885) - km2Of([rect(8, 45, 10, 47)])) < 1);
  assert.ok(Math.abs(area(list, "East", 1885) - km2Of([rect(10, 45, 12, 47)])) < 1);
  assert.ok(list.filter((s) => s.name === "West").every((s) => s.cse === "csl"));
  // No land is lost or drawn twice.
  for (const year of [1800, 1885]) assert.ok(Math.abs(list.filter((s) => s.first <= year && s.last >= year).reduce((t, s) => t + km2Of(s.polys), 0) - km2Of([rect(8, 45, 12, 47)])) < 1);
});

test("land a border really crossed stays, though the strip beside it moves", (t) => {
  if (need(t)) return;
  const { list } = run();
  // The block east of the line was the western state's until 1860: about 1,700 km², 40 km wide.
  assert.equal(has(list, "Old West", 1850, [10.3, 45.75]), true);
  assert.equal(has(list, "Old East", 1850, [10.3, 45.75]), false);
  assert.ok(Math.abs(area(list, "Old West", 1850) - km2Of([rect(8, 45, 10, 47)]) - km2Of([BLOCK])) < 1);
});

test("a strip joined to such land is one piece with it, and stays until the land changes hands", (t) => {
  if (need(t)) return;
  // The block here touches the western state along the table's line, with the strip beside it: the strip as far as the next
  // crossing of the two lines (here, the whole northern strip) is part of the same piece, too large to be a strip.
  const joined = rect(10.02, 46.2, 10.5, 46.6), h = helpers(), day = statesOfDay(day1886(), [0, 40, 20, 50], h);
  const spans = [
    withBox({ name: "Old West", first: 1800, last: 1860, src: "napoleonic", polys: rewind(clip.union(westLand(), [joined])) }),
    withBox({ name: "Old East", first: 1800, last: 1860, src: "napoleonic", polys: rewind(clip.difference(eastLand(), [joined])) }),
    withBox({ name: "West", first: 1861, last: 1885, src: "napoleonic", polys: westLand() }),
    withBox({ name: "East", first: 1861, last: 1885, src: "napoleonic", polys: eastLand() })
  ];
  const list = europeFromCShapes(spans, day.features(1648, 1885), h, { from: 1648, to: 1885, sov: (s) => day.sov(s), round: true, keep: new Set(), refuse: () => false, stay: [], pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, thin: { km2: 40, widthKm: 4 }, tag: "csl", label: "test" });
  assert.equal(has(list, "Old West", 1850, [10.01, 46.9]), true);
  assert.equal(has(list, "West", 1861, [10.01, 46.9]), false);
  assert.equal(has(list, "Old East", 1850, [9.99, 45.2]), false, "the southern strip, apart from it, still moves");
});

test("where the table's own line is the one in error, a piece of any size moves, in the years given", (t) => {
  if (need(t)) return;
  const { list } = run({ wide: [[10, 45.4, 10.7, 46.0, 1840, 1860]] });
  assert.equal(has(list, "Old West", 1839, [10.3, 45.75]), true, "the block stays before the years given");
  assert.equal(has(list, "Old West", 1840, [10.3, 45.75]), false, "and moves from their first");
  assert.equal(has(list, "Old East", 1860, [10.3, 45.75]), true);
  // A box elsewhere changes nothing.
  assert.equal(has(run({ wide: [[11, 45.4, 11.6, 46.0, 1840, 1860]] }).list, "Old West", 1850, [10.3, 45.75]), true);
});

test("a span that is no state's, by the caller's word, is left alone and takes nothing", (t) => {
  if (need(t)) return;
  const h = helpers(), day = statesOfDay(day1886(), [0, 40, 20, 50], h);
  const list = europeFromCShapes(table().map((s) => (s.name === "East" ? { ...s, src: "other" } : s)), day.features(1648, 1885), h, { from: 1648, to: 1885, sov: (s) => (s.src === "napoleonic" ? day.sov(s) : null), round: true, keep: new Set(), refuse: () => false, stay: [], pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, thin: { km2: 40, widthKm: 4 }, tag: "csl", label: "test" });
  // West's strip has no span of the other state to join, so it stays where it was, and East gives nothing up.
  assert.equal(has(list, "West", 1870, [10.01, 46.5]), true);
  assert.ok(Math.abs(area(list, "East", 1870) - km2Of(eastLand())) < 1);
});

test("without the new options the step works as before: only pieces at least as large and as wide as its floor move", (t) => {
  if (need(t)) return;
  const h = helpers();
  const feats = [["West", 1, rect(8, 45, 10, 47)], ["East", 2, rect(10, 45, 12, 47)]].map(([name, id, poly]) => ({ properties: { Id: id, Holder: id, Name: name, From: 1816, To: 1885, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: [poly] } }));
  const list = europeFromCShapes(table(), feats, h, { from: 1816, to: 1885, holder: { "Old West": 1, "West": 1, "Old East": 2, "East": 2 }, keep: new Set(), refuse: () => false, stay: [], pieceKm2: 40, widthKm: 3, minKm2: 0, protect: 2, tag: "cse", label: "test" });
  // The strips, 1.5 km wide, stay; the block, which the dataset gives the east, moves from 1816.
  assert.equal(has(list, "West", 1870, [10.01, 46.5]), true);
  assert.equal(has(list, "East", 1870, [9.99, 45.2]), true);
  assert.equal(has(list, "Old West", 1815, [10.3, 45.75]), true);
  assert.equal(has(list, "Old West", 1816, [10.3, 45.75]), false);
});

test("pairs: the years in which two states' spans lie on the line of 1886, and those in which land stayed across it", (t) => {
  if (need(t)) return;
  const pairs = new Map(), beside = new Set(), { day } = run({ pairs, beside });
  // The four spans of the table: the old west and the old east adjoin (0 and 1), and so do the west and the east (2 and 3).
  assert.deepEqual([...beside].sort(), ["0|1", "2|3"]);
  const code = Object.fromEntries(day.states.map((s) => [s.name, s.code])), a = code["West of 1886"], b = code["East of 1886"];
  const pair = pairs.get(a < b ? a + "|" + b : b + "|" + a);
  assert.ok(pair, "the two states were measured against each other");
  // Every year of the table was measured; until 1860 the block lay across the line, and from 1861 nothing did.
  for (const y of [1800, 1860, 1861, 1885]) assert.equal(pair.seen.has(y), true, "seen in " + y);
  assert.equal(pair.off.has(1800), true);
  assert.equal(pair.off.has(1860), true);
  assert.equal(pair.off.has(1861), false);
  assert.equal(pair.off.has(1885), false);
});

test("edges: a strip against the middle of a neighbour's long straight edge moves only when the edge's own points count", (t) => {
  if (need(t)) return;
  // The west holds a strip two hundredths of a degree wide east of the line, from 45.4° to 45.6° N. The east's outline beside it
  // is one straight edge from 45° to 47° N, with vertices at its corners only, half a degree and more from the strip.
  const strip = rect(10, 45.4, 10.02, 45.6), h = helpers(), day = statesOfDay(day1886(), [0, 40, 20, 50], h);
  const table = () => [
    withBox({ name: "West", first: 1861, last: 1885, src: "napoleonic", polys: rewind(clip.union([rect(8, 45, 10, 47)], [strip])) }),
    withBox({ name: "East", first: 1861, last: 1885, src: "napoleonic", polys: [rect(10.02, 45, 12, 47)] })
  ];
  const opt = (edges) => ({ from: 1648, to: 1885, sov: (s) => day.sov(s), near: (s, c) => day.near(s, c), round: true, keep: new Set(), refuse: () => false, stay: [], pieceKm2: 0.01, widthKm: 0, minKm2: 0, protect: 2, thin: { km2: 40, widthKm: 4 }, tag: "csl", label: "test", edges });
  const without = europeFromCShapes(table(), day.features(1648, 1885), h, opt(false)), withEdges = europeFromCShapes(table(), day.features(1648, 1885), h, opt(true));
  assert.equal(has(without, "West", 1870, [10.01, 45.5]), true, "left with the west when only vertices count");
  assert.equal(has(withEdges, "East", 1870, [10.01, 45.5]), true, "moved to the east when its edges count");
  assert.equal(has(withEdges, "West", 1870, [10.01, 45.5]), false);
});
