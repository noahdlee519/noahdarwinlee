#!/usr/bin/env python3
# The zones of tools/horn.mjs (Noah, 2 December 2026): the Horn of Africa (Ethiopia, Eritrea, Djibouti, and Somalia with Somaliland),
# cut from geoBoundaries' second-level units (Ethiopia's zones, Eritrea's subzones, Djibouti's districts, and Somalia's districts),
# each clipped to its country as UCHRONIA draws it, so that the table meets its neighbours on the same lines. Made as
# tools/west-africa-zones.py makes West Africa's; writes tools/horn-zones.json.
#
# A zone is a list of [province, names]: the province is UCHRONIA's (Ethiopia's regions), or "*" for any (Eritrea's and Somalia's
# units are named alone, since UCHRONIA's provinces there do not hold geoBoundaries' units whole), and the names are the units, or
# None for every unit of the province that no zone before it took. Zones are taken in order.
import json
import subprocess
import sys

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 4:
    sys.exit("usage: horn-zones.py <node_modules> <uchronia/data> <dir with geoBoundaries-<ISO>-ADM2.geojson for ETH, ERI, DJI, SOM>")
MODULES, UC, GB = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = __file__.replace("horn-zones.py", "horn-zones.json")

ZONES = {
    "ETH": {
        "TIGRAY": [["Tigray", None]],
        "AMHARA": [["Amhara", ["North Gonder", "South Gonder", "Wag Himra", "Awi/Agew", "West Gojam", "East Gojam"]]],
        "SHEWA_N": [["Amhara", ["North Shewa(R3)"]]],
        "WOLLO": [["Amhara", None]],
        "SHEWA_C": [["Oromia", ["North Shewa(R4)"]], ["Addis Ababa", None]],
        "SHEWA_S": [["Oromia", ["West Shewa", "South West Shewa", "East Shewa"]]],
        "ARSI": [["Oromia", ["Arsi", "West Arsi", "Bale"]]],
        "JIMMA": [["Oromia", ["Jimma"]]],
        "ILUBABOR": [["Oromia", ["Ilubabor"]]],
        "BORANA": [["Oromia", ["Borena", "Guji"]]],
        "HARERGE": [["Oromia", ["East Harerge", "West Harerge"]], ["Dire Dawa", None]],
        "WELLEGA": [["Oromia", None]],
        "HARAR": [["Harari", None]],
        "AUSSA": [["Afar", ["Zone 1"]]],
        "AFAR": [["Afar", None]],
        "SOMALI_N": [["Somali", ["Siti", "Fafan", "Jarar"]]],
        "OGADEN": [["Somali", None]],
        "KAFFA": [["Southern Nations", ["Keffa", "Sheka", "Bench Maji"]]],
        "WOLAITA": [["Southern Nations", ["Wolayita", "Dawro", "Konta"]]],
        "GURAGE": [["Southern Nations", ["Gurage", "Selti", "Yem"]]],
        "HADIYA": [["Southern Nations", ["Hadiya", "KT", "Alaba"]]],
        "SIDAMA": [["Southern Nations", ["Sidama", "Gedio"]]],
        "OMO": [["Southern Nations", None]],
        "BENISHANGUL": [["Benishangul-Gumuz", None]],
        "GAMBELA": [["Gambela", None]],
    },
    "ERI": {
        "MASSAWA": [["*", ["Massawa", "Dahlak", "Foro", "Ghinda", "Shieb"]]],
        "ASSAB": [["*", ["Asseb"]]],
        "DANAKIL": [["*", ["Araeta", "Debub Deb.Keih Bahri", "Maekel Deb.Keih Bahri", "Ghelaelo"]]],
        "BOGOS": [["*", ["Keren", "Elabered", "Hagaz", "Halhal", "Hamelmalo"]]],
        "TIGRE": [["*", ["Asmat", "Adi Tekeliezan", "Gheleb", "Sela", "Kerkebet", "Habero", "Afabet", "Nakfa", "Karura", "Adobha"]]],
        "GASH": [["*", ["Akurdet", "Barentu", "Dige", "Forto", "Gogne", "Haykota", "Lalay Gash", "Logo Anseba", "Mensura", "Mogolo", "Molqi", "Omhajer", "Shambuko", "Tesseney"]]],
        "HIGH": [["*", None]],
    },
    "DJI": {
        "OBOCK": [["*", ["Obock", "Alaili Dadda"]]],
        "TADJOURA": [["*", ["Tadjourah", "Balha", "Dorra", "Randa"]]],
        "ISSA": [["*", None]],
    },
    "SOM": {
        "ZEILA": [["*", ["ZEILA", "LUGHAYA"]]],
        "BERBERA": [["*", ["BERBERA"]]],
        "ISAAQ": [["*", ["SHEIKH", "HARGEISA", "GABILEY", "BURAO", "ODWAYNE"]]],
        "GADABUURSI": [["*", ["BORAMA", "BAKI"]]],
        "WARSANGALI": [["*", ["ERIGAVO", "BADHAN"]]],
        "DHULBAHANTE": [["*", ["LAS ANOD", "BUHODLE", "HUDUN", "TALEH", "AYNABO", "EL AFWEYN"]]],
        "MAJEERTEEN": [["*", ["BOSSASO", "QANDALA", "ALULA", "ISKUSHUBAN", "BARGAAL", "HAFUN", "BENDER BAYLA", "RAKO", "UFEYN", "WACIYA", "GARDO", "GAROWE", "EYL", "BURTINLE", "DANGOROYO", "GALKAYU NORTH", "BALIGUBADLE"]]],
        "HOBYO": [["*", ["HOBYO", "HARADHERE", "GALKAYU SOUTH", "GOLDOGOB", "JARIBAN", "GALINSOOR"]]],
        "BENADIR": [["*", ["ABDUL AZIZ", "BONDERE", "HAMAR JABJAB", "HAMAR WEYN", "HAWAL WADAG", "HELIWA", "KARAN", "SHANGANI", "SHIBIS", "WABERI", "WARDEGLY", "HODAN", "KAHDA", "DHARKENLY", "YAQSHID", "MADINA"]]],
        "GELEDI": [["*", ["AFGOI", "WANLEWEYNE", "AWDHEEGLE", "KURTUNWAAREY", "QORYOLEY", "SABLALE", "MARKA", "BRAVA", "DANYILE"]]],
        "HIRAAB": [["*", ["ADALE", "ADEN YABAL", "BALAD", "JOWHAR", "MAHADAY", "RAGA ELLE", "RUNINGOD", "WARSHEIKH", "ABUDWAQ", "ADADO", "BALANBALE", "DUSAMREB", "EL DHERE", "ELGARAS", "GALAD", "GALHAREERI", "GURIEL", "EL BUR"]]],
        "SOUTH": [["*", None]],
    },
}
ONLY = {}
ALSO = {"SOM": ["SOL"]}   # UCHRONIA draws Somaliland apart; the table takes it with Somalia
GB_OF = {"ETH", "ERI", "DJI", "SOM"}
units = json.loads(subprocess.run(["node", "-e", """
const [mods, uc, want] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(uc + "/units.json");
const P = t.provinces, W = JSON.parse(want);
const out = [];
t.objects.units.geometries.forEach((g) => { const p = P[g.properties.p]; if (W.includes(p.c)) out.push({ c: p.c, n: p.n, u: g.properties.n, g: c.feature(t, g).geometry }); });
process.stdout.write(JSON.stringify(out));
""", MODULES, UC, json.dumps(list(ZONES) + [x for v in ALSO.values() for x in v])], capture_output=True, text=True, check=True).stdout)

features = []
for c, spec in ZONES.items():
    mine = [(u["n"], u["u"], shape(u["g"]).buffer(0)) for u in units if (u["c"] == c or u["c"] in ALSO.get(c, [])) and (c not in ONLY or u["n"] in ONLY[c])]
    country = unary_union([g for _, _, g in mine])
    if c in GB_OF:
        parts = []
        for f in json.load(open(f"{GB}/geoBoundaries-{c}-ADM2.geojson"))["features"]:
            g = shape(f["geometry"]).buffer(0)
            p = g.representative_point()
            prov = [n for n, _, ug in mine if ug.contains(p)]
            if not prov:
                near = min(mine, key=lambda m: m[2].distance(p))
                if near[2].distance(p) > 0.05:
                    continue
                prov = [near[0]]
            parts.append({"prov": prov[0], "name": f["properties"]["shapeName"], "g": g, "zone": None})
    else:
        parts = [{"prov": n, "name": u, "g": g, "zone": None} for n, u, g in mine]
    for z, rules in spec.items():
        hit = False
        for prov, names in rules:
            for d in parts:
                if d["zone"] or (prov != "*" and d["prov"] != prov):
                    continue
                if names is None or d["name"] in names:
                    d["zone"] = z
                    hit = True
            if names:
                found = {d["name"] for d in parts if d["zone"] == z and (prov == "*" or d["prov"] == prov)}
                missing = [n for n in names if n not in found]
                if missing:
                    sys.exit(c + "/" + z + ": no " + ", ".join(prov + "/" + n for n in missing))
        if not hit:
            sys.exit(c + "/" + z + " took nothing")
    left = sorted({d["prov"] + "/" + d["name"] for d in parts if not d["zone"]})
    if left:
        sys.exit(c + ": units in no zone: " + ", ".join(left))
    raw = {z: unary_union([d["g"] for d in parts if d["zone"] == z]) for z in spec}
    pieces, taken = {}, None
    for z in spec:
        p = country.intersection(raw[z])
        if taken is not None:
            p = p.difference(taken)
        pieces[z] = p.buffer(0)
        taken = p if taken is None else taken.union(p)
    rest = country.difference(taken)
    for part in (list(getattr(rest, "geoms", [rest])) if not rest.is_empty else []):
        if part.area < 1e-12:
            continue
        best = max(spec, key=lambda z: part.buffer(1e-6).intersection(pieces[z].boundary).length)
        pieces[best] = pieces[best].union(part).buffer(0)
    for z, p in pieces.items():
        if p.is_empty:
            sys.exit(c + "/" + z + " is empty")
        features.append({"type": "Feature", "properties": {"z": c + "/" + z}, "geometry": mapping(p)})

geo = OUT + ".geojson"
json.dump({"type": "FeatureCollection", "features": features}, open(geo, "w"))
subprocess.run(["node", "-e", """
const [mods, geo, out] = process.argv.slice(1);
const fs = require("fs"), server = require(mods + "/topojson-server"), simp = require(mods + "/topojson-simplify");
const fc = JSON.parse(fs.readFileSync(geo, "utf8"));
let t = server.topology({ zones: fc }, 1e6);
t = simp.presimplify(t);
t = simp.simplify(t, 1e-7);
fs.writeFileSync(out, JSON.stringify(t));
""", MODULES, geo, OUT], check=True)
subprocess.run(["rm", "-f", geo], check=True)
print(OUT, len(features), "zones")
