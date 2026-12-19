import test from "node:test";
import assert from "node:assert/strict";
import { linesOf1886, arcLengths, ownArcs, yearsOnLine, LINE_SHARE } from "./line-borders.mjs";

// The borders on the line of 1886, checked against the lines as written: three small topologies with no transform (degrees).
// 1886: West and East share the meridian of 10° E from 45° to 47° N.
const modern = { rows: [[1, -1, 0, -1, 0], [2, -1, 0, -1, 0], [3, -1, 0, -1, 6]] };
const hi1886 = { objects: { p: { geometries: [{ type: "Polygon", arcs: [[0, 1]] }, { type: "Polygon", arcs: [[-1, 2]] }, { type: "Polygon", arcs: [[3]] }] } }, arcs: [
  [[10, 45], [10, 46], [10, 47]], [[10, 47], [8, 47], [8, 45], [10, 45]], [[10, 45], [12, 45], [12, 47], [10, 47]], [[20, 45], [21, 45], [21, 46], [20, 45]]
] };
// A dated file: arc 0 is the same border, arc 1 a border 0.2° (some 15 km) east of it, arc 4 a spike.
const dated = { objects: { p: { geometries: [
  { type: "Polygon", arcs: [[0, 2]] }, { type: "Polygon", arcs: [[-1, 3]] }, { type: "Polygon", arcs: [[1, 2]] }, { type: "Polygon", arcs: [[-2, 3, 4, -5]] }
] } }, arcs: [
  [[10, 45], [10, 45.5], [10, 46], [10, 46.5], [10, 47]], [[10.2, 45], [10.2, 46], [10.2, 47]], [[10, 47], [8, 47], [8, 45], [10, 45]], [[10, 45], [12, 45], [12, 47], [10, 47]], [[10, 47], [11, 48]]
] };
const rows = [[11, -1, 1800, 1850, 0, null, null, 0], [12, -1, 1800, 1850, 0, null, null, 0], [11, -1, 1851, 1885, 0, null, null, 0], [12, -1, 1851, 1885, 0, null, null, 0]];

test("the lines of 1886 are the ones two states share, and not those of disputed land", () => {
  const cells = linesOf1886(modern, hi1886), has = (lon, lat) => cells.has(Math.round(lon / 0.004) * 100003 + Math.round(lat / 0.004));
  assert.equal(has(10, 45.37), true);
  assert.equal(has(10.003, 46.2), true, "within a cell of the line");
  assert.equal(has(10.2, 46), false);
  assert.equal(has(8, 46), false, "an outer edge, which only one state has");
  assert.equal(has(20.5, 45), false, "disputed land");
});

test("a shape's own arcs leave out a spike it runs along both ways", () => {
  assert.deepEqual(ownArcs(dated.objects.p.geometries[3]).sort(), [1, 3]);
  assert.equal(ownArcs(null), null);
});

test("a run keeps the years in which the two names' shared line lies on the lines of 1886", () => {
  const cells = linesOf1886(modern, hi1886), lengths = arcLengths(dated, cells);
  assert.ok(lengths[0][1] > 0.99 * lengths[0][0] && lengths[0][0] > 200, "the border on the line");
  assert.equal(lengths[1][1], 0, "the border beside it");
  const file = { name: "f", rows, arcsOf: dated.objects.p.geometries.map(ownArcs), lengths };
  // To 1850 the two share arc 0, on the line; from 1851 arc 1, off it.
  assert.deepEqual(yearsOnLine([[11], [12], 1800, 1885], () => file), [[1800, 1850]]);
  assert.deepEqual(yearsOnLine([[11], [12], 1851, 1885], () => file), []);
  assert.deepEqual(yearsOnLine([[11], [99], 1800, 1885], () => file), [], "names with no shared line");
  assert.ok(LINE_SHARE > 0.5 && LINE_SHARE < 1);
});

test("the sea is left out where a land test is given", () => {
  const cells = linesOf1886(modern, hi1886);
  // South of 46° N is sea: only the northern half of each border counts.
  const lengths = arcLengths(dated, cells, (lon, lat) => lat > 46);
  assert.ok(Math.abs(lengths[0][0] - 111.2) < 1 && Math.abs(lengths[0][1] - 111.2) < 1);
});
