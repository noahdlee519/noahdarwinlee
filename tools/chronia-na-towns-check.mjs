// The towns of colonial North America (4 December 2026): reads data/cities-dated.json and data/cities-dated-minor.json
// with no browser, asserts by name each town's first year, its last year where it ended, and its name at given dates,
// and prints the towns north of Mexico shown in 1620, 1650, 1700, 1750, and 1775 with their populations, to be read
// against the histories.
//   node tools/chronia-na-towns-check.mjs [--quiet]   (--quiet leaves out the lists)
// A row is [id, name, lon, lat, first year, last year or null, [year, thousands, ...], names by date or 0, Wikidata id or 0].
// A town is found by a name it has had and a place (the nearest within 0.3 degrees), so a rename does not lose it.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const data = join(dirname(fileURLToPath(import.meta.url)), "..", "chronia/data");
const rows = [];
for (const f of ["cities-dated.json", "cities-dated-minor.json"]) for (const r of JSON.parse(readFileSync(join(data, f), "utf8")).rows) rows.push(r);
const quiet = process.argv.includes("--quiet");

let n = 0, bad = 0;
const say = (ok, msg, extra) => {
  n++;
  if (!ok) bad++;
  console.log((ok ? "ok   " : "FAIL ") + msg + (!ok && extra !== undefined ? "  (" + (typeof extra === "string" ? extra : JSON.stringify(extra)) + ")" : ""));
};

const namesOf = (r) => new Set([r[1], ...(r[7] ? r[7].map((s) => s[1]) : [])]);
const find = (name, lon, lat) => rows.filter((r) => namesOf(r).has(name) && Math.abs(r[2] - lon) < 0.3 && Math.abs(r[3] - lat) < 0.3)
  .sort((a, b) => Math.hypot(a[2] - lon, a[3] - lat) - Math.hypot(b[2] - lon, b[3] - lat))[0];
const nameAt = (r, t) => { let nm = r[1]; if (r[7]) { nm = r[7][0][1]; for (const [w, s] of r[7]) if (w <= t) nm = s; } return nm; };
const popAt = (r, t) => {
  const p = r[6];
  if (t <= p[0]) return p[1];
  for (let i = 2; i < p.length; i += 2) if (t <= p[i]) return p[i - 1] * Math.pow(p[i + 1] / p[i - 1], (t - p[i - 2]) / (p[i] - p[i - 2]));
  return p[p.length - 1];
};
const alive = (r, t) => r[4] <= t && (r[5] === null || t < r[5]);

// North of Mexico: the United States and Canada, by the border's line and a few exclusions (the Bahamas, Bermuda, Greenland).
const BORDER = [[-117.12, 32.53], [-114.72, 32.72], [-111.07, 31.33], [-108.2, 31.33], [-108.2, 31.78], [-106.53, 31.78], [-104.5, 29.6], [-103.1, 28.97], [-102.4, 29.77], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-97.15, 25.96]];
const north = (r) => {
  const [lon, lat] = [r[2], r[3]];
  if (lon < -170 || lon > -50 || lat > 75) return false;
  if (lon > -60 && lat > 59.5) return false;
  if (lon > -79.5 && lat < 27.6) return false;
  if (lon > -66 && lat < 33) return false;
  if (lon > -97.15) return lat > 25.5;
  if (lon < -117.12) return lat > 32.4;
  for (let i = 1; i < BORDER.length; i++) {
    const [x0, y0] = BORDER[i - 1], [x1, y1] = BORDER[i];
    if (lon <= x1 || i === BORDER.length - 1) {
      const lim = lon >= x0 ? y0 + (y1 - y0) * (lon - x0) / (x1 - x0) : y0;
      return lat >= lim - 0.05;
    }
  }
  return true;
};

const first = (name, lon, lat, year) => {
  const r = find(name, lon, lat);
  say(!!r && Math.abs(r[4] - year) < 0.01, name + " first appears in " + year, r ? "first year " + r[4] : "not on the map");
};
const last = (name, lon, lat, year) => {
  const r = find(name, lon, lat);
  say(!!r && r[5] !== null && Math.abs(r[5] - year) < 0.01, name + " ends in " + year, r ? "last year " + r[5] : "not on the map");
};
const goes = (name, lon, lat) => {
  const r = find(name, lon, lat);
  say(!!r && r[5] === null, name + " goes on to today", r ? "last year " + r[5] : "not on the map");
};
const called = (name, lon, lat, year, expect) => {
  const r = find(name, lon, lat);
  say(!!r && alive(r, year) && nameAt(r, year) === expect, name + " is called " + expect + " in " + year, r ? alive(r, year) ? nameAt(r, year) : "not alive then" : "not on the map");
};
const shown = (name, lon, lat, year, yes) => {
  const r = find(name, lon, lat);
  say(!!r && alive(r, year) === yes, name + (yes ? " is on the map in " : " is not on the map in ") + year, r ? "years " + r[4] + " to " + r[5] : "not on the map");
};

// First years: the towns the map had too late, and the towns it lacked.
const FIRST = [
  ["Jamestown", -76.78, 37.21, 1607], ["St. Augustine", -81.31, 29.89, 1565], ["Santa Fe", -105.94, 35.69, 1610],
  ["Plymouth", -70.67, 41.96, 1620.9699], ["Williamsburg", -76.7, 37.27, 1632], ["Savannah", -81.1, 32.08, 1733],
  ["Louisbourg", -59.99, 45.92, 1713], ["Trois-Rivières", -72.55, 46.35, 1634], ["Newport", -71.32, 41.48, 1639],
  ["Providence", -71.41, 41.82, 1636], ["Salem", -70.9, 42.5, 1626], ["Gloucester", -70.69, 42.63, 1623],
  ["Roanoke", -75.71, 35.94, 1585], ["Santa Elena", -80.67, 32.28, 1566], ["Fort Caroline", -81.45, 30.39, 1564],
  ["Henricus", -77.37, 37.4, 1611], ["St. Mary's City", -76.43, 38.19, 1634], ["Port-Royal", -65.6, 44.71, 1605],
  ["Tadoussac", -69.72, 48.15, 1600], ["St. John's", -52.71, 47.56, 1610], ["Wilmington", -75.53, 39.74, 1638],
  ["Hartford", -72.67, 41.76, 1636], ["New Haven", -72.92, 41.31, 1638], ["Charleston", -79.93, 32.78, 1670],
  ["Albany", -73.76, 42.65, 1624], ["Richmond", -77.46, 37.55, 1737], ["Norfolk", -76.29, 36.85, 1682],
  ["Annapolis", -76.51, 38.97, 1649], ["Pensacola", -87.22, 30.41, 1698], ["Mobile", -88.04, 30.69, 1711],
  ["Biloxi", -88.89, 30.4, 1699], ["Natchez", -91.39, 31.55, 1716], ["Natchitoches", -93.09, 31.76, 1714],
  ["Los Adaes", -93.33, 31.69, 1721], ["Kaskaskia", -89.92, 37.99, 1703], ["Vincennes", -87.53, 38.68, 1732],
  ["Michilimackinac", -84.73, 45.78, 1715], ["Albuquerque", -106.65, 35.08, 1706], ["Tucson", -110.93, 32.22, 1775],
  ["Monterey", -121.89, 36.6, 1770], ["Santa Barbara", -119.7, 34.42, 1782], ["Pittsburgh", -79.99, 40.44, 1754],
  ["Hochelaga", -73.58, 45.51, 1500], ["Stadacona", -71.21, 46.81, 1500], ["Werowocomoco", -76.65, 37.3, 1500],
  ["Pecos", -105.69, 35.55, 1500], ["Hawikuh", -108.97, 34.99, 1500]
];
for (const f of FIRST) first(...f);

// Last years: the towns that ended or were left.
const LAST = [
  ["Roanoke", -75.71, 35.94, 1590], ["Santa Elena", -80.67, 32.28, 1587], ["Fort Caroline", -81.45, 30.39, 1565],
  ["Jamestown", -76.78, 37.21, 1750], ["St. Mary's City", -76.43, 38.19, 1720], ["Henricus", -77.37, 37.4, 1622],
  ["Port-Royal", -65.6, 44.71, 1613], ["Louisbourg", -59.99, 45.92, 1760], ["Los Adaes", -93.33, 31.69, 1773],
 ["Hochelaga", -73.58, 45.51, 1580], ["Stadacona", -71.21, 46.81, 1580],
  ["Werowocomoco", -76.65, 37.3, 1609], ["Pecos", -105.69, 35.55, 1838], ["Hawikuh", -108.97, 34.99, 1680],
  // Since 7 December 2026 these leave the map once they had faded (tools/chronia-faded-towns-check.mjs holds the reasons and the others).
  ["Williamsburg", -76.7, 37.27, 1810], ["St. Augustine", -81.31, 29.89, 1865], ["Annapolis Royal", -65.52, 44.74, 1790]
];
for (const l of LAST) last(...l);
for (const g of [["Santa Fe", -105.94, 35.69], ["Savannah", -81.1, 32.08], ["Plymouth", -70.67, 41.96]]) goes(...g);

// Names by date.
const CALLED = [
  ["Albany", -73.76, 42.65, 1640, "Fort Orange"], ["Albany", -73.76, 42.65, 1660, "Beverwijck"], ["Albany", -73.76, 42.65, 1700, "Albany"],
  ["Charleston", -79.93, 32.78, 1700, "Charles Town"], ["Charleston", -79.93, 32.78, 1790, "Charleston"],
  ["Montreal", -73.59, 45.51, 1650, "Ville-Marie"], ["Montreal", -73.59, 45.51, 1750, "Montreal"],
  ["Pittsburgh", -79.99, 40.44, 1755, "Fort Duquesne"], ["Pittsburgh", -79.99, 40.44, 1760, "Pittsburgh"],
  ["Detroit", -83.05, 42.33, 1750, "Fort Pontchartrain du Détroit"], ["Detroit", -83.05, 42.33, 1770, "Detroit"],
  ["Toronto", -79.42, 43.7, 1800, "York"], ["San Francisco", -122.42, 37.77, 1800, "Yerba Buena"],
  ["New York", -74.01, 40.71, 1650, "New Amsterdam"], ["New York", -74.01, 40.71, 1700, "New York"],
  ["Williamsburg", -76.7, 37.27, 1650, "Middle Plantation"], ["Williamsburg", -76.7, 37.27, 1750, "Williamsburg"],
  ["Cambridge", -71.12, 42.38, 1635, "Newtowne"], ["Cambridge", -71.12, 42.38, 1700, "Cambridge"],
  ["Annapolis Royal", -65.52, 44.74, 1700, "Port-Royal"], ["Annapolis Royal", -65.52, 44.74, 1720, "Annapolis Royal"],
  ["Placentia", -53.97, 47.24, 1700, "Plaisance"], ["Placentia", -53.97, 47.24, 1740, "Placentia"],
  ["Juárez", -106.46, 31.72, 1850, "El Paso del Norte"], ["Portland", -70.26, 43.66, 1700, "Falmouth"], ["Portland", -70.26, 43.66, 1800, "Portland"],
  ["Kingston", -73.99, 41.93, 1655, "Esopus"], ["Kingston", -73.99, 41.93, 1700, "Kingston"],
  ["Wilmington", -75.54, 39.74, 1640, "Fort Christina"], ["Wilmington", -75.54, 39.74, 1750, "Wilmington"],
  ["New Castle", -75.56, 39.66, 1660, "Nieuw Amstel"], ["New Castle", -75.56, 39.66, 1700, "New Castle"]
];
for (const c of CALLED) called(...c);

// The years the page shows (1 July): Plymouth is not there in 1620, and the town is not on the map before it was founded.
shown("Plymouth", -70.67, 41.96, 1620, false); shown("Plymouth", -70.67, 41.96, 1621, true);
shown("Jamestown", -76.78, 37.21, 1606, false); shown("Jamestown", -76.78, 37.21, 1607, true);
shown("Roanoke", -75.71, 35.94, 1600, false); shown("Louisbourg", -59.99, 45.92, 1761, false);
shown("Salem", -70.9, 42.5, 1625, false); shown("Salem", -70.9, 42.5, 1627, true);

// The size of the thing: how many towns north of Mexico first appear between 1500 and 1783, and that none of them is drawn larger
// than the histories allow before the first census (a colonial town of more than 40,000 before 1783 would be a wrong figure).
const early = rows.filter((r) => north(r) && r[4] >= 1500 && r[4] <= 1783);
say(early.length >= 110, "at least 110 towns north of Mexico first appear between 1500 and 1783", early.length + " do");
const big = [];
for (const r of rows) if (north(r) && r[4] < 1783) for (let t = Math.max(1500, Math.ceil(r[4])); t <= 1783 && (r[5] === null || t < r[5]); t += 10) if (popAt(r, t) > 40) { big.push(nameAt(r, t) + " " + t + " " + Math.round(popAt(r, t))); break; }
say(big.length === 0, "no town north of Mexico passes 40,000 before 1783", big);
const tiny = rows.filter((r) => north(r) && r[6].length && r[6].filter((x, i) => i % 2 === 1).some((v) => !(v > 0)));
say(tiny.length === 0, "every figure is above zero", tiny.map((r) => r[1]));
const dupes = [];
for (const r of rows) if (north(r)) for (const q of rows) if (q !== r && north(q) && q[1] === r[1] && Math.abs(q[2] - r[2]) < 0.05 && Math.abs(q[3] - r[3]) < 0.05 && q[4] <= (r[5] ?? 9999) && r[4] <= (q[5] ?? 9999) && r[0] < q[0]) dupes.push(r[1]);
say(dupes.length === 0, "no town is on the map twice in the same place at the same time", dupes);

if (!quiet) {
  for (const y of [1620, 1650, 1700, 1750, 1775]) {
    const list = rows.filter((r) => north(r) && alive(r, y + 0.5)).map((r) => [nameAt(r, y + 0.5), popAt(r, y + 0.5)]).sort((a, b) => b[1] - a[1]);
    console.log("\n" + y + ": " + list.length + " towns north of Mexico (population in thousands)");
    console.log(list.map(([nm, p]) => nm + " " + (p < 1 ? p.toFixed(1) : Math.round(p * 10) / 10)).join(", "));
  }
  console.log("");
}
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
