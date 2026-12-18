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
  assert.equal(ownerOn("NAM/KARAS", "1885-07-01"), "NAMA"); // claimed by Germany since 1884, not yet its own
  assert.equal(attrOn("NGWATO", "1885-07-01").ruler, "United Kingdom");
});

// The partition of Africa, 1880 to 1914 (17 December 2026): every zone's timeline runs on to the day a colonial power took
// control of it, with the claim that came before.
const rowOf = (zone) => { const r = saRows().find((x) => x.zones.includes(zone)); assert.ok(r, "no row for " + zone); return r; };
const stateOn = (zone, iso) => {
  const d = day(iso), p = rowOf(zone).per.find((q) => q.a <= d && d <= q.b);
  assert.ok(p, zone + " has no entry on " + iso);
  return { k: p.k, c: p.c || null };
};
// The owners that are a colony or a state CShapes draws from 1886 (the guide's section 3, with the table's own names mapped by
// LAST_NAME): a row that ends in one has reached control. The two French islands end in Madagascar on 6 August 1896.
const CONTROL = new Set(["CAPE", "NATAL", "OFS", "SAR", "BRBECH", "BECHPROT", "PTMOZ", "GSWA", "BSAC", "SWAZILAND", "MADAGASCAR", "BASOTHO",
  "FRSTEMARIE", "FRNOSYBE"]);
const CLAIMANTS = new Set(["PTMOZ", "BSAC", "GSWA", "NATAL", "BECHPROT", "MADAGASCAR"]);
const LATE = day("1920-12-31");
// Rows not under control by 31 December 1920 end on their claim: they pass to the colony on 1 January 1921, as the rows from 1886 have it
// (the guide allows no entry after 1920). Kaokoland was never occupied by Germany and was hardly administered by South Africa.
const UNCONTROLLED = new Set(["NAM/KUNENE"]);

test("partition: every row reaches a colony, and no row stops in 1885 on an African owner", () => {
  const bad = [];
  for (const r of saRows()) {
    const last = r.per[r.per.length - 1];
    if (UNCONTROLLED.has(r.zones[0])) { if (!last.c) bad.push(r.zones[0] + " should end on a claim"); }
    else if (!CONTROL.has(last.k)) bad.push(r.zones[0] + " ends on " + last.k);
    else if (last.a > LATE) bad.push(r.zones[0] + " is handed over after 1920");
    for (const p of r.per) if (p.a > LATE) bad.push(r.zones[0] + " has an entry after 1920");
  }
  assert.deepEqual(bad, []);
});

test("partition: a claim names a colony, comes before control, and never follows it", () => {
  const bad = [];
  for (const r of saRows()) {
    let held = false;
    for (const p of r.per) {
      if (CONTROL.has(p.k) && !p.c) held = true;
      else if (held && p.c) bad.push(r.zones[0] + " is claimed after control");
      if (p.c && !CLAIMANTS.has(p.c)) bad.push(r.zones[0] + " is claimed by " + p.c);
      if (p.c && CONTROL.has(p.k)) bad.push(r.zones[0] + " has a claim on a colony's own land");
      if (p.c && !saOwners()[p.c]) bad.push(r.zones[0] + " has no owner " + p.c);
    }
  }
  assert.deepEqual(bad, []);
});

test("partition: the colonies are named as the rows from 1886 name them", () => {
  const O = saOwners(), name = (k) => attrOn(k, "1900-07-01").name;
  assert.equal(name("BSAC"), "Southern Rhodesia");
  assert.equal(name("BECHPROT"), "Bechuanaland");
  assert.equal(name("SWAZILAND"), "Swaziland");
  assert.equal(name("MADAGASCAR"), "Madagascar");
  assert.equal(name("NATAL"), "Colony of Natal"); // LAST_NAME makes it Natal
  assert.equal(name("GSWA"), "German South West Africa"); // and South West Africa
  assert.equal(name("PTMOZ"), "Portuguese Mozambique"); // and Mozambique
  assert.ok(O.SAR && O.OFS && O.BRBECH);
});

test("partition: Namibia (Germany's claims and the days it took control)", () => {
  assert.deepEqual(stateOn("NAM/KARAS", "1884-04-23"), { k: "NAMA", c: null });
  assert.deepEqual(stateOn("NAM/KARAS", "1884-04-24"), { k: "NAMA", c: "GSWA" }); // Lüderitz's land under protection
  assert.deepEqual(stateOn("NAM/HARDAP", "1885-09-14"), { k: "NAMA", c: null });
  assert.deepEqual(stateOn("NAM/HARDAP", "1885-09-15"), { k: "NAMA", c: "GSWA" }); // the Rehoboth treaty
  assert.deepEqual(stateOn("NAM/HARDAP", "1894-09-14"), { k: "NAMA", c: "GSWA" });
  assert.deepEqual(stateOn("NAM/HARDAP", "1894-09-15"), { k: "GSWA", c: null }); // Hendrik Witbooi submits
  assert.deepEqual(stateOn("NAM/HERERO", "1885-10-21"), { k: "HERERO", c: "GSWA" }); // Maharero's treaty
  assert.deepEqual(stateOn("NAM/HERERO", "1904-08-10"), { k: "HERERO", c: "GSWA" });
  assert.deepEqual(stateOn("NAM/HERERO", "1904-08-11"), { k: "GSWA", c: null }); // the Waterberg
  assert.deepEqual(stateOn("NAM/KHOMAS", "1890-10-17"), { k: "ORLAM", c: "GSWA" });
  assert.deepEqual(stateOn("NAM/KHOMAS", "1890-10-18"), { k: "GSWA", c: null }); // Windhoek founded
  assert.deepEqual(stateOn("NAM/OVAMBO", "1886-12-30"), { k: "OVAMBO", c: "GSWA" }); // the German-Portuguese convention
  assert.deepEqual(stateOn("NAM/OVAMBO", "1915-08-15"), { k: "OVAMBO", c: "GSWA" }); // never occupied by Germany
  assert.deepEqual(stateOn("NAM/KUNENE", "1920-12-31"), { k: "HERERO", c: "GSWA" }); // the colony's from 1 January 1921
  assert.deepEqual(stateOn("NAM/ZAMBEZI", "1890-06-30"), { k: "LOZI", c: null });
  assert.deepEqual(stateOn("NAM/ZAMBEZI", "1890-07-01"), { k: "LOZI", c: "GSWA" }); // the Caprivi Strip on paper
  assert.deepEqual(stateOn("NAM/ZAMBEZI", "1909-01-01"), { k: "GSWA", c: null }); // occupied
  assert.deepEqual(stateOn("NAM/OHANGWENA", "1917-02-05"), { k: "KWANYAMA", c: "GSWA" });
  assert.deepEqual(stateOn("NAM/OHANGWENA", "1917-02-06"), { k: "GSWA", c: null }); // Mandume killed
});

test("partition: Bechuanaland, the Zulu and their neighbours, and Swaziland", () => {
  assert.deepEqual(stateOn("BWA/NGWATO", "1885-03-30"), { k: "NGWATO", c: null });
  assert.deepEqual(stateOn("BWA/NGWATO", "1885-03-31"), { k: "BECHPROT", c: null });
  assert.deepEqual(stateOn("BWA/TAWANA", "1890-06-30"), { k: "TAWANA", c: null });
  assert.deepEqual(stateOn("BWA/TAWANA", "1890-07-01"), { k: "TAWANA", c: "BECHPROT" }); // the Anglo-German agreement
  assert.deepEqual(stateOn("ZAF/ZULU", "1887-05-18"), { k: "ZULUCH", c: null });
  assert.deepEqual(stateOn("ZAF/ZULU", "1887-05-19"), { k: "NATAL", c: null }); // Zululand annexed
  assert.deepEqual(stateOn("ZAF/NEWREP", "1888-07-19"), { k: "NEWREP", c: null });
  assert.deepEqual(stateOn("ZAF/NEWREP", "1888-07-20"), { k: "SAR", c: null }); // joined to the South African Republic
  assert.deepEqual(stateOn("ZAF/TEMBE", "1895-06-11"), { k: "TSONGA", c: "NATAL" }); // Tongaland a protectorate
  assert.deepEqual(stateOn("ZAF/TEMBE", "1897-12-30"), { k: "NATAL", c: null });
  assert.deepEqual(stateOn("ZAF/PONDO", "1893-12-31"), { k: "MPONDO", c: null });
  assert.deepEqual(stateOn("ZAF/PONDO", "1894-01-01"), { k: "CAPE", c: null }); // Pondoland annexed
  assert.deepEqual(stateOn("SWZ/ESWATINI", "1895-02-20"), { k: "SWAZI", c: null });
  assert.deepEqual(stateOn("SWZ/ESWATINI", "1895-02-21"), { k: "SWAZILAND", c: null });
  assert.deepEqual(stateOn("ZAF/OFS", "1885-07-01"), { k: "OFS", c: null }); // the Free State is on the map through 1885
});

test("partition: Rhodesia, Mozambique, and Madagascar", () => {
  assert.deepEqual(stateOn("ZWE/MASHONA", "1889-10-28"), { k: "SHONA", c: null });
  assert.deepEqual(stateOn("ZWE/MASHONA", "1889-10-29"), { k: "SHONA", c: "BSAC" }); // the charter
  assert.deepEqual(stateOn("ZWE/MASHONA", "1890-09-12"), { k: "BSAC", c: null }); // Fort Salisbury
  assert.deepEqual(stateOn("ZWE/MATABELE", "1893-11-03"), { k: "NDEBELE", c: "BSAC" });
  assert.deepEqual(stateOn("ZWE/MATABELE", "1893-11-04"), { k: "BSAC", c: null }); // Bulawayo
  assert.deepEqual(stateOn("MOZ/GAZA", "1891-06-10"), { k: "GAZA", c: null });
  assert.deepEqual(stateOn("MOZ/GAZA", "1891-06-11"), { k: "GAZA", c: "PTMOZ" }); // the Anglo-Portuguese treaty
  assert.deepEqual(stateOn("MOZ/GAZA", "1895-12-29"), { k: "PTMOZ", c: null }); // Chaimite
  assert.deepEqual(stateOn("MOZ/BARWE", "1902-01-01"), { k: "PTMOZ", c: null });
  assert.deepEqual(stateOn("MOZ/ANGOCHE", "1909-12-31"), { k: "ANGOCHE", c: "PTMOZ" });
  assert.deepEqual(stateOn("MOZ/ANGOCHE", "1910-01-01"), { k: "PTMOZ", c: null });
  assert.deepEqual(stateOn("MOZ/YAO", "1911-12-31"), { k: "YAO", c: "PTMOZ" }); // Mataka
  assert.deepEqual(stateOn("MOZ/YAO", "1912-01-01"), { k: "PTMOZ", c: null });
  assert.deepEqual(stateOn("MOZ/MAKUA", "1912-12-31"), { k: "MAKUA", c: "PTMOZ" });
  assert.deepEqual(stateOn("MOZ/MAKUA", "1913-01-01"), { k: "PTMOZ", c: null });
  assert.deepEqual(stateOn("MDG/IMERINA", "1885-12-16"), { k: "MERINA", c: null });
  assert.deepEqual(stateOn("MDG/IMERINA", "1885-12-17"), { k: "MERINA", c: "MADAGASCAR" }); // the treaty
  assert.deepEqual(stateOn("MDG/IMERINA", "1895-09-29"), { k: "MERINA", c: "MADAGASCAR" });
  assert.deepEqual(stateOn("MDG/IMERINA", "1895-09-30"), { k: "MADAGASCAR", c: null }); // Antananarivo taken
  // The two French islands join Madagascar on the annexation.
  for (const z of ["MDG/SAINTEMARIE", "MDG/NOSYBE"]) { assert.equal(stateOn(z, "1896-08-05").k.startsWith("FR"), true); assert.deepEqual(stateOn(z, "1896-08-06"), { k: "MADAGASCAR", c: null }); }
  assert.deepEqual(stateOn("MDG/MENABE", "1885-12-17"), { k: "MENABE", c: "MADAGASCAR" });
  assert.deepEqual(stateOn("MDG/MAHAFALY", "1904-12-31"), { k: "MAHAFALY", c: "MADAGASCAR" });
  assert.deepEqual(stateOn("MDG/MAHAFALY", "1905-01-01"), { k: "MADAGASCAR", c: null });
});

test("partition: no day from 1880 to 1920 changes more than a sixth of the zones", () => {
  // A day's change counts the zones whose owner is not the day before's (a claim that begins or passes on is not a change of owner).
  const zones = saRows().reduce((n, r) => n + r.zones.length, 0), limit = zones / 6, by = new Map();
  for (const r of saRows()) for (let i = 1; i < r.per.length; i++) {
    const p = r.per[i], q = r.per[i - 1];
    if (p.a < day("1880-01-01") || p.a > LATE + 1 || p.k === q.k) continue;
    by.set(p.a, (by.get(p.a) || 0) + r.zones.length);
  }
  const top = [...by].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([d, n]) => new Date(d * 86400000).toISOString().slice(0, 10) + " " + n);
  console.log("busiest days of " + zones + " zones (limit " + Math.floor(limit) + "): " + top.join(", "));
  // The real events that move several zones: the annexation of Madagascar (6 August 1896, the island's Merina zones at once), the Pretoria
  // Convention (3 August 1881, the Transvaal back to the republic), and the end of the Gaza Empire (29 December 1895).
  for (const [d, n] of by) assert.ok(n <= limit, new Date(d * 86400000).toISOString().slice(0, 10) + " changes " + n + " zones");
});
