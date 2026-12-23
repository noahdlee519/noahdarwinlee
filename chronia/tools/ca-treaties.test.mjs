// node --test chronia/tools/ca-treaties.test.mjs
// Canada's treaties (tools/ca-treaties.json), the claims on the fur-trade territories, and the cutting of a nation's land by them
// (tools/ca-treaties.mjs, and layNation's "treaty" rule in tools/na-cessions.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { layNation } from "./na-cessions.mjs";
import { readTreaties, robinsonPolys, CA_CLAIMS, CA_CLAIMANTS, CA_HELD, TREATY_DATES, ADHESIONS, CAN_FROM, CAN_TO } from "./ca-treaties.mjs";

const here = dirname(fileURLToPath(import.meta.url)), path = resolve(here, "ca-treaties.json");
const boxOf = (polys) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
// Boxes stand in for shapes, as in na-cessions.test.mjs: the clips here run a box's full height.
const sq = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const cut = (a, b) => { if (!a.length || !b.length) return []; const A = boxOf(a), B = boxOf(b), x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), y1 = Math.min(A[3], B[3]); return x0 < x1 && y0 < y1 ? sq(x0, y0, x1, y1) : []; };
const less = (a, clips) => {
  if (!a.length) return a;
  let [x0, y0, x1, y1] = boxOf(a);
  for (const c of clips) {
    const C = boxOf(c);
    if (C[2] <= x0 || C[0] >= x1 || C[3] <= y0 || C[1] >= y1) continue;
    if (C[0] <= x0 && C[2] >= x1) return [];
    if (C[0] <= x0) x0 = C[2]; else if (C[2] >= x1) x1 = C[0]; else assert.fail("the test's subtraction cannot split a box");
  }
  return x0 < x1 ? sq(x0, y0, x1, y1) : [];
};
const ops = { boxOf, boxHit, intersect: cut, subtract: less, union: (list) => list.flat() };
const widthOf = (polys) => polys.reduce((t, p) => { const b = boxOf([p]); return t + (b[2] - b[0]); }, 0);
// The real outlines are read without cutting the adhesions away (the builder's own clip does that; the cut is checked in the build).
const read = () => readTreaties(path, CAN_TO, { boxOf, subtract: (a) => a });

test("the file holds the eleven outlines of treaties signed before 1886, with its source and licence", () => {
  const file = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(file.treaties.length, 11);
  assert.match(file.source, /Historic treaties/);
  assert.equal(file.licence, "Open Government Licence – Canada");
  for (const t of file.treaties) for (const poly of t.polys) for (const ring of poly) {
    assert.ok(ring.length >= 4 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1], t.id + " has an open ring");
    for (const [x, y] of ring) assert.ok(x > -128 && x < -74 && y > 41.5 && y < 60.1, t.id + " has a point outside Canada's treaty land: " + x + "," + y);
  }
  assert.equal(robinsonPolys(path).length, 2);
});

test("each numbered treaty counts from the 1 January after its signing, the Robinson treaties from 1851", () => {
  const by = new Map(read().map((t) => [t.n + "|" + t.d, t.from]));
  const year = (id) => by.get(id + "|" + TREATY_DATES[id]);
  assert.deepEqual(["HT07", "HT08", "HT09", "HT10", "PT0011a", "PT0012a", "HT13"].map(year), [1872, 1872, 1874, 1875, 1876, 1877, 1878]);
  assert.deepEqual(["HT05", "PT0002a"].map(year), [1851, 1851]);
  // The Southern Ontario Treaties are one outline for a hundred years of surrenders and are not used.
  assert.ok(!read().some((t) => t.n === "HT03"));
});

test("the Douglas purchases are dated by place: Victoria and Saanich, Nanaimo, and Fort Rupert", () => {
  const d = read().filter((t) => t.n === "HT06");
  assert.equal(d.length, 4);
  const at = (lat) => d.filter((t) => t.box[1] <= lat && lat <= t.box[3]).map((t) => t.from);
  assert.deepEqual(at(48.5), [1852]);
  assert.deepEqual(at(49.15), [1855]);
  assert.deepEqual([...new Set(at(50.7))], [1851]);
});

test("the areas come earliest first, and the hand-drawn districts are among them", () => {
  const areas = read();
  for (let i = 1; i < areas.length; i++) assert.ok(areas[i - 1].from <= areas[i].from);
  const held = new Map(areas.filter((t) => CA_HELD.some((h) => h.n === t.n)).map((t) => [t.n, t.from]));
  assert.deepEqual([held.get("assiniboia"), held.get("fraser"), held.get("cariboo")], [1841, 1859, 1866]);
  // Assiniboia is fifty miles about the forks of the Red and the Assiniboine.
  const a = areas.find((t) => t.n === "assiniboia").box;
  assert.ok(Math.abs((a[3] - a[1]) * 110.57 - 161) < 2 && Math.abs((a[2] - a[0]) * 111.32 * Math.cos((49.89 * Math.PI) / 180) - 161) < 2);
});

test("the cuts of the adhesions start and end on their treaties' outlines", () => {
  const file = JSON.parse(readFileSync(path, "utf8"));
  for (const [id, ring] of Object.entries(ADHESIONS)) {
    const pts = new Set(file.treaties.find((t) => t.id === id).polys.flat(2).map((p) => p.join(",")));
    assert.ok(pts.has(ring[0][0].join(",")), id + ": the cut's first point is not on the outline");
    assert.deepEqual(ring[0][0], ring[0][ring[0].length - 1]);
  }
  // Treaty 5's line of 1875 leaves the outline at Favourable Lake and meets it again on the Saskatchewan boundary.
  assert.ok(new Set(file.treaties.find((t) => t.id === "PT0011a").polys.flat(2).map((p) => p.join(","))).has("-101.797,54.388"));
});

test("the table of claims: every region's eras run in order without overlap, inside 1670 to 1885", () => {
  for (const [key, eras] of Object.entries(CA_CLAIMS)) {
    let last = CAN_FROM - 1;
    for (const [a, b, who, how] of eras) {
      assert.ok(a > last && b >= a && b <= CAN_TO, key + ": " + a + " to " + b);
      assert.equal(how, "treaty");
      assert.ok(CA_CLAIMANTS.has(who));
      last = b;
    }
  }
  assert.deepEqual(CA_CLAIMS["Rupert's Land"].map((e) => e[2]), ["Rupert's Land", "Canada"]);
});

test("a nation on the prairies: claimed by Rupert's Land from 1670, by Canada from 1871, and gone from a treaty's land in its year", () => {
  // The nation's land runs from x = 0 to 10; a treaty of 1874 takes x = 0 to 4 and one of 1877 takes x = 2 to 7 (they overlap).
  const cess = [{ n: "a", from: 1875, polys: sq(0, 0, 4, 10), box: [0, 0, 4, 10] }, { n: "b", from: 1878, polys: sq(2, 0, 7, 10), box: [2, 0, 7, 10] }];
  const pieces = layNation({ name: "Cree", parts: [{ key: "Rupert's Land", polys: sq(0, 0, 10, 10) }], rest: [], first: 1600, last: 1885, cess, mexico: () => "", ops, claims: CA_CLAIMS });
  const at = (y) => pieces.filter((p) => p.first <= y && y <= p.last).map((p) => [p.claimant, widthOf(p.polys)]);
  assert.deepEqual(at(1650), [[null, 10]]);
  assert.deepEqual(at(1670), [["Rupert's Land", 10]]);
  assert.deepEqual(at(1870), [["Rupert's Land", 10]]);
  assert.deepEqual(at(1871), [["Canada", 10]]);
  assert.deepEqual(at(1874), [["Canada", 10]]);
  assert.deepEqual(at(1875), [["Canada", 6]]);
  // The overlap went with the earlier treaty; the later one takes only what was left of its land.
  assert.deepEqual(at(1877), [["Canada", 6]]);
  assert.deepEqual(at(1878), [["Canada", 3]]);
  assert.deepEqual(at(1885), [["Canada", 3]]);
});

test("a district in force before the era begins is the claimant's from the era's first year (Assiniboia under Canada)", () => {
  const cess = [{ n: "assiniboia", from: 1841, polys: sq(0, 0, 2, 10), box: [0, 0, 2, 10] }];
  const pieces = layNation({ name: "Ojibwe", parts: [{ key: "Rupert's Land", polys: sq(0, 0, 10, 10) }], rest: [], first: 1800, last: 1885, cess, mexico: () => "", ops, claims: CA_CLAIMS });
  const at = (y) => pieces.filter((p) => p.first <= y && y <= p.last).map((p) => [p.claimant, widthOf(p.polys)]);
  assert.deepEqual(at(1840), [["Rupert's Land", 10]]);
  assert.deepEqual(at(1841), [["Rupert's Land", 8]]);
  assert.deepEqual(at(1880), [["Canada", 8]]);
});

test("land in no era is the nation's with no claim, and a nation outside the regions is not touched", () => {
  const pieces = layNation({ name: "Dene", parts: [{ key: "North-West", polys: sq(0, 0, 10, 10) }], rest: sq(20, 0, 30, 10), first: 1700, last: 1885, cess: [], mexico: () => "", ops, claims: CA_CLAIMS });
  const at = (y) => pieces.filter((p) => p.first <= y && y <= p.last).map((p) => [p.claimant, widthOf(p.polys)]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  assert.deepEqual(at(1800), [[null, 20]]);
  assert.deepEqual(at(1821), [["North-Western Territory", 10], [null, 10]]);
  assert.deepEqual(at(1871), [["Canada", 10], [null, 10]]);
  assert.equal(layNation({ name: "Innu", parts: [{ key: "Labrador", polys: sq(0, 0, 10, 10) }], rest: [], first: 1700, last: 1885, cess: [], mexico: () => "", ops, claims: CA_CLAIMS }), null);
});
