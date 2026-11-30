// The Index's data and page: node tools/build-index.mjs (after a data build; see "The Index" in chronia/README.md).
// Reads data/eras.json, data/dated/, data/modern.json, and the cities, and writes chronia/index/data.json and
// chronia/index/index.html. It prints the borderline joins and the forms in three or more lines, for Noah to check.
//
// data.json = { forms: [[name, kind (0 state, 1 people, 2 band), spans [[from, to], ...] as ?y= strings, wiki [[from year,
// title], ...]]], lines: [[entry name, [form index, ...]]], cities: [[name, since, last year or null, names [[from year, name],
// ...], Wikidata id or null]] }.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as topojson from "topojson-client";
import { geoArea } from "d3-geo";
import { TAGS } from "../chronia/tools/country-tags.mjs";
import { DISPUTED, ADD, DROP, NAME, OMIT } from "./index-lines.mjs";

export const HELD = 0.5, SHARE = 0.15, GRID = 0.25;
// The band either side of each threshold within which a join (or a miss) is printed for checking.
export const HELD_BAND = [0.45, 0.55], SHARE_BAND = [0.12, 0.18];

// A form joins a country's line when, at some date, it held at least half of the country's land and the country's
// land was at least 15% of the form's.
export function joinsLine({ held, share }) { return held >= HELD && share >= SHARE; }

// The calendar, as app.js has it: days from 1 January 1886, proleptic Gregorian, any year (no Date.UTC, which reads
// years 0 to 99 as 1900 to 1999).
const DAY0 = Date.UTC(1886, 0, 1), DAY_MS = 86400000;
const utcMs = (y, m0, d) => { const x = new Date(0); x.setUTCFullYear(y, m0, d); return x.getTime(); };
const dayOf = (y, m, d) => Math.round((utcMs(y, m - 1, d) - DAY0) / DAY_MS);
const dateOf = (day) => { const d = new Date(DAY0 + day * DAY_MS); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
const MONTHLY_FROM = 1648, DAYS_FROM = 1800;
const p2 = (n) => (n < 10 ? "0" : "") + n;
// The atlas has no year 0: the map goes from 1 BC (-1) to AD 1.
const Y0A = dayOf(0, 1, 1), Y0B = dayOf(0, 12, 31);

// A date as the atlas's ?y= string, at the data's resolution: a year before 1648, a month to 1799, a day from 1800.
function dateKey(day) {
  const [y, m, d] = dateOf(day);
  if (y < MONTHLY_FROM) return String(y);
  if (y < DAYS_FROM) return y + "-" + p2(m);
  return y + "-" + p2(m) + "-" + p2(d);
}
const keyYear = (s) => +/^-?\d+/.exec(s)[0];

// Dates of one resolution merged into spans of consecutive dates, [[first, last], ...], in order.
export function mergeSpans(dates, step) {
  const ord = (s) => {
    const m = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?$/.exec(s);
    if (!m) return NaN;
    const y = +m[1];
    if (step === "year") return y === 0 ? NaN : y < 0 ? y + 1 : y;
    if (step === "month") return y * 12 + (+m[2] - 1);
    return dayOf(y, +m[2], +m[3]);
  };
  const seen = new Map();
  for (const s of dates) { const o = ord(s); if (Number.isFinite(o) && !seen.has(o)) seen.set(o, s); }
  const os = [...seen.keys()].sort((a, b) => a - b), out = [];
  for (const o of os) {
    const last = out[out.length - 1];
    if (last && o === last[2] + 1) { last[1] = seen.get(o); last[2] = o; }
    else out.push([seen.get(o), seen.get(o), o]);
  }
  return out.map((x) => [x[0], x[1]]);
}

// Day intervals [a, b] merged into spans of ?y= strings, with year 0 left out and the years either side of it joined.
function spansOf(ivs) {
  const list = [];
  for (let [a, b] of ivs) {
    if (a >= Y0A && a <= Y0B) a = Y0B + 1;
    if (b >= Y0A && b <= Y0B) b = Y0A - 1;
    if (a <= b) list.push([a, b]);
  }
  list.sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of list) {
    const last = out[out.length - 1];
    if (last && (a <= last[1] + 1 || (last[1] === Y0A - 1 && a === Y0B + 1))) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out.map(([a, b]) => [dateKey(a), dateKey(b)]);
}

const SPECIAL = { "Ø": "O", "ø": "o", "Æ": "A", "æ": "a", "Œ": "O", "œ": "o", "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "Ð": "D", "ð": "d", "Þ": "T", "þ": "t", "ß": "s", "Ħ": "H", "ħ": "h", "ı": "i" };
export function fold(s) {
  return String(s).replace(/[ØøÆæŒœŁłĐđÐðÞþßĦħı]/g, (c) => SPECIAL[c]).normalize("NFD").replace(/[̀-ͯ]/g, "");
}
// The letter a name is filed under: its first letter once accents and leading punctuation are taken off; "#" for any
// other first character (a digit, or a script other than Latin).
export function letterOf(name) {
  const s = fold(name).replace(/^[^\p{L}\p{N}]+/u, "");
  const c = s.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(c) ? c : "#";
}
const sortKey = (s) => fold(s).replace(/^[^\p{L}\p{N}]+/u, "").toLowerCase();
const byName = (a, b) => { const x = sortKey(a), y = sortKey(b); return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0; };
const slug = (s) => fold(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---- The grid (0.25°): cells by their centres, scanline-filled from a shape's rings (even-odd). ----
const W = 360 / GRID, H = 180 / GRID, R_KM = 6371.0088;
const CELL_KM2 = new Float64Array(H);
for (let j = 0; j < H; j++) CELL_KM2[j] = (GRID * Math.PI / 180) ** 2 * R_KM * R_KM * Math.cos((90 - (j + 0.5) * GRID) * Math.PI / 180);
const SMALL = 30; // a country with fewer cells than this is measured by finer points instead

function ringsOf(topo, g) {
  const f = topojson.feature(topo, g), geo = f.geometry;
  if (!geo) return [];
  return geo.type === "Polygon" ? geo.coordinates : geo.type === "MultiPolygon" ? geo.coordinates.flat() : [];
}
function bboxOf(rings) {
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
// The cells of a grid (origin at its north-west corner, step, w by h) whose centres lie inside the rings, as indices.
function raster(rings, ox = -180, oy = 90, step = GRID, w = W, h = H) {
  const rows = new Map();
  for (const r of rings) for (let k = 1; k < r.length; k++) {
    const [xa, ya] = r[k - 1], [xb, yb] = r[k];
    if (ya === yb) continue;
    const lo = Math.min(ya, yb), hi = Math.max(ya, yb);
    let j = Math.max(0, Math.floor((oy - hi) / step - 0.5));
    for (; j < h; j++) {
      const c = oy - (j + 0.5) * step;
      if (c >= hi) continue;
      if (c < lo) break;
      const x = xa + (c - ya) / (yb - ya) * (xb - xa);
      let a = rows.get(j);
      if (!a) rows.set(j, (a = []));
      a.push(x);
    }
  }
  const out = [];
  for (const [j, xs] of rows) {
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] - ox) / step - 0.5)), i1 = Math.min(w - 1, Math.ceil((xs[k + 1] - ox) / step - 0.5) - 1);
      for (let i = i0; i <= i1; i++) out.push(j * w + i);
    }
  }
  return out;
}
function inside(rings, x, y) {
  let c = false;
  for (const r of rings) for (let k = 1; k < r.length; k++) {
    const [xa, ya] = r[k - 1], [xb, yb] = r[k];
    if ((ya > y) !== (yb > y) && x < xa + (y - ya) / (yb - ya) * (xb - xa)) c = !c;
  }
  return c;
}
function km2(rings) {
  // d3 reads a ring wound the wrong way as the globe less it; take the smaller. (Holes are counted as land: only
  // small shapes are measured this way, and they have next to none.)
  let a = 0;
  for (const r of rings) { let s = geoArea({ type: "Polygon", coordinates: [r] }); if (s > 2 * Math.PI) s = 4 * Math.PI - s; a += s; }
  return a * R_KM * R_KM;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "chronia/data");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

export function build({ log = console.log } = {}) {
  const t0 = Date.now();
  const eras = read("eras.json"), P = eras.polities;
  const modern = read("modern.json");
  const lastDay = dayOf(...modern.to.split("-").map(Number));

  // ---- The countries of today: the modern map's states on its last day, less the disputed areas. ----
  const liveRows = [];
  modern.rows.forEach((r, i) => { if (r[2] <= lastDay && (r[3] < 0 || r[3] >= lastDay)) liveRows.push(i); });
  const liveIds = [...new Set(liveRows.map((i) => modern.rows[i][0]))];
  const disputedSeen = new Set();
  const countries = []; // { name, ids: modern form ids, rows: live row indices, extra forms (disputed areas) }
  const cIndex = new Map();
  const countryFor = (name) => {
    if (!cIndex.has(name)) { cIndex.set(name, countries.length); countries.push({ name, ids: new Set(), rows: [], disputed: [] }); }
    return cIndex.get(name);
  };
  for (const id of liveIds) {
    const name = P[id][0];
    if (DISPUTED[name]) { disputedSeen.add(name); continue; }
    countries[countryFor(name)].ids.add(id);
  }
  for (const i of liveRows) {
    const r = modern.rows[i], name = P[r[0]][0], c = countryFor(DISPUTED[name] || name);
    countries[c].rows.push(i);
    if (DISPUTED[name]) countries[c].disputed.push(r[0]);
  }
  for (const n of Object.keys(DISPUTED)) if (!disputedSeen.has(n)) log("warning: DISPUTED names " + n + ", which is not on the modern map");
  for (const id of liveIds) {
    const r = modern.rows.find((x, i) => x[0] === id && liveRows.includes(i));
    if (r[4] === 6 && !DISPUTED[P[id][0]]) log("note: " + P[id][0] + " is marked disputed in the data and kept as an entry");
  }

  // Rasterise each country's land once.
  const cmap = new Int16Array(W * H).fill(-1);
  const cCells = countries.map(() => 0), cArea = new Float64Array(countries.length), cRings = countries.map(() => []);
  countries.forEach((c, ci) => {
    for (const ri of c.rows) {
      const rings = ringsOf(modern.lo, modern.lo.objects.p.geometries[ri]);
      cRings[ci].push(...rings);
      for (const cell of raster(rings)) cmap[cell] = ci;
    }
  });
  for (let k = 0; k < cmap.length; k++) if (cmap[k] >= 0) { cCells[cmap[k]]++; cArea[cmap[k]] += CELL_KM2[(k / W) | 0]; }
  // Small countries are measured by points on a finer grid over their own bounds, and their area by d3.
  const small = [];
  countries.forEach((c, ci) => {
    if (cCells[ci] >= SMALL) return;
    for (let k = 0; k < cmap.length; k++) if (cmap[k] === ci) cmap[k] = -1;
    const rings = cRings[ci], bb = bboxOf(rings);
    let pts = [];
    for (let f = 2; f <= 256 && pts.length < SMALL; f *= 2) {
      const step = GRID / f, ox = Math.floor(bb[0] / step) * step, oy = Math.ceil(bb[3] / step) * step;
      const w = Math.ceil((bb[2] - ox) / step) + 1, h = Math.ceil((oy - bb[1]) / step) + 1;
      pts = raster(rings, ox, oy, step, w, h).map((k) => [ox + ((k % w) + 0.5) * step, oy - (((k / w) | 0) + 0.5) * step]);
    }
    if (!pts.length) pts = c.rows.map((ri) => modern.rows[ri][6]).filter(Boolean).map((l) => [l[0], l[1]]);
    cArea[ci] = km2(rings);
    if (!pts.length) log("warning: no land measured for " + c.name);
    small.push({ ci, pts, bb });
  });

  // A shape's land in each country: [country, km², ...], and its own area.
  const measure = (rings) => {
    const cells = raster(rings), acc = new Map();
    let area = 0;
    for (const k of cells) {
      const a = CELL_KM2[(k / W) | 0];
      area += a;
      const c = cmap[k];
      if (c >= 0) acc.set(c, (acc.get(c) || 0) + a);
    }
    if (cells.length < SMALL) area = Math.max(area, km2(rings));
    if (small.length) {
      const bb = bboxOf(rings);
      for (const s of small) {
        if (s.bb[0] > bb[2] || s.bb[2] < bb[0] || s.bb[1] > bb[3] || s.bb[3] < bb[1]) continue;
        let n = 0;
        for (const [x, y] of s.pts) if (inside(rings, x, y)) n++;
        if (n) acc.set(s.ci, n / s.pts.length * cArea[s.ci]);
      }
    }
    const h = [];
    for (const [c, a] of acc) h.push(c, a);
    return { h, area };
  };

  // ---- Every row of the map, by its polity: when it is drawn, and, if it holds its land, what land it holds. ----
  const seen = new Map(); // id -> [[a, b], ...] drawn
  const hold = new Map(); // id -> [{ a, b, h, area }]
  const push = (m, id, v) => { let l = m.get(id); if (!l) m.set(id, (l = [])); l.push(v); };
  const kind = (id) => P[id][4];
  let nRows = 0;
  for (const [, file] of eras.dated.chunks) {
    const d = read(file), first = dayOf(d.from, 1, 1), last = dayOf(d.to, 12, 31), geoms = d.lo.objects.p.geometries;
    // A row's days, as prepDays in app.js gives them (from 1648; before, its years).
    const from = d.rows.map((r) => Math.max(first, dayOf(r[2], 1, 1))), to = d.rows.map((r) => Math.min(last, dayOf(r[3], 12, 31)));
    if (d.to >= MONTHLY_FROM) for (const [i, a, b] of d.days || []) {
      const r = d.rows[i];
      if (a !== null && !(r[2] === d.from && a > first)) from[i] = Math.max(first, a);
      if (b !== null && !(r[3] === d.to && d.to < eras.dated.to && b < last)) to[i] = Math.min(last, b);
    }
    const meas = new Map();
    const measured = (i) => { if (!meas.has(i)) meas.set(i, measure(ringsOf(d.lo, geoms[i]))); return meas.get(i); };
    d.rows.forEach((r, i) => {
      if (r[0] < 0 || from[i] > to[i]) return;
      nRows++;
      push(seen, r[0], [from[i], to[i]]);
      const holds = !r[7] && kind(r[0]) === 0 && r[4] !== 4 && !(r[4] === 6 && r[10]) && !(r[1] >= 0 && r[1] !== r[0]);
      if (holds) push(hold, r[0], { a: from[i], b: to[i], ...measured(i) });
    });
    // A group (the Holy Roman Empire) is drawn over its members, and holds their land.
    for (const g of d.groups || []) {
      if (!g[4]) continue;
      const ga = Math.max(first, dayOf(g[1], 1, 1)), gb = Math.min(last, dayOf(g[2], 12, 31));
      for (const i of g[3]) {
        const r = d.rows[i], a = Math.max(ga, from[i]), b = Math.min(gb, to[i]);
        if (!r || a > b) continue;
        push(seen, g[0], [a, b]);
        if (!r[7] && r[4] !== 4 && !(r[4] === 6 && r[10])) push(hold, g[0], { a, b, ...measured(i) });
      }
    }
  }
  {
    const geoms = modern.lo.objects.p.geometries;
    modern.rows.forEach((r, i) => {
      const a = r[2], b = r[3] < 0 ? lastDay : Math.min(r[3], lastDay);
      if (a > b) return;
      nRows++;
      push(seen, r[0], [a, b]);
      const holds = kind(r[0]) === 0 && r[4] !== 4 && !(r[4] === 6 && r[7]) && !(r[1] >= 0 && r[1] !== r[0]);
      if (holds) push(hold, r[0], { a, b, ...measure(ringsOf(modern.lo, geoms[i])) });
    });
  }
  log("rows read and measured: " + nRows + " (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)");

  // ---- Forms: one per name in the data. ----
  const formOf = new Map(); // name -> form record
  for (const id of seen.keys()) {
    const name = P[id][0];
    let f = formOf.get(name);
    if (!f) formOf.set(name, (f = { name, ids: [] }));
    f.ids.push(id);
  }
  // A name drawn only in year 0, which the map never shows, is left out.
  for (const f of formOf.values()) f.spans = spansOf(f.ids.flatMap((id) => seen.get(id)));
  for (const [n, f] of formOf) if (!f.spans.length || OMIT.includes(n)) formOf.delete(n);
  const forms = [...formOf.values()].sort((a, b) => byName(a.name, b.name));
  forms.forEach((f, i) => {
    f.i = i;
    const main = f.ids.slice().sort((a, b) => seen.get(b).length - seen.get(a).length)[0];
    f.kind = P[main][4];
    const w = P[main][3];
    f.wiki = !w ? [] : Array.isArray(w) ? w.map(([y, t]) => [y, t]) : [[keyYear(f.spans[0][0]), w]];
    f.end = f.spans.length ? f.spans[f.spans.length - 1][1] : "";
  });
  const formByName = (n) => formOf.get(n);

  // ---- The line rule: for each state, each date its holding changes, its land in each country of today. ----
  const pieceAt = (f, day) => {
    if (f.wiki.length < 2) return 0;
    const y = dateOf(day)[0];
    let k = 0;
    for (let j = 0; j < f.wiki.length; j++) if (f.wiki[j][0] <= y) k = j;
    return k;
  };
  const best = new Map(); // "form|country" -> { score, held, share, day, joined, pieces: Set }
  const sum = new Float64Array(countries.length);
  for (const f of forms) {
    if (f.kind !== 0 || DISPUTED[f.name]) continue;
    const ents = f.ids.flatMap((id) => hold.get(id) || []);
    if (!ents.length) continue;
    const ev = [];
    for (const e of ents) { ev.push([e.a, 1, e]); ev.push([e.b + 1, -1, e]); }
    // Where the form's Wikipedia title changes by period, each period is tested from its first day, so that every
    // period's years are measured on their own (a holding that began in one period and runs into the next).
    if (f.wiki.length > 1) for (const [y] of f.wiki) ev.push([dayOf(y, 1, 1), 0, null]);
    ev.sort((x, y) => x[0] - y[0]);
    sum.fill(0);
    const touched = new Set();
    let area = 0, live = 0;
    for (let k = 0; k < ev.length;) {
      const t = ev[k][0];
      for (; k < ev.length && ev[k][0] === t; k++) {
        const [, s, e] = ev[k];
        if (!e) continue;
        area += s * e.area; live += s;
        for (let j = 0; j < e.h.length; j += 2) { sum[e.h[j]] += s * e.h[j + 1]; touched.add(e.h[j]); }
      }
      if (!live || area <= 0 || k >= ev.length) continue;
      if (t >= Y0A && ev[k][0] - 1 <= Y0B) continue; // only year 0, which the map never shows
      for (const c of touched) {
        const inter = sum[c];
        if (inter <= 1e-6) continue;
        const held = Math.min(1, inter / cArea[c]), share = Math.min(1, inter / area);
        const score = Math.min(held / HELD, share / SHARE), key = f.i + "|" + c;
        let b = best.get(key);
        if (!b) best.set(key, (b = { f: f.i, c, score: -1, held: 0, share: 0, day: t, joined: false, pieces: new Set() }));
        if (joinsLine({ held, share })) { b.joined = true; b.pieces.add(pieceAt(f, t)); }
        if (score > b.score) Object.assign(b, { score, held, share, day: t });
      }
    }
  }
  log("line rule measured (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)");

  // ---- The lines. ----
  const lines = new Map(); // entry name -> { name, forms: Set, country: index or -1, tag }
  const lineFor = (name) => { if (!lines.has(name)) lines.set(name, { name, forms: new Set(), why: new Map(), windows: new Map() }); return lines.get(name); };
  // A form joins whole, or (by the rule, through only some of its periods) for a window of years: [first, last].
  const addTo = (line, fi, why, win) => {
    if (line.forms.has(fi)) { if (!win) line.windows.delete(fi); return; }
    line.forms.add(fi); line.why.set(fi, why);
    if (win) line.windows.set(fi, win);
  };
  // The years of the periods (by Wikipedia title) through which a form passed the rule for a country, or null when
  // every title passed or the title never changes. A title's periods count together (the Kingdom of Denmark's title
  // goes back and forth); the window runs from the first such period's first year to the last one's last year.
  const firstYearOf = (f) => keyYear(f.spans[0][0]), lastYearOf = (f) => keyYear(f.end);
  const windowOf = (f, b) => {
    const titles = new Set(f.wiki.map((w) => w[1]));
    if (f.wiki.length < 2 || titles.size < 2) return null;
    const passed = new Set([...b.pieces].map((k) => f.wiki[k][1]));
    if (passed.size >= titles.size) return null;
    let from = Infinity, to = -Infinity, gap = false, seen = false, after = false;
    f.wiki.forEach((w, k) => {
      const a = k === 0 ? Math.min(w[0], firstYearOf(f)) : w[0];
      const e = k + 1 < f.wiki.length ? f.wiki[k + 1][0] - 1 : Math.max(w[0], lastYearOf(f));
      if (passed.has(w[1])) { if (after) gap = true; seen = true; from = Math.min(from, a); to = Math.max(to, e); }
      else if (seen) after = true;
    });
    // Narrowed to the form's own spans within it (Syria's Roman province: 27 BC to AD 193, not to 1919).
    const inWin = f.spans.filter(([a, e]) => keyYear(e) >= from && keyYear(a) <= to);
    if (inWin.length) { from = Math.max(from, keyYear(inWin[0][0])); to = Math.min(to, keyYear(inWin[inWin.length - 1][1])); }
    return { win: [from, to], gap };
  };
  const windowGaps = [];
  countries.forEach((c) => {
    const l = lineFor(c.name);
    l.country = true;
    for (const id of c.ids) addTo(l, formByName(P[id][0]).i, "modern");
    for (const id of c.disputed) { const f = formByName(P[id][0]); if (f) addTo(l, f.i, "disputed"); }
  });
  const tagNotes = [];
  const ownTagForms = new Set(); // the forms of the tags that end in no country of today
  for (const [tag, , names] of TAGS) {
    const fs_ = names.map(formByName).filter(Boolean);
    if (!fs_.length) { tagNotes.push(tag + ": no form on the map"); continue; }
    const home = names.find((n) => cIndex.has(n) && !DISPUTED[n]);
    let entry;
    if (home) entry = home;
    else {
      const latest = fs_.slice().sort((a, b) => spanEnd(b) - spanEnd(a))[0];
      entry = NAME[tag] || latest.name;
      tagNotes.push(tag + ": ends in no country of today; entry " + entry);
      for (const f of fs_) ownTagForms.add(f.i);
    }
    const l = lineFor(entry);
    l.tag = tag;
    for (const f of fs_) addTo(l, f.i, "tag " + tag);
  }
  function spanEnd(f) {
    const s = f.end;
    if (!s) return -Infinity;
    const m = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?$/.exec(s);
    return m[3] ? dayOf(+m[1], +m[2], +m[3]) : m[2] ? dayOf(+m[1], +m[2], 28) : dayOf(+m[1], 12, 31);
  }
  // A form of a tag that ends in no country of today (Rome's, British India's, Asante's, and the rest) is already an
  // entry of its own, in its tag's line, and joins no country of today's line by the rule: an empire is not pulled
  // into the modern countries it once held (the design's aim; controller's ruling, 30 November 2026). Without this the
  // Roman Empire joined France, Spain, Egypt, and Turkey, and the Byzantine Empire five lines.
  for (const b of best.values()) {
    if (!b.joined || ownTagForms.has(b.f)) continue;
    const w = windowOf(forms[b.f], b), line = lineFor(countries[b.c].name);
    if (w && w.gap && !line.forms.has(b.f)) windowGaps.push([line, b.f]);
    addTo(line, b.f, "rule", w ? w.win : null);
  }
  const formIndex = (n) => { const f = formByName(n); if (!f) throw new Error("ADD/DROP names a form not on the map: " + n); return f.i; };
  // A DROP whose line is "*" takes the form out of every line but its own.
  for (const [fn, ln] of DROP) {
    const fi = formIndex(fn), ls = ln === "*" ? [...lines.values()].filter((l) => l.name !== fn) : [lines.get(ln)];
    if (!ls[0] && ln !== "*") throw new Error("DROP names no line: " + ln);
    for (const l of ls) { l.forms.delete(fi); l.why.delete(fi); l.windows.delete(fi); }
  }
  for (const [fn, ln] of ADD) { const l = lines.get(ln); if (!l) throw new Error("ADD names no line: " + ln); addTo(l, formIndex(fn), "ADD"); }
  // A state in no line is an entry of its own.
  const inLine = new Set();
  for (const l of lines.values()) for (const fi of l.forms) inLine.add(fi);
  for (const f of forms) if (f.kind === 0 && !inLine.has(f.i)) { const l = lineFor(f.name); addTo(l, f.i, "alone"); l.alone = true; }

  const lineList = [...lines.values()].sort((a, b) => byName(a.name, b.name));
  const startOf = (l, fi) => { const w = l.windows.get(fi); return w ? Math.max(firstDay(forms[fi]), dayOf(w[0], 1, 1)) : firstDay(forms[fi]); };
  for (const l of lineList) l.list = [...l.forms].sort((a, b) => startOf(l, a) - startOf(l, b) || byName(forms[a].name, forms[b].name));
  function firstDay(f) {
    const s = f.spans.length ? f.spans[0][0] : "";
    const m = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?$/.exec(s);
    return !m ? Infinity : m[3] ? dayOf(+m[1], +m[2], +m[3]) : m[2] ? dayOf(+m[1], +m[2], 1) : dayOf(+m[1], 1, 1);
  }

  // ---- Cities. ----
  const cityRows = [...read("cities-dated.json").rows, ...read("cities-dated-minor.json").rows];
  // The map has no year 0, so a city's since or name of year 0 (Madurai's) is AD 1 here: the Index never writes "AD 0"
  // or links ?y=0. The city files' until is exclusive (the atlas shows a city while since <= t < until); data.json's is
  // the last year the city is on the map (an until of 0 or 1 is 1 BC, of 698 is 697, of 1950.45 is 1950), and a name
  // the city takes at or after its until, which the atlas never shows, is left out (Knossos of AD 640, after 1101 BC).
  const noZero = (y) => (Math.floor(y) === 0 ? 1 : y);
  const lastYear = (u) => { const y = Math.ceil(u) - 1; return y === 0 ? -1 : y; };
  const cities = cityRows.map((r) => {
    const steps = Array.isArray(r[7]) && r[7].length ? r[7] : null;
    const until = r[5] === undefined || r[5] === null ? null : r[5];
    let names = steps ? steps.map(([y, n]) => [Math.max(y, r[4]), n]) : [[r[4], r[1]]];
    if (until !== null) names = names.filter(([y], k) => k === 0 || y < until);
    names = names.map(([y, n]) => [noZero(y), n]);
    return { key: r[0], name: r[1], since: noZero(r[4]), until: until === null ? null : lastYear(until), names, qid: r[8] || null };
  }).sort((a, b) => byName(a.name, b.name) || a.since - b.since);
  // Cities of one name are told apart on the page by the country of today they lie in (London, United Kingdom, and
  // London, Canada), and where that is the same, by their first year too.
  const countryAt = (lon, lat) => {
    for (const s of small) if (lon >= s.bb[0] - 0.05 && lon <= s.bb[2] + 0.05 && lat >= s.bb[1] - 0.05 && lat <= s.bb[3] + 0.05 && inside(cRings[s.ci], lon, lat)) return countries[s.ci].name;
    const i0 = Math.floor((lon + 180) / GRID), j0 = Math.floor((90 - lat) / GRID);
    for (let d = 0; d <= 4; d++) for (let dj = -d; dj <= d; dj++) for (let di = -d; di <= d; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== d) continue;
      const i = (i0 + di + W) % W, j = j0 + dj;
      if (j >= 0 && j < H && cmap[j * W + i] >= 0) return countries[cmap[j * W + i]].name;
    }
    return "";
  };
  const byCityName = new Map();
  cities.forEach((c, i) => { const r = cityRows.find((x) => x[0] === c.key); c.lon = r[2]; c.lat = r[3]; if (!byCityName.has(c.name)) byCityName.set(c.name, []); byCityName.get(c.name).push(c); });
  const era = (y) => (y < 0 ? -y + " BC" : "AD " + y);
  for (const list of byCityName.values()) {
    if (list.length < 2) continue;
    for (const c of list) c.where = countryAt(c.lon, c.lat);
    for (const c of list) {
      const same = list.filter((x) => x.where === c.where);
      c.label = c.name + " (" + [c.where, same.length > 1 ? "from " + era(c.since) : ""].filter(Boolean).join(", ") + ")";
    }
  }

  // ---- data.json ----
  const out = {
    forms: forms.map((f) => [f.name, f.kind, f.spans, f.wiki]),
    lines: lineList.map((l) => [l.name, l.list.map((fi) => (l.windows.has(fi) ? [fi, ...l.windows.get(fi)] : fi))]),
    cities: cities.map((c) => [c.name, c.since, c.until, c.names, c.qid]),
  };

  // ---- Checks for Noah ----
  const borderline = [];
  for (const b of best.values()) {
    const inH = b.held >= HELD_BAND[0] && b.held <= HELD_BAND[1], inS = b.share >= SHARE_BAND[0] && b.share <= SHARE_BAND[1];
    if ((inH && b.share >= SHARE_BAND[0]) || (inS && b.held >= HELD_BAND[0])) {
      const f = forms[b.f], line = lines.get(countries[b.c].name), now = line.forms.has(b.f);
      borderline.push({ form: f.name, line: countries[b.c].name, held: b.held, share: b.share, date: dateKey(b.day), joined: b.joined, inLine: now, why: line.why.get(b.f) || "", ownTag: ownTagForms.has(b.f) });
    }
  }
  borderline.sort((a, b) => byName(a.line, b.line) || byName(a.form, b.form));
  const linesOf = new Map();
  for (const l of lineList) for (const fi of l.list) { if (!linesOf.has(fi)) linesOf.set(fi, []); linesOf.get(fi).push(l.name); }
  const many = [...linesOf].filter(([, ls]) => ls.length >= 3).map(([fi, ls]) => ({ form: forms[fi].name, lines: ls })).sort((a, b) => byName(a.form, b.form));
  // Forms whose Wikipedia title changes by period, joined to a line by the rule alone: the pieces (titles) whose years
  // passed it, where not all did.
  const pieces = [];
  for (const b of best.values()) {
    const f = forms[b.f], line = lines.get(countries[b.c].name), win = line.windows.get(b.f);
    if (!win) continue;
    const titles = [...new Set(f.wiki.map((w) => w[1]))], passed = [...new Set([...b.pieces].map((k) => f.wiki[k][1]))];
    pieces.push({ form: f.name, line: line.name, win, passed, all: titles });
  }
  pieces.sort((a, b) => byName(a.line, b.line) || byName(a.form, b.form));
  // Countries of today in another country of today's line (Pakistan in Bangladesh's), for Noah to check.
  const nested = [];
  for (const l of lineList) {
    if (!cIndex.has(l.name)) continue;
    for (const fi of l.list) {
      const n = forms[fi].name;
      if (n === l.name || !cIndex.has(n) || DISPUTED[n]) continue;
      const b = best.get(fi + "|" + cIndex.get(l.name));
      nested.push({ line: l.name, form: n, why: l.why.get(fi), held: b ? b.held : NaN, share: b ? b.share : NaN, date: b ? dateKey(b.day) : "", win: l.windows.get(fi) || null });
    }
  }

  // A form's best date against a country of today, for checking a pair by hand: build().pair("Roman Empire", "France").
  const pair = (fn, cn) => { const f = formByName(fn), c = cIndex.get(cn); const b = f && best.get(f.i + "|" + c); return b ? { held: b.held, share: b.share, date: dateKey(b.day), joined: b.joined } : null; };
  const gaps = windowGaps.filter(([l, fi]) => l.windows.has(fi)).map(([l, fi]) => forms[fi].name + " in " + l.name);
  return { out, forms, lineList, cities, countries, borderline, many, pieces, nested, windowGaps: gaps, tagNotes, t0, pair };
}

// ---- The page ----
const LISTS = [["countries", "Countries and states"], ["peoples", "Peoples and cultures"], ["cities", "Cities and towns"]];
export function page({ forms, lineList, cities }) {
  // Anchors, each from its own name or key alone: a line e-<slug of its name> (one whose slug begins "c-" or "p-" takes
  // "l-" before it), a people e-p-<slug of its name>, a city e-c-<slug of its key in the city files>. Where two in one
  // list share a slug, they are put in order of their names (byName, then code points) and the second takes --2, the
  // third --3 (a slug never has two hyphens together, so these meet no other), so an id never depends on the order of
  // the build.
  const idsFor = (keys, pre) => {
    const bySlug = new Map();
    keys.forEach((k, i) => { let s = slug(k); if (pre === "" && /^[cp]-/.test(s)) s = "l-" + s; if (!bySlug.has(s)) bySlug.set(s, []); bySlug.get(s).push(i); });
    const ids = new Array(keys.length);
    for (const [s, is] of bySlug) is.sort((a, b) => byName(keys[a], keys[b])).forEach((i, n) => { ids[i] = "e-" + pre + s + (n ? "--" + (n + 1) : ""); });
    return ids;
  };
  const items = { countries: [], peoples: [], cities: [] };
  const lineIds = idsFor(lineList.map((l) => l.name), "");
  lineList.forEach((l, i) => items.countries.push({ name: l.name, html: '<li id="' + lineIds[i] + '"><a href="#' + lineIds[i] + '" data-l="' + i + '">' + esc(l.name) + "</a></li>" }));
  const peopleForms = forms.filter((f) => f.kind !== 0), peopleIds = idsFor(peopleForms.map((f) => f.name), "p-");
  peopleForms.forEach((f, pi) => {
    const id = peopleIds[pi];
    items.peoples.push({ name: f.name, html: '<li id="' + id + '"><a href="#' + id + '" data-f="' + f.i + '">' + esc(f.name) + "</a></li>" });
  });
  const cityIds = idsFor(cities.map((c) => c.key), "c-");
  cities.forEach((c, i) => items.cities.push({ name: c.label || c.name, html: '<li id="' + cityIds[i] + '"><a href="#' + cityIds[i] + '" data-c="' + i + '">' + esc(c.label || c.name) + "</a></li>" }));
  // References: every other name of a line's forms, and a city's earlier names.
  const entryNames = new Set(lineList.map((l) => l.name));
  const refs = (map, list) => {
    for (const [name, targets] of [...map].sort((a, b) => byName(a[0], b[0]))) {
      const links = [...new Map(targets.map((t) => [t.id, t])).values()].sort((a, b) => byName(a.name, b.name));
      list.push({ name, ref: true, html: '<li class="ix-ref">' + esc(name) + ", see " + links.map((t) => '<a href="#' + t.id + '">' + esc(t.name) + "</a>").join(" | ") + "</li>" });
    }
  };
  const formRefs = new Map();
  lineList.forEach((l, i) => {
    for (const fi of l.list) {
      const n = forms[fi].name;
      if (n === l.name || entryNames.has(n)) continue;
      if (!formRefs.has(n)) formRefs.set(n, []);
      formRefs.get(n).push({ id: lineIds[i], name: l.name });
    }
  });
  refs(formRefs, items.countries);
  const cityRefs = new Map();
  cities.forEach((c, i) => {
    for (const [, n] of c.names) {
      if (n === c.name) continue;
      if (!cityRefs.has(n)) cityRefs.set(n, []);
      cityRefs.get(n).push({ id: cityIds[i], name: c.label || c.name });
    }
  });
  refs(cityRefs, items.cities);

  const all = [...lineIds, ...peopleIds, ...cityIds];
  if (new Set(all).size !== all.length) throw new Error("two entries share an id: " + all.filter((x, i) => all.indexOf(x) !== i).slice(0, 5).join(", "));
  const counts = { entries: lineList.length + items.peoples.length + cities.length, refs: formRefs.size + cityRefs.size, formRefs: formRefs.size, cityRefs: cityRefs.size, peoples: items.peoples.length };
  // A list: its name and count, its letters (a strip that stays under the roller while the list is on the page; a letter
  // with no names is not a link), and a block to a letter. The names are English by design, so each block, and the
  // letters, are marked translate="no": page-lang.js leaves them out of its walk (10,000 items), and index.js puts the
  // reader's word for "see" into the references itself.
  const ALPHA = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"];
  const num = (n) => n.toLocaleString("en-US");
  const entryCount = { countries: lineList.length, peoples: items.peoples.length, cities: cities.length };
  const section = ([key, title]) => {
    const groups = new Map();
    for (const it of items[key].sort((a, b) => byName(a.name, b.name) || (a.ref ? 1 : 0) - (b.ref ? 1 : 0))) {
      const L = letterOf(it.name);
      if (!groups.has(L)) groups.set(L, []);
      groups.get(L).push(it);
    }
    const lid = (L) => key + "-" + (L === "#" ? "other" : L.toLowerCase());
    return '      <section class="ix-list" id="' + key + '" aria-labelledby="' + key + '-title">\n' +
      '        <div class="ix-head"><h2 class="ix-h2" id="' + key + '-title">' + title + '</h2><span class="ix-count" translate="no">' + num(entryCount[key]) + "</span></div>\n" +
      '        <nav class="ix-letters" aria-labelledby="' + key + '-title"><span class="ix-letters-name">' + title + '</span><div class="ix-letters-row" translate="no">' +
      ALPHA.map((L) => (groups.has(L) ? '<a href="#' + lid(L) + '">' + L + "</a>" : '<span aria-hidden="true">' + L + "</span>")).join("") + "</div></nav>\n" +
      ALPHA.filter((L) => groups.has(L)).map((L) => {
        const g = groups.get(L);
        return '        <div class="ix-block" id="' + lid(L) + '" translate="no"><h3 class="ix-letter">' + L + " <small>" + num(g.filter((it) => !it.ref).length) + '</small></h3><ul class="ix-names">\n' + g.map((it) => it.html).join("\n") + "\n</ul></div>\n";
      }).join("") +
      "      </section>\n";
  };
  const desc = "Every state, people, and city on CHRONIA's map from 3400 BC to today, A to Z: each country of today with the states that held its land before it, and every other name they went by.";
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <!-- Written by tools/build-index.mjs from the atlas's data; edit the tool, not this file. -->
    <!-- Only the site's own scripts may run here: it keeps the AdSense tag below from loading (see the atlas's page). -->
    <meta http-equiv="Content-Security-Policy" content="script-src 'self'" />
    <!-- Google AdSense's site tag, so Google can find and verify chroniaatlas.com (18 November 2026). It sits after a
         Content-Security-Policy that does not allow Google's script, so it never loads here: the advertisements are on
         the atlas's own page only, which loads Google's code itself (see "Advertisements and Premium" in the README). -->
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8179332869743841"
     crossorigin="anonymous"></script>
    <script src="../go.js"></script>
    <script src="../page-lang.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Index | CHRONIA</title>
    <meta name="description" content="${esc(desc)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CHRONIA" />
    <meta property="og:title" content="Index | CHRONIA" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:url" content="https://chroniaatlas.com/index/" />
    <link rel="canonical" href="https://chroniaatlas.com/index/" />
    <link rel="icon" href="/favicon.png" type="image/png" />
    <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <!-- The roller's walnut, so a phone's status bar joins it. -->
    <meta name="theme-color" content="#4a3322" />
    <link rel="preload" href="/fonts/im-fell-english-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/im-fell-english-sc-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/fonts/fonts.css" />
    <link rel="stylesheet" href="../sheet.css" />
    <link rel="stylesheet" href="index.css" />
    <!-- The page's own script: an entry opened under its name, and Find. In the atlas's sheet it is run again each time
         the page is shown (sheet.js). Without it the page is the three lists, whole. -->
    <script src="index.js" defer></script>
    <script src="/visit.js" defer></script>
    <script src="/chronia/va.js" defer></script>
  </head>
  <body class="sh">
    <!-- The band every sheet page opens with: the foot of the map (its sea, its southern coast in the map's land and
         border colours, and its graduated border), then the roller, with the atlas's name and the way back up. The
         north point on its brass disc is drawn by sheet.css, so the link's text is its label alone. -->
    <header class="sh-band"><div class="sh-foot" aria-hidden="true"><svg viewBox="0 0 1400 34" preserveAspectRatio="none"><path d="M-20 22h20c40-6 70 3 110-2s62-11 104-8 60 9 98 6 54-12 96-10 66 10 108 8 50-9 92-8 64 8 104 7 58-10 100-9 62 9 102 8 56-9 96-8 60 8 100 6 52-8 92-6 58 6 98 4 62-7 104-5 46 5 86 3V34H-20Z" fill="#ece0c4" stroke="#45301f" stroke-width="1.2" vector-effect="non-scaling-stroke"/><path d="M0 27c60-5 120 2 190-1s130-8 210-5 150 6 230 4 140-7 220-5 150 6 230 4 160-6 320-3 50 3 90 1" fill="none" stroke="#45301f" stroke-opacity=".35" stroke-dasharray="1 4" vector-effect="non-scaling-stroke"/></svg></div><div class="sh-roller"><a class="sh-mark" href="../">CHRONIA</a><a class="sh-up" href="../" data-sheet-up>Back to the map</a></div></header>
    <main class="sh-sheet">
      <h1 class="sh-title">Index</h1>
      <p class="sh-lede">Every state, people, and city on the map of <a href="../">CHRONIA</a>, A to Z. A country of today is listed with the states that held its land before it, and each of their other names leads to it.</p>
      <!-- What index.js adds to the page is hidden until it runs: how to use the Index, and Find. -->
      <p class="sh-meta ix-how" hidden>Press a name for its years on the map, its other names, and its Wikipedia article.</p>
      <nav class="ix-groups" aria-label="The lists">
${LISTS.map(([k, t]) => '        <a href="#' + k + '"><b translate="no">' + num(entryCount[k]) + "</b><span>" + t + "</span></a>").join("\n")}
      </nav>
      <form class="ix-find" role="search" hidden><label for="ix-q"><span>Find</span></label><input class="ix-find-q" id="ix-q" type="search" placeholder="Denmark, Londinium, Yamnaya" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" /></form>
      <div role="status"><p class="ix-none" hidden>Nothing in the Index goes by that name.</p></div>
${LISTS.map(section).join("")}      <hr class="sh-rule is-foot" />
      <footer class="sh-end">
        <nav aria-label="CHRONIA's pages"><a href="../moreinfo/">Sources</a><span>|</span><a class="sh-q" href="../faq/">FAQ</a><span>|</span><a href="../team/">Team</a><span>|</span><a href="../premium/">Premium</a><span>|</span><a href="../privacy/">Privacy</a><span>|</span><a href="../terms/">Terms</a><span>|</span><a href="./" aria-current="page">Index</a></nav>
        <a class="sh-btn" href="../" data-sheet-up><svg viewBox="0 0 12 15" aria-hidden="true"><path d="M6 .8 10.6 14 6 11.2Z" fill="currentColor"/><path d="M6 .8 1.4 14 6 11.2 10.6 14Z" fill="none" stroke="currentColor" stroke-linejoin="round"/></svg><span>Back to the map</span></a>
      </footer>
      <p class="sh-colophon">CHRONIA, an atlas of the world&rsquo;s borders from 3400 BC to today.</p>
    </main>
  </body>
</html>
`;
  return { html, counts };
}

function main() {
  const r = build();
  const dir = path.join(ROOT, "chronia/index");
  fs.mkdirSync(dir, { recursive: true });
  const json = JSON.stringify(r.out);
  fs.writeFileSync(path.join(dir, "data.json"), json);
  const { html, counts } = page(r);
  fs.writeFileSync(path.join(dir, "index.html"), html);
  const pct = (x) => (x * 100).toFixed(1) + "%";
  const multi = r.lineList.filter((l) => l.list.length > 1).length;
  console.log("\nCountries of today: " + r.countries.length + " | lines and lone states: " + r.lineList.length + " (" + multi + " with more than one form) | peoples and bands: " + counts.peoples + " | cities: " + r.cities.length);
  console.log("References: " + counts.refs + " (" + counts.formRefs + " forms, " + counts.cityRefs + " city names) | forms: " + r.forms.length);
  console.log("data.json: " + (json.length / 1e6).toFixed(2) + " MB | index.html: " + (html.length / 1e6).toFixed(2) + " MB | " + ((Date.now() - r.t0) / 1000).toFixed(1) + " s");
  for (const n of r.tagNotes) console.log("tag " + n);
  console.log("\nBorderline (held " + HELD_BAND.join("-") + " or share " + SHARE_BAND.join("-") + ", at the form's best date): " + r.borderline.length);
  for (const b of r.borderline) console.log("  " + b.line + " | " + b.form + " | held " + pct(b.held) + " | share " + pct(b.share) + " | " + b.date + " | " + (b.inLine ? "in the line (" + b.why + ")" : b.ownTag ? "not in the line (its tag is an entry of its own)" : "not in the line"));
  console.log("\nForms in three or more lines: " + r.many.length);
  for (const m of r.many) console.log("  " + m.form + ": " + m.lines.join(" | "));
  console.log("\nForms with titles by period that joined a line through only some of their periods, for those years alone: " + r.pieces.length);
  for (const p of r.pieces) console.log("  " + p.line + " | " + p.form + " | " + p.win[0] + " to " + p.win[1] + " | " + p.passed.join(", ") + " (of " + p.all.join(", ") + ")");
  for (const g of r.windowGaps) console.log("  note: the window of " + g + " also spans a period that did not pass");
  console.log("\nCountries of today in another country of today's line: " + r.nested.length);
  for (const x of r.nested) console.log("  " + x.line + " | " + x.form + " | " + (Number.isNaN(x.held) ? "not measured" : "held " + pct(x.held) + " | share " + pct(x.share) + " | " + x.date) + " | " + x.why + (x.win ? " | " + x.win[0] + " to " + x.win[1] : ""));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
