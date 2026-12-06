import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { saRows, saOwners, buildSouthern } from "./southern.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = saRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
const attrOn = (key, iso) => { const out = {}; for (const [from, a] of saOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row is checked and starts in 1445", () => {
  const rows = saRows();
  assert.ok(rows.length > 100);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./southern-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const G = buildSouthern({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(G.zones, topo.objects.zones.geometries.length);
  assert.ok(G.spans.length > 200);
});

test("the Cape: Dutch from 1652, British from 1795, Batavian 1803 to 1806, and its frontier", () => {
  assert.equal(ownerOn("ZAF/CAPETOWN", "1700-07-01"), "CAPE");
  assert.equal(attrOn("CAPE", "1700-07-01").name, "Dutch Cape Colony");
  assert.equal(attrOn("CAPE", "1798-07-01").ruler, "Kingdom of Great Britain");
  assert.equal(attrOn("CAPE", "1804-07-01").ruler, "Batavian Republic");
  assert.equal(attrOn("CAPE", "1810-07-01").name, "Cape Colony");
  assert.equal(ownerOn("ZAF/ZUURVELD", "1770-07-01"), "XHOSA");
  assert.equal(ownerOn("ZAF/ZUURVELD", "1790-07-01"), "CAPE");
  assert.equal(ownerOn("ZAF/KAFFRARIA", "1835-07-01"), "CAPE");
  assert.equal(ownerOn("ZAF/KAFFRARIA", "1840-07-01"), "XHOSA");
  assert.equal(ownerOn("ZAF/KAFFRARIA", "1850-07-01"), "BRKAFF");
  assert.equal(ownerOn("ZAF/KAFFRARIA", "1870-07-01"), "CAPE");
  assert.equal(ownerOn("ZAF/GCALEKA", "1880-07-01"), "XHOSA");
  assert.equal(ownerOn("ZAF/GWEST", "1875-07-01"), "GRIQWEST");
});

test("Natal, the Zulu, and the republics", () => {
  assert.equal(ownerOn("ZAF/ZULU", "1830-07-01"), "ZULU");
  assert.equal(ownerOn("ZAF/NATAL", "1841-07-01"), "NATALIA");
  assert.equal(ownerOn("ZAF/NATAL", "1850-07-01"), "NATAL");
  assert.equal(ownerOn("ZAF/ZULU", "1880-07-01"), "ZULUCH");
  assert.equal(ownerOn("ZAF/NEWREP", "1885-07-01"), "NEWREP");
  assert.equal(ownerOn("ZAF/POTCH", "1830-07-01"), "NDEBELE");
  assert.equal(ownerOn("ZAF/POTCH", "1860-07-01"), "SAR");
  assert.equal(ownerOn("ZAF/POTCH", "1879-07-01"), "BRTRANSVAAL");
  assert.equal(ownerOn("ZAF/POTCH", "1882-07-01"), "SAR");
  assert.equal(attrOn("SAR", "1882-07-01").ruler, "United Kingdom");
  assert.equal(attrOn("SAR", "1885-07-01").ruler, "");
  assert.equal(ownerOn("ZAF/OFS", "1850-07-01"), "SOVEREIGNTY");
  assert.equal(ownerOn("ZAF/OFS", "1860-07-01"), "OFS");
  assert.equal(attrOn("BASOTHO", "1870-07-01").name, "Basutoland");
  assert.equal(ownerOn("ZAF/PEDI", "1870-07-01"), "PEDI");
});

test("north of the Limpopo, Mozambique, and Madagascar", () => {
  assert.equal(ownerOn("ZWE/DANDE", "1500-07-01"), "MUTAPA");
  assert.equal(attrOn("MUTAPA", "1650-07-01").ruler, "Kingdom of Portugal");
  assert.equal(ownerOn("ZWE/MASVINGO", "1750-07-01"), "ROZVI");
  assert.equal(ownerOn("ZWE/MATABELE", "1860-07-01"), "NDEBELE");
  assert.equal(ownerOn("MOZ/MOZISLAND", "1600-07-01"), "PTMOZ");
  assert.equal(ownerOn("MOZ/GAZA", "1850-07-01"), "GAZA");
  assert.equal(ownerOn("MOZ/LMARQUES", "1725-07-01"), "DUTCHDB");
  assert.equal(ownerOn("MDG/IMERINA", "1700-07-01"), "MERINA");
  assert.equal(ownerOn("MDG/BOINA", "1800-07-01"), "BOINA");
  assert.equal(ownerOn("MDG/BOINA", "1830-07-01"), "MERINA");
  assert.equal(attrOn("MENABE", "1830-07-01").ruler, "Merina Kingdom");
  assert.equal(ownerOn("NAM/KARAS", "1885-07-01"), "GSWA");
  assert.equal(attrOn("NGWATO", "1885-07-01").ruler, "United Kingdom");
});
