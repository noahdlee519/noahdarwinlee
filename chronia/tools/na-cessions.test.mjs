// node --test chronia/tools/na-cessions.test.mjs
// The reading of Royce's cessions (tools/na-cessions.json) and the cutting of a nation's land by them (tools/na-cessions.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { controlYear, readCessions, layNation, royceNations, ROYCE_NATIONS, REGION_CLAIMS, HELD_LATER } from "./na-cessions.mjs";
import * as NA from "./na-nations.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const boxOf = (polys) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
// Boxes stand in for shapes: [x0, y0, x1, y1] as one polygon, and the operations on lists of such boxes that never need a real clip here.
const sq = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const cut = (a, b) => { const A = boxOf(a), B = boxOf(b), x0 = Math.max(A[0], B[0]), y0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), y1 = Math.min(A[3], B[3]); return x0 < x1 && y0 < y1 ? sq(x0, y0, x1, y1) : []; };
// A box less boxes, where what is left is a box or nothing (the clips run the box's full height): enough for the cases below.
const less = (a, clips) => {
  if (!a.length) return a;
  let [x0, y0, x1, y1] = boxOf(a);
  for (const c of clips) {
    const C = boxOf(c);
    if (C[2] <= x0 || C[0] >= x1 || C[3] <= y0 || C[1] >= y1) continue;
    assert.ok(C[1] <= y0 && C[3] >= y1, "the test's subtraction takes full-height boxes only");
    if (C[0] <= x0 && C[2] >= x1) return [];
    if (C[0] <= x0) x0 = C[2]; else if (C[2] >= x1) x1 = C[0]; else assert.fail("the test's subtraction cannot split a box");
  }
  return x0 < x1 ? sq(x0, y0, x1, y1) : [];
};
const ops = { boxOf, boxHit, intersect: cut, subtract: less, union: (list) => list.flat() };
const areaOf = (polys) => polys.reduce((t, p) => { const b = boxOf([p]); return t + (b[2] - b[0]) * (b[3] - b[1]); }, 0);

test("a cession counts from the first 1 July it is in force", () => {
  assert.equal(controlYear("1795-08-03"), 1796); // Greenville
  assert.equal(controlYear("1804-06-30"), 1804);
  assert.equal(controlYear("1804-07-01"), 1804);
  assert.equal(controlYear("1804-07-02"), 1805);
  assert.equal(controlYear("1868-04-29"), 1868); // Fort Laramie
});

test("Royce's table: 717 areas from 1784, the latest first, none counted from after 1886", () => {
  const cess = readCessions(resolve(here, "na-cessions.json"), 1885, boxOf);
  assert.equal(cess.length, 717);
  assert.ok(cess.every((c, i) => !i || cess[i - 1].from >= c.from));
  assert.equal(cess[cess.length - 1].from, 1785); // the Six Nations at Fort Stanwix, 22 October 1784
  assert.equal(Math.max(...cess.map((c) => c.from)), 1886);
  const by = (n) => cess.find((c) => c.n === n);
  assert.equal(by("11").from, 1796); // the Treaty of Greenville, 3 August 1795
  assert.equal(by("50").from, 1816); // the Sauk and Fox: 1804, and again on 13 May 1816
  assert.equal(by("123").from, 1825); // the Osage, 2 June 1825
  assert.equal(by("688").from, 1886); // the eastern Apache, 1 October 1886: the nation's to the end of 1885
  assert.ok(cess.every((c) => c.polys.length && c.box[0] >= -125 && c.box[2] <= -66 && c.box[1] >= 24 && c.box[3] <= 49.5));
});

const lay = (o) => (layNation({ rest: [], mexico: (y) => (y <= 1823 ? "First Mexican Empire" : y <= 1835 ? "Federated Republic of Mexico" : "Centralist Mexico"), ops, ...o }) || []).map((g) => [g.first, g.last, areaOf(g.polys), g.claimant]);
const cessOf = (list) => list.map(([from, polys]) => ({ from, polys, box: boxOf(polys) })).sort((a, b) => b.from - a.from);

test("the table of claims: every region's entries are in order, do not overlap, and are of a known kind", () => {
  for (const [key, eras] of Object.entries(REGION_CLAIMS)) {
    eras.forEach(([a, b, who, how], i) => {
      assert.ok(a <= b, key);
      assert.ok(how === "tag" || how === "cede", key);
      assert.ok(who === null || typeof who === "string", key);
      if (i) assert.ok(eras[i - 1][1] < a, key + ": " + eras[i - 1][1] + " and " + a);
      if (how === "cede") assert.equal(who, "United States", key);
    });
    assert.equal(eras[eras.length - 1][3], "cede", key);
  }
});

test("under the United States a nation's land is claimed, stretch by stretch, where it is not yet ceded", () => {
  // A nation ten wide in the Louisiana Purchase, drawn 1790 to 1885; its west half is ceded in 1825, a strip of its east in 1851, and
  // its far east never. Spain's Louisiana claims all of it to 1803.
  const got = lay({ parts: [{ key: "Louisiana Purchase", polys: sq(0, 0, 10, 4) }], first: 1790, last: 1885, cess: cessOf([[1851, sq(5, 0, 8, 4)], [1825, sq(-2, 0, 5, 6)]]) });
  assert.deepEqual(got, [[1790, 1803, 40, "Spanish Louisiana"], [1804, 1824, 32, "United States"], [1825, 1850, 12, "United States"]]);
});

test("land ceded before the claim's first year, and land in no area, is the United States' from that year", () => {
  const cess = cessOf([[1800, sq(0, 0, 5, 4)]]);
  assert.deepEqual(lay({ parts: [{ key: "Louisiana Purchase", polys: sq(0, 0, 10, 4) }], first: 1804, last: 1885, cess }), []);
  assert.deepEqual(lay({ parts: [{ key: "Treaty of Paris", polys: sq(0, 0, 10, 4) }], first: 1790, last: 1885, cess }), [[1790, 1799, 20, "United States"]]);
});

test("the years before a region's first claim are the nation's, with no claim, and so is its land abroad in every year", () => {
  const got = lay({ parts: [{ key: "Treaty of Paris", polys: sq(0, 0, 10, 4) }], rest: sq(0, 4, 10, 6), first: 1750, last: 1790, cess: cessOf([[1795, sq(0, 0, 10, 4)]]) });
  assert.deepEqual(got, [[1750, 1763, 60, null], [1764, 1790, 20, null], [1764, 1783, 40, "Kingdom of Great Britain"], [1784, 1790, 40, "United States"]]);
});

test("Mexico's name changes within its claim, and Texas has its republic's", () => {
  const got = lay({ parts: [{ key: "Texas", polys: sq(0, 0, 10, 4) }], first: 1815, last: 1850, cess: cessOf([[1866, sq(0, 0, 4, 4)]]) });
  assert.deepEqual(got, [[1815, 1821, 40, "Spanish Empire"], [1822, 1823, 40, "First Mexican Empire"], [1824, 1835, 40, "Federated Republic of Mexico"], [1836, 1845, 40, "Republic of Texas"], [1846, 1850, 16, "United States"]]);
});

test("the Oregon Country's nations keep their land with no claim, then the United States claims it", () => {
  const got = lay({ parts: [{ key: "Oregon", polys: sq(0, 0, 10, 4) }], first: 1800, last: 1860, cess: cessOf([[1856, sq(0, 0, 10, 4)]]) });
  assert.deepEqual(got, [[1800, 1845, 40, null], [1846, 1855, 40, "United States"]]);
});

test("pieces too small to draw are left out", () => {
  const keep = (polys) => polys.filter((p) => areaOf([p]) >= 10);
  const got = layNation({ parts: [{ key: "Louisiana Purchase", polys: sq(0, 0, 10, 4) }], rest: [], first: 1804, last: 1885, cess: cessOf([[1851, sq(9, 0, 10, 4)], [1825, sq(0, 0, 5, 4)]]), mexico: () => "", ops, keep });
  assert.deepEqual(got.map((g) => [g.first, g.last, areaOf(g.polys)]), [[1804, 1824, 20]]);
});

test("a span no claim touches is left alone", () => {
  assert.equal(layNation({ parts: [{ key: "Alaska", polys: sq(0, 0, 10, 4) }], rest: [], first: 1700, last: 1800, cess: [], mexico: () => "", ops }), null);
  assert.equal(layNation({ parts: [], rest: sq(0, 0, 1, 1), first: 1700, last: 1885, cess: [], mexico: () => "", ops }), null);
});

test("Royce's tribes are read as the atlas's nations, and every nation they are read as is one the atlas draws", () => {
  assert.deepEqual([...royceNations("Great and Little Osage")], ["Osage"]);
  assert.deepEqual([...royceNations("Chippewa of the Mississippi and Lake Superior; Ottawa of Michigan; Potawatomi")], ["Ojibwe", "Odawa", "Potawatomi"]);
  assert.deepEqual([...royceNations("Sioux (Wahpeton and Sisseton Bands)")].sort(), ["Dakota", "Lakota", "Yankton", "Yanktonai"]);
  assert.deepEqual([...royceNations("Sauk and Fox; Iowa")].sort(), ["Ioway", "Meskwaki"]);
  assert.deepEqual([...royceNations("Ko-ya-te; New-chow-we; Pal-wis-ha")], []);
  const drawn = new Set([...NA.NATIONS.map((n) => n.name), ...NA.SAME, ...Object.values(NA.CROSSWALK).filter(Boolean)]);
  for (const [, names] of ROYCE_NATIONS) for (const n of names) assert.ok(drawn.has(n), n + " is not a nation of tools/na-nations.mjs");
  // Most of the land Royce maps is read: the areas with no nation the atlas draws are small.
  const cess = readCessions(resolve(here, "na-cessions.json"), 1885, boxOf);
  const size = (c) => c.polys.reduce((t, p) => { const b = boxOf([p]); return t + (b[2] - b[0]) * (b[3] - b[1]); }, 0);
  const all = cess.reduce((t, c) => t + size(c), 0), unread = cess.filter((c) => !c.names.size);
  assert.ok(unread.reduce((t, c) => t + size(c), 0) < 0.12 * all, unread.length + " areas with no nation: " + unread.slice(0, 12).map((c) => c.n + " " + c.tribes.slice(0, 30)).join(" | "));
});

test("a nation's own cession ends its hold; on land only others ceded it stays until the last of their first dates", () => {
  // The Kaw cede all of it in 1825; a reserve for the Lenape is made on its west end in 1829 and given up in 1854; a corner is in an
  // area of 1869 that names no nation the atlas draws.
  const cess = [{ from: 1855, from0: 1830, polys: sq(0, 0, 4, 4), names: new Set(["Lenape"]) }, { from: 1826, from0: 1826, polys: sq(0, 0, 10, 4), names: new Set(["Kaw"]) }, { from: 1870, from0: 1870, polys: sq(8, 0, 10, 4), names: new Set() }].map((c) => ({ ...c, box: boxOf(c.polys) })).sort((a, b) => b.from - a.from);
  // The land held in a year: the boxes of the piece in force, joined and sorted (the test's union keeps boxes that lie over one another).
  const held = (name, y) => { const g = (layNation({ name, parts: [{ key: "Louisiana Purchase", polys: sq(0, 0, 10, 4) }], rest: [], first: 1804, last: 1885, cess, mexico: () => "", ops }) || []).filter((p) => p.first <= y && y <= p.last); assert.ok(g.every((p) => p.claimant === "United States")); const xs = new Set(); for (const p of g) for (const q of p.polys) { const b = boxOf([q]); for (let x = b[0]; x < b[2]; x++) xs.add(x); } return [...xs].sort((a, b) => a - b).join(","); };
  const all = "0,1,2,3,4,5,6,7,8,9", corner = "8,9", reserve = "0,1,2,3";
  // The Kaw: all of it to 1825, and no longer in the reserve made for another; the unnamed corner to 1869.
  assert.equal(held("Kaw", 1825), all); assert.equal(held("Kaw", 1826), corner); assert.equal(held("Kaw", 1869), corner); assert.equal(held("Kaw", 1870), "");
  // The Lenape, were the atlas to draw them there: the reserve to 1854; the rest to the Kaw's cession, though it does not name them.
  assert.equal(held("Lenape", 1825), all); assert.equal(held("Lenape", 1826), reserve + "," + corner); assert.equal(held("Lenape", 1854), reserve + "," + corner); assert.equal(held("Lenape", 1855), corner);
  // A third nation on the same land: to the Kaw's cession (1825), and where the reserve was then made, to its first date (1829), not
  // its last; the corner to 1869.
  assert.equal(held("Pawnee", 1825), all); assert.equal(held("Pawnee", 1826), reserve + "," + corner); assert.equal(held("Pawnee", 1829), reserve + "," + corner); assert.equal(held("Pawnee", 1830), corner); assert.equal(held("Pawnee", 1870), "");
});

// Noah, 23 December 2026: "please work on applying the next regions" (the survey's second: Texas's last years). Royce ends the
// Comanche's title on the Llano Estacado in 1865 and 1867; they held it until the Red River War.
test("the Llano Estacado is the Comanche's and the Kiowa's to the end of 1874, whatever Royce's areas under it say", () => {
  const cess = readCessions(resolve(here, "na-cessions.json"), 1885, boxOf, HELD_LATER);
  assert.equal(cess.length, 718);
  const llano = cess.find((c) => c.n === "llano");
  assert.equal(llano.from, 1875); // in force on 1 July 1875: Quanah Parker came in on 2 June
  assert.deepEqual([...llano.names].sort(), ["Comanche", "Kiowa"]);
  // On a piece of the Staked Plains inside Royce's area 478 (ceded in 1865, so the United States' from 1866 without the ring):
  const land = sq(-102.5, 33, -101, 34.5);
  const years = (name, list) => (layNation({ name, parts: [{ key: "Texas", polys: land }], rest: [], first: 1846, last: 1885, cess: list.filter((c) => c.n === "478" || c.n === "llano").map((c) => ({ ...c, polys: sq(-103.04, 32, -100, 36.5), box: [-103.04, 32, -100, 36.5] })), mexico: () => "", ops }) || []).map((g) => [g.first, g.last, g.claimant]);
  // (The test's union keeps boxes that lie over one another, so the years come in two pieces here; the builder joins them.)
  assert.deepEqual(years("Comanche", cess), [[1846, 1865, "United States"], [1866, 1874, "United States"]]);
  assert.deepEqual(years("Comanche", cess.filter((c) => c.n !== "llano")), [[1846, 1865, "United States"]]);
});
