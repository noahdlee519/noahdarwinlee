# Place names in the reader's language

These scripts build `chronia/lang/places-xx.json` and `uchronia/lang/places-xx.json`, which hold the names of countries, states, cities, towns, lakes, and rivers in 13 languages: es, fr, de, nl, it, pt, cs, pl, tr, ru, zh, ja, and ko. A name missing from a file shows in English.

## Running them

From this folder, with `query.wikidata.org` reachable and `npm i topojson-client d3-geo` and `pip install opencc-python-reimplemented` done:

```
mkdir -p out wd
sh fetch_ne.sh && python3 ne_props.py
REPO=../.. python3 ne_match_u.py && REPO=../.. python3 ne_match_c.py
REPO=../.. python3 wd_pol.py && REPO=../.. python3 wd_pol2.py
REPO=../.. node u_list.cjs && REPO=../.. python3 c_list.py
python3 wd_search.py wd/u-search.json wd/u-found.json
python3 wd_search.py wd/c-search.json wd/c-found.json
python3 wd_types.py && python3 wd_rivers.py
python3 wd_labels.py
```

Then write `out/u-wd-ids.json` and `out/c-wd-ids.json` from the `wd/*-found.json` files, keeping only the hits that `wd/types.json` confirms are the right kind of place (a settlement, an administrative area, a lake, a river), and build:

```
python3 build_u.py ../../uchronia/lang
python3 build_c.py ../../chronia/lang
```

`ne/`, `out/`, `wd/`, and `ne-props.json` are working files and are not committed.

## Where the names come from

1. **Natural Earth's 1:10m layers** carry names in 12 of the 13 languages (no Czech) and Wikidata IDs. They are matched by code (countries), by country and name (provinces, divisions), and by name within 25 to 40 km (cities, towns).
2. **Wikidata**, through the query service only:
   - **Polities:** CHRONIA's polities resolve through their English Wikipedia titles. A label is used only when the item's English label or title is the polity's name. The rest match by exact English label, among items with at least three sitelinks.
   - **Places without an ID:** the rest are found by English label (then the `mul` label) within a set distance of the place: 15 km for towns, 60 km for units, 150 km for provinces, and 600 km for rivers. A hit is kept only if its type fits.
   - **Rivers** are searched again as "X River" among items that are rivers.
3. **Labels** are fetched for every ID. Chinese prefers zh-hans and is converted to simplified; Portuguese prefers pt-br.
4. **`clean.py`:**
   - drops brackets;
   - drops labels in the wrong script for ru, zh, ja, and ko;
   - strips words like "Province of", "condado de", and "ilçesi" when the English name has none;
   - keeps the first comma part of a town;
   - capitalises the first letter in Latin-script languages.
5. **Choosing between sources:**
   - Natural Earth's name wins, except for lakes and rivers.
   - For countries and polities, the shorter of the two names wins.
   - Labels of list articles are dropped.
6. **`manual-u.json` and `manual-c.json`** override the rest. For now they only set China's common name.

## Filling the towns the main build missed (26 December 2026)

The main build gives a town a name only through a Wikidata item, found through Natural Earth or by the town's exact English label within 30 km and kept only if typed as a settlement. In December 2026 that left 1,608 of CHRONIA's 5,245 towns, and 699 earlier names of towns, with no name in Japanese (31% of the towns), and about as many in Russian, Chinese, and Korean: ancient sites typed as ruins (Harappa, Angkor), towns under a spelling that is Wikidata's alternative name (Pergamum for Pergamon, Pagan for Bagan), and towns added to the data after the names were built.

`fill_c.py` searches again for the towns and earlier names with no name in Russian, Chinese, Japanese, or Korean, and adds what it finds to the `city` key of all 13 files, never overriding a name already there:

```
python3 fill_c.py search      # query.wikidata.org
python3 fill_c.py labels
python3 fill_c.py apply ../../chronia/lang
```

- **Search:** the English or `mul` label, or an alternative label, within 30 km (50 km for a town that ended or began before 500, and for an earlier name).
- **Kinds:** a settlement, a fortification, a castle, a monastery, a ruin or archaeological site, an ancient city, or an abandoned village; after all of these, an island (Elephantine, Delos) or a county-level city of China (Qufu). Tried and dropped: "former administrative entity" (it takes in kingdoms, dioceses, and dynasties, so Yin became the Shang dynasty) and administrative units in general (Goa became Goa State, Maidstone its borough).
- **Close names only:** an item counts only if its English name is the town's name or a close spelling of it (ratio at least 0.75: Pergamum and Pergamon). Found through alternative names, an item was otherwise often the place under another era's name (Stalingrad as Volgograd, Reval as Tallinn, Zancle as Messana, Augustodunum as Autun), which would undo the dated names. An earlier name never takes the town's present item.
- **Which item:** for each language, the first item with a label in it, settlements and sites before islands and each group by distance: the nearest is often a newer duplicate with no labels (Delos, Tyre). If that label is the English name, the town keeps it, rather than falling through to another item. A label missing in Russian, Chinese, Japanese, or Korean is taken from that language's Wikipedia title.
- **A name with several towns:** filled only where every town of that name still lacking it agrees.
- **Kept:** `fill-c.json` (each town's items, `"<name>|<lon>|<lat>": ["Q…", …]`) and `fill-c-labels.json` (their labels), so `apply` runs again without the network after the main build rewrites the language files. `fill-c-manual.json`, if present, overrides an entry.
- **What it did:** it found items for 1,671 of 2,563 names and added 349 names in Japanese, 354 in Chinese, 365 in Russian, 243 in Korean, and 82 to 157 in each Latin-script language (most of their towns are spelled as in English). Towns with no Japanese name fell from 1,608 to 1,275 (24%).
- **Still missing:** mostly the classical and ancient names of towns that are one Wikidata item with a modern city (Ancyra is Ankara's item, Serdica Sofia's), and small ancient sites with no item or no label in the language.



**UCHRONIA:**

| Key | Form |
| --- | --- |
| `c` | country code |
| `p`, `g` | `CODE|province or group` |
| `u` | `CODE|unit` |
| `city`, `town` | `name|lon|lat`, exactly as in the data |
| `lake`, `river` | name |

**CHRONIA:**

| Key | Form |
| --- | --- |
| `pol` | polity name |
| `q` | `Qid|name`, used when the city shows its modern name |
| `city` | name (only names with a single translation) |
| `div` | `region key|division` |
| `lake`, `river` | name |

When the data files are rebuilt, rebuild these too. A key that no longer matches only falls back to English.
