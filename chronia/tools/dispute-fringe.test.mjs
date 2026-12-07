import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cutFringe, shareFringe, FRINGE } from "./dispute-fringe.mjs";
import { adoptLand } from "./adopt-land.mjs";

// polygon-clipping is the builder's own clipper, and is not in the repository: NODE_MODULES names the folder it is
// installed in (the one the builder is given), as for the tables' zone tests.
const modules = process.env.NODE_MODULES;
const clip = modules ? createRequire(modules + "/")("polygon-clipping") : null;
const need = (t) => { if (!clip) t.skip("set NODE_MODULES to a folder with polygon-clipping"); return !clip; };
const ops = () => ({ intersect: (a, b) => clip.intersection(a, b), subtract: (a, b) => clip.difference(a, b) });

const KM = 111.195, LAT = 46, KX = Math.cos((LAT * Math.PI) / 180);
// A rectangle from (x, y) km, w by h km, about latitude 46.
const rect = (x, y, w, h) => { const a = 33 + x / (KM * KX), b = LAT + y / KM, c = a + w / (KM * KX), d = b + h / KM; return [[[a, b], [c, b], [c, d], [a, d], [a, b]]]; };
const ringKm2 = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(s / 2) * KX * KM * KM; };
const km2 = (polys) => polys.reduce((t, p) => t + ringKm2(p[0]) - p.slice(1).reduce((u, h) => u + ringKm2(h), 0), 0);
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol * Math.max(1, b);

test("a small piece the region cuts off from the state goes to the region, and the rest stays", (t) => {
  if (need(t)) return;
  // The state: 100 by 100 km. The region: a band across it that reaches the foot in the middle, leaving the foot in two
  // pieces: 48 by 8 km (384 km²) on the left, which stays, and 48 by 2 km (96 km²) on the right, which goes.
  const state = [rect(0, 0, 100, 100)];
  const region = clip.union([rect(-10, 8, 60, 37)], [rect(50, 2, 60, 43)], [rect(48, -5, 4, 15)]);
  const { rest, fringe } = cutFringe(state, region, ops());
  assert.equal(fringe.length, 1);
  assert.ok(near(km2(fringe), 96), "the 96 km² foot on the right, got " + km2(fringe));
  assert.equal(rest.length, 2);
  assert.ok(near(km2(rest), 5500 + 384), "the land above the band and the wider foot, got " + km2(rest));
});

test("a piece of " + FRINGE.KM2 + " km² or more stays with the state", (t) => {
  if (need(t)) return;
  const { rest, fringe } = cutFringe([rect(0, 0, 100, 100)], [rect(-10, 4, 120, 40)], ops());
  assert.equal(fringe.length, 0);
  assert.equal(rest.length, 2); // the 400 km² foot, and the land above
});

test("land of the state the region never touches is left alone, however small", (t) => {
  if (need(t)) return;
  const island = rect(200, 0, 5, 5);
  const { rest, fringe } = cutFringe([rect(0, 0, 100, 100), island], [rect(-10, 5, 120, 40)], ops());
  assert.equal(fringe.length, 0);
  assert.ok(rest.includes(island), "the island is the same polygon as before");
});

test("an island the region only grazes stays with the state: a piece goes over only when smaller than what the region took of its body", (t) => {
  if (need(t)) return;
  // A 10 by 10 km island of the state, and a region whose edge laps 1 km onto it.
  const { rest, fringe } = cutFringe([rect(0, 0, 10, 10)], [rect(9, -5, 30, 20)], ops());
  assert.equal(fringe.length, 0);
  assert.ok(near(km2(rest), 90));
});

test("a body the region takes almost whole leaves only its rim, which goes to the region", (t) => {
  if (need(t)) return;
  // The state's peninsula, 50 by 30 km, as one source draws it, and the region as another does: 1 km short all round.
  const { rest, fringe } = cutFringe([rect(0, 0, 50, 30)], [rect(1, 1, 48, 28)], ops());
  assert.equal(rest.length, 0);
  assert.ok(near(km2(fringe), 50 * 30 - 48 * 28), "the rim, got " + km2(fringe));
});

test("a scrap under " + FRINGE.MIN_KM2 + " km² is dropped from both", (t) => {
  if (need(t)) return;
  // The band leaves a foot 20 m deep and 400 m long: 0.008 km².
  const { rest, fringe, dropped } = cutFringe([rect(0, 0, 0.4, 50)], [rect(-1, 0.02, 3, 20)], ops());
  assert.equal(fringe.length, 0);
  assert.equal(dropped, 1);
  assert.equal(rest.length, 1);
});

test("a region cut along its state's own units takes no fringe: the pieces stay, and only the scraps are dropped", (t) => {
  if (need(t)) return;
  // The Kinburn Peninsula's west is Mykolaiv Oblast's, and only Kherson Oblast joins it to the rest of Ukraine.
  const state = [rect(0, 0, 100, 100)];
  const region = clip.union([rect(-10, 8, 60, 37)], [rect(50, 2, 60, 43)], [rect(48, -5, 4, 15)], [rect(-1, 0.02, 1.4, 9)], [rect(0.4, -1, 0.2, 10)]);
  const { rest, fringe, dropped } = cutFringe(state, region, ops(), 0);
  assert.equal(fringe.length, 0);
  assert.equal(rest.length, 3); // the land above, and both feet
  assert.equal(dropped, 1); // 400 m by 20 m in the corner, which the last two rectangles part from the foot
});

test("when the overlap cannot be found, the body is still cut and nothing goes over", (t) => {
  if (need(t)) return;
  const { rest, fringe } = cutFringe([rect(0, 0, 50, 30)], [rect(1, 1, 48, 28)], { ...ops(), intersect: () => null });
  assert.equal(fringe.length, 0);
  assert.ok(near(km2(rest), 50 * 30 - 48 * 28));
});

// A piece of the fringe that lies in a province drawn as another disputed region (shareFringe).
// CShapes draws the whole Arabat Spit with the Crimea from 2014; its north is Kherson Oblast's.
const kherson = { name: "Kherson Oblast", first: 50, last: 100 };
const north = [[[1, 1], [2, 1], [2, 2], [1, 1]]], south = [[[5, 5], [6, 5], [6, 6], [5, 5]]];
const inKherson = (q) => (q === north ? "Kherson Oblast" : null);

test("a piece in a province drawn as another region goes to that region from the day it begins, and to the cutting region until then", () => {
  const parts = shareFringe({ first: 20, last: 100, polys: [north, south] }, inKherson, [kherson]);
  assert.deepEqual(parts, [
    { to: kherson, first: 50, last: 100, polys: [north] },
    { to: null, first: 20, last: 49, polys: [north] },
    { to: null, first: 20, last: 100, polys: [south] },
  ]);
});

test("a region that ends first gives the piece back, and one that never meets the fringe's days gets nothing", () => {
  const early = { name: "Kherson Oblast", first: 30, last: 40 }, late = { name: "Kherson Oblast", first: 200, last: 300 };
  assert.deepEqual(shareFringe({ first: 20, last: 100, polys: [north] }, inKherson, [early, late]), [
    { to: early, first: 30, last: 40, polys: [north] },
    { to: null, first: 20, last: 29, polys: [north] },
    { to: null, first: 41, last: 100, polys: [north] },
  ]);
});

test("with no province drawn as a region, the fringe goes whole to the cutting region", () => {
  assert.deepEqual(shareFringe({ first: 20, last: 100, polys: [north, south] }, () => null, [kherson]), [{ to: null, first: 20, last: 100, polys: [north, south] }]);
});

// Land no span covers, beside a disputed region drawn on Natural Earth's provinces (adopt-land.mjs).
const span = (name, polys, extra = {}) => ({ name, first: 0, last: 100, polys, ...extra });
const adopt = (list, land, region) => {
  const all = [[[[20, 40], [45, 40], [45, 50], [20, 50], [20, 40]]]];
  const { edits } = adoptLand({ list, land, clip, endDay: 100, units: [{ name: "Ukraine", region, polys: all, box: [20, 40, 45, 50] }], same: (unit, name) => unit === name, log: () => {} });
  return edits.map((e) => [e.base.name, e.first, e.last]);
};
// Ukraine's land 100 km deep, the oblast 17 km of shore below it, and an island 5 km off that shore: 5 km from the
// oblast and 22 km from Ukraine, which is within the 20 km by which Natural Earth's state has a piece over a nearer span.
const ukraine = () => span("Ukraine", [rect(0, 17, 100, 100)]);
const oblast = (extra = {}) => span("Kherson Oblast", [rect(0, 0, 100, 17)], { claims: ["Russia", "Ukraine"], status: 6, ...extra });
const shore = [rect(0, 0, 100, 117)], island = rect(40, -12, 8, 7);

test("an island in a province that is drawn as a disputed region goes to the region, not to the state Natural Earth gives the province to", (t) => {
  if (need(t)) return;
  assert.deepEqual(adopt([ukraine(), oblast()], [...shore, island], "Kherson Oblast"), [["Kherson Oblast", 0, 100]]);
});

test("without a region on its province, the island goes to Natural Earth's state as before", (t) => {
  if (need(t)) return;
  assert.deepEqual(adopt([ukraine(), oblast()], [...shore, island], null), [["Ukraine", 0, 100]]);
});

test("the island is the state's until the day the region begins", (t) => {
  if (need(t)) return;
  const before = span("Ukraine", [rect(0, 0, 100, 117)], { last: 49 }), after = { ...ukraine(), first: 50 };
  assert.deepEqual(adopt([before, after, oblast({ first: 50 })], [...shore, island], "Kherson Oblast"), [["Ukraine", 0, 49], ["Kherson Oblast", 50, 100]]);
});

test("a strip of the province's coast that touches the state and the region goes to the region", (t) => {
  if (need(t)) return;
  // A strip 2 km wide along the left of both: it touches Ukraine for 100 km and the oblast for 17, so Ukraine is the
  // nearer on average, and Natural Earth's state used to have it. Natural Earth's border between the two is not in
  // this sketch, so the whole strip is the province's.
  const strip = rect(-2, 0, 2, 40);
  assert.deepEqual(adopt([ukraine(), oblast()], [...shore, strip], "Kherson Oblast"), [["Kherson Oblast", 0, 100]]);
});

test("a region on another province gets nothing", (t) => {
  if (need(t)) return;
  assert.deepEqual(adopt([ukraine(), oblast()], [...shore, island], "Zaporizhzhia Oblast"), [["Ukraine", 0, 100]]);
});
