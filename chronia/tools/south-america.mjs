// South America's claims and its frontier, 1494 to 1885 (Noah, 23 December 2026: "colonlian latin america needs an overhaul along a
// similar vein. there are also weird little patches of small land that brazil owns", of the claims drawn that day in Canada and
// Australia). Until then the map's sources drew the colonies as what they held to 1748, with the peoples around them and no claim
// on them, and from 1749 drew Colonial Brazil and the Spanish viceroyalties (and the republics after them) to the limits they
// claimed, so every people of the continent vanished in that year. Now:
//
//  - From the Treaty of Tordesillas (7 June 1494) to 1748 a people's land carries a claim by the treaty's line (TORDESILLAS, 370
//    leagues west of the Cape Verde Islands, read here as 46° 37′ W): the Crown of Castile's and then the Spanish Empire's to the
//    west, Colonial Brazil's to the east from its first year on the map. The states of the Andes are not claimed land: the claim
//    is drawn only on peoples, as everywhere.
//  - From 1749 (the map's seam; the Treaty of Madrid of 13 January 1750 put the two crowns' limits where the sources draw them from
//    then) to 1885 each people of 1748 keeps its land in the shape it had that year, claimed by the colony or republic the sources
//    draw over it in each year, until the year a zone of tools/south-america-zones.json passed to that state (a town, a fort, a
//    mission under the Crown, a military colony). Land of no zone is the people's to the end of 1885.
//  - Portugal's inland camps before 1749, which the sources draw as small diamonds (Cuiabá, Vila Boa de Goiás, Camapuã, Porto
//    Real, and Colonia del Sacramento), are drawn as the districts they stood in (the file's outposts), and the land a diamond
//    leaves goes back to the neighbour nearest it.
//  - A zone has a side. The sources draw Brazil's western line too far east for most of these years, so that Vila Bela (the
//    capital of Mato Grosso from 1752), Corumbá, Tabatinga, the forts of the upper Rio Negro, and São Joaquim on the Branco lie
//    in a Spanish colony's shape or a republic's: from its year a zone of Brazil's side is Brazil's (BRAZIL_STATES), whichever
//    state the sources draw over it (the transfers).
//  - The sources also draw Spain's shape of 1748 over the south of Mato Grosso and the Javari, and the Jesuit Reductions' over
//    the Guairá, land no colony held, and move it to Brazil's shape after the Treaty of Madrid (SAM_SWITCH). From 1749 that land is the nearest people's of 1748, claimed and
//    settled like the rest.
//
// The Southern Cone has its own table from 1776 (tools/southern-cone.mjs), which runs after this and takes its zones. The rest of
// Argentina and Chile was held before the seam (a zone of 1749), and from 1749 to 1775 the peoples' land in Argentina that no
// state is drawn over (Patagonia) carries the Viceroyalty of Peru's claim (the file's lone claim), so that it does not fall
// between the line's last year and that table's first.
export const SAM_FROM = 1494, SAM_SEAM = 1749, SAM_TO = 1885, TORDESILLAS = -46.62;
// The continent and its near islands: Panama east of the canal's meridian is Darién and is counted in.
export const SAM_BOX = [-82, -56.5, -34, 13];
export const inSouthAmerica = ([x, y]) => x >= SAM_BOX[0] && x <= SAM_BOX[2] && y >= SAM_BOX[1] && y <= SAM_BOX[3] && !(x < -77.4 && y > 7.3);
// The claimants before the seam, by the side of the line: [first year, last year, claimant or null].
export const EARLY_CLAIMS = {
  west: [[SAM_FROM, 1515, "Crown of Castile"], [1516, SAM_SEAM - 1, "Spanish Empire"]],
  east: [[SAM_FROM, 1501, null], [1502, SAM_SEAM - 1, "Colonial Brazil"]],
};
// The state whose small detached shapes are outposts, the largest such shape in km², and how near (in degrees) a shape's centre
// must lie to the outpost's own.
export const OUTPOST_OWNER = "Colonial Brazil", OUTPOST_KM2 = 16000, OUTPOST_NEAR = 0.7;
// Brazil's names on the map, in order: the state a zone of Brazil's side passes to.
export const BRAZIL_STATES = ["Colonial Brazil", "Kingdom of Brazil", "Empire of Brazil"];
// The land that changes crown with no colony on it: in a shape of `from` on the seam's eve and in `to`'s in `year`; a piece
// counts from km2. The sources' Jesuit Reductions of 1738 to 1751 still cover the Guairá, which the missions left in 1631.
export const SAM_SWITCH = { from: ["Spanish Empire", "Jesuit Reductions"], to: "Colonial Brazil", year: 1760, km2: 1000 };
// A zone's land under another state's shape passes to Brazil from this size. Not from a state that took the land by arms or
// was Brazil's own province in revolt, in its years ([name, first, last]), nor from the Guianas, whose line with Brazil is not
// this file's.
export const SAM_TRANSFER_KM2 = 50;
export const SAM_TOOK = [["Paraguay", 1865, 1867], ["Riograndense Republic", 1836, 1845]];
export const SAM_NO_TRANSFER = ["French Guiana", "British Guiana", "British Colonial Empire", "Surinam", "Essequibo", "Demerara", "Berbice"];
// The years of [a, b] in which a state of that name may lose a zone of Brazil's side to Brazil: [[first, last], ...].
export function transferYears(name, a, b) {
  if (BRAZIL_STATES.includes(name) || SAM_NO_TRANSFER.includes(name) || a > b) return [];
  let runs = [[a, b]];
  for (const [who, f, l] of SAM_TOOK) {
    if (who !== name) continue;
    runs = runs.flatMap(([x, y]) => (l < x || f > y ? [[x, y]] : [[x, f - 1], [l + 1, y]].filter(([p, q]) => p <= q)));
  }
  return runs;
}
// A piece of a people's land is kept from this size and width.
export const SAM_PIECE_KM2 = 100, SAM_PIECE_WIDTH_KM = 5, SAM_OVERLAP_KM2 = 30;

// The file's zones [{ year, polys, brazil }], outposts [{ name, x, y, polys }], and lone claims [{ claimant, first, last, polys }]
// (land that carries a claim in years when no state is drawn over it). h: { topo, client, rewind, polysOf }.
export function readSouthAmerica(h) {
  const zones = [], outposts = [], lone = [];
  for (const f of h.client.feature(h.topo, h.topo.objects.zones).features) {
    const polys = h.rewind(h.polysOf(f.geometry));
    if (!polys.length) continue;
    if (f.properties.lone) lone.push({ claimant: f.properties.lone, first: f.properties.a, last: f.properties.b, polys });
    else if (f.properties.o) outposts.push({ name: f.properties.o, x: f.properties.x, y: f.properties.lat, polys });
    else zones.push({ year: f.properties.y, polys, brazil: !!f.properties.b });
  }
  return { zones: zones.sort((a, b) => a.year - b.year), outposts, lone };
}

// The mean of a polygon's outer ring, as a point to measure from.
export const ringCentre = (q) => { const r = q[0], n = r.length - 1 || 1; let x = 0, y = 0; for (let i = 0; i < n; i++) { x += r[i][0]; y += r[i][1]; } return [x / n, y / n]; };

// Which of `shapes` (each a list of polygons) has the vertex nearest the point, in degrees of latitude; -1 for none.
export function nearestShape([x, y], shapes) {
  const k = Math.cos((y * Math.PI) / 180);
  let best = -1, bestD = Infinity;
  shapes.forEach((polys, i) => {
    for (const q of polys) for (const ring of q) for (const p of ring) { const dx = (p[0] - x) * k, dy = p[1] - y, d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = i; } }
  });
  return best;
}

// A shape held from year a to year b, less each area from the area's year: [{ polys, a, b }], the pieces by the years they last.
// areas: [{ from, polys, box }], earliest first; one in force by `a` is cut out whole. ops: { boxOf, boxHit, intersect, subtract }.
export function untilAreas(polys, a, b, areas, ops) {
  const out = [], box = ops.boxOf(polys);
  let left = polys;
  for (const c of areas) {
    if (c.from > b) break;
    if (!left.length) break;
    if (!ops.boxHit(c.box, box)) continue;
    const got = ops.intersect(left, c.polys);
    if (!got.length) continue;
    if (c.from > a) out.push({ polys: got, a, b: c.from - 1 });
    left = ops.subtract(left, [c.polys]);
  }
  if (left.length) out.push({ polys: left, a, b });
  return out;
}

// The atoms of one people's land before the seam: its land west and east of the line, with each side's claimant by year.
// sides: { west: polys, east: polys }; first and last inside SAM_FROM to SAM_SEAM - 1.
export function earlyAtoms(sides, first, last) {
  const atoms = [];
  for (const k of ["west", "east"]) {
    if (!sides[k] || !sides[k].length) continue;
    for (const [ea, eb, who] of EARLY_CLAIMS[k]) { const a = Math.max(first, ea), b = Math.min(last, eb); if (a <= b) atoms.push({ polys: sides[k], a, b, claimant: who }); }
  }
  return atoms;
}

// The atoms of one people's land from the seam: `hits` are the states over it, [{ name, first, last, got }] (got: the people's
// land inside that state's shape), `polys` the people's whole land, and `areas` the zones. Inside a state the land is the
// people's with the state as claimant until a zone's year; where no state is drawn that year it is the people's with no claim,
// but inside a lone claim's land in its years ([{ claimant, first, last, polys }]).
export function lateAtoms({ polys, hits, areas, lone = [], first = SAM_SEAM, last = SAM_TO, ops }) {
  const atoms = [], cuts = new Set([first]);
  for (const h of hits) {
    const a = Math.max(first, h.first), b = Math.min(last, h.last);
    if (a > b || !h.got.length) continue;
    cuts.add(a); if (b + 1 <= last) cuts.add(b + 1);
    for (const q of untilAreas(h.got, a, b, areas, ops)) atoms.push({ polys: q.polys, a: q.a, b: q.b, claimant: h.name });
  }
  const bounds = [...cuts].sort((x, y) => x - y);
  bounds.forEach((s0, k) => {
    const e0 = k + 1 < bounds.length ? bounds[k + 1] - 1 : last;
    const over = hits.filter((h) => h.got.length && h.first <= s0 && s0 <= h.last).map((h) => h.got);
    const bare = over.length ? ops.subtract(polys, over) : polys;
    if (!bare.length) return;
    let parts = [{ polys: bare, a: s0, b: e0, claimant: null }];
    for (const L of lone) {
      const next = [];
      for (const p of parts) {
        const a = Math.max(p.a, L.first), b = Math.min(p.b, L.last), inside = p.claimant || a > b ? [] : ops.intersect(p.polys, L.polys);
        if (!inside.length) { next.push(p); continue; }
        if (p.a < a) next.push({ ...p, b: a - 1 });
        next.push({ polys: inside, a, b, claimant: L.claimant });
        const outside = ops.subtract(p.polys, [L.polys]);
        if (outside.length) next.push({ polys: outside, a, b, claimant: null });
        if (b < p.b) next.push({ ...p, a: b + 1 });
      }
      parts = next;
    }
    atoms.push(...parts);
  });
  return atoms;
}

// Pieces that follow one another with one claimant and one shape are one piece: a people's land inside a state is cut anew for
// every span of the state's, and most of those cuts are the same land. shapeKey(polys) names a shape.
export function mergeRuns(pieces, shapeKey) {
  const by = new Map();
  for (const q of pieces) { const k = String(q.claimant) + "|" + shapeKey(q.polys); if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
  const out = [];
  for (const run of by.values()) {
    run.sort((a, b) => a.first - b.first);
    let cur = null;
    for (const q of run) {
      if (cur && q.first === cur.last + 1) cur.last = q.last;
      else { cur = { ...q }; out.push(cur); }
    }
  }
  return out.sort((a, b) => a.first - b.first || String(a.claimant).localeCompare(String(b.claimant)));
}
