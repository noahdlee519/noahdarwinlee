"""Stage 4: divisions.jsonl, one line per first-level division the page names.

Reads chronia/data/divisions.json and the region files it lists. A division is matched to a
Natural Earth admin-1 feature by country and name (as ne_match_c.py does: the feature's name or English name only; alternative names collide, as
Burgundy and Nièvre do), which gives its Wikidata item and `name_local`; a division with no
match is searched by English label within 150 km of the label point, among administrative
areas ("found": true). Run: python3 own_divisions.py   (needs fetch_ne_own.sh first)"""
import json, os, re, unicodedata
from own_wd import DATA, OUT, NE, jl_write, log, chain
from own_search import search
from own_facts import facts
from own_geo import country_at

LANGS = json.load(open(os.path.join(OUT, 'languages.json')))
LABEL_LANGS = sorted({c for r in LANGS.values() if r['lang'] for c in chain(r['lang'])} | {'en', 'mul', 'zu', 'sg', 'ss'})  # zu, sg, ss: rule-literal languages of ZA, CF, SZ, kept so a judge can see their labels

def norm(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower())

ne = json.load(open(os.path.join(NE, 'ne_10m_admin_1_states_provinces.geojson')))
A1 = {}
for ft in ne['features']:
    p = {k.lower(): v for k, v in ft['properties'].items()}
    iso = (p.get('iso_a2') or '').upper()
    for n in (p.get('name'), p.get('name_en')):   # the feature's own names only: alternative names collide (Burgundy -> Nievre)
        if n and norm(n): A1.setdefault((iso, norm(n)), p)
di = json.load(open(os.path.join(DATA, 'divisions.json')))
recs = {}
for reg in di['regions']:
    d = json.load(open(os.path.join(DATA, reg[5])))
    for row in d['rows']:
        k = 'div|%s|%s' % (reg[0], row[0])
        if k in recs: continue
        lab = d['labels'][row[3]] if row[3] is not None and row[3] < len(d['labels']) else None
        recs[k] = {'key': k, 'name': row[0], 'region': reg[0], 'lon': lab[0] if lab else None, 'lat': lab[1] if lab else None}
log(len(recs), 'divisions')
REGION_COUNTRY = {'prussia': None}
for r in recs.values():
    iso = REGION_COUNTRY.get(r['region'], r['region'].upper())
    if iso is None and r['lon'] is not None:
        iso = country_at(r['lon'], r['lat'])[0]
    r['country'] = iso
    m = A1.get(((iso or ''), norm(r['name']))) if iso else None
    if m:
        r['ne_name'] = m.get('name'); r['name_local'] = m.get('name_local') or None; r['qid'] = m.get('wikidataid') or None; r['ne_match'] = True
        r['found'] = False
    else:
        r['ne_match'] = False; r['qid'] = None; r['name_local'] = None
need = [(k, r['name'], r['lon'], r['lat'], 150) for k, r in recs.items() if not r['qid'] and r['lon'] is not None]
hits = search(need, 'admin')
for k, h in hits.items():
    recs[k]['qid'] = h[0]; recs[k]['found'] = True; recs[k]['found_km'] = round(h[1], 1)
for r in recs.values():
    if 'found' not in r: r['found'] = False
F = facts({r['qid'] for r in recs.values() if r['qid']}, LABEL_LANGS)
out = []
for r in recs.values():
    lang = LANGS.get(r['country'], {}).get('lang') if r['country'] else None
    f = F.get(r['qid']) if r['qid'] else None
    label = lcode = None
    if f and lang:
        for c in chain(lang):
            if f['labels'].get(c): label, lcode = f['labels'][c], c; break
    out.append({'key': r['key'], 'name': r['name'], 'region': r['region'], 'country': r['country'], 'lang': lang,
                'script': LANGS[r['country']]['script'] if lang else None, 'qid': r['qid'], 'label': label, 'label_code': lcode,
                'name_local': r['name_local'], 'ne_name': r.get('ne_name'), 'native': f['native'] if f else [], 'official': f['official'] if f else [],
                'roman': ({**f['roman'], **({'translit': f['translit']} if f['translit'] else {})}) if f else {},
                'en': f['labels'].get('en') if f else None, 'mul': f['labels'].get('mul') if f else None,
                'ne_match': r['ne_match'], 'found': r['found'], **({'found_km': r['found_km']} if r.get('found_km') is not None else {}),
                'lon': r['lon'], 'lat': r['lat']})
jl_write(os.path.join(OUT, 'divisions.jsonl'), out)
print(len(out), 'divisions;', sum(1 for o in out if o['ne_match']), 'matched to Natural Earth;', sum(1 for o in out if o['found']), 'found by search;',
      sum(1 for o in out if o['qid']), 'with an item;', sum(1 for o in out if o['label']), 'with a label in their language;', sum(1 for o in out if o['name_local']), 'with name_local')
