// The borders on the line of 1886 (borders.line in eras.json), checked against the files as written.
// build-eras.mjs lists the pairs of names whose spans, by the record of the step that closes the seam of 1 January 1886 in
// Europe, adjoin and have no land across CShapes' line between them (SEAM_LINE there). That record is kept state by state, so
// it misses a border that two states' spans share inside a third state's land of 1886: Sweden's with Russia across Finland
// before 1809, the Ottoman Empire's with Wallachia on the Danube, which is Romania's border with Bulgaria in 1886. So each run
// is measured here, year by year, on the lines themselves: the lines the two names' rows share in the detailed file of the
// year, and how much of their length lies on a line that two states of 1 January 1886 share (within about half a kilometre). A
// year stays only where at least LINE_SHARE of that length does. It runs after tidy-lines.mjs, on the files as tidied, and
// build-eras.mjs calls checkLineBorders() at its end. To run it alone on built files:
//   node tools/line-borders.mjs [data folder]
// It only ever takes years away, so running it twice changes nothing.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { landTest } from "./mend-faces.mjs";

// Four fifths, and not all: where two shapes meet at a coast, a lagoon, or a sliver left by a moved piece, a few stray lines
// that are no border on the map count as shared (Denmark's with Germany reads 0.84, the Ottoman Empire's with Wallachia on
// the Danube 0.02 to 0.15, Sweden's with Russia across Finland 0.05 to 0.15).
export const LINE_SHARE = 0.8, CELL = 0.004;
const walk = (a, f) => { if (typeof a === "number") f(a < 0 ? ~a : a); else if (a) a.forEach((x) => walk(x, f)); };
const decode = (topo) => {
  const t = topo.transform;
  if (!t) return topo.arcs;
  return topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map((p) => { x += p[0]; y += p[1]; return [x * t.scale[0] + t.translate[0], y * t.scale[1] + t.translate[1]]; }); });
};
const cellOf = (lon, lat) => Math.round(lon / CELL) * 100003 + Math.round(lat / CELL);

// The arcs of a shape's outline, without those it runs along both ways (a spike of no area, which is no border and is not drawn).
export function ownArcs(g) {
  if (!g || !g.arcs) return null;
  const fwd = new Set(), back = new Set();
  const each = (a) => { if (typeof a === "number") (a < 0 ? back : fwd).add(a < 0 ? ~a : a); else if (a) a.forEach(each); };
  each(g.arcs);
  return [...fwd].filter((k) => !back.has(k)).concat([...back].filter((k) => !fwd.has(k)));
}

// The cells within one cell of a line that two rows of 1 January 1886 with different names share (not disputed land).
export function linesOf1886(modern, hi) {
  const users = new Map(), geoms = hi.objects[Object.keys(hi.objects)[0]].geometries;
  modern.rows.forEach((r, i) => { const g = geoms[i]; if (r[2] <= 0 && (r[3] >= 0 || r[3] === -1) && r[4] !== 6 && g && g.arcs) walk(g.arcs, (k) => { if (!users.has(k)) users.set(k, new Set()); users.get(k).add(r[0]); }); });
  const arcs = decode(hi), cells = new Set();
  for (const [k, u] of users) {
    if (u.size < 2) continue;
    const arc = arcs[k];
    for (let i = 0; i < arc.length; i++) {
      const [x1, y1] = arc[i], [x0, y0] = i ? arc[i - 1] : arc[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / (CELL / 2)));
      for (let s = 1; s <= n; s++) {
        const cx = Math.round((x0 + ((x1 - x0) * s) / n) / CELL), cy = Math.round((y0 + ((y1 - y0) * s) / n) / CELL);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) cells.add((cx + dx) * 100003 + cy + dy);
      }
    }
  }
  return cells;
}

// Of a dated file's detailed lines: each arc's length, and the length of it that lies on the lines of 1886 (a stretch whose two
// ends and middle all do), in kilometres. With onLand, a stretch whose middle lies in the sea is not counted at all: two
// states' shapes meet across a strait or a lagoon (Denmark's and Germany's in the Little Belt), where the page draws no border.
export function arcLengths(topo, cells, onLand = null) {
  const km = (a, b) => Math.hypot((b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), b[1] - a[1]) * 111.195;
  return decode(topo).map((arc) => {
    let all = 0, on = 0;
    for (let i = 1; i < arc.length; i++) {
      const a = arc[i - 1], b = arc[i], d = km(a, b);
      if (onLand && !onLand((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      all += d;
      if (cells.has(cellOf(a[0], a[1])) && cells.has(cellOf(b[0], b[1])) && cells.has(cellOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))) on += d;
    }
    return [all, on];
  });
}

// The years of a run in which the two sides' rows share a line that lies on the lines of 1886: [first, last] runs.
export function yearsOnLine(run, fileOf, share = LINE_SHARE) {
  const [A, B, y0, y1] = run, out = [];
  let memoKey = "", memo = false;
  for (let y = y0; y <= y1; y++) {
    const f = fileOf(y);
    if (!f) continue;
    const ia = [], ib = [];
    f.rows.forEach((r, i) => { if (r[2] > y || r[3] < y || r[7] || !f.arcsOf[i]) return; if (A.includes(r[0])) ia.push(i); else if (B.includes(r[0])) ib.push(i); });
    const key = f.name + ":" + ia.join(",") + "|" + ib.join(",");
    if (key !== memoKey) {
      memoKey = key;
      const ua = new Set();
      for (const i of ia) for (const k of f.arcsOf[i]) ua.add(k);
      let all = 0, on = 0;
      const seen = new Set();
      for (const i of ib) for (const k of f.arcsOf[i]) if (ua.has(k) && !seen.has(k)) { seen.add(k); all += f.lengths[k][0]; on += f.lengths[k][1]; }
      memo = all > 0 && on >= share * all;
    }
    if (!memo) continue;
    if (out.length && out[out.length - 1][1] === y - 1) out[out.length - 1][1] = y; else out.push([y, y]);
  }
  return out;
}

export function checkLineBorders(data, log = console.log) {
  const erasPath = resolve(data, "eras.json"), eras = JSON.parse(readFileSync(erasPath, "utf8"));
  const list = eras.borders && eras.borders.line;
  if (!list || !list.length) return { runs: 0, kept: 0 };
  const cells = linesOf1886(JSON.parse(readFileSync(resolve(data, "modern.json"), "utf8")), JSON.parse(readFileSync(resolve(data, "modern-hi.json"), "utf8")).hi);
  const onLand = landTest(JSON.parse(readFileSync(resolve(data, "land.json"), "utf8")).hi);
  const chunks = eras.dated.chunks, files = new Map();
  const fileOf = (y) => {
    let c = null;
    for (const x of chunks) if (x[0] <= y) c = x;
    if (!c) return null;
    if (!files.has(c[1])) {
      const d = JSON.parse(readFileSync(resolve(data, c[1]), "utf8")), hi = JSON.parse(readFileSync(resolve(data, c[1].replace(/\.json$/, "-hi.json")), "utf8")).hi;
      const geoms = hi.objects[Object.keys(hi.objects)[0]].geometries;
      files.set(c[1], { name: c[1], rows: d.rows, arcsOf: geoms.map(ownArcs), lengths: arcLengths(hi, cells, onLand) });
    }
    return files.get(c[1]);
  };
  const out = [], gone = [];
  let before = 0, after = 0;
  for (const run of list) {
    const years = yearsOnLine(run, fileOf);
    before += run[3] - run[2] + 1;
    for (const [a, b] of years) { out.push([run[0], run[1], a, b]); after += b - a + 1; }
    if (!years.length) gone.push(eras.polities[run[0][0]][0] + " and " + eras.polities[run[1][0]][0] + " " + run[2] + (run[3] > run[2] ? "–" + run[3] : ""));
  }
  eras.borders.line = out;
  writeFileSync(erasPath, JSON.stringify(eras));
  log("borders on the line of 1886: " + list.length + " runs of " + before + " years listed, " + out.length + " runs of " + after + " years kept, whose shared lines lie on the lines of 1 January 1886" +
    (gone.length ? "; taken out whole: " + gone.join("; ") : ""));
  return { runs: list.length, kept: out.length, before, after, gone };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) checkLineBorders(resolve(process.argv[2] || resolve(dirname(fileURLToPath(import.meta.url)), "../data")));
