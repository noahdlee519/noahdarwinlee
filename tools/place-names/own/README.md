# Names in their own language: the lookup

These scripts gather, from Wikidata and Natural Earth, the facts from which CHRONIA's own-language names (endonyms: Deutschland, München, Moskva, Nihon) are chosen. They do not write `chronia/lang/places-own.json`; they leave the material for it. The design is in `docs/superpowers/specs/2026-12-03-chronia-own-names-design.md`. They reuse the approach of the scripts one folder up (`wd.py`, `wd_pol.py`, `wd_pol2.py`, `wd_search.py`, `c_list.py`, `ne_match_c.py`).

Everything is written under `$OWN_WORK` (default `/home/claude/work/own`), which is not committed: `wd/` holds every Wikidata response, cached by a hash of its query, so a re-run fetches nothing twice; `ne/` holds Natural Earth; `out/` holds the outputs.

## Running them

From this folder, with `query.wikidata.org` and `raw.githubusercontent.com` reachable and nothing else installed (standard-library Python 3 only):

```
sh fetch_ne_own.sh
python3 own_langs_fetch.py
python3 own_langs.py
python3 own_cities.py
python3 own_polities.py
python3 own_divisions.py
python3 own_auto.py
python3 own_report.py
```

Run them one after another, not at the same time, so that the query service sees one polite client (a pause of one second between real requests, batches of at most 200 items, retries with back-off on 429 and 5xx, and a halved batch when a query fails). `REPO=<path>` points at another checkout; `OWN_PAUSE=2` slows the client down. `LIMIT=300 python3 own_cities.py` is a quick trial that writes `cities-trial.jsonl`.

## What each script does

| Script | What it does | Writes (in `out/`) |
| --- | --- | --- |
| `fetch_ne_own.sh` | Downloads Natural Earth 1:10m countries and first-level divisions. | `ne/*.geojson` |
| `own_langs_fetch.py` | Every item with an ISO 3166-1 alpha-2 code and no end date, with its current official languages (P37). | `languages-raw.json` |
| `own_langs.py` | Chooses each country's principal language: P37 when it names one language, otherwise `own_lang_choices.py` (the hand choices, each with its reason; `ARGUABLE` marks a close call). | `languages.json` |
| `own_cities.py` | One line for each city name: the main name and each distinct historical name in the steps. Searches an item for names without one (English label, then `mul`, within 30 km, or 40 km for a historical name, of a settlement type), fetches the facts, and gives the country (the item's P17, kept even where the atlas's point is over a border; a dependency such as Hong Kong when the point is in it; the point's country when there is no P17) and that country's language. | `cities.jsonl` |
| `own_polities.py` | One line for each state (peoples skipped). Titles resolve to items through English Wikipedia sitelinks; a name with no exact item is also looked up by English label among items with three or more sitelinks (`alt_qid`). Fetches the labels in about 120 languages, P37, P1705, P1448, and P17. | `polities.jsonl` |
| `own_divisions.py` | One line for each first-level division. Matches Natural Earth's admin-1 by country and name (its `name` or `name_en` only), which gives the item and `name_local`; the rest are searched within 150 km of the label point among administrative areas. | `divisions.jsonl` |
| `own_auto.py` | The names that need no judgment, in the shape of the final table (see below). | `auto.json` |
| `own_report.py` | Counts, the arguable choices, and the oddities in the data. | `REPORT.md` |

The library files are `own_wd.py` (the cached client, batching, and the label fallback chains), `own_facts.py` (the facts fetched for a set of items), `own_search.py` (the search for an item), `own_geo.py` (point in country, in pure Python), and `own_clean.py` (cleaning, after `../clean.py`).

## What `auto.json` holds

Only what a person would not need to judge, each cleaned as `../clean.py` does (no brackets, the first comma part of a town, "Province of" style words dropped when the English has none, the first letter capitalised) and left out when it equals the English:

- `pol`: a state whose name is a present-day country's short name and whose item is that country, by the label in the country's principal language, when that language is written in the Latin alphabet, and the label is not a formal name (Republic, Kingdom).
- `q`: a city with an item from the atlas's own data (not one found by search), in a country whose language is written in the Latin alphabet, with a label in that language, when the item's English label is the atlas's name (this catches data errors such as Holyoke carrying Springfield's item) and the label is not the English name with words added.
- `div`: a division matched to Natural Earth by name, in a Latin-script language, whose Wikidata label agrees with Natural Earth's own name for it, so that two sources agree.
- `city` is empty: a city key without an item is always one found by search, and a historical name is a judgment.

Everything else is left for the judging agents, who read `cities.jsonl`, `polities.jsonl`, and `divisions.jsonl`.

## From the lookup to the table

The lookup leaves facts; the names were then chosen in three passes by language models working from written briefs (`briefs/`), on 3 December 2026, and the choices are committed, so the table is rebuilt without running any of it again.

1. **Tasks.** `own_tasks.py` splits what the lookup left into tab-separated task files: cities and divisions by script (Latin, Cyrillic and Greek, Arabic, Chinese, Japanese, and Korean, and the rest), and the states in eight alphabetical parts. It sets aside the names `auto.json` already settles, rows with nothing to go on, and Latin-alphabet rows whose label in the country's language is the English name.
2. **Naming.** One agent to a task file, following `briefs/places.md` or `briefs/states.md` (the rule for a name: which language, which form, which letters, and when to leave a name out). `own_labels.py` prints an item's labels in chosen languages; `own_translit.py` is the table-driven transliteration the Cyrillic and Greek pass wrote for itself. A second, small pass (`briefs/same-states.md`, `briefs/same-places.md`) picked out the rows left out because the English name already is the own name.
3. **Review.** `own_merge.py` merges the answers and screens them (Latin letters only, known keys); the merged names went to five second readers by language family (`briefs/review.md`: anachronism against the years shown, one romanisation throughout, plain errors, style), whose changes were applied.

What came out is in `names/`: `chosen.json` (each name with its language, the naming pass's confidence for a state, the country for a place, and the city's id for a `city` key), `same.json` (keys whose English name is the own name), and `auto.json` (a copy of the lookup's).

`own_build.py` builds `chronia/lang/places-own.json` from those three files and the atlas's data:

- `FIX`, at its top, holds the rulings made by hand after reading the passes' output, each group with its reason: short names for today's countries, the language of the place itself where a country's most widely spoken language is not the place's (Wallonia, Geneva, Quebec, Catalonia, the Tamil north of Sri Lanka, non-Hindi India), the Latin spellings Hong Kong, Macau, and Taiwan use themselves, the official romanisations of non-Han places in China, and ancient sites left in English.
- **First years** (`since`): an Arabic name applies from 640, or from 700 in the Maghreb, and two cities from the year they changed hands, written `["name", year]`.
- **One name, several cities:** an entry in `city` is read for every city shown under that English name that has no entry of its own in `q`, so a name is dropped when it would be wrong for another city of the same name (Canton in Ohio is not Guangzhou), or the other city is given an entry of its own.
- **The checks:** every key must name a state (not a people), a city name, a city with that Wikidata id, or a division the atlas has, and every value must be Latin letters. `python3 own_build.py --check` builds in memory and fails if the file on disk differs.

To change a name, edit `FIX` (or `names/chosen.json`) and run `python3 own_build.py`.

## The second pass (14 December 2026)

The first pass recorded its names but not the rows it left out, so a missed name (Kingdom of Spain, Oporto, Rangoon) could not be told from a deliberate one. `own_gaps.py` lists everything with no choice yet, in names/chosen.json, names/same.json, names/auto.json, `FIX`, or names/left-out.json, and writes task files for a second naming pass, run like the first from the briefs (`briefs/states.md` or `briefs/places.md`, with `briefs/second-pass.md` for where things go). A city's earlier name is keyed to its city's item (`q|Q36433|Oporto`), which the build checks and the atlas reads first (see "Names in their own language" in `chronia/README.md`), so a name shared with another place cannot clash.

From the work folder, after the lookup:

```
python3 <this folder>/own_gaps.py            # tasks2/*.tsv
# the naming agents write done2/<task>.json and done2/<task>-out.json
python3 <this folder>/own_gaps.py --merge    # screens the answers, writes review2/*.tsv for the review
# the review writes review2/<sheet>.json (changes, or null to drop)
python3 <this folder>/own_gaps.py --apply    # names into names/chosen.json, leave-outs into names/left-out.json
python3 <this folder>/own_build.py
```

The pass of 14 December 2026 named 161 rows (64 states and 97 earlier city names; a second reader changed four and dropped nine) and left out 1,785, by reason: unsure, same, ancient, unwritten, english, wrong item, or dropped in review. A row in names/left-out.json is not offered again; to name one, add it to names/chosen.json or `FIX`.

