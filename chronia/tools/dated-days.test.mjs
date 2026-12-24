// node --test chronia/tools/dated-days.test.mjs   (NODE_MODULES=<folder with polygon-clipping>)
// The days of changes for claimed rows (tools/dated-days.mjs; Noah, 23 December 2026: "why is the britich columbia stripe blue
// like the US?"): a nation's row with a claimant changes on its claimant's day, not on 1 January.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { dateChanges, dayOfIso } from "./dated-days.mjs";

let clip = null;
try { clip = createRequire(import.meta.url)("polygon-clipping"); } catch { try { clip = createRequire(resolve(process.env.NODE_MODULES || "", "x.js"))("polygon-clipping"); } catch { clip = null; } }
const sq = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const span = (name, first, last, polys, more = {}) => ({ first, last, names: [name].concat(more.claimant ? [more.claimant] : []), claimant: more.claimant || null, polys, ...more });

test("a nation's rows change claimant on the day an entry gives the claimants (British Columbia, 19 November 1858)", { skip: !clip }, () => {
  const coast = sq(-130, 50, -128, 54), inland = sq(-126, 50, -120, 56);
  const spans = [
    span("New Caledonia", 1846, 1857, coast), span("British Columbia", 1858, 1866, coast),
    span("Dene", 1846, 1857, inland, { claimant: "New Caledonia" }), span("Dene", 1858, 1871, inland, { claimant: "British Columbia" }),
    // A nation elsewhere that changes in the same year for no reason of the entry's keeps 1 January.
    span("Cree", 1800, 1857, sq(-100, 50, -95, 55), { claimant: "Rupert's Land" }), span("Cree", 1858, 1870, sq(-100, 50, -96, 55), { claimant: "Rupert's Land" }),
  ];
  dateChanges(spans, [{ y: 1858, date: "1858-11-19", what: "Colony of British Columbia proclaimed", names: ["British Columbia", "New Caledonia"] }], clip);
  const d = dayOfIso("1858-11-19");
  assert.equal(spans[1].dayFrom, d);
  assert.equal(spans[0].dayTo, d - 1);
  assert.equal(spans[3].dayFrom, d, "the nation's row under British Columbia begins on the colony's day");
  assert.equal(spans[2].dayTo, d - 1, "and its row under New Caledonia runs to the eve");
  assert.equal(spans[4].dayTo, undefined);
  assert.equal(spans[5].dayFrom, undefined);
});

test("a claimed row takes the day its claimant's own shape brings (the Swan River Colony, 2 May 1829)", { skip: !clip }, () => {
  const river = sq(115, -33, 116, -31), bush = sq(117, -33, 121, -29), d = dayOfIso("1829-05-02");
  const spans = [
    span("Swan River Colony", 1829, 1831, river, { fixFrom: d }),
    span("Wajuk", 1700, 1828, bush), span("Wajuk", 1829, 1831, bush, { claimant: "Swan River Colony" }),
  ];
  dateChanges(spans, [], clip);
  assert.equal(spans[0].dayFrom, d);
  assert.equal(spans[2].dayFrom, d, "the claimed row begins with the colony");
  assert.equal(spans[1].dayTo, d - 1, "and the nation's row before the claim runs to the eve");
});

test("with no day for the claimant, a claimed row keeps 1 January", { skip: !clip }, () => {
  const spans = [span("Canada", 1871, 1885, sq(-100, 49, -96, 50)), span("Cree", 1871, 1875, sq(-100, 50, -95, 55), { claimant: "Canada" }), span("Cree", 1876, 1885, sq(-100, 52, -95, 55), { claimant: "Canada" })];
  dateChanges(spans, [], clip);
  assert.equal(spans[1].dayTo, undefined);
  assert.equal(spans[2].dayFrom, undefined);
});
