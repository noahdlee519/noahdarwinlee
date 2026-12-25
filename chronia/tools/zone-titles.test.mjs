// node --test chronia/tools/zone-titles.test.mjs
// A state's card must not take the article of a wartime occupation that shares its name. Noah, 25 December 2026, with
// the picture on Ukraine's card on 18 July 2018, a map of the Central Powers' occupation of 1918: "why is this the image
// of ukraine in 2018". tools/occupations.json names its zone of 1918 "Ukraine", with the article "1918 Central Powers
// occupation of Ukraine", and the builder gave that article to every shape named Ukraine, to this day; Lithuania
// likewise had "Kingdom of Lithuania (1918)". Only a zone that is drawn on the main map under its own name (OCC_ON_MAP)
// may name the article of the shapes of that name.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const data = process.env.ZONE_TITLES_DATA || join(here, "../data");
const eras = JSON.parse(readFileSync(join(data, "eras.json"), "utf8"));
const occ = JSON.parse(readFileSync(join(here, "occupations.json"), "utf8"));
const src = readFileSync(join(here, "build-eras.mjs"), "utf8");
const onMap = new Set([...(/const OCC_ON_MAP = \{([\s\S]*?)\};/.exec(src) || ["", ""])[1].matchAll(/"([^"]+)":/g)].map((m) => m[1]));
const titlesOf = (p) => (typeof p[3] === "string" ? [p[3]] : p[3].map((s) => s[1]));

test("the builder knows which zones are drawn on the main map", () => {
  assert.ok(onMap.has("rhineland") && onMap.has("mesopotamia") && !onMap.has("ukraine-de"), [...onMap].join(", "));
});

test("no state carries the article of a zone that is not on the main map", () => {
  const off = occ.zones.filter((z) => z.wiki && !onMap.has(z.key));
  assert.ok(off.some((z) => z.name === "Ukraine") && off.some((z) => z.name === "Lithuania"));
  const wrong = [];
  for (const z of off) for (const p of eras.polities) if (p[0] === z.name && z.wiki !== z.name && titlesOf(p).includes(z.wiki)) wrong.push(p[0] + ": " + z.wiki);
  assert.deepEqual(wrong, []);
});

test("Ukraine's and Lithuania's cards open their own articles", () => {
  for (const name of ["Ukraine", "Lithuania"]) assert.deepEqual(eras.polities.filter((p) => p[0] === name).map(titlesOf), [[name]]);
});
