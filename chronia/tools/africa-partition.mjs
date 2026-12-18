// The partition of Africa, 1880 to 1914 (Noah, 16 and 17 December 2026: "the transition between 1885 and 1886 in africa needs to be
// smoother and more accurate", and "a colony claimed but did not yet control should show the claim as well (for example hatched)";
// docs/superpowers/specs/2026-12-17-chronia-africa-partition-design.md). The machinery the five regional tables of Africa share
// (tools/west-africa.mjs, guinea.mjs, east-central.mjs, southern.mjs, and horn.mjs): how a row's timeline is read, and how a table's
// rows become spans, before 1886 for the dated files and from 1886 for modern.json (build-eras.mjs lays the latter over CShapes).
//
// A timeline entry is "DATE KEY", or "DATE KEY claim:CLAIMANT": from DATE the zone is KEY's (an owner of the table), and with a claim
// it is still KEY's, but CLAIMANT (another owner of the table, a colony or protectorate as the rows of 1886 name it, such as
// "Congo Free State" or "Mozambique") claims it from that day. A claim lasts to the row's next entry, so an entry that keeps the
// claim across a change of owner says it again, an entry with another claimant hands the claim on (as by the Anglo-Portuguese
// treaty of 1891), and an entry whose owner is the colony itself ends it: that is the day of control.
//
// A row's timeline may run on past 31 December 1885, to PARTITION_TO at the latest. Every row of the six tables is the partition's
// (since the integration of 17 December 2026, once all six were filled in): its last entry runs to PARTITION_TO, the Berlin step of 1885
// (africa1885), BACKDATE, and the carry of Africa's own states and peoples leave its land alone, and from 1886 build-eras.mjs lays its
// owner over CShapes' spans until the entry that hands the zone to a state CShapes draws, and lays that state itself over the zone, from
// the entry's own day, until CShapes draws it there (addPartition). `hasLate` tells the rows that carry anything past 1885 (an entry after
// it, or a claim) from those whose timelines end before 1886, which the tables' own tests and the comparison with the tables' own
// builders still use.

const DAY_MS = 86400000;
export const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
export const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
export const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);

// The tables run to 31 December 1885 (their END); a partitioned row runs on to PARTITION_TO, the end of 1920 (the Dervish state,
// the last of Africa's states to fall, was taken in February 1920; Darfur in November 1916).
export const TABLE_END = "1885-12-31", PARTITION_FROM = "1886-01-01", PARTITION_TO = "1920-12-31";
export const CLAIM = "claim:";

// One entry of a timeline: { d, k, c }, with c the claimant's owner key or null.
export function parseEntry(e) {
  const [d, k, ...more] = e.trim().split(/\s+/);
  let c = null;
  for (const x of more) {
    if (!x.startsWith(CLAIM) || x.length === CLAIM.length) throw new Error("timeline entry \"" + e + "\": a third word must be " + CLAIM + "<owner>");
    if (c) throw new Error("timeline entry \"" + e + "\" has two claims");
    c = x.slice(CLAIM.length);
  }
  return { d, k, c };
}
// A table's Rows() reads its timelines with this: { a, k } and, with a claim, c.
export const entryOf = (e) => { const { d, k, c } = parseEntry(e); return { a: toDay(dateOf(d)), k, ...(c ? { c } : {}) }; };

// The owner's attributes on a day: its first entry and every change up to it.
export const attrAt = (O, key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export const hasLate = (per) => per.some((p) => p.a > toDay(TABLE_END) || p.c);
export const isPartitioned = () => true;

// The rows' entries with their last days: a row of the partition runs to PARTITION_TO, any other to TABLE_END.
export function periodsOf(rows) {
  const end = toDay(TABLE_END), late = toDay(PARTITION_TO);
  return rows.map((r) => {
    const part = isPartitioned(r.per);
    return { ...r, partitioned: part, per: r.per.map((p, i) => ({ ...p, b: i + 1 < r.per.length ? r.per[i + 1].a - 1 : part ? late : end })) };
  });
}

// Checks of a table's timelines that its own Rows() does not make: a claimant is an owner of the table with a name on the day, a
// claim's owner is not the claimant, no entry is later than PARTITION_TO. Returns the faults found, as text.
export function checkRows(rows, O, label) {
  const bad = [], late = toDay(PARTITION_TO);
  for (const r of rows) for (const p of r.per) {
    const where = label + " " + r.zones[0] + " " + isoOf(p.a);
    if (p.a > late) bad.push(where + ": after " + PARTITION_TO);
    if (!p.c) continue;
    if (!O[p.c]) { bad.push(where + ": no owner " + p.c + " to claim it"); continue; }
    if (toDay(O[p.c][0][0]) > p.a) bad.push(where + ": the claimant " + p.c + " has no name yet");
    if (p.c === p.k) bad.push(where + ": " + p.k + " claims its own land");
  }
  return bad;
}

// The table's rows as stretches of days (from `start` to `end`, days since 1970 as the tables count them): for each stretch on which
// the owners, claims, and attributes stand still, one run per owner and claimant, with the zones it holds. `pick(row)` chooses the
// rows; `owns(run)` may drop a run (the partition from 1886 drops the colonies' own). This is the tables' own buildX loop, with the
// claimant as part of what makes a run.
export function runsOf(rows, O, { start, end, pick = () => true }) {
  const blocks = [];
  for (const r of rows) if (pick(r)) blocks.push({ items: r.items, per: r.per.filter((p) => p.b >= start && p.a <= end) });
  const days = new Set([start, end + 1]);
  for (const b of blocks) for (const p of b.per) if (p.a > start && p.a <= end) days.add(p.a);
  for (const key of Object.keys(O)) for (const [from] of O[key]) { const d = toDay(from); if (d > start && d <= end) days.add(d); }
  const cuts = [...days].sort((x, y) => x - y);
  const open = new Map(), raw = [];
  for (let n = 0; n + 1 < cuts.length; n++) {
    const a = cuts[n], b = cuts[n + 1] - 1, by = new Map();
    for (const blk of blocks) {
      const p = blk.per.find((q) => q.a <= a && a <= q.b);
      if (!p) continue;
      const g = p.k + (p.c ? "|" + p.c : "");
      if (!by.has(g)) by.set(g, { k: p.k, c: p.c || null, items: [] });
      by.get(g).items.push(...blk.items);
    }
    for (const [g, { k, c, items }] of by) {
      const at = attrAt(O, k, a), claimant = c ? attrAt(O, c, a) : null;
      const sig = JSON.stringify(at) + "|" + (claimant ? JSON.stringify(claimant) : "") + "|" + items.slice().sort((x, y) => x - y).join(",");
      const r = open.get(g);
      if (r && r.sig === sig && r.b === a - 1) { r.b = b; continue; }
      const row = { k, c, at, claimant, items, a, b, sig };
      raw.push(row);
      open.set(g, row);
    }
  }
  return raw;
}

// The zones of a table: each row's items (indices into topo.objects.zones.geometries), checked as the tables check them.
export function zoneItems(topo, rows, label) {
  const geoms = topo.objects.zones.geometries, ids = geoms.map((g) => g.properties.z), used = new Map();
  const out = rows.map((r) => {
    const items = [];
    for (const sel of r.zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error(label + ": no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error(label + ": zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { ...r, items };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error(label + ": zones in no row: " + missing.join(", "));
  return { rows: out, ids };
}

// A table's spans to 31 December 1885, for the dated files: what the tables' own build functions (buildWestAfrica and the rest) give,
// with each span's claimant, if any (a run with a claim is a span apart, from the claim's day). `start` is the table's first day
// (1445-01-01) and `byDay` the first day given to the day (1648-01-01). The rows of the partition are cut at TABLE_END, so the
// dated files are as before up to the claims.
export function tableSpans(env, { rows: rows0, owners: O, label, start = "1445-01-01", byDay = "1648-01-01" }) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const { rows: withItems, ids } = zoneItems(topo, rows0, label);
  const rows = periodsOf(withItems);
  const S = toDay(start), END = toDay(TABLE_END), BY = toDay(byDay), DAY_1886 = toDay(PARTITION_FROM);
  for (const r of rows) if (r.per[0].a !== S) throw new Error(label + ": " + r.zones[0] + " does not start on " + start);
  const raw = runsOf(rows, O, { start: S, end: END });
  // A run of the partition's rows that begins after 1 July 1885 would fall to 1886 by the tables' rule of 1 July, and no dated file
  // holds 1886: its zones would be blank from its first day to the end of 1885 in the monthly view, and change on 1 January 1886. It
  // is drawn from its day in 1885 instead (the yearly view of 1885 shows it, as Cliopatria's changes of a year show), and the run
  // before it ends with 1884 in the yearly view, on its own last day in the monthly one.
  const partItems = new Set(rows.filter((r) => r.partitioned).flatMap((r) => r.items)), J = july(1885);
  const shapes = new Map();
  const shapeOf = (items) => {
    const key = items.slice().sort((x, y) => x - y).join(",");
    if (!shapes.has(key)) shapes.set(key, rewind(polysOf(client.merge(topo, items.map((i) => geoms[i])))));
    return shapes.get(key);
  };
  const spans = [];
  for (const r of raw) {
    let [first, last] = yearsOf(r.a, r.b);
    if (r.items.some((i) => partItems.has(i))) {
      if (r.a > J) { first = 1885; last = 1885; }
      else if (r.b >= J && r.b < END && first <= 1884) last = 1884;
    }
    if (first > last && r.a >= BY && r.b - r.a >= 6) last = first;
    if (first > last) { log(r.at.name + " " + isoOf(r.a) + " to " + isoOf(r.b) + " takes in no 1 July, so it is left out"); continue; }
    const polys = shapeOf(r.items);
    if (!polys.length) continue;
    const at = r.at;
    spans.push({ name: at.name, wiki: at.wiki || at.name, ruler: at.ruler || "", status: at.status || 0, part: "", people: at.people || 0, b: 1, host: !!at.host,
      first, last, dayFrom: r.a > S && r.a >= BY ? [first, r.a - DAY_1886] : null, dayTo: r.b < END && r.b >= BY ? [last, r.b - DAY_1886] : null,
      from: isoOf(r.a), to: isoOf(r.b), polys, ...(r.claimant ? { claimant: r.claimant.name } : {}) });
  }
  const part = rows.filter((r) => r.partitioned);
  return { spans, mask: shapeOf(ids.map((z, i) => i)), zones: ids.length, rows: rows.length,
    partition: { rows: part, mask: part.length ? shapeOf(part.flatMap((r) => r.items)) : [], shapeOf } };
}

// A table's runs from 1886 for its partitioned rows, in days from 1 January 1886 as modern.json counts them: { k, c, at, claimant,
// items, first, last }. The caller decides which owners are colonies (and so lay nothing).
export function lateRuns(partition, O) {
  const DAY_1886 = toDay(PARTITION_FROM);
  return runsOf(partition.rows, O, { start: DAY_1886, end: toDay(PARTITION_TO) }).map((r) => ({ ...r, first: r.a - DAY_1886, last: r.b - DAY_1886 }));
}
