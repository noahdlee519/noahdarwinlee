#!/usr/bin/env python3
# The zones of tools/west-africa.mjs (Noah, 2 December 2026): the Central Sudan and the Bight of Benin, cut from UCHRONIA's units
# (Niger's and Chad's departments as they are) and from geoBoundaries' second-level units (Nigeria's local government areas, Benin's
# communes, and Cameroon's departments in its three northern regions), each clipped to its country as UCHRONIA draws it, so that the
# table meets its neighbours on the same lines. Writes tools/west-africa-zones.json (TopoJSON, one object "zones", each geometry with
# its zone "z", such as "NGA/OYO_N").
#
# A zone is a list of [province, names]: the province is UCHRONIA's (Nigeria's states, Benin's departments, Cameroon's regions, Niger's
# and Chad's regions), and the names are the geoBoundaries units in it (or, for Niger and Chad, UCHRONIA's own departments), or None
# for every unit of the province that no zone before it took. Zones are taken in order.
import json
import subprocess
import sys

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 4:
    sys.exit("usage: west-africa-zones.py <node_modules> <uchronia/data> <dir with geoBoundaries-<ISO>-ADM2.geojson for NGA, BEN, CMR>")
MODULES, UC, GB = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = __file__.replace("west-africa-zones.py", "west-africa-zones.json")

ZONES = {
    "NGA": {
        "SOK_E": [["Sokoto State", ["Sabon Birni", "Isa", "Goronyo", "Rabah", "Wurno", "Gwadabawa", "Illela", "Gada"]]],
        "SOK_W": [["Sokoto State", None]],
        "ARGUNGU": [["Kebbi State", ["Argungu", "Augie", "Arewa Dandi", "Suru"]]],
        "YAURI": [["Kebbi State", ["Yauri", "Ngaski", "Shanga"]]],
        "KEBBI": [["Kebbi State", None]],
        "ZAMFARA": [["Zamfara State", None]],
        "DAURA": [["Katsina State", ["Daura", "Zango", "Mai'Adua", "Sandamu", "Baure"]], ["Jigawa State", ["Kazaure", "Roni", "Yankwashi", "Gwiwa"]]],
        "KATSINA": [["Katsina State", None]],
        "GUMEL": [["Jigawa State", ["Gumel", "Maigatari", "Sule Tankarkar", "Gagarawa"]]],
        "HADEJIA": [["Jigawa State", ["Hadejia", "Kafin Hausa", "Auyo", "Kiri Kasama", "Guri", "Biriniwa", "Malam Madori", "Kaugama"]]],
        "KANO": [["Jigawa State", None], ["Kano State", None]],
        "KATAGUM": [["Bauchi State", ["Katagum", "Itas/Gadau", "Jama'Are", "Misau", "Zaki", "Shira", "Giade", "Gamawa", "Dambam"]]],
        "BAUCHI": [["Bauchi State", None]],
        "GOMBE": [["Gombe State", None]],
        "BORNU": [["Yobe State", None], ["Borno State", None]],
        "ADAMAWA": [["Adamawa State", None]],
        "MURI": [["Taraba State", ["Jalingo", "Lau", "Karim Lamido", "Ardo-Kola", "Zing", "Yorro", "Gassol", "Bali"]]],
        "WUKARI": [["Taraba State", None]],
        "PLATEAU": [["Plateau State", None]],
        "NASARAWA": [["Nasarawa State", None]],
        "ABUJA": [["Niger State", ["Suleja", "Tafa", "Gurara"]], ["Federal Capital Territory", None]],
        "ZAZZAU_S": [["Kaduna State", ["Chikun", "Kachia", "Kagarko", "Jaba", "Jema'A", "Kaura", "Zangon Kataf", "Kauru", "Sanga", "Kajuru"]]],
        "ZAZZAU": [["Kaduna State", None]],
        "KONTAGORA": [["Niger State", ["Kontagora", "Rijau", "Magama", "Mariga", "Mashegu", "Wushishi", "Rafi"]]],
        "BORGU": [["Niger State", ["Borgu", "Agwara"]], ["Kwara State", ["Baruten", "Kaiama"]]],
        "NUPE": [["Niger State", ["Bida", "Lapai", "Agaie", "Lavun", "Edati", "Gbako", "Katcha", "Mokwa"]], ["Kwara State", ["Edu", "Pategi"]]],
        "GWARI": [["Niger State", None]],
        "ILORIN": [["Kwara State", None]],
        "OYO_N": [["Oyo State", ["Saki West", "Saki East", "Atisbo", "Iwajowa", "Kajola", "Itesiwaju", "Iseyin", "Olorunsogo", "Irepo", "Orelope",
                                  "Ogbomosho North", "Ogbomosho South", "Surulere", "Ogo Oluwa", "Ori Ire", "Oyo East", "Oyo West", "Atiba", "Afijio"]]],
        "IBADAN": [["Oyo State", None]],
        "IFE": [["Osun State", ["Ife Central", "Ife East", "Ife North", "Ife South"]]],
        "IJESHA": [["Osun State", ["Ilesha East", "Ilesha West", "Atakunmosa East", "Atakunmosa West", "Oriade", "Obokun"]]],
        "OSUN_N": [["Osun State", None]],
        "EKITI": [["Ekiti State", None]],
        "ONDO": [["Ondo State", ["Ondo East", "Ondo West", "Ile Oluji/Okeigbo", "Idanre", "Odigbo"]]],
        "ILAJE": [["Ondo State", ["Ilaje", "Ese Odo", "Irele", "Okitipupa"]]],
        "OWO": [["Ondo State", None]],
        "IJEBU": [["Ogun State", ["Ijebu East", "Ijebu North", "Ijebu North East", "Ijebu Ode", "Ikenne", "Odogbolu", "Ogun Waterside", "Remo North", "Shagamu"]],
                  ["Lagos", ["Ikorodu", "Epe", "Ibeju Lekki"]]],
        "EGBA": [["Ogun State", ["Abeokuta North", "Abeokuta South", "Odeda", "Obafemi Owode", "Ewekoro", "Ifo"]]],
        "EGBADO": [["Ogun State", None]],
        "LAGOS": [["Lagos", None]],
        "WARRI": [["Delta State", ["Warri North", "Warri South", "Warri South-West"]]],
        "ANIOMA": [["Delta State", ["Aniocha North", "Aniocha South", "Oshimili North", "Oshimili South", "Ika North East", "Ika South", "Ndokwa East", "Ndokwa West", "Ukwuani"]]],
        "URHOBO": [["Delta State", None]],
        "BENIN": [["Edo State", None]],
        "IGALA": [["Kogi State", ["Idah", "Ibaji", "Ofu", "Dekina", "Olamaboro", "Omala", "Igalamela-Odolu", "Ankpa", "Bassa"]]],
        "OKUN": [["Kogi State", None]],
        "IDOMA": [["Benue State", ["Ado", "Agatu", "Apa", "Obi", "Ogbadibo", "Ohimini", "Oju", "Okpokwu", "Oturkpo"]]],
        "TIV": [["Benue State", None]],
        "CALABAR": [["Cross River State", ["Calabar Municipal", "Calabar South", "Akpabuyo", "Bakassi", "Odukpani"]]],
        "CROSS": [["Cross River State", None]],
        "IBIBIO": [["Akwa Ibom State", None]],
        "OPOBO": [["Rivers State", ["Opobo/Nkoro", "Andoni"]]],
        "BONNY": [["Rivers State", ["Bonny", "Okrika", "Ogu Bolo"]]],
        "KALABARI": [["Rivers State", ["Degema", "Asari-Toru", "Abua/Odual"]], ["Bayelsa State", ["Akuku Toru"]]],
        "OGONI": [["Rivers State", ["Khana", "Gokana", "Tai", "Eleme"]]],
        "NEMBE": [["Bayelsa State", ["Nembe", "Brass"]]],
        "IJAW": [["Bayelsa State", None]],
        "IGBO": [["Rivers State", None], ["Anambra State", None], ["Enugu State", None], ["Imo State", None], ["Abia State", None], ["Ebonyi State", None]],
    },
    "BEN": {
        "ALLADA": [["Atlantique", ["Allada", "Toffo", "Ze", "Tori-Bossito", "Abomey-Calavi", "So-Ava"]]],
        "OUIDAH": [["Atlantique", None], ["Littoral", None]],
        "PORTONOVO": [["Ouémé", None]],
        "DAHOMEY": [["Zou", None]],
        "MAHI": [["Collines", None]],
        "KETU": [["Plateau", None]],
        "AJA": [["Kouffo", None], ["Mono", None]],
        "BORGU": [["Borgou", None], ["Alibori", None]],
        "ATAKORA": [["Atakora", None], ["Donga", None]],
    },
    "CMR": {
        "KOTOKO": [["Far North", ["Logone-Et-Chari"]]],
        "MANDARA": [["Far North", ["Mayo-Sava", "Mayo-Tsanaga"]]],
        "MASSA": [["Far North", ["Mayo-Danay"]]],
        "DIAMARE": [["Far North", None]],
        "BENOUE": [["North", None]],
        "NGAOUNDERE": [["Adamawa", None]],
    },
    "NER": {
        "DENDI": [["Dosso", ["Gaya", "Dioundiou", "Falmèy"]], ["Tillabéri", ["Say", "Torodi", "Kollo"]], ["Niamey", None]],
        "ZARMA": [["Dosso", ["Loga", "Dosso", "Boboye"]], ["Tillabéri", ["Ouallam", "Filingué", "Balléyara"]]],
        "AREWA": [["Dosso", None]],
        "TIL_W": [["Tillabéri", ["Téra", "Tillabéri", "Ayérou", "Bankilaré", "Gothèye"]]],
        "TUAREG": [["Tillabéri", None], ["Tahoua", ["Tillia", "Tassara", "Tchintabaraden", "Abalak"]]],
        "ADAR": [["Tahoua", None]],
        "GOBIR_N": [["Maradi", ["Guidan-Roumdji", "Dakoro", "Bérmo"]]],
        "MARADI": [["Maradi", None]],
        "AIR": [["Agadez", ["Aderbissinat", "Arlit", "Iférouane", "Ingall", "Tchirozérine"]], ["Zinder", ["Tanout", "Belbédji"]]],
        "BORNU_NE": [["Zinder", ["Gouré", "Tesker"]], ["Diffa", None], ["Agadez", None]],
        "DAMAGARAM": [["Zinder", None]],
    },
    "TCD": {
        "KANEM": [["Kanem", None], ["Bahr el Gazel", None]],
        "LAC": [["Lac", None]],
        "BAGIRMI": [["Chari-Baguirmi", None], ["N'Djamena", None], ["Hadjer-Lamis", None]],
        "MASSA": [["Mayo-Kebbi Est", None]],
        "MUNDANG": [["Mayo-Kebbi Ouest", None]],
    },
}
# Cameroon's three northern regions only; the rest of Cameroon, like Chad's south and east, keeps its source shapes.
ONLY = {"CMR": ["Far North", "North", "Adamawa"], "TCD": ["Kanem", "Bahr el Gazel", "Lac", "Chari-Baguirmi", "N'Djamena", "Hadjer-Lamis", "Mayo-Kebbi Est", "Mayo-Kebbi Ouest"]}
GB_OF = {"NGA", "BEN", "CMR"}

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
    mine = [(u["n"], u["u"], shape(u["g"]).buffer(0)) for u in units if u["c"] == c and (c not in ONLY or u["n"] in ONLY[c])]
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
