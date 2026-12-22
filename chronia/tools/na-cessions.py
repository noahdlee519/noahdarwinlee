#!/usr/bin/env python3
"""The land cessions of the Native nations to the United States, 1784 to 1894, for tools/na-cessions.mjs.

Royce's "Indian Land Cessions in the United States" (Bureau of American Ethnology, Eighteenth Annual Report, part 2, 1899),
as the USDA Forest Service drew its 67 maps ("Tribal Lands Ceded to the United States", S_USA.TRIBALCEDEDLANDS, CC BY 4.0):
a shapefile of the numbered areas and a table with each area's dates from Royce's Schedule and the tribes it names.

  python3 tools/na-cessions.py <folder with S_USA.TRIBALCEDEDLANDS.shp, .dbf, .shx and cession_table.json> > tools/na-cessions.json

Each area is written once, with all its pieces: its number, its last date (`d`: the day from which the land was no longer
the nation's, since an area with several dates is a reserve made on the first and given up on the last, or land several
nations gave up in turn), its first date (`d0`), the tribes as the Schedule names them, and its outline to 0.004 degrees.
"""
import datetime, json, sys
import shapefile
from shapely.geometry import shape, mapping
from shapely.validation import make_valid
from shapely.ops import unary_union

TOL = 0.004


def iso(ms):
    return (datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=int(ms))).date().isoformat()


def main(folder):
    base = folder.rstrip("/") + "/S_USA.TRIBALCEDEDLANDS"
    sf = shapefile.Reader(shp=open(base + ".shp", "rb"), dbf=open(base + ".dbf", "rb"), shx=open(base + ".shx", "rb"))
    table = {}
    for f in json.load(open(folder.rstrip("/") + "/cession_table.json"))["features"]:
        a = f["attributes"]
        if not a.get("cessnum"):
            continue
        dates = sorted(iso(a["cessdate%d" % i]) for i in range(1, 6) if a.get("cessdate%d" % i) is not None)
        row = table.setdefault(a["cessnum"], {"dates": [], "tribes": [], "states": []})
        row["dates"] = sorted(set(row["dates"]) | set(dates))
        for key, field in (("tribes", "schdtrb"), ("states", "state")):
            for part in (a.get(field) or "").split(";"):
                part = part.strip()
                if part and part not in row[key]:
                    row[key].append(part)
    by = {}
    for sr in sf.iterShapeRecords():
        num = sr.record.as_dict()["CESSNUM"].strip()
        if not num or num not in table or not table[num]["dates"]:
            continue
        g = make_valid(shape(sr.shape.__geo_interface__))
        by.setdefault(num, []).append(g)
    out = []
    for num, geoms in by.items():
        g = unary_union(geoms).simplify(TOL, preserve_topology=True)
        g = make_valid(g)
        polys = []
        for part in getattr(g, "geoms", [g]):
            if part.geom_type != "Polygon" or part.area < 1e-6:
                continue
            m = mapping(part)["coordinates"]
            polys.append([[[round(x, 4), round(y, 4)] for x, y in ring] for ring in m])
        if not polys:
            continue
        t = table[num]
        out.append({"n": num, "d": t["dates"][-1], "d0": t["dates"][0], "tribes": "; ".join(t["tribes"]), "st": "; ".join(t["states"]), "polys": polys})
    out.sort(key=lambda r: (r["d"], r["n"]))
    json.dump({"source": "Royce, Indian Land Cessions in the United States (1899), as drawn by the USDA Forest Service (S_USA.TRIBALCEDEDLANDS, CC BY 4.0)", "tolerance": TOL, "cessions": out}, sys.stdout, separators=(",", ":"))
    sys.stdout.write("\n")
    sys.stderr.write("%d areas, %d pieces, dates %s to %s\n" % (len(out), sum(len(r["polys"]) for r in out), out[0]["d"], out[-1]["d"]))


if __name__ == "__main__":
    main(sys.argv[1])
