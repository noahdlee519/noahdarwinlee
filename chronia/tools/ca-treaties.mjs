// The nations' land inside the claims on today's Canada, from the Hudson's Bay Company's charter of 1670 to 1885 (Noah, 23 December
// 2026: "yes, feel free to upload canada's data. and australia next"; and of 21 December 2026: "run through the rest of the world
// across history to find areas that were claimed but not controlled"). Until then Rupert's Land, the North-Western Territory, New
// Caledonia, British Columbia, and Canada were drawn as whole states over the nations from their first year, as the United States
// was before 22 December 2026 (tools/na-cessions.mjs).
//
// Now a nation's land in those territories stays the nation's, with the territory as its claimant, until a treaty ceded it or the
// claimant sat on it:
//
//  - Rupert's Land from 1670 to 1870, and Canada from 1871: until Treaties 1 to 7 (1871 to 1877), each from the next 1 July after its
//    signing, as the builder counts every year before 1886. The land of no treaty before 1886 (Treaties 8 to 11, 1899 to 1921, and
//    the north of Quebec) stays claimed to the end of 1885.
//  - The North-Western Territory from 1821 to 1870, then Canada; the Arctic islands under the British Arctic Territories from 1871 to
//    1880: no treaty before 1899, so claimed throughout.
//  - New Caledonia, Vancouver Island, and British Columbia from 1846, then Canada from 1872: the Douglas purchases on Vancouver Island
//    (1850 to 1854) are the only treaties, so the colony's own land is drawn by hand where it governed (CA_HELD).
//  - The north shores of Lakes Huron and Superior, which Upper Canada's bounds took in to the height of land: claimed by the Province
//    of Quebec, Upper Canada, and the Province of Canada in turn until the Robinson treaties of September 1850.
//
// The outlines are the Government of Canada's ("Historic treaties", read on 23 December 2026 into tools/ca-treaties.json: see the file's
// own note). Two of them hold land added after 1885, which is cut away here (ADHESIONS): the north of Treaty 5, added by the adhesions
// of 1908 to 1910, and the Montreal Lake and Lac la Ronge adhesion to Treaty 6 of February 1889. The "Southern Ontario Treaties" are
// one outline for a hundred years of surrenders (1764 to 1862), with no dates inside it, so Upper Canada's south stays the colony's
// from its first year, as it was; and Quebec, the Maritimes, and Labrador, where no treaty ceded land, stay the colonies' too.
//
// This file is the table of claims, the treaties' dates, and the hand-drawn areas; tools/na-cessions.mjs lays a nation's shape
// (layNation, "treaty"), and build-eras.mjs (canadaClaims) gives it the builder's shapes and geometry.
import { readFileSync } from "node:fs";
import { controlYear } from "./na-cessions.mjs";

export const CAN_FROM = 1670, CAN_TO = 1885;

// The claims on each region (the regions are the canada step's own shapes in build-eras.mjs, and "Upper Lakes" is the Robinson
// treaties' land inside Upper Canada). An entry is [first year, last year, claimant, "treaty"]: the nation keeps all its land there
// with the claimant on it, less each area of TREATIES and CA_HELD from its year. In the years of no entry the nation's land is as the
// builder laid it, with no claim.
export const CA_CLAIMS = {
  "Rupert's Land": [[1670, 1870, "Rupert's Land", "treaty"], [1871, CAN_TO, "Canada", "treaty"]],
  "North-West": [[1821, 1870, "North-Western Territory", "treaty"], [1871, CAN_TO, "Canada", "treaty"]],
  "Arctic islands": [[1821, 1870, "North-Western Territory", "treaty"], [1871, 1880, "British Arctic Territories", "treaty"], [1881, CAN_TO, "Canada", "treaty"]],
  "New Caledonia": [[1821, 1857, "New Caledonia", "treaty"], [1858, 1871, "British Columbia", "treaty"], [1872, CAN_TO, "Canada", "treaty"]],
  "British Columbia": [[1846, 1857, "New Caledonia", "treaty"], [1858, 1871, "British Columbia", "treaty"], [1872, CAN_TO, "Canada", "treaty"]],
  "Vancouver Island": [[1846, 1848, "New Caledonia", "treaty"], [1849, 1866, "Vancouver Island", "treaty"], [1867, 1871, "British Columbia", "treaty"], [1872, CAN_TO, "Canada", "treaty"]],
  "Upper Lakes": [[1775, 1791, "Province of Quebec", "treaty"], [1792, 1840, "Upper Canada", "treaty"], [1841, 1866, "Province of Canada", "treaty"], [1867, CAN_TO, "Canada", "treaty"]],
};
// The states of the canada step that the nations do not give way to inside the regions.
export const CA_CLAIMANTS = new Set(Object.values(CA_CLAIMS).flatMap((eras) => eras.map((e) => e[2])));

// The day each treaty was signed (the first signing, where there were several), by the dataset's TAG_ID. The Douglas purchases are
// dated by place (DOUGLAS). HT03, the Southern Ontario Treaties, has no one date and is not used.
export const TREATY_DATES = {
  HT07: "1871-08-03", // Treaty 1, Lower Fort Garry
  HT08: "1871-08-21", // Treaty 2, Manitoba Post
  HT09: "1873-10-03", // Treaty 3, the North-West Angle of the Lake of the Woods
  HT10: "1874-09-15", // Treaty 4, Fort Qu'Appelle
  PT0011a: "1875-09-20", // Treaty 5, Berens River (and Norway House on the 24th)
  PT0012a: "1876-08-23", // Treaty 6, Fort Carlton (and Fort Pitt in September)
  HT13: "1877-09-22", // Treaty 7, Blackfoot Crossing
  HT05: "1850-09-07", // Robinson-Superior, Sault Ste. Marie
  PT0002a: "1850-09-09", // Robinson-Huron, Sault Ste. Marie
};
// The Douglas purchases: Fort Victoria, Metchosin, and Sooke in the spring of 1850 and Saanich in February 1852 are one outline in
// the dataset, dated here by the last of them; Fort Rupert in 1851; Nanaimo in December 1854. [south, north, day].
export const DOUGLAS = [[48.0, 48.9, "1852-02-11"], [48.9, 49.5, "1854-12-23"], [50.3, 51.0, "1851-02-08"]];
export const ROBINSON = ["HT05", "PT0002a"];

// Land inside two outlines that was added after 1885, cut out of them.
//  - Treaty 5: the treaty of 1875 ran from Favourable Lake to the north end of Split Lake and back by the Burntwood River and Beaver
//    Lake to the west end of Cumberland Lake (its text); the adhesions of 1908 to 1910 added the north of Manitoba to the 60th
//    parallel. The line of 1875 is drawn here by hand through the lakes the text names, and is good to about 50 km.
//  - Treaty 6: the adhesion of February 1889 added the land north of the treaty's line from Cumberland Lake to the head of Green
//    Lake, as far as the outline's northern edge.
export const ADHESIONS = {
  PT0011a: [[[-94.32, 53.355], [-96.9, 54.4], [-97.3, 54.7], [-96.0, 56.3], [-98.6, 55.6], [-100.4, 55.0], [-101.797, 54.388], [-103.0, 54.388], [-103.0, 61.0], [-89.0, 61.0], [-89.0, 53.355], [-94.32, 53.355]]],
  PT0012a: [[[-103.483, 54.166], [-107.798, 54.485], [-107.9, 55.5], [-103.3, 55.5], [-103.483, 54.166]]],
};

const ring48 = ([x, y], km) => { const out = []; for (let i = 0; i <= 48; i++) { const t = (2 * Math.PI * (i % 48)) / 48; out.push([+(x + (km / (111.32 * Math.cos((y * Math.PI) / 180))) * Math.cos(t)).toFixed(3), +(y + (km / 110.57) * Math.sin(t)).toFixed(3)]); } return out; };
// Land the claimant itself governed, drawn by hand, each from its day (a year alone counts from the next 1 January):
//  - Assiniboia: the Municipal District of Assiniboia, formed on 25 June 1841, fifty miles in every direction from the forks of the
//    Red and the Assiniboine, under the Hudson's Bay Company's governor and council (the Red River Settlement).
//  - The lower Fraser and its canyon: the Colony of British Columbia's government was installed at Fort Langley on 19 November 1858,
//    with magistrates, constables, and town sites at Fort Langley, Hope, and Yale and roads to the diggings about Lillooet and Lytton.
//  - The Cariboo road: the wagon road from Lillooet and Lytton to Barkerville, completed in 1865.
export const CA_HELD = [
  { n: "assiniboia", d: "1841-06-25", polys: [[ring48([-97.13, 49.89], 80.5)]] },
  { n: "fraser", d: "1858-11-19", polys: [[[[-123.3, 49.0], [-121.75, 49.0], [-121.3, 49.35], [-121.25, 49.9], [-121.35, 50.35], [-121.7, 50.8], [-122.15, 50.8], [-122.1, 50.35], [-122.6, 50.3], [-122.45, 49.75], [-122.2, 49.45], [-122.9, 49.4], [-123.3, 49.4], [-123.3, 49.0]]]] },
  { n: "cariboo", d: "1866-01-01", polys: [[[[-121.35, 50.35], [-120.9, 51.2], [-121.4, 52.2], [-121.2, 53.2], [-122.0, 53.3], [-122.8, 53.1], [-122.6, 52.0], [-122.1, 51.0], [-122.15, 50.8], [-121.7, 50.8], [-121.35, 50.35]]]] },
];

// The areas that end a nation's hold: each treaty's outline with its year (less its adhesions), the Douglas purchases by place, and
// the hand-drawn areas. `ops` are the builder's: subtract(polys, [polys]) and boxOf(polys). An area's `from` is the first year the
// land is the claimant's own; one from after `to` (1885) never ends a hold in the dated files.
export function readTreaties(path, to, ops) {
  const raw = JSON.parse(readFileSync(path, "utf8")).treaties, out = [];
  const push = (n, name, d, polys) => { if (polys.length) out.push({ n, name, d, from: Math.min(controlYear(d), to + 1), polys, box: ops.boxOf(polys) }); };
  for (const t of raw) {
    if (t.id === "HT06") {
      for (const poly of t.polys) {
        const y = poly[0].reduce((s, p) => s + p[1], 0) / poly[0].length, row = DOUGLAS.find(([a, b]) => y >= a && y < b);
        if (row) push(t.id, t.name, row[2], [poly]);
      }
      continue;
    }
    const d = TREATY_DATES[t.id];
    if (!d) continue;
    push(t.id, t.name, d, ADHESIONS[t.id] ? ops.subtract(t.polys, [[ADHESIONS[t.id]]]) : t.polys);
  }
  for (const h of CA_HELD) push(h.n, h.n, h.d, h.polys);
  return out.sort((a, b) => a.from - b.from);
}
// The Robinson treaties' land, for the "Upper Lakes" region.
export const robinsonPolys = (path) => JSON.parse(readFileSync(path, "utf8")).treaties.filter((t) => ROBINSON.includes(t.id)).map((t) => t.polys);
