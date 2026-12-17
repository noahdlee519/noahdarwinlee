// node --test chronia/tools/nile.test.mjs (with NODE_MODULES or NODE_PATH set to a folder with topojson-client, the zones are built too)
//
// The Nile from 1881 to 1920 (tools/nile.mjs): Egypt's Sudan, the Mahdist State, Darfur, and the south. The checks every table of the
// partition makes (/home/claude/work/partition/region-common.md): every row reaches a colony, or a claim that the cap of 1920 ends, and
// none stops in 1885; claims come before control and name a colony as the rows from 1886 name it; dated facts of who holds a zone on a
// day and who claims it; and no day on which more than a sixth of the zones change hands, but for the events named below.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { nileRows, nileOwners, buildNile, NILE_START } from "./nile.mjs";
import { attrAt, checkRows, toDay, isoOf, PARTITION_TO } from "./africa-partition.mjs";

const day = (iso) => toDay(iso);
const rowOf = (zone) => { const r = nileRows().find((x) => x.zones.includes(zone)); assert.ok(r, "no row for " + zone); return r; };
const entryOn = (zone, iso) => { const d = day(iso), p = rowOf(zone).per.find((q) => q.a <= d && d <= q.b); assert.ok(p, zone + " has no owner on " + iso); return p; };
const ownerOn = (zone, iso) => entryOn(zone, iso).k;
const claimOn = (zone, iso) => entryOn(zone, iso).c || "";
const nameOf = (key, iso) => attrAt(nileOwners(), key, day(iso)).name;

// The colonies and states that the rows from 1886 draw themselves, as they name them (table-guide.md, section 3).
const COLONIES = new Set(["Anglo-Egyptian Sudan", "Congo Free State", "Khedivate of Egypt", "Eritrea"]);
// The owners whose control ends a row: the Condominium's Sudan, and the Congo Free State in the Lado Enclave (which the Sudan took
// back in 1910).
const FINAL = new Set(["Anglo-Egyptian Sudan", "Congo Free State"]);
// Days on which more than a sixth of the zones may change hands, each a single event.
const NAMED = { "1899-01-19": "the Condominium agreement: Egypt's reconquered Sudan becomes the Anglo-Egyptian Sudan, which claims the rest" };

test("every row starts on the table's first day and runs without a gap to the end of 1920", () => {
  const rows = nileRows();
  assert.ok(rows.length >= 25, rows.length + " rows");
  for (const r of rows) {
    assert.equal(isoOf(r.per[0].a), NILE_START, r.zones[0]);
    for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
    // No row stops in 1885: every row is the partition's, and runs to the cap.
    assert.equal(isoOf(r.per[r.per.length - 1].b), PARTITION_TO, r.zones[0] + " stops on " + isoOf(r.per[r.per.length - 1].b));
  }
  assert.deepEqual(checkRows(rows, nileOwners(), "nile"), []);
});

test("every row reaches the Condominium's Sudan or the Congo Free State, or ends on a claim that the cap of 1920 ends", () => {
  for (const r of nileRows()) {
    const last = r.per[r.per.length - 1], name = nameOf(last.k, isoOf(last.a));
    assert.ok(FINAL.has(name) || (last.c && FINAL.has(nameOf(last.c, isoOf(last.a)))), r.zones[0] + " ends with " + name + (last.c ? " claimed by " + last.c : ""));
  }
});

test("claims come before control, name a colony as the rows from 1886 name it, and never follow the claimant's own control", () => {
  for (const r of nileRows()) r.per.forEach((p, i) => {
    if (!p.c) return;
    const cn = nameOf(p.c, isoOf(p.a));
    assert.ok(COLONIES.has(cn), r.zones[0] + ": claimed by " + cn);
    assert.ok(!r.per.slice(0, i).some((q) => q.k === p.c), r.zones[0] + ": a claim by " + p.c + " after its control, on " + isoOf(p.a));
    // The next colony to hold the zone after a claim is the claimant.
    const next = r.per.slice(i + 1).find((q) => COLONIES.has(nameOf(q.k, isoOf(q.a))));
    if (next) assert.equal(next.k, p.c, r.zones[0] + ": claimed by " + p.c + " and taken by " + next.k);
  });
});

test("the owners' names are the ones the rows from 1886 use", () => {
  assert.equal(nameOf("EGYPT", "1885-12-31"), "Khedivate of Egypt");
  assert.equal(nameOf("AES", "1899-01-19"), "Anglo-Egyptian Sudan");
  assert.equal(nameOf("MAHDI", "1890-07-01"), "Mahdist State");
  assert.equal(nameOf("CFS", "1897-02-17"), "Congo Free State");
  assert.equal(nameOf("ERITREA", "1894-07-17"), "Eritrea");
});

test("Egypt: the Ottomans' to Tel el-Kebir (13 September 1882), the United Kingdom's from it", () => {
  const O = nileOwners();
  assert.equal(attrAt(O, "EGYPT", day("1882-07-01")).ruler, "Ottoman Empire");
  assert.equal(attrAt(O, "EGYPT", day("1882-09-12")).ruler, "Ottoman Empire");
  assert.equal(attrAt(O, "EGYPT", day("1882-09-13")).ruler, "United Kingdom");
  assert.equal(attrAt(O, "EGYPT", day("1890-07-01")).ruler, "United Kingdom");
});

// Who holds a zone on a day, and who claims it: [zone, day, owner, claimant].
const FACTS = [
  // The rising: Aba Island (12 August 1881) and Jebel Qadir, where the Mahdi destroyed Rashid Bey (9 December 1881).
  ["SDN/QADIR", "1881-07-01", "EGYPT", ""], ["SDN/QADIR", "1882-07-01", "MAHDI", ""],
  // El Obeid taken, 19 January 1883.
  ["SDN/KORDOFAN", "1883-01-18", "EGYPT", ""], ["SDN/KORDOFAN", "1883-01-19", "MAHDI", ""],
  // Darfur: Slatin's surrender, December 1883.
  ["SDN/DARFUR_N", "1883-07-01", "EGYPT", ""], ["SDN/DARFUR_N", "1884-07-01", "MAHDI", ""],
  // Bahr al-Ghazal: Lupton's surrender, April 1884.
  ["SSD/WBG", "1884-07-01", "MAHDI", ""],
  // Berber, 26 May 1884.
  ["SDN/BERBER", "1884-05-25", "EGYPT", ""], ["SDN/BERBER", "1884-07-01", "MAHDI", ""],
  // Khartoum, 26 January 1885.
  ["SDN/KHARTOUM", "1885-01-25", "EGYPT", ""], ["SDN/KHARTOUM", "1885-01-26", "MAHDI", ""],
  // Dongola, left by the British in the summer of 1885.
  ["SDN/DONGOLA", "1885-05-01", "EGYPT", ""], ["SDN/DONGOLA", "1885-12-31", "MAHDI", ""],
  // Kassala: the Mahdists' from 30 July 1885, Italy's from 17 July 1894, Egypt's again from 25 December 1897.
  ["SDN/KASSALA", "1885-07-29", "EGYPT", ""], ["SDN/KASSALA", "1885-07-30", "MAHDI", ""], ["SDN/KASSALA", "1895-07-01", "ERITREA", ""], ["SDN/KASSALA", "1898-07-01", "EGYPT", ""],
  // Sennar, August 1885.
  ["SDN/SENNAR", "1885-07-01", "EGYPT", ""], ["SDN/SENNAR", "1885-12-31", "MAHDI", ""],
  // Suakin and Wadi Halfa stayed Egypt's.
  ["SDN/SUAKIN", "1885-07-01", "EGYPT", ""], ["SDN/SUAKIN", "1890-07-01", "EGYPT", ""], ["SDN/HALFA", "1886-01-01", "EGYPT", ""], ["SDN/HALFA", "1897-07-01", "EGYPT", ""],
  // Equatoria: Emin's to 1889, the Mahdists' at Rejaf, claimed by the Congo Free State from 1894, its own from Rejaf (1897), the Sudan's from 1910.
  ["SSD/CEQ", "1888-07-01", "EGYPT", ""], ["SSD/CEQ", "1890-07-01", "MAHDI", ""], ["SSD/CEQ", "1895-07-01", "MAHDI", "CFS"], ["SSD/CEQ", "1900-07-01", "CFS", ""], ["SSD/CEQ", "1911-07-01", "AES", ""],
  // Tokar, February 1891.
  ["SDN/HILLS", "1890-07-01", "MAHDI", ""], ["SDN/HILLS", "1891-07-01", "EGYPT", ""],
  // The reconquest: Dongola (23 September 1896), Abu Hamed (7 August 1897), Omdurman (2 September 1898), the Condominium (19 January 1899).
  ["SDN/DONGOLA", "1896-09-22", "MAHDI", ""], ["SDN/DONGOLA", "1896-09-23", "EGYPT", ""],
  ["SDN/ABU_HAMED", "1897-08-06", "MAHDI", ""], ["SDN/ABU_HAMED", "1897-08-07", "EGYPT", ""],
  ["SDN/KHARTOUM", "1898-09-01", "MAHDI", ""], ["SDN/KHARTOUM", "1898-09-02", "EGYPT", ""], ["SDN/KHARTOUM", "1899-07-01", "AES", ""],
  // Fashoda: the Shilluk's, then Egypt's post from 19 September 1898 (Marchand's five months are left out).
  ["SSD/UPPER_NILE", "1898-07-01", "SHILLUK", ""], ["SSD/UPPER_NILE", "1898-10-01", "EGYPT", ""],
  // Kordofan: the Khalifa's to Umm Diwaykarat, 24 November 1899.
  ["SDN/KORDOFAN", "1899-07-01", "MAHDI", ""], ["SDN/KORDOFAN", "1900-07-01", "AES", ""],
  // Darfur: Ali Dinar's, claimed by the Sudan, to El Fasher (23 May 1916) and his death (6 November 1916).
  ["SDN/DARFUR_N", "1900-07-01", "DARFUR", "AES"], ["SDN/DARFUR_N", "1916-07-01", "AES", ""],
  ["SDN/DARFUR_C", "1916-07-01", "DARFUR", "AES"], ["SDN/DARFUR_C", "1916-11-06", "AES", ""],
  // The south: the Zande to Yambio's death (1905); the Nuer still unadministered in 1920.
  ["SSD/WEQ", "1904-07-01", "ZANDE", "AES"], ["SSD/WEQ", "1906-07-01", "AES", ""],
  ["SSD/UNITY", "1920-07-01", "NUER", "AES"],
];
for (const [zone, iso, k, c] of FACTS) test("fact: " + zone + " on " + iso + " is " + k + (c ? ", claimed by " + c : ""), () => {
  assert.equal(ownerOn(zone, iso), k);
  assert.equal(claimOn(zone, iso), c);
});

test("no day from 1880 to 1920 on which more than a sixth of the zones change hands, but the events named", (t) => {
  const rows = nileRows(), total = rows.reduce((n, r) => n + r.zones.length, 0), by = new Map();
  for (const r of rows) r.per.forEach((p, i) => {
    if (!i || p.a < day("1880-01-01")) return;
    const q = r.per[i - 1];
    if (q.k === p.k && (q.c || "") === (p.c || "")) return;
    by.set(p.a, (by.get(p.a) || 0) + r.zones.length);
  });
  const busy = [...by].sort((x, y) => y[1] - x[1]);
  for (const [d, n] of busy.slice(0, 5)) t.diagnostic(isoOf(d) + ": " + n + " of " + total + " zones" + (NAMED[isoOf(d)] ? " (" + NAMED[isoOf(d)] + ")" : ""));
  const over = busy.filter(([d, n]) => n > total / 6 && !NAMED[isoOf(d)]).map(([d, n]) => isoOf(d) + ": " + n);
  assert.deepEqual(over, []);
});

test("the zones file builds, and every zone is in one row", (t) => {
  const modules = process.env.NODE_MODULES || (process.env.NODE_PATH || "").split(":").find(Boolean);
  if (!modules) return t.skip("set NODE_MODULES or NODE_PATH to a folder with topojson-client to build the zones");
  const client = createRequire(resolve(modules, "x.js"))("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./nile-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const N = buildNile({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(N.zones, topo.objects.zones.geometries.length);
  assert.equal(N.partition.rows.length, nileRows().length);
  assert.ok(N.spans.length > 20);
});
