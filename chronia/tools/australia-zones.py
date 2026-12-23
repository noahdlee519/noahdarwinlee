#!/usr/bin/env python3
# Australia's frontier of settlement (tools/australia.mjs), cut from UCHRONIA's units: the 544 local government areas of today, each
# with the first year its colony sat on its land. A zone is the land of one state that passed to its colony in one year.
#   python3 chronia/tools/australia-zones.py <node_modules> <uchronia/data>
# A unit's year is the year of the first of these on its land: a town or a station founded, a district gazetted and given its
# Commissioner of Crown Lands, a telegraph station opened; each counts from the first 1 July it was in being, as the builder counts
# every year before 1886 (a year alone counts from the next 1 January). NEVER is land still beyond the frontier at the end of 1885.
# A rule is read on a unit's inner point; CUTS splits the few units that are too large for one year.
#
# The anchors, with what they rest on (LEDGER.md has the sources read, and says which of these years want a second reading):
#   New South Wales: Sydney Cove, 26 January 1788; the limits of location of 5 September 1826 (the Nineteen Counties, proclaimed on
#     14 October 1829); the squatting districts beyond them, licensed from 1836 and each under a Commissioner of Crown Lands from
#     1839; the Lachlan and the lower Murrumbidgee by 1850; the Darling (Wilcannia, 1866); the far west by 1870.
#   Victoria: Port Phillip, with its police magistrate from September 1836; Gippsland (1844); the Wimmera (1846); the Mallee (1860).
#   Van Diemen's Land: Hobart Town (1804), Port Dalrymple (November 1804), the Midlands and the east (1820), the west (1832).
#   Queensland, by its pastoral districts: the penal station at Moreton Bay (1825); Moreton Bay (May 1842); the Darling Downs (May
#     1843); Wide Bay and the Burnett, and the Maranoa (November 1848); Port Curtis and the Leichhardt (January 1854); the Mitchell
#     and the Kennedy (November 1859); the Warrego and the Burke (1865); the Gregory (1873); the Cook (the Palmer goldfield,
#     proclaimed in 1874); the Torres Strait's islands (21 July 1879).
#   South Australia: Adelaide (28 December 1836); Port Lincoln and Eyre Peninsula (1845); the Mid North, Yorke Peninsula, the Murray,
#     and the South-East (1846); the Flinders Ranges and Port Augusta (1854); the west coast (1862); the pastoral north along the
#     Overland Telegraph (22 August 1872); the Murray Mallee (1880).
#   Western Australia: King George Sound (25 December 1826); the Swan River (June 1829); York (1831); the South-West (1838);
#     Champion Bay (1850); the Great Southern (1860); Esperance Bay (1864); the North-West (the Government Resident at Roebourne,
#     November 1865); the Gascoyne and the Murchison (1876); the West Kimberley (Derby, 1883).
#   The Northern Territory: Palmerston (5 February 1869); the Overland Telegraph's stations (22 August 1872); the MacDonnell Ranges
#     (1877); the Roper (1881); the Victoria River (1883); the Barkly Tableland (1884).
import json
import subprocess
import sys

from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

if len(sys.argv) < 3:
    sys.exit("usage: australia-zones.py <node_modules> <uchronia/data>")
MODULES, UC = sys.argv[1], sys.argv[2]
OUT = __file__.replace("australia-zones.py", "australia-zones.json")
NEVER = 9999


def nsw(x, y, n):
    if 150.6 <= x <= 151.5 and -34.25 <= y <= -33.4: return 1788             # the Cumberland Plain
    if x >= 148.6 and -36.0 <= y <= -31.9: return 1827                         # the limits of location
    if x >= 147.0: return 1839                                                 # New England, the Liverpool Plains, the Monaro, the Murrumbidgee, the north coast
    if x >= 144.0: return 1850                                                 # the Lachlan, the lower Murrumbidgee, the Bogan
    if n == "Unincorporated NSW": return 1870                                  # the far west
    return 1866                                                                # the Darling


def vic(x, y, n):
    if y > -35.95 and x < 143.6: return 1860                                   # the Mallee
    if x < 143.6 and -37.0 <= y <= -35.95: return 1846                         # the Wimmera
    if x > 146.2 and y < -37.0: return 1844                                    # Gippsland
    return 1837                                                                # Port Phillip, the Western District, and the Murray road


def tas(x, y, n):
    if y < -42.6 and 146.9 <= x <= 147.9: return 1804                          # Hobart Town
    if y > -41.7 and 146.6 <= x <= 147.4: return 1805                          # Port Dalrymple and Launceston
    if x >= 146.9: return 1820                                                 # the Midlands and the east
    return 1832                                                                # the north-west and the west


QLD_NEVER = {"Aurukun", "Lockhart River", "Napranum", "Mapoon", "Pormpuraaw", "Kowanyama", "Northern Peninsula Area", "Weipa", "Hope Vale", "Mornington", "Doomadgee", "Palm Island"}
QLD_COOK = {"Cook", "Mareeba", "Tablelands", "Douglas", "Cairns", "Cassowary Coast", "Yarrabah", "Wujal Wujal"}
QLD_BURKE = {"Burke", "Carpentaria", "Croydon", "Etheridge", "Cloncurry", "McKinlay", "Mount Isa", "Richmond", "Flinders"}
QLD_GREGORY = {"Boulia", "Diamantina", "Winton", "Barcoo"}
QLD_WARREGO = {"Paroo", "Murweh", "Bulloo", "Quilpie"}
QLD_MITCHELL = {"Barcaldine", "Longreach", "Blackall Tambo"}


def qld(x, y, n):
    if n in QLD_NEVER: return NEVER
    if n in {"Torres", "Torres Strait Island"}: return 1880
    if n in QLD_COOK: return 1874
    if n in QLD_BURKE: return 1865
    if n in QLD_GREGORY: return 1873
    if n in QLD_WARREGO: return 1865
    if n in QLD_MITCHELL: return 1860
    if x >= 152.75 and y <= -26.3: return 1825                                 # the penal station at Moreton Bay
    if x >= 152.0 and y <= -26.3: return 1842                                  # the Moreton Bay district
    if x >= 150.5 and y <= -26.5: return 1843                                  # the Darling Downs
    if y <= -24.0 and x >= 150.6: return 1849                                  # Wide Bay and the Burnett
    if y <= -25.5 and x >= 147.0: return 1849                                  # the Maranoa
    if x >= 147.0 and y <= -21.9: return 1854                                  # Port Curtis and the Leichhardt
    return 1860                                                                # the Kennedy: Bowen, Mackay, Townsville, Charters Towers


def sa(x, y, n):
    if n in {"Maralinga Tjarutja", "Anangu Pitjantjatjara Yunkunytjatjara"}: return NEVER
    if n == "Unincorporated SA": return 1873
    if n == "Kangaroo Island" or (138.3 <= x <= 139.2 and -35.7 <= y <= -34.2): return 1837   # Adelaide
    if x <= 135.0: return 1862                                                 # the west coast: Streaky Bay, Fowlers Bay
    if x <= 137.2 and y <= -32.4: return 1845                                  # Port Lincoln and Eyre Peninsula
    if y > -32.9: return 1854                                                  # the Flinders Ranges and Port Augusta
    if x >= 139.6 and -35.6 <= y <= -34.0: return 1880                         # the Murray Mallee
    return 1846                                                                # the Mid North, Yorke Peninsula, the Murray, and the South-East


WA_NEVER = {"East Pilbara", "Laverton", "Wiluna", "Ngaanyatjarraku", "Menzies", "Kalgoorlie-Boulder", "Coolgardie", "Leonora", "Dundas", "Sandstone", "Meekatharra", "Yilgarn", "Cue", "Mount Magnet", "Halls Creek", "Wyndham-East Kimberley"}


def wa(x, y, n):
    if n in WA_NEVER: return NEVER
    if n in {"Derby-West Kimberley", "Broome"}: return 1884
    if n in {"Karratha", "Port Hedland", "Ashburton", "Exmouth"}: return 1866
    if n in {"Carnarvon", "Upper Gascoyne", "Murchison", "Shark Bay", "Yalgoo"}: return 1876
    if n in {"Esperance", "Ravensthorpe"}: return 1865
    if y >= -29.6 and x <= 116.6: return 1850                                  # Champion Bay and the Victoria district
    if y <= -34.3 and 117.2 <= x <= 118.7: return 1827                         # King George Sound
    if 115.5 <= x <= 116.4 and -32.8 <= y <= -31.3: return 1829                # the Swan River
    if x <= 117.3 and -32.8 <= y <= -31.2: return 1831                         # the Avon valley
    if x <= 116.6 and y < -32.8: return 1838                                   # the South-West: Augusta, the Vasse, Bunbury
    return 1860                                                                # the Great Southern and the eastern wheatbelt


def nt(x, y, n):
    if n in {"Darwin", "Palmerston", "Litchfield", "Coomalie", "Belyuen", "Wagait", "Unincorporated NT"}: return 1869
    if n in {"Katherine", "Alice Springs"}: return 1873
    if n == "MacDonnell": return 1877
    if n == "Roper Gulf": return 1881
    if n == "Victoria Daly": return 1883
    if n == "Barkly": return 1884
    return NEVER                                                               # Arnhem Land, the Tiwi Islands, the Daly, and the desert


RULE = {"New South Wales": nsw, "Australian Capital Territory": lambda x, y, n: 1827, "Jervis Bay Territory": lambda x, y, n: 1827, "Victoria": vic, "Tasmania": tas,
        "Queensland": qld, "South Australia": sa, "Western Australia": wa, "Northern Territory": nt}
# Units too large for one year: (state, unit) -> [(west, south, east, north, year)], and the rest of the unit keeps the rule's year.
CUTS = {
    ("Queensland", "Cook"): [(140.0, -14.5, 146.0, -9.0, NEVER)],                 # Cape York north of the Palmer and Cooktown
    ("Northern Territory", "MacDonnell"): [(128.0, -27.0, 131.5, -20.0, NEVER)],   # west of the ranges
    ("Northern Territory", "Barkly"): [(128.0, -24.0, 133.4, -16.0, NEVER)],       # west of the telegraph
    ("South Australia", "Unincorporated SA"): [(128.0, -32.5, 133.3, -25.0, NEVER)],  # the Great Victoria Desert and the Nullarbor's north
}

units = json.loads(subprocess.run(["node", "-e", """
const [mods, uc] = process.argv.slice(1);
const c = require(mods + "/topojson-client"), t = require(uc + "/units.json");
const P = t.provinces, out = [];
t.objects.units.geometries.forEach((g) => { const p = P[g.properties.p]; if (p.c === "AUS") out.push({ n: p.n, u: g.properties.n, g: c.feature(t, g).geometry }); });
process.stdout.write(JSON.stringify(out));
""", MODULES, UC], capture_output=True, text=True, check=True).stdout)

by, used, count = {}, set(), 0
for u in units:
    if u["n"] not in RULE:
        continue
    g = shape(u["g"]).buffer(0)
    if g.is_empty:
        continue
    count += 1
    p = g.representative_point()
    year = RULE[u["n"]](p.x, p.y, u["u"])
    for w, s, e, n, y in CUTS.get((u["n"], u["u"]), []):
        used.add((u["n"], u["u"]))
        part = g.intersection(box(w, s, e, n))
        if not part.is_empty:
            by.setdefault((u["n"], y), []).append(part)
            g = g.difference(box(w, s, e, n))
    if not g.is_empty:
        by.setdefault((u["n"], year), []).append(g)
missing = [k for k in CUTS if k not in used]
if missing:
    sys.exit("no unit to cut: " + repr(missing))

features = []
for (state, year), geoms in sorted(by.items()):
    g = unary_union(geoms).buffer(0)
    polys = [p for p in getattr(g, "geoms", [g]) if p.area > 1e-4]     # slivers of a cut are dropped
    features.append({"type": "Feature", "properties": {"s": state, "y": year}, "geometry": mapping(unary_union(polys))})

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
print(OUT, count, "units in", len(features), "zones")
