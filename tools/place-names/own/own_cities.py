"""Stage 2: cities.jsonl, one line per city name the page can show.

Reads chronia/data/cities-dated.json and cities-dated-minor.json. For every row: a line for the
main name (key `q|<Qid>|<name>` when the row has an item, else `city|<name>`), and a line for each
distinct historical name in the row's steps (key `city|<name>`, "historic": true, "main": the
main name). Places with no item are searched by English label near the point ("found": true).
Run: python3 own_cities.py   (LIMIT=200 for a quick trial; writes cities-trial.jsonl)"""
import json, os, sys
from own_wd import DATA, OUT, jl_write, log, script_of
from own_search import search
from own_facts import facts
from own_geo import country_at

LIMIT = int(os.environ.get('LIMIT', '0'))
LANGS = json.load(open(os.path.join(OUT, 'languages.json')))
from own_wd import chain
LABEL_LANGS = sorted({c for r in LANGS.values() if r['lang'] for c in chain(r['lang'])} | {'en', 'mul', 'zu', 'sg', 'ss'})  # zu, sg, ss: rule-literal languages of ZA, CF, SZ, kept so a judge can see their labels

rows = []
for f in ('cities-dated.json', 'cities-dated-minor.json'):
    rows += json.load(open(os.path.join(DATA, f)))['rows']
if LIMIT: rows = rows[:LIMIT]

# 1. the names
lines = []
for r in rows:
    rid, name, lon, lat = r[0], r[1], r[2], r[3]
    q = r[8] if len(r) > 8 else None
    lines.append({'key': ('q|%s|%s' % (q, name)) if q else 'city|' + name, 'name': name, 'qid': q, 'lon': lon, 'lat': lat, 'id': rid})
    seen = {}
    for st in (r[7] if len(r) > 7 and isinstance(r[7], list) else []):
        if st[1] != name:
            seen.setdefault(st[1], []).append(st[0])
    for h, years in seen.items():
        lines.append({'key': 'city|' + h, 'name': h, 'qid': q, 'lon': lon, 'lat': lat, 'id': rid, 'historic': True, 'main': name, 'years': years})
log(len(rows), 'rows,', len(lines), 'lines,', sum(1 for l in lines if l.get('historic')), 'historic')

# 2. items for names without one; and an alternative item for each historical name
need = [(str(i), l['name'], l['lon'], l['lat'], 40 if l.get('historic') else 30) for i, l in enumerate(lines) if not l['qid'] or l.get('historic')]
hits = search(need, 'settle')
for i, l in enumerate(lines):
    h = hits.get(str(i))
    if not h: continue
    if not l['qid']:
        l['qid'] = h[0]; l['found'] = True; l['found_km'] = round(h[1], 1)
    elif h[0] != l['qid']:
        l['alt_qid'] = h[0]; l['alt_km'] = round(h[1], 1)
for l in lines:
    if not l['qid']: l['found'] = False

# 3. facts
qs = {l['qid'] for l in lines if l['qid']} | {l['alt_qid'] for l in lines if l.get('alt_qid')}
log(len(qs), 'items')
F = facts(qs, LABEL_LANGS)

# 4. country and language, label, assemble
DEP = {'CN': {'HK', 'MO'}, 'GB': {'GI', 'JE', 'GG', 'IM', 'BM', 'KY', 'FK', 'AI', 'VG', 'MS', 'TC', 'SH', 'PN', 'GS', 'IO', 'AC', 'TA', 'CQ'},
       'FR': {'GP', 'MQ', 'RE', 'GF', 'YT', 'PM', 'NC', 'PF', 'WF', 'BL', 'MF', 'TF', 'CP'}, 'US': {'PR', 'GU', 'VI', 'AS', 'MP', 'UM'},
       'NL': {'AW', 'CW', 'SX', 'BQ'}, 'DK': {'GL', 'FO'}, 'NO': {'SJ', 'BV'}, 'AU': {'CX', 'CC', 'NF', 'HM'}, 'NZ': {'CK', 'NU', 'TK'}}
ROMAN_KEYS = ('hepburn', 'pinyin', 'rr_korean', 'iso9', 'kana')

def info(q, lon, lat):
    """Country: the item's P17 (kept even where the atlas's point falls over a border, as at
    Passau or Konstanz), except that a point inside a dependency of the P17 country (Hong Kong,
    Puerto Rico) takes the dependency; with no P17, the country the point is in."""
    f = F.get(q) if q else None
    co, how = country_at(lon, lat)
    p17 = f['p17'] if f else []
    note = None
    if p17 and co in p17: country = co
    elif p17 and co and how == 'in' and any(co in DEP.get(p, ()) for p in p17): country = co; note = 'dependency'
    elif p17:
        country = p17[0]
        if co: note = 'p17-vs-point'
    else: country = co; note = None if co else 'no-country'
    return f, country, co, p17, note

out = []
for l in lines:
    f, country, co, p17, note = info(l['qid'], l['lon'], l['lat'])
    lang = LANGS.get(country, {}).get('lang') if country else None
    o = {'key': l['key'], 'name': l['name'], 'qid': l['qid'], 'lon': l['lon'], 'lat': l['lat'], 'country': country, 'lang': lang,
         'script': LANGS[country]['script'] if lang else None, 'label': None, 'label_code': None, 'native': [], 'official': [], 'roman': {}, 'en': None, 'mul': None}
    if f:
        if lang:
            o['label'], o['label_code'] = None, None
            for c in chain(lang):
                if f['labels'].get(c): o['label'], o['label_code'] = f['labels'][c], c; break
        o['native'] = f['native']; o['official'] = f['official']
        o['roman'] = {k: v for k, v in f['roman'].items()}
        if f['translit']: o['roman']['translit'] = f['translit']
        o['en'] = f['labels'].get('en'); o['mul'] = f['labels'].get('mul')
    if note: o['country_note'] = note
    if note == 'p17-vs-point': o['country_point'] = co
    if p17 and country not in p17: o['country_p17'] = p17
    if l.get('historic'):
        o['historic'] = True; o['main'] = l['main']; o['years'] = l['years']
    if 'found' in l: o['found'] = l['found']
    if l.get('found'): o['found_km'] = l['found_km']
    o['id'] = l['id']
    a = l.get('alt_qid')
    if a:
        af = F[a]; al = None
        if lang:
            for c in chain(lang):
                if af['labels'].get(c): al = af['labels'][c]; break
        o['alt'] = {'qid': a, 'km': l['alt_km'], 'en': af['labels'].get('en'), 'label': al, 'native': af['native'], 'official': af['official'], 'roman': af['roman']}
    out.append(o)
jl_write(os.path.join(OUT, 'cities.jsonl' if not LIMIT else 'cities-trial.jsonl'), out)
from collections import Counter
print(len(out), 'lines;', sum(1 for o in out if o['qid']), 'with an item;', sum(1 for o in out if o['label']), 'with a label in their language;',
      Counter(o.get('country_note') for o in out))
