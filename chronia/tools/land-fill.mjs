// CHRONIA | holes in the land that are not water. The land (data/land.json, data/land-detail.json) is UCHRONIA's provinces
// merged, so a place no province covers is a hole in it, and the page draws a hole as water: a ring of coast and a river
// that stops at it. LAND_FILL lists the holes to fill, each by a point inside it, the most it may measure (km²), and why.
// build-eras.mjs fills them as it writes the land (fillLand); run on its own, this file fills them in the land files of a
// data folder as they are, without a full build:
//
//   node chronia/tools/land-fill.mjs <node_modules folder> [data folder, default chronia/data]
//
// A hole is matched when the point is inside it or within 0.05° of its centre (the coarser land can shrink a small hole
// to a sliver with no inside), and it is no larger than its entry allows.
export const LAND_FILL = [
  // 18 December 2026: the mouth of the Quaraí in the Uruguay, by Bella Unión and Monte Caseros, where UCHRONIA's provinces
  // leave out the Isla Brasilera (Brazil's, claimed by Uruguay): the Federal League had a ring of coast in 1817 and the
  // Uruguay a gap.
  [-57.619, -30.189, 5, "the Isla Brasilera, at the mouth of the Quaraí"],
];

const R_KM = 6371;
const NEAR = 0.05;

// Takes polygons as GeoJSON coordinates (outer ring, then holes) and returns them with the listed holes left out.
export function fillLand(polys, d3, label = "land") {
  let n = 0;
  const out = polys.map((p) => [p[0], ...p.slice(1).filter((ring) => {
    if (!matches(ring, d3)) return true;
    n++;
    return false;
  })]);
  console.log(label + ": " + n + " holes filled (LAND_FILL)");
  return out;
}

function matches(ring, d3) {
  const poly = { type: "Polygon", coordinates: [ring.slice().reverse()] };
  const km2 = d3.geoArea(poly) * R_KM * R_KM;
  if (km2 > 2 * Math.PI * R_KM * R_KM) return false;
  const c = d3.geoCentroid(poly);
  return LAND_FILL.some(([lon, lat, max]) => km2 <= max && (d3.geoContains(poly, [lon, lat]) || Math.hypot(c[0] - lon, c[1] - lat) <= NEAR));
}

// Fills the listed holes in a TopoJSON topology's `land` object in place, by leaving the holes' rings out of its
// geometries (their arcs stay, unused, so the rest of the land is not touched).
export function fillTopology(topo, client, d3, label) {
  let n = 0;
  for (const g of topo.objects.land.geometries || [topo.objects.land]) {
    if (g.type !== "Polygon" && g.type !== "MultiPolygon") continue;
    const shapes = g.type === "Polygon" ? [g.arcs] : g.arcs;
    const geo = client.feature(topo, g).geometry;
    const coords = geo.type === "Polygon" ? [geo.coordinates] : geo.coordinates;
    shapes.forEach((rings, i) => {
      const keep = [rings[0]];
      for (let k = 1; k < rings.length; k++) {
        if (matches(coords[i][k], d3)) n++;
        else keep.push(rings[k]);
      }
      rings.length = 0;
      rings.push(...keep);
    });
  }
  console.log(label + ": " + n + " holes filled (LAND_FILL)");
  return n;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const { createRequire } = await import("node:module");
  const { readFileSync, writeFileSync } = await import("node:fs");
  const { resolve, dirname } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const modules = process.argv[2];
  if (!modules) throw new Error("usage: node land-fill.mjs <node_modules folder> [data folder]");
  const require = createRequire(resolve(modules) + "/");
  const client = require("topojson-client"), d3 = require("d3-geo");
  const data = resolve(process.argv[3] || resolve(dirname(fileURLToPath(import.meta.url)), "../data"));
  const land = JSON.parse(readFileSync(resolve(data, "land.json"), "utf8"));
  fillTopology(land.hi, client, d3, "land.json hi");
  fillTopology(land.lo, client, d3, "land.json lo");
  writeFileSync(resolve(data, "land.json"), JSON.stringify(land));
  const detail = JSON.parse(readFileSync(resolve(data, "land-detail.json"), "utf8"));
  fillTopology(detail, client, d3, "land-detail.json");
  writeFileSync(resolve(data, "land-detail.json"), JSON.stringify(detail));
}
