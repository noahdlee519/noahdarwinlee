// The settled land of the British colonies, county by county, for `na-colonies.mjs`: `na-settled.json` gives each of today's counties the year
// lasting colonial settlement reached it (by 1783), and `na-settled-shapes.json` gives those counties' outlines, from Natural Earth's counties
// (public domain), so the build needs no file beyond its own.
//
//   node chronia/tools/na-settled.mjs <ne_10m_admin_2_counties.geojson> [folder of <STATE>.json]
//
// With a folder, the years are folded from one file per state (`{ "US51095": { name, year, by, note } }`, written on 4 December 2026 from the
// standard histories) with the corrections in EDITS below, into `na-settled.json`; without one, `na-settled.json` is read as it stands. Either
// way the shapes are written again for the counties it lists. A county the table leaves out was not settled by 1783.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const here = new URL(".", import.meta.url);
const STATES = ["ME", "NH", "VT", "MA", "RI", "CT", "NY", "NJ", "PA", "DE", "MD", "VA", "WV", "NC", "SC", "GA", "KY", "TN"];

// The years the folding changes, and why.
const EDITS = {
  // The falls of the James were the colony's frontier: Henricus and the plantations below the falls were made from 1611, the falls themselves
  // were seated only round Fort Charles, built there in 1645 (the act of 1646 gave land to those who settled by it).
  US51760: [1646, "the falls of the James; Fort Charles 1645"],
  // Queensborough, the Irish township on the Ogeechee, was settled in 1768.
  US13163: [1768, "Queensborough, Irish township on the Ogeechee"],
  // Nashborough was built in the winter of 1779 to 1780, so it stood on 1 July 1780, not 1779.
  US47037: [1780, "Nashborough, winter of 1779 to 1780"],
  // Harrodsburg was abandoned in the summer of 1774 and settled for good in March 1775.
  US21167: [1775, "Harrodsburg; abandoned 1774, resettled March 1775"],
};
// The counties whose years keep their notes: those of the colonies' first decades and the ones EDITS changes.
const NOTE_BEFORE = 1700;

const [countiesPath, folder] = process.argv.slice(2);
if (!countiesPath) { console.error("usage: node na-settled.mjs <ne_10m_admin_2_counties.geojson> [folder]"); process.exit(1); }
const tablePath = new URL("na-settled.json", here), shapesPath = new URL("na-settled-shapes.json", here);

let years;
if (folder) {
  years = {};
  const files = readdirSync(folder).filter((f) => /^[A-Z]{2}\.json$/.test(f));
  for (const st of STATES) if (!files.includes(st + ".json")) throw new Error("no " + st + ".json in " + folder);
  for (const st of STATES) {
    const j = JSON.parse(readFileSync(folder + "/" + st + ".json", "utf8"));
    for (const [fips, c] of Object.entries(j)) {
      const year = EDITS[fips] ? EDITS[fips][0] : c.year;
      if (year == null) continue;
      if (!(year >= 1600 && year <= 1783)) throw new Error(fips + ": year " + year);
      const note = EDITS[fips] ? EDITS[fips][1] : c.note;
      years[fips] = year < NOTE_BEFORE || EDITS[fips] ? [year, c.name + ": " + note] : year;
    }
  }
  for (const fips of Object.keys(EDITS)) if (!years[fips]) throw new Error("EDITS names " + fips + ", which no state file has");
  const keys = Object.keys(years).sort();
  const lines = keys.map((k) => JSON.stringify(k) + ": " + JSON.stringify(years[k]));
  writeFileSync(tablePath, "{\n\"about\": " + JSON.stringify("The year lasting colonial settlement reached each of today's counties, by Natural Earth's FIPS code; a county not listed was not settled by 1783. A pair is [year, the settlement]. Written by tools/na-settled.mjs; read by tools/na-colonies.mjs.") + ",\n\"years\": {\n" + lines.join(",\n") + "\n}\n}\n");
  console.log("na-settled.json: " + keys.length + " counties with a year");
} else years = JSON.parse(readFileSync(tablePath, "utf8")).years;

// The outlines, as Natural Earth draws them (its counties meet its states' coasts and lines within a square kilometre or so), with
// coordinates to six places (about 10 cm).
const counties = JSON.parse(readFileSync(countiesPath, "utf8")).features;
const shapes = {};
const r6 = (x) => Math.round(x * 1e6) / 1e6;
for (const fips of Object.keys(years).sort()) {
  const f = counties.find((x) => x.properties.FIPS === fips);
  if (!f) throw new Error("Natural Earth's counties have no " + fips);
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  shapes[fips] = polys.map((poly) => poly.map((ring) => ring.map((p) => [r6(p[0]), r6(p[1])])));
}
writeFileSync(shapesPath, JSON.stringify(shapes));
console.log("na-settled-shapes.json: " + Object.keys(shapes).length + " counties");
