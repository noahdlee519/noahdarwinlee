#!/usr/bin/env python3
# South America's frontier after 1748 (tools/south-america.mjs), cut from UCHRONIA's units: the districts of today that a colony
# or a republic first sat on between 1749 and 1885, each with its year, and the districts that stand for Portugal's inland camps
# before then (the outposts).
#   python3 chronia/tools/south-america-zones.py <node_modules> <uchronia/data> <ne_10m_rivers_lake_centerlines.geojson>
# The map's sources draw what the colonies held until 1748; from 1749 they draw every colony and republic to the limits it claimed.
# This file is the land between the two: a unit named here passed from its peoples to the state in its year, and a unit not named
# stayed the peoples' to the end of 1885. A year is that of the first town, fort, mission under the Crown, military colony, or
# district seat on the unit's land, counted from the first 1 July it was in being (a year alone from the next 1 January). 1749
# stands for land held before the seam that the sources' shape of 1748 leaves out (the mines of Goiás, the ranches of the sertão,
# the missions of Mojos and Chiquitos).
#
# In the Amazon basin a unit is far larger than what was held, so only the land within RIVER_KM of its great rivers is taken
# (RIVERINE): the forts, towns, and rubber posts stood on the rivers, and the forest between them was no one's but its peoples'.
#
# The years are the editors', written from general knowledge but for the few LEDGER.md cites; all of them want a second reading.
import json
import math
import subprocess
import sys

from shapely.geometry import Polygon, mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 4:
    sys.exit("usage: south-america-zones.py <node_modules> <uchronia/data> <ne_10m_rivers_lake_centerlines.geojson>")
MODULES, UC, RIVERS = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = __file__.replace("south-america-zones.py", "south-america-zones.json")
RIVER_KM = 50
PLACE_KM = 12
SEAM = 1749

# (country, province): { unit: year }. A unit of the province not named here is not a zone.
YEARS = {
    # Brazil. Goiás: the mines of 1726 to 1746 (Vila Boa, Meia Ponte, Santa Cruz, Crixás, Pilar, Traíras, Cavalcante, Santa Luzia) and
    # the captaincy of 1748, whose first governor took office in November 1749; the south and the west later, by the roads to São
    # Paulo and Cuiabá and the ranches of the 1830s and 1840s.
    ("BRA", "Goiás"): {"Goiás – Itapuranga": 1749, "Anápolis": 1749, "Goiânia": 1749, "Luziânia": 1749, "Águas Lindas de Goiás": 1749, "Uruaçu – Niquelândia": 1749,
                       "Posse-Campos Belos": 1749, "Flores de Goiás": 1749, "Ceres – Rialma – Goianésia": 1749, "Pires do Rio": 1749, "Porangatu": 1749,
                       "Inhumas – Itaberaí – Anicuns": 1770, "Catalão": 1810, "Itumbiara": 1830, "Piracanjuba": 1833, "Caldas Novas-Morrinhos": 1845,
                       "Rio Verde": 1848, "Palmeiras de Goiás": 1850, "Quirinópolis": 1850, "São Luís de Montes Belos": 1860, "Iporá": 1860, "Jataí-Mineiros": 1864},
    ("BRA", "Federal"): {"Federal": 1749},
    # The north of Goiás (today's Tocantins): the mines of Natividade (1734), Porto Real (1738), Arraias, and Conceição; the Tocantins
    # below them from the missions and presidios of the nineteenth century (Boa Vista 1825, Pedro Afonso 1847, São Vicente 1868).
    ("BRA", "Tocantins"): {"Porto Nacional": 1749, "Dianópolis": 1749, "Palmas": 1749, "Tocantinópolis": 1825, "Miracema do Tocantins": 1850, "Guaraí": 1850,
                           "Araguatins": 1868, "Araguaína": 1876},
    # Mato Grosso: Cuiabá (1727) and the captaincy of 1748; Vila Bela on the Guaporé (19 March 1752); Vila Maria (Cáceres, 1778);
    # Diamantino (1805). South: the fort of Coimbra (13 September 1775, so 1776) and Albuquerque, today's Corumbá (21 September 1778),
    # in one district; the presidio of Miranda (1797), Sant'Anna do Paranaíba (1836), the
    # military colony on the Taquari at Coxim (1862), the ranchers' village of Campo Grande on the Vacaria plateau (1875).
    ("BRA", "Mato Grosso"): {"Cuiabá": 1749, "Pontes e Lacerda – Comodoro": 1752, "Cáceres": 1778, "Mirassol D'oeste": 1778, "Diamantino": 1805},
    ("BRA", "Mato Grosso do Sul"): {"Corumbá": 1776, "Aquidauana – Anastácio": 1797, "Paranaíba – Chapadão do Sul – Cassilândia": 1836, "Coxim": 1862,
                                   "Campo Grande": 1875},
    # Minas Gerais west of the São Francisco: Paracatu (gold, 1744) and the river's ranches (1749 here); Araxá (1791); the Triângulo,
    # which was Goiás's until 1816 (Patrocínio 1772,
    # Uberaba 1811, Patos 1826, Uberlândia 1835, Ituiutaba 1839, Monte Carmelo 1840, Frutal 1850, Iturama 1870).
    ("BRA", "Minas Gerais"): {"Unaí": 1749, "Januária": 1749, "São Francisco": 1749, "Pirapora": 1749, "Patrocínio": 1772, "Araxá": 1791, "Uberaba": 1811, "Patos de Minas": 1826, "Uberlândia": 1835, "Ituiutaba": 1839, "Monte Carmelo": 1840,
                              "Frutal": 1850, "Iturama": 1870},
    # São Paulo's west: Araraquara (1805), Franca's country (1815), São José do Rio Preto (1852), Barretos (1854), Piraju (1862),
    # Santa Cruz do Rio Pardo (1872), Campos Novos (1876), Bauru (1880). West of them the Kaingang held the land until after 1905.
    ("BRA", "São Paulo"): {"Araraquara": 1805, "Ituverava": 1815, "São Joaquim da Barra – Orlândia": 1815, "São José do Rio Preto": 1852, "Barretos": 1854, "Piraju": 1862,
                           "Ourinhos": 1872, "Assis": 1876, "Bauru": 1880,
                           "Ribeirão Preto": 1856, "Avaré": 1861},
    # Paraná's plateau: the Campos Gerais's ranches on the drovers' road (1749 here), Guarapuava (the fort of 1810, the parish of 1819), Palmas (1839), Porto União (1842), Tibagi (1846), Tomazina (1867).
    ("BRA", "Paraná"): {"Ponta Grossa": 1749, "Guarapuava": 1819, "Pato Branco": 1839, "União da Vitória": 1842, "Telêmaco Borba": 1846, "Santo Antônio da Platina": 1867},
    ("BRA", "Santa Catarina"): {"Lages": 1766, "Curitibanos": 1800, "Mafra": 1829, "Chapecó": 1882, "Xanxerê": 1882},
    # Rio Grande do Sul: the Jacuí from Rio Pardo's fort (1752) and Triunfo (1754); the tropeiros' Vacaria (1770); Cachoeira (1779),
    # Santa Maria (1797); São Gabriel (Spain's of 1800) and the Seven Missions and their country, taken from Spain in 1801; the Campanha (Bagé 1811,
    # Alegrete 1817, Livramento 1823); the plateau (Cruz Alta 1821, Passo Fundo 1827, Soledade 1833, Lagoa Vermelha 1845, Palmeira
    # 1874); the German colonies of the Taquari (1855) and the Italian ones of the Serra (1875, 1882, 1884); the jerked-beef works
    # of Pelotas (1780) and the Camaquã (1815).
    ("BRA", "Rio Grande do Sul"): {"Santa Cruz do Sul": 1752, "Charqueadas – Triunfo – São Jerônimo": 1754, "Montenegro": 1760, "Vacaria": 1770, "Cachoeira do Sul": 1779, "Pelotas": 1780,
                                   "Santa Maria": 1797, "São Gabriel – Caçapava do Sul": 1801, "Santiago": 1801, "São Borja": 1801, "São Luiz Gonzaga": 1801, "Santo Ângelo": 1801,
                                   "Bagé": 1811, "Camaquã": 1815, "Uruguaiana": 1817, "Cruz Alta": 1821, "Santana do Livramento": 1823, "Passo Fundo": 1827, "Carazinho": 1827, "Soledade": 1833,
                                   "Lagoa Vermelha": 1845, "Lajeado": 1855, "Palmeira das Missões": 1874, "Bento Gonçalves": 1875, "Caxias do Sul": 1875, "Encantado": 1882, "Nova Prata – Guaporé": 1884},
    # The sertão beyond the São Francisco and the Parnaíba: ranches from the 1670s (1749 here); Pastos Bons (1764); the Pimenteira
    # wars' end (1810); Barreiras's country (1825); Riachão and Barra do Corda (1835); Imperatriz (1852).
    ("BRA", "Bahia"): {"Santa Maria da Vitoria": 1749, "Xique-Xique – Barra": 1749, "Juazeiro": 1749, "Barreiras": 1825},
    ("BRA", "Piauí"): {"Corrente": 1749, "Bom Jesus": 1749, "Floriano": 1749, "São Raimundo Nonato": 1810, "Canto do Buriti": 1810, "Uruçuí": 1810},
    ("BRA", "Maranhão"): {"São João dos Patos": 1764, "Colinas": 1764, "Balsas": 1835, "Barra do Corda": 1835, "Imperatriz": 1852},
    # The Amazon, along the rivers only (RIVERINE): the Directorate's towns of 1758 and 1759 (Almeirim, Serpa, Alvelos, Ega) and the
    # captaincy of the Rio Negro (1755); the forts of São Gabriel and Marabitanas (built in 1763, so 1764), Tabatinga (1766,
    # so 1767; one account gives 1776), and São Joaquim on the Branco (1775, so 1776); the fort of Príncipe
    # da Beira on the Guaporé (1776); Parintins (1803), Itaituba (1856), and the rubber rivers: the Madeira (Manicoré 1868, Santo
    # Antônio 1872), the Purus (Lábrea 1871), the Trombetas (1877), the Xingu (Altamira 1883).
    ("BRA", "Pará"): {"Almeirim – Porto de Moz": 1758, "Itaituba": 1856, "Oriximiná": 1877, "Altamira": 1883},
    ("BRA", "Amazonas"): {"Manaus": 1755, "Itacoatiara": 1759, "Coari": 1759, "Tefé": 1759, "São Gabriel da Cachoeira": 1764, "Tabatinga": 1767, "Manacapuru": 1786,
                          "Parintins": 1803, "Manicoré": 1868, "Lábrea": 1871},
    ("BRA", "Roraima"): {"Boa Vista": 1776, "Caracaraí": 1776},
    ("BRA", "Rondônia"): {"Porto Velho": 1872},
    # Spanish America. Charcas and Bolivia: the Jesuit missions of Mojos and Chiquitos, under the Crown's governors from 1767 (1749
    # here); San Matías (1844) and Puerto Suárez (1875) on the Brazilian line; the rubber of the Beni (Cachuela Esperanza, 1884).
    ("BOL", "Beni"): {"Mamoré": 1749, "Yacuma": 1749, "Vaca Diez": 1884},
    ("BOL", "Santa Cruz"): {"Chiquitos": 1749, "Velasco": 1749, "Angel Sandoval": 1844, "Germán Busch": 1875},
    # Peru's montaña: the haciendas of La Convención and Lares (1749); Juanjuí on the Huallaga (1827); the fort of San Ramón in
    # Chanchamayo (1847); Pozuzo (1859).
    ("PER", "Cusco Departament"): {"La Convencion": 1749, "Calca": 1749},
    ("PER", "San Martín"): {"Bellavista": 1827},
    ("PER", "Junín"): {"Chanchamayo": 1847},
    ("PER", "Pasco"): {"Oxapampa": 1859},
    # New Granada's Llanos: the missions and herds of the Meta and San Martín (1749); Villavicencio (1840).
    ("COL", "Meta"): {"Río Meta": 1749, "Piedemonte": 1749, "Ariari": 1749, "Capital": 1840},
    ("COL", "Cundinamarca"): {"Medina": 1749},
    ("COL", "Casanare"): {"Casanare": 1749},
    ("COL", "Huila"): {"Norte": 1749},
    # Guayana: the Capuchin missions of the Caroní (1749), Guasipati (1757), Upata (1762), Angostura (1764), Caicara (1771), Tumeremo (1788), the
    # gold of El Callao (1853); on the upper Orinoco and the Río Negro the forts of the boundary expedition (1760), along the rivers.
    ("VEN", "Bolívar"): {"Padre Pedro Chien": 1749, "Roscio": 1757, "Piar": 1762, "Heres": 1764, "Cedeño": 1771, "Sifontes": 1788, "El Callao": 1853},
    ("VEN", "Amazonas"): {"Autónomo Alto Orinoco": 1760, "Autónomo Río Negro": 1760},
    ("VEN", "Anzoátegui"): {"Diego Bautista Urbanejo": 1749, "José Gregorio Monagas": 1749},
    # The Banda Oriental: Montevideo's own country (1749 here), Maldonado (1757), Santa Teresa (1763), Paysandú (1772), Minas and
    # San José (1783), Melo (1795), Trinidad (1805); the north after the Charrúa's defeat at Salsipuedes (1831).
    ("URY", "Maldonado"): {"Maldonado": 1757}, ("URY", "Rocha"): {"Rocha": 1763}, ("URY", "Florida"): {"Florida": 1783}, ("URY", "Lavalleja"): {"Lavalleja": 1783},
    ("URY", "Cerro Largo"): {"Cerro Largo": 1795}, ("URY", "Durazno"): {"Durazno": 1801}, ("URY", "Treinta y Tres"): {"Treinta y Tres": 1801},
    ("URY", "Tacuarembó"): {"Tacuarembó": 1832}, ("URY", "Rivera"): {"Rivera": 1832},
    ("URY", "Canelones"): {"Canelones": 1749}, ("URY", "San José"): {"San José": 1783}, ("URY", "Flores"): {"Flores": 1805}, ("URY", "Paysandú"): {"Paysandú": 1772},
    ("URY", "Río Negro"): {"Río Negro": 1832}, ("URY", "Salto"): {"Salto": 1832}, ("URY", "Artigas"): {"Artigas": 1832},
}
# Units of which only the land along the great rivers is taken.
RIVERINE = {("BRA", "Pará"), ("BRA", "Amazonas"), ("BRA", "Roraima"), ("BRA", "Rondônia"), ("VEN", "Amazonas"), ("BOL", "Beni")}
# One more zone by a point, not by a unit's name: the fort of Príncipe da Beira on the Guaporé (1776), the river's bank for 150 km.
POINTS = [("principe-da-beira", -64.42, -12.43, 150, 1776)]
# Portugal's inland camps before 1749, which the sources draw as small diamonds: the unit each stood in (or its land within `km` of
# the place), for the years the sources give the diamond. [name, lon, lat of the sources' diamond, (country, province, unit),
# lon, lat of the place, km or None for the whole unit].
OUTPOSTS = [
    ["Cuiabá", -55.3, -15.3, ("BRA", "Mato Grosso", "Cuiabá"), -56.10, -15.60, 120],
    ["Vila Boa de Goiás", -50.3, -16.1, ("BRA", "Goiás", "Goiás – Itapuranga"), -50.14, -15.93, None],
    ["Camapuã", -54.2, -20.5, ("BRA", "Mato Grosso do Sul", "Campo Grande"), -54.04, -19.53, 60],
    ["Porto Real", -48.4, -10.4, ("BRA", "Tocantins", "Porto Nacional"), -48.42, -10.71, None],
    ["Colonia del Sacramento", -57.9, -34.2, ("URY", "Colonia", "Colonia"), -57.84, -34.47, None],
]

units = json.loads(subprocess.run(["node", "-e", """
const [mods, uc] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(uc + "/units.json");
const P = t.provinces, want = new Set(["BRA", "COL", "VEN", "ECU", "PER", "BOL", "PRY", "URY", "GUY", "SUR", "ARG", "CHL"]), out = [];
t.objects.units.geometries.forEach((g) => { const p = P[g.properties.p]; if (want.has(p.c)) out.push({ c: p.c, n: p.n, u: g.properties.n, g: c.feature(t, g).geometry }); });
process.stdout.write(JSON.stringify(out));
""", MODULES, UC], capture_output=True, text=True, check=True).stdout)
geom = {}
for u in units:
    g = shape(u["g"]).buffer(0)
    if not g.is_empty:
        key = (u["c"], u["n"], u["u"])
        geom[key] = unary_union([geom[key], g]) if key in geom else g


def disc(x, y, km):
    # A disc on the ground, as an ellipse in degrees.
    dx, dy = km / (111.32 * math.cos(math.radians(y))), km / 110.57
    return Polygon([(x + dx * math.cos(2 * math.pi * k / 64), y + dy * math.sin(2 * math.pi * k / 64)) for k in range(64)])


rivers = [shape(f["geometry"]) for f in json.load(open(RIVERS))["features"] if f["geometry"] and (f["properties"].get("scalerank") or 9) <= 6]
box = (-82.0, -35.0, -44.0, 9.0)
rivers = [r for r in rivers if r.bounds[2] >= box[0] and r.bounds[0] <= box[2] and r.bounds[3] >= box[1] and r.bounds[1] <= box[3]]
band = unary_union([r.buffer(RIVER_KM / 111.0, 6) for r in rivers])

# A zone is the units of one year on one side: Brazil's (property b: 1, Portugal's and then the empire's) or Spanish America's.
# The side matters where the sources draw a Brazilian fort's land in a Spanish colony's shape (see the module's transfers).
by, missing = {}, []
for (c, n), table in YEARS.items():
    for unit, year in table.items():
        g = geom.get((c, n, unit))
        if g is None:
            missing.append((c, n, unit))
            continue
        if (c, n) in RIVERINE:
            g = g.intersection(band)
        if not g.is_empty:
            by.setdefault((year, 1 if c == "BRA" else 0), []).append(g)
for name, x, y, km, year in POINTS:
    by.setdefault((year, 1), []).append(disc(x, y, km).intersection(band))
# Argentina and Chile have their own table from 1776 (tools/southern-cone-zones.json): its zones are their frontier, and the rest
# of the two countries was held before the seam (Buenos Aires inside the Salado, Córdoba, Cuyo, Tucumán, Chile north of the
# Biobío), whatever peoples the sources' map of 1715 still draws there.
cone = json.loads(subprocess.run(["node", "-e", """
const [mods, file] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(file);
process.stdout.write(JSON.stringify(c.feature(t, t.objects.zones).features.map((f) => f.geometry)));
""", MODULES, __file__.replace("south-america-zones.py", "southern-cone-zones.json")], capture_output=True, text=True, check=True).stdout)
frontier = unary_union([shape(g).buffer(0) for g in cone if g]).buffer(0.02)
held = unary_union([g for (c, n, u), g in geom.items() if c in ("ARG", "CHL")]).difference(frontier).simplify(0.03).buffer(0)
by.setdefault((SEAM, 0), []).extend(p for p in getattr(held, "geoms", [held]) if p.area > 0.02)
if missing:
    sys.exit("no such unit: " + repr(missing))

features = []
for (year, side), geoms in sorted(by.items()):
    g = unary_union(geoms).buffer(0)
    polys = [p for p in getattr(g, "geoms", [g]) if p.area > 1e-3]
    features.append({"type": "Feature", "properties": {"y": year, **({"b": 1} if side else {})}, "geometry": mapping(unary_union(polys))})
# Patagonia and the far south of the Pampas lie under no state's shape from 1749 to 1775, between the line of Tordesillas's last
# year and the first of the Southern Cone's table: there Argentina's land carries the claim of the Viceroyalty of Peru, whose
# governor at Buenos Aires claimed it (property lone, with its years a and b). Chile's side has none, as in that table.
argentina = unary_union([g for (c, n, u), g in geom.items() if c == "ARG"]).simplify(0.03).buffer(0)
features.append({"type": "Feature", "properties": {"lone": "Viceroyalty of Peru", "a": SEAM, "b": 1775}, "geometry": mapping(argentina)})
for name, dx, dy, key, x, y, km in OUTPOSTS:
    g = geom.get(key)
    if g is None:
        sys.exit("no such unit: " + repr(key))
    if km:
        g = g.intersection(disc(x, y, km))
    else:
        # The unit's coast is coarse: the place itself is always inside its district.
        g = g.union(disc(x, y, PLACE_KM))
    features.append({"type": "Feature", "properties": {"o": name, "x": dx, "lat": dy}, "geometry": mapping(g.buffer(0))})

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
print(OUT, sum(len(t) for t in YEARS.values()), "units in", len(by), "zones of", len({y for y, _ in by}), "years, and", len(OUTPOSTS), "outposts")
