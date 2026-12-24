// node --test chronia/tools/claims.test.mjs
// The page's reading of a claim (the partition of Africa, 17 December 2026): land a colony claimed and did not yet control
// stays its African state's, hatched in the colony's colour, and its card says "Claimed by {colony} since {date}". The few
// functions that read a claim from the rows, find its first day, and choose the hatching's ink are cut out of chronia/app.js
// (between the two "A claim" marker comments) and run here without a browser, as tools/chronia-the-check.mjs runs the
// rule for "the". The rows below are copied from a fast build of the box 10° E to 42° E, 35° S to 2° N (16 and 17 December
// 2026, out/sample: polity 403 the Yeke Kingdom, 276 the Luba Empire, 436 the Congo Free State, 435 Belgium, 553 Southern
// Rhodesia, 260 Mozambique). When chronia/data has claims (after the full build), its rows are checked too.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const src = readFileSync(join(root, "chronia/app.js"), "utf8");
const from = src.indexOf("  // ---- A claim: from here"), to = src.indexOf("  // ---- A claim: to here");
const cut = from >= 0 && to > from ? src.slice(from, to) : "";
const { rowClaimant, claimRunStart, claimantShape, claimantHue, claimInk } = cut ? new Function("var DISPUTED = 6;\n" + cut + "\nreturn { rowClaimant, claimRunStart, claimantShape, claimantHue, claimInk };")() : {};

// Days from 1 January 1886, as the data and the page count them.
const DAY0 = Date.UTC(1886, 0, 1);
const day = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 86400000);

// modern.json rows [id, owner, first day, last day, status, capital, label, claimants, dotted, people's kind, claimant].
const LABEL = [26.622, -11.061, 74, 423, -36, 70835];
const MODERN = [
  [403, -1, 0, 2179, 0, null, LABEL, 0, 1, 0, 436],        // 720: the Yeke Kingdom, claimed by the Congo Free State
  [403, -1, 1987, 2179, 0, null, null, 0, 1, 0, 436],      // 721 to 724: strips of it, cut in time
  [403, -1, 0, 1460, 0, null, null, 0, 1, 0, 436],
  [403, -1, 1461, 1969, 0, null, null, 0, 1, 0, 436],
  [403, -1, 1970, 1986, 0, null, null, 0, 1, 0, 436],
  [276, -1, 0, 7303, 0, null, LABEL, 0, 1, 0, 436],        // 719: the Luba Empire, claimed by the Congo Free State
  [553, 359, 1096, 1396, 1, ["Harare", 31.045, -17.818]],   // 272: Southern Rhodesia's own row, no tail
  [436, 435, 0, 1460, 1, ["Boma", 13.05, -5.83]],          // 276: the Congo Free State's own row
  [260, -1, 32681, -1, 0, null, null, 0, 0, 0],            // a full tail with no claimant
  [260, -1, 32681, -1, 0, null, null, 0, 0, 0, null]       // and with a null one
];
// dated/1860.json rows [id, ruler, first year, last year, status, capital, label, people's kind, part, precision,
// claimants, claimant], with their days.
const DATED = [
  [[403, -1, 1856, 1884, 0, null, LABEL, 0, -1, 1], day(1856, 1, 1), day(1885, 6, 30)],          // 291: before the claim
  [[403, -1, 1885, 1885, 0, null, LABEL, 0, -1, 1, 0, 436], day(1885, 7, 1), day(1885, 12, 31)],  // 694: from the proclamation
  [[276, -1, 1885, 1885, 0, null, LABEL, 0, -1, 1, 0, 436], day(1885, 7, 1), day(1885, 12, 31)]   // 693
];
const spansOf = (id, claimant) => [
  ...MODERN.filter((r) => r[0] === id && rowClaimant(r, 10) === claimant).map((r) => [r[2], r[3] < 0 ? Infinity : r[3]]),
  ...DATED.filter(([r]) => r[0] === id && rowClaimant(r, 11) === claimant).map(([, a, b]) => [a, b])
];

test("the claim's functions are in chronia/app.js between their markers", () => {
  assert.ok(cut, "the markers \"// ---- A claim: from here\" and \"// ---- A claim: to here\" were not found");
  for (const f of [rowClaimant, claimRunStart, claimantShape, claimInk]) assert.equal(typeof f, "function");
});

test("a row's claimant is its polity number, and a row with none reads -1", () => {
  assert.equal(rowClaimant(MODERN[0], 10), 436);
  assert.equal(rowClaimant(DATED[1][0], 11), 436);
  assert.equal(rowClaimant(DATED[0][0], 11), -1, "a dated row of ten items");
  assert.equal(rowClaimant(MODERN[6], 10), -1, "a modern row of six items");
  assert.equal(rowClaimant(MODERN[8], 10), -1, "a modern row whose tail ends at the people's kind");
  assert.equal(rowClaimant(MODERN[9], 10), -1, "a null claimant");
  assert.equal(rowClaimant([403, -1, 0, 5, 0, null, null, 0, 1, 0, 0], 10), -1, "a claimant of 0");
  assert.equal(rowClaimant(MODERN[7], 10), -1, "the colony's own row");
});

test("the claim's first day is the first day of the earliest row in its unbroken run, across 1 January 1886", () => {
  // Bunkeya: the Yeke Kingdom on 1 July 1890 is the strip of days 1461 to 1969; its claim began with the Free State's
  // proclamation on 1 July 1885, in the dated rows.
  assert.equal(claimRunStart(spansOf(403, 436), 1461), day(1885, 7, 1));
  assert.equal(claimRunStart(spansOf(403, 436), 0), day(1885, 7, 1));
  assert.equal(claimRunStart(spansOf(276, 436), 0), day(1885, 7, 1));
  // With the dated rows not loaded, the run stops at 1 January 1886.
  const modernOnly = MODERN.filter((r) => r[0] === 403 && rowClaimant(r, 10) === 436).map((r) => [r[2], r[3]]);
  assert.equal(claimRunStart(modernOnly, 1970), 0);
  // A gap breaks the run: a claim that lapsed and was made again begins again.
  assert.equal(claimRunStart([[0, 99], [101, 200]], 101), 101);
  assert.equal(claimRunStart([[0, 99], [100, 200]], 150), 0);
  // An open end (a last day of -1 in the data) reads as lasting.
  assert.equal(claimRunStart([[10, Infinity], [0, 9]], 10), 0);
  // No other rows: the row's own first day.
  assert.equal(claimRunStart([], 1397), 1397);
});

test("the hatching takes the colour the claimant's own shapes are drawn in that day, and its ruler", () => {
  const polys = [
    null,
    { id: 403, color: 5, ruler: -1, claimant: 436 },
    { id: 436, people: false, color: 2, ruler: 435 },
    { id: 999, people: true, color: -1, ruler: -1 }
  ];
  assert.deepEqual(claimantShape(polys, 436), { color: 2, ruler: 435 });
  assert.equal(claimantShape(polys, 553), null, "no shape that day (Southern Rhodesia before 1889)");
  assert.equal(claimantShape([{ id: 436, claims: [1, 2], color: -1, ruler: -1 }], 436), null, "disputed land is not the colony's own");
  assert.equal(claimantShape([{ id: 436, color: 3, ruler: -1, claimant: 500 }], 436), null, "nor is land the colony itself only claims");
});

test("a claimant with no land that day takes its ruler's colour from its nearest row of its own land", () => {
  // Dated rows [id, ruler, first year, last year, status, capital, label, people, part, b, claims, claimant]: British Columbia
  // (7) under the United Kingdom (2) from 1858, a nation (9) claimed by it, New Caledonia (8) with no ruler given, and a
  // people's row and a disputed row of the claimant's number, which are not its own land.
  const rows = [[7, 2, 1858, 1866, 1], [7, 2, 1867, 1871, 1], [9, -1, 1858, 1871, 0, null, null, 1, 0, 3, 0, 7], [8, -1, 1846, 1857, 5], [7, 5, 1850, 1857, 6], [7, 4, 1840, 1857, 0, null, null, 1]];
  assert.equal(claimantHue(rows, 7, 1858, 7, false), 2);
  assert.equal(claimantHue(rows, 7, 1850, 7, false), 2);   // before its first row: the nearest one
  assert.equal(claimantHue(rows, 8, 1850, 7, false), 8);   // no ruler in any row: itself
  assert.equal(claimantHue(rows, 3, 1850, 7, false), 3);   // no row at all: itself
  // modern.json: a last day below zero is a row still running.
  const modern = [[7, 2, 100, 200, 1], [7, 3, 300, -1, 1]];
  assert.equal(claimantHue(modern, 7, 5000, 9, true), 3);
  assert.equal(claimantHue(modern, 7, 240, 9, true), 2);
});

test("the lines take the claimant's strong colour, or the border's ink where it is the owner's own colour", () => {
  assert.equal(claimInk(2, 5), 2);
  assert.equal(claimInk(2, -1), 2, "over a people's fill");
  assert.equal(claimInk(5, 5), -1, "the same colour as the owner's fill");
});

const data = join(root, "chronia/data");
test("the committed data, when it has claims, reads as the contract says", { skip: !existsSync(join(data, "modern.json")) }, (t) => {
  const md = JSON.parse(readFileSync(join(data, "modern.json"), "utf8"));
  const claimed = md.rows.filter((r) => rowClaimant(r, 10) >= 0);
  if (!claimed.length) { t.skip("no claims in chronia/data yet (before the full build)"); return; }
  const n = JSON.parse(readFileSync(join(data, "eras.json"), "utf8")).polities.length;
  for (const r of claimed) {
    assert.ok(r[10] < n, "a claimant that is a polity");
    assert.notEqual(r[4], 6, "a claim is never on disputed land");
    assert.notEqual(r[10], r[0], "a state does not claim its own land");
  }
});
