#!/usr/bin/env python3
# The zones of the Southern Cone's frontier (tools/southern-cone.mjs), cut from UCHRONIA's units: Argentina's departments and
# partidos and Chile's provinces. A zone is the land that passed from its people to a republic on one day.
#   python3 chronia/tools/southern-cone-zones.py <node_modules> <uchronia/data>
# Three kinds of rule, read in order, and a unit goes to the first that takes it:
#   - "names": units named in a province;
#   - "ring": the units of a province whose inner point lies inside a ring of [lon, lat] (the frontier lines of Buenos Aires);
#   - "cut": the part of a province's units inside a ring (Chile's provinces are too large for the lines of the Araucanía).
# Units no rule takes are outside the table, and keep the sources' shapes.
import json
import subprocess
import sys

from shapely.geometry import Point, Polygon, mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 3:
    sys.exit("usage: southern-cone-zones.py <node_modules> <uchronia/data>")
MODULES, UC = sys.argv[1], sys.argv[2]
OUT = __file__.replace("southern-cone-zones.py", "southern-cone-zones.json")

# The frontier lines of the Pampas, [lon, lat], each through the forts and towns that made it.
# L0, the line of 1779 to 1781 on the Salado: the coast of Samborombón, Chascomús, Ranchos, Monte, Lobos, Navarro, the Guardia de
# Luján (Mercedes), Areco, Salto, Rojas, Melincué.
L0 = [(-57.3, -35.95), (-58.01, -35.57), (-58.32, -35.52), (-58.81, -35.44), (-59.09, -35.19), (-59.28, -35.0), (-59.43, -34.65), (-59.82, -34.38), (-60.25, -34.29), (-60.73, -34.2), (-61.45, -33.66)]
# L1, the line of 1828: the mouth of the Quequén Grande, Tandil (1823), Azul (1832), Tapalqué (1831), 25 de Mayo (1828), Bragado,
# Junín (1827), Melincué.
L1 = [(-58.75, -38.6), (-59.13, -37.32), (-59.86, -36.78), (-60.02, -36.35), (-60.17, -35.43), (-60.49, -35.12), (-60.95, -34.59), (-61.45, -33.66)]
# L2, the line of 1869: Bahía Blanca, Sauce Corto, Lavalle Sur, San Carlos (Bolívar), General Paz, General Lavalle (Ancaló), Gainza.
L2 = [(-62.27, -38.72), (-61.93, -37.46), (-61.7, -36.8), (-61.11, -36.23), (-61.36, -35.62), (-61.9, -34.76), (-62.7, -34.27)]
# L3, Alsina's line of 1876: Fuerte Argentino, Puán, Carhué, Guaminí, Trenque Lauquen, Italó.
L3 = [(-62.55, -38.45), (-62.77, -37.54), (-62.76, -37.18), (-62.42, -37.03), (-62.73, -35.97), (-63.78, -34.79)]
SALADO = L0 + L1[::-1] + [(-58.75, -39.0), (-57.0, -38.6), (-56.3, -36.6), (-56.8, -35.95)]
R1869 = L1 + L2[::-1] + [(-62.27, -39.3), (-58.75, -39.3)]
R1876 = L2 + [(-63.78, -34.79)] + L3[::-1][1:] + [(-62.55, -38.9), (-62.27, -38.9)]

# The lines of the Araucanía, west to east, and the rings south of each (to 41° S; the rules name the provinces they cut).
BIOBIO = [(-73.6, -36.8), (-73.15, -36.82), (-72.95, -37.02), (-72.72, -37.27), (-72.67, -37.5), (-72.35, -37.67), (-72.0, -37.67), (-71.6, -37.87), (-71.2, -38.1), (-70.6, -38.1)]
MALLECO = [(-73.8, -37.75), (-72.7, -37.82), (-72.43, -37.97), (-72.0, -38.07), (-70.6, -38.15)]            # Angol, Collipulli, Curaco
TRAIGUEN = [(-73.8, -38.2), (-72.9, -38.17), (-72.67, -38.25), (-72.3, -38.3), (-70.6, -38.4)]              # Lumaco, Traiguén
CAUTIN = [(-73.8, -38.78), (-72.95, -38.72), (-72.6, -38.74), (-72.4, -38.55), (-71.9, -38.45), (-70.6, -38.5)]  # Carahue, Temuco, Lautaro
south_of = lambda line: line + [(-70.6, -41.0), (-73.8, -41.0)]
north_of = lambda line: line + [(-70.6, -36.0), (-73.8, -36.0)]
between = lambda north, south: north + south[::-1]

BA_FORTS = ["Rojas", "Carmen de Areco", "Mercedes", "Navarro", "Lobos", "Monte", "Chascomús", "Lezama"]   # the line of the Salado itself: outside the table
RULES = [
    # Buenos Aires. The towns of each line go with the land the line closed.
    ("BA/PATAGONES", "ARG", [("Buenos Aires", {"names": ["Patagones"]}), ("Río Negro", {"names": ["Adolfo Alsina"]})]),
    ("BA/BAHIA", "ARG", [("Buenos Aires", {"names": ["Bahía Blanca", "Coronel de Marina L. Rosales"]})]),
    ("BA/SALADO", "ARG", [("Buenos Aires", {"names": ["Tandil", "Junín", "25 de Mayo", "Tapalqué", "Bragado"]}), ("Buenos Aires", {"ring": SALADO, "but": BA_FORTS})]),
    ("BA/1876", "ARG", [("Buenos Aires", {"names": ["Adolfo Alsina", "Puán"]}), ("Buenos Aires", {"ring": R1876})]),
    ("BA/1869", "ARG", [("Buenos Aires", {"ring": R1869})]),
    ("BA/1879", "ARG", [("Buenos Aires", {"names": ["Pellegrini", "Rivadavia", "Salliqueló", "Tres Lomas", "Villarino"]})]),
    # The interior's frontier: south of the Río Cuarto and of Melincué to the Río Quinto (1869), and beyond it (1879).
    ("INT/1869", "ARG", [("Santa Fe", {"names": ["General López"]}), ("Córdoba", {"names": ["Juárez Celman", "Presidente Roque Sáenz Peña"]}), ("San Luis", {"names": ["General Pedernera"]})]),
    ("INT/1879", "ARG", [("Córdoba", {"names": ["General Roca"]}), ("San Luis", {"names": ["Gobernador Dupuy"]}), ("Mendoza", {"names": ["General Alvear"]})]),
    ("PAMPA/N", "ARG", [("La Pampa", {"names": ["Chapaleufú", "Rancul", "Realicó", "Trenel", "Maracó", "Quemú Quemú", "Conhelo", "Toay", "Capital", "Loventué", "Catriló", "Chalileo", "Chical Có"]})]),
    ("PAMPA/S", "ARG", [("La Pampa", {"names": ["Atreuco", "Guatraché", "Hucal", "Caleu Caleu", "Utracán", "Lihuel Calel", "Curacó", "Limay Mahuida", "Puelén"]})]),
    ("CUYO/S", "ARG", [("Mendoza", {"names": ["Malargüe"]}), ("Neuquén", {"names": ["Minas", "Chos Malal", "Pehuenches", "Ñorquín", "Anelo", "Confluencia"]})]),
    ("RN/N", "ARG", [("Río Negro", {"names": ["General Roca", "Avellaneda", "Pichi Mahuída", "Conesa"]})]),
    ("MANZANAS", "ARG", [("Neuquén", {"names": ["Loncopué", "Picunches", "Zapala", "Aluminé", "Picún Leufú", "Catan Lil", "Huiliches", "Collón Curá", "Lacar", "Los Lagos"]}),
                         ("Río Negro", {"names": ["Pilnaniyeu", "Bariloche", "Ñorquinco"]}), ("Chubut", {"names": ["Cushamen", "Futaleufú"]})]),
    ("RN/S", "ARG", [("Río Negro", {"names": ["El Cuy", "Valcheta", "9 de Julio", "25 de Mayo", "San Antonio"]}), ("Chubut", {"names": ["Gastre", "Telsen"]})]),
    ("CHUBUT/COLONY", "ARG", [("Chubut", {"names": ["Rawson", "Gaiman", "Biedma"]})]),
    ("CHUBUT/N", "ARG", [("Chubut", {"names": ["Languiñeo", "Martires", "Paso de los Indios", "Florentino Ameghino"]})]),
    ("CHUBUT/S", "ARG", [("Chubut", {"names": ["Tehuelches", "Río Senguer", "Sarmiento", "Escalante"]})]),
    ("SANTACRUZ/PORT", "ARG", [("Santa Cruz", {"names": ["Corpen Aike"]})]),
    ("SANTACRUZ", "ARG", [("Santa Cruz", {"names": ["Lago Buenos Aires", "Deseado", "Río Chico", "Magallanes", "Lago Argentino", "Güer Aike"]})]),
    ("TDF/USHUAIA", "ARG", [("Tierra del Fuego", {"names": ["Ushuaia"]})]),
    ("TDF/N", "ARG", [("Tierra del Fuego", {"names": ["Río Grande"]})]),
    # The Chaco.
    ("CHACO/RIVER", "ARG", [("Chaco", {"names": ["San Fernando", "1ro. de Mayo", "Bermejo", "Libertad", "General Donovan"]})]),
    ("CHACO/E", "ARG", [("Chaco", {"names": ["Libertador General San Martín", "Sargento Cabral", "Presidencia de la Plaza", "25 de Mayo", "Quitilipi", "Maipú", "Comandante Fernández", "Tapenagá", "San Lorenzo", "Independencia"]})]),
    ("CHACO/SW", "ARG", [("Chaco", {"names": ["General Belgrano", "9 de Julio", "Chacabuco", "12 de Octubre", "O'Higgins", "2 de Abril", "Mayor Luis J. Fontana", "Fray Justo Santa María de Oro"]})]),
    ("CHACO/NW", "ARG", [("Chaco", {"names": ["General Güemes", "Almirante Brown"]})]),
    ("FORMOSA/RIVER", "ARG", [("Formosa", {"names": ["Formosa", "Laishi", "Pilcomayo"]})]),
    ("FORMOSA/E", "ARG", [("Formosa", {"names": ["Pilagás", "Pirane", "Patiño"]})]),
    ("FORMOSA/W", "ARG", [("Formosa", {"names": ["Bermejo", "Matacos", "Ramón Lista"]})]),
    ("SANTAFE/COAST", "ARG", [("Santa Fe", {"names": ["General Obligado"]})]),
    ("SANTAFE/N", "ARG", [("Santa Fe", {"names": ["Vera", "9 de Julio"]})]),
    # Chile: the Araucanía by its lines, and the far south.
    ("CHL/ARAUCO", "CHL", [("Biobío", {"names": ["Arauco"]})]),
    ("CHL/BIOBIO", "CHL", [("Biobío", {"cut": south_of(BIOBIO), "of": ["Bío-Bío"]})]),
    ("CHL/MALLECO_N", "CHL", [("Araucanía", {"cut": north_of(MALLECO), "of": ["Malleco"]})]),
    ("CHL/MALLECO_M", "CHL", [("Araucanía", {"cut": between(MALLECO, TRAIGUEN), "of": ["Malleco"]})]),
    ("CHL/CAUTIN_S", "CHL", [("Araucanía", {"cut": south_of(CAUTIN), "of": ["Cautín"]})]),
    ("CHL/CAUTIN_N", "CHL", [("Araucanía", {"names": ["Malleco", "Cautín"]})]),   # what the cuts above leave of the two provinces
    ("CHL/AYSEN_E", "CHL", [("Aysén", {"names": ["Coyhaique", "General Carrera"]})]),
    ("CHL/AYSEN_W", "CHL", [("Aysén", {"names": ["Aysén"]})]),
    ("CHL/CHANNELS", "CHL", [("Aysén", {"names": ["Capitán Prat"]}), ("Magellan and the Chilean Antarctic", {"names": ["Última Esperanza"]})]),
    ("CHL/MAGALLANES", "CHL", [("Magellan and the Chilean Antarctic", {"names": ["Magallanes"]})]),
    ("CHL/TDF", "CHL", [("Magellan and the Chilean Antarctic", {"names": ["Tierra del Fuego"]})]),
    ("CHL/CAPE", "CHL", [("Magellan and the Chilean Antarctic", {"names": ["Antártica Chilena"]})]),
]

units = json.loads(subprocess.run(["node", "-e", """
const [mods, uc] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(uc + "/units.json");
const P = t.provinces, out = [];
t.objects.units.geometries.forEach((g) => { const p = P[g.properties.p]; if (["ARG", "CHL"].includes(p.c)) out.push({ c: p.c, n: p.n, u: g.properties.n, g: c.feature(t, g).geometry }); });
process.stdout.write(JSON.stringify(out));
""", MODULES, UC], capture_output=True, text=True, check=True).stdout)
for u in units:
    u["s"] = shape(u["g"]).buffer(0)
    u["p"] = u["s"].representative_point()
    u["left"] = u["s"]      # what no rule has taken yet (a cut takes part of a unit)
    u["whole"] = None       # the zone that took the unit whole

features, problems = [], []
for zone, country, parts in RULES:
    geoms = []
    for prov, rule in parts:
        mine = [u for u in units if u["c"] == country and u["n"] == prov]
        if not mine:
            problems.append(zone + ": no province " + prov)
            continue
        if "cut" in rule:
            ring = Polygon(rule["cut"]).buffer(0)
            for name in rule["of"]:
                hit = [u for u in mine if u["u"] == name]
                if not hit:
                    problems.append(zone + ": no unit " + prov + "/" + name)
                for u in hit:
                    piece = u["left"].intersection(ring).buffer(0)
                    if piece.is_empty:
                        problems.append(zone + ": the cut takes nothing of " + name)
                        continue
                    geoms.append(piece)
                    u["left"] = u["left"].difference(ring).buffer(0)
            continue
        if "names" in rule:
            for name in rule["names"]:
                hit = [u for u in mine if u["u"] == name]
                if not hit:
                    problems.append(zone + ": no unit " + prov + "/" + name)
                for u in hit:
                    if u["whole"]:
                        problems.append(zone + ": " + prov + "/" + name + " is already in " + u["whole"])
                        continue
                    if u["left"].is_empty:
                        continue
                    geoms.append(u["left"])
                    u["whole"], u["left"] = zone, Polygon()
            continue
        ring = Polygon(rule["ring"])
        for u in mine:
            if u["whole"] or u["u"] in rule.get("but", []) or not ring.contains(u["p"]):
                continue
            geoms.append(u["left"])
            u["whole"], u["left"] = zone, Polygon()
    if not geoms:
        problems.append(zone + " is empty")
        continue
    # Slivers a cut leaves (under 1 km² or so) are dropped.
    g = unary_union(geoms).buffer(0)
    polys = [p for p in getattr(g, "geoms", [g]) if p.area > 1e-4]
    features.append({"type": "Feature", "properties": {"z": zone}, "geometry": mapping(unary_union(polys))})
if problems:
    sys.exit("\n".join(problems))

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
