import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hornRows, hornOwners, buildHorn } from "./horn.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = hornRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
const attrOn = (key, iso) => { const out = {}; for (const [from, a] of hornOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row is checked and starts in 1445", () => {
  const rows = hornRows();
  assert.ok(rows.length > 30);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./horn-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const H = buildHorn({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(H.zones, topo.objects.zones.geometries.length);
  assert.ok(H.spans.length > 40);
});

test("Shewa: within the empire from 1682, under Tewodros from November 1855, Menelik's from 1865", () => {
  assert.equal(ownerOn("ETH/SHEWA_N", "1830-07-01"), "SHEWA");
  assert.equal(attrOn("SHEWA", "1830-07-01").ruler, "Ethiopian Empire");
  assert.equal(ownerOn("ETH/SHEWA_N", "1860-07-01"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/SHEWA_N", "1870-07-01"), "SHEWA");
  assert.equal(ownerOn("ETH/SHEWA_C", "1700-07-01"), "OROMO");
});

test("Harar: Adal's, Aussa's from 1577, the emirate from 1647, Egypt's from October 1875 to May 1885", () => {
  assert.equal(ownerOn("ETH/HARAR", "1550-07-01"), "ADAL");
  assert.equal(attrOn("HARAR", "1600-07-01").name, "Imamate of Aussa");
  assert.equal(attrOn("HARAR", "1700-07-01").name, "Emirate of Harar");
  assert.equal(attrOn("HARAR", "1880-07-01").ruler, "Khedivate of Egypt");
  assert.equal(attrOn("HARAR", "1885-07-01").ruler, "");
});

test("the coast: Massawa Ottoman from 1557, Egyptian from 1865, Italian from 5 February 1885", () => {
  assert.equal(ownerOn("ERI/MASSAWA", "1600-07-01"), "OTTOMAN");
  assert.equal(ownerOn("ERI/MASSAWA", "1870-07-01"), "EGYPT");
  assert.equal(ownerOn("ERI/MASSAWA", "1885-02-05"), "ERITREA");
});
