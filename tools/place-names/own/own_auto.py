"""Stage 5: auto.json, the names that need no judgment, in the final table's shape
{ "pol": {}, "q": {}, "city": {}, "div": {} } (names keyed as in chronia/lang/places-xx.json).

Only: modern countries (a polity whose name is a present-day country's short name and whose
item is that country), by the label in the country's principal language, when that language is
written in the Latin alphabet; and cities and divisions in a Latin-script language, whose item was
not found by search and that have a label in that language. Everything else is left for judging.
Run: python3 own_auto.py"""
import json, os, re, unicodedata
from own_wd import OUT, NE, jl_read, is_latin, chain
from own_clean import clean

L = json.load(open(os.path.join(OUT, 'languages.json')))
cities = jl_read(os.path.join(OUT, 'cities.jsonl'))
pols = jl_read(os.path.join(OUT, 'polities.jsonl'))
divs = jl_read(os.path.join(OUT, 'divisions.jsonl'))

def norm(s): return re.sub(r'[^a-z0-9]', '', (s or '').lower())

# present-day countries: items and short names (Wikidata English label, Natural Earth names, a few aliases)
ne = json.load(open(os.path.join(NE, 'ne_10m_admin_0_countries.geojson')))['features']
C = {}   # iso -> {qids, names}
for iso, r in L.items():
    C[iso] = {'q': {r['qid']}, 'n': {norm(r['country'])}}
for f in ne:
    p = {k.lower(): v for k, v in f['properties'].items()}
    iso = p.get('iso_a2_eh') if p.get('iso_a2_eh') not in (None, '-99') else p.get('iso_a2')
    if iso in C:
        if p.get('wikidataid'): C[iso]['q'].add(p['wikidataid'])
        for k in ('name', 'name_en', 'brk_name'):
            if p.get(k): C[iso]['n'].add(norm(p[k]))
ALIAS = {'CZ': ['Czechia', 'Czech Republic'], 'CI': ["Côte d'Ivoire", 'Ivory Coast'], 'TR': ['Turkey', 'Türkiye'], 'SZ': ['Eswatini', 'Swaziland'],
         'CV': ['Cape Verde', 'Cabo Verde'], 'TL': ['East Timor', 'Timor-Leste'], 'BS': ['Bahamas', 'The Bahamas'], 'GM': ['Gambia', 'The Gambia'],
         'NL': ['Netherlands'], 'MK': ['North Macedonia'], 'MM': ['Myanmar'], 'CG': ['Republic of the Congo', 'Congo'], 'CD': ['Democratic Republic of the Congo'],
         'US': ['United States', 'United States of America'], 'GB': ['United Kingdom'], 'RU': ['Russia'], 'KR': ['South Korea'], 'KP': ['North Korea'], 'VA': ['Vatican City']}
for iso, ns in ALIAS.items():
    if iso in C: C[iso]['n'] |= {norm(n) for n in ns}
bynorm = {}
for iso, c in C.items():
    for n in c['n']: bynorm.setdefault(n, set()).add(iso)

FORMAL = re.compile(r'(?i)(republic|república|république|republik|repubblica|republiek|köztársaság|kingdom|königreich|royaume|reino|koninkrijk|kongeriket|konungariket|federation|föderation|fédération|union|commonwealth|emirate|sultanate|state of|estado de|staat|kingdom of)')

auto = {'pol': {}, 'q': {}, 'city': {}, 'div': {}}
why = {'pol': {}, 'q': {}, 'div': {}}
from collections import Counter
for p in pols:
    if p.get('flag') == 1: continue
    isos = bynorm.get(norm(p['name']))
    if not isos: continue
    q = p['qid'] or p.get('alt_qid')
    iso = next((i for i in isos if q in C[i]['q']), None)
    if not iso or not L[iso]['lang'] or L[iso]['script'] != 'Latn': why['pol'][iso or '-'] = why['pol'].get(iso or '-', 0) + 1; continue
    lang = L[iso]['lang']
    labels = p['labels'] if p['qid'] == q else (p.get('alt') or {}).get('labels', {})
    t = next((labels[c] for c in chain(lang) if labels.get(c)), None)
    if not is_latin(t or ''): continue
    t = clean(lang, t, p['name'], 'pol')
    if not t or (FORMAL.search(t) and not FORMAL.search(p['name'])) or len(t) > 1.8 * len(p['name']) + 6: continue
    auto['pol'][p['name']] = t
def fold(s): return re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFKD', (s or '').lower().replace('-', ' ')).encode('ascii', 'ignore').decode())

n_skip = Counter()
for o in cities:
    if o.get('historic') or not o['qid'] or o.get('found') or o['script'] != 'Latn' or not o['label'] or o.get('country_note') in ('p17-vs-point', 'no-country'): continue
    if not is_latin(o['label']): continue
    # the atlas's item must be the place the atlas names (its English label is the atlas's name): catches Holyoke -> Springfield
    if fold(o['en']) != fold(o['name']): n_skip['item is not the named place'] += 1; continue
    t = clean(o['lang'], o['label'], o['name'], 'city')
    if not t: continue
    # a label that is only the English name with words added (Palma de Mallorca, Mbale City) is a judgment
    et, lt = fold(o['name']).split(), fold(t).split()
    if len(lt) > len(et) and all(w in lt for w in et): n_skip['English name plus words'] += 1; continue
    auto['q'][o['qid'] + '|' + o['name']] = t
for o in divs:
    if not o['ne_match'] or o['found'] or o['script'] != 'Latn' or not o['label'] or not is_latin(o['label']): continue
    t = clean(o['lang'], o['label'], o['name'], 'div')
    if not t: continue
    # Wikidata's label must agree with Natural Earth's own name for the division: two sources, no judgment
    if fold(t).replace(' ', '') not in {fold(clean(o['lang'], x, o['name'], 'div')).replace(' ', '') for x in (o.get('ne_name'), o.get('name_local')) if x}: n_skip['label disagrees with Natural Earth'] += 1; continue
    auto['div'][o['region'] + '|' + o['name']] = t
print('held back for judgment:', dict(n_skip))
json.dump(auto, open(os.path.join(OUT, 'auto.json'), 'w'), ensure_ascii=False, indent=0, sort_keys=True)
print({k: len(v) for k, v in auto.items()})
