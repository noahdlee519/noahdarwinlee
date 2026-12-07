// The Cinque Ports (6 December 2026): reads data/cities-dated.json and data/cities-dated-minor.json with no browser, asserts by name each
// town's first year, its last year where it ended, its name at given dates, and a few of its figures, and prints the towns of the coast of
// Kent and East Sussex (and Brightlingsea in Essex) shown in 1086, 1200, 1300, 1400, 1600, and 1800 with their populations, to be read
// against the histories.
//   node tools/chronia-cinque-ports-check.mjs [--quiet]   (--quiet leaves out the lists)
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

// The coast of Kent and East Sussex, and the one limb in Essex.
const onCoast = (r) => (r[2] > -0.3 && r[2] < 1.5 && r[3] > 50.7 && r[3] < 51.45) || r[1] === "Brightlingsea";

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
const fewer = (name, lon, lat, y0, y1, ratio) => {
  const r = find(name, lon, lat);
  const a = r ? popAt(r, y0) : NaN, b = r ? popAt(r, y1) : NaN;
  say(!!r && b <= a * ratio, name + " is at most " + ratio + " of its size of " + y0 + " in " + y1, r ? Math.round(a * 10) / 10 + " then " + Math.round(b * 10) / 10 : "not on the map");
};

// The towns: [name, lon, lat].
const HASTINGS = ["Hastings", 0.573, 50.856], DOVER = ["Dover", 1.3, 51.133], SANDWICH = ["Sandwich", 1.34, 51.27], HYTHE = ["Hythe", 1.085, 51.07],
  ROMNEY = ["New Romney", 0.94, 50.985], RYE = ["Rye", 0.735, 50.95], OLDWIN = ["Old Winchelsea", 0.74, 50.905], WIN = ["Winchelsea", 0.716, 50.924],
  DEAL = ["Deal", 1.4, 51.22], RAMSGATE = ["Ramsgate", 1.42, 51.335], FAVERSHAM = ["Faversham", 0.89, 51.315], FOLKESTONE = ["Folkestone", 1.183, 51.083],
  MARGATE = ["Margate", 1.385, 51.385], LYDD = ["Lydd", 0.91, 50.95], TENTERDEN = ["Tenterden", 0.69, 51.07], SEAFORD = ["Seaford", 0.1, 50.77],
  PEVENSEY = ["Pevensey", 0.34, 50.815], FORDWICH = ["Fordwich", 1.15, 51.3], BRIGHTLINGSEA = ["Brightlingsea", 1.02, 51.81];
const ALL = [HASTINGS, DOVER, SANDWICH, HYTHE, ROMNEY, RYE, OLDWIN, WIN, DEAL, RAMSGATE, FAVERSHAM, FOLKESTONE, MARGATE, LYDD, TENTERDEN, SEAFORD, PEVENSEY, FORDWICH, BRIGHTLINGSEA];

// First years: Dover from the fort of the Classis Britannica (about 130), Folkestone from St. Eanswythe's nunnery (about 630), Sandwich from its
// first record (851), Hastings from the mint of Athelstan (about 930), the rest from Domesday or the first sure mention.
const FIRST = [
  [...DOVER, 130], [...FOLKESTONE, 630], [...SANDWICH, 851], [...HASTINGS, 930], [...HYTHE, 1086], [...ROMNEY, 1086], [...RYE, 1150], [...OLDWIN, 1052], [...WIN, 1288],
  [...DEAL, 1086], [...FAVERSHAM, 1086], [...LYDD, 1086], [...SEAFORD, 1086], [...PEVENSEY, 1066], [...FORDWICH, 1086], [...BRIGHTLINGSEA, 1086],
  [...MARGATE, 1300], [...TENTERDEN, 1300], [...RAMSGATE, 1400]
];
for (const f of FIRST) first(...f);

// Old Winchelsea was drowned in the storms of 1250 and 1287, and Edward I's new town on the hill of Iham was laid out from 1288.
last(...OLDWIN, 1288);
for (const t of ALL) if (t !== OLDWIN) goes(...t);

// Names by date.
const CALLED = [
  [...DOVER, 300, "Dubris"], [...DOVER, 800, "Dofras"], [...DOVER, 1200, "Dover"], [...DOVER, 1900, "Dover"],
  [...HASTINGS, 1000, "Hæstingas"], [...HASTINGS, 1300, "Hastings"],
  [...SANDWICH, 1000, "Sandwic"], [...SANDWICH, 1300, "Sandwich"],
  [...FOLKESTONE, 800, "Folcanstan"], [...FOLKESTONE, 1300, "Folkestone"],
  [...OLDWIN, 1250, "Old Winchelsea"], [...WIN, 1300, "Winchelsea"]
];
for (const c of CALLED) called(...c);

// The years the page shows (1 July): the old town is gone from 1288 and the new one begins.
shown(...OLDWIN, 1287, true); shown(...OLDWIN, 1288, false); shown(...WIN, 1287, false); shown(...WIN, 1288, true);
shown(...DOVER, 129, false); shown(...DOVER, 130, true); shown(...HASTINGS, 929, false); shown(...HASTINGS, 930, true);
shown(...SANDWICH, 850, false); shown(...SANDWICH, 851, true); shown(...RAMSGATE, 1399, false); shown(...RAMSGATE, 1400, true);

// Their rise: about 1200 to 1300 the head ports, Rye, and Winchelsea were towns of a few thousand, Sandwich and Dover the largest.
for (const t of [HASTINGS, DOVER, SANDWICH, HYTHE, ROMNEY, RYE, WIN]) popNear(...t, 1300, 1.5, 5);
popNear(...SANDWICH, 1300, 3, 5); popNear(...DOVER, 1300, 3, 5);
popNear(...OLDWIN, 1250, 2, 4);
{
  const at = (t) => [HASTINGS, HYTHE, ROMNEY, RYE, WIN].map((x) => find(...x)).filter((r) => r && alive(r, 1300)).map((r) => popAt(r, 1300));
  const s = find(...SANDWICH), d = find(...DOVER);
  say(!!s && !!d && Math.min(popAt(s, 1300), popAt(d, 1300)) >= Math.max(...at()), "Sandwich and Dover are the largest of the Ports in 1300", at());
}

// Their fall, each with its cause: the storm of 1287 and the silting of the Romney haven, the raids of 1339 to 1377 on Hastings, Rye, and Winchelsea,
// the silting of Sandwich's haven, the loss of Hastings's harbour.
fewer(...ROMNEY, 1250, 1450, 0.5); fewer(...HASTINGS, 1250, 1450, 0.5); fewer(...RYE, 1350, 1378, 0.6); fewer(...WIN, 1340, 1450, 0.5);
fewer(...SANDWICH, 1300, 1700, 0.9); fewer(...HYTHE, 1300, 1600, 0.6); fewer(...FORDWICH, 1300, 1600, 0.6);
// Dover stays a working port, and the limbs outgrow their heads: Deal over Sandwich by 1700, Ramsgate and Margate over Sandwich by 1851, Folkestone over Hythe by 1851.
{
  const big = (a, b, t, msg) => { const x = find(...a), y = find(...b); say(!!x && !!y && popAt(x, t) > popAt(y, t), msg, x && y ? [popAt(x, t), popAt(y, t)] : "missing"); };
  big(DEAL, SANDWICH, 1700, "Deal is larger than Sandwich in 1700");
  big(RAMSGATE, SANDWICH, 1851, "Ramsgate is larger than Sandwich in 1851"); big(MARGATE, SANDWICH, 1851, "Margate is larger than Sandwich in 1851");
  big(FOLKESTONE, HYTHE, 1851, "Folkestone is larger than Hythe in 1851"); big(DOVER, HASTINGS, 1800, "Dover is larger than Hastings in 1800");
  big(HASTINGS, DOVER, 1950, "Hastings is larger than Dover in 1950");
}

// The modern figures the brief gives (Hastings about 91,000, Dover about 31,000, Folkestone about 52,000), and the old wrong ones gone.
popNear(...HASTINGS, 2020, 88, 94); popNear(...DOVER, 2020, 29, 33); popNear(...FOLKESTONE, 2020, 50, 54);
popNear(...DOVER, 1950, 30, 40); popNear(...HASTINGS, 1950, 55, 70); popNear(...FOLKESTONE, 1950, 38, 50);
popNear(...HASTINGS, 1900, 55, 70); popNear(...DOVER, 1900, 35, 45); popNear(...FOLKESTONE, 1900, 25, 35);

// The size of the thing: no town of the Ports passes 5,000 before 1700, every figure is above zero, and no name is on the map twice in the same place.
const tow = ALL.map((t) => find(...t)).filter(Boolean);
const big = [];
for (const r of tow) for (let t = Math.ceil(r[4]); t < 1700 && (r[5] === null || t < r[5]); t += 10) if (popAt(r, t) > 5) { big.push(r[1] + " " + t); break; }
say(big.length === 0, "no town of the Ports passes 5,000 before 1700", big);
const tiny = tow.filter((r) => r[6].filter((x, i) => i % 2 === 1).some((v) => !(v > 0)));
say(tiny.length === 0, "every figure is above zero", tiny.map((r) => r[1]));
const dupes = [];
for (const r of rows) if (onCoast(r)) for (const q of rows) if (q !== r && onCoast(q) && q[1] === r[1] && Math.abs(q[2] - r[2]) < 0.05 && Math.abs(q[3] - r[3]) < 0.05 && Math.min(q[5] ?? 9999, r[5] ?? 9999) - Math.max(q[4], r[4]) > 1 && r[0] < q[0]) dupes.push(r[1]);
say(dupes.length === 0, "no town is on the map twice in the same place at the same time", dupes);

if (!quiet) {
  for (const y of [1086, 1200, 1300, 1400, 1600, 1800]) {
    const list = rows.filter((r) => onCoast(r) && alive(r, y + 0.5)).map((r) => [nameAt(r, y + 0.5), popAt(r, y + 0.5)]).sort((a, b) => b[1] - a[1]);
    console.log("\n" + y + ": " + list.length + " towns of the coast (population in thousands)");
    console.log(list.map(([nm, p]) => nm + " " + (p < 1 ? p.toFixed(1) : Math.round(p * 10) / 10)).join(", "));
  }
  console.log("");
}
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
