"""Point in country, from Natural Earth's 1:10m admin-0 polygons (pure Python, no shapely).
Fetch them with fetch_ne_own.sh first."""
import json, os
from own_wd import NE

_C = None


def _load():
    global _C
    if _C is not None: return
    fs = json.load(open(os.path.join(NE, 'ne_10m_admin_0_countries.geojson')))['features']
    _C = []
    for f in fs:
        p = {k.lower(): v for k, v in f['properties'].items()}
        iso = p.get('iso_a2_eh') if p.get('iso_a2_eh') not in (None, '-99') else p.get('iso_a2')
        if iso in (None, '-99'):
            iso = {'FRA': 'FR', 'NOR': 'NO', 'KOS': 'XK', 'SOL': 'SO', 'CYN': 'CY', 'NOR ': 'NO'}.get(p.get('adm0_a3'), None)
            if iso is None:
                iso = {'Somaliland': 'SO', 'N. Cyprus': 'CY', 'Kosovo': 'XK', 'France': 'FR', 'Norway': 'NO'}.get(p.get('name'), None)
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        boxes = []
        for poly in polys:
            xs = [c[0] for c in poly[0]]; ys = [c[1] for c in poly[0]]
            boxes.append(((min(xs), min(ys), max(xs), max(ys)), poly))
        _C.append((iso, p.get('name'), boxes))


def _in_ring(x, y, ring):
    ins = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins


def _dist2_ring(x, y, ring):
    best = 1e9
    for i in range(len(ring) - 1):
        ax, ay = ring[i][0], ring[i][1]; bx, by = ring[i + 1][0], ring[i + 1][1]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L))
        px, py = ax + t * dx, ay + t * dy
        d = (x - px) ** 2 + (y - py) ** 2
        if d < best: best = d
    return best


def country_at(lon, lat, near=0.25):
    """-> (iso, how): how is 'in' (inside a polygon) or 'near' (nearest border within `near` degrees) or None."""
    _load()
    for iso, name, boxes in _C:
        for (x0, y0, x1, y1), poly in boxes:
            if x0 <= lon <= x1 and y0 <= lat <= y1 and _in_ring(lon, lat, poly[0]) and not any(_in_ring(lon, lat, h) for h in poly[1:]):
                return iso, 'in'
    best = (near * near, None)
    for iso, name, boxes in _C:
        for (x0, y0, x1, y1), poly in boxes:
            if x0 - near <= lon <= x1 + near and y0 - near <= lat <= y1 + near:
                d = _dist2_ring(lon, lat, poly[0])
                if d < best[0]: best = (d, iso)
    return (best[1], 'near') if best[1] else (None, None)
