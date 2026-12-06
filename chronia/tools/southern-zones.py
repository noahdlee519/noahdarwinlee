#!/usr/bin/env python3
# The zones of tools/southern.mjs (Noah, 6 December 2026: "work on Southern Africa for the build too"): the Cape and its frontier,
# Natal and the Zulu kingdom, the Boer republics, Lesotho and Eswatini, Namibia, Botswana, Zimbabwe, Mozambique, and Madagascar.
# South Africa's zones are cut from geoBoundaries' local municipalities (ADM3, the Municipal Demarcation Board's, by way of OCHA
# ROSEA; CC BY 3.0 IGO), fine enough to follow the Cape's frontier from the Fish to the Kei; the other countries' from UCHRONIA's
# units as they are. Writes tools/southern-zones.json (TopoJSON, one object "zones", each geometry with its zone "z", such as
# "ZAF/CAPETOWN"). Made the same way as tools/guinea-zones.py: a zone is a list of [province, names], the names being geoBoundaries'
# units whose point falls in UCHRONIA's province (South Africa) or UCHRONIA's units in the province, or None for every unit of the
# province that no zone before it took.
import json
import subprocess
import sys

from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 4:
    sys.exit("usage: southern-zones.py <node_modules> <uchronia/data> <geoBoundaries folder>")
MODULES, UC, GB = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = __file__.replace("southern-zones.py", "southern-zones.json")

# Countries cut from geoBoundaries, at this level.
GB_OF = {"ZAF": 3}
ONLY = {}
MOVE = []


def own(*names):
    """Provinces that are one unit each (Lesotho's, Eswatini's, Namibia's, Botswana's, and Zimbabwe's)."""
    return [[n, None] for n in names]


ZONES = {
    "ZAF": {
        "CAPETOWN": [["Western Cape", ["City of Cape Town"]]],
        "BOLAND": [["Western Cape", ["Stellenbosch", "Drakenstein", "Swartland", "Saldanha Bay", "Bergrivier"]]],
        "OVERBERG": [["Western Cape", ["Witzenberg", "Breede Valley", "Langeberg", "Theewaterskloof", "Overstrand", "Cape Agulhas", "Swellendam",
                                       "Cederberg", "Matzikama"]]],
        "GARDEN": [["Western Cape", ["Hessequa", "Mossel Bay", "George", "Knysna", "Bitou", "Oudtshoorn", "Kannaland"]]],
        "KAROO": [["Western Cape", None]],
        "KOUGA": [["Eastern Cape", ["Kouga", "Kou-Kamma", "Nelson Mandela Bay", "Dr Beyers Naude"]]],
        "ZUURVELD": [["Eastern Cape", ["Sundays River Valley", "Makana", "Ndlambe", "Blue Crane Route"]]],
        "CEDED": [["Eastern Cape", ["Ngqushwa", "Raymond Mhlaba"]]],
        "KAFFRARIA": [["Eastern Cape", ["Buffalo City", "Amahlathi", "Great Kei"]]],
        "STORMBERG": [["Eastern Cape", ["Inxuba Yethemba", "Walter Sisulu", "Enoch Mgijima"]]],
        "FINGO": [["Eastern Cape", ["Mnquma"]]],
        "GCALEKA": [["Eastern Cape", ["Mbhashe"]]],
        "THEMBU": [["Eastern Cape", ["King Sabata Dalindyebo", "Engcobo", "Intsika Yethu", "Sakhisizwe", "Emalahleni"]]],
        "PONDO": [["Eastern Cape", ["Ngquza Hill", "Port St Johns", "Nyandeni", "Mbizana", "Ntabankulu"]]],
        "EGRIQUA": [["Eastern Cape", None], ["KwaZulu-Natal", ["Greater Kokstad", "Umzimkhulu"]]],
        "ZULU": [["KwaZulu-Natal", ["Ulundi", "Mthonjaneni", "Nqutu", "Mtubatuba", "Big Five Hlabisa"]]],
        "MTHETHWA": [["KwaZulu-Natal", ["uMhlathuze", "uMlalazi", "Mfolozi", "Mandeni", "Nkandla"]]],
        "NDWANDWE": [["KwaZulu-Natal", ["Nongoma", "uPhongolo"]]],
        "NEWREP": [["KwaZulu-Natal", ["Abaqulusi", "eDumbe"]]],
        "TEMBE": [["KwaZulu-Natal", ["Jozini", "Umhlabuyalingana"]]],
        "UTRECHT": [["KwaZulu-Natal", ["Emadlangeni"]], ["Mpumalanga", ["Dr Pixley Ka Isaka Seme", "Mkhondo"]]],
        "NATAL": [["KwaZulu-Natal", None]],
        "PHILIPPOLIS": [["Free State", ["Kopanong", "Letsemeng"]]],
        "CALEDON": [["Free State", ["Mohokare", "Mantsopa", "Setsoto", "Dihlabeng", "Nketoana", "Maluti a Phofung"]]],
        "OFS": [["Free State", None]],
        "NAMAQUA": [["Northern Cape", ["Nama Khoi", "Kamiesberg", "Hantam", "Karoo Hoogland"]]],
        "GWEST": [["Northern Cape", ["Sol Plaatjie", "Dikgatlong", "Magareng", "Phokwane", "Siyancuma", "Kgatelopele", "Tsantsabane"]]],
        "TLHAPING": [["Northern Cape", ["Ga-Segonyana", "Joe Morolong", "Gamagara"]]],
        "KORANA": [["Northern Cape", ["Dawid Kruiper", "Kai Garib", "Kheis"]]],
        "UPPERKAROO": [["Northern Cape", None]],
        "STELLALAND": [["North West", ["Naledi", "Greater Taung", "Mamusa", "Kagisano/Molopo"]]],
        "GOSHEN": [["North West", ["Mafikeng", "Ratlou"]]],
        "MARICO": [["North West", ["Ramotshere Moiloa", "Ditsobotla", "Tswaing", "Kgetlengrivier", "Moses Kotane", "Rustenburg",
                                   "Local Municipality of Madibeng", "Moretele"]]],
        "POTCH": [["North West", None], ["Gauteng", None]],
        "LYDENBURG": [["Mpumalanga", ["Thaba Chweu", "Emakhazeni", "Steve Tshwete", "Chief Albert Luthuli"]]],
        "LOWVELD": [["Mpumalanga", ["Mbombela", "Bushbuckridge"]]],
        "NKOMAZI": [["Mpumalanga", ["Nkomazi"]]],
        "HIGHVELD": [["Mpumalanga", None]],
        "PEDI": [["Limpopo", ["Makhuduthamaga", "Elias Motsoaledi", "Ephraim Mogale", "Greater Tubatse/Fetakgomo"]]],
        "VENDA": [["Limpopo", ["Thulamela", "Makhado", "Musina", "Collins Chabane"]]],
        "LOVEDU": [["Limpopo", ["Greater Letaba", "Greater Tzaneen", "Greater Giyani", "Ba-Phalaborwa", "Maruleng"]]],
        "NORTHERN": [["Limpopo", None]],
    },
    "LSO": {"LESOTHO": own("Mokhotlong", "Butha-Buthe", "Leribe", "Qacha's Nek", "Thaba-Tseka", "Berea", "Maseru", "Mafeteng", "Mohale's Hoek", "Quthing")},
    "SWZ": {"ESWATINI": own("Lubombo", "Hhohho", "Manzini", "Shiselweni")},
    "NAM": {
        "OVAMBO": own("Omusati", "Oshana", "Oshikoto"),
        "OHANGWENA": own("Ohangwena"),
        "KAVANGO": own("Kavango"),
        "ZAMBEZI": own("Zambezi"),
        "KUNENE": own("Kunene"),
        "HERERO": own("Erongo", "Otjozondjupa", "Omaheke"),
        "KHOMAS": own("Khomas"),
        "HARDAP": own("Hardap"),
        "KARAS": own("Karas"),
    },
    "BWA": {
        "NGWATO": own("Central", "Selebi-Phikwe", "Sowa"),
        "KWENA": own("Kweneng"),
        "NGWAKETSE": own("Southern", "Jwaneng"),
        "KGATLA": own("Kgatleng"),
        "SOUTHEAST": own("South-East", "Gaborone", "Lobatse"),
        "TAWANA": own("North-West"),
        "KALANGA": own("North-East", "Francistown"),
        "GHANZI": own("Ghanzi"),
        "KGALAGADI": own("Kgalagadi"),
    },
    "ZWE": {
        "DANDE": own("Mashonaland Central"),
        "MASHONA": own("Mashonaland West", "Mashonaland East", "Harare"),
        "MANICA": own("Manicaland"),
        "MASVINGO": own("Masvingo"),
        "MIDLANDS": own("Midlands"),
        "MATABELE": own("Matabeleland North", "Matabeleland South", "Bulawayo"),
    },
    "MOZ": {
        "LMARQUES": [["Maputo", ["Cidade De Maputo", "Cidade Da Matola", "Marracuene", "Maputo"]]],
        "TEMBE": [["Maputo", ["Matutuine"]]],
        "RONGA": [["Maputo", None]],
        "GAZA": [["Gaza", None]],
        "INHAMBANE": [["Inhambane", ["Cidade De Inhambane", "Maxixe", "Jangamo"]]],
        "CHOPI": [["Inhambane", ["Zavala", "Inharrime", "Panda", "Homoine", "Morrumbene"]]],
        "INHAMB_N": [["Inhambane", None]],
        "SOFALA": [["Sofala", ["Buzi", "Machanga"]]],
        "SENA": [["Sofala", ["Caia", "Chemba", "Marromeu", "Cheringoma"]], ["Tete", ["Doa", "Mutarara"]]],
        "KITEVE": [["Sofala", ["Dondo", "Nhamatanda", "Chibabava", "Cidade Da Beira", "Muanza"]]],
        "GORONGOSA": [["Sofala", None]],
        "BARWE": [["Manica", ["Barue", "Macossa", "Guro", "Tambara"]]],
        "NDAU": [["Manica", ["Mossurize", "Machaze"]]],
        "MANYIKA": [["Manica", None]],
        "TETE": [["Tete", ["Cidade De Tete", "Moatize"]]],
        "CHIDIMA": [["Tete", ["Magoe", "Cahora Bassa", "Marara", "Changara", "Zumbu"]]],
        "UNDI": [["Tete", None]],
        "QUELIMANE": [["Zambezia", ["Cidade De Quelimane", "Nicoadala", "Inhassunge"]]],
        "PRAZOS": [["Zambezia", ["Chinde", "Luabo", "Mopeia", "Namacurra", "Maganja Da Costa"]]],
        "MORRUMBALA": [["Zambezia", ["Morrumbala"]]],
        "LOMWE": [["Zambezia", None]],
        "MOZISLAND": [["Nampula", ["Ilha De Moçambique", "Mossuril"]]],
        "ANGOCHE": [["Nampula", ["Angoche", "Moma", "Larde", "Liúpo", "Mogincual"]]],
        "MAKUA": [["Nampula", None], ["Cabo Delgado", ["Ancuabe", "Balama", "Chiure", "Meluco", "Montepuez", "Namuno"]]],
        "MAKONDE": [["Cabo Delgado", ["Mueda", "Muidumbe", "Nangade"]]],
        "IBO": [["Cabo Delgado", ["Quissanga"]]],
        "KERIMBA": [["Cabo Delgado", None]],
        "YAO": [["Niassa", None]],
    },
    "MDG": {
        "IMERINA": [["Antananarivo", ["1er Arrondissement", "2e Arrondissement", "3e Arrondissement", "4e Arrondissement", "5e Arrondissement",
                                      "6e Arrondissement", "Antananarivo Avaradrano", "Antananarivo Atsimondrano", "Ambohidratrimo", "Manjakandriana"]]],
        "VAKINANKARATRA": [["Antananarivo", ["Antsirabe I", "Antsirabe II", "Betafo", "Faratsiho", "Mandoto"]]],
        "BONGOLAVA": [["Antananarivo", ["Fenoarivobe", "Tsiroanomandidy"]]],
        "IMAMO": [["Antananarivo", None]],
        "BETSILEO": [["Haute Matsiatra", None], ["Amoron'i Mania", None]],
        "BEZANOZANO": [["Toamasina", ["Moramanga", "Anosibe-An'ala"]]],
        "SIHANAKA": [["Toamasina", ["Ambatondrazaka", "Amparafaravola", "Andilamena"]]],
        "SAINTEMARIE": [["Toamasina", ["Sainte Marie"]]],
        "BETSIMISARAKA": [["Toamasina", None]],
        "SAVA": [["Sava", None]],
        "NOSYBE": [["Diana", ["Nosy-Be"]]],
        "ANTAKARANA": [["Diana", None]],
        "TSIMIHETY": [["Sofia", ["Bealanana", "Mandritsara", "Befandriana Nord"]]],
        "BOINA": [["Boeny", None], ["Sofia", None], ["Betsiboka", None]],
        "AMBONGO": [["Melaky", None]],
        "MENABE": [["Menabe", None]],
        "MAHAFALY": [["Atsimo-Andrefana", ["Betioky Atsimo", "Ampanihy Ouest", "Benenitra"]]],
        "FIHERENANA": [["Atsimo-Andrefana", None]],
        "ANDROY": [["Androy", None]],
        "FORTDAUPHIN": [["Anosy", ["Taolagnaro"]]],
        "BARA": [["Anosy", ["Betroka"]], ["Ihorombe", None]],
        "ANOSY": [["Anosy", None]],
        "ANTEMORO": [["Vatovavy-Fitovinany", None]],
        "ANTAISAKA": [["Atsimo-Atsinanana", None]],
    },
}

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
        for f in json.load(open(f"{GB}/geoBoundaries-{c}-ADM{GB_OF[c]}.geojson"))["features"]:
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

# The moves, if any (see MOVE above).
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
