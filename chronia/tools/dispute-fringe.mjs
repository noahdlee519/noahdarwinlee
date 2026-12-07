// The fringe a disputed region leaves of the state it is cut from.
//
// A disputed region (DISPUTES in build-eras.mjs) is cut out of the spans it lies in on Natural Earth's outline of it, and
// those spans are CShapes', drawn by another hand: the two outlines never quite agree. So the cut used to leave the state
// bits of itself along the region's far side, most of them on its coast: Russia's span has the Crimea as its own body,
// and what was left of that body beyond Natural Earth's Crimea (41 pieces, 514 km², the largest the 224 km² of the Syvash
// and the northern Arabat Spit) stayed Russia, in a ring round the peninsula; hairs of Ukraine's span stayed along
// Kherson Oblast's shore, and land no span covers beside them (Henichesk, Dzharylhach, the Tendra Spit) was then given
// to Ukraine as the land nearest it (Noah, 6 December 2026: hovering the regions showed the gaps). The same ring lay
// along Somaliland, Western Sahara, Abkhazia, Transnistria, Arunachal Pradesh, and the rest.
//
// cutFringe(polys, region, { intersect, subtract }, maxKm2) cuts the region out of a state's polygons, one body (polygon)
// at a time, and returns { rest, fringe, dropped }:
//   - rest: what the state keeps. A body the region does not touch is returned as it is, the same array.
//   - fringe: the pieces that go to the region. A piece of a body the region cut goes over when it is under maxKm2
//     (FRINGE.KM2 unless given) and smaller than what the region took of that body. Every piece of a cut body lies against the region (the body
//     was in one piece), so these are the bits the cut parted from the rest of the state. The second test keeps a small
//     island of the state that the region's outline only grazes.
//   - dropped: how many scraps under FRINGE.MIN_KM2 of the cut bodies went to neither (hairs with no area to draw).
// A region cut out along Natural Earth's own units of its state (`ne.within`: the four oblasts of Ukraine) is given
// maxKm2 = 0. Nothing goes over: what is left beside it lies in another unit of that state, as the west of the Kinburn
// Peninsula does, Mykolaiv Oblast's, which only Kherson Oblast joins to the rest of Ukraine. Its scraps are still dropped,
// since land no span covers is given to the span nearest it (adopt-land.mjs), and a hair of Ukraine on Kherson's shore
// was nearer Dzharylhach than Kherson Oblast was.
// intersect(a, b) and subtract(a, b) clip two lists of polygons, and may return an empty list; intersect returns null
// when it fails, and the body is then cut with nothing going over.

export const FRINGE = {
  KM2: 300, // a piece this large stays with the state: the builder's SLIVER_KM2
  MIN_KM2: 0.01, // a smaller scrap is dropped
};

const RAD = Math.PI / 180, KM = 111.195;
const planar = (ring) => { let s = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]); return s / 2; };
const ringKm2 = (ring) => { const lat0 = ring.reduce((t, p) => t + p[1], 0) / ring.length; return Math.abs(planar(ring)) * Math.cos(lat0 * RAD) * KM * KM; };
const polyKm2 = (poly) => Math.max(0, ringKm2(poly[0]) - poly.slice(1).reduce((t, r) => t + ringKm2(r), 0));
const boxOf = (polys) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys) for (const p of poly[0]) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }
  return b;
};
const hit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

export function cutFringe(polys, region, { intersect, subtract }, maxKm2 = FRINGE.KM2) {
  const rb = boxOf(region), rest = [], fringe = [];
  let dropped = 0;
  for (const body of polys) {
    if (!hit(boxOf([body]), rb)) { rest.push(body); continue; }
    const overlap = intersect([body], region);
    // The overlap could not be found (the clipper failed): the body is still cut, and all that is left of it stays.
    if (!overlap) { rest.push(...subtract([body], region)); continue; }
    const taken = overlap.reduce((t, q) => t + polyKm2(q), 0);
    if (!(taken > 0)) { rest.push(body); continue; }
    for (const q of subtract([body], region)) {
      const a = polyKm2(q);
      if (a < FRINGE.MIN_KM2) dropped++;
      else if (a >= maxKm2 || a >= taken) rest.push(q);
      else fringe.push(q);
    }
  }
  return { rest, fringe, dropped };
}

// shareFringe(f, regionAt, regions) says where the pieces of one span's fringe go: f is { first, last, polys } (the
// days of the span they were cut from), regionAt(polygon) names the disputed region drawn on the Natural Earth unit the
// piece lies in, if there is one, and regions are the spans of such regions ({ name, first, last }). A piece in such a
// unit goes to that region for the days it is on the map, and to the cutting region for the rest; every other piece
// goes to the cutting region. CShapes draws the whole Arabat Spit with the Crimea from 2014, but its north, to beyond
// Strilkove, is Kherson Oblast's (Henichesk Raion), so that part of the Crimea's fringe (224 km²) is Kherson Oblast's
// from 30 September 2022. Returns [{ to, first, last, polys }], `to` a span of regions, or null for the cutting region.
export function shareFringe(f, regionAt, regions) {
  const groups = new Map();
  for (const q of f.polys) { const k = regionAt(q) || ""; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
  const out = [];
  for (const [name, polys] of [...groups].sort((a, b) => (a[0] === "") - (b[0] === ""))) {
    let rest = [[f.first, f.last]];
    if (name) for (const o of regions.filter((r) => r.name === name && r.last >= f.first && r.first <= f.last).sort((a, b) => a.first - b.first)) {
      const a = Math.max(o.first, f.first), b = Math.min(o.last, f.last);
      out.push({ to: o, first: a, last: b, polys });
      rest = rest.flatMap(([s, e]) => (b < s || a > e ? [[s, e]] : [[s, a - 1], [b + 1, e]].filter(([x, y]) => x <= y)));
    }
    for (const [s, e] of rest) out.push({ to: null, first: s, last: e, polys });
  }
  return out;
}
