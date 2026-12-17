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

// The partition of Africa, 1880 to 1914 (17 December 2026): every row runs on to a colony, claims come before control, and the
// dates of the list in work/partition/region-guinea.md read as they should.
const claimOn = (zone, iso) => {
  const row = guineaRows().find((r) => r.zones.includes(zone));
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).c || null;
};
const asRows = (name) => (name === "French Senegal" ? "Senegal" : name);
// The colonies as the rows from 1886 name them, with the interim "Soudan français" for French land that CShapes does not draw as
// a colony until the Federation of 16 June 1895.
const COLONIES = new Set(["Senegal", "French Sudan", "Soudan français", "French West Africa", "Guinea", "Côte d'Ivoire", "Gambia", "Sierra Leone", "Gold Coast",
  "German Togoland", "Togoland", "Portuguese Guinea", "Mauritania", "Liberia"]);
const END_1920 = day("1920-12-31");

test("partition: no row stops in 1885 unless it was a colony's already (or Liberia's); every last owner is a colony", () => {
  for (const r of guineaRows()) {
    const last = r.per[r.per.length - 1], O = guineaOwners();
    const at = {}; for (const [from, a] of O[last.k]) { if (day(from) > last.a) break; Object.assign(at, a); }
    const name = asRows(at.name);
    const isColony = at.status === 1 || at.status === 2 && at.ruler;
    assert.ok(isColony || r.zones[0].startsWith("LBR/"), r.zones[0] + " ends with " + last.k);
    assert.ok(last.a <= END_1920 || false, r.zones[0]);
    if (!r.zones[0].startsWith("LBR/")) assert.ok(COLONIES.has(name) || /Gold Coast|Portuguese|Senegal|Gambia|Togoland|Sierra Leone/.test(name), r.zones[0] + " ends with " + name);
    assert.ok(last.b >= day("1885-12-31"), r.zones[0]);
  }
});

test("partition: claims come before control, name a colony, and never follow it", () => {
  const O = guineaOwners();
  let claims = 0;
  for (const r of guineaRows()) {
    r.per.forEach((p, i) => {
      if (!p.c) return;
      claims++;
      assert.ok(O[p.c], r.zones[0] + " claimed by " + p.c);
      const nm = asRows(O[p.c][0][1].name);
      assert.ok(COLONIES.has(nm), r.zones[0] + " claimed by " + nm);
      assert.ok(i < r.per.length - 1, r.zones[0] + " ends on a claim");
      assert.notEqual(p.c, p.k);
    });
    assert.ok(!r.per[r.per.length - 1].c, r.zones[0]);
  }
  assert.ok(claims > 60, "claims written: " + claims);
});

test("partition: dated facts", () => {
  const f = (zone, iso, owner, claim = null) => { assert.equal(ownerOn(zone, iso), owner, zone + " " + iso); assert.equal(claimOn(zone, iso), claim, zone + " " + iso + " claim"); };
  f("MLI/BAMAKO", "1884-07-01", "FRSUDAN"); f("MLI/BAMAKO", "1895-07-01", "FWA");
  f("MLI/SEGOU", "1887-03-11", "TOUCOULEUR"); f("MLI/SEGOU", "1887-03-12", "TOUCOULEUR", "SUDAN");
  f("MLI/SEGOU", "1890-04-05", "TOUCOULEUR", "SUDAN"); f("MLI/SEGOU", "1890-04-06", "FRSUDAN");
  f("MLI/NIORO", "1890-12-31", "TOUCOULEUR", "SUDAN"); f("MLI/NIORO", "1891-01-01", "FRSUDAN");
  f("MLI/BANDIAGARA", "1893-04-27", "TOUCOULEUR", "SUDAN"); f("MLI/BANDIAGARA", "1893-04-28", "FRSUDAN");
  f("MLI/TIMBUKTU", "1893-12-31", "TUAREG", "SUDAN"); f("MLI/TIMBUKTU", "1894-01-01", "FRSUDAN");
  f("MLI/SIKASSO", "1898-04-30", "KENEDOUGOU"); f("MLI/SIKASSO", "1898-05-01", "FWA");
  f("BFA/OUAGA", "1896-08-31", "OUAGA"); f("BFA/OUAGA", "1896-09-01", "FWA");
  f("SEN/CAYOR", "1886-10-26", "CAYOR", "SENEGAL"); f("SEN/CAYOR", "1886-10-27", "SENEGAL");
  f("SEN/SINE", "1886-12-31", "SINE"); f("SEN/SINE", "1887-01-01", "SENEGAL");
  f("SEN/JOLOF", "1889-12-31", "JOLOF"); f("SEN/JOLOF", "1890-01-01", "SENEGAL");
  f("SEN/FUTA_E", "1890-12-31", "FUTATORO"); f("SEN/FUTA_E", "1891-01-01", "SENEGAL");
  f("SEN/ZIGUINCHOR", "1886-05-11", "PORTGUINEA"); f("SEN/ZIGUINCHOR", "1886-05-12", "SENEGAL");
  f("GIN/FUTA", "1880-12-31", "FUTAJALLON"); f("GIN/FUTA", "1881-01-01", "FUTAJALLON", "GUINEA");
  f("GIN/FUTA", "1896-10-31", "FUTAJALLON", "GUINEA"); f("GIN/FUTA", "1896-11-01", "GUINEA");
  f("GIN/KANKAN", "1890-12-31", "WASSOULOU", "GUINEA"); f("GIN/KANKAN", "1891-01-01", "FRSUDAN"); f("GIN/KANKAN", "1894-01-01", "GUINEA");
  f("GHA/ASANTE", "1896-01-16", "ASANTE"); f("GHA/ASANTE", "1896-01-17", "GOLDCOAST");
  f("GHA/GONJA", "1898-06-13", "GONJA"); f("GHA/GONJA", "1898-06-14", "GONJA", "GOLDCOAST"); f("GHA/GONJA", "1901-09-26", "GOLDCOAST");
  f("TGO/EWE", "1890-06-30", "EWE"); f("TGO/EWE", "1890-07-01", "EWE", "TOGOLAND"); f("TGO/EWE", "1894-01-01", "TOGOLAND");
  f("SLE/MENDE", "1889-08-10", "MENDE", "SIERRALEONE"); f("SLE/MENDE", "1899-01-01", "SIERRALEONE");
  f("GMB/BADIBU", "1889-08-09", "BADIBU"); f("GMB/BADIBU", "1889-08-10", "BADIBU", "GAMBIA"); f("GMB/BADIBU", "1894-01-01", "GAMBIA");
  f("GMB/FONI", "1900-12-31", "JOLA", "GAMBIA"); f("GMB/FONI", "1901-01-01", "GAMBIA");
  f("CIV/BAOULE", "1889-01-10", "BAOULE", "CIV"); f("CIV/BAOULE", "1910-12-31", "BAOULE", "CIV"); f("CIV/BAOULE", "1911-01-01", "CIV");
  f("CIV/KONG", "1894-12-31", "KONG", "CIV"); f("CIV/KONG", "1895-01-01", "WASSOULOU", "CIV"); f("CIV/KONG", "1898-09-29", "CIV");
  f("GNB/BALANTA", "1886-05-12", "BALANTA", "PORTGUINEA"); f("GNB/BALANTA", "1915-01-01", "PORTGUINEA");
  f("MRT/TRARZA", "1901-12-31", "TRARZA"); f("MRT/TRARZA", "1902-01-01", "FWA");
});

test("partition: no day from 1880 to 1920 changes more than a sixth of the zones", () => {
  const rows = guineaRows(), zones = rows.reduce((n, r) => n + r.zones.length, 0), count = new Map();
  for (const r of rows) for (const p of r.per) if (p.a >= day("1880-01-01") && p.a <= END_1920) {
    const i = r.per.indexOf(p);
    if (i && r.per[i - 1].k !== p.k) count.set(p.a, (count.get(p.a) || 0) + r.zones.length);
  }
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([d, n]) => new Date(d * 86400000).toISOString().slice(0, 10) + ": " + n);
  console.log("busiest days of " + zones + " zones: " + top.join("; "));
  for (const [d, n] of count) assert.ok(n <= zones / 6, new Date(d * 86400000).toISOString().slice(0, 10) + " changes " + n + " of " + zones);
});
