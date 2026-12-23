// node --test chronia/tools/southern-cone.test.mjs
// The Southern Cone's frontier, 1776 to 1885 (tools/southern-cone.mjs; Noah, 23 December 2026: "please work on applying the next
// regions"): each piece of the Pampas, Patagonia, the Araucanía, and the Argentine Chaco is its people's, claimed by the state,
// until the day the state first sat on it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { scRows, scOwners, SC_START } from "./southern-cone.mjs";
import { tableSpans } from "./africa-partition.mjs";

const day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
const at = (zone, iso) => {
  const row = scRows().find((r) => r.zones.includes(zone));
  assert.ok(row, "no row for " + zone);
  const d = day(iso), p = row.per.find((q) => q.a <= d && d <= q.b);
  return [p.k, p.c || null];
};
const nameOf = (key, iso) => { const out = {}; for (const [from, a] of scOwners()[key]) { if (day(from) > day(iso)) break; Object.assign(out, a); } return out; };

test("every row starts on the Viceroyalty's first day, with its dates in order and no gap", () => {
  const rows = scRows();
  assert.ok(rows.length >= 30);
  for (const r of rows) {
    assert.equal(r.per[0].a, day(SC_START), r.zones[0]);
    for (let i = 1; i < r.per.length; i++) assert.equal(r.per[i].a, r.per[i - 1].b + 1, r.zones[0]);
    assert.equal(r.per[r.per.length - 1].b, day("1885-12-31"), r.zones[0]);
  }
});

test("the state at Buenos Aires has the name the map gives it in the year, and Buenos Aires's own land is the State of Buenos Aires's from 1853 to 1860", () => {
  assert.deepEqual([nameOf("ARG", "1800-07-01").name, nameOf("ARG", "1800-07-01").ruler, nameOf("ARG", "1800-07-01").status], ["Viceroyalty of the Río de la Plata", "Kingdom of Spain", 5]);
  assert.deepEqual([nameOf("ARG", "1811-07-01").name, nameOf("ARG", "1811-07-01").ruler, nameOf("ARG", "1811-07-01").status], ["United Provinces of the Río de la Plata", "", 0]);
  assert.equal(nameOf("ARG", "1833-07-01").name, "United Provinces of the Río de la Plata");
  assert.equal(nameOf("ARG", "1834-07-01").name, "Argentine Confederation");
  assert.equal(nameOf("ARG", "1857-07-01").name, "Argentine Confederation");
  assert.equal(nameOf("ARG", "1862-07-01").name, "Argentina");
  assert.equal(nameOf("BA", "1857-07-01").name, "State of Buenos Aires");
  assert.equal(nameOf("BA", "1861-07-01").name, "Argentine Confederation");
  assert.equal(nameOf("BA", "1862-07-01").name, "Argentina");
  assert.deepEqual([nameOf("PAR", "1800-07-01").ruler, nameOf("PAR", "1811-07-01").ruler], ["Kingdom of Spain", ""]);
});

test("the Pampas: the lines of 1828, 1869, 1876, and 1879", () => {
  assert.deepEqual(at("BA/SALADO", "1800-07-01"), ["MAPUCHE", "BA"]);
  assert.deepEqual(at("BA/SALADO", "1828-04-10"), ["MAPUCHE", "BA"]);
  assert.deepEqual(at("BA/SALADO", "1828-04-11"), ["BA", null]);
  assert.deepEqual(at("BA/BAHIA", "1828-04-11"), ["BA", null]);
  assert.deepEqual(at("BA/1869", "1869-07-01"), ["MAPUCHE", "BA"]);
  assert.deepEqual(at("BA/1869", "1870-01-01"), ["BA", null]);
  assert.deepEqual(at("BA/1876", "1876-04-22"), ["MAPUCHE", "BA"]);
  assert.deepEqual(at("BA/1876", "1876-04-23"), ["BA", null]);
  assert.deepEqual(at("BA/1879", "1879-05-23"), ["MAPUCHE", "BA"]);
  assert.deepEqual(at("PAMPA/N", "1878-07-01"), ["RANQUEL", "ARG"]);
  assert.deepEqual(at("PAMPA/N", "1879-05-24"), ["ARG", null]);
  assert.deepEqual(at("INT/1869", "1869-07-01"), ["RANQUEL", "ARG"]);
  assert.deepEqual(at("INT/1869", "1870-07-01"), ["ARG", null]);
  // Carmen de Patagones, Viedma's colony of 22 April 1779.
  assert.deepEqual(at("BA/PATAGONES", "1778-07-01"), ["GUNUNA", "BA"]);
  assert.deepEqual(at("BA/PATAGONES", "1779-07-01"), ["BA", null]);
});

test("Patagonia: the Río Negro in 1879, the Manzanas with Sayhueque in 1885, the Welsh colony in 1865, and the far south claimed to the end", () => {
  assert.deepEqual(at("RN/N", "1879-05-23"), ["MAPUCHE", "ARG"]);
  assert.deepEqual(at("RN/N", "1879-05-24"), ["ARG", null]);
  assert.deepEqual(at("MANZANAS", "1884-07-01"), ["MAPUCHE", "ARG"]);
  assert.deepEqual(at("MANZANAS", "1885-07-01"), ["ARG", null]);
  assert.deepEqual(at("CHUBUT/COLONY", "1865-07-01"), ["GUNUNA", "ARG"]);
  assert.deepEqual(at("CHUBUT/COLONY", "1866-07-01"), ["ARG", null]);
  assert.deepEqual(at("SANTACRUZ", "1885-07-01"), ["AONIKENK", "ARG"]);
  assert.deepEqual(at("SANTACRUZ/PORT", "1879-07-01"), ["ARG", null]);
  assert.deepEqual(at("TDF/N", "1885-07-01"), ["SELKNAM", "ARG"]);
  assert.deepEqual(at("TDF/USHUAIA", "1885-07-01"), ["ARG", null]);
});

test("the Araucanía: no claim under Spain, Chile's from its constitution of 1822, and taken line by line from 1862 to 1883", () => {
  assert.deepEqual(at("CHL/CAUTIN_N", "1800-07-01"), ["MAPUCHE", null]);
  assert.deepEqual(at("CHL/CAUTIN_N", "1822-10-29"), ["MAPUCHE", null]);
  assert.deepEqual(at("CHL/CAUTIN_N", "1822-10-30"), ["MAPUCHE", "CHILE"]);
  assert.deepEqual(at("CHL/MALLECO_N", "1862-12-06"), ["MAPUCHE", "CHILE"]);
  assert.deepEqual(at("CHL/MALLECO_N", "1862-12-07"), ["CHILE", null]);
  assert.deepEqual(at("CHL/MALLECO_M", "1878-12-02"), ["CHILE", null]);
  assert.deepEqual(at("CHL/CAUTIN_N", "1881-02-23"), ["MAPUCHE", "CHILE"]);
  assert.deepEqual(at("CHL/CAUTIN_N", "1881-02-24"), ["CHILE", null]);
  assert.deepEqual(at("CHL/CAUTIN_S", "1882-07-01"), ["MAPUCHE", "CHILE"]);
  assert.deepEqual(at("CHL/CAUTIN_S", "1883-07-01"), ["CHILE", null]);
  assert.deepEqual(at("CHL/MAGALLANES", "1843-09-21"), ["CHILE", null]);
  assert.deepEqual(at("CHL/TDF", "1885-07-01"), ["SELKNAM", "CHILE"]);
});

test("the Chaco: Resistencia and Formosa on the river, the interior with Victorica's campaign, and Formosa Paraguay's claim until 1876", () => {
  assert.deepEqual(at("CHACO/RIVER", "1878-01-27"), ["ARG", null]);
  assert.deepEqual(at("CHACO/E", "1884-07-01"), ["QOM", "ARG"]);
  assert.deepEqual(at("CHACO/E", "1885-07-01"), ["ARG", null]);
  assert.deepEqual(at("CHACO/NW", "1885-07-01"), ["WICHI", "ARG"]);
  assert.deepEqual(at("FORMOSA/RIVER", "1870-07-01"), ["QOM", "PAR"]);
  assert.deepEqual(at("FORMOSA/RIVER", "1876-02-03"), ["QOM", "ARG"]);
  assert.deepEqual(at("FORMOSA/RIVER", "1879-04-08"), ["ARG", null]);
  assert.deepEqual(at("FORMOSA/E", "1885-07-01"), ["QOM", "ARG"]);
  assert.deepEqual(at("SANTAFE/COAST", "1872-04-27"), ["ARG", null]);
});

test("the zones file builds: every zone in one row, and the spans carry their claimants by the name of the day", (t) => {
  const modules = process.env.NODE_MODULES;
  if (!modules) return t.skip("set NODE_MODULES to a folder with topojson-client to build the zones");
  const client = createRequire(modules + "/")("topojson-client");
  const topo = JSON.parse(readFileSync(new URL("./southern-cone-zones.json", import.meta.url), "utf8"));
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const C = tableSpans({ topo, client, rewind: (p) => p, polysOf }, { rows: scRows(), owners: scOwners(), label: "southerncone", start: SC_START });
  assert.equal(C.zones, topo.objects.zones.geometries.length);
  assert.equal(C.zones, 42);
  const on = (name, y) => C.spans.filter((x) => x.name === name && x.first <= y && y <= x.last);
  // The claimants of a people's land in a year, each once (two owners of the table may bear one name: Buenos Aires and the nation).
  const claims = (name, y) => [...new Set(on(name, y).map((x) => x.claimant || ""))].sort();
  // Every span lies in the table's years.
  assert.ok(C.spans.every((x) => x.first >= 1777 && x.last <= 1885), "years");
  // The Mapuche in 1800: one span claimed by the Viceroyalty (the Pampas) and one with no claim (the Araucanía).
  assert.deepEqual(claims("Wallmapu (Mapuche)", 1800), ["", "Viceroyalty of the Río de la Plata"]);
  // In 1857 the Pampas inside Buenos Aires are claimed by the State of Buenos Aires, the rest by the Confederation, the Araucanía by Chile.
  assert.deepEqual(claims("Wallmapu (Mapuche)", 1857), ["Argentine Confederation", "Chile", "State of Buenos Aires"]);
  assert.deepEqual(claims("Wallmapu (Mapuche)", 1880), ["Argentina", "Chile"]);
  assert.deepEqual(on("Wallmapu (Mapuche)", 1885).length, 0);
  assert.deepEqual(claims("Qom", 1870), ["Argentina", "Paraguay"]);
  assert.deepEqual(claims("Aónikenk (Tehuelche)", 1885), ["Argentina", "Chile"]);
  // A state's own land carries no claimant, and is its people's no longer.
  assert.ok(C.spans.every((x) => x.people || !x.claimant));
  assert.ok(on("Argentina", 1885).length >= 1 && on("Chile", 1885).length >= 1);
});
