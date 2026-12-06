#!/usr/bin/env python3
# The zones of tools/guinea.mjs (Noah, 4 December 2026): Senegambia, the Upper Guinea coast, the Niger bend, the Volta basin, and the
# Gold and Slave Coasts, cut from UCHRONIA's units (Mali's cercles, Burkina Faso's provinces, Guinea's prefectures, Liberia's counties,
# and southern Mauritania's moughataas, as they are) and from geoBoundaries' second-level units (Senegal's departments, the Gambia's
# districts, Guinea-Bissau's sectors, Sierra Leone's districts, Ivory Coast's regions, Ghana's districts, and Togo's prefectures), each
# clipped to its country as UCHRONIA draws it, so that the table meets its neighbours on the same lines. Writes tools/guinea-zones.json
# (TopoJSON, one object "zones", each geometry with its zone "z", such as "SEN/CAYOR"). Made the same way as tools/west-africa-zones.py:
# a zone is a list of [province, names], the names being the geoBoundaries units in the province (or UCHRONIA's own units), or None for
# every unit of the province that no zone before it took.
import json
import subprocess
import sys

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 4:
    sys.exit("usage: guinea-zones.py <node_modules> <uchronia/data> <dir with geoBoundaries-<ISO>-ADM2.geojson for SEN, GMB, GNB, SLE, CIV, GHA, TGO>")
MODULES, UC, GB = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = __file__.replace("guinea-zones.py", "guinea-zones.json")

ZONES = {
    "MRT": {
        "TRARZA": [["Trarza", None]],
        "BRAKNA": [["Brakna", None]],
        "GORGOL": [["Gorgol", None]],
        "GUIDIMAKA": [["Guidimaka", None]],
    },
    "SEN": {
        "STLOUIS": [["Saint-Louis", ["Saint Louis"]]],
        "WAALO": [["Saint-Louis", ["Dagana"]]],
        "PODOR": [["Saint-Louis", ["Podor"]]],
        "FUTA_E": [["Matam", ["Matam", "Kanel"]]],
        "FERLO": [["Matam", ["Ranerou"]]],
        "JOLOF": [["Louga", ["Linguere"]]],
        "CAYOR": [["Louga", None], ["Thiès", ["Thies", "Tivaoune"]]],
        "DAKAR": [["Dakar", None]],
        "BAOL": [["Diourbel", None], ["Thiès", None]],
        "SINE": [["Fatick", ["Fatick"]]],
        "SALOUM": [["Fatick", None], ["Kaolack", ["Kaolack", "Guinguineo"]], ["Kaffrine", None]],
        "RIP": [["Kaolack", None]],
        "BAKEL": [["Tambacounda", ["Bakel"]]],
        "BUNDU": [["Tambacounda", ["Goudiry"]]],
        "NIANI": [["Tambacounda", ["Koumpentoum"]]],
        "WULI": [["Tambacounda", None]],
        "SARAYA": [["Kédougou", ["Saraya"]]],
        "BASSARI": [["Kédougou", None]],
        "FIRDU": [["Kolda", None]],
        "PAKAO": [["Sédhiou", None]],
        "ZIGUINCHOR": [["Ziguinchor", ["Ziguinchor"]]],
        "CASAMANCE": [["Ziguinchor", None]],
    },
    "GMB": {
        "BANJUL": [["Banjul", ["Banjul Central", "Banjul North", "Banjul South"]]],
        "KSTMARY": [["Banjul", None]],
        "FONI": [["West Coast", ["Foni Bintang Karanai", "Foni Bondali", "Foni Brefet", "Foni Jarrol", "Foni Kansala"]]],
        "KOMBO": [["West Coast", None]],
        "NIUMI": [["North Bank", ["Lower Niumi", "Upper Niumi", "Jokadu"]]],
        "BADIBU": [["North Bank", None]],
        "SALOUM": [["Central River", ["Upper Saloum", "Lower Saloum"]]],
        "JANJANBUREH": [["Central River", ["Janjanbureh"]]],
        "NIANI": [["Central River", ["Niani", "Sami", "Nianija"]]],
        "KANTORA": [["Central River", ["Upper Fuladu West", "Lower Fuladu West"]], ["Upper River", ["Kantora", "Basse", "Jimara", "Tumana"]]],
        "WULI": [["Upper River", None]],
        "KIANG": [["Central River", None], ["Lower River", None]],
    },
    "GNB": {
        "KAABU": [["Gabú", None], ["Bafatá", None]],
        "OIO_K": [["Oio", ["Setor de Farim", "Setor de Mansaba"]]],
        "BALANTA": [["Oio", None]],
        "CACHEU": [["Cacheu", ["Setor de Cacheu"]]],
        "FELUPE": [["Cacheu", ["Setor de Bigene", "Setor de Sto Domingos"]]],
        "MANJACK": [["Cacheu", None]],
        "BISSAU": [["Bissau", None]],
        "PAPEL": [["Biombo", None]],
        "BIJAGO": [["Bolama", None]],
        "BIAFADA": [["Quinara", None]],
        "NALU": [["Tombali", None]],
    },
    "GIN": {
        "FUTA": [[p, None] for p in ["Labé Prefecture", "Pita Prefecture", "Dalaba Prefecture", "Mamou Prefecture", "Mali Prefecture", "Koubia Prefecture",
                                    "Tougué Prefecture", "Lélouma Prefecture", "Télimélé Prefecture", "Gaoual Prefecture"]],
        "KOUNDARA": [["Koundara Prefecture", None]],
        "DINGUIRAYE": [["Dinguiraye Prefecture", None]],
        "JALONKE": [["Dabola Prefecture", None], ["Faranah", None]],
        "MANDING": [["Kouroussa Prefecture", None], ["Siguiri Prefecture", None]],
        "KANKAN": [["Kankan", None], ["Mandiana Prefecture", None]],
        "KEROUANE": [["Kérouané Prefecture", None]],
        "BEYLA": [["Beyla Prefecture", None]],
        "KISSI": [["Kissidougou Prefecture", None], ["Guéckédou Prefecture", None]],
        "TOMA": [["Macenta Prefecture", None]],
        "KPELLE": [["Nzérékoré Prefecture", None], ["Yomou Prefecture", None], ["Lola Prefecture", None]],
        "NALU": [["Boké", None]],
        "BAGA": [["Boffa Prefecture", None]],
        "SUSU": [[p, None] for p in ["Fria Prefecture", "Dubréka Prefecture", "Conakry", "Coyah Prefecture", "Kindia", "Forécariah Prefecture"]],
    },
    "SLE": {
        "FREETOWN": [["Western Area", None]],
        "SHERBRO": [["Southern", ["Bonthe"]]],
        "MENDE": [["Southern", None], ["Eastern", ["Kenema", "Kailahun"]]],
        "KONO": [["Eastern", None]],
        "KURANKO": [["Northern", ["Koinadugu"]]],
        "TEMNE": [["Northern", None]],
    },
    "LBR": {
        "MONROVIA": [["Montserrado", None], ["Margibi", None]],
        "BASSA": [["Grand Bassa", None]],
        "RIVERCESS": [["River Cess", None]],
        "SINOE": [["Sinoe", None]],
        "MARYLAND": [["Maryland", None]],
        "KRU": [["Grand Kru", None], ["River Gee", None]],
        "CAPEMOUNT": [["Grand Cape Mount", None]],
        "GOLA": [["Bomi", None], ["Gbarpolu", None]],
        "LOMA": [["Lofa", None]],
        "KPELLE": [["Bong", None]],
        "DAN": [["Nimba", None]],
        "KRAHN": [["Grand Gedeh", None]],
    },
    "MLI": {
        "KANGABA": [["Koulikoro", ["Kangaba"]]],
        "BAMAKO": [["Bamako", None], ["Koulikoro", ["Kati"]]],
        "KOLOKANI": [["Koulikoro", ["Kolokani"]]],
        "NIORO": [["Koulikoro", ["Nara"]], ["Kayes", ["Nioro", "Diema", "Yelimane"]]],
        "KOULIKORO": [["Koulikoro", None]],
        "KHASSO": [["Kayes", ["Kayes"]]],
        "BAFOULABE": [["Kayes", ["Bafoulabe"]]],
        "KITA": [["Kayes", ["Kita"]]],
        "KENIEBA": [["Kayes", None]],
        "SAN": [["Ségou", ["San", "Tominian"]]],
        "SEGOU": [["Ségou", None]],
        "SIKASSO": [["Wassoulou", ["Sikasso", "Kadiolo"]]],
        "MINIANKA": [["Wassoulou", ["Koutiala", "Yorosso"]]],
        "WASSOULOU": [["Wassoulou", None]],
        "DJENNE": [["Mopti", ["Djenne"]]],
        "MASSINA": [["Mopti", ["Mopti", "Tenenkou", "Youwarou"]]],
        "BANDIAGARA": [["Mopti", ["Bandiagara"]]],
        "DOGON": [["Mopti", None]],
        "TIMBUKTU": [["Tombouctou", None]],
        "TUAREG": [["Gao", ["Menaka"]], ["Kidal", None]],
        "GAO": [["Gao", None]],
    },
    "BFA": {
        "OUAGA": [[p, None] for p in ["Kadiogo", "Oubritenga", "Kourwéogo", "Bazèga", "Ganzourgou", "Boulkiemdé", "Zoundwéogo", "Kouritenga", "Bam",
                                    "Sanmatenga", "Namentenga"]],
        "YATENGA": [[p, None] for p in ["Yatenga", "Zondoma", "Loroum", "Passoré"]],
        "TENKODOGO": [["Boulgou", None], ["Koulpélogo", None]],
        "GURMA": [[p, None] for p in ["Gourma", "Gnagna", "Komondjari", "Tapoa", "Kompienga"]],
        "LIPTAKO": [["Séno", None], ["Yagha", None]],
        "OUDALAN": [["Oudalan", None]],
        "SOUM": [["Soum", None]],
        "GWIRIKO": [["Houet", None], ["Tuy", None]],
        "KENEDOUGOU": [["Kénédougou", None]],
        "SENUFO": [["Comoé", None], ["Léraba", None]],
        "BWA": [[p, None] for p in ["Mouhoun", "Banwa", "Balé", "Kossi"]],
        "SAMO": [["Sourou", None], ["Nayala", None]],
        "GURUNSI": [[p, None] for p in ["Sanguié", "Ziro", "Sissili", "Nahouri"]],
        "LOBI": [[p, None] for p in ["Poni", "Noumbiel", "Bougouriba", "Ioba"]],
    },
    "CIV": {
        "SANWI": [["Sud-Comoé", None]],
        "LAGOONS": [["Lagunes", None], ["Agnéby", None]],
        "INDENIE": [["Comoé", None]],
        "GYAMAN": [["Zanzan", ["Gontougo"]]],
        "BOUNA": [["Zanzan", None]],
        "KONG": [["Savanes", ["Tchologo"]], ["Vallée du Bandama", ["Hambol"]]],
        "SENUFO": [["Savanes", None]],
        "KABADOUGOU": [["Denguélé", ["Kabadougou"]]],
        "MANDE": [["Denguélé", None], ["Worodougou", None], ["Bafing", None]],
        "GURO": [["Marahoué", None]],
        "BAOULE": [["Vallée du Bandama", None], ["Lacs", None], ["N'zi-Comoé", None]],
        "DAN": [["Dix-Huit Montagnes", None], ["Moyen-Cavally", None]],
        "BETE": [["Haut-Sassandra", None], ["Fromager", None], ["Sud-Bandama", None]],
        "KRU": [["Bas-Sassandra", None]],
    },
    "GHA": {
        "ELMINA": [["Central", ["Komenda-edina-eguafo-abirem Municipal"]]],
        "CAPECOAST": [["Central", ["Cape Coast Metropolitan"]]],
        "FANTE": [["Central", ["Abura-asebu-kwamankese", "Mfantseman Municipal", "Ekumfi", "Ajumako-enyan-essiam", "Gomoa Central", "Gomoa East",
                               "Gomoa West", "Effutu Municipal", "Agona East", "Agona West Municipal", "Asikuma-odoben-brakwa", "Awutu Senya",
                               "Awutu Senya East"]]],
        "ASSIN": [["Central", ["Assin Fosu", "Assin North", "Assin South"]]],
        "DENKYIRA": [["Central", None]],
        "AHANTA": [["Western", ["Ahanta West Municipal", "Sekondi Takoradi Metropolis", "Effia Kwesimintsim Municipal", "Shama", "Nzema East",
                                "Ellembelle", "Jomoro"]]],
        "WASSA": [["Western", ["Wassa Amenfi Central", "Wassa Amenfi East", "Wassa Amenfi West", "Wassa East", "Tarkwa Nsuaem",
                               "Prestea/huni Valley", "Mpohor"]]],
        "SEFWI": [["Western", None]],
        "DANGME": [["Greater Accra", ["Ada East", "Ada West", "Ningo/prampram"]], ["Eastern", ["Shai Osudoku"]]],
        "GA": [["Greater Accra", None]],
        "KROBO": [["Eastern", ["Yilo Krobo", "Lower Manya", "Upper Manya"]]],
        "AKWAMU": [["Eastern", ["Asuogyaman"]]],
        "AKUAPEM": [["Eastern", ["Akwapem North", "Akwapem South", "Nsawam Adoagyiri", "Okere"]]],
        "KWAHU": [["Eastern", ["Kwahu East", "Kwahu South", "Kwahu West", "Kwahu Afram Plains North", "Kwahu Afram Plains South"]]],
        "AKYEM": [["Eastern", None]],
        "ADANSI": [["Ashanti", ["Adansi Akrofuom", "Adansi Asokwa", "Adansi North", "Adansi South", "Obuasi East", "Obuasi Municipal"]]],
        "ASANTE": [["Ashanti", None]],
        "AHAFO": [["Brong-Ahafo", ["Asunafo North Municipal", "Asunafo South", "Asutifi North", "Asutifi South", "Tano North Municipal",
                                   "Tano South Municipal", "Berekum East Municipal", "Berekum West", "Dormaa East", "Dormaa Municipal", "Dormaa West"]]],
        "GYAMAN": [["Brong-Ahafo", ["Jaman North", "Jaman South Municipal"]]],
        "BONO": [["Brong-Ahafo", None]],
        "GONJA": [["Northern", ["Bole", "Sawla-tuna-kalba", "West Gonja", "Central Gonja", "North Gonja", "North East Gonja", "East Gonja Municipal",
                                "Kpandai"]]],
        "NANUMBA": [["Northern", ["Nanumba North", "Nanumba South"]]],
        "MAMPRUSI": [["Northern", ["East Mamprusi", "West Mamprusi Municipal", "Bunkpurugu Nakpanduri", "Yunyoo-nasuan", "Mamprugu Moagduri"]]],
        "KONKOMBA": [["Northern", ["Saboba", "Chereponi"]]],
        "DAGBON": [["Northern", None]],
        "WA": [["Upper West", ["Wa Municipal", "Wa East", "Wa West"]]],
        "SISAALA": [["Upper West", ["Sissala East", "Sissala West"]]],
        "DAGAABA": [["Upper West", None]],
        "KUSASI": [["Upper East", ["Bawku Municipal", "Bawku West", "Binduri", "Garu", "Tempane", "Pusiga"]]],
        "GURUNSI": [["Upper East", None]],
        "ANLO": [["Volta", ["Anloga", "Keta Municipal", "Ketu North", "Ketu South", "Akatsi North", "Akatsi South"]]],
        "GUAN": [["Volta", ["Krachi East Municipal", "Krachi Nchumuru", "Krachi West", "Nkwanta North", "Nkwanta South Municipal"]]],
        "EWE": [["Volta", None]],
    },
    "TGO": {
        "LOME": [["Maritime", ["Golfe", "Lome Commune"]]],
        "LACS": [["Maritime", ["Lacs"]]],
        "EWE": [["Maritime", None], ["Plateaux", None]],
        "TEM": [["Centre", None]],
        "KONKOMBA": [["Kara", ["Dankpen"]]],
        "KABYE": [["Kara", None]],
        "GURMA": [["Savanes", ["Oti", "Kpendjal"]]],
        "MOBA": [["Savanes", None]],
    },
}
# Southern Mauritania only (the emirates of the river and the north bank); the rest of Mauritania keeps its source shapes.
ONLY = {"MRT": ["Trarza", "Brakna", "Gorgol", "Guidimaka"]}
GB_OF = {"SEN", "GMB", "GNB", "SLE", "CIV", "GHA", "TGO"}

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

# Two towns that today's units draw a little off (Noah, 5 December 2026, found in checking the build of 4 December): Saint-Louis's
# island falls in Mauritania's Trarza, and Elmina's castle in Ghana's Shama district. Each box moves that corner of the one zone into
# the other, so the colony's zone holds its town.
MOVE = [("MRT/TRARZA", "SEN/STLOUIS", (-16.60, 15.98, -16.44, 16.08)), ("GHA/AHANTA", "GHA/ELMINA", (-1.40, 5.04, -1.33, 5.10))]
from shapely.geometry import box as _box
for src, dst, bb in MOVE:
    fs = next(f for f in features if f["properties"]["z"] == src)
    fd = next(f for f in features if f["properties"]["z"] == dst)
    gs, b = shape(fs["geometry"]), _box(*bb)
    piece = gs.intersection(b)
    if piece.is_empty or piece.area < 1e-8:
        sys.exit(src + ": nothing to move to " + dst)
    fs["geometry"] = mapping(gs.difference(b).buffer(0))
    fd["geometry"] = mapping(shape(fd["geometry"]).union(piece).buffer(0))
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
