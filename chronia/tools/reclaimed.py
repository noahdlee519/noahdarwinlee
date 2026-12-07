#!/usr/bin/env python3
"""Land reclaimed from the sea in the years Landsat has watched, stage by stage, into tools/reclaimed.json.

For a place in PLACES this reads the water of one clear season in each of its years (lakes-change.py's reading: the
modified water index from Landsat 4 on, at 30 m, and the dark side of the near infrared for Landsat 1 to 3, at 60 m),
and writes the place's stages as build-geography.mjs reads them: for each picture, the land made after it (`cut`, taken
from the land until the next stage) and the land made by then that the base map lacks (`plus`). A place is made land
from the first picture that shows it as land in all the later ones but at most one, and only where the first picture
showed sea, so a cloud, a low tide, or a ship does not make land. Where up to 240 m lies between the made land and the base map's, the land the pictures
have always shown there is added too. The made land is opened by two pixels, so a fringe
where a picture's coast and the next one's differ by a pixel is not counted, and pieces under `min_km2` are dropped.
The base map's land that no picture shows as land, where that sea is at least 400 m wide, is cut at every stage.
Each stage holds from halfway between its picture and the one before. The base map's land is Natural Earth's 10 m
states and provinces (the outline the builder fits the land to at Hong Kong and Macau).

  python3 chronia/tools/reclaimed.py NE_ADMIN1.geojson Macau

Pictures of the masks go to RECLAIMED_PLOT (default /tmp). Python, with numpy, scipy, scikit-image, opencv, and shapely;
it needs the network (Microsoft's Planetary Computer, for the U.S. Geological Survey's Landsat, public domain).
"""
import importlib.util, json, math, os, sys
import numpy as np
import cv2
from scipy import ndimage
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("lakes_change", os.path.join(HERE, "lakes-change.py"))
lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
OUT = os.environ.get("RECLAIMED_PLOT", "/tmp")
FILE = os.path.join(HERE, "reclaimed.json")

# bbox: the place's box; years: its pictures; months: its clear season; min_km2: the smallest piece kept. Landsat 1's picture
# of Macau (December 1973) is too faint to tell the town from the sea, so Macau starts in 1988. Tokyo Bay, Hong Kong, Dubai, and
# Saemangeum were read before this tool was kept, and their stages stand as they are in the file.
PLACES = {
    "Macau": {"bbox": [113.515, 22.095, 113.615, 22.225], "years": [1988, 1993, 1998, 2003, 2008, 2013, 2019, 2025], "months": [10, 11, 12], "min_km2": 0.05},
}


def land_of(bbox, year, months, w, h):
    """The land of a year's season on the 30 m grid: 1 land, 0 sea, -1 unseen. The years either side are tried too."""
    for y in [year, year + 1, year - 1, year + 2, year - 2]:
        metres = 60 if y < 1984 else 30
        cover, used = lc.season(bbox, y, months if y >= 1984 else list(range(1, 13)), metres)
        if (cover >= 0).mean() > 0.9:
            if cover.shape != (h, w):
                cover = cv2.resize(cover, (w, h), interpolation=cv2.INTER_NEAREST)
            return np.where(cover < 0, -1, 1 - cover).astype(np.int8), y, used
    raise SystemExit("no clear picture near %d" % year)


def base_land(ne, bbox, w, h):
    m = np.zeros((h, w), np.uint8)
    for f in ne["features"]:
        b = f.get("bbox") or shape(f["geometry"]).bounds
        if b[2] < bbox[0] or b[0] > bbox[2] or b[3] < bbox[1] or b[1] > bbox[3]:
            continue
        g = f["geometry"]
        for poly in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
            rings = [np.array([[(x - bbox[0]) / (bbox[2] - bbox[0]) * w, (bbox[3] - y) / (bbox[3] - bbox[1]) * h] for x, y in r], np.int32) for r in poly]
            cv2.fillPoly(m, rings[:1], 1)
            if len(rings) > 1:
                cv2.fillPoly(m, rings[1:], 0)
    return m > 0


def polys_of(mask, bbox, min_km2):
    """A mask's pieces as polygons [[ring, hole, ...], ...] in degrees, to four decimals."""
    h, w = mask.shape
    cs, hier = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    km = 111.32 * math.cos(math.radians((bbox[1] + bbox[3]) / 2)), 110.57
    to = lambda c: [[round(bbox[0] + (x + 0.5) / w * (bbox[2] - bbox[0]), 4), round(bbox[3] - (y + 0.5) / h * (bbox[3] - bbox[1]), 4)] for x, y in cv2.approxPolyDP(c, 2, True)[:, 0, :]]
    out = []
    for i, c in enumerate(cs):
        if hier[0][i][3] >= 0 or len(c) < 4:
            continue
        ring = to(c)
        if len(ring) < 4:
            continue
        holes = []
        j = hier[0][i][2]
        while j >= 0:
            r = to(cs[j])
            if len(r) >= 4:
                holes.append(r)
            j = hier[0][j][0]
        p = Polygon(ring, holes)
        if not p.is_valid:
            p = p.buffer(0)
        for q in (p.geoms if p.geom_type == "MultiPolygon" else [p]):
            if q.is_empty or Polygon([(x * km[0], y * km[1]) for x, y in q.exterior.coords]).area < min_km2:
                continue
            out.append([[list(map(lambda v: round(v, 4), pt)) for pt in q.exterior.coords]] + [[list(map(lambda v: round(v, 4), pt)) for pt in r.coords] for r in q.interiors])
    return out


def disc(r):
    k = int(math.ceil(r))
    return np.hypot(*np.mgrid[-k:k + 1, -k:k + 1]) <= r


DISC = disc(4.3)


def clean(mask, min_px):
    m = ndimage.binary_opening(mask, iterations=2)
    lab, n = ndimage.label(m)
    if n:
        size = ndimage.sum(m, lab, range(1, n + 1))
        m = np.isin(lab, [k + 1 for k in range(n) if size[k] >= min_px])
    return m


def picture(name, layers):
    cv2.imwrite(os.path.join(OUT, name), np.dstack(layers).astype(np.uint8))


def stages(name, ne):
    p = PLACES[name]; bbox = p["bbox"]; w, h = lc.grid(bbox, 30)
    lands, years = [], []
    for y in p["years"]:
        land, got, used = land_of(bbox, y, p["months"], w, h)
        print("%s %d: picture of %d, %s, land %.1f%%" % (name, y, got, ", ".join(used), 100 * (land == 1).mean()), flush=True)
        lands.append(land); years.append(got)
    n = len(lands); stack = np.stack(lands)
    notland = np.stack([(stack[i:] != 1).sum(0) for i in range(n)])  # pictures from i on that do not show land
    first = np.full((h, w), n, np.int16)
    for i in range(n - 1, -1, -1):
        ok = (notland[i] <= (1 if n - i > 2 else 0)) & (stack[i] == 1)
        first[ok] = i
    made = (stack[0] == 0) & (first > 0) & (first < n)  # sea in the first picture, land since some later one
    base = base_land(ne, bbox, w, h)
    px = p["min_km2"] * 1e6 / 900
    # The base's land that the pictures have never shown as land (sea in the last picture and in all the others but at most
    # one), where that sea is at least 400 m wide (opened by a disc of 200 m): open water that Natural Earth's outline takes
    # in. It is cut at every stage, today's too. Narrower water (the channel between Cotai and Hengqin as it is today, about
    # 300 m, and the Inner Harbour) is left as the base draws it, land: at the map's closest view 300 m is two pixels, and a
    # channel that narrow is two coasts drawn over each other.
    never = base & (first == n) & (stack[-1] == 0) & ((stack == 0).sum(0) >= n - 1)
    never = clean(ndimage.binary_opening(np.pad(never, 8), structure=disc(6.7))[8:-8, 8:-8], px)
    print("  the base's land that is sea in every picture: %.2f km²" % (never.sum() * 9e-4))
    # The land made by each picture that the base lacks, and with it the land the pictures have always shown in the gaps of up
    # to eight pixels (240 m) between it and the base's land: the base's coast is good to a few hundred metres, and a hairline
    # of sea left between it and the new land is two coasts drawn on top of each other. Water the pictures show stays water.
    def plus_at(i):
        if not i:
            return np.zeros((h, w), bool)
        joined = ndimage.binary_closing(np.pad(base | (made & (first <= i)), 8), structure=DISC, iterations=1)[8:-8, 8:-8]
        return clean(joined & ~base & (first <= i), px)
    plus = [plus_at(i) for i in range(n)]
    # What the builder draws as the base map: Natural Earth's land and the last stage's made land, its holes filled. A stage
    # cuts from it what was made later and the open water above, but not water under about 250 m wide (the stage's land is
    # closed by a disc of 130 m first): at the map's closest view that is under two pixels, and both its coasts would be
    # drawn over each other as a dark line through the land.
    whole = base | ndimage.binary_fill_holes(plus[-1])
    out = []
    for i in range(n):
        later = clean(made & (first > i), px)
        land = whole & ~(later | never)
        closed = ndimage.binary_closing(np.pad(land, 8), structure=DISC, iterations=1)[8:-8, 8:-8]
        # The cut's own slivers go too (opened by a disc of 90 m), and with them the threads of land under about 150 m wide
        # that it leaves beside it (a causeway, a breakwater): each would be drawn as a dark line.
        cut = ndimage.binary_opening(np.pad(whole & ~closed, 8), structure=disc(3.2))[8:-8, 8:-8]
        left = whole & ~cut
        thin = left & ~ndimage.binary_opening(np.pad(left, 8), structure=disc(2.6))[8:-8, 8:-8]
        cut = clean(cut | (thin & ndimage.binary_dilation(cut, iterations=4)), px)
        # Water shut in by land (a pond, a reservoir, a basin behind a dike) is not cut: only the sea that reaches the box's edge.
        lab, k = ndimage.label(~(whole & ~cut))
        open_sea = np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
        cut &= open_sea
        by_then = plus[i]
        st = {"from": None if i == 0 else math.ceil((years[i - 1] + years[i]) / 2), "to": None if i == n - 1 else math.ceil((years[i] + years[i + 1]) / 2), "image": str(years[i]), "cut": polys_of(cut, bbox, p["min_km2"]), "plus": polys_of(by_then, bbox, p["min_km2"])}
        print("  %s: %.2f km² cut, %.2f km² made that the base lacks" % (st["image"], cut.sum() * 9e-4, by_then.sum() * 9e-4))
        picture("reclaimed-%s-%s.png" % (name.replace(" ", "-"), st["image"]), [np.where(lands[i] == 1, 160, 60) + 60 * base, np.where(lands[i] == 1, 160, 60) + 90 * by_then, np.where(lands[i] == 1, 160, 60) + 90 * cut])
        out.append(st)
    # inBase: the builder puts the last stage's made land on the base map (build-eras.mjs, `made`), so build-geography.mjs
    # only cuts, at each stage, what was not yet made.
    return {"bbox": bbox, "inBase": True, "states": out}


if __name__ == "__main__":
    ne = json.load(open(sys.argv[1]))
    ne["features"] = [f for f in ne["features"] if f["properties"]["adm0_a3"] in ("CHN", "HKG", "MAC")]
    data = json.load(open(FILE))
    for name in sys.argv[2:]:
        data[name] = stages(name, ne)
    json.dump(data, open(FILE, "w"), separators=(",", ":"))
