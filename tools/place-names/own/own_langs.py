"""Stage 1b: languages.json. For each ISO 3166-1 alpha-2 code: the principal language,
from Wikidata's P37 when it names one language, otherwise from own_lang_choices.py.
Needs out/languages-raw.json (own_langs_fetch.py). Writes out/languages.json."""
import json, os, re
from own_wd import sparql, qid, val, lit, OUT, script_of, log
from own_lang_choices import C

raw = json.load(open(os.path.join(OUT, 'languages-raw.json')))

def norm(code):
    if not code: return None
    c = code.lower()
    c = {'en-au': 'en', 'en-gb': 'en', 'zh-cn': 'zh', 'zh-tw': 'zh', 'fa-af': 'fa', 'ko-kp': 'ko', 'nrf-je': 'nrf'}.get(c, c)
    return c

res = {}
missing = []
for iso, c in sorted(raw.items()):
    codes = sorted({norm(o['code']) for o in c['official'] if norm(o['code'])})
    cand = [{'code': norm(o['code']), 'qid': o['qid'], 'name': o['name']} for o in c['official']]
    if iso in C:
        lang, scr, note = C[iso]
        basis = 'p37' if codes == [lang] else 'manual'
    elif len(codes) == 1:
        lang, scr, note, basis = codes[0], None, '', 'p37'
    else:
        missing.append((iso, c['en'], codes)); continue
    res[iso] = {'qid': c['qid'], 'country': c['en'], 'lang': lang, 'script': (scr or script_of(lang)) if lang else None,
                'basis': basis, 'note': note, 'p37': [x['code'] or x['qid'] for x in cand]}
    if lang and codes and lang not in codes:
        res[iso]['not_in_p37'] = True
if missing:
    raise SystemExit('no choice for: %s' % missing)
# language names (English) and items by code
codes = sorted({r['lang'] for r in res.values() if r['lang']})
Q = 'SELECT ?code ?l ?n ?sl WHERE { VALUES ?code { %s } ?l wdt:P424 ?code; wikibase:sitelinks ?sl. OPTIONAL { ?l rdfs:label ?n FILTER(lang(?n)="en") } }' % ' '.join(lit(x) for x in codes)
best = {}
for r in sparql(Q):
    k = val(r, 'code'); sl = int(val(r, 'sl'))
    if k not in best or sl > best[k][2]: best[k] = (qid(val(r, 'l')), val(r, 'n'), sl)
for iso, r in res.items():
    if r['lang']:
        b = best.get(r['lang'])
        r['name'] = b[1] if b else {'tkl': 'Tokelauan'}.get(r['lang'])
        r['lang_qid'] = b[0] if b else None
        if not b: log('no language item for', r['lang'], iso)
    else:
        r['name'] = None
# order keys the way the brief shows
out = {iso: {'qid': r['qid'], 'lang': r['lang'], 'script': r['script'], 'name': r['name'], **{k: v for k, v in r.items() if k not in ('qid', 'lang', 'script', 'name')}} for iso, r in res.items()}
json.dump(out, open(os.path.join(OUT, 'languages.json'), 'w'), ensure_ascii=False, indent=1, sort_keys=True)
from collections import Counter
print(len(out), 'codes;', Counter(r['basis'] for r in out.values()), 'languages:', len(codes))
print('arguable:', sum(1 for r in out.values() if r['note'].startswith('ARGUABLE')))
print('not in P37:', [(i, r['lang']) for i, r in out.items() if r.get('not_in_p37')])
