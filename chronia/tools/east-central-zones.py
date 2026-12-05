#!/usr/bin/env python3
# The zones of tools/east-central.mjs (Noah, 5 December 2026): the Swahili coast, the Great Lakes, Tanzania's interior, the Kongo and
# Angola, the Ogooué and the Loango coast, the Congo basin, the savanna kingdoms of Katanga and Zambia, and Lake Malawi, cut from
# UCHRONIA's units as they are (Kenya's counties, Tanzania's districts, Uganda's districts, Rwanda's and Burundi's provinces, the Congo's
# territories, the Republic of the Congo's and Gabon's departments and provinces, Angola's municipalities, and Zambia's and Malawi's
# districts), so that the table meets its neighbours on UCHRONIA's lines. Writes tools/east-central-zones.json (TopoJSON, one object
# "zones", each geometry with its zone "z", such as "KEN/MOMBASA"). Made the same way as tools/guinea-zones.py: a zone is a list of
# [province, names], the names being UCHRONIA's units in the province, or None for every unit of the province that no zone before it
# took.
import json
import subprocess
import sys

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 3:
    sys.exit("usage: east-central-zones.py <node_modules> <uchronia/data>")
MODULES, UC = sys.argv[1], sys.argv[2]
OUT = __file__.replace("east-central-zones.py", "east-central-zones.json")


def own(*names):
    """Provinces that are one unit each (Uganda's districts, Rwanda's and Burundi's provinces, the two Congos' and Gabon's)."""
    return [[n, None] for n in names]


ZONES = {
    "KEN": {
        "MOMBASA": [["Coast", ["Mombasa"]]],
        "LAMU": [["Coast", ["Lamu"]]],
        "MALINDI": [["Coast", ["Kilifi"]]],
        "MIJIKENDA": [["Coast", ["Kwale"]]],
        "TAITA": [["Coast", ["Taita Taveta"]]],
        "POKOMO": [["Coast", ["Tana River"]]],
        "SOMALI": [["North Eastern", None]],
        "BORANA": [["Eastern", ["Marsabit", "Isiolo"]]],
        "MERU": [["Eastern", ["Meru", "Tharaka-Nithi", "Embu"]]],
        "KAMBA": [["Eastern", None]],
        "KIKUYU": [["Central", None], ["Nairobi", None]],
        "TURKANA": [["Rift Valley", ["Turkana"]]],
        "SAMBURU": [["Rift Valley", ["Samburu"]]],
        "MAASAI": [["Rift Valley", ["Narok", "Kajiado", "Laikipia", "Nakuru"]]],
        "KALENJIN": [["Rift Valley", None]],
        "LUO": [["Nyanza", ["Siaya", "Kisumu", "Homa Bay", "Migori"]]],
        "GUSII": [["Nyanza", None]],
        "LUHYA": [["Western", None]],
    },
    "TZA": {
        "ZANZIBAR": [["Unguja South", None], ["Unguja North", None], ["Mjini Magharibi", None]],
        "PEMBA": [["South Pemba", None], ["North Pemba", None]],
        "TANGA_C": [["Tanga", ["Tanga Urban", "Pangani", "Mkinga"]]],
        "USAMBARA": [["Tanga", ["Lushoto"]]],
        "BONDEI": [["Tanga", ["Korogwe", "Korogwe Township Authority", "Muheza"]]],
        "ZIGUA": [["Tanga", None]],
        "PWANI_C": [["Pwani", ["Bagamoyo", "Mkuranga"]], ["Dar es Salaam", None]],
        "MAFIA": [["Pwani", ["Mafia"]]],
        "ZARAMO": [["Pwani", None]],
        "KILWA": [["Lindi", ["Kilwa"]]],
        "LINDI_C": [["Lindi", ["Lindi Urban"]], ["Mtwara", ["Mtwara Urban"]]],
        "MWERA": [["Lindi", None]],
        "MAKONDE": [["Mtwara", ["Mtwara", "Newala", "Tandahimba"]]],
        "MAKUA": [["Mtwara", None]],
        "YAO": [["Ruvuma", ["Tunduru"]]],
        "SONGEA": [["Ruvuma", None]],
        "USAGARA": [["Morogoro", ["Morogoro", "Morogoro Urban", "Mvomero", "Kilosa", "Gairo"]]],
        "POGORO": [["Morogoro", None]],
        "CHAGGA": [["Kilimanjaro", ["Hai", "Moshi", "Moshi Urban", "Rombo", "Siha"]]],
        "PARE": [["Kilimanjaro", None]],
        "ARUSHA": [["Arusha", ["Arusha", "Arusha Urban", "Meru"]]],
        "IRAQW": [["Arusha", ["Karatu"]], ["Manyara", ["Mbulu", "Babati", "Babati UrbanBabati Urban", "Hanang"]]],
        "MAASAI": [["Arusha", None], ["Manyara", None]],
        "GOGO": [["Dodoma", ["Bahi", "Chamwino", "Dodoma Urban", "Kongwa", "Mpwapwa"]]],
        "RANGI": [["Dodoma", None]],
        "TURU": [["Singida", None]],
        "HEHE": [["Iringa", None]],
        "BENA": [["Njombe", None]],
        "NYAKYUSA": [["Mbeya", ["Rungwe", "Kyela", "Ileje"]]],
        "SANGU": [["Mbeya", None]],
        "FIPA": [["Rukwa", None], ["Katavi", None]],
        "URAMBO": [["Tabora", ["Urambo", "Kaliua"]]],
        "NYAMWEZI": [["Tabora", None]],
        "HA": [["Kigoma", None], ["Kagera", ["Ngara"]]],
        "KARAGWE": [["Kagera", ["Karagwe", "Kyerwa"]]],
        "HAYA": [["Kagera", None]],
        "ZINZA": [["Geita", None]],
        "SUKUMA": [["Mwanza", None], ["Simiyu", None], ["Shinyanga", None]],
        "LUO": [["Mara", ["Rorya"]]],
        "KURIA": [["Mara", None]],
    },
    "UGA": {
        "BUGANDA": own("Kampala", "Wakiso", "Mukono", "Buikwe", "Mpigi", "Luwero", "Kayunga", "Kalangala", "Buvuma", "Nakaseke"),
        "GOMBA": own("Gomba", "Butambala"),
        "SINGO": own("Mityana", "Kiboga", "Kyankwanzi"),
        "BUDDU": own("Masaka", "Kalungu", "Lwengo", "Bukomansimbi", "Rakai"),
        "BWERA": own("Mubende", "Sembabule", "Lyantonde"),
        "BUNYORO": own("Hoima", "Masindi", "Kibaale", "Buliisa", "Kiryandongo", "Nakasongola"),
        "TORO": own("Kabarole", "Kyenjojo", "Kamwenge", "Kyegegwa", "Kasese", "Bundibugyo", "Ntoroko"),
        "NKORE": own("Mbarara", "Ibanda", "Isingiro", "Bushenyi", "Sheema", "Buhweju", "Mitooma", "Rubirizi"),
        "MPORORO": own("Ntungamo", "Rukungiri", "Kanungu"),
        "KIGA": own("Kabale", "Kisoro"),
        "SOGA": own("Jinja", "Iganga", "Kamuli", "Luuka", "Buyende", "Kaliro", "Mayuge", "Bugiri", "Namutumba"),
        "LUHYA": own("Busia", "Namayingo"),
        "PADHOLA": own("Tororo", "Butaleja"),
        "GISU": own("Mbale", "Manafwa", "Bududa", "Sironko", "Bulambuli"),
        "SEBEI": own("Kapchorwa", "Kween", "Bukwo"),
        "ITESO": own("Soroti", "Serere", "Kumi", "Ngora", "Bukedea", "Pallisa", "Budaka", "Kibuku", "Katakwi", "Amuria", "Kaberamaido"),
        "KARAMOJA": own("Moroto", "Napak", "Nakapiripirit", "Amudat", "Kotido", "Kaabong", "Abim"),
        "LANGO": own("Lira", "Apac", "Oyam", "Kole", "Dokolo", "Alebtong", "Otuke", "Amolatar"),
        "ACHOLI": own("Gulu", "Amuru", "Nwoya", "Kitgum", "Lamwo", "Pader", "Agago"),
        "MADI": own("Moyo", "Adjumani"),
        "LUGBARA": own("Arua", "Maracha", "Koboko", "Yumbe"),
        "ALUR": own("Nebbi", "Zombo"),
    },
    "RWA": {
        "RWANDA": own("Kigali", "Southern"),
        "GISAKA": own("Eastern"),
        "WEST": own("Western"),
        "NORTH": own("Northern"),
    },
    "BDI": {
        "NKOMA": own("Bururi", "Makamba", "Rutana", "Mwaro", "Muramvya", "Gitega", "Kayanza", "Ngozi"),
        "BUGESERA": own("Kirundo", "Muyinga"),
        "EAST": own("Ruyigi", "Cankuzo", "Karuzi"),
        "IMBO": own("Bujumbura Rural", "Bujumbura Mairie", "Bubanza", "Cibitoke"),
    },
    "COD": {
        "KONGO": [["Kongo Central", ["Matadi", "Songololo", "Luozi", "Mbanza-Ngungu", "Madimba", "Kasangulu", "Kimvula", "Seke-Banza", "Inkisi", "Bangu"]]],
        "NGOYO": [["Kongo Central", ["Boma", "Moanda"]]],
        "YOMBE": [["Kongo Central", None]],
        "KINSHASA": [["Kinshasa", None]],
        "TEKE": [["Bandundu", ["Kwamouth", "Mushie", "Bolobo", "Yumbi"]]],
        "YAKA": [["Bandundu", ["Kasongo-Lunda", "Popokabaka", "Feshi", "Kahemba", "Kenge"]]],
        "PENDE": [["Bandundu", ["Gungu", "Kikwit", "Idiofa", "Dibaya-Lubwe", "Mangai"]]],
        "YANSI": [["Bandundu", ["Bulungu", "Masi-Manimba", "Bagata", "Bandundu"]]],
        "SAKATA": [["Bandundu", None]],
        "KUBA": [["Kasaï-Occidental", ["Mweka", "Ilebo", "Dekese"]]],
        "CHOKWE_N": [["Kasaï-Occidental", ["Tshikapa", "Kamonia"]]],
        "LULUA": [["Kasaï-Occidental", None]],
        "SONGYE": [["Kasaï-Oriental", ["Kabinda", "Lubao"]]],
        "TETELA": [["Kasaï-Oriental", ["Lusambo", "Lubefu", "Katako-Kombe", "Lodja", "Kole", "Lomela", "Bena-Dibele", "Tshumbe"]]],
        "LUBA_K": [["Kasaï-Oriental", None]],
        "LUBA": [["Katanga", ["Kabongo", "Malemba-Nkulu", "Kamina", "Bukama", "Kaniama"]]],
        "LUBA_N": [["Katanga", ["Kongolo", "Kabalo", "Manono", "Mitwaba"]]],
        "LUBA_E": [["Katanga", ["Kalemie", "Nyunzu", "Moba", "Kaoze"]]],
        "LUNDA": [["Katanga", ["Kapanga", "Sandoa", "Kasaji", "Dilolo"]]],
        "LUNDA_E": [["Katanga", ["Kolwezi", "Mutshatsha"]]],
        "KAZEMBE": [["Katanga", ["Kasenga", "Pweto"]]],
        "YEKE": [["Katanga", None]],
        "KUSU": [["Maniema", ["Kasongo", "Kibombo", "Kindu", "Kailo"]]],
        "LEGA_M": [["Maniema", None]],
        "NANDE": [["North Kivu", ["Beni", "Butembo", "Lubero", "Oïcha"]]],
        "NYANGA": [["North Kivu", ["Walikale"]]],
        "HUNDE": [["North Kivu", None]],
        "KABARE": [["South Kivu", ["Kabare", "Bukavu", "Kalehe", "Idjwi"]]],
        "SHI": [["South Kivu", ["Walungu"]]],
        "BEMBE": [["South Kivu", ["Uvira", "Fizi", "Baraka"]]],
        "LEGA": [["South Kivu", None]],
        "LOKELE": [["Orientale", ["Isangi", "Yangambi", "Basoko", "Yahuma", "Opala"]]],
        "KOMO": [["Orientale", ["Kisangani", "Ubundu", "Bafwasende", "Banalia"]]],
        "MANGBETU": [["Orientale", ["Rungu", "Niangara", "Isiro", "Wamba", "Watsa", "Poko"]]],
        "ZANDE": [["Orientale", ["Ango", "Bondo", "Dungu", "Faradje"]]],
        "BOA": [["Orientale", ["Buta", "Aketi", "Bambesa", "Dingila"]]],
        "ALUR": [["Orientale", ["Mahagi"]]],
        "LUGBARA": [["Orientale", ["Aru", "Ariwara", "Ingbokolo", "Aba"]]],
        "LENDU": [["Orientale", ["Djugu", "Bunia", "Mongwalu"]]],
        "MBUTI": [["Orientale", None]],
        "NGBAKA": [["Équateur", ["Gemena", "Libenge", "Zongo", "Budjala", "Kungu", "Bomongo", "Bosobolo"]]],
        "NGBANDI": [["Équateur", ["Gbadolite", "Mobayi-Mbongo", "Yakoma", "Businga"]]],
        "NGOMBE": [["Équateur", ["Bumba", "Lisala", "Bongandanga", "Makanza", "Bolomba", "Basankusu", "Djolu"]]],
        "MONGO": [["Équateur", None]],
    },
    "COG": {
        "LOANGO": own("Kouilou", "Pointe-Noire"),
        "KONGO_P": own("Niari", "Bouenza"),
        "TEKE_W": own("Lékoumou"),
        "BRAZZAVILLE": own("Brazzaville"),
        "TIO": own("Pool", "Plateaux"),
        "MBOCHI": own("Cuvette"),
        "KOTA": own("Cuvette-Ouest"),
        "AKA": own("Sangha", "Likouala"),
    },
    "GAB": {
        "ESTUAIRE": own("Estuaire"),
        "ORUNGU": own("Ogooué-Maritime"),
        "MYENE": own("Moyen-Ogooué"),
        "PUNU": own("Ngounié", "Nyanga"),
        "NZEBI": own("Ogooué-Lolo"),
        "TEKE": own("Haut-Ogooué"),
        "FANG": own("Woleu-Ntem", "Ogooué-Ivindo"),
    },
    "AGO": {
        "NGOYO": [["Cabinda", ["Cabinda"]]],
        "KAKONGO": [["Cabinda", ["Cacongo (Landana)"]]],
        "YOMBE": [["Cabinda", None]],
        "SOYO": [["Zaire", ["Soyo"]]],
        "KONGO": [["Zaire", None], ["Uíge", None]],
        "AMBRIZ": [["Bengo", ["Ambriz"]]],
        "DEMBOS": [["Bengo", ["Nambuangongo"]], ["Cuanza Norte", ["Dembos-Quibaxe", "Bula-Atumba", "Pango-Aluquem"]]],
        "KISAMA": [["Bengo", ["Quissama"]]],
        "BENGO": [["Bengo", None]],
        "LUANDA": [["Luanda", None]],
        "MASSANGANO": [["Cuanza Norte", ["Cambambe"]]],
        "AMBACA": [["Cuanza Norte", None]],
        "PUNGO": [["Malanje", ["Cacuso", "Malanje"]]],
        "MATAMBA": [["Malanje", ["Calandula", "Cunda-dia-Baze", "Marimba", "Massango"]]],
        "KASANJE": [["Malanje", ["Cahombo", "Kiuaba-N'Zoji", "Quela"]]],
        "SONGO": [["Malanje", None]],
        "LIBOLO": [["Cuanza Sul", ["Libolo (Calulo)", "Quibala", "Mussende"]]],
        "SELES": [["Cuanza Sul", None]],
        "BENGUELA": [["Benguela", ["Benguela", "Lobito", "Baia Farta"]]],
        "OVIMBUNDU": [["Benguela", None]],
        "BAILUNDO": [["Huambo", ["Bailundo", "Londuimbale", "Mungo", "Catchiungo"]]],
        "WAMBU": [["Huambo", None]],
        "VIYE": [["Bié", None]],
        "NYANEKA": [["Huíla", None]],
        "MOCAMEDES": [["Namibe", ["Namibe", "Tombwa"]]],
        "HERERO": [["Namibe", None]],
        "KWANYAMA": [["Cunene", ["Cuanhama", "Namacunde"]]],
        "OVAMBO": [["Cunene", None]],
        "KAVANGO": [["Cuando Cubango", ["Cuangar", "Calai", "Dirico"]]],
        "NGANGELA": [["Cuando Cubango", None]],
        "LUVALE": [["Moxico", ["Alto Zambeze", "Luau", "Luacano", "Cameia (Lumeje)"]]],
        "MBUNDA": [["Moxico", ["Bundas", "Luchazes"]]],
        "CHOKWE": [["Moxico", None], ["Lunda Sul", None]],
        "LUNDA_W": [["Lunda Norte", None]],
    },
    "ZMB": {
        "KAZEMBE": [["Luapula", ["Kawambwa", "Mwansabombwe", "Mwense", "Nchelenge", "Chiengi", "Chipili"]]],
        "BISA": [["Luapula", None], ["Muchinga", ["Mpika", "Lavushimanda"]]],
        "BEMBA": [["Northern", ["Kasama", "Lunte"]], ["Muchinga", ["Mungwi"]]],
        "BEMBA_W": [["Northern", ["Luwingu", "Lupososhi", "Mporokoso", "Chilubi"]], ["Muchinga", ["Chinsali", "Shiwang'Andu", "Kanchibiya"]]],
        "TABWA": [["Northern", ["Kaputa", "Nsama"]]],
        "LUNGU": [["Northern", None]],
        "NAMWANGA": [["Muchinga", ["Isoka", "Nakonde", "Mafinga"]]],
        "TUMBUKA": [["Muchinga", None], ["Eastern", ["Lundazi", "Chasefu", "Lumezi"]]],
        "UNDI": [["Eastern", ["Katete", "Chadiza", "Vubwi"]]],
        "CHIPATA": [["Eastern", ["Chipata", "Chipangali", "Kasenengwa"]]],
        "KUNDA": [["Eastern", ["Mambwe"]]],
        "NSENGA": [["Eastern", None]],
        "LAMBA": [["Copperbelt", None]],
        "LALA": [["Central", ["Mkushi", "Serenje", "Luano", "Chitambo"]]],
        "LENJE": [["Central", None]],
        "SOLI": [["Lusaka", None]],
        "ILA": [["Southern", ["Namwala", "Itezhi-Tezhi"]]],
        "TONGA": [["Southern", None]],
        "BULOZI": [["Western", ["Mongu", "Limulunga", "Kalabo", "Senanga", "Nalolo", "Lukulu", "Mitete", "Sikongo"]]],
        "SESHEKE": [["Western", ["Sesheke", "Mwandi", "Sioma", "Mulobezi", "Shangombo"]]],
        "NKOYA": [["Western", None]],
        "LUNDA_S": [["Northwestern", ["Mwinilunga", "Ikelenge"]]],
        "LUVALE": [["Northwestern", ["Zambezi", "Chavuma", "Kabompo", "Manyinga"]]],
        "KAONDE": [["Northwestern", None]],
    },
    "MWI": {
        "NGONDE": [["Chitipa", None]],
        "RUMPHI": [["Rumphi", None]],
        "MZIMBA": [["Mzimba", None]],
        "TONGA": [["Nkhata Bay", None], ["Likoma", None]],
        "NKHOTAKOTA": [["Nkhotakota", None]],
        "KASUNGU": [["Kasungu", None], ["Mchinji", None], ["Ntchisi", None], ["Dowa", None], ["Lilongwe", None]],
        "MANKHAMBA": [["Dedza", None], ["Salima", None]],
        "NTCHEU": [["Ntcheu", None]],
        "LUNDU": [["Chikwawa", None], ["Nsanje", None]],
        "MANGOCHI": [["Mangochi", None], ["Machinga", None], ["Balaka", None]],
        "SHIRE": [["Blantyre", None], ["Zomba", None], ["Chiradzulu", None], ["Thyolo", None], ["Mulanje", None], ["Phalombe", None],
                  ["Mwanza", None], ["Neno", None]],
    },
}
ONLY = {}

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
t = simp.simplify(t, 3e-7);
fs.writeFileSync(out, JSON.stringify(t));
""", MODULES, geo, OUT], check=True)
subprocess.run(["rm", "-f", geo], check=True)
print(OUT, len(features), "zones")
