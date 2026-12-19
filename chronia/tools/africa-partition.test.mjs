// node --test chronia/tools/africa-partition.test.mjs
//
// The partition of Africa, 1880 to 1914 (docs/superpowers/specs/2026-12-17-chronia-africa-partition-design.md). Two kinds of check:
//   - The tables' timelines (no build needed; with NODE_MODULES, or NODE_PATH, set to a folder with topojson-client, the zones are
//     built too): every claim in the five tables is read (a claim the table's own Rows() drops is a fault), every claimant is an
//     owner of its table, and the shared builder (tools/africa-partition.mjs) gives the tables' own spans to 1885 for every row
//     without a claim.
//   - The built map (with AFRICA_FRAME_DATA, a data folder: a fast build's, see CHRONIA_NA and CHRONIA_MODERN in build-eras.mjs, or
//     data/ after the full build; and NODE_PATH as for the build): the four samples of 17 December 2026 (Msiri's Yeke Kingdom, the
//     Luba Empire, the Gaza Empire, and the Ndebele Kingdom) are their own, claimed and controlled on their days; nothing changes in
//     their zones on 26 February 1885 or on 1 January 1886; the Orange Free State is on the map through 1885; and three zones no
//     sample touches read as they do in chronia/data. It prints, without asserting it yet, every day from 1880 to 1914 on which more
//     than 2% of a one-degree grid over Africa changes holder.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { entryOf, checkRows, tableSpans, periodsOf, hasLate, toDay } from "./africa-partition.mjs";
import * as WA from "./west-africa.mjs";
import * as GU from "./guinea.mjs";
import * as EC from "./east-central.mjs";
import * as SAF from "./southern.mjs";
import * as HORN from "./horn.mjs";
import * as NILE from "./nile.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const TABLES = [
  { label: "west-africa", file: "west-africa.mjs", zones: "west-africa-zones.json", rows: WA.westAfricaRows, owners: WA.westAfricaOwners, build: WA.buildWestAfrica },
  { label: "guinea", file: "guinea.mjs", zones: "guinea-zones.json", rows: GU.guineaRows, owners: GU.guineaOwners, build: GU.buildGuinea },
  { label: "east-central", file: "east-central.mjs", zones: "east-central-zones.json", rows: EC.ecRows, owners: EC.ecOwners, build: EC.buildEastCentral },
  { label: "southern", file: "southern.mjs", zones: "southern-zones.json", rows: SAF.saRows, owners: SAF.saOwners, build: SAF.buildSouthern },
  { label: "horn", file: "horn.mjs", zones: "horn-zones.json", rows: HORN.hornRows, owners: HORN.hornOwners, build: HORN.buildHorn },
  // The Nile's table begins in 1881 (its first day is `start`).
  { label: "nile", file: "nile.mjs", zones: "nile-zones.json", rows: NILE.nileRows, owners: NILE.nileOwners, build: NILE.buildNile, start: NILE.NILE_START },
];

const modules = process.env.NODE_MODULES || (process.env.NODE_PATH || "").split(":").find(Boolean);
const req = modules ? createRequire(resolve(modules, "x.js")) : null;

test("the timeline grammar: a date, an owner, and a claim", () => {
  assert.deepEqual(entryOf("1856-01-01 YEKE"), { a: Date.UTC(1856, 0, 1) / 864e5, k: "YEKE" });
  assert.deepEqual(entryOf("1885-07-01 YEKE claim:CFS"), { a: Date.UTC(1885, 6, 1) / 864e5, k: "YEKE", c: "CFS" });
  assert.throws(() => entryOf("1885-07-01 YEKE CFS"));
  assert.throws(() => entryOf("1885-07-01 YEKE claim:CFS claim:GEA"));
});

for (const T of TABLES) {
  test(T.label + ": every claim in the table is read, and every claimant is an owner of the table", () => {
    // A claim written in the file (a "claim:" word in a timeline) that the table's Rows() does not keep: the table still splits its
    // entries with `const [d, k] = e.split(/\s+/)`, and must read them with entryOf from tools/africa-partition.mjs.
    const written = (readFileSync(resolve(here, T.file), "utf8").match(/ claim:[A-Z_0-9]+/g) || []).length;
    const rows = T.rows(), read = rows.reduce((n, r) => n + r.per.filter((p) => p.c).length, 0);
    assert.equal(read, written, T.label + ": " + written + " claims written, " + read + " read");
    assert.deepEqual(checkRows(rows, T.owners(), T.label), []);
  });

  test(T.label + ": the shared builder gives the table's own spans to 1885 for the rows without a claim", (t) => {
    if (!req) return t.skip("set NODE_MODULES or NODE_PATH to a folder with topojson-client to build the zones");
    const client = req("topojson-client");
    const topo = JSON.parse(readFileSync(resolve(here, T.zones), "utf8"));
    const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
    const env = { topo, client, rewind: (p) => p, polysOf };
    const rows = T.rows(), mine = tableSpans(env, { rows, owners: T.owners(), label: T.label, ...(T.start ? { start: T.start } : {}) });
    const claimed = new Set(), O = T.owners();
    // Every row now runs on to 1920, and a run that begins after 1 July 1885 is drawn from its day in 1885: the owners of rows that carry
    // anything past 1885, or change after 1 July 1885, are left out of the comparison, and the table's own spans are cut at 1885.
    for (const r of periodsOf(rows)) if (hasLate(r.per) || r.per.some((p) => p.a > toDay("1885-07-01"))) for (const p of r.per) claimed.add(p.k);
    const theirs = T.build(env).spans.filter((s) => s.first <= 1885).map((s) => (s.last > 1885 ? { ...s, last: 1885, dayTo: null, to: "1885-12-31" } : s));
    const names = new Set([...claimed].map((k) => O[k] && O[k][0][1].name).filter(Boolean));
    const key = (s) => JSON.stringify([s.name, s.ruler, s.status, s.people, s.first, s.last, s.dayFrom, s.dayTo, s.polys.length]);
    const a = theirs.filter((s) => !names.has(s.name)).map(key).sort(), b = mine.spans.filter((s) => s.first <= 1885 && !names.has(s.name)).map(key).sort();
    assert.deepEqual(b, a);
    assert.equal(mine.zones, topo.objects.zones.geometries.length);
  });
}

// ---- The built map -------------------------------------------------------------------------------------------------------------
const DATA = process.env.AFRICA_FRAME_DATA ? resolve(process.env.AFRICA_FRAME_DATA) : null;
// The data from before the partition, for "as it was": the repository's own data while a fast build is measured, and, once the built
// data is the repository's, a copy of the data kept from before the build (AFRICA_FRAME_REF).
const REF = process.env.AFRICA_FRAME_REF ? resolve(process.env.AFRICA_FRAME_REF) : resolve(here, "../data");
const frames = new Map();
const frameOf = async (dir, pts) => {
  const { frame, dayOf } = await import("./africa-frame.mjs");
  const k = dir + "|" + JSON.stringify(pts);
  if (!frames.has(k)) frames.set(k, frame(dir, pts, dayOf("1879-12-31"), dayOf("1914-12-31")));
  return frames.get(k);
};
const holderAt = async (dir, pt, iso) => {
  const { dayOf } = await import("./africa-frame.mjs");
  const F = await frameOf(dir, [pt]);
  return F.holder(0, dayOf(iso));
};
const brief = (h) => (h ? { name: h.name, claimant: h.claimant || "" } : null);

// The samples: [label, point, [date, owner, claimant]...].
const SAMPLES = [
  ["Msiri's capital, Bunkeya (26.97 E 10.40 S)", [26.97, -10.4], [["1886-07-01", "Yeke Kingdom", "Congo Free State"], ["1890-07-01", "Yeke Kingdom", "Congo Free State"], ["1892-07-01", "Congo Free State", ""]]],
  ["the Luba heartland (26.0 E 8.0 S)", [26.0, -8.0], [["1886-07-01", "Luba Empire", "Congo Free State"], ["1899-07-01", "Luba Empire", "Congo Free State"], ["1900-07-01", "Congo Free State", ""]]],
  ["Gungunhana's capital, Manjacaze (33.88 E 24.71 S)", [33.88, -24.71], [["1886-07-01", "Gaza Empire", ""], ["1890-07-01", "Gaza Empire", ""], ["1892-07-01", "Gaza Empire", "Mozambique"], ["1896-07-01", "Mozambique", ""]]],
  ["Lobengula's capital, Bulawayo (28.58 E 20.15 S)", [28.58, -20.15], [["1886-07-01", "Ndebele Kingdom", ""], ["1889-07-01", "Ndebele Kingdom", ""], ["1890-07-01", "Ndebele Kingdom", "Southern Rhodesia"], ["1893-07-01", "Ndebele Kingdom", "Southern Rhodesia"], ["1894-07-01", "Southern Rhodesia", ""]]],
];

for (const [label, pt, want] of SAMPLES) {
  test("sample: " + label, async (t) => {
    if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
    const got = [];
    for (const [iso] of want) got.push([iso, brief(await holderAt(DATA, pt, iso))]);
    assert.deepEqual(got, want.map(([iso, name, claimant]) => [iso, { name, claimant }]));
  });
}

test("sample: on 1 July 1892 no Yeke Kingdom is left, and the Congo Free State has no line of its own at Bunkeya", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { loadShapes, dayOf } = await import("./africa-frame.mjs");
  const { shapes } = loadShapes(DATA, dayOf("1892-07-01"), dayOf("1892-07-01"));
  assert.deepEqual(shapes.filter((s) => s.name === "Yeke Kingdom").map((s) => s.file + "#" + s.row), []);
  // The Lulua's country (23 E 7 S), which the Congo Free State held from its proclamation, before it held Bunkeya.
  const away = [23, -7], d = dayOf("1892-07-01");
  const F = await frameOf(DATA, [[26.97, -10.4], away]);
  const before = F.holder(1, dayOf("1890-07-01")), a = F.holder(0, d), b = F.holder(1, d);
  assert.equal(before && before.name, "Congo Free State", "the Lulua's country is not the Congo Free State's in 1890");
  assert.ok(a && b && a.file === b.file && a.row === b.row, "Bunkeya and the Lulua's country are in different shapes: " + (a && a.file + "#" + a.row) + " and " + (b && b.file + "#" + b.row));
});

// Points of the samples' zones (a 0.5° grid over each zone's box, kept where the zone holds them).
const zonePoints = (file, ids) => {
  const client = req("topojson-client"), d3 = req("d3-geo");
  const topo = JSON.parse(readFileSync(resolve(here, file), "utf8"));
  const out = [];
  for (const g of topo.objects.zones.geometries.filter((x) => ids.includes(x.properties.z))) {
    const f = client.feature(topo, g).geometry, b = d3.geoBounds(f);
    for (let y = Math.ceil(b[0][1] * 2) / 2; y <= b[1][1]; y += 0.5) for (let x = Math.ceil(b[0][0] * 2) / 2; x <= b[1][0]; x += 0.5) if (d3.geoContains(f, [x, y])) out.push([x, y]);
  }
  return out;
};

// Control is true from its own day, before CShapes draws the colony there (integration, 17 December 2026): the zone is the colony's
// plain land under its name of the rows from 1886, on both sides of CShapes' first day of it, one shape at a time and with no change
// of name on that day. [label, point, control day, CShapes' first day there, name, ruler].
const EARLY = [
  ["Mpezeni's Ngoni at Chipata (32.65 E 13.64 S), Northeastern Rhodesia's from January 1898", [32.65, -13.64], "1898-01-01", "1900-01-29", "Northeastern Rhodesia", "United Kingdom"],
  ["Abomey (1.99 E 7.18 N), France's Dahomey from Behanzin's surrender (25 January 1894)", [1.99, 7.18], "1894-01-25", "1895-01-01", "Dahomey", "French Third Republic"],
];
for (const [label, pt, from, cs, name, ruler] of EARLY) {
  test("control before CShapes draws the colony: " + label, async (t) => {
    if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
    const { dayOf } = await import("./africa-frame.mjs");
    const F = await frameOf(DATA, [pt]), got = [];
    for (const day of [dayOf(from), dayOf(from) + 180, dayOf(cs) - 1, dayOf(cs), dayOf(cs) + 180]) {
      const h = F.holder(0, day), n = F.at[0].filter((s) => s.a <= day && day <= s.z).length;
      got.push([day, h ? h.name : "", h ? h.ruler : "", n]);
    }
    assert.deepEqual(got.map((g) => g.slice(1)), got.map(() => [name, ruler, 1]), JSON.stringify(got));
  });
}

test("sample zones: nothing changes on 26 February 1885 or on 1 January 1886", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { dayOf, keyOf } = await import("./africa-frame.mjs");
  const pts = zonePoints("east-central-zones.json", ["COD/YEKE", "COD/LUBA"]).concat(zonePoints("southern-zones.json", ["MOZ/GAZA", "MOZ/RONGA", "ZWE/MATABELE"]));
  const F = await frameOf(DATA, pts), moved = [];
  for (const [a, b] of [["1885-02-25", "1885-02-27"], ["1885-12-31", "1886-01-01"]]) F.pts.forEach((p, k) => {
    const x = keyOf(F.holder(k, dayOf(a))), y = keyOf(F.holder(k, dayOf(b)));
    if (x !== y) moved.push(a + " to " + b + " at " + p.join(",") + ": " + (x || "nothing") + " to " + (y || "nothing"));
  });
  assert.ok(pts.length > 100, "only " + pts.length + " points in the sample zones");
  assert.deepEqual(moved, []);
});

test("the Orange Free State holds its land through 1885", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  // Bloemfontein, Kroonstad, Harrismith's side of the Caledon, and Philippolis (the Free State's since 1861).
  const pts = [[26.21, -29.12], [27.23, -27.65], [29.13, -28.28], [25.36, -30.0]];
  const { dayOf } = await import("./africa-frame.mjs");
  const F = await frameOf(DATA, pts), wrong = [];
  for (const iso of ["1885-01-01", "1885-03-01", "1885-07-01", "1885-12-31", "1886-07-01"]) pts.forEach((p, k) => { const h = F.holder(k, dayOf(iso)); if (!h || h.name !== "Orange Free State") wrong.push(iso + " at " + p.join(",") + ": " + (h ? h.name : "nothing")); });
  assert.deepEqual(wrong, []);
});

// ---- The whole continent (integration, 17 December 2026) ---------------------------------------------------------------------------
// The six tables' land: a 1° grid (and its points' zones), read from 1880 to 1921.
const ZONE_FILES = TABLES.map((T) => [T.label, T.zones, T.rows]);
let tableLand = null;
const landOfTables = () => {
  if (tableLand) return tableLand;
  const client = req("topojson-client"), d3 = req("d3-geo");
  const pts = [], zone = [];
  const zs = ZONE_FILES.flatMap(([label, file]) => { const topo = JSON.parse(readFileSync(resolve(here, file), "utf8")); return topo.objects.zones.geometries.map((g) => ({ label, z: g.properties.z, f: client.feature(topo, g).geometry })); })
    .map((x) => ({ ...x, b: d3.geoBounds(x.f) }));
  for (let lat = -34.5; lat <= 37; lat += 1) for (let lon = -17.5; lon <= 51.5; lon += 1) {
    const hit = zs.find((x) => lon >= x.b[0][0] && lon <= x.b[1][0] && lat >= x.b[0][1] && lat <= x.b[1][1] && d3.geoContains(x.f, [lon, lat]));
    if (hit) { pts.push([lon, lat]); zone.push(hit.label + "|" + hit.z); }
  }
  // The days each zone's timeline (its entries and its owners' changes) names.
  const named = new Map();
  for (const T of TABLES) {
    const O = T.owners(), ownerDays = (k) => O[k].map(([d]) => d);
    for (const r of T.rows()) { const days = new Set(); for (const p of r.per) { days.add(new Date(p.a * 864e5).toISOString().slice(0, 10)); for (const d of ownerDays(p.k).concat(p.c ? ownerDays(p.c) : [])) days.add(d); } for (const z of r.zones) named.set(T.label + "|" + z, days); }
  }
  return (tableLand = { pts, zone, named });
};
const wholeFrame = async (dir) => {
  const { frame, dayOf } = await import("./africa-frame.mjs");
  const L = landOfTables(), k = "whole|" + dir;
  if (!frames.has(k)) frames.set(k, frame(dir, L.pts, dayOf("1879-12-31"), dayOf("1921-01-31")));
  return frames.get(k);
};
const MONTHS = [];
for (let y = 1880; y <= 1920; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + "-" + String(m).padStart(2, "0") + "-01");
MONTHS.push("1921-01-01");

test("whole continent: no land of the six tables is held by nobody on the first of any month, 1880 to 1921, unless it was in 1884", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { dayOf } = await import("./africa-frame.mjs");
  const L = landOfTables(), F = await wholeFrame(DATA), R = await wholeFrame(REF), blank = new Map();
  const was = L.pts.map((p, k) => !!R.holder(k, dayOf("1884-07-01")));
  for (const iso of MONTHS) L.pts.forEach((p, k) => { if (was[k] && !F.holder(k, dayOf(iso))) { const key = p.join(",") + " " + L.zone[k]; if (!blank.has(key)) blank.set(key, []); blank.get(key).push(iso); } });
  assert.deepEqual([...blank].map(([k, v]) => k + ": " + v[0] + (v.length > 1 ? " to " + v[v.length - 1] + " (" + v.length + " months)" : "")), []);
});

test("whole continent: no two polities over one point of the six tables' land on 1 January of any year, 1880 to 1921", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { dayOf } = await import("./africa-frame.mjs");
  const L = landOfTables(), F = await wholeFrame(DATA), both = [];
  for (let y = 1880; y <= 1921; y++) { const day = dayOf(y + "-01-01"); L.pts.forEach((p, k) => { const on = [...new Set(F.at[k].filter((s) => s.a <= day && day <= s.z && !s.people).map((s) => s.name))]; if (on.length > 1) both.push(y + " " + p.join(",") + ": " + on.join(" and ")); }); }
  assert.deepEqual(both, []);
});

// Zones the table gives to a colony before 1886 whose lines CShapes draws elsewhere from 1886: the change is CShapes' line taking over on
// the land the colony already held. Southern Africa's: the table gives today's Gordonia, Kgalagadi, and the Griqualand West of today's
// lines to the Cape, and the Kgalagadi and the Bangwaketse to the protectorate, where CShapes draws British Bechuanaland and the
// protectorate along the Molopo (for the southern table: see /home/claude/work/partition/notes-integration.md).
const SEAM_KNOWN = new Set(["1886-01-01 southern|ZAF/KORANA", "1886-01-01 southern|ZAF/GWEST", "1886-01-01 southern|ZAF/STELLALAND", "1886-01-01 southern|BWA/KGALAGADI", "1886-01-01 southern|BWA/NGWAKETSE"]);
test("whole continent: on 26 February 1885 and 1 January 1886 nothing changes on the tables' land but what a timeline dates to that day", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { dayOf } = await import("./africa-frame.mjs");
  const L = landOfTables(), F = await wholeFrame(DATA), moved = [];
  for (const iso of ["1885-02-26", "1886-01-01"]) L.pts.forEach((p, k) => {
    const a = F.key(k, dayOf(iso) - 1), b = F.key(k, dayOf(iso));
    if (a !== b && !(L.named.get(L.zone[k]) || new Set()).has(iso) && !SEAM_KNOWN.has(iso + " " + L.zone[k])) moved.push(iso + " " + p.join(",") + " " + L.zone[k] + ": " + (a || "nothing") + " to " + (b || "nothing"));
  });
  assert.deepEqual(moved, []);
});

// Names the tables or the sources used for a polity that the rows from 1886 name otherwise; none should be on the map from 1880 on.
const OLD_NAMES = ["Portuguese Angola", "Portuguese Mozambique", "French Gabon", "German South West Africa", "Togoland", "Lagos Colony", "Lozi", "Barotse", "Ndebele",
  "Buganda", "Bunyoro", "Futa Jalon", "Soudan français", "Natalia Republic", "French Africa", "German Africa", "Italian Africa", "British Africa", "Portuguese Africa", "Spanish Africa"];
test("whole continent: no point of the tables' land is held, from 1880 to 1921, under a name the rows from 1886 give otherwise, or by an umbrella", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { isoOf } = await import("./africa-frame.mjs");
  const L = landOfTables(), F = await wholeFrame(DATA), found = new Map();
  L.pts.forEach((p, k) => { for (const s of F.at[k]) if (OLD_NAMES.includes(s.name)) found.set(s.name + " " + s.file + "#" + s.row, isoOf(s.a) + " to " + isoOf(s.z) + " at " + p.join(",")); });
  assert.deepEqual([...found].map(([k, v]) => k + ": " + v), []);
});

// The days from 1880 to 1920 on which more than 2% of the grid of Africa changes holder, each an event a table or the rows from 1886
// date to that day. A day of year-only entries (1 January) may reach 3%.
const BIG_DAYS = {
  "1882-09-13": "Tel el-Kebir: Egypt the United Kingdom's",
  "1885-02-26": "the General Act of the Berlin Conference, on the land no table covers (southern Cameroon, Algeria's south)",
  "1885-07-01": "the Congo Free State proclaimed (its claims), and Dongola left by the British",
  "1886-11-01": "the Anglo-German agreement on East Africa (its claims)",
  "1889-10-29": "the British South Africa Company's charter (its claims)",
  "1890-01-01": "historical-basemaps' map of 1900 in Arabia (Aden, Jabal Shammar), and year-only controls in the Congo",
  "1890-07-01": "the Heligoland–Zanzibar Treaty (claims)",
  "1890-08-05": "the Anglo-French declaration of the Say to Barruwa line (claims)",
  "1891-01-24": "the Emirate of Jabal Shammar takes Nejd (Arabia, CS_BACK)",
  "1891-06-11": "the Anglo-Portuguese treaty (claims), and CShapes' new lines of that day",
  "1893-01-01": "Rabih takes Bornu (1893), and year-only controls in the Congo",
  "1894-01-01": "Timbuktu taken (January 1894), and year-only controls in the Congo",
  "1895-01-01": "Menelik's Ogaden (1895), year-only controls in the Congo, and Arabia's fills",
  "1895-06-16": "French West Africa formed (CShapes)",
  "1898-06-14": "the Anglo-French convention on the Niger (claims), and CShapes' French Congo",
  "1899-01-01": "Ali Dinar at El Fasher (1899), and year-only controls",
  "1899-01-19": "the Condominium agreement: the Anglo-Egyptian Sudan",
  "1900-01-01": "the Royal Niger Company's charter revoked: Northern and Southern Nigeria",
  "1900-09-05": "Chad's military territory (CShapes)",
  "1902-01-15": "Ibn Saud takes Riyadh (Arabia)",
  "1902-12-25": "Algeria's Southern Territories (CShapes)",
  "1904-04-08": "French West Africa reorganised: Mauritania and Upper Senegal and Niger (CShapes)",
  "1905-01-01": "French Sudan and Niger (CShapes), and Nejd's fills in Arabia",
  "1908-11-15": "Belgium annexes the Congo Free State",
  "1910-05-30": "the colonies of the Union of South Africa end (CShapes)",
  "1910-05-31": "the Union of South Africa",
  "1910-10-05": "the Portuguese Republic",
  "1911-08-18": "Northern Rhodesia formed",
  "1912-10-18": "the Treaty of Ouchy: Libya Italy's",
  "1914-01-01": "Nigeria amalgamated",
  "1914-12-18": "Egypt a British protectorate",
  "1915-08-16": "South West Africa occupied by South Africa (CShapes)",
  "1916-03-04": "Kamerun occupied (CShapes)",
  "1916-10-09": "German East Africa occupied (CShapes)",
  "1919-06-28": "the Treaty of Versailles: Kamerun divided",
  "1920-04-26": "the San Remo conference (Arabia and the Levant, in the box)",
  "1920-07-22": "Tanganyika",
};
test("whole continent: every day from 1880 to 1920 on which more than 2% of Africa changes holder is a dated event", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { frame, grid, bigDays, dayOf } = await import("./africa-frame.mjs");
  const F = frame(DATA, grid(1), dayOf("1879-12-31"), dayOf("1921-01-01"));
  const res = bigDays(F, dayOf("1880-01-01"), dayOf("1920-12-31"), 0.02);
  t.diagnostic(res.total + " points of the grid held from 1880 to 1920");
  const bad = [];
  for (const d of res.days) {
    t.diagnostic(d.iso + ": " + (100 * d.share).toFixed(1) + "% (" + d.n + ") " + d.kinds.map(([k, n]) => k + " " + n).join("; "));
    const yearOnly = d.iso.endsWith("-01-01") && d.share <= 0.03;
    if (!BIG_DAYS[d.iso] && !yearOnly) bad.push(d.iso + " " + (100 * d.share).toFixed(1) + "%: " + d.kinds.map(([k, n]) => k + " " + n).join("; "));
  }
  assert.deepEqual(bad, []);
});

// Names (coordinator, 18 December 2026: "names of states laid from 1886 are small or missing"). The page draws one name for a polity, on
// its row with the largest label, sized by that label's land (app.js, finishSnap), so the label must stand for the state's whole land
// that day and not for one of the pieces the partition laid. [name, day, which of its rows (all, or only those a colony claims)].
// Egypt: CShapes' own row, north of the tables' box, beside the Nile's laid land in the Sudan.
const LABELS = [["Mahdist State", "1890-07-01", "all"], ["Sokoto Caliphate", "1900-07-01", "claimed"], ["Anglo-Egyptian Sudan", "1900-07-01", "all"],
  ["Khedivate of Egypt", "1886-07-01", "all"], ["Khedivate of Egypt", "1898-07-01", "all"]];
test("names: a state's label stands for its whole land, in one row for each condition", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { loadShapes, dayOf, keyOf } = await import("./africa-frame.mjs");
  const { shapes } = loadShapes(DATA, dayOf("1886-01-01"), dayOf("1914-12-31"));
  const R2 = 6371 ** 2, bad = [];
  for (const [name, iso, which] of LABELS) {
    const day = dayOf(iso), on = shapes.filter((s) => s.name === name && s.a <= day && day <= s.z && (which === "all" || s.claimant));
    const km2 = on.reduce((t, s) => t + s.area * R2, 0), label = Math.max(0, ...on.map((s) => (s.label ? s.label[5] : 0)));
    if (!on.length || label < 0.8 * km2) bad.push(name + " on " + iso + ": label for " + Math.round(label) + " km² of " + Math.round(km2) + " km² in " + on.length + " rows");
    // One row for each condition (owner, ruler, and claimant), but for scraps under 1,000 km² that the lines leave.
    const big = new Map();
    for (const s of on) if (s.area * R2 >= 1000) big.set(keyOf(s), (big.get(keyOf(s)) || 0) + 1);
    for (const [k, n] of big) if (n > 1) bad.push(name + " on " + iso + ": " + n + " rows of " + k);
  }
  assert.deepEqual(bad, []);
});

// Fewer rows from 1886 on the six tables' land than in AFRICA_FRAME_BEFORE (the build before the rows were joined, out/africa2).
const BEFORE = process.env.AFRICA_FRAME_BEFORE ? resolve(process.env.AFRICA_FRAME_BEFORE) : null;
test("names: the rows from 1886 that hold the six tables' land are fewer than before they were joined", async (t) => {
  if (!DATA || !BEFORE) return t.skip("set AFRICA_FRAME_DATA and AFRICA_FRAME_BEFORE to data folders to compare them");
  const rows = async (dir) => { const F = await wholeFrame(dir), set = new Set(); for (const list of F.at) for (const s of list) if (s.file === "modern.json" && s.a <= 12782) set.add(s.row); return set.size; };
  const now = await rows(DATA), before = await rows(BEFORE);
  t.diagnostic("rows from 1886 to 1920 on the tables' land: " + before + " before, " + now + " now");
  assert.ok(now < before, now + " rows, not fewer than " + before);
});

// Against AFRICA_FRAME_BASE: a build before these changes (for the full build, a copy of chronia/data kept from before it; for a fast build,
// a fast build of the same box with the tables as they were), since a fast build's edges differ from the full build's.
const BASE = process.env.AFRICA_FRAME_BASE ? resolve(process.env.AFRICA_FRAME_BASE) : null;
test("whole continent: the land outside Africa reads as in the build before", async (t) => {
  if (!DATA || !BASE) return t.skip("set AFRICA_FRAME_DATA and AFRICA_FRAME_BASE to data folders to compare them");
  const { frame, dayOf, keyOf } = await import("./africa-frame.mjs");
  // Arabia, the Levant, Anatolia, and Europe's south, inside the fast build's box (19° W to 53° E, 36° S to 38° N) and off Africa.
  const pts = [];
  for (let lat = 13.5; lat <= 37.5; lat += 1) for (let lon = 35.5; lon <= 52.5; lon += 1) if (lat >= 22.5 || lon >= 42.5) pts.push([lon, lat]);
  for (let lat = 36.5; lat <= 37.5; lat += 1) for (let lon = -8.5; lon <= 27.5; lon += 1) pts.push([lon, lat]);
  const A = frame(DATA, pts, dayOf("1879-12-31"), dayOf("1921-01-31")), B = frame(BASE, pts, dayOf("1879-12-31"), dayOf("1921-01-31")), diff = [];
  for (const iso of ["1880-07-01", "1885-07-01", "1886-07-01", "1890-07-01", "1900-07-01", "1910-07-01", "1920-07-01"]) pts.forEach((p, k) => {
    const x = keyOf(A.holder(k, dayOf(iso))), y = keyOf(B.holder(k, dayOf(iso)));
    if (x !== y) diff.push(iso + " " + p.join(",") + ": " + (x || "nothing") + ", not " + (y || "nothing"));
  });
  // Known, and right: the Ottoman Empire's Yemen and al-Hasa were blank from 26 February to 31 December 1885 in the data before (not traced
  // to its cause; probably the fault that hid the Orange Free State in 1885, which mend-faces.mjs no longer has); they are the Ottoman
  // Empire's all year now, as in 1884 and 1886 (15 points in the full build of 18 December 2026).
  const mended = diff.filter((d) => /^1885-07-01 .*: Ottoman Empire, not nothing$/.test(d));
  assert.ok(mended.length <= 20, mended.length + " points of Ottoman Arabia newly held in 1885");
  assert.deepEqual(diff.filter((d) => !mended.includes(d)), []);
});
