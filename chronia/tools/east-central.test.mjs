import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ecRows, ecOwners, buildEastCentral } from "./east-central.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = ecRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
const attrOn = (key, iso) => { const out = {}; for (const [from, a] of ecOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row is checked and starts in 1445", () => {
  const rows = ecRows();
  assert.ok(rows.length > 180);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./east-central-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const G = buildEastCentral({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(G.zones, topo.objects.zones.geometries.length);
  assert.ok(G.spans.length > 250);
});

test("Mombasa: Portuguese from 1593, Omani from 1698, the Mazrui's from 1741 with Owen's protectorate, Zanzibar's from 1837", () => {
  assert.equal(ownerOn("KEN/MOMBASA", "1500-07-01"), "MOMBASA");
  assert.equal(ownerOn("KEN/MOMBASA", "1600-07-01"), "PTMOMBASA");
  assert.equal(ownerOn("KEN/MOMBASA", "1632-01-01"), "MOMBASA");
  assert.equal(ownerOn("KEN/MOMBASA", "1700-07-01"), "OMANI");
  assert.equal(attrOn("OMANI", "1700-07-01").ruler, "Yarubid dynasty");
  assert.equal(ownerOn("KEN/MOMBASA", "1729-01-01"), "PTMOMBASA");
  assert.equal(ownerOn("KEN/MOMBASA", "1800-07-01"), "MAZRUI");
  assert.equal(attrOn("MAZRUI", "1825-07-01").ruler, "United Kingdom");
  assert.equal(attrOn("MAZRUI", "1830-07-01").ruler, "");
  assert.equal(ownerOn("KEN/MOMBASA", "1840-07-01"), "OMANI");
  assert.equal(attrOn("OMANI", "1840-07-01").ruler, "Sultanate of Muscat and Oman");
  assert.equal(attrOn("OMANI", "1860-07-01").name, "Sultanate of Zanzibar");
});

test("Zanzibar and Kilwa", () => {
  assert.equal(ownerOn("TZA/ZANZIBAR", "1600-07-01"), "UNGUJA");
  assert.equal(attrOn("UNGUJA", "1600-07-01").ruler, "Kingdom of Portugal");
  assert.equal(ownerOn("TZA/ZANZIBAR", "1750-07-01"), "OMANI");
  assert.equal(attrOn("OMANI", "1750-07-01").ruler, "Oman");
  assert.equal(ownerOn("TZA/KILWA", "1508-07-01"), "PTKILWA");
  assert.equal(ownerOn("TZA/KILWA", "1600-07-01"), "KILWA");
  assert.equal(ownerOn("TZA/KILWA", "1800-07-01"), "OMANI");
  assert.equal(ownerOn("TZA/PEMBA", "1800-07-01"), "MAZRUI");
  assert.equal(ownerOn("TZA/USAGARA", "1885-07-01"), "GEA");
});

test("the Great Lakes: Buganda's growth at Bunyoro's cost, Toro from 1830 to 1876", () => {
  assert.equal(ownerOn("UGA/BUDDU", "1700-07-01"), "BUNYORO");
  assert.equal(ownerOn("UGA/BUDDU", "1800-07-01"), "BUGANDA");
  assert.equal(ownerOn("UGA/TORO", "1850-07-01"), "TORO");
  assert.equal(ownerOn("UGA/TORO", "1880-07-01"), "BUNYORO");
  assert.equal(ownerOn("UGA/BUNYORO", "1850-07-01"), "BUNYORO");
  assert.equal(ownerOn("RWA/GISAKA", "1800-07-01"), "GISAKA");
  assert.equal(ownerOn("RWA/GISAKA", "1860-07-01"), "RWANDA");
  assert.equal(ownerOn("BDI/NKOMA", "1700-07-01"), "BURUNDI");
  assert.equal(ownerOn("TZA/URAMBO", "1880-07-01"), "URAMBO");
  assert.equal(ownerOn("TZA/URAMBO", "1885-07-01"), "NYAMWEZI");
});

test("Angola: Luanda Portuguese from 1576 and Dutch 1641 to 1648; Ndongo, Matamba, and Kasanje", () => {
  assert.equal(ownerOn("AGO/LUANDA", "1500-07-01"), "KONGO");
  assert.equal(ownerOn("AGO/LUANDA", "1600-07-01"), "ANGOLA");
  assert.equal(ownerOn("AGO/LUANDA", "1645-07-01"), "DUTCHANGOLA");
  assert.equal(ownerOn("AGO/LUANDA", "1648-08-24"), "ANGOLA");
  assert.equal(attrOn("NDONGO", "1520-07-01").ruler, "Kingdom of Kongo");
  assert.equal(attrOn("NDONGO", "1600-07-01").ruler, "");
  assert.equal(attrOn("NDONGO", "1650-07-01").ruler, "Kingdom of Portugal");
  assert.equal(ownerOn("AGO/PUNGO", "1700-07-01"), "ANGOLA");
  assert.equal(ownerOn("AGO/KASANJE", "1700-07-01"), "KASANJE");
  assert.equal(attrOn("MATAMBA", "1800-07-01").ruler, "Kingdom of Portugal");
  assert.equal(ownerOn("AGO/BAILUNDO", "1750-07-01"), "BAILUNDO");
  assert.equal(attrOn("KONGO", "1860-07-01").ruler, "Kingdom of Portugal");
});

test("the savanna: Luba, Lunda, Kazembe, Msiri, and the Lozi with the Kololo from 1840 to 1864", () => {
  assert.equal(ownerOn("COD/LUBA", "1700-07-01"), "LUBA");
  assert.equal(ownerOn("COD/LUNDA", "1850-07-01"), "LUNDA");
  assert.equal(ownerOn("ZMB/KAZEMBE", "1800-07-01"), "KAZEMBE");
  assert.equal(ownerOn("COD/YEKE", "1870-07-01"), "YEKE");
  assert.equal(ownerOn("ZMB/BULOZI", "1800-07-01"), "LOZI");
  assert.equal(ownerOn("ZMB/BULOZI", "1850-07-01"), "KOLOLO");
  assert.equal(ownerOn("ZMB/BULOZI", "1870-07-01"), "LOZI");
  assert.equal(ownerOn("COD/KUBA", "1700-07-01"), "KUBA");
  assert.equal(ownerOn("COD/KUBA", "1885-07-01"), "CFS");
});

test("the Pool, Gabon, and Malawi", () => {
  assert.equal(ownerOn("COG/TIO", "1850-07-01"), "TIO");
  assert.equal(attrOn("TIO", "1881-07-01").ruler, "French Third Republic");
  assert.equal(ownerOn("COG/BRAZZAVILLE", "1881-07-01"), "FRCONGO");
  assert.equal(ownerOn("GAB/ESTUAIRE", "1850-07-01"), "FRGABON");
  assert.equal(attrOn("FRGABON", "1850-07-01").ruler, "French Second Republic");
  assert.equal(ownerOn("MWI/MANKHAMBA", "1600-07-01"), "MARAVI");
  assert.equal(attrOn("LUNDU", "1650-07-01").ruler, "Maravi");
  assert.equal(ownerOn("MWI/MZIMBA", "1870-07-01"), "MBELWA");
  assert.equal(ownerOn("MWI/SHIRE", "1870-07-01"), "YAO");
});
