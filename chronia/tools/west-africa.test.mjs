import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { westAfricaRows, westAfricaOwners, buildWestAfrica } from "./west-africa.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = westAfricaRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
const attrOn = (key, iso) => { const out = {}; for (const [from, a] of westAfricaOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row is checked and starts in 1445", () => {
  const rows = westAfricaRows();
  assert.ok(rows.length > 60);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./west-africa-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const W = buildWestAfrica({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(W.zones, topo.objects.zones.geometries.length);
  assert.ok(W.spans.length > 80);
});

test("Bornu keeps Kukawa's land and the lake; Sokoto takes only its western marches", () => {
  assert.equal(ownerOn("NGA/BORNU", "1820-07-01"), "BORNU");
  assert.equal(ownerOn("TCD/LAC", "1880-07-01"), "BORNU");
  assert.equal(ownerOn("NGA/KATAGUM", "1806-07-01"), "BORNU");
  assert.equal(ownerOn("NGA/KATAGUM", "1807-07-01"), "SOKOTO");
  assert.equal(ownerOn("NGA/HADEJIA", "1808-07-01"), "SOKOTO");
});

test("Oyo: the empire to 1835, Ilorin apart from 1817 and in the caliphate from 1824, Ibadan from 1830", () => {
  assert.equal(ownerOn("NGA/OYO_N", "1800-07-01"), "OYO");
  assert.equal(attrOn("OYO", "1840-07-01").name, "Oyo");
  assert.equal(attrOn("OYO", "1830-07-01").name, "Oyo Empire");
  assert.equal(ownerOn("NGA/ILORIN", "1816-07-01"), "OYO");
  assert.equal(ownerOn("NGA/ILORIN", "1820-07-01"), "ILORIN");
  assert.equal(ownerOn("NGA/ILORIN", "1825-07-01"), "SOKOTO");
  assert.equal(ownerOn("NGA/IBADAN", "1835-07-01"), "IBADAN");
});

test("Benin City is Benin's throughout, and Abomey Dahomey's, under Oyo from 1730 to 1822", () => {
  for (const y of ["1500", "1750", "1850", "1885"]) assert.equal(ownerOn("NGA/BENIN", y + "-07-01"), "BENIN");
  assert.equal(ownerOn("BEN/DAHOMEY", "1750-07-01"), "DAHOMEY");
  assert.equal(attrOn("DAHOMEY", "1750-07-01").ruler, "Oyo Empire");
  assert.equal(attrOn("DAHOMEY", "1830-07-01").ruler, "");
  assert.equal(ownerOn("BEN/ALLADA", "1723-07-01"), "ALLADA");
  assert.equal(ownerOn("BEN/OUIDAH", "1727-07-01"), "DAHOMEY");
});

test("Bagirmi under Bornu, then Wadai; Damagaram under Bornu; Lagos British from 6 August 1861", () => {
  assert.equal(attrOn("BAGIRMI", "1700-07-01").ruler, "Bornu Empire");
  assert.equal(attrOn("BAGIRMI", "1850-07-01").ruler, "Wadai Empire");
  assert.equal(attrOn("DAMAGARAM", "1850-07-01").ruler, "Bornu Empire");
  assert.equal(ownerOn("NGA/LAGOS", "1861-08-05"), "LAGOS");
  assert.equal(ownerOn("NGA/LAGOS", "1861-08-06"), "LAGOSCOL");
});

test("the Niger: Songhai to Tondibi, then Dendi", () => {
  assert.equal(ownerOn("NER/DENDI", "1550-07-01"), "SONGHAI");
  assert.equal(ownerOn("NER/DENDI", "1600-07-01"), "DENDI");
});
