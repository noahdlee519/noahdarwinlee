#!/usr/bin/env python3
# The zones of tools/caribbean.mjs (Noah, 6 December 2026: "please cover the colonization of the caribbean as the next historical
# pack"; the design in docs/superpowers/specs/2026-12-06-chronia-caribbean-colonisation-design.md): the islands from the Bahamas to
# Trinidad, Bermuda, Providence Island and San Andrés, the Bay Islands, Belize, the Mosquito Coast, and the three Guianas. The zones
# are Natural Earth's first-level divisions (public domain), as the colonies of North America are drawn on its counties, with Puerto
# Rico from its municipios (Natural Earth's second-level file, ne_10m_admin_2_counties.geojson, which has them), and a few lines drawn
# by hand where no division will do: Tortuga off Haiti's Nord-Ouest, Marie-Galante off Guadeloupe, Providence Island off San Andrés,
# the Maroons' Cockpit Country and Blue Mountains in Jamaica, and the coasts of French Guiana. Writes tools/caribbean-zones.json
# (TopoJSON, one object "zones", each geometry with its zone "z", such as "CUB/BARACOA"). Made the way tools/southern-zones.py is: a
# zone is a list of parts, each part the units of a country by name (None for every unit of it that no zone before took), optionally
# within a box or ring drawn by hand; the zones take their land in order, so a later zone never takes what an earlier one took.
import json
import subprocess
import sys

from shapely.geometry import Polygon, box, mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 3:
    sys.exit("usage: caribbean-zones.py <node_modules> <folder with Natural Earth's ne_10m_admin_1_states_provinces and ne_10m_admin_2_counties>")
MODULES, NE = sys.argv[1], sys.argv[2]
OUT = __file__.replace("caribbean-zones.py", "caribbean-zones.json")

# The units in the frame, by country: every unit of a country, or only those named (the frame takes only these of France, the
# Netherlands, Venezuela, Colombia, Honduras, and Nicaragua). Puerto Rico's are its municipios.
FRAME = {
    "CUB": None, "HTI": None, "DOM": None, "JAM": None, "PRI": None, "BHS": None, "TCA": None, "CYM": None, "VIR": None, "VGB": None,
    "AIA": None, "MAF": None, "SXM": None, "BLM": None, "KNA": None, "ATG": None, "MSR": None, "DMA": None, "LCA": None, "VCT": None,
    "GRD": None, "BRB": None, "TTO": None, "ABW": None, "CUW": None, "BMU": None, "BLZ": None, "GUY": None, "SUR": None,
    "NLD": ["Bonaire", "St. Eustatius", "Saba"],
    "FRA": ["Guadeloupe", "Martinique", "Guyane française"],
    "VEN": ["Nueva Esparta"],
    "COL": ["San Andrés y Providencia"],
    "HND": ["Islas de la Bahía", "Gracias a Dios"],
    "NIC": ["Atlántico Norte", "Atlántico Sur"],
}

# Lines drawn by hand (longitude, latitude), to within a few kilometres.
# Tortuga (Île de la Tortue), the buccaneers' island off Haiti's north coast.
TORTUGA = box(-73.0, 19.97, -72.55, 20.15)
# Marie-Galante, settled from Guadeloupe in 1648.
MARIE_GALANTE = box(-61.4, 15.8, -61.1, 16.1)
# Providence Island (Old Providence and Santa Catalina), 80 km north of San Andrés.
PROVIDENCE = box(-81.5, 13.2, -81.2, 13.5)
# The Cockpit Country of the Leeward Maroons (Cudjoe's Town and Accompong), on the borders of Trelawny, St James, St Elizabeth, and
# Manchester; and the Blue and John Crow Mountains of the Windward Maroons (Nanny Town and Moore Town), in Portland and St Thomas.
COCKPIT = Polygon([(-77.9, 18.2), (-77.92, 18.38), (-77.65, 18.43), (-77.42, 18.4), (-77.4, 18.24), (-77.6, 18.13), (-77.9, 18.2)])
BLUE_MTNS = Polygon([(-76.82, 18.02), (-76.75, 18.12), (-76.5, 18.19), (-76.3, 18.13), (-76.28, 17.99), (-76.6, 17.97), (-76.82, 18.02)])
# French Guiana's coasts: Cayenne and its island, with Kourou and Roura; the western coast from Sinnamary to the Maroni; the eastern
# coast of the Approuague and the Oyapock. The rest is the interior.
GUF_CAYENNE = box(-52.8, 4.45, -52.05, 5.4)
GUF_WEST = box(-54.2, 5.0, -52.8, 6.0)
GUF_EAST = box(-52.05, 3.8, -51.0, 4.9)
# The colony of Berbice, on the Berbice, the Canje, and the lower Corentyne: Guyana's East Berbice-Corentyne north of 5.3° N.
BERBICE = box(-58.5, 5.3, -56.4, 6.6)

ZONES = [
    # Cuba: Baracoa (Velázquez's landing, 1511), the east (Bayamo, 1513), the centre (Trinidad, Sancti Spíritus, and Puerto Príncipe,
    # 1514), Havana (1515), the Guanahatabey's west, and the Isle of Pines.
    ["CUB/BARACOA", [["CUB", ["Guantánamo"]]]],
    ["CUB/ORIENTE", [["CUB", ["Santiago de Cuba", "Granma", "Holguín", "Las Tunas"]]]],
    ["CUB/CENTRO", [["CUB", ["Camagüey", "Ciego de Ávila", "Sancti Spíritus", "Villa Clara", "Cienfuegos"]]]],
    ["CUB/HAVANA", [["CUB", ["Ciudad de la Habana", "Mayabeque", "Matanzas", "Artemisa"]]]],
    ["CUB/PINAR", [["CUB", ["Pinar del Río"]]]],
    ["CUB/PINOS", [["CUB", ["Isla de la Juventud"]]]],
    # Hispaniola, Haiti: Tortuga, and the departments.
    ["HTI/TORTUGA", [["HTI", ["Nord-Ouest"], TORTUGA]]],
    ["HTI/NORDOUEST", [["HTI", ["Nord-Ouest"]]]],
    ["HTI/NORD", [["HTI", ["Nord"]]]],
    ["HTI/NORDEST", [["HTI", ["Nord-Est"]]]],
    ["HTI/ARTIBONITE", [["HTI", ["L'Artibonite"]]]],
    ["HTI/CENTRE", [["HTI", ["Centre"]]]],
    ["HTI/OUEST", [["HTI", ["Ouest"]]]],
    ["HTI/NIPPES", [["HTI", ["Nippes"]]]],
    ["HTI/SUDEST", [["HTI", ["Sud-Est"]]]],
    ["HTI/SUD", [["HTI", ["Sud"]]]],
    ["HTI/GRANDANSE", [["HTI", ["Grand'Anse"]]]],
    # Hispaniola, the Dominican Republic: the provinces in the groups of the conquest and of the devastaciones of 1605 and 1606.
    ["DOM/ISABELA", [["DOM", ["Puerto Plata"]]]],
    ["DOM/MONTECRISTI", [["DOM", ["Monte Cristi", "Dajabón", "Santiago Rodríguez"]]]],
    ["DOM/CIBAO", [["DOM", ["Santiago", "La Vega", "Espaillat", "Monseñor Nouel", "Sánchez Ramírez", "Duarte", "Hermanas", "Valverde"]]]],
    ["DOM/CIGUAYO", [["DOM", ["Samaná", "María Trinidad Sánchez"]]]],
    ["DOM/SANTODOMINGO", [["DOM", ["Distrito Nacional", "Santo Domingo", "San Cristóbal", "Peravia", "Monte Plata", "San José de Ocoa"]]]],
    ["DOM/HIGUEY", [["DOM", ["La Altagracia", "La Romana", "El Seybo", "Hato Mayor", "San Pedro de Macorís"]]]],
    ["DOM/AZUA", [["DOM", ["Azua", "San Juan", "La Estrelleta"]]]],
    ["DOM/BAHORUCO", [["DOM", ["Bahoruco", "Barahona", "Independencia", "Pedernales"]]]],
    # Jamaica: the Maroons' land, St Ann (Sevilla la Nueva, 1509), the north coast, and the rest.
    ["JAM/COCKPIT", [["JAM", None, COCKPIT]]],
    ["JAM/BLUEMTNS", [["JAM", None, BLUE_MTNS]]],
    ["JAM/STANN", [["JAM", ["Saint Ann"]]]],
    ["JAM/NORTH", [["JAM", ["Saint Mary", "Trelawny", "Saint James", "Hanover"]]]],
    ["JAM/SOUTH", [["JAM", None]]],
    # Puerto Rico: Caparra's district (1508) and the rest of the island, with Vieques and Culebra.
    ["PRI/CAPARRA", [["PRI", ["San Juan", "Guaynabo", "Cataño", "Bayamn", "Toa Baja", "Toa Alta", "Dorado", "Carolina", "Trujillo Alto"]]]],
    ["PRI/REST", [["PRI", None]]],
    # The Bahamas, and the Turks and Caicos.
    ["BHS/ELEUTHERA", [["BHS", ["Central Eleuthera", "North Eleuthera", "South Eleuthera", "Harbour Island", "Spanish Wells"]]]],
    ["BHS/NEWPROVIDENCE", [["BHS", ["New Providence"]]]],
    ["BHS/OUT", [["BHS", None]]],
    ["TCA/TCA", [["TCA", None]]],
    ["CYM/CYM", [["CYM", None]]],
    ["BMU/BMU", [["BMU", None]]],
    # The Virgin Islands.
    ["VIR/STTHOMAS", [["VIR", ["Saint Thomas"]]]],
    ["VIR/STJOHN", [["VIR", ["Saint John"]]]],
    ["VIR/STCROIX", [["VIR", ["Saint Croix"]]]],
    ["VGB/VGB", [["VGB", None]]],
    # The Leeward Islands. St Kitts as the English and French quarters of the partition of 1627: the English the middle of the island
    # from Old Road across to Cayon, the French the north end (Capesterre, with Sandy Point) and the south end (Basseterre).
    ["AIA/AIA", [["AIA", None]]],
    ["MAF/MAF", [["MAF", None]]],
    ["SXM/SXM", [["SXM", None]]],
    ["BLM/BLM", [["BLM", None]]],
    ["NLD/SABA", [["NLD", ["Saba"]]]],
    ["NLD/STATIA", [["NLD", ["St. Eustatius"]]]],
    ["KNA/ENGLISH", [["KNA", ["Saint Thomas Middle Island", "Trinity Palmetto Point", "Christ Church Nichola Town", "Saint Mary Cayon"]]]],
    ["KNA/CAPESTERRE", [["KNA", ["Saint Anne Sandy Point", "Saint Paul Capesterre", "Saint John Capesterre"]]]],
    ["KNA/BASSETERRE", [["KNA", ["Saint George Basseterre", "Saint Peter Basseterre"]]]],
    ["KNA/NEVIS", [["KNA", None]]],
    ["ATG/BARBUDA", [["ATG", ["Barbuda", "Redonda"]]]],
    ["ATG/ANTIGUA", [["ATG", None]]],
    ["MSR/MSR", [["MSR", None]]],
    ["FRA/MARIEGALANTE", [["FRA", ["Guadeloupe"], MARIE_GALANTE]]],
    ["FRA/GUADELOUPE", [["FRA", ["Guadeloupe"]]]],
    # The Windward Islands. St Vincent's windward side (Charlotte) is the Carib grant of 1773.
    ["DMA/DMA", [["DMA", None]]],
    ["FRA/MARTINIQUE", [["FRA", ["Martinique"]]]],
    ["LCA/LCA", [["LCA", None]]],
    ["VCT/WINDWARD", [["VCT", ["Charlotte"]]]],
    ["VCT/LEEWARD", [["VCT", None]]],
    ["GRD/STGEORGE", [["GRD", ["Saint George"]]]],
    ["GRD/REST", [["GRD", None]]],
    ["BRB/BRB", [["BRB", None]]],
    ["TTO/TOBAGOW", [["TTO", ["Western Tobago"]]]],
    ["TTO/TOBAGOE", [["TTO", ["Eastern Tobago"]]]],
    ["TTO/TRINIDAD", [["TTO", None]]],
    # The Dutch islands off Venezuela, and Margarita.
    ["CUW/CUW", [["CUW", None]]],
    ["ABW/ABW", [["ABW", None]]],
    ["NLD/BONAIRE", [["NLD", ["Bonaire"]]]],
    ["VEN/MARGARITA", [["VEN", None]]],
    # The western Caribbean: Providence Island and San Andrés, the Bay Islands, the Mosquito Coast, and Belize.
    ["COL/PROVIDENCE", [["COL", None, PROVIDENCE]]],
    ["COL/SANANDRES", [["COL", None]]],
    ["HND/BAYISLANDS", [["HND", ["Islas de la Bahía"]]]],
    ["HND/MOSQUITIA", [["HND", ["Gracias a Dios"]]]],
    ["NIC/NORTH", [["NIC", ["Atlántico Norte"]]]],
    ["NIC/SOUTH", [["NIC", ["Atlántico Sur"]]]],
    ["BLZ/BELIZE", [["BLZ", ["Belize"]]]],
    ["BLZ/NORTH", [["BLZ", ["Corozal", "Orange Walk"]]]],
    ["BLZ/CAYO", [["BLZ", ["Cayo"]]]],
    ["BLZ/SOUTH", [["BLZ", ["Stann Creek", "Toledo"]]]],
    # The Guianas. Guyana: Essequibo (with Pomeroon), Demerara, Berbice, and the interior; Suriname: the coast and the interior;
    # French Guiana: the coasts and the interior.
    # Natural Earth's names for Guyana's regions are shuffled (its "Mahaica-Berbice" is the 36,000 km² of East Berbice-Corentyne, its
    # "Pomeroon-Supenaam" the 47,000 km² of Cuyuni-Mazaruni, and so on), so the zones name its units by where they lie: Essequibo
    # (Pomeroon-Supenaam and Essequibo Islands-West Demerara, its "Cuyuni-Mazaruni" and "Demerara-Mahaica"), Demerara (Demerara-Mahaica
    # and Mahaica-Berbice, its "East Berbice-Corentyne" and "Essequibo Islands-West Demerara"), Berbice (East Berbice-Corentyne north of
    # 5.3° N, the Berbice, Canje, and lower Corentyne), and the interior regions.
    ["GUY/ESSEQUIBO", [["GUY", ["Cuyuni-Mazaruni", "Demerara-Mahaica"]]]],
    ["GUY/DEMERARA", [["GUY", ["East Berbice-Corentyne", "Essequibo Islands-West Demerara"]]]],
    ["GUY/BERBICE", [["GUY", ["Mahaica-Berbice"], BERBICE]]],
    ["GUY/UPPER", [["GUY", ["Upper Takutu-Upper Essequibo", "Mahaica-Berbice"]]]],
    ["GUY/BARIMA", [["GUY", ["Barima-Waini"]]]],
    ["GUY/CUYUNI", [["GUY", ["Pomeroon-Supenaam"]]]],
    ["GUY/POTARO", [["GUY", ["Potaro-Siparuni"]]]],
    ["GUY/RUPUNUNI", [["GUY", ["Upper Demerara-Berbice"]]]],
    ["SUR/WEST", [["SUR", ["Nickerie", "Coronie", "Saramacca"]]]],
    ["SUR/CORE", [["SUR", ["Paramaribo", "Wanica", "Para", "Commewijne"]]]],
    ["SUR/EAST", [["SUR", ["Marowijne"]]]],
    ["SUR/BROKOPONDO", [["SUR", ["Brokopondo"]]]],
    ["SUR/INTERIOR", [["SUR", ["Sipaliwini"]]]],
    ["FRA/CAYENNE", [["FRA", ["Guyane française"], GUF_CAYENNE]]],
    ["FRA/GUFWEST", [["FRA", ["Guyane française"], GUF_WEST]]],
    ["FRA/GUFEAST", [["FRA", ["Guyane française"], GUF_EAST]]],
    ["FRA/GUFINTERIOR", [["FRA", ["Guyane française"]]]],
]

ne1 = json.load(open(f"{NE}/ne_10m_admin_1_states_provinces.geojson"))["features"]
ne2 = json.load(open(f"{NE}/ne_10m_admin_2_counties.geojson"))["features"]
units = {}
for f in ne1:
    p = f["properties"]
    c = p["adm0_a3"]
    if c not in FRAME or c == "PRI" or not f["geometry"]:
        continue
    name = p["name"] or "?"
    if FRAME[c] is not None and name not in FRAME[c]:
        continue
    units.setdefault(c, []).append([name, shape(f["geometry"]).buffer(0)])
for f in ne2:
    p = f["properties"]
    if p["REGION"] == "PR" and f["geometry"]:
        units.setdefault("PRI", []).append([p["NAME"], shape(f["geometry"]).buffer(0)])
# Anguilla's unit with no name (a cay) goes with the island.
for c, us in units.items():
    names = [n for n, _ in us]
    dup = {n for n in names if names.count(n) > 1}
    if dup and c not in ("AIA",):
        sys.exit(c + ": units of the same name: " + ", ".join(sorted(dup)))

taken = {c: None for c in units}
features = []
for z, parts in ZONES:
    geoms = []
    for part in parts:
        c, names = part[0], part[1]
        clip = part[2] if len(part) > 2 else None
        if c not in units:
            sys.exit(z + ": no units of " + c)
        if names is not None:
            missing = [n for n in names if n not in [u for u, _ in units[c]]]
            if missing:
                sys.exit(z + ": no " + ", ".join(c + "/" + n for n in missing))
        g = unary_union([u for n, u in units[c] if names is None or n in names])
        if clip is not None:
            g = g.intersection(clip)
        if taken[c] is not None:
            g = g.difference(taken[c])
        g = g.buffer(0)
        if g.is_empty or g.area < 1e-7:
            sys.exit(z + " took nothing of " + c)
        geoms.append(g)
        taken[c] = g if taken[c] is None else taken[c].union(g).buffer(0)
    features.append({"type": "Feature", "properties": {"z": z}, "geometry": mapping(unary_union(geoms).buffer(0))})
for c, us in units.items():
    rest = unary_union([u for _, u in us]).difference(taken[c])
    if not rest.is_empty and rest.area > 1e-6:
        sys.exit(c + ": land in no zone, " + str(round(rest.area * 12300)) + " km² or so")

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
