import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { carRows, carOwners, carAt, buildCaribbean, CAR_NEW_NAMES, CAR_FROM, CAR_TO } from "./caribbean.mjs";

// The holder of a zone on 1 July of a year, as the map shows it: { key, name, ruler, status, people, empty }.
const at = (zone, y) => carAt(zone, y);
const name = (zone, y) => at(zone, y).name;
const ruler = (zone, y) => at(zone, y).ruler;

test("every row starts in 1445, runs to 1885, and its periods follow one another in order", () => {
  const rows = carRows();
  assert.ok(rows.length >= 90);
  for (const r of rows) {
    assert.equal(r.per[0].a, Date.UTC(CAR_FROM, 0, 1) / 86400000, r.zones[0]);
    assert.equal(r.per[r.per.length - 1].b, Date.UTC(CAR_TO, 11, 31) / 86400000, r.zones[0]);
    for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
  }
});

test("a zone held by nobody says why", () => {
  const O = carOwners();
  for (const r of carRows()) for (const p of r.per) {
    const first = O[p.k][0][1];
    if (first.empty !== undefined) assert.ok(typeof first.empty === "string" && first.empty.length > 20, p.k + " in " + r.zones[0] + " has no reason");
    else assert.ok(first.name, p.k + " has no name");
  }
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const path = new URL("./caribbean-zones.json", import.meta.url);
  if (!existsSync(path)) return t.skip("no tools/caribbean-zones.json (make it with tools/caribbean-zones.py)");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(path, "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const G = buildCaribbean({ topo, client, rewind: (p) => p, polysOf, withZones: true });
  assert.equal(G.zones, topo.objects.zones.geometries.length);
  assert.ok(G.spans.length > 300);
  for (const s of G.spans) {
    assert.ok(s.first <= s.last, s.name);
    assert.ok(!/^(New France|New Netherland|Province of Quebec)$/.test(s.name) && !/^(New France|New Netherland|Province of Quebec)$/.test(s.ruler), s.name);
  }
  // No two spans hold one zone on one day.
  const byZone = new Map();
  for (const s of G.spans) for (const z of s.zoneIds) { if (!byZone.has(z)) byZone.set(z, []); byZone.get(z).push(s); }
  for (const [z, list] of byZone) {
    list.sort((a, b) => (a.from < b.from ? -1 : 1));
    for (let i = 1; i < list.length; i++) assert.ok(list[i].from > list[i - 1].to, z + " is held by " + list[i - 1].name + " and " + list[i].name + " on " + list[i].from);
  }
});

test("names and rulers are the builder's, or listed as new", () => {
  const eras = new URL("../data/eras.json", import.meta.url);
  const known = new Set(JSON.parse(readFileSync(eras, "utf8")).polities.map((p) => p[0]));
  const fresh = new Set(CAR_NEW_NAMES);
  // (Once a build has run, the names listed as new are in the data too, so "new" cannot be tested against it: the list stays as the
  // record of what the table added.)
  const O = carOwners();
  for (const [k, tl] of Object.entries(O)) for (const [, a] of tl) {
    if (a.name) assert.ok(known.has(a.name) || fresh.has(a.name), k + ": " + a.name + " is neither the builder's nor listed as new");
    if (a.ruler) assert.ok(known.has(a.ruler), k + ": the ruler " + a.ruler + " is not a polity of the builder's");
    for (const c of a.claims || []) assert.ok(known.has(c), k + ": the claimant " + c + " is not a polity of the builder's");
  }
});

test("no colony carries another colony's name", () => {
  for (const r of carRows()) for (let y = CAR_FROM; y <= CAR_TO; y++) {
    const a = at(r.zones[0], y);
    assert.ok(!/^(New France|New Netherland|Province of Quebec|Spanish Empire|British Colonial Empire|English Colonial Empire|Portuguese Empire)$/.test(a.name || "") || (a.name === "Spanish Empire" && /^BLZ|^HND\/BAYISLANDS|^COL/.test(r.zones[0])),
      r.zones[0] + " in " + y + " is " + a.name);
  }
});

test("the French and British islands", () => {
  assert.equal(name("FRA/GUADELOUPE", 1790), "Guadeloupe");
  assert.equal(ruler("FRA/GUADELOUPE", 1790), "Kingdom of France");
  assert.equal(ruler("FRA/GUADELOUPE", 1760), "Kingdom of Great Britain");
  assert.equal(ruler("FRA/GUADELOUPE", 1811), "United Kingdom");
  assert.equal(at("FRA/GUADELOUPE", 1811).status, 4);
  assert.equal(ruler("FRA/GUADELOUPE", 1820), "Bourbon Kingdom of France");
  assert.equal(ruler("FRA/MARTINIQUE", 1750), "Kingdom of France");
  assert.equal(ruler("FRA/MARTINIQUE", 1762), "Kingdom of Great Britain");
  assert.equal(ruler("FRA/MARTINIQUE", 1795), "Kingdom of Great Britain");
  assert.equal(ruler("FRA/MARTINIQUE", 1810), "United Kingdom");
  assert.equal(ruler("FRA/MARTINIQUE", 1816), "Bourbon Kingdom of France");
  assert.equal(name("BRB/BRB", 1640), "Barbados");
  assert.equal(ruler("BRB/BRB", 1655), "Commonwealth of England");
  assert.equal(name("JAM/SOUTH", 1600), "Spanish Jamaica");
  assert.equal(ruler("JAM/SOUTH", 1600), "Kingdom of Spain");
  assert.equal(name("JAM/SOUTH", 1655), "Jamaica");
  assert.equal(ruler("JAM/SOUTH", 1655), "Commonwealth of England");
  assert.equal(name("JAM/COCKPIT", 1700), "Jamaican Maroons");
  assert.equal(at("JAM/COCKPIT", 1700).people, 1);
  assert.equal(name("JAM/COCKPIT", 1740), "Jamaica");
  assert.equal(name("JAM/BLUEMTNS", 1740), "Jamaica");
});

test("St Kitts and Saint Martin as their halves", () => {
  assert.equal(name("KNA/ENGLISH", 1628), "Saint Kitts");
  assert.equal(ruler("KNA/ENGLISH", 1628), "Kingdom of England");
  assert.equal(name("KNA/CAPESTERRE", 1628), "Saint-Christophe");
  assert.equal(ruler("KNA/BASSETERRE", 1640), "Kingdom of France");
  assert.equal(ruler("KNA/BASSETERRE", 1655), "Hospitaller Malta");
  for (const z of ["KNA/ENGLISH", "KNA/CAPESTERRE", "KNA/BASSETERRE"]) for (const y of [1713, 1750, 1790]) {
    assert.equal(name(z, y), "Saint Kitts", z + " " + y);
    assert.ok(/Great Britain|England/.test(ruler(z, y)), z + " " + y);
  }
  assert.equal(ruler("KNA/ENGLISH", 1782), "Kingdom of France");
  assert.equal(at("KNA/ENGLISH", 1782).status, 4);
  assert.equal(name("MAF/MAF", 1700), "Saint-Martin");
  assert.equal(name("SXM/SXM", 1660), "Sint Maarten");
  assert.equal(ruler("SXM/SXM", 1660), "Dutch Republic");
  assert.equal(ruler("SXM/SXM", 1640), "Kingdom of Spain");
});

test("the Danes, the Swedes, and the Dutch", () => {
  assert.notEqual(name("VIR/STTHOMAS", 1671), "Danish West Indies");
  assert.equal(name("VIR/STTHOMAS", 1673), "Danish West Indies");
  assert.equal(ruler("VIR/STTHOMAS", 1673), "Denmark-Norway");
  assert.equal(ruler("VIR/STTHOMAS", 1810), "United Kingdom");
  assert.equal(ruler("VIR/STTHOMAS", 1850), "Kingdom of Denmark");
  assert.notEqual(name("VIR/STCROIX", 1732), "Danish West Indies");
  assert.equal(name("VIR/STCROIX", 1733), "Danish West Indies");
  assert.equal(ruler("VIR/STCROIX", 1660), "Hospitaller Malta");
  assert.equal(ruler("BLM/BLM", 1800), "Kingdom of Sweden");
  assert.equal(ruler("BLM/BLM", 1880), "French Third Republic");
  assert.equal(ruler("CUW/CUW", 1600), "Kingdom of Spain");
  assert.equal(ruler("CUW/CUW", 1635), "Dutch Republic");
  assert.equal(ruler("CUW/CUW", 1808), "United Kingdom");
  assert.equal(ruler("CUW/CUW", 1815), "United Kingdom");
  assert.equal(ruler("CUW/CUW", 1816), "Netherlands");
  assert.equal(name("CUW/CUW", 1850), "Curaçao and Dependencies");
  assert.equal(name("NLD/STATIA", 1700), "Sint Eustatius");
  assert.equal(ruler("NLD/STATIA", 1700), "Dutch Republic");
  assert.equal(ruler("NLD/STATIA", 1812), "United Kingdom");
});

test("Puerto Rico Spanish from Caparra, and Cuba's conquest", () => {
  // Ponce de León founded Caparra in August 1508, so on the map (1 July) Puerto Rico is Spanish from 1509.
  for (let y = 1509; y <= 1885; y++) assert.ok(/Castile|Spain|Spanish/.test(ruler("PRI/CAPARRA", y)), "Puerto Rico in " + y);
  assert.equal(name("PRI/CAPARRA", 1600), "Puerto Rico");
  assert.equal(name("PRI/REST", 1510), "Taíno");
  assert.equal(name("PRI/REST", 1512), "Puerto Rico");
  assert.equal(name("CUB/BARACOA", 1512), "Cuba");
  assert.equal(name("CUB/HAVANA", 1512), "Taíno");
  assert.equal(name("CUB/HAVANA", 1516), "Cuba");
  assert.equal(name("CUB/PINAR", 1500), "Guanahatabey");
  assert.equal(ruler("CUB/HAVANA", 1762), "Kingdom of Spain");
  assert.equal(ruler("CUB/HAVANA", 1763), "Kingdom of Spain");
});

test("Hispaniola: the conquest, the devastaciones, the French, Haiti, and Santo Domingo", () => {
  assert.equal(name("DOM/SANTODOMINGO", 1497), "Santo Domingo");
  assert.equal(ruler("DOM/SANTODOMINGO", 1497), "Crown of Castile");
  assert.equal(name("HTI/OUEST", 1500), "Taíno");
  assert.equal(name("HTI/OUEST", 1505), "Santo Domingo");
  assert.ok(at("HTI/OUEST", 1620).empty, "Léogâne in 1620");
  assert.equal(name("HTI/OUEST", 1690), "Saint-Domingue");
  assert.equal(ruler("HTI/OUEST", 1690), "Kingdom of France");
  assert.equal(name("HTI/TORTUGA", 1665), "Saint-Domingue");
  assert.equal(ruler("HTI/TORTUGA", 1665), "Kingdom of France");
  assert.equal(name("HTI/OUEST", 1810), "Republic of Haiti");
  assert.equal(name("HTI/NORD", 1815), "Kingdom of Haiti");
  assert.equal(name("DOM/SANTODOMINGO", 1700), "Santo Domingo");
  assert.equal(ruler("DOM/SANTODOMINGO", 1700), "Kingdom of Spain");
  assert.equal(ruler("DOM/SANTODOMINGO", 1800), "French Consulate");
  assert.equal(name("DOM/SANTODOMINGO", 1830), "Republic of Haiti");
  assert.equal(name("DOM/SANTODOMINGO", 1850), "Dominican Republic");
  assert.equal(name("DOM/SANTODOMINGO", 1863), "Santo Domingo");
  assert.equal(ruler("DOM/SANTODOMINGO", 1863), "Kingdom of Spain");
  assert.equal(name("DOM/SANTODOMINGO", 1866), "Dominican Republic");
  assert.equal(name("DOM/BAHORUCO", 1525), "Taíno");
  assert.equal(name("DOM/BAHORUCO", 1535), "Santo Domingo");
});

test("Tobago, Trinidad, the neutral islands, and the Kalinago", () => {
  assert.equal(ruler("TTO/TOBAGOW", 1640), "Kingdom of England");
  assert.equal(ruler("TTO/TOBAGOW", 1656), "Duchy of Courland");
  assert.equal(ruler("TTO/TOBAGOE", 1656), "Dutch Republic");
  assert.equal(ruler("TTO/TOBAGOW", 1660), "Dutch Republic");
  assert.equal(at("TTO/TOBAGOW", 1700).status, 6);
  assert.equal(ruler("TTO/TOBAGOW", 1770), "Kingdom of Great Britain");
  assert.equal(ruler("TTO/TOBAGOW", 1790), "Kingdom of France");
  assert.equal(ruler("TTO/TOBAGOW", 1810), "United Kingdom");
  assert.equal(ruler("TTO/TRINIDAD", 1796), "Kingdom of Spain");
  assert.equal(ruler("TTO/TRINIDAD", 1797), "Kingdom of Great Britain");
  for (const z of ["DMA/DMA", "VCT/LEEWARD"]) {
    assert.equal(name(z, 1700), "Kalinago", z);
    assert.equal(at(z, 1700).people, 1, z);
    assert.equal(ruler(z, 1765), "Kingdom of Great Britain", z);
  }
  assert.equal(name("VCT/WINDWARD", 1780), "Garifuna");
  assert.equal(ruler("VCT/WINDWARD", 1800), "Kingdom of Great Britain");
  assert.equal(name("HND/BAYISLANDS", 1798), "Garifuna");
  assert.equal(at("LCA/LCA", 1750).status, 6);
  assert.equal(name("GRD/REST", 1652), "Kalinago");
  assert.equal(ruler("GRD/REST", 1655), "Kingdom of France");
  assert.equal(name("KNA/ENGLISH", 1620), "Kalinago");
});

test("the Bahamas, the Caymans, and Bermuda", () => {
  assert.equal(name("BHS/OUT", 1500), "Lucayan");
  assert.ok(at("BHS/OUT", 1600).empty);
  assert.ok(at("BHS/ELEUTHERA", 1600).empty);
  assert.equal(name("BHS/ELEUTHERA", 1649), "Eleuthera");
  assert.equal(name("BHS/NEWPROVIDENCE", 1667), "Bahamas");
  assert.equal(name("BHS/OUT", 1671), "Bahamas");
  assert.equal(name("TCA/TCA", 1500), "Lucayan");
  assert.ok(at("CYM/CYM", 1600).empty);
  assert.equal(name("CYM/CYM", 1700), "Cayman Islands");
  assert.ok(at("BMU/BMU", 1700).empty, "Bermuda is the small territories' table's");
  assert.equal(name("COL/PROVIDENCE", 1635), "Providence Island");
  assert.ok(at("COL/PROVIDENCE", 1500).empty);
});

test("the Guianas, Belize, and the Mosquito Coast", () => {
  assert.equal(ruler("FRA/CAYENNE", 1660), "Dutch Republic");
  assert.equal(ruler("FRA/CAYENNE", 1665), "Kingdom of France");
  assert.equal(ruler("FRA/CAYENNE", 1812), "Kingdom of Portugal");
  assert.equal(ruler("FRA/CAYENNE", 1818), "Bourbon Kingdom of France");
  assert.equal(name("SUR/CORE", 1655), "Willoughbyland");
  assert.equal(ruler("SUR/CORE", 1655), "Commonwealth of England");
  assert.equal(ruler("SUR/CORE", 1660), "Kingdom of England");
  assert.equal(name("SUR/CORE", 1667), "Surinam");
  assert.equal(ruler("SUR/CORE", 1667), "Dutch Republic");
  assert.equal(ruler("SUR/CORE", 1810), "United Kingdom");
  assert.equal(ruler("SUR/CORE", 1820), "Netherlands");
  assert.equal(name("GUY/DEMERARA", 1800), "Demerara");
  assert.equal(ruler("GUY/DEMERARA", 1800), "Kingdom of Great Britain");
  assert.equal(name("GUY/BERBICE", 1840), "British Guiana");
  assert.equal(name("GUY/RUPUNUNI", 1700), "Wapishana");
  assert.equal(name("BLZ/BELIZE", 1670), "Belize");
  assert.equal(ruler("BLZ/BELIZE", 1670), "Kingdom of England");
  assert.equal(name("BLZ/CAYO", 1700), "Maya");
  assert.equal(name("BLZ/BELIZE", 1870), "British Honduras");
  for (let y = 1445; y < 1687; y++) assert.equal(name("NIC/NORTH", y), "Miskito", "Miskito " + y);
  assert.equal(name("NIC/NORTH", 1750), "Mosquito Kingdom");
  assert.equal(at("NIC/NORTH", 1750).status, 2);
});

test("peoples keep one name through the years", () => {
  const PEOPLE = new Map();
  for (const [k, tl] of Object.entries(carOwners())) for (const [, a] of tl) if (a.people) {
    if (!PEOPLE.has(a.wiki)) PEOPLE.set(a.wiki, a.name);
    assert.equal(PEOPLE.get(a.wiki), a.name, k);
  }
  assert.ok(PEOPLE.size >= 15);
});

test("the built data shows the table at the brief's places and years (CAR_FRAME_DATA)", async (t) => {
  const dir = process.env.CAR_FRAME_DATA, modules = process.env.NODE_MODULES;
  if (!dir || !existsSync(new URL("file://" + dir + "/eras.json")) || !modules) return t.skip("set CAR_FRAME_DATA to a build's folder and NODE_MODULES to measure the built data");
  const { measure, ISLANDS, TABLE_PLACES, TABLE_YEARS } = await import("./caribbean-frame.mjs");
  const req = createRequire(modules + "/"), client = req("topojson-client"), d3 = req("d3-geo");
  const topo = JSON.parse(readFileSync(new URL("./caribbean-zones.json", import.meta.url), "utf8"));
  const zones = topo.objects.zones.geometries.map((g) => client.feature(topo, g));
  const pts = TABLE_PLACES.map((n) => ({ n, ll: ISLANDS[n] }));
  const m = measure(dir, pts, TABLE_YEARS[0], TABLE_YEARS[TABLE_YEARS.length - 1]);
  const bad = [];
  pts.forEach((p, k) => {
    const z = zones.find((f) => d3.geoContains(f, p.ll));
    if (!z || z.properties.z === "BMU/BMU") return;
    for (const y of TABLE_YEARS) {
      // The builder's last names (LAST_NAME): Denmark from 1814, Haiti from 1859. A span that ends or starts within the year has its
      // days, which the measure by years does not see, so the holder on 1 January or 31 December counts too.
      const keyOf = (a) => (a.empty ? "" : a.name.replace(/^Republic of Haiti$/, y >= 1859 ? "Haiti" : "$&") + (a.ruler ? " [" + a.ruler.replace(/^Kingdom of Denmark$/, "Denmark") + "]" : "") + (a.people ? " (people)" : ""));
      const want = ["07-01", "01-01", "12-31"].map((md) => keyOf(carAt(z.properties.z, y, md)));
      const got = m.years[y - TABLE_YEARS[0]].keys[k];
      if (!want.includes(got)) bad.push(p.n + " " + y + ": " + (got || "nobody") + ", the table " + (want[0] || "nobody"));
    }
  });
  assert.deepEqual(bad, []);
});
