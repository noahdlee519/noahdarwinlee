// node --test chronia/tools/na-colonies.test.mjs, with NODE_MODULES set to a folder with polygon-clipping and @turf/buffer, and NE_DIR to the
// folder with Natural Earth's ne_10m_admin_1_states_provinces.geojson and ne_10m_rivers_lake_centerlines.geojson (the build's sources).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { buildColonies } from "./na-colonies.mjs";

const modules = process.env.NODE_MODULES, neDir = process.env.NE_DIR;
const ready = modules && neDir && existsSync(neDir + "/ne_10m_admin_1_states_provinces.geojson");
const skip = ready ? false : "set NODE_MODULES and NE_DIR to build the colonies";

// The builder's geometry helpers, as in build-eras.mjs.
const makeEnv = () => {
  const require = createRequire(modules + "/x.js");
  const clip = require("polygon-clipping");
  const turfBuf = (() => { const m = require("@turf/buffer"); return m.default || m.buffer || m; })();
  const planar = (ring) => { let s = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; return s / 2; };
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const ringKm2 = (ring) => { const lat0 = ring.reduce((t, p) => t + p[1], 0) / ring.length; return Math.abs(planar(ring)) * Math.cos((lat0 * Math.PI) / 180) * 111.195 ** 2; };
  const polyKm2 = (poly) => Math.max(0, ringKm2(poly[0]) - poly.slice(1).reduce((t, r) => t + ringKm2(r), 0));
  const km2Of = (polys) => polys.reduce((t, p) => t + polyKm2(p), 0);
  const rewind = (polys) => polys.map((poly) => poly.map((ring, k) => ((planar(ring) > 0) === (k === 0) ? ring.slice().reverse() : ring)));
  const snapAt = (polys, k) => polys.map((poly) => poly.map((ring) => { const out = []; for (const pt of ring) { const q = [Math.round(pt[0] * k) / k, Math.round(pt[1] * k) / k], l = out[out.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) out.push(q); } return out; })).map((poly) => (poly[0].length >= 4 ? poly.filter((ring) => ring.length >= 4) : [])).filter((poly) => poly.length);
  const tryClip = (op, a, ...bs) => { for (const k of [0, 1e6, 1e5, 1e4]) { try { return k ? op(snapAt(a, k), ...bs.map((b) => snapAt(b, k))) : op(a, ...bs); } catch (e) {} } return null; };
  const subtract = (polys, clips) => { if (!clips.length || !polys.length) return polys; try { return rewind(clip.difference(polys, ...clips)); } catch (e) { let rest = polys; for (const c of clips) { const d = tryClip(clip.difference, rest, c); if (d) rest = d; } return rewind(rest); } };
  const neAll = JSON.parse(readFileSync(neDir + "/ne_10m_admin_1_states_provinces.geojson", "utf8")).features;
  const rivers = JSON.parse(readFileSync(neDir + "/ne_10m_rivers_lake_centerlines.geojson", "utf8")).features;
  return { neAll, clip, tryClip, rewind, polysOf, subtract, km2Of, turfBuf, rivers };
};

let env, C;
const built = () => { if (!C) { env = makeEnv(); C = buildColonies(env); } return C; };
const inside = (polys, p) => polys.some((poly) => { let k = false; for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > p[1]) !== (ring[j][1] > p[1]) && p[0] < ring[i][0] + ((p[1] - ring[i][1]) * (ring[j][0] - ring[i][0])) / (ring[j][1] - ring[i][1])) k = !k; return k; });
const spansIn = (y) => built().spans.filter((s) => s.first <= y && y <= s.last);
const holder = (p, y) => { const hit = spansIn(y).filter((s) => !s.claims && inside(s.polys, p)); return hit.length ? hit.map((s) => s.name).join(" + ") : null; };
const landOf = (names, y) => spansIn(y).filter((s) => names.includes(s.name));
const areaOf = (names, y) => landOf(names, y).reduce((t, s) => t + env.km2Of(s.polys), 0);

// Today's places, at points inside Natural Earth's counties (Jamestown Island itself is too small for them, so the site is the shore beside it).
const P = { jamestown: [-76.76, 37.22], richmond: [-77.43, 37.53], staunton: [-79.07, 38.15], springfield: [-72.59, 42.1], albany: [-73.76, 42.65],
  savannah: [-81.09, 32.08], augusta: [-81.97, 33.47], charlotte: [-80.84, 35.23], pittsburgh: [-80.0, 40.44], lexingtonKY: [-84.5, 38.05] };

const VA = ["Virginia"], MB = ["Massachusetts Bay Colony", "Province of Massachusetts Bay"], PA = ["Province of Pennsylvania"];
const CAROLINA = ["Province of Carolina", "Province of North Carolina", "Province of South Carolina"];

test("Virginia, Massachusetts Bay, Pennsylvania, and Carolina start small and grow", { skip }, () => {
  assert.ok(areaOf(VA, 1610) < 0.05 * areaOf(VA, 1700), "Virginia in 1610 is a small part of its land of 1700");
  assert.ok(areaOf(MB, 1630) < 0.25 * areaOf(MB, 1700), "the Bay in 1630");
  assert.ok(areaOf(PA, 1682) < 0.25 * areaOf(PA, 1730), "Pennsylvania in 1682");
  assert.ok(areaOf(CAROLINA, 1664) < 0.1 * areaOf(CAROLINA, 1700), "Carolina in 1664");
  for (const [names, years] of [[VA, [1610, 1650, 1700, 1730, 1760]], [MB, [1640, 1650, 1700, 1730, 1760]], [PA, [1690, 1730, 1760]], [CAROLINA, [1670, 1690, 1700, 1730, 1760]]])
    for (let i = 1; i < years.length; i++) assert.ok(areaOf(names, years[i]) > areaOf(names, years[i - 1]) + 100, names[0] + " grows from " + years[i - 1] + " to " + years[i]);
});

test("the named places join their colonies when their settlers reached them", { skip }, () => {
  assert.equal(holder(P.jamestown, 1607), "Virginia");
  assert.notEqual(holder(P.richmond, 1620), "Virginia");
  assert.equal(holder(P.richmond, 1700), "Virginia");
  assert.notEqual(holder(P.staunton, 1700), "Virginia");
  assert.equal(holder(P.staunton, 1750), "Virginia");
  assert.notEqual(holder(P.springfield, 1635), "Massachusetts Bay Colony");
  assert.equal(holder(P.springfield, 1636), "Massachusetts Bay Colony");
  assert.equal(holder(P.springfield, 1700), "Province of Massachusetts Bay");
  assert.equal(holder(P.albany, 1650), "New Netherland");
  assert.equal(holder(P.albany, 1670), "Province of New York");
  assert.equal(holder(P.savannah, 1733), "Province of Georgia");
  assert.equal(holder(P.augusta, 1740), "Province of Georgia");
  assert.notEqual(holder(P.charlotte, 1730), "Province of North Carolina");
  assert.equal(holder(P.charlotte, 1765), "Province of North Carolina");
  for (let y = 1681; y < 1768; y++) assert.notEqual(holder(P.pittsburgh, y), "Province of Pennsylvania", "Pittsburgh in " + y);
  assert.equal(holder(P.pittsburgh, 1770), "Province of Pennsylvania");
  for (let y = 1607; y <= 1776; y += 1) assert.equal(holder(P.lexingtonKY, y), null, "Kentucky in " + y);
});

test("no colony reaches beyond the bounds the table gives it", { skip }, () => {
  const { spans, bounds } = built();
  assert.ok(bounds && bounds.length, "buildColonies returns the table's bounds");
  for (const s of spans) {
    // Two colonies share a name (British and Spanish West Florida, in 1780), so the span lies in one of its name's bounds.
    const b = bounds.filter((x) => x.name === s.name && x.first <= s.first && s.last <= x.last);
    assert.ok(b.length, s.name + " " + s.first + " has a bound");
    const out = Math.min(...b.map((x) => env.km2Of(env.subtract(s.polys, [x.polys]))));
    assert.ok(out < 2, s.name + " " + s.first + "–" + s.last + " has " + Math.round(out) + " km² outside its bound");
  }
});

// The years the table itself changes a colony's bounds to less: a merger, a split, or a transfer.
const SHRINKS = {
  "Connecticut Colony": [1638], // New Haven's coast
  "Massachusetts Bay Colony": [1680], // New Hampshire made a royal province
  "Province of Massachusetts Bay": [1747], // the towns on Narragansett Bay's east side to Rhode Island
  "Province of New Hampshire": [1765], // the grants west of the Connecticut to New York
  "Province of New York": [1681, 1683], // the west bank of the Delaware to Pennsylvania, then the Lower Counties
  "Province of Pennsylvania": [1704], // the Lower Counties' own assembly
  "New Netherland": [1638], // New Sweden's east bank
  "Nova Scotia": [1711],
  "West Florida": [1764, 1780, 1784], // the British province's line, Spain's conquest, and Spanish West Florida's own line
  "Louisiana": [1719, 1723],
  "Spanish Florida": [1588, 1633, 1684, 1719],
  "Santa Fe de Nuevo México": [1681],
  "Newfoundland": [1662],
  "Disputed land": [1754, 1759],
};
test("a colony's land never shrinks except in a year the table names", { skip }, () => {
  const names = [...new Set(built().spans.map((s) => s.name))];
  for (const name of names) {
    let prev = null;
    for (let y = 1564; y <= 1821; y++) {
      const a = areaOf([name], y);
      if (prev !== null && a > 0 && prev > 0 && a < prev - 5) assert.ok((SHRINKS[name] || []).includes(y), name + " shrinks from " + Math.round(prev) + " to " + Math.round(a) + " km² in " + y);
      prev = a;
    }
  }
});

test("every span is valid land and the colonies of a year do not overlap", { skip }, () => {
  const { spans } = built();
  for (const s of spans) {
    assert.ok(s.polys.length && env.km2Of(s.polys) > 0, s.name + " " + s.first + " has land");
    for (const poly of s.polys) for (const ring of poly) {
      assert.ok(ring.length >= 4, s.name + " " + s.first + ": a ring of " + ring.length + " points");
      assert.ok(ring.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])), s.name + " " + s.first + ": a point that is not a number");
    }
  }
  for (let y = 1564; y <= 1821; y++) {
    const here = spansIn(y).filter((s) => !s.claims && s.name !== "United States" && s.name !== "Vermont Republic");
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
      const both = env.tryClip(env.clip.intersection, here[i].polys, here[j].polys) || [];
      const km2 = env.km2Of(both);
      assert.ok(km2 < 2, here[i].name + " and " + here[j].name + " overlap by " + Math.round(km2) + " km² in " + y);
    }
  }
});

test("after their first decades the colonies grow in steps of five years", { skip }, () => {
  const { spans, bounds } = built();
  // The years a crown's name changes split a span too: the Commonwealth (1649), the Restoration (1660), the Union (1707), France's regimes.
  const CROWN = new Set([1649, 1660, 1707, 1721, 1792, 1796, 1800, 1805]);
  // Every colony's first thirty years end before 1700 but Pennsylvania's (founded 1681) and Georgia's (1733).
  const FIRST = { "Province of Pennsylvania": 1711, "Delaware Colony": 1711, "Province of Georgia": 1763 };
  const odd = spans.filter((s) => s.first > (FIRST[s.name] || 1700) && s.first % 5 !== 0 && !CROWN.has(s.first) && !bounds.some((b) => b.name === s.name && b.first === s.first));
  assert.deepEqual(odd.map((s) => s.name + " " + s.first), []);
  assert.ok(spans.length < 700, spans.length + " spans");
});

test("the United States of 1777 to 1783 is the colonies' settled land", { skip }, () => {
  assert.ok(areaOf(["United States"], 1777) < 1.15 * areaOf(["Virginia", "Province of Massachusetts Bay", "Province of New Hampshire", "Colony of Rhode Island and Providence Plantations", "Connecticut Colony", "Province of Maryland", "Province of New York", "Province of New Jersey", "Province of Pennsylvania", "Delaware Colony", "Province of North Carolina", "Province of South Carolina", "Province of Georgia"], 1776));
  assert.equal(holder(P.richmond, 1780), "United States");
  assert.ok(areaOf(["United States"], 1783) >= areaOf(["United States"], 1777));
});

test("a colony is dotted (precision 1) while it holds part of its bounds, and keeps the table's precision when it holds them all", { skip }, () => {
  const { spans } = built();
  for (const s of spans) assert.ok(s.b === 1 || s.b === 2, s.name + " " + s.first + " has precision " + s.b);
  const at = (name, y) => spansIn(y).find((s) => s.name === name);
  assert.equal(at("Cape Breton", 1746).b, 2);
  assert.equal(at("Colony of Rhode Island and Providence Plantations", 1640).b, 1);
  assert.equal(at("Colony of Rhode Island and Providence Plantations", 1760).b, 2);
  assert.equal(at("Province of New Hampshire", 1700).b, 1);
  assert.equal(at("Virginia", 1700).b, 1);
});
