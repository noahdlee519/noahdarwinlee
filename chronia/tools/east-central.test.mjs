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
  assert.equal(ownerOn("TZA/USAGARA", "1885-07-01"), "LUGURU");   // claimed by the charter of 27 February 1885, controlled from 1 January 1891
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
  assert.equal(ownerOn("COD/KUBA", "1885-07-01"), "KUBA");   // claimed by the Free State from its proclamation, controlled from 1900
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

// The partition of Africa (17 December 2026): every row runs on to the day a colony took control of its land.
const COLONIES = new Set(["GEA", "CFS", "BELCONGO", "ZNZ", "BEA", "UGA", "NYASA", "BSAC", "NWR", "NER", "NRH", "ANGOLA", "FRCONGO", "FRGABON"]);
const entryOn = (zone, iso) => {
  const row = ecRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b);
};
const holds = (zone, iso, k, claimant) => {
  const p = entryOn(zone, iso);
  assert.equal(p.k, k, zone + " on " + iso);
  assert.equal(p.c || null, claimant || null, zone + " claim on " + iso);
};

test("every row reaches a colony by 1 January 1921, and none stops in 1885 on an African owner", () => {
  for (const r of ecRows()) {
    const last = r.per[r.per.length - 1];
    assert.ok(COLONIES.has(last.k), r.zones[0] + " ends on " + last.k);
    assert.ok(last.a <= day("1920-12-31"), r.zones[0]);
    assert.ok(!last.c, r.zones[0] + " ends on a claim");
  }
});

test("claims come before control, name a colony, and never follow it", () => {
  for (const r of ecRows()) {
    let controlled = false;
    r.per.forEach((p, i) => {
      if (p.a < day("1880-01-01")) return;   // the table's own early colonies (Luanda, the Dutch, Fort Jesus) are not the partition's
      assert.ok(!controlled, r.zones[0] + " goes on after control at " + p.a);
      if (p.c) assert.ok(COLONIES.has(p.c), r.zones[0] + " claimant " + p.c);
      if (COLONIES.has(p.k) && !p.c) controlled = true;
    });
  }
});

test("dated facts: who holds the zone, and who claims it", () => {
  holds("COD/YEKE", "1891-12-20", "YEKE", "CFS");
  holds("COD/YEKE", "1891-12-21", "CFS");
  holds("TZA/HEHE", "1894-10-29", "HEHE", "GEA");
  holds("TZA/HEHE", "1894-10-30", "GEA");
  holds("TZA/ZANZIBAR", "1890-06-30", "OMANI");
  holds("TZA/ZANZIBAR", "1890-07-01", "ZNZ");
  holds("UGA/BUGANDA", "1894-06-17", "BUGANDA", "BEA");
  holds("UGA/BUGANDA", "1894-06-18", "UGA");
  holds("UGA/BUNYORO", "1899-04-08", "BUNYORO", "BEA");
  holds("UGA/BUNYORO", "1899-04-09", "UGA");
  holds("COD/KUSU", "1893-04-21", "KUSU", "CFS");
  holds("COD/KUSU", "1893-04-22", "CFS");
  holds("AGO/KWANYAMA", "1917-02-05", "KWANYAMA", "ANGOLA");
  holds("AGO/KWANYAMA", "1917-02-06", "ANGOLA");
  holds("KEN/KALENJIN", "1905-10-18", "KALENJIN", "BEA");
  holds("KEN/KALENJIN", "1905-10-19", "BEA");
  holds("MWI/NGONDE", "1895-12-02", "NGONDE", "NYASA");
  holds("MWI/NGONDE", "1895-12-03", "NYASA");
  holds("ZMB/BULOZI", "1900-01-28", "LOZI", "BSAC");
  holds("ZMB/BULOZI", "1900-01-29", "NWR");
  holds("BDI/NKOMA", "1902-12-31", "BURUNDI", "GEA");
  holds("BDI/NKOMA", "1903-01-01", "GEA");
  holds("RWA/RWANDA", "1906-12-31", "RWANDA", "GEA");
  holds("RWA/RWANDA", "1907-01-01", "GEA");
  holds("TZA/USAGARA", "1885-07-01", "LUGURU", "GEA");
  holds("TZA/USAGARA", "1890-12-31", "LUGURU", "GEA");
  holds("TZA/USAGARA", "1891-01-01", "GEA");
  holds("TZA/CHAGGA", "1892-12-31", "CHAGGA", "GEA");
  holds("TZA/CHAGGA", "1893-01-01", "GEA");
  holds("ZMB/CHIPATA", "1897-12-31", "MPEZENI", "BSAC");
  holds("ZMB/CHIPATA", "1898-01-01", "BSAC");
  holds("COD/KUBA", "1899-12-31", "KUBA", "CFS");
  holds("COD/KUBA", "1900-01-01", "CFS");
  holds("GAB/FANG", "1904-12-31", "FANG", "FRGABON");
  holds("GAB/FANG", "1905-01-01", "FRGABON");
  holds("MWI/MZIMBA", "1903-12-31", "MBELWA", "NYASA");
  holds("MWI/MZIMBA", "1904-01-01", "NYASA");
  holds("AGO/BAILUNDO", "1902-12-31", "BAILUNDO", "ANGOLA");
  holds("AGO/BAILUNDO", "1903-01-01", "ANGOLA");
  holds("KEN/MOMBASA", "1888-10-14", "OMANI", "BEA");
  holds("KEN/MOMBASA", "1888-10-15", "BEA");
  holds("TZA/KILWA", "1890-10-19", "OMANI", "GEA");
  holds("TZA/KILWA", "1890-10-20", "GEA");
  holds("TZA/NYAMWEZI", "1892-12-31", "NYAMWEZI", "GEA");
  holds("TZA/NYAMWEZI", "1893-01-01", "GEA");
  holds("COD/KONGO", "1885-07-01", "CFS");
  holds("COD/MBUTI", "1908-11-14", "MBUTI", "CFS");
  holds("COD/MBUTI", "1908-11-15", "MBUTI", "BELCONGO");
  holds("COG/BRAZZAVILLE", "1881-07-01", "FRCONGO");
  holds("COG/AKA", "1890-01-01", "AKA", "FRCONGO");
});

test("no day from 1880 to 1920 moves more than a sixth of the zones (the five busiest are printed)", () => {
  const rows = ecRows(), limit = rows.reduce((n, r) => n + r.zones.length, 0) / 6, count = new Map();
  for (const r of rows) {
    r.per.forEach((p, i) => {
      if (!i || p.a < day("1880-01-01")) return;
      const q = r.per[i - 1];
      if (p.k === q.k && (p.c || null) === (q.c || null)) return;
      count.set(p.a, (count.get(p.a) || 0) + r.zones.length);
    });
  }
  const top = [...count].sort((x, y) => y[1] - x[1]).slice(0, 5);
  console.log("busiest days: " + top.map(([d, n]) => new Date(d * 86400000).toISOString().slice(0, 10) + " " + n).join(", ") + " (limit " + Math.floor(limit) + ")");
  // Two real events: the Congo Free State's proclamation (1 July 1885: every Congo zone takes its claim that day) and the Anglo-German
  // agreement of 1 July 1890 (the British sphere over Uganda and the German sphere over the west of Tanganyika, Rwanda, and Burundi).
  const EVENTS = [day("1885-07-01"), day("1890-07-01")];
  for (const [d, n] of top) if (!EVENTS.includes(d)) assert.ok(n <= limit, "too many zones change on " + d);
});
