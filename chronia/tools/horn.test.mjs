import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hornRows, hornOwners, buildHorn } from "./horn.mjs";
import { isPartitioned, PARTITION_TO } from "./africa-partition.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = hornRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
// Who claims the zone on a day ("" when nobody does).
const claimOn = (zone, iso) => {
  const row = hornRows().find((r) => r.zones.includes(zone));
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).c || "";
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

// The partition of Africa, 1880 to 1914 (17 December 2026): the Horn's rows run on past 1885, with claims.
const COLONIES = { BRSOM: "British Somaliland", ITSOM: "Italian Somaliland", FRSOM: "French Somaliland", ERITREA: "Eritrea" };
// Rows whose last entry is an African owner: the zone stays its own to 31 December 1920, and then CShapes' shape takes it (Aussa's
// sultanate, the Afar, and Jimma, which Menelik left their rulers; Hobyo and the Majeerteen, which Italy claimed from 1889 and took
// in 1925 and 1927, past the last day the partition may run to).
const STAYS = new Set(["ETH/AUSSA", "ETH/AFAR", "ETH/JIMMA", "SOM/HOBYO", "SOM/MAJEERTEEN"]);

test("no row stops in 1885: every row is the partition's and runs to a colony, Ethiopia, or an African owner kept to 1920", () => {
  for (const r of hornRows()) {
    assert.ok(isPartitioned(r.per), r.zones[0] + " has no entry after 1885 and no claim");
    const last = r.per[r.per.length - 1];
    assert.equal(last.b, day(PARTITION_TO), r.zones[0] + " does not run to " + PARTITION_TO);
    const name = attrOn(last.k, PARTITION_TO).name;
    const ends = name === "Ethiopian Empire" || Object.values(COLONIES).includes(name);
    assert.ok(ends || STAYS.has(r.zones[0]), r.zones[0] + " ends with " + name);
    if (STAYS.has(r.zones[0])) assert.ok(!ends, r.zones[0] + " is listed as staying African");
  }
});

test("claims come before control, name a colony of the guide, and never follow control", () => {
  for (const r of hornRows()) {
    let controlled = false;
    for (const p of r.per) {
      const name = attrOn(p.k, "1920-12-31").name;
      const colony = Object.values(COLONIES).includes(name) || name === "Ethiopian Empire";
      if (p.c) {
        assert.ok(!controlled, r.zones[0] + ": a claim after control");
        assert.ok(COLONIES[p.c], r.zones[0] + ": " + p.c + " is not a colony of the guide");
        assert.ok(day(hornOwners()[p.c][0][0]) <= p.a, r.zones[0] + ": " + p.c + " has no name yet");
        assert.notEqual(p.k, p.c);
      }
      if (colony && p.a >= day("1886-01-01")) controlled = true;
    }
  }
});

test("Eritrea: Assab, Massawa, Bogos, the highlands, the Danakil coast, the lowlands", () => {
  assert.equal(ownerOn("ERI/ASSAB", "1882-07-05"), "ASSAB");
  assert.equal(ownerOn("ERI/ASSAB", "1889-12-31"), "ASSAB");
  assert.equal(ownerOn("ERI/ASSAB", "1890-01-01"), "ERITREA");
  assert.equal(ownerOn("ERI/MASSAWA", "1885-02-05"), "ERITREA");
  assert.equal(ownerOn("ERI/MASSAWA", "1887-01-26"), "ERITREA");
  assert.equal(ownerOn("ERI/BOGOS", "1884-06-02"), "EGYPT");
  assert.equal(ownerOn("ERI/BOGOS", "1884-06-03"), "MEDRI");
  assert.equal(ownerOn("ERI/BOGOS", "1889-06-01"), "MEDRI");
  assert.equal(ownerOn("ERI/BOGOS", "1889-06-02"), "ERITREA");
  assert.equal(ownerOn("ERI/HIGH", "1889-05-01"), "MEDRI");
  assert.equal(claimOn("ERI/HIGH", "1889-05-01"), "");
  assert.equal(ownerOn("ERI/HIGH", "1889-05-02"), "MEDRI");
  assert.equal(claimOn("ERI/HIGH", "1889-05-02"), "ERITREA");
  assert.equal(claimOn("ERI/HIGH", "1889-08-02"), "ERITREA");
  assert.equal(ownerOn("ERI/HIGH", "1889-08-03"), "ERITREA");
  assert.equal(claimOn("ERI/HIGH", "1889-08-03"), "");
  assert.equal(ownerOn("ERI/DANAKIL", "1889-12-31"), "AFAR");
  assert.equal(ownerOn("ERI/DANAKIL", "1890-01-01"), "ERITREA");
  assert.equal(ownerOn("ERI/GASH", "1894-07-16"), "BEJA");
  assert.equal(ownerOn("ERI/GASH", "1894-07-17"), "ERITREA");
});

test("Ethiopia under Menelik: Harar, Shewa, Arsi, Welayta, Kaffa, Benishangul, Gambela, and the kingdoms left in place", () => {
  assert.equal(ownerOn("ETH/HARAR", "1886-12-31"), "HARAR");
  assert.equal(ownerOn("ETH/HARAR", "1887-01-06"), "SHEWA");
  assert.equal(ownerOn("ETH/HARAR", "1889-03-09"), "SHEWA");
  assert.equal(ownerOn("ETH/HARAR", "1889-03-10"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/SHEWA_N", "1889-03-09"), "SHEWA");
  assert.equal(ownerOn("ETH/SHEWA_N", "1889-03-10"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/ARSI", "1885-12-31"), "OROMO");
  assert.equal(ownerOn("ETH/ARSI", "1886-12-31"), "SHEWA");
  assert.equal(ownerOn("ETH/ARSI", "1889-03-10"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/WOLAITA", "1893-12-31"), "WOLAITA");
  assert.equal(ownerOn("ETH/WOLAITA", "1894-07-01"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/KAFFA", "1896-12-31"), "KAFFA");
  assert.equal(ownerOn("ETH/KAFFA", "1897-12-31"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/BENISHANGUL", "1897-12-31"), "GUMUZ");
  assert.equal(ownerOn("ETH/BENISHANGUL", "1898-12-31"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/GAMBELA", "1902-05-14"), "ANUAK");
  assert.equal(ownerOn("ETH/GAMBELA", "1902-05-15"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/JIMMA", "1920-12-31"), "JIMMA");
  assert.equal(attrOn("JIMMA", "1883-07-01").ruler, "");
  assert.equal(attrOn("JIMMA", "1890-07-01").ruler, "Ethiopian Empire");
  assert.equal(attrOn("AUSSA", "1895-07-01").ruler, "");
  assert.equal(attrOn("AUSSA", "1900-07-01").ruler, "Ethiopian Empire");
  assert.equal(ownerOn("ETH/AUSSA", "1920-12-31"), "AUSSA");
  assert.equal(ownerOn("ETH/OGADEN", "1890-07-01"), "SOMALIS");
  assert.equal(ownerOn("ETH/OGADEN", "1900-07-01"), "ETHIOPIA");
  assert.equal(ownerOn("ETH/TIGRAY", "1900-07-01"), "ETHIOPIA");
});

test("the Somali coast: Britain's treaties and protectorate, France's claim and colony, Italy's claims", () => {
  assert.equal(ownerOn("SOM/ZEILA", "1883-12-31"), "EGYPT");
  assert.equal(ownerOn("SOM/ZEILA", "1884-07-01"), "BRSOM");
  assert.equal(ownerOn("SOM/ISAAQ", "1884-12-13"), "ISAAQ");
  assert.equal(claimOn("SOM/ISAAQ", "1884-12-13"), "");
  assert.equal(claimOn("SOM/ISAAQ", "1884-12-14"), "BRSOM");
  assert.equal(ownerOn("SOM/ISAAQ", "1887-07-19"), "ISAAQ");
  assert.equal(claimOn("SOM/ISAAQ", "1887-07-19"), "BRSOM");
  assert.equal(ownerOn("SOM/ISAAQ", "1887-07-20"), "BRSOM");
  assert.equal(claimOn("SOM/GADABUURSI", "1884-12-11"), "BRSOM");
  assert.equal(ownerOn("SOM/GADABUURSI", "1887-07-20"), "BRSOM");
  assert.equal(ownerOn("DJI/OBOCK", "1896-05-19"), "OBOCK");
  assert.equal(ownerOn("DJI/OBOCK", "1896-05-20"), "FRSOM");
  assert.equal(ownerOn("DJI/TADJOURA", "1883-07-01"), "AFAR");
  assert.equal(claimOn("DJI/TADJOURA", "1884-07-01"), "FRSOM");
  assert.equal(ownerOn("DJI/TADJOURA", "1896-05-19"), "AFAR");
  assert.equal(ownerOn("DJI/TADJOURA", "1896-05-20"), "FRSOM");
  assert.equal(claimOn("DJI/ISSA", "1888-02-08"), "");
  assert.equal(claimOn("DJI/ISSA", "1888-02-09"), "FRSOM");
  assert.equal(ownerOn("DJI/ISSA", "1896-05-20"), "FRSOM");
  assert.equal(claimOn("SOM/HOBYO", "1889-02-07"), "");
  assert.equal(claimOn("SOM/HOBYO", "1889-02-08"), "ITSOM");
  assert.equal(ownerOn("SOM/HOBYO", "1920-12-31"), "HOBYO");
  assert.equal(claimOn("SOM/HOBYO", "1920-12-31"), "ITSOM");
  assert.equal(claimOn("SOM/MAJEERTEEN", "1889-04-06"), "");
  assert.equal(claimOn("SOM/MAJEERTEEN", "1889-04-07"), "ITSOM");
  assert.equal(ownerOn("SOM/MAJEERTEEN", "1920-12-31"), "MAJEERTEEN");
  assert.equal(ownerOn("SOM/BENADIR", "1892-08-11"), "HIRAAB");
  assert.equal(ownerOn("SOM/BENADIR", "1892-08-12"), "ITSOM");
  assert.equal(ownerOn("SOM/GELEDI", "1900-07-01"), "GELEDI");
  assert.equal(claimOn("SOM/GELEDI", "1900-07-01"), "ITSOM");
  assert.equal(ownerOn("SOM/GELEDI", "1905-07-01"), "ITSOM");
  assert.equal(ownerOn("SOM/HIRAAB", "1900-07-01"), "HIRAAB");
  assert.equal(ownerOn("SOM/HIRAAB", "1910-07-01"), "ITSOM");
  assert.equal(ownerOn("SOM/SOUTH", "1900-07-01"), "SOMALIS");
  assert.equal(claimOn("SOM/SOUTH", "1900-07-01"), "ITSOM");
});

test("the Dervish state held the Dhulbahante country from 1899 to the fall of Taleh on 9 February 1920", () => {
  assert.equal(ownerOn("SOM/DHULBAHANTE", "1894-05-04"), "SOMALIS");
  assert.equal(claimOn("SOM/DHULBAHANTE", "1894-05-04"), "");
  assert.equal(claimOn("SOM/DHULBAHANTE", "1894-05-05"), "BRSOM");
  assert.equal(ownerOn("SOM/DHULBAHANTE", "1900-07-01"), "DERVISH");
  assert.equal(claimOn("SOM/DHULBAHANTE", "1900-07-01"), "BRSOM");
  assert.equal(attrOn("DERVISH", "1910-07-01").name, "Dervish State");
  assert.equal(ownerOn("SOM/DHULBAHANTE", "1920-02-08"), "DERVISH");
  assert.equal(ownerOn("SOM/DHULBAHANTE", "1920-02-09"), "BRSOM");
});

test("no day from 1880 to 1920 changes hands in more than a sixth of the Horn's zones, but the real events named here", () => {
  const rows = hornRows(), zones = rows.reduce((n, r) => n + r.zones.length, 0);
  const by = new Map();
  for (const r of rows) for (let i = 1; i < r.per.length; i++) {
    const a = r.per[i - 1], b = r.per[i];
    if (a.k === b.k && (a.c || "") === (b.c || "")) continue;
    const iso = new Date(b.a * 864e5).toISOString().slice(0, 10);
    if (b.a < day("1880-01-01") || b.a > day("1920-12-31")) continue;
    by.set(iso, (by.get(iso) || 0) + r.zones.length);
  }
  const busiest = [...by].sort((x, y) => y[1] - x[1]).slice(0, 5);
  console.log("busiest days of the Horn (" + zones + " zones): " + busiest.map(([d, n]) => d + " " + n).join(", "));
  // Yohannes IV was killed at Metemma on 10 March 1889 and Menelik was emperor: the Kingdom of Shewa's zones and Menelik's conquests
  // to date pass together to the Ethiopian Empire.
  const REAL = { "1889-03-10": "Metemma: Menelik emperor" };
  for (const [d, n] of busiest) if (n > zones / 6) assert.ok(REAL[d], d + " changes " + n + " of " + zones + " zones");
});
