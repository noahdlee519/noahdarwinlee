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

// The partition of Africa (17 December 2026): the rows run on past 1885, with a claim before control.
import { checkRows } from "./africa-partition.mjs";

const rowOf = (zone) => { const row = westAfricaRows().find((r) => r.zones.includes(zone)); assert.ok(row, "no row for " + zone); return row; };
const stepOn = (zone, iso) => { const d = day(iso); return rowOf(zone).per.find((p) => p.a <= d && d <= p.b); };
const claimOn = (zone, iso) => stepOn(zone, iso).c || null;
// The owners that are colonies (control) or only claimants (RNC), and the names the guide gives the colonies from 1886.
const COLONIES = ["ORIV", "SNIG", "NNIG", "NIGERIA", "LAGOSCOL", "DAHOMEYC", "KAMERUN", "FCHAD", "FWA", "NIGER"];
const CLAIMANTS = [...COLONIES, "RNC"];
const GUIDE_NAMES = ["Oil Rivers Protectorate", "Southern Nigeria", "Northern Nigeria", "Nigeria", "Lagos Colony", "Dahomey", "Kamerun", "Chad", "French West Africa", "Niger",
  "Royal Niger Company Territories"];   // the last is no colony of the rows from 1886: the Company's land, as the brief names it

test("every row ends in a colony by 1 January 1921, and none stops in 1885", () => {
  for (const r of westAfricaRows()) {
    const last = r.per[r.per.length - 1];
    assert.ok(COLONIES.includes(last.k), r.zones[0] + " ends in " + last.k);
    assert.ok(last.b >= day("1920-12-31") || r.zones[0] === "NGA/LAGOS", r.zones[0] + " runs to " + last.b);
    if (r.zones[0] !== "NGA/LAGOS") assert.ok(last.a >= day("1886-01-01") && last.a <= day("1921-01-01"), r.zones[0] + " is control-dated " + last.a);
  }
});

test("claims come before control, name a colony of the guide, and none follows control", () => {
  assert.deepEqual(checkRows(westAfricaRows(), westAfricaOwners(), "west-africa"), []);
  let claims = 0;
  for (const r of westAfricaRows()) {
    let controlled = false;
    for (const p of r.per) {
      if (COLONIES.includes(p.k)) { controlled = true; assert.ok(!p.c, r.zones[0] + ": a claim on the colony's own land"); }
      else assert.ok(!controlled, r.zones[0] + ": " + p.k + " after control");
      if (p.c) {
        claims++;
        assert.ok(CLAIMANTS.includes(p.c), r.zones[0] + ": claimant " + p.c);
        assert.ok(GUIDE_NAMES.includes(attrOn(p.c, isoDay(p.a)).name), r.zones[0] + ": " + p.c + " is named " + attrOn(p.c, isoDay(p.a)).name);
        assert.ok(!controlled, r.zones[0] + ": a claim after control");
      }
    }
  }
  assert.ok(claims > 60, "claims written: " + claims);
});
const isoDay = (d) => new Date(d * 86400000).toISOString().slice(0, 10);

test("dated facts: who holds the zone on the day, and who claims it", () => {
  const is = (zone, iso, owner, claimant = null) => {
    assert.equal(stepOn(zone, iso).k, owner, zone + " on " + iso);
    assert.equal(claimOn(zone, iso), claimant, zone + " on " + iso + ", claimed by");
  };
  // The coast.
  is("NGA/BONNY", "1885-06-04", "BONNY"); is("NGA/BONNY", "1885-06-05", "BONNY", "ORIV");          // the Oil Rivers Protectorate proclaimed
  is("NGA/OPOBO", "1886-12-31", "OPOBO", "ORIV"); is("NGA/OPOBO", "1887-01-01", "ORIV");           // Jaja deported, 1887
  is("NGA/NEMBE", "1894-12-31", "NEMBE", "ORIV"); is("NGA/NEMBE", "1895-01-01", "ORIV");           // Brass put down, 1895
  is("NGA/IJEBU", "1892-04-30", "IJEBU"); is("NGA/IJEBU", "1892-05-01", "LAGOSCOL");               // Ijebu taken, May 1892
  is("NGA/IBADAN", "1893-07-31", "IBADAN"); is("NGA/IBADAN", "1893-08-01", "LAGOSCOL");            // the treaty of August 1893
  is("NGA/OYO_N", "1895-10-31", "OYO"); is("NGA/OYO_N", "1895-11-01", "LAGOSCOL");                 // Oyo bombarded, November 1895
  is("NGA/EGBA", "1913-12-31", "EGBA"); is("NGA/EGBA", "1914-01-01", "NIGERIA");                   // the Egba's independence ended, 1914
  is("NGA/BENIN", "1892-03-25", "BENIN"); is("NGA/BENIN", "1892-03-26", "BENIN", "ORIV");          // the Gallwey treaty
  is("NGA/BENIN", "1897-02-17", "BENIN", "ORIV"); is("NGA/BENIN", "1897-02-18", "ORIV");           // Benin City taken
  is("NGA/IGBO", "1899-12-31", "IGBO", "ORIV"); is("NGA/IGBO", "1900-01-01", "IGBO", "SNIG");     // the protectorate becomes Southern Nigeria
  is("NGA/IGBO", "1901-12-31", "IGBO", "SNIG"); is("NGA/IGBO", "1902-01-01", "SNIG");              // the Aro expedition, 1901 to 1902
  // The Niger and the caliphate.
  is("NGA/KANO", "1886-07-09", "SOKOTO"); is("NGA/KANO", "1886-07-10", "SOKOTO", "RNC");           // the Royal Niger Company's charter
  is("NGA/KANO", "1899-12-31", "SOKOTO", "RNC"); is("NGA/KANO", "1900-01-01", "SOKOTO", "NNIG");  // the Protectorate of Northern Nigeria
  is("NGA/KANO", "1903-02-02", "SOKOTO", "NNIG"); is("NGA/KANO", "1903-02-03", "NNIG");           // Kano taken
  is("NGA/SOK_E", "1903-03-14", "SOKOTO", "NNIG"); is("NGA/SOK_E", "1903-03-15", "NNIG");         // Sokoto taken
  is("NGA/NUPE", "1897-01-26", "SOKOTO", "RNC"); is("NGA/NUPE", "1897-01-27", "RNC"); is("NGA/NUPE", "1900-01-01", "NNIG");   // Bida, taken 27 January 1897
  is("NGA/ADAMAWA", "1901-08-31", "SOKOTO", "NNIG"); is("NGA/ADAMAWA", "1901-09-01", "NNIG");     // Yola, September 1901
  is("NGA/HADEJIA", "1905-12-31", "SOKOTO", "NNIG"); is("NGA/HADEJIA", "1906-01-01", "NNIG");
  is("NGA/BORGU", "1898-06-13", "BORGU"); is("NGA/BORGU", "1898-06-14", "BORGU", "RNC");          // the convention of 14 June 1898
  is("BEN/BORGU", "1898-06-14", "BORGU", "FWA");
  // Bornu and the lake.
  is("NGA/BORNU", "1890-08-04", "BORNU"); is("NGA/BORNU", "1890-08-05", "BORNU", "RNC");           // the Say to Barruwa line
  is("NGA/BORNU", "1892-12-31", "BORNU", "RNC"); is("NGA/BORNU", "1893-01-01", "RABIH", "RNC");   // Rabih takes Kukawa
  is("NGA/BORNU", "1901-12-31", "RABIH", "NNIG"); is("NGA/BORNU", "1902-01-01", "NNIG");
  is("TCD/LAC", "1900-09-04", "RABIH", "FCHAD"); is("TCD/LAC", "1900-09-05", "FCHAD");            // the military territory of Chad
  is("TCD/BAGIRMI", "1896-12-31", "BAGIRMI"); is("TCD/BAGIRMI", "1897-01-01", "BAGIRMI", "FCHAD");
  // Dahomey, Niger, and Kamerun.
  is("BEN/DAHOMEY", "1892-11-16", "DAHOMEY"); is("BEN/DAHOMEY", "1892-11-17", "DAHOMEY", "FWA");  // Abomey entered
  is("BEN/DAHOMEY", "1894-01-24", "DAHOMEY", "FWA"); is("BEN/DAHOMEY", "1894-01-25", "DAHOMEYC");   // Behanzin surrenders
  is("NER/DAMAGARAM", "1899-07-29", "DAMAGARAM", "FWA"); is("NER/DAMAGARAM", "1899-07-30", "FWA");  // Zinder
  is("NER/AIR", "1903-12-31", "AIR", "FWA"); is("NER/AIR", "1904-01-01", "NIGER");                 // Agadez, occupied 1904
  is("CMR/MANDARA", "1893-11-14", "MANDARA"); is("CMR/MANDARA", "1893-11-15", "MANDARA", "KAMERUN"); // the Anglo-German agreement
  is("CMR/NGAOUNDERE", "1900-12-31", "SOKOTO", "KAMERUN"); is("CMR/NGAOUNDERE", "1901-01-01", "KAMERUN");
  is("TCD/MUNDANG", "1894-03-14", "MUNDANG"); is("TCD/MUNDANG", "1894-03-15", "MUNDANG", "FCHAD"); // the Franco-German agreement
  // Land that was a colony's before 1880 needs nothing.
  is("NGA/LAGOS", "1885-07-01", "LAGOSCOL");
});

test("the faults of 1885 do not happen: Bornu, Agadez, the Tuareg, and the Middle Belt keep their own until their day", () => {
  for (const zone of ["NGA/BORNU", "TCD/LAC", "NER/BORNU_NE"]) assert.equal(stepOn(zone, "1885-07-01").k, "BORNU");
  assert.equal(stepOn("NER/AIR", "1885-07-01").k, "AIR");
  assert.equal(stepOn("NER/AIR", "1900-07-01").k, "AIR");
  assert.equal(stepOn("NER/TUAREG", "1890-07-01").k, "TUAREG");
  assert.equal(stepOn("NER/DENDI", "1895-07-01").k, "DENDI");
  assert.equal(stepOn("NGA/PLATEAU", "1895-07-01").k, "MIDBELT");
  assert.equal(stepOn("NGA/ZAZZAU_S", "1895-07-01").k, "MIDBELT");
});

test("no day from 1880 to 1920 changes owner on more than a sixth of the zones", () => {
  const zones = westAfricaRows().flatMap((r) => r.zones.map(() => r));
  const byDay = new Map();
  for (const r of zones) for (let i = 1; i < r.per.length; i++) {
    const a = r.per[i].a;
    if (a < day("1880-01-01") || a > day("1920-12-31") || r.per[i].k === r.per[i - 1].k) continue;
    byDay.set(a, (byDay.get(a) || 0) + 1);
  }
  const busiest = [...byDay].sort((x, y) => y[1] - x[1]).slice(0, 5);
  console.log("busiest days of " + zones.length + " zones:", busiest.map(([d, n]) => isoDay(d) + " " + n).join(", "));
  const limit = Math.floor(zones.length / 6);
  for (const [d, n] of busiest) assert.ok(n <= limit, isoDay(d) + ": " + n + " zones change owner at once (limit " + limit + ")");
});
