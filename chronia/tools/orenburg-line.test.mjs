// node --test chronia/tools/orenburg-line.test.mjs
// With OREN_FRAME_DATA (a built data folder: data/, or a fast build's, see CHRONIA_BOX in build-eras.mjs) and NODE_PATH (with d3-geo and
// topojson-client, as for the build), it measures Russia's Orenburg line from 1750 to 1805 (Noah, 14 December 2026, of the map on
// 15 June 1782 between Orenburg and Orsk: slivers named "Central Asian khanates" along the Ural and the Tobol). The Orenburg line of forts
// along the Yaik (Ural) and the Uy line above it were Russia's from the 1730s and 1740s (Orsk 1735, Orenburg 1743, Troitsk 1743), and Omsk
// from 1716, so there is no khanate there and no "Disputed land" of one on any year of the map.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const DATA = process.env.OREN_FRAME_DATA;
const NAMES = new Set(["Central Asian khanates", "Disputed land"]);
const BOX = [52, 50, 76, 56]; // west, south, east, north
const YEARS = [1782];
for (let y = 1750; y <= 1805; y += 5) YEARS.push(y);

const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
// Every shape of the two names that has a polygon whose bounds meet the box, in the years: "name year first-last west,south..east,north".
function strays(dir, years) {
  const require = createRequire(import.meta.url);
  const client = require("topojson-client");
  const eras = JSON.parse(readFileSync(resolve(dir, "eras.json"), "utf8"));
  const names = eras.polities.map((p) => p[0]);
  const found = [];
  for (const [from, file] of eras.dated.chunks) {
    const body = JSON.parse(readFileSync(resolve(dir, file), "utf8"));
    if (!years.some((y) => y >= from && y <= body.to)) continue;
    body.rows.forEach((r, i) => {
      if (!NAMES.has(names[r[0]])) return;
      const ys = years.filter((y) => y >= r[2] && y <= r[3]);
      if (!ys.length) return;
      const g = body.lo.objects.p.geometries[i] && client.feature(body.lo, body.lo.objects.p.geometries[i]).geometry;
      for (const poly of polysOf(g)) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const c of poly[0]) { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; }
        if (x1 >= BOX[0] && x0 <= BOX[2] && y1 >= BOX[1] && y0 <= BOX[3]) found.push(names[r[0]] + " in " + ys.join(",") + " (" + r[2] + "-" + r[3] + ") " + [x0, y0, x1, y1].map((v) => v.toFixed(1)).join(","));
      }
    });
  }
  return found;
}

test("no Central Asian khanates and no Disputed land of one on the Orenburg line, 1750 to 1805", (t) => {
  if (!DATA) return t.skip("set OREN_FRAME_DATA to a data folder to measure it");
  const found = strays(DATA, YEARS);
  assert.deepEqual(found, [], "shapes named " + [...NAMES].join(" or ") + " between 50 and 56 N and 52 and 76 E:\n" + found.join("\n"));
});

test("the land of the Orenburg line, the Uy line, and Omsk is the Russian Empire's, and the jüzes keep theirs", async (t) => {
  if (!DATA) return t.skip("set OREN_FRAME_DATA to a data folder to measure it");
  const { pointsAt } = await import("./na-frame.mjs");
  const at = {
    "Orsk and the Ural (60.42 E 51.36 N)": [60.42, 51.36], "the Ural below Orenburg (54.2 E 51.35 N)": [54.2, 51.35],
    "the Uy and the upper Tobol (60.6 E 52.5 N)": [60.6, 52.5], "Omsk (73.4 E 54.9 N)": [73.4, 54.9], "Bashkiria (58 E 54 N)": [58, 54],
  };
  // (61.2 E 52.8 N, and 66 E 50 N, are not the guards they might seem: the Central Asia table draws today's Kazakhstan, and today's border
  // runs south of the Uy, so the first is its Middle jüz, and the Kostanay districts round the second are its Junior jüz.)
  const guards = { "the Junior jüz (57 E 48 N)": [[57, 48], "Junior jüz"], "the Middle jüz (70 E 49 N)": [[70, 49], "Middle jüz"], "the Middle jüz at the border (61.2 E 52.8 N)": [[61.2, 52.8], "Middle jüz"] };
  const years = YEARS.slice().sort((a, b) => a - b);
  const holders = pointsAt(DATA, at, years), keepers = pointsAt(DATA, Object.fromEntries(Object.entries(guards).map(([k, v]) => [k, v[0]])), [1782]);
  const wrong = [];
  for (const [k, list] of Object.entries(holders)) list.forEach((h, i) => { if (h !== "Russian Empire") wrong.push(k + " in " + years[i] + " is " + (h || "nothing")); });
  for (const [k, [, want]] of Object.entries(guards)) if (keepers[k][0] !== want) wrong.push(k + " in 1782 is " + (keepers[k][0] || "nothing") + ", not " + want);
  assert.deepEqual(wrong, []);
});
