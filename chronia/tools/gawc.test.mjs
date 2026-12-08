import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAWC, gawcBeta } from "./gawc.mjs";
import { buildGawc } from "./build-gawc.mjs";

const read = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));

test("every edition from 1998 to 2026, with GaWC's counts", () => {
  assert.deepEqual(Object.keys(GAWC).map(Number), [1998, 2000, 2004, 2008, 2010, 2012, 2016, 2018, 2020, 2022, 2024, 2026]);
  // 2024: 49 Alpha cities, 20 Beta+, 23 Beta, and 28 Beta- (Loughborough University's press release of October 2024).
  const a = GAWC[2024];
  assert.equal(a["Alpha++"].length + a["Alpha+"].length + a.Alpha.length + a["Alpha-"].length, 49);
  assert.deepEqual([a["Beta+"].length, a.Beta.length, a["Beta-"].length], [20, 23, 28]);
  assert.deepEqual(GAWC[1998].Beta.slice(-2), ["Moscow", "Seoul"]);
  for (const y of Object.keys(GAWC)) assert.equal(new Set(gawcBeta(y)).size, gawcBeta(y).length, "a city twice in " + y);
});

test("every name is a city on the map in its edition's year, but George Town in the Caymans", () => {
  const out = buildGawc(read("cities-dated.json"), read("cities-dated-minor.json"));
  assert.deepEqual(out.left, ["George Town (Cayman Islands)"]);
  const ids = new Map(out.editions);
  assert.ok(ids.get(2020).includes("kolkata") === false && ids.get(2016).includes("kolkata"));
  assert.ok(ids.get(2004).includes("frankfurt-am-main") && ids.get(2024).includes("kyiv") && ids.get(2020).includes("washington"));
  assert.ok(ids.get(2020).includes("saint-petersburg") && ids.get(2018).includes("valencia") && ids.get(2012).includes("san-jose"));
  assert.ok(!ids.get(1998).includes("amsterdam") && ids.get(2000).includes("amsterdam"));
  assert.deepEqual(out.rows.map((r) => r[0]).sort(), ["abu-dhabi", "doha", "islamabad", "luxembourg", "manama"]);
});

test("data/gawc.json is up to date", () => {
  const out = buildGawc(read("cities-dated.json"), read("cities-dated-minor.json"));
  assert.equal(readFileSync(new URL("../data/gawc.json", import.meta.url), "utf8"), JSON.stringify({ editions: out.editions, rows: out.rows }));
});
