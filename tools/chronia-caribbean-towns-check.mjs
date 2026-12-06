// The towns of the colonial Caribbean (6 December 2026): reads data/cities-dated.json and data/cities-dated-minor.json
// with no browser, asserts by name each town's first year, its last year where it ended, and its name at given dates,
// and prints the towns of the Caribbean frame shown in 1520, 1600, 1650, 1700, 1750, and 1800 with their populations, to be read
// against the histories.
//   node tools/chronia-caribbean-towns-check.mjs [--quiet]   (--quiet leaves out the lists)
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

// The Caribbean frame: lon -93 to -50, lat 3 to 33 (the islands, Bermuda, the Spanish Main's coast, and the Guianas).
const inFrame = (r) => r[2] > -93 && r[2] < -50 && r[3] > 3 && r[3] < 33;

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
const popNear = (name, lon, lat, year, lo, hi) => {
  const r = find(name, lon, lat);
  const p = r ? popAt(r, year) : NaN;
  say(!!r && p >= lo && p <= hi, name + " has " + lo + " to " + hi + " thousand in " + year, r ? Math.round(p * 10) / 10 : "not on the map");
};

// First years: [name, lon, lat, year].
const FIRST = [
  ["La Isabela", -71.02, 19.88, 1494], ["Santo Domingo", -69.89, 18.47, 1496], ["Santiago de los Caballeros", -70.7, 19.45, 1495],
  ["Concepción de La Vega", -70.53, 19.22, 1495], ["Puerto Plata", -70.69, 19.79, 1502], ["Azua", -70.73, 18.45, 1504], ["Baní", -70.33, 18.28, 1764],
  ["Baracoa", -74.51, 20.35, 1511], ["Bayamo", -76.64, 20.37, 1513], ["Trinidad", -79.98, 21.8, 1514], ["Sancti Spíritus", -79.44, 21.93, 1514],
  ["Puerto Príncipe", -77.92, 21.38, 1514], ["Santiago de Cuba", -75.83, 20.02, 1515], ["Havana", -82.38, 23.13, 1519], ["Matanzas", -81.58, 23.04, 1693],
  ["Santa Clara", -79.97, 22.41, 1689], ["Cienfuegos", -80.45, 22.15, 1819], ["Pinar del Río", -83.7, 22.42, 1774], ["Guantánamo", -75.21, 20.14, 1819],
  ["Caparra", -66.12, 18.41, 1508], ["San Germán", -67.04, 18.08, 1511], ["San Juan", -66.11, 18.47, 1521], ["Ponce", -66.62, 18.01, 1692], ["Mayagüez", -67.14, 18.2, 1760],
  ["Sevilla la Nueva", -77.1, 18.43, 1509], ["Santiago de la Vega", -76.96, 17.99, 1534], ["Port Royal", -76.84, 17.94, 1655], ["Kingston", -76.79, 17.997, 1692],
  ["San José de Oruña", -61.41, 10.65, 1592], ["Port of Spain", -61.52, 10.67, 1757], ["Nassau", -77.34, 25.06, 1670], ["Charles Town", -77.34, 25.06, 1670],
  ["St. George", -64.68, 32.38, 1612], ["Hamilton", -64.78, 32.3, 1790], ["Bridgetown", -59.62, 13.11, 1628], ["Old Road Town", -62.8, 17.39, 1624],
  ["Basseterre", -62.73, 17.3, 1627], ["Saint-Pierre", -61.18, 14.74, 1635], ["Fort-Royal", -61.07, 14.6, 1672], ["Basse-Terre", -61.73, 16.0, 1643],
  ["Pointe-à-Pitre", -61.53, 16.24, 1764], ["Cap-Français", -72.2, 19.76, 1670], ["Port-au-Prince", -72.34, 18.54, 1749], ["Petit-Goâve", -72.87, 18.43, 1670],
  ["Les Cayes", -73.75, 18.19, 1726], ["Port-de-Paix", -72.83, 19.94, 1665], ["Willemstad", -68.93, 12.11, 1634], ["Oranjestad", -62.98, 17.48, 1636],
  ["Philipsburg", -63.05, 18.02, 1763], ["Charlotte Amalie", -64.93, 18.34, 1666], ["Christiansted", -64.7, 17.75, 1734], ["Frederiksted", -64.88, 17.71, 1751],
  ["Gustavia", -62.85, 17.9, 1785], ["Santa María la Antigua del Darién", -77.08, 8.05, 1510], ["Nombre de Dios", -79.47, 9.58, 1510], ["Portobelo", -79.65, 9.55, 1597],
  ["Panamá la Vieja", -79.49, 8.99, 1519], ["Panama City", -79.52, 8.99, 1673], ["Cartagena", -75.51, 10.4, 1533], ["Santa Marta", -74.2, 11.24, 1525],
  ["Coro", -69.67, 11.4, 1527], ["Maracaibo", -71.61, 10.67, 1529], ["Cumaná", -64.18, 10.45, 1521], ["Ciudad Bolívar", -63.54, 8.13, 1764],
  ["Santo Tomé de Guayana", -62.61, 8.36, 1595], ["Trujillo", -85.95, 15.92, 1525], ["Campeche", -90.53, 19.84, 1540], ["Paramaribo", -55.17, 5.87, 1650],
  ["Cayenne", -52.33, 4.94, 1643]
];
for (const f of FIRST) first(...f);

// Last years: the towns that ended or were left.
const LAST = [
  ["La Isabela", -71.02, 19.88, 1498], ["Caparra", -66.12, 18.41, 1521], ["Sevilla la Nueva", -77.1, 18.43, 1534], ["Port Royal", -76.84, 17.94, 1692],
  ["Santa María la Antigua del Darién", -77.08, 8.05, 1524], ["Nombre de Dios", -79.47, 9.58, 1597], ["Panamá la Vieja", -79.49, 8.99, 1671],
  ["Santo Tomé de Guayana", -62.61, 8.36, 1764]
];
for (const l of LAST) last(...l);
for (const g of [["Havana", -82.38, 23.13], ["Santo Domingo", -69.89, 18.47], ["Bridgetown", -59.62, 13.11], ["Willemstad", -68.93, 12.11], ["Saint-Pierre", -61.18, 14.74], ["Kingston", -76.79, 17.997], ["Cartagena", -75.51, 10.4]]) goes(...g);

// Names by date.
const CALLED = [
  ["Santiago de la Vega", -76.96, 17.99, 1600, "Santiago de la Vega"], ["Santiago de la Vega", -76.96, 17.99, 1700, "Spanish Town"],
  ["Puerto Príncipe", -77.92, 21.38, 1800, "Puerto Príncipe"], ["Camagüey", -77.92, 21.38, 1950, "Camagüey"],
  ["Cap-Français", -72.2, 19.76, 1750, "Cap-Français"], ["Cap-Français", -72.2, 19.76, 1815, "Cap-Henri"], ["Cap-Français", -72.2, 19.76, 1850, "Cap-Haïtien"],
  ["Fort-Royal", -61.07, 14.6, 1750, "Fort-Royal"], ["Fort-Royal", -61.07, 14.6, 1950, "Fort-de-France"],
  ["Charles Town", -77.34, 25.06, 1680, "Charles Town"], ["Charles Town", -77.34, 25.06, 1750, "Nassau"],
  ["Stabroek", -58.15, 6.8, 1800, "Stabroek"], ["Stabroek", -58.15, 6.8, 1850, "Georgetown"],
  ["Taphus", -64.93, 18.34, 1680, "Taphus"], ["Taphus", -64.93, 18.34, 1750, "Charlotte Amalie"],
  ["Basse-Terre", -62.73, 17.3, 1700, "Basse-Terre"], ["Basse-Terre", -62.73, 17.3, 1750, "Basseterre"],
  ["Angostura", -63.54, 8.13, 1800, "Angostura"], ["Angostura", -63.54, 8.13, 1900, "Ciudad Bolívar"],
  ["Petit-Goâve", -72.87, 18.43, 1700, "Petit-Goâve"], ["Panama City", -79.52, 8.99, 1700, "Panama City"]
];
for (const c of CALLED) called(...c);

// The years the page shows (1 July): a town is not on the map before it was founded, and Port Royal is gone from 1692, the year of the earthquake of 7 June, and Kingston begins.
shown("Port Royal", -76.84, 17.94, 1691, true); shown("Port Royal", -76.84, 17.94, 1692, false);
shown("Kingston", -76.79, 17.997, 1691, false); shown("Kingston", -76.79, 17.997, 1692, true);
shown("Panamá la Vieja", -79.49, 8.99, 1671, false); shown("Panama City", -79.52, 8.99, 1672, false); shown("Panama City", -79.52, 8.99, 1673, true);
shown("La Isabela", -71.02, 19.88, 1493, false); shown("La Isabela", -71.02, 19.88, 1497, true); shown("Cienfuegos", -80.45, 22.15, 1818, false);

// Populations the brief gives.
popNear("Havana", -82.38, 23.13, 1600, 3.5, 4.5); popNear("Havana", -82.38, 23.13, 1790, 48, 54);
popNear("Port Royal", -76.84, 17.94, 1692, 6, 7); popNear("Cap-Français", -72.2, 19.76, 1790, 14, 16); popNear("Bridgetown", -59.62, 13.11, 1700, 9, 11);

// The size of the thing: how many towns of the frame first appear between 1492 and 1850, that none is drawn larger than the histories allow
// before 1791 (Havana's 51,000 in 1791 is the largest), that every figure is above zero, and that none is on the map twice in the same place.
const early = rows.filter((r) => inFrame(r) && r[4] >= 1492 && r[4] <= 1850);
say(early.length >= 90, "at least 90 towns of the frame first appear between 1492 and 1850", early.length + " do");
const big = [];
for (const r of rows) if (inFrame(r) && r[4] < 1790) for (let t = Math.max(1492, Math.ceil(r[4])); t <= 1790 && (r[5] === null || t < r[5]); t += 10) if (popAt(r, t) > 55) { big.push(nameAt(r, t) + " " + t + " " + Math.round(popAt(r, t))); break; }
say(big.length === 0, "no town of the frame passes 55,000 before 1791", big);
const tiny = rows.filter((r) => inFrame(r) && r[6].length && r[6].filter((x, i) => i % 2 === 1).some((v) => !(v > 0)));
say(tiny.length === 0, "every figure is above zero", tiny.map((r) => r[1]));
const dupes = [];
for (const r of rows) if (inFrame(r)) for (const q of rows) if (q !== r && inFrame(q) && Math.abs(q[2] - r[2]) < 0.05 && Math.abs(q[3] - r[3]) < 0.05 && Math.min(q[5] ?? 9999, r[5] ?? 9999) - Math.max(q[4], r[4]) > 1 && r[0] < q[0]) dupes.push(r[1] + "/" + q[1]);
say(dupes.length === 0, "no two towns are on the map in the same place at the same time", dupes);

if (!quiet) {
  for (const y of [1520, 1600, 1650, 1700, 1750, 1800]) {
    const list = rows.filter((r) => inFrame(r) && alive(r, y + 0.5)).map((r) => [nameAt(r, y + 0.5), popAt(r, y + 0.5)]).sort((a, b) => b[1] - a[1]);
    console.log("\n" + y + ": " + list.length + " towns in the frame (population in thousands)");
    console.log(list.map(([nm, p]) => nm + " " + (p < 1 ? p.toFixed(1) : Math.round(p * 10) / 10)).join(", "));
  }
  console.log("");
}
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
