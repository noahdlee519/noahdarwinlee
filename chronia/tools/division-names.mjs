// The first-level divisions' names, for the page's search (Noah, 24 December 2026: "the search feature should search for
// states/regions too"). Reads data/divisions.json and the regions' files and writes data/division-names.json:
//   { regions: [[key, [[name, first day, last day or null, lon, lat, km²], ...]], ...] }
// the label point and area of each span's shape, from its file's labels. About 4,300 spans, a tenth of the files' size,
// so the search can fetch it when it opens rather than every region's shapes.
// build-divisions.mjs calls it at its end; on its own: node tools/division-names.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export function divisionNames(data) {
  const index = JSON.parse(readFileSync(resolve(data, "divisions.json"), "utf8"));
  const regions = index.regions.map((r) => {
    const f = JSON.parse(readFileSync(resolve(data, r[5]), "utf8"));
    const rows = f.rows.map(([name, first, last, g]) => {
      const lab = f.labels[g];
      return lab ? [name, first, last, lab[0], lab[1], Math.round(lab[4])] : null;
    }).filter(Boolean);
    return [r[0], rows];
  });
  const body = JSON.stringify({ regions });
  writeFileSync(resolve(data, "division-names.json"), body);
  return { regions: regions.length, spans: regions.reduce((t, r) => t + r[1].length, 0), kb: Math.round(body.length / 1024) };
}

if (import.meta.url === "file://" + process.argv[1]) {
  const got = divisionNames(resolve(dirname(fileURLToPath(import.meta.url)), "../data"));
  console.log("division-names.json: " + got.regions + " regions, " + got.spans + " spans, " + got.kb + " KB");
}
