#!/usr/bin/env python3
# The zones of tools/nile.mjs (the partition of Africa, 17 December 2026): the Sudan and South Sudan, cut from UCHRONIA's units as they
# are (the Sudan's localities and South Sudan's states, which UCHRONIA draws whole), so that the table meets its neighbours on UCHRONIA's
# lines. A state is split only where the story needs it and the units allow: Wadi Halfa (Egypt's frontier from 1885) from Dongola's
# reach, Abu Hamed, Berber, and Shendi along the river, Suakin's coast from the Red Sea hills, Kassala's town from the Atbara, and the
# Nuba hills round Jebel Qadir from the rest of South Kordofan. Writes tools/nile-zones.json (TopoJSON, one object "zones", each
# geometry with its zone "z", such as "SDN/KHARTOUM"). Made the same way as tools/east-central-zones.py: a zone is a list of
# [province, names], the names being UCHRONIA's units in the province, or None for every unit of the province that no zone before it
# took. Zones are taken in order.
import json
import subprocess
import sys

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 3:
    sys.exit("usage: nile-zones.py <node_modules> <uchronia/data>")
MODULES, UC = sys.argv[1], sys.argv[2]
OUT = __file__.replace("nile-zones.py", "nile-zones.json")

ZONES = {
    "SDN": {
        "HALFA": [["Northern", ["Halfa"]]],
        "DONGOLA": [["Northern", None]],
        "ABU_HAMED": [["River Nile", ["Abu Hamad", "Al Buhaira"]]],
        "BERBER": [["River Nile", ["Barbar", "Atbara"]]],
        "DAMER": [["River Nile", ["Ad Damar"]]],
        "SHENDI": [["River Nile", None]],
        "KHARTOUM": [["Khartoum", None]],
        "JAZIRA": [["Al Jazirah", None]],
        "WHITE_NILE": [["White Nile", None]],
        "SENNAR": [["Sennar", None]],
        "BLUE_NILE": [["Blue Nile", None]],
        "GEDAREF": [["Al Qadarif", None]],
        "KASSALA": [["Kassala", ["Madeinat Kassala", "Reifi Kassla", "Reifi Gharb Kassala", "Reifi Telkok"]]],
        "ATBARA": [["Kassala", None]],
        "SUAKIN": [["Red Sea", ["Sawakin", "Port Sudan", "Hala'ib", "Jubayt Elma'aadin"]]],
        "HILLS": [["Red Sea", None]],
        # Jebel Qadir, the Mahdi's refuge from 1881, in the south-eastern Nuba hills.
        "QADIR": [["South Kordofan", ["Talawdi", "Heiban", "Al Leri", "Abu Jubayhah", "Ghadeer", "Um Durein"]]],
        # The Baggara's and the Ngok Dinka's plains of the south-west, which went with Kordofan.
        "MISSERIYA": [["South Kordofan", ["Abyei", "Abyei PCA area", "Al Meiram", "Babanusa", "Al Dibab", "Keilak", "As Salam - WK", "Al Lagowa", "As Sunut"]]],
        "NUBA": [["South Kordofan", None]],
        "KORDOFAN": [["North Kordofan", None]],
        "DARFUR_N": [["North Darfur", None]],
        "DARFUR_W": [["West Soudan", None]],
        "DARFUR_C": [["Central Darfur", None]],
        "DARFUR_S": [["South Darfur", None], ["East Darfur", None]],
    },
    "SDS": {
        "UPPER_NILE": [["Upper Nile", None]],
        "JONGLEI": [["Jonglei", None]],
        "UNITY": [["Unity", None]],
        "WBG": [["Western Bahr el Ghazal", None]],
        "NBG": [["Northern Bahr el Ghazal", None], ["Warrap", None]],
        "LAKES": [["Lakes", None]],
        "WEQ": [["Western Equatoria", None]],
        "CEQ": [["Central Equatoria", None]],
        "EEQ": [["Eastern Equatoria", None]],
    },
}
# UCHRONIA's code for South Sudan is SDS; the table names its zones SSD (the country's ISO code), as the other tables name theirs.
CODE = {"SDN": "SDN", "SDS": "SSD"}

units = json.loads(subprocess.run(["node", "-e", """
const [mods, uc, want] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(uc + "/units.json");
const P = t.provinces, W = JSON.parse(want);
const out = [];
t.objects.units.geometries.forEach((g) => { const p = P[g.properties.p]; if (W.includes(p.c)) out.push({ c: p.c, n: p.n, u: g.properties.n, g: c.feature(t, g).geometry }); });
process.stdout.write(JSON.stringify(out));
""", MODULES, UC, json.dumps(list(ZONES))], capture_output=True, text=True, check=True).stdout)

features = []
for c, spec in ZONES.items():
    mine = [(u["n"], u["u"], shape(u["g"]).buffer(0)) for u in units if u["c"] == c]
    country = unary_union([g for _, _, g in mine])
    parts = [{"prov": n, "name": u, "g": g, "zone": None} for n, u, g in mine]
    for z, rules in spec.items():
        hit = False
        for prov, names in rules:
            for d in parts:
                if d["zone"] or d["prov"] != prov:
                    continue
                if names is None or d["name"] in names:
                    d["zone"] = z
                    hit = True
            if names:
                found = {d["name"] for d in parts if d["zone"] == z and d["prov"] == prov}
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
        features.append({"type": "Feature", "properties": {"z": CODE[c] + "/" + z}, "geometry": mapping(p)})

geo = OUT + ".geojson"
json.dump({"type": "FeatureCollection", "features": features}, open(geo, "w"))
subprocess.run(["node", "-e", """
const [mods, geo, out] = process.argv.slice(1);
const fs = require("fs"), server = require(mods + "/topojson-server"), simp = require(mods + "/topojson-simplify");
const fc = JSON.parse(fs.readFileSync(geo, "utf8"));
let t = server.topology({ zones: fc }, 1e6);
t = simp.presimplify(t);
t = simp.simplify(t, 3e-7);
fs.writeFileSync(out, JSON.stringify(t));
""", MODULES, geo, OUT], check=True)
subprocess.run(["rm", "-f", geo], check=True)
print(OUT, len(features), "zones")
