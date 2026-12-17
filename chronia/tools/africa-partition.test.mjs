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
import { entryOf, checkRows, tableSpans, periodsOf, isPartitioned } from "./africa-partition.mjs";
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
    for (const r of periodsOf(rows)) if (isPartitioned(r.per)) for (const p of r.per) claimed.add(p.k);
    // The table's own spans to 1885 (a run that begins after 1 July 1885 is given to 1886, and no dated file holds it), cut at 1885 as
    // the builder cuts them; the owners of the partition's rows are left out of the comparison.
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
const REF = resolve(here, "../data");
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
  ["the Luba heartland (26.0 E 8.0 S)", [26.0, -8.0], [["1886-07-01", "Luba Empire", "Congo Free State"], ["1900-07-01", "Luba Empire", "Congo Free State"], ["1906-07-01", "Congo Free State", ""]]],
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
  // Kolwezi's side of the Lualaba (25.4 E 10.6 S), two degrees from Bunkeya in the Lunda's old land, which the Congo Free State held
  // before it held Bunkeya.
  const away = [25.0, -10.4], d = dayOf("1892-07-01");
  const F = await frameOf(DATA, [[26.97, -10.4], away]);
  const before = F.holder(1, dayOf("1890-07-01")), a = F.holder(0, d), b = F.holder(1, d);
  assert.equal(before && before.name, "Congo Free State", "the point 2° away is not the Congo Free State's in 1890");
  assert.ok(a && b && a.file === b.file && a.row === b.row, "Bunkeya and the point 2° away are in different shapes: " + (a && a.file + "#" + a.row) + " and " + (b && b.file + "#" + b.row));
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

test("guards: three zones no sample touches read as they do in chronia/data", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  if (resolve(DATA) === REF) return t.skip("AFRICA_FRAME_DATA is chronia/data itself");
  // The Swazi Kingdom (Lobamba), Wambu on the Bié plateau (Huambo), and the Oorlam Afrikaners' Windhoek.
  const pts = [[31.2, -26.45], [15.74, -12.77], [17.08, -22.56]];
  const { dayOf, keyOf } = await import("./africa-frame.mjs");
  const A = await frameOf(DATA, pts), B = await frameOf(REF, pts), diff = [];
  for (const iso of ["1880-07-01", "1885-01-01", "1885-07-01", "1886-07-01", "1890-07-01", "1900-07-01"]) pts.forEach((p, k) => {
    const x = keyOf(A.holder(k, dayOf(iso))), y = keyOf(B.holder(k, dayOf(iso)));
    if (x !== y) diff.push(iso + " at " + p.join(",") + ": " + (x || "nothing") + ", not " + (y || "nothing"));
  });
  assert.deepEqual(diff, []);
});

test("report: the days from 1880 to 1914 on which more than 2% of the grid changes holder", async (t) => {
  if (!DATA) return t.skip("set AFRICA_FRAME_DATA to a data folder to measure it");
  const { frame, grid, bigDays, dayOf } = await import("./africa-frame.mjs");
  const F = frame(DATA, grid(1), dayOf("1879-12-31"), dayOf("1914-12-31"));
  const res = bigDays(F, dayOf("1880-01-01"), dayOf("1914-12-31"), 0.02);
  t.diagnostic(res.total + " points of the grid held from 1880 to 1914");
  for (const d of res.days) t.diagnostic(d.iso + ": " + (100 * d.share).toFixed(1) + "% (" + d.n + ") " + d.kinds.map(([k, n]) => k + " " + n).join("; "));
});
