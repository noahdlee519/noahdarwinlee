// The borders between Europe's states from 1816 to 1885 from CShapes-Europe (Cederman, Girardin, Müller-Crepon, and Pengl,
// ETH Zürich: the states of the international system in Europe, year by year from 1816, on the same lines as CShapes 2.0
// from 1886). The dataset maps sovereign states only: it draws Finland and Congress Poland as Russia, Lombardy–Venetia and
// Tuscany as Austria, Hanover inside the United Kingdom while the two shared a king, and the Danubian principalities and
// Serbia not at all, and its outlines lie on a grid of about two kilometres. So it does not replace the map: it moves land
// between states where it and the map disagree on whose it was.
//
// Each span whose sovereign (the span itself, or its ruler when it is a colony, protectorate, mandate, or dependency) is a
// state of CSE_HOLDER loses the land that CShapes-Europe gives, in the same year, to another state of CSE_HOLDER, piece by
// piece, and the piece joins the span of that state it touches. A piece moves only if it is at least PIECE_KM2 in area and
// PIECE_WIDTH_KM wide on average, so the two datasets' different drawings of a line they agree on leave the map's own line,
// and only if a span of the other state touches it. A span that would lose more than PROTECT_SHARE of its land in a year is
// one the dataset does not draw as the map does (Hanover inside the United Kingdom to 1837, a personal union), and keeps it all.
// States smaller than CSE_MIN_KM2 in the dataset are left out on both sides unless SMALL_OK names them, and CSE_REFUSE keeps
// the moves where the dataset is the one in error. Land the dataset gives to no state of CSE_HOLDER is not touched.

export const CSE_FROM = 1816, CSE_TO = 1885;
export const CSE_MIN_KM2 = 12000, PIECE_KM2 = 40, PIECE_WIDTH_KM = 3, PROTECT_SHARE = 0.4;
// The map's sovereigns and the dataset's state codes (Gleditsch and Ward's, and its own from 10000 for states they leave out).
export const CSE_HOLDER = {
  "United Kingdom": 200, "Netherlands": 210, "Belgium": 211, "Kingdom of Belgium": 211,
  "Bourbon Kingdom of France": 220, "Kingdom of France": 220, "Kingdom of the French": 220, "French Second Republic": 220, "Second French Empire": 220, "French Third Republic": 220,
  "Switzerland": 225, "Kingdom of Spain": 230, "Kingdom of Portugal": 235,
  "Kingdom of Hanover": 240, "Kingdom of Bavaria": 245, "Kingdom of Prussia": 255, "North German Confederation": 255, "German Empire": 255,
  "Grand Duchy of Baden": 267, "Kingdom of Saxony": 269, "Kingdom of Württemberg": 271, "Grand Duchy of Mecklenburg-Schwerin": 280,
  "Austrian Empire": 300, "Austria-Hungary": 300,
  "Kingdom of Italy": 325, "Papal States": 327, "Kingdom of Sardinia": 10023, "Kingdom of the Two Sicilies": 10016,
  "Principality of Serbia": 340, "Kingdom of Serbia": 340, "Kingdom of Greece": 350,
  "Principality of Romania": 360, "United Principalities of Moldavia and Wallachia": 360, "Kingdom of Romania": 360,
  "Russian Empire": 365, "United Kingdoms of Sweden and Norway": 380, "Denmark": 390, "Ottoman Empire": 640,
  // Smaller states the dataset draws with the map's own outline to within its grid. The Thuringian and Anhalt duchies, Reuss,
  // and Schwarzburg, made of scattered exclaves the dataset draws as a few blocks, are left out.
  "Electorate of Hesse": 273, "Grand Duchy of Hesse": 275, "Duchy of Nassau": 10021, "Duchy of Brunswick": 10037,
  "Duchy of Oldenburg": 10022, "Grand Duchy of Oldenburg": 10022, "Grand Duchy of Mecklenburg-Strelitz": 10020, "Free City of Bremen": 10006,
  "Free City of Frankfurt": 10010, "Principality of Lippe": 10017, "Principality of Schaumburg-Lippe": 10034,
  "Principality of Waldeck and Pyrmont": 10036, "Principality of Hohenzollern-Sigmaringen": 10015,
  "Free City of Krakow": 10009, "Duchy of Modena and Reggio": 332, "Duchy of Parma and Piacenza": 335, "Duchy of Lucca": 10018, "Duchy of Massa and Carrara": 10019,
  "Principality of Montenegro": 341
};
// Moves the map keeps out, where the dataset is wrong or less exact than the map: [state code, state code, first year, last
// year, box of the piece's centre or null for the whole border]. Borders that have not moved since, where the map's units lie
// on the same line, the dataset's grid only blurs: the Pyrenees, Switzerland's borders, Spain and Portugal, France and the
// Low Countries, France and the German states (the dataset's line of 1871 gives Gérardmer and Briey to Germany and
// Château-Salins to France), the Low Countries' borders with each other and Prussia (it gives Belgium Eupen and Malmedy; the seam
// step in the builder draws them from CShapes 2.0's lines), the Ore Mountains, Sweden-Norway and Russia, and Dalmatia and Croatia with Bosnia; and the Alps between
// France and Piedmont above the Var. The Bay of Kotor, Austria's from 1815, which the dataset gives to the Ottomans and from 1879
// to Montenegro; Pančevo and Zemun, on the Austrian bank of the Danube and the Sava, which it gives to the Ottomans and Serbia; and
// Vranje, Serbia's from 1878, which it leaves to them; Tende and La Brigue, Italian until 1947.
export const CSE_REFUSE = [
  [220, 255, 0, 9999, null], [220, 245, 0, 9999, null], [220, 267, 0, 9999, null], [211, 255, 0, 9999, null], [210, 255, 0, 9999, null], [211, 210, 0, 9999, null], [211, 212, 0, 9999, null],
  [220, 230, 0, 9999, null], [225, null, 0, 9999, null], [230, 235, 0, 9999, null], [220, 210, 0, 9999, null], [220, 211, 0, 9999, null],
  [300, 269, 0, 9999, null], [380, 365, 0, 9999, null], [300, 640, 0, 9999, [15, 42, 19.2, 45.5]],
  [220, 10023, 0, 9999, [5.5, 44.4, 7.8, 46.5]], [220, 325, 0, 9999, [5.5, 43.9, 7.8, 46.5]], [220, 10023, 0, 9999, [7.2, 43.9, 7.8, 44.4]],
  [340, 640, 1879, 9999, [21.4, 42.1, 22.7, 42.8]], [340, 355, 1879, 9999, [21.4, 42.1, 22.7, 42.8]],
  [271, 245, 0, 9999, [9.85, 47.55, 10.2, 47.8]], [300, 640, 0, 9999, [18.8, 44.3, 23, 45.9]], [300, 340, 0, 9999, [18.8, 44.3, 23, 45.9]], [300, 341, 0, 9999, null]
];
// Land the dataset's grid puts on the wrong side of a line it otherwise draws better than the map, which stays where it is:
// [west, south, east, north]. Pavia, on the Lombard bank of the Ticino, with the land that joins it to the rest of Lombardy.
export const CSE_STAY = [[9.1, 45.165, 9.4, 45.3]];
// Spans that keep their land whatever the dataset says: Luxembourg and Limburg, in personal union with the Netherlands, which
// the dataset draws in Belgium until 1839 and Luxembourg apart only from 1868.
export const CSE_KEEP = new Set(["Luxembourg", "Limburg", "Duchy of Limburg"]);
const RULED = new Set([1, 2, 3, 5]);
const SMALL_OK = new Set([273, 275, 10021, 10037, 10022, 10020, 10006, 10010, 10012, 10017, 10034, 10036, 10014, 10015, 10009, 332, 335, 10018, 10019, 341]);

// The same step serves the seam at 1 January 1886 (o): the shapes of that day from CShapes 2.0 for a few states, so that their
// last years before it end on the lines the map draws from it. o sets the years, the states, the smallest piece, the spans
// kept whole, the moves refused, the land that stays, the tag the changed spans carry, and the dependencies treated as states
// of their own (own). Two more serve the seam across all of Europe: `sov` names a span's state itself (in place of the table
// of names), and `thin` turns the test of a piece round, so that only the pieces under `thin.km2` or narrower than
// `thin.widthKm` on average move: the strips where the two drawings of one line differ, and not the land a border really
// crossed in those years. `near` says whether a span lies near enough to a state's shape to be measured against it, which
// spares the clipping of the many spans that lie deep inside their own state. `round` rounds a span's shape and its pieces to
// a millionth of a degree (a tenth of a metre) before they are cut and joined: hundreds of strips that each share a stretch of
// the span's own outline made the clipper fail on the exact points after seconds of work, span after span, before it fell
// back to the rounded ones. `wide` lists the places where a piece of any size moves, because there the map's own line is the
// one in error: [west, south, east, north, first year, last year], for pieces whose middle lies in the box. `edges` lets a
// piece touch a span along the middle of a long straight edge, where the span has no vertex of its own. `pairs` is a Map the
// step fills with the years in which each two states' spans were measured against each other and the years in which land
// stayed across the line between them (see pairOf below), and `beside` a Set it fills with the spans of different states that
// adjoin.
export function europeFromCShapes(list, features, h, o = {}) {
  const { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log } = h;
  const FROM = o.from ?? CSE_FROM, TO = o.to ?? CSE_TO, HOLDER = o.holder ?? CSE_HOLDER, KEEP = o.keep ?? CSE_KEEP, MIN_KM2 = o.pieceKm2 ?? PIECE_KM2,
    MIN_WIDTH = o.widthKm ?? PIECE_WIDTH_KM, STAY = o.stay ?? CSE_STAY, TAG = o.tag ?? "cse", LABEL = o.label ?? "cshapes-europe", MIN_AREA = o.minKm2 ?? CSE_MIN_KM2;
  const R = 6371.0088, rad = Math.PI / 180;
  const ringKm = (ring) => {
    let t = 0;
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = ring[i - 1], [x1, y1] = ring[i];
      const dx = (x1 - x0) * Math.cos(((y0 + y1) / 2) * rad), dy = y1 - y0;
      t += Math.sqrt(dx * dx + dy * dy) * rad * R;
    }
    return t;
  };
  const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
  const rounded = (polys) => (!o.round ? polys : polys.map((poly) => poly.map((ring) => {
    const out = [];
    for (const pt of ring) { const q = [Math.round(pt[0] * 1e6) / 1e6, Math.round(pt[1] * 1e6) / 1e6], l = out[out.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) out.push(q); }
    return out;
  })).map((poly) => (poly[0].length >= 4 ? poly.filter((ring) => ring.length >= 4) : [])).filter((poly) => poly.length));
  const recs = [];
  for (const f of features) {
    const p = f.properties, a = Math.max(p.From, FROM), b = Math.min(p.To, TO);
    if (a > b || p.Holder !== p.Id || !(p.Area >= MIN_AREA || SMALL_OK.has(p.Id))) continue;
    const polys = rewind(polysOf(f.geometry));
    if (polys.length) recs.push({ h: p.Holder, name: p.Name, first: a, last: b, polys, box: boxOf(polys) });
  }
  const mapped = o.sov ? new Set(recs.map((r) => r.h)) : new Set(Object.values(HOLDER));
  const sovOf = (s) => {
    if (o.sov) return s.polys ? o.sov(s) : null;
    if (s.people || !s.polys || KEEP.has(s.name)) return null;
    if (o.own && o.own.has(s.name) && (!s.claims || o.withClaims)) return HOLDER[s.name] ?? null;
    if (s.claims) return null;
    if (s.ruler) return RULED.has(s.status) ? HOLDER[s.ruler] ?? null : null;
    return HOLDER[s.name] ?? null;
  };
  const refused = (H1, H2, a, b, box) => (o.refuse ? o.refuse(H1, H2, a, b, box) : false) || (!o.refuse && CSE_REFUSE.some(([x, y, f, l, bx]) => (((x === H1 && (y === null || y === H2)) || (x === H2 && (y === null || y === H1)))) && f <= b && l >= a &&
    (!bx || (((box[0] + box[2]) / 2 >= bx[0] && (box[0] + box[2]) / 2 <= bx[2] && (box[1] + box[3]) / 2 >= bx[1] && (box[1] + box[3]) / 2 <= bx[3])))));
  const inWindow = (s) => s.last >= FROM && s.first <= TO;
  // Candidate spans, and the spans of each state that pieces may join.
  const subjects = [], byHolder = new Map();
  list.forEach((s, i) => {
    if (!inWindow(s)) return;
    const H = sovOf(s);
    if (H === null || !mapped.has(H)) return;
    const box = s.box || boxOf(s.polys);
    subjects.push({ i, s, H, box });
    if (!byHolder.has(H)) byHolder.set(H, []);
    byHolder.get(H).push({ i, s, box });
  });
  const discs = STAY.map(([x0, y0, x1, y1]) => rewind([[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]])[0]);
  const WIDE = o.wide || [];
  const keepPiece = (q, a, b) => {
    const km2 = polyKm2(q);
    if (km2 < MIN_KM2) return false;
    const per = q.reduce((t, r) => t + ringKm(r), 0);
    if (!(per > 0 && (2 * km2) / per >= MIN_WIDTH)) return false;
    if (!o.thin || km2 < o.thin.km2 || (2 * km2) / per < o.thin.widthKm) return true;
    const bq = boxOf([q]), x = (bq[0] + bq[2]) / 2, y = (bq[1] + bq[3]) / 2;
    return WIDE.some(([x0, y0, x1, y1, f, l]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && a >= f && b <= l);
  };
  // A grid of a span's vertices, to find the span a piece touches: a piece cut from a span along the border it shares with a
  // neighbour has the neighbour's vertices on that stretch.
  // Vertices count as shared within a cell of a hundredth of a degree or the eight around it, since earlier steps may have
  // moved a shared border's points apart by a little.
  const key = (i, j) => i + ":" + j;
  const vertexSets = new Map();
  const vertsOf = (s) => {
    let v = vertexSets.get(s);
    if (!v) {
      v = new Set();
      for (const poly of s.polys) for (const ring of poly) for (let i = 0; i < ring.length; i++) {
        const [x, y] = ring[i];
        v.add(key(Math.round(x * 100), Math.round(y * 100)));
        // With o.edges, the points along a long edge count too (one every two hundredths of a degree at most): a strip that lies
        // against the middle of a straight stretch of its neighbour has none of the neighbour's own vertices beside it.
        if (o.edges && i) {
          const [px, py] = ring[i - 1], n = Math.ceil(Math.max(Math.abs(x - px), Math.abs(y - py)) / 0.02);
          for (let k = 1; k < n; k++) v.add(key(Math.round((px + ((x - px) * k) / n) * 100), Math.round((py + ((y - py) * k) / n) * 100)));
        }
      }
      vertexSets.set(s, v);
    }
    return v;
  };
  const touch = (q, t) => {
    const v = vertsOf(t);
    let n = 0;
    for (const ring of q) for (const [x, y] of ring) {
      const i = Math.round(x * 100), j = Math.round(y * 100);
      let hit = false;
      for (let di = -1; di <= 1 && !hit; di++) for (let dj = -1; dj <= 1 && !hit; dj++) if (v.has(key(i + di, j + dj))) hit = true;
      if (hit) n++;
    }
    return n;
  };
  // Spans of one state in consecutive years mostly have one shape, so what a shape shares with a state's is worked out once.
  const shapeKey = (polys) => {
    let n = 0, sx = 0, sy = 0, sxy = 0;
    for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) { n++; sx += x; sy += y; sxy += x * y; }
    return n + ":" + sx.toFixed(6) + ":" + sy.toFixed(6) + ":" + sxy.toFixed(4);
  };
  const shared = new Map();
  const sharedWith = (polys, key, r) => {
    const k = key + "|" + recs.indexOf(r);
    if (!shared.has(k)) shared.set(k, tryClip(clip.intersection, polys, r.polys));
    return shared.get(k);
  };
  const edits = new Map();
  const editOf = (i) => { let e = edits.get(i); if (!e) edits.set(i, (e = { remove: [], add: [] })); return e; };
  // o.pairs (a Map the caller hands in) records, for each two states whose spans were measured against each other, the years
  // in which they were and adjoined (seen), and the years in which a piece stayed where it was though a span of the other state touched it
  // (off: land the border really crossed, a move refused, or a span kept whole). In a year seen and not off, the border between
  // the two states' spans is the dataset's line.
  const pairOf = (H1, H2) => { const k = H1 < H2 ? H1 + "|" + H2 : H2 + "|" + H1; let v = o.pairs.get(k); if (!v) o.pairs.set(k, (v = { seen: new Set(), off: new Set() })); return v; };
  const note = (what, H1, H2, a, b) => { if (!o.pairs) return; const set = pairOf(H1, H2)[what]; for (let y = a; y <= b; y++) set.add(y); };
  // Whether a span adjoins a span of another state in some of the years a to b: only then is the pair seen, so that a state
  // whose spans along a border are not measured (Cliopatria's Ottoman Empire in the Caucasus) is not taken to be on the line.
  // o.beside (a Set the caller hands in) takes each two such spans, as "i|j" by their places in the list (the smaller first).
  const beside = new Map();
  const adjoins = (sub, H2, a, b) => {
    let any = false;
    for (const t of byHolder.get(H2) || []) {
      if (t.s.last < a || t.s.first > b || !boxHit(t.box, [sub.box[0] - 0.03, sub.box[1] - 0.03, sub.box[2] + 0.03, sub.box[3] + 0.03])) continue;
      const k = sub.i < t.i ? sub.i + "|" + t.i : t.i + "|" + sub.i;
      if (!beside.has(k)) { beside.set(k, sub.s.polys.some((poly) => touch(poly, t.s) > 0)); if (beside.get(k) && o.beside) o.beside.add(k); }
      if (beside.get(k)) any = true;
    }
    return any;
  };
  const touched = (q, H2, a, b) => { const bq = boxOf([q]); return (byHolder.get(H2) || []).some((t) => t.s.last >= a && t.s.first <= b && boxHit(t.box, bq) && touch(q, t.s) > 0); };
  let moved = 0, movedKm2 = 0, kept = 0, protectedYears = 0, failed = 0;
  const pairs = new Map(), guarded = new Map();
  for (const sub of subjects) {
    const { s, H, box } = sub;
    const a0 = Math.max(s.first, FROM), b0 = Math.min(s.last, TO);
    const near = recs.filter((r) => r.h !== H && r.last >= a0 && r.first <= b0 && boxHit(r.box, box) && (!o.near || o.near(s, r.h)));
    const own = recs.filter((r) => r.h === H && r.last >= a0 && r.first <= b0);
    if (!near.length) continue;
    const cuts = new Set([a0, b0 + 1]);
    for (const r of near.concat(own)) { if (r.first > a0) cuts.add(r.first); if (r.last < b0) cuts.add(r.last + 1); }
    for (const [x0, y0, x1, y1, f, l] of WIDE) if (boxHit([x0, y0, x1, y1], box)) { if (f > a0 && f <= b0) cuts.add(f); if (l >= a0 && l < b0) cuts.add(l + 1); }
    const at = [...cuts].sort((x, y) => x - y);
    const area = s.polys.reduce((t, q) => t + polyKm2(q), 0);
    const CB = o.clipBox, mine = CB ? tryClip(clip.intersection, s.polys, [[[CB[0], CB[1]], [CB[2], CB[1]], [CB[2], CB[3]], [CB[0], CB[3]], [CB[0], CB[1]]]]) : s.polys;
    if (!mine) { failed++; continue; }
    const mineKey = shapeKey(mine);
    for (let k = 0; k + 1 < at.length; k++) {
      const a = at[k], b = at[k + 1] - 1;
      const others = near.filter((r) => r.first <= a && r.last >= b);
      if (!others.length || !own.some((r) => r.first <= a && r.last >= b)) continue;
      const pieces = [];
      let lost = 0;
      for (const r of others) {
        if (o.pairs && adjoins(sub, r.h, a, b)) note("seen", H, r.h, a, b);
        const x = sharedWith(mine, mineKey, r);
        if (!x) { failed++; continue; }
        for (let q of rewind(x)) {
          const km2 = polyKm2(q);
          lost += km2;
          if (!keepPiece(q, a, b) || refused(H, r.h, a, b, boxOf([q]))) { if (o.pairs && km2 >= MIN_KM2 && touched(q, r.h, a, b)) note("off", H, r.h, a, b); continue; }
          const bq = boxOf([q]), hit = discs.filter((d) => boxHit(boxOf([d]), bq));
          if (hit.length) { const d = tryClip(clip.difference, [q], ...hit.map((c) => [c])); if (!d) continue; for (const q2 of rewind(d)) if (keepPiece(q2, a, b)) pieces.push({ q: q2, H2: r.h, km2: polyKm2(q2) }); continue; }
          pieces.push({ q, H2: r.h, km2 });
        }
      }
      if (lost > (o.protect ?? PROTECT_SHARE) * area) { protectedYears += b - a + 1; guarded.set(s.name, (guarded.get(s.name) || 0) + b - a + 1); for (const r of others) note("off", H, r.h, a, b); continue; }
      for (const pc of pieces) {
        // The piece joins, year by year, the span of the other state it touches most that year, so a period that outlasts one
        // neighbour's span passes to the next.
        const bq = boxOf([pc.q]), cands = (byHolder.get(pc.H2) || []).filter((t) => t.s.last >= a && t.s.first <= b && boxHit(t.box, bq))
          .map((t) => ({ t, n: touch(pc.q, t.s) })).filter((c) => c.n > 0);
        if (o.debugBox && boxHit(bq, o.debugBox)) log("  " + LABEL + " piece of " + s.name + " (" + a + "–" + b + ", " + Math.round(pc.km2) + " km² at " + bq.map((v) => v.toFixed(2)).join(",") + ") to " + pc.H2 + ": " +
          ((byHolder.get(pc.H2) || []).filter((t) => t.s.last >= a && t.s.first <= b && boxHit(t.box, bq)).map((t) => t.s.name + " " + t.s.first + "–" + t.s.last + " touch " + touch(pc.q, t.s)).join("; ") || "no span near"));
        if (!cands.length && o.islands) for (const t of byHolder.get(pc.H2) || []) if (t.s.last >= a && t.s.first <= b && boxHit(t.box, [bq[0] - 0.5, bq[1] - 0.5, bq[2] + 0.5, bq[3] + 0.5]))
          cands.push({ t, n: t.s.polys.reduce((sum, q) => sum + polyKm2(q), 0) / 1e9 });
        if (!cands.length) { kept++; continue; }
        let run = null;
        const flush = () => {
          if (!run) return;
          editOf(sub.i).remove.push({ a: run.a, b: run.b, q: pc.q });
          editOf(run.t.i).add.push({ a: run.a, b: run.b, q: pc.q });
          moved++; movedKm2 += pc.km2 * (run.b - run.a + 1);
          if (h.onMove) h.onMove({ from: s.name, to: run.t.s.name, a: run.a, b: run.b, km2: pc.km2, box: bq, q: pc.q });
          const pk = s.name + " → " + run.t.s.name;
          pairs.set(pk, (pairs.get(pk) || 0) + pc.km2);
          run = null;
        };
        for (let y = a; y <= b; y++) {
          let best = null;
          for (const c of cands) if (c.t.s.first <= y && c.t.s.last >= y && (!best || c.n > best.n)) best = c;
          if (run && (!best || best.t !== run.t)) flush();
          if (best) { if (!run) run = { t: best.t, a: y, b: y }; else run.b = y; }
          else kept++;
        }
        flush();
      }
    }
  }
  // Each span with edits, cut into the years in which its land stays the same.
  const res = [];
  let pieces = 0;
  list.forEach((s, i) => {
    const e = edits.get(i);
    if (!e) { res.push(s); return; }
    const all = e.remove.concat(e.add), cuts = new Set([s.first, s.last + 1]);
    for (const x of all) { cuts.add(x.a); cuts.add(x.b + 1); }
    const at = [...cuts].filter((y) => y >= s.first && y <= s.last + 1).sort((x, y) => x - y);
    for (let k = 0; k + 1 < at.length; k++) {
      const a = at[k], b = at[k + 1] - 1;
      const rm = e.remove.filter((x) => x.a <= a && x.b >= b).map((x) => x.q), ad = e.add.filter((x) => x.a <= a && x.b >= b).map((x) => x.q);
      const seg = { ...s, first: a, last: b };
      if (s.dayFrom && a !== s.first) delete seg.dayFrom;
      if (s.dayTo && b !== s.last) delete seg.dayTo;
      if (!rm.length && !ad.length) { res.push(a === s.first && b === s.last ? s : withBox(seg)); continue; }
      let polys = rounded(s.polys);
      if (rm.length) { const d = tryClip(clip.difference, polys, ...rm.map((q) => rounded([q]))); if (d) polys = rewind(d).filter((q) => polyKm2(q) >= 0.05); else failed++; }
      if (ad.length) { const u = tryClip(clip.union, polys, ...ad.map((q) => rounded([q]))); polys = u ? rewind(u) : polys.concat(ad); if (!u) failed++; }
      if (!polys.length) continue;
      pieces++;
      res.push(withBox({ ...seg, polys, cse: TAG, geoHash: undefined }));
    }
  });
  log(LABEL + ": " + recs.length + " shapes of " + new Set(recs.map((r) => r.h)).size + " states, " + moved + " pieces (" + Math.round(movedKm2) + " km² in all) moved between states in " +
    pieces + " spans, " + kept + " left where no span of the other state touched them, " + protectedYears + " span-years kept whole (" + [...guarded].map(([n, y]) => n + " " + y).join(", ") + ")" +
    (failed ? ", " + failed + " clips failed" : "") + "; the largest moves: " + [...pairs].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([n, v]) => n + " " + Math.round(v)).join(", "));
  return res;
}

// The states of one day as the step's shapes, for a seam drawn from the map itself: `rows` are that day's rows ({ name, polys }),
// joined by name and cut to `box`. Each gets a code, and a grid of `step` degrees records which holds each cell. `sov` then
// gives a span the state that holds most of its cells (at least half of those inside the box; a span smaller than a cell is
// read at the middle of its outline), so a state of 1700 or 1850 is measured against the state of that day that its land
// became part of, whatever it was called; and `near` says whether any cell within two of the span's outline is the state's.
export function statesOfDay(rows, box, h, step = 0.1) {
  const { clip, tryClip, rewind, boxOf } = h;
  const ring = [[[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]], [box[0], box[1]]]];
  const byName = new Map();
  for (const r of rows) {
    if (!r.polys || !r.polys.length) continue;
    const b = r.box || boxOf(r.polys);
    if (!(b[0] <= box[2] && box[0] <= b[2] && b[1] <= box[3] && box[1] <= b[3])) continue;
    const cut = tryClip(clip.intersection, r.polys, ring);
    if (!cut || !cut.length) continue;
    const have = byName.get(r.name);
    const joined = have ? tryClip(clip.union, have, cut) : cut;
    byName.set(r.name, rewind(joined || have.concat(cut)));
  }
  const states = [...byName].map(([name, polys], i) => ({ code: i + 1, name, polys, box: boxOf(polys) }));
  const NX = Math.round((box[2] - box[0]) / step), NY = Math.round((box[3] - box[1]) / step), grid = new Int32Array(NX * NY);
  const col = (x) => Math.floor((x - box[0]) / step), row = (y) => Math.floor((y - box[1]) / step);
  // The cells whose middles lie in a polygon, row by row: where the row's parallel crosses the polygon's rings, and the cells
  // between each pair of crossings (so a polygon of many points costs its points times its rows, not times its cells).
  const cellsIn = (poly, each) => {
    const b = boxOf([poly]);
    for (let j = Math.max(0, row(b[1])); j <= Math.min(NY - 1, row(b[3])); j++) {
      const y = box[1] + (j + 0.5) * step, xs = [];
      for (const ring of poly) for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const p = ring[i], q = ring[k];
        if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
      xs.sort((u, v) => u - v);
      for (let t = 0; t + 1 < xs.length; t += 2) {
        // the first and last cells whose middles lie between the two crossings
        const i0 = Math.max(0, Math.ceil((xs[t] - box[0]) / step - 0.5)), i1 = Math.min(NX - 1, Math.ceil((xs[t + 1] - box[0]) / step - 0.5) - 1);
        for (let i = i0; i <= i1; i++) each(i, j);
      }
    }
  };
  for (const s of states) for (const poly of s.polys) cellsIn(poly, (i, j) => { if (!grid[j * NX + i]) grid[j * NX + i] = s.code; });
  const memo = new WeakMap();
  const read = (span) => {
    let m = memo.get(span);
    if (m) return m;
    const n = new Map(), near = new Set();
    let total = 0;
    const look = (i, j) => { for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const x = i + di, y = j + dj; if (x >= 0 && x < NX && y >= 0 && y < NY && grid[y * NX + x]) near.add(grid[y * NX + x]); } };
    for (const poly of span.polys) {
      let hit = 0;
      cellsIn(poly, (i, j) => { hit++; total++; const g = grid[j * NX + i]; n.set(g, (n.get(g) || 0) + 1); });
      if (!hit) {
        const r = poly[0], x = r.reduce((t, p) => t + p[0], 0) / r.length, y = r.reduce((t, p) => t + p[1], 0) / r.length, i = col(x), j = row(y);
        if (i >= 0 && i < NX && j >= 0 && j < NY) { total += 0.2; const g = grid[j * NX + i]; n.set(g, (n.get(g) || 0) + 0.2); }
      }
      for (const rg of poly) for (let k = 0; k + 1 < rg.length; k++) {
        const p = rg[k], q = rg[k + 1], steps = Math.max(1, Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) / step));
        for (let t = 0; t <= steps; t++) look(col(p[0] + ((q[0] - p[0]) * t) / steps), row(p[1] + ((q[1] - p[1]) * t) / steps));
      }
    }
    let best = 0, bn = 0;
    for (const [g, c] of n) if (g && c > bn) { best = g; bn = c; }
    m = { code: total && bn / total >= 0.5 ? best : null, near };
    memo.set(span, m);
    return m;
  };
  return {
    states,
    features: (from, to) => states.map((s) => ({ properties: { Id: s.code, Holder: s.code, Name: s.name, From: from, To: to, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: s.polys } })),
    sov: (span) => read(span).code,
    near: (span, code) => read(span).near.has(code)
  };
}
