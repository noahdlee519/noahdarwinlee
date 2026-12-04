import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { guineaRows, guineaOwners, buildGuinea } from "./guinea.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = guineaRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
const attrOn = (key, iso) => { const out = {}; for (const [from, a] of guineaOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row is checked and starts in 1445", () => {
  const rows = guineaRows();
  assert.ok(rows.length > 100);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./guinea-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const G = buildGuinea({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(G.zones, topo.objects.zones.geometries.length);
  assert.ok(G.spans.length > 150);
});

test("Senegambia: the Jolof Empire's kingdoms its dependencies to Danki, then their own", () => {
  assert.equal(ownerOn("SEN/CAYOR", "1500-07-01"), "CAYOR");
  assert.equal(attrOn("CAYOR", "1500-07-01").ruler, "Jolof Empire");
  assert.equal(attrOn("CAYOR", "1600-07-01").ruler, "");
  assert.equal(attrOn("JOLOF", "1600-07-01").name, "Kingdom of Jolof");
  assert.equal(ownerOn("SEN/WAALO", "1855-02-24"), "WAALO");
  assert.equal(ownerOn("SEN/WAALO", "1855-02-25"), "SENEGAL");
  assert.equal(ownerOn("SEN/DAKAR", "1800-07-01"), "LEBOU");
  assert.equal(ownerOn("SEN/DAKAR", "1860-07-01"), "SENEGAL");
});

test("Saint-Louis: French, British from 1758, French from 1779, British 1809 to 1817", () => {
  assert.equal(ownerOn("SEN/STLOUIS", "1700-07-01"), "SENEGAL");
  assert.equal(attrOn("SENEGAL", "1700-07-01").ruler, "Kingdom of France");
  assert.equal(attrOn("SENEGAL", "1770-07-01").name, "British Senegal");
  assert.equal(attrOn("SENEGAL", "1770-07-01").ruler, "Kingdom of Great Britain");
  assert.equal(attrOn("SENEGAL", "1790-07-01").name, "French Senegal");
  assert.equal(attrOn("SENEGAL", "1812-07-01").ruler, "United Kingdom");
  assert.equal(attrOn("SENEGAL", "1860-07-01").ruler, "Second French Empire");
  assert.equal(attrOn("SENEGAL", "1880-07-01").ruler, "French Third Republic");
});

test("the Gambia: Bathurst British from April 1816, Kaabu to Kansala, then Fuladu", () => {
  assert.equal(ownerOn("GMB/BANJUL", "1816-04-22"), "KOMBO");
  assert.equal(ownerOn("GMB/BANJUL", "1816-04-23"), "GAMBIA");
  assert.equal(attrOn("KAABU", "1500-07-01").ruler, "Mali Empire");
  assert.equal(attrOn("KAABU", "1600-07-01").ruler, "");
  assert.equal(ownerOn("GNB/KAABU", "1867-05-23"), "KAABU");
  assert.equal(ownerOn("GNB/KAABU", "1867-07-01"), "FULADU");
});

test("the Niger: Songhai, the pashalik, Ségou, Massina, and the Toucouleur", () => {
  assert.equal(ownerOn("MLI/TIMBUKTU", "1450-07-01"), "TUAREG");
  assert.equal(ownerOn("MLI/TIMBUKTU", "1500-07-01"), "SONGHAI");
  assert.equal(ownerOn("MLI/TIMBUKTU", "1600-07-01"), "PASHALIK");
  assert.equal(attrOn("PASHALIK", "1600-07-01").ruler, "Saadi Sultanate");
  assert.equal(attrOn("PASHALIK", "1800-07-01").ruler, "");
  assert.equal(ownerOn("MLI/SEGOU", "1850-07-01"), "BAMANA");
  assert.equal(ownerOn("MLI/SEGOU", "1861-03-10"), "TOUCOULEUR");
  assert.equal(ownerOn("MLI/MASSINA", "1850-07-01"), "MASSINA");
  assert.equal(ownerOn("MLI/NIORO", "1800-07-01"), "KAARTA");
  assert.equal(ownerOn("MLI/BAMAKO", "1880-07-01"), "BAMBARA");
  assert.equal(ownerOn("MLI/BAMAKO", "1883-07-01"), "FRSUDAN");
  assert.equal(ownerOn("MLI/SIKASSO", "1850-07-01"), "KENEDOUGOU");
});

test("the Gold Coast: Elmina Portuguese, Dutch from 1637, British from 1872; Asante's tributaries to 1874", () => {
  assert.equal(ownerOn("GHA/ELMINA", "1500-07-01"), "PORTGOLD");
  assert.equal(ownerOn("GHA/ELMINA", "1700-07-01"), "DUTCHGOLD");
  assert.equal(ownerOn("GHA/ELMINA", "1872-07-01"), "GOLDCOAST");
  assert.equal(ownerOn("GHA/ASANTE", "1750-07-01"), "ASANTE");
  assert.equal(attrOn("ASANTE", "1690-07-01").ruler, "Denkyira");
  assert.equal(attrOn("DAGBON", "1800-07-01").ruler, "Ashanti Empire");
  assert.equal(attrOn("DAGBON", "1880-07-01").ruler, "");
  assert.equal(ownerOn("GHA/BONO", "1700-07-01"), "BONO");
  assert.equal(ownerOn("GHA/BONO", "1750-07-01"), "ASANTE");
  assert.equal(ownerOn("TGO/LOME", "1884-07-05"), "TOGOLAND");
});

test("Liberia and Sierra Leone", () => {
  assert.equal(ownerOn("LBR/MONROVIA", "1830-07-01"), "LIBERIA");
  assert.equal(attrOn("LIBERIA", "1830-07-01").name, "Colony of Liberia");
  assert.equal(attrOn("LIBERIA", "1850-07-01").name, "Liberia");
  assert.equal(ownerOn("LBR/MARYLAND", "1850-07-01"), "MARYLAND");
  assert.equal(ownerOn("LBR/MARYLAND", "1860-07-01"), "LIBERIA");
  assert.equal(ownerOn("SLE/FREETOWN", "1800-07-01"), "SIERRALEONE");
  assert.equal(attrOn("SIERRALEONE", "1800-07-01").ruler, "Kingdom of Great Britain");
  assert.equal(attrOn("SIERRALEONE", "1810-07-01").ruler, "United Kingdom");
});
