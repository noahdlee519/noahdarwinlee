// Towns drawn twice, and towns that faded (7 December 2026): reads data/cities-dated.json and data/cities-dated-minor.json
// with no browser and asserts (1) that Anchorage and the other pairs of rows that were one town are on the map once, with the
// figures of the better row, (2) that each town of North America north of Mexico that the tables added for its part in the
// history before 1850 is on the map in its prominent years and gone by a stated later year, or still there in 2020 for a
// stated reason, and (3) prints the whole decision, one line for each town the tables added, to be read in one place.
//   node tools/chronia-faded-towns-check.mjs [--quiet]   (--quiet leaves out the list)
// A row is [id, name, lon, lat, first year, last year or null, [year, thousands, ...], names by date or 0, Wikidata id or 0].
// A town is found by a name it has had and a place (the nearest within 0.3 degrees), so a rename does not lose it.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CITY_ADD } from "../chronia/tools/city-tables.mjs";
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
const popAt = (r, t) => {
  const p = r[6];
  if (t <= p[0]) return p[1];
  for (let i = 2; i < p.length; i += 2) if (t <= p[i]) return p[i - 1] * Math.pow(p[i + 1] / p[i - 1], (t - p[i - 2]) / (p[i] - p[i - 2]));
  return p[p.length - 1];
};
const alive = (r, t) => r[4] <= t && (r[5] === null || t < r[5]);
const R_KM = 6371.0088, rad = Math.PI / 180;
const km = (a, b) => {
  const dl = (b[1] - a[1]) * rad, dn = (b[0] - a[0]) * rad;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dn / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};
const near = (lon, lat, maxKm, t) => rows.filter((r) => alive(r, t) && km([lon, lat], [r[2], r[3]]) <= maxKm);
const close = (a, b, tol) => Math.abs(a - b) <= tol * Math.abs(b);

// North of Mexico: the United States and Canada, by the border's line and a few exclusions (the Bahamas, Bermuda, Greenland).
const BORDER = [[-117.12, 32.53], [-114.72, 32.72], [-111.07, 31.33], [-108.2, 31.33], [-108.2, 31.78], [-106.53, 31.78], [-104.5, 29.6], [-103.1, 28.97], [-102.4, 29.77], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-97.15, 25.96]];
const north = (lon, lat) => {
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

// ---- 1. Towns drawn twice ----------------------------------------------------------------------------------------------------
// Anchorage was two rows: the gazetteer's (149.9 W, 61.218 N, from 1914) and the census's (149.274 W, 61.178 N, 35 km away, from 1944, with the
// census figures), because the builder joins a census place to a city of the same name only within 20 km.
console.log("Anchorage");
{
  const years = [1900, 1914, 1920, 1930, 1944, 1950, 1970, 1990, 2010, 2020];
  const counts = years.map((t) => [t, near(-149.9, 61.218, 45, t).filter((r) => namesOf(r).has("Anchorage")).length]);
  say(counts.every(([t, c]) => c === (t >= 1914 ? 1 : 0)), "Anchorage is on the map once in each year from 1914 to 2020 (and not before)", counts.map(([t, c]) => t + ":" + c).join(" "));
  const a = find("Anchorage", -149.9, 61.218);
  say(!!a && a[4] === 1914, "Anchorage first appears in 1914 (the Alaska Railroad's construction camp)", a ? "first year " + a[4] : "not on the map");
  say(!!a && a[5] === null, "Anchorage goes on to today");
  say(!!a && popAt(a, 1914) > 0.1 && popAt(a, 1914) < 3 && popAt(a, 1920) < 3, "Anchorage begins small (under 3,000 from 1914 to 1920)", a && [popAt(a, 1914), popAt(a, 1920)]);
  // The census's figures, in thousands, to two figures (the file keeps two): 3,495 in 1940, 11,254 in 1950, 44,237 in 1960, 48,081 in 1970,
  // 174,431 in 1980, 226,338 in 1990, 260,283 in 2000, 291,826 in 2010, and the census of 2020, 291,247.
  for (const [t, v] of [[1940, 3.5], [1950, 11.3], [1960, 44.2], [1970, 48.1], [1980, 174.4], [1990, 226.3], [2000, 260.3], [2010, 291.8], [2020, 291.2]])
    say(!!a && close(popAt(a, t), v, 0.03), "Anchorage has " + Math.round(v * 1000) + " people in " + t + " (within 3 percent)", a && popAt(a, t));
}

// Pairs of rows that were one town: after the fix the place has one row in each of these years, and the row that stays is the one named.
// Each is [place, longitude, latitude, radius in km, years it must be on the map once, what was done].
const ONCE = [
  ["Latakia", 35.79, 35.54, 8, [-200, 100, 640, 1000, 1850, 1900, 2000], "Laodicea of Hanson's database, the town on the same site, ends in 1850, when the gazetteer's Latakia begins"],
  ["Mersin", 34.62, 36.81, 8, [-500, 100, 1300, 1850, 1900, 2000], "Pompeiopolis (Soli), the old site 3 km west, wore Mersin's name from 1300 and ends in 1850, when the gazetteer's Mersin begins"],
  ["Split", 16.46, 43.52, 10, [100, 700, 1854, 1900, 2000], "Salona (Solin), the old site 5 km north-east, wore Split's name from 500 and ends in 1854, when the gazetteer's Split begins"],
  ["Podgorica", 19.265, 42.45, 8, [100, 600, 1905, 1950, 2000], "Doclea, the old site 3 km north, wore Podgorica's name from 500 and ends in 1905, when the gazetteer's Podgorica begins"],
  ["Lecce", 18.16, 40.345, 8, [600, 1000, 1600, 2000], "Rudiae, the old site 3 km south-west (a second town of the Messapians and Romans until then), wore Lecce's name from 500 and ends in 500"],
  ["Hohhot", 111.7, 40.83, 15, [1600, 1790, 1800, 1900, 1960, 2000], "Kukukhoto (Guihua, Kweihwa), the old town 9 km east, ends in 1800, when the gazetteer's Hohhot begins"],
  ["Patna", 85.14, 25.6, 8, [-500, -300, 100, 299, 400, 1900, 2000], "Pataliputra, the same town under its old name and 2 km away, is dropped: Patna, which was named Pataliputra, has its figures from -530"],
  ["Faiyum", 30.84, 29.3, 15, [-300, 100, 640, 1000, 1900, 2000], "Arsinoe (Crocodilopolis), the same town 11 km away, is dropped and Faiyum has its figures"],
  ["Sofia", 23.33, 42.71, 8, [100, 1200, 1300, 1350, 1399, 1500, 2000], "Serdica, the same town, ends in 1300, when Sofia's figures begin"],
  ["Monte Albán", -96.77, 17.04, 3, [-400, 600, 700, 800, 849], "the census-less Chandler row of Monte Alban (700 to 900), 0.5 km away, is dropped and the table's Monte Albán (500 BC to 850) has the site"],
  ["Przemyśl", 22.77, 49.78, 4, [981, 1500, 1800, 1850, 1900, 1950, 2020], "Chandler's Przemysl (from 1800, with a tier's 200,000 for 2020), 0.6 km away, is dropped and the table's Przemyśl (from 981) goes on to today"],
  ["Târgoviște", 25.457, 44.93, 5, [1300, 1396, 1450, 1900, 2000], "the table's second Târgoviște (from 1396), 1.7 km away, is removed: the town is Chandler's Târgovişte, from 1300"]
];
for (const [place, lon, lat, rad2, years, what] of ONCE) {
  const counts = years.map((t) => [t, near(lon, lat, rad2, t).length]);
  const wrong = counts.filter(([t, c]) => c !== 1);
  say(wrong.length === 0, place + " is on the map once in " + years.join(", ") + " (" + what + ")", wrong.map(([t, c]) => t + ":" + c).join(" "));
}
{
  const prz = find("Przemyśl", 22.77, 49.78), tar = find("Târgovişte", 25.4567, 44.9254), faiyum = find("Faiyum", 30.842, 29.31), mon = find("Monte Albán", -96.77, 17.04);
  say(!!prz && prz[5] === null && close(popAt(prz, 2020), 58, 0.03) && close(popAt(prz, 1900), 46, 0.03), "Przemyśl has 58,000 people in 2020 and 46,000 in 1900", prz && [prz[5], popAt(prz, 2020), popAt(prz, 1900)]);
  say(!!tar && tar[4] === 1300 && tar[5] === null, "Târgoviște is the town of Chandler's figures, from 1300 and going on to today", tar && [tar[4], tar[5]]);
  say(!!faiyum && close(popAt(faiyum, 100), 81, 0.03), "Faiyum has Arsinoe's 81,000 people in 100", faiyum && popAt(faiyum, 100));
  say(!!mon && mon[4] === -500 && mon[5] === 850, "Monte Albán runs from 500 BC to 850", mon && [mon[4], mon[5]]);
  for (const [name, lon, lat, until] of [["Laodicea", 35.78, 35.56, 1850], ["Pompeiopolis", 34.6, 36.81, 1850], ["Salona", 16.48, 43.54, 1854], ["Doclea", 19.27, 42.47, 1905], ["Rudiae", 18.15, 40.33, 500], ["Guihua", 111.75, 40.84, 1800], ["Serdica", 23.34, 42.72, 1300]]) {
    const r = find(name, lon, lat);
    say(!!r && r[5] === until, name + " ends in " + until + ", the year the town of today's row begins", r ? "last year " + r[5] : "not on the map");
  }
}
// Two towns of one name that are two towns stay two: the two Vindobrigas of Gallia Aquitania (Vendeuvre-du-Poitou and Vendoeuvres, 80 km apart).
say(near(0.83, 46.77, 60, 100).filter((r) => namesOf(r).has("Vindobriga")).length === 2, "the two Vindobrigas of Gaul, which are two towns 80 km apart, are both on the map in 100");

// ---- 2. Towns that faded -----------------------------------------------------------------------------------------------------
// A town of North America north of Mexico that the tables added for its part in the history before 1850 leaves the map when it had fallen
// off (its last year is the year its part ended and the time it took to fade, a round year), unless it is a place of weight today: 25,000
// people or more, a capital of a state, province, or country today, or a town that the sources carry on their own account.
// Each is [name, longitude, latitude, a year it is on the map, a year it is gone by, its last year, the event].
const LEAVES = [
  ["Williamsburg", -76.7, 37.27, 1750, 1830, 1810, "the capital moved to Richmond in 1780"],
  ["New Castle", -75.56, 39.66, 1750, 1830, 1810, "the capital of the Lower Counties moved to Dover in 1777"],
  ["Edenton", -76.61, 36.06, 1750, 1830, 1810, "the royal capital went to New Bern (1766) and the Dismal Swamp Canal of 1805 took the Albemarle's trade to Norfolk"],
  ["Kingston", -73.99, 41.93, 1775, 1830, 1810, "the British burned it in 1777, when New York's first capital fled; it has 24,100 people, just under the line"],
  ["Marblehead", -70.86, 42.5, 1775, 1870, 1850, "the cod fishery fell after the Embargo of 1807 and the war of 1812; 6,200 people in 1850, behind Salem and Lynn"],
  ["Burlington", -74.86, 40.08, 1775, 1840, 1820, "West Jersey's capital lost the legislature to Trenton in 1790"],
  ["St. Augustine", -81.31, 29.89, 1750, 1890, 1865, "Spain ceded Florida in 1821 and Tallahassee replaced it as capital in 1824; under 2,000 people in 1860"],
  ["Natchitoches", -93.09, 31.76, 1790, 1870, 1850, "the Spanish border trade ended with the Adams-Onis Treaty of 1819 and the frontier moved on up the Red River"],
  ["Vincennes", -87.53, 38.68, 1800, 1860, 1840, "the capital of Indiana Territory moved to Corydon in 1813"],
  ["Kaskaskia", -89.92, 37.99, 1800, 1890, 1881, "the capital of Illinois moved to Vandalia in 1819; the flood of 1881 took the town"],
  ["Ste. Genevieve", -90.04, 37.98, 1800, 1860, 1840, "St. Louis passed it, and the lead trade left, after Missouri became a state in 1821"],
  ["Placentia", -53.97, 47.24, 1713, 1770, 1750, "France gave it up at Utrecht in 1713 and its capital moved to Louisbourg"],
  ["Ferryland", -52.88, 47.02, 1650, 1750, 1730, "d'Iberville burned Lord Baltimore's colony in 1696"],
  ["Lunenburg", -64.31, 44.38, 1790, 1870, 1850, "the Foreign Protestants' colony of 1753 had become a fishing town (no single event: unsure)"],
  ["Annapolis Royal", -65.52, 44.74, 1720, 1810, 1790, "the capital of Nova Scotia until Halifax was founded in 1749"],
  ["Tadoussac", -69.72, 48.15, 1650, 1870, 1850, "the King's Posts trade ended with the Hudson's Bay Company's lease in 1859 (unsure)"],
  ["Moose Factory", -80.6, 51.26, 1800, 1920, 1900, "the Hudson's Bay Company sold Rupert's Land to Canada in 1870 and the railways took the trade"],
  ["York Factory", -92.43, 57, 1800, 1920, 1900, "the Hudson's Bay Company sold Rupert's Land to Canada in 1870 and the railways took the trade"],
  ["Mackinac Island", -84.62, 45.85, 1800, 1890, 1865, "the American Fur Company left in 1834 and failed in 1842"],
  ["St. Ignace", -84.73, 45.87, 1700, 1890, 1865, "the mission and the French fort were given up, and the fur trade of the Straits ended with Astor's company"],
  ["Onondaga", -76.12, 42.97, 1750, 1830, 1810, "Van Schaick's expedition burned the towns in 1779 and the nation was driven from them"],
  ["Acoma", -107.58, 34.89, 1700, 1870, 1850, "New Mexico Territory was made in 1850 and the map's New Mexico passes to its American towns"],
  ["Taos", -105.54, 36.44, 1700, 1870, 1850, "New Mexico Territory was made in 1850 and the map's New Mexico passes to its American towns"]
];
for (const [name, lon, lat, there, gone, lastYear, why] of LEAVES) {
  const r = find(name, lon, lat);
  say(!!r && alive(r, there), name + " is on the map in " + there, r ? "years " + r[4] + " to " + r[5] : "not on the map");
  say(!!r && !alive(r, gone), name + " is gone by " + gone, r ? "years " + r[4] + " to " + r[5] : "not on the map");
  say(!!r && r[5] === lastYear, name + " ends in " + lastYear + ": " + why, r ? "last year " + r[5] : "not on the map");
  // It shrinks before it goes: no growth in its last 25 years that the histories do not show (more than a quarter).
  if (r && r[5] !== null) say(popAt(r, r[5] - 0.01) <= popAt(r, r[5] - 25) * 1.25 + 0.05, name + " does not grow in its last 25 years", [popAt(r, r[5] - 25), popAt(r, r[5] - 0.01)]);
}

// The towns the tables added that stay to 2020, and why. Each is [name, longitude, latitude, reason, least 2020 figure in thousands or 0].
const STAYS = [
  ["Santa Fe", -105.94, 35.69, "the capital of New Mexico", 0],
  ["Charlottetown", -63.13, 46.24, "the capital of Prince Edward Island (and 38,800 people)", 0],
  ["Springfield", -72.59, 42.1, "155,000 people", 150], ["Hampton", -76.35, 37.03, "137,000 people", 130], ["Green Bay", -88.01, 44.52, "107,000 people", 100],
  ["Santa Barbara", -119.7, 34.42, "89,000 people", 85], ["Perth Amboy", -74.27, 40.51, "55,000 people", 50], ["Pensacola", -87.22, 30.41, "54,000 people", 50],
  ["Biloxi", -88.89, 30.4, "49,000 people", 45], ["San Luis Obispo", -120.66, 35.28, "48,000 people", 45], ["San Juan Capistrano", -117.66, 33.5, "35,000 people", 30],
  ["Nacogdoches", -94.66, 31.6, "32,000 people", 30], ["Monterey", -121.89, 36.6, "30,000 people (and California's capital to 1850)", 28],
  ["Sault Ste. Marie", -84.35, 46.5, "the twin city on both sides of the St. Marys River: Natural Earth carries it with 83,805 people (the Michigan side has 13,000)", 0]
];
for (const [name, lon, lat, why, least] of STAYS) {
  const r = find(name, lon, lat);
  say(!!r && r[5] === null && alive(r, 2020) && popAt(r, 2020) >= least, name + " is still there in 2020: " + why, r ? "last year " + r[5] + ", " + popAt(r, 2020) : "not on the map");
}
// Towns that the tables redated and the census series carries on its own account (each was among the hundred largest places of the country at
// some census, and has figures to 2010), or that have 25,000 people: still there in 2020.
for (const [name, lon, lat, why] of [
  ["Plymouth", -70.67, 41.96, "61,000 people"], ["Salem", -70.9, 42.5, "44,000 people"], ["Gloucester", -70.69, 42.63, "30,000 people"], ["Dover", -70.88, 43.19, "32,000 people"],
  ["Annapolis", -76.51, 38.97, "the capital of Maryland"], ["Albany", -73.76, 42.65, "the capital of New York"], ["Trenton", -74.76, 40.22, "the capital of New Jersey"],
  ["Providence", -71.41, 41.82, "the capital of Rhode Island"], ["Hartford", -72.67, 41.76, "the capital of Connecticut"], ["Savannah", -81.1, 32.08, "147,000 people"],
  ["New Bern", -77.07, 35.09, "31,000 people"], ["Newport", -71.32, 41.48, "25,000 people"],
  ["Natchez", -91.39, 31.55, "the census series carries it: among the hundred largest places of the country in 1810 to 1850, figures to 2010"],
  ["Portsmouth", -70.78, 43.06, "the census series carries it: among the hundred largest places in 1790 to 1830, figures to 2010"],
  ["Newburyport", -70.89, 42.81, "the census series carries it: among the hundred largest places in 1790 to 1830, figures to 2010"]
]) {
  const r = find(name, lon, lat);
  say(!!r && r[5] === null && alive(r, 2020), name + " is still there in 2020: " + why, r ? "last year " + r[5] : "not on the map");
}

// The towns that the tables added and that were already ended, or that ended with their time: they keep their last years.
const ENDED = [
  ["Jamestown", -76.78, 37.21, 1750], ["St. Mary's City", -76.43, 38.19, 1720], ["Henricus", -77.37, 37.4, 1622], ["Roanoke", -75.71, 35.94, 1590],
  ["Santa Elena", -80.67, 32.28, 1587], ["Fort Caroline", -81.45, 30.39, 1565], ["Old Mobile", -88.03, 31, 1711], ["San Luis de Apalachee", -84.33, 30.44, 1704],
  ["Port-Royal", -65.6, 44.71, 1613], ["Louisbourg", -59.99, 45.92, 1760], ["Fort Frontenac", -76.49, 44.23, 1784], ["Frederica", -81.38, 31.22, 1758],
  ["Los Adaes", -93.33, 31.69, 1773], ["Michilimackinac", -84.73, 45.78, 1781], ["San Gabriel de Yunge", -106.07, 36.07, 1610], ["Hochelaga", -73.58, 45.51, 1580],
  ["Stadacona", -71.21, 46.81, 1580], ["Werowocomoco", -76.65, 37.3, 1609], ["Chota", -84.13, 35.58, 1788], ["Coosa", -84.8, 34.8, 1600], ["Pecos", -105.69, 35.55, 1838],
  ["Hawikuh", -108.97, 34.99, 1680]
];
for (const [name, lon, lat, lastYear] of ENDED) {
  const r = find(name, lon, lat);
  say(!!r && r[5] === lastYear, name + " had ended in " + lastYear + " and still does", r ? "last year " + r[5] : "not on the map");
}

// Every town of CITY_ADD north of Mexico is decided here: a new one added without a decision fails this.
const decided = new Set([...LEAVES, ...STAYS, ...ENDED].map((d) => d[0]));
const added = CITY_ADD.filter(([name, lon, lat]) => north(lon, lat));
const undecided = added.filter(([name]) => !decided.has(name)).map(([name]) => name);
say(undecided.length === 0, "every town of CITY_ADD north of Mexico (" + added.length + ") is decided above", undecided);

if (!quiet) {
  const decisionOf = (name) => LEAVES.some((d) => d[0] === name) ? "leaves" : STAYS.some((d) => d[0] === name) ? "stays" : ENDED.some((d) => d[0] === name) ? "ended" : "undecided";
  console.log("\nThe towns north of Mexico that the tables added (CITY_ADD): first year, last year, people in thousands in 2020, decision");
  for (const [name, lon, lat] of added.slice().sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0]))) {
    const r = find(name, lon, lat);
    if (!r) { console.log("  " + name.padEnd(24) + "not on the map"); continue; }
    const p2020 = alive(r, 2020) ? String(Math.round(popAt(r, 2020) * 10) / 10) : "-";
    console.log("  " + name.padEnd(24) + String(r[4]).padStart(7) + " to " + String(r[5] === null ? "today" : r[5]).padEnd(6) + String(p2020).padStart(7) + "  " + decisionOf(name));
  }
  console.log("");
}
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
