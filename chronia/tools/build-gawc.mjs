// Writes data/gawc.json from tools/gawc.mjs: for each of GaWC's editions, its year and the ids of the cities it ranks Beta- or above,
// as data/cities-dated.json and cities-dated-minor.json name them. The page draws these as large cities (tier 1) from the edition's
// year until the next edition's. A city of the minor file is copied whole into `rows`, so that it is ranked from the first frame
// rather than only once the minor file loads.
//
//   node tools/build-gawc.mjs          writes data/gawc.json
//   node tools/build-gawc.mjs --check  checks that data/gawc.json is what it would write
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GAWC, GAWC_CITY, gawcBeta } from "./gawc.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const data = resolve(here, "../data");

export const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

// The city a GaWC name stands for: GAWC_CITY's id, or the one city whose name is the same, or else the one whose name by date is.
export function resolveCity(name, rows) {
  if (Object.prototype.hasOwnProperty.call(GAWC_CITY, name)) {
    const id = GAWC_CITY[name];
    if (id === null) return null;
    const r = rows.find((x) => x[0] === id);
    if (!r) throw new Error("gawc: no city " + id + " for " + name);
    return r;
  }
  // A city's own name first: Vienne was Vienna in Roman times.
  const want = plain(name);
  let hits = rows.filter((r) => plain(r[1]) === want);
  if (!hits.length) hits = rows.filter((r) => (r[7] || []).some((s) => Array.isArray(s) && plain(String(s[1])) === want));
  if (hits.length !== 1) throw new Error("gawc: " + hits.length + " cities named " + name + (hits.length ? " (" + hits.map((r) => r[0]).join(", ") + ")" : "") + "; add it to GAWC_CITY");
  return hits[0];
}

export function buildGawc(major, minor) {
  const rows = major.rows.concat(minor.rows), minorIds = new Set(minor.rows.map((r) => r[0]));
  const editions = [], extra = new Map(), left = new Set();
  for (const y of Object.keys(GAWC).map(Number).sort((a, b) => a - b)) {
    const ids = [];
    for (const name of gawcBeta(y)) {
      const r = resolveCity(name, rows);
      if (!r) { left.add(name); continue; }
      // A city must be on the map in the edition's year (r[4], its first year; r[5], its last, or null).
      if (!(r[4] <= y && (r[5] === null || y < r[5]))) throw new Error("gawc: " + r[0] + " is not on the map in " + y);
      if (!ids.includes(r[0])) ids.push(r[0]);
      if (minorIds.has(r[0])) extra.set(r[0], r);
    }
    editions.push([y, ids.sort()]);
  }
  return { editions, rows: [...extra.values()], left: [...left] };
}

if (import.meta.url === "file://" + process.argv[1]) {
  const read = (f) => JSON.parse(readFileSync(resolve(data, f), "utf8"));
  const out = buildGawc(read("cities-dated.json"), read("cities-dated-minor.json"));
  const json = JSON.stringify({ editions: out.editions, rows: out.rows });
  const path = resolve(data, "gawc.json");
  if (process.argv.includes("--check")) {
    let now = "";
    try { now = readFileSync(path, "utf8"); } catch (e) { /* missing */ }
    if (now !== json) { console.error("data/gawc.json is out of date: run node tools/build-gawc.mjs"); process.exit(1); }
    console.log("data/gawc.json is up to date");
  } else {
    writeFileSync(path, json);
    console.log("gawc: " + out.editions.map(([y, ids]) => y + " " + ids.length).join(", ") + "; " + out.rows.length + " cities copied from the minor file" + (out.left.length ? "; not on the map: " + out.left.join(", ") : ""));
  }
}
