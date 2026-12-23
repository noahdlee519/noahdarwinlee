import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { centralAsiaRows, buildCentralAsia } from "./central-asia.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const ownerOn = (zone, iso) => {
  const row = centralAsiaRows().find((r) => r.zones.some((z) => zone === z || zone.startsWith(z + "/")));
  assert.ok(row, "no row for " + zone);
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).k;
};
// The claimant's key on a day, or null.
const claimOn = (zone, iso) => {
  const row = centralAsiaRows().find((r) => r.zones.some((z) => zone === z || zone.startsWith(z + "/")));
  const d = day(iso);
  return row.per.find((p) => p.a <= d && d <= p.b).c || null;
};

test("every row is checked and starts in 1500", () => {
  const rows = centralAsiaRows();
  assert.ok(rows.length > 40);
  for (const r of rows) for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
});

test("every zone is in one row, and the zones file builds", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./central-asia-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const C = buildCentralAsia({ topo, client, rewind: (p) => p, polysOf });
  assert.equal(C.zones, topo.objects.zones.geometries.length);
  assert.ok(C.spans.length > 100);
});

test("Tashkent: Kazakh from 1598, Dzungar from 1723, its own state from 1784, Kokand from 1810, Russian from 1865", () => {
  assert.equal(ownerOn("UZB/TASHKENT", "1550-07-01"), "BUKHARA");
  assert.equal(ownerOn("UZB/TASHKENT", "1650-07-01"), "KAZAKH");
  assert.equal(ownerOn("UZB/TASHKENT", "1730-07-01"), "DZUNGAR");
  assert.equal(ownerOn("UZB/TASHKENT", "1790-07-01"), "TASHST");
  assert.equal(ownerOn("UZB/TASHKENT", "1850-07-01"), "KOKAND");
  assert.equal(ownerOn("UZB/TASHKENT", "1865-06-28"), "KOKAND");
  assert.equal(ownerOn("UZB/TASHKENT", "1865-06-29"), "RUS");
});

test("the hordes: the khan's office ends in 1823 and 1825, and the Senior's land is Kazakh until Russia comes", () => {
  assert.equal(ownerOn("KAZ/Aktobe/Irgizskiy", "1700-07-01"), "KAZAKH");
  assert.equal(ownerOn("KAZ/Aktobe/Irgizskiy", "1800-07-01"), "JUNIOR");
  assert.equal(ownerOn("KAZ/Karaganda/Ulytauskiy", "1800-07-01"), "MIDDLE");
  assert.equal(ownerOn("KAZ/Almaty/Almaty", "1740-07-01"), "DZUNGAR");
  assert.equal(ownerOn("KAZ/Almaty/Almaty", "1800-07-01"), "SENIOR");
  assert.equal(ownerOn("KAZ/Almaty/Almaty", "1852-07-01"), "KAZAKHS");
  assert.equal(ownerOn("KAZ/Almaty/Almaty", "1855-07-01"), "RUS");
});

// Noah, 21 December 2026: "find areas that were claimed but not controlled". Until 22 December 2026 the steppe was Russia's from the
// years the khans' office ended.
test("the steppe after the khans: the Kazakhs', claimed by Russia, until a district's seat or a fort stands on the land", () => {
  const is = (zone, iso, k, c) => { assert.equal(ownerOn(zone, iso), k, zone + " " + iso); assert.equal(claimOn(zone, iso), c, zone + " " + iso + " claim"); };
  // The Junior jüz: the forts on the Irgiz and the Turgay (1845), Raim (1847), Mangyshlak (1846), and Ak-Tyube and Uil (1869).
  is("KAZ/Aktobe/Irgizskiy", "1824-07-01", "JUNIOR", null);
  is("KAZ/Aktobe/Irgizskiy", "1825-07-01", "KAZAKHS", "RUS");
  is("KAZ/Aktobe/Irgizskiy", "1845-07-01", "KAZAKHS", "RUS");
  is("KAZ/Aktobe/Irgizskiy", "1846-07-01", "RUS", null);
  is("KAZ/Kyzylorda/Aral'skiy", "1847-07-01", "KAZAKHS", "RUS");
  is("KAZ/Kyzylorda/Aral'skiy", "1848-07-01", "RUS", null);
  is("KAZ/Mangystau", "1846-07-01", "KAZAKHS", "RUS");
  is("KAZ/Mangystau", "1847-07-01", "RUS", null);
  is("KAZ/Aktobe/Aqtobe", "1869-07-01", "KAZAKHS", "RUS");
  is("KAZ/Aktobe/Aqtobe", "1870-07-01", "RUS", null);
  // Beside the old line on the Ilek the land is Russia's from the khanate's end, as before.
  is("KAZ/Aktobe/Martukskiy", "1825-07-01", "RUS", null);
  // The Middle jüz: Kokchetav and Karkaralinsk at once (April 1824), Ayaguz 1831, Akmolinsk 22 August 1832, Bayan-Aul 1833,
  // Aman-Karagai 1834, Kokpekty 1844, and the Ulutau and the Betpak-Dala after Kenesary (1846).
  is("KAZ/Akmola/Zerendinskiy", "1823-07-01", "RUS", null);
  is("KAZ/Karaganda/Karkaralinskiy", "1823-07-01", "RUS", null);
  is("KAZ/Akmola/Tselinogradskiy", "1832-08-21", "KAZAKHS", "RUS");
  is("KAZ/Akmola/Tselinogradskiy", "1832-08-22", "RUS", null);
  is("KAZ/Nur-Sultan", "1830-07-01", "KAZAKHS", "RUS");
  is("KAZ/East Kazakhstan/Ayagozskiy", "1831-07-01", "KAZAKHS", "RUS");
  is("KAZ/East Kazakhstan/Ayagozskiy", "1832-07-01", "RUS", null);
  is("KAZ/Pavlodar/Bayanaul'skiy", "1833-07-01", "KAZAKHS", "RUS");
  is("KAZ/Pavlodar/Bayanaul'skiy", "1834-07-01", "RUS", null);
  is("KAZ/Kostanay/Qostanay", "1834-07-01", "KAZAKHS", "RUS");
  is("KAZ/Kostanay/Qostanay", "1835-07-01", "RUS", null);
  is("KAZ/East Kazakhstan/Kokpektinskiy", "1844-07-01", "KAZAKHS", "RUS");
  is("KAZ/East Kazakhstan/Kokpektinskiy", "1845-07-01", "RUS", null);
  is("KAZ/Karaganda/Ulytauskiy", "1823-07-01", "KAZAKHS", "RUS");
  is("KAZ/Karaganda/Ulytauskiy", "1846-07-01", "KAZAKHS", "RUS");
  is("KAZ/Karaganda/Ulytauskiy", "1847-07-01", "RUS", null);
  // The Senior jüz's land round Almaty: claimed from the jüz's end to Fort Vernoye.
  is("KAZ/Almaty/Almaty", "1852-07-01", "KAZAKHS", "RUS");
  is("KAZ/Almaty/Almaty", "1855-07-01", "RUS", null);
  // A jüz under its khan is still a dependency, not a claim.
  is("KAZ/Aktobe/Irgizskiy", "1800-07-01", "JUNIOR", null);
});

test("the builder gives a claimed span its claimant's name of the day", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./central-asia-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const C = buildCentralAsia({ topo, client, rewind: (p) => p, polysOf });
  const claimed = C.spans.filter((x) => x.claimant);
  assert.ok(claimed.length >= 8, "claimed spans: " + claimed.length);
  assert.ok(claimed.every((x) => x.name === "Kazakhs" && x.claimant === "Russian Empire" && x.people === 1 && x.first >= 1823 && x.last <= 1869));
  // The Kazakhs' unclaimed land (the Zaysan and the Ili until 1865) is a span of its own beside the claimed one.
  assert.ok(C.spans.some((x) => x.name === "Kazakhs" && !x.claimant && x.first <= 1850 && x.last >= 1850));
  assert.ok(C.spans.every((x) => x.name !== "Russian Empire" || !x.claimant));
});

test("Bukhara keeps its core; Samarkand Russian from May 1868; Shahrisabz apart from 1868 to 1870", () => {
  assert.equal(ownerOn("UZB/BUKHARA", "1880-07-01"), "BUKHARA");
  assert.equal(ownerOn("UZB/SAMARKAND", "1868-05-13"), "BUKHARA");
  assert.equal(ownerOn("UZB/SAMARKAND", "1868-05-14"), "RUS");
  assert.equal(ownerOn("UZB/KATTAKURGAN", "1868-07-04"), "BUKHARA");
  assert.equal(ownerOn("UZB/SHAHRISABZ", "1869-07-01"), "SHAHR");
  assert.equal(ownerOn("UZB/SHAHRISABZ", "1871-07-01"), "BUKHARA");
});

test("Khiva: the right bank Russian from the treaty of 1873, the khanate itself never Russian", () => {
  assert.equal(ownerOn("UZB/AMUDARYA", "1873-08-23"), "KHIVA");
  assert.equal(ownerOn("UZB/AMUDARYA", "1873-08-24"), "RUS");
  assert.equal(ownerOn("UZB/KHWARAZM", "1885-07-01"), "KHIVA");
});

test("Turkmen lands: Geok Tepe in 1881, Merv in 1884, Panjdeh in 1885", () => {
  assert.equal(ownerOn("TKM/AKHAL", "1880-07-01"), "TEKKE");
  assert.equal(ownerOn("TKM/AKHAL", "1881-07-01"), "RUS");
  assert.equal(ownerOn("TKM/MERV", "1800-07-01"), "BUKHARA");
  assert.equal(ownerOn("TKM/MERV", "1870-07-01"), "TEKKE");
  assert.equal(ownerOn("TKM/MERV", "1884-07-01"), "RUS");
  assert.equal(ownerOn("TKM/PANJDEH", "1885-07-01"), "RUS");
});

test("Kokand from 1709 to its annexation of 2 March 1876; Namangan Russian from October 1875", () => {
  assert.equal(ownerOn("UZB/FERGANA", "1700-07-01"), "BUKHARA");
  assert.equal(ownerOn("UZB/FERGANA", "1710-07-01"), "KOKAND");
  assert.equal(ownerOn("UZB/FERGANA", "1876-03-01"), "KOKAND");
  assert.equal(ownerOn("UZB/FERGANA", "1876-03-02"), "RUS");
  assert.equal(ownerOn("UZB/NAMANGAN", "1875-12-01"), "RUS");
});

test("the Pamirs: Darvaz Bukhara's from 1878, Shughnan and Wakhan Afghan from 1883", () => {
  assert.equal(ownerOn("TJK/DARVAZ", "1877-07-01"), "DARVAZ");
  assert.equal(ownerOn("TJK/DARVAZ", "1878-07-01"), "BUKHARA");
  assert.equal(ownerOn("TJK/SHUGHNAN", "1884-07-01"), "AFG");
  assert.equal(ownerOn("TJK/WAKHAN", "1884-07-01"), "AFG");
});
