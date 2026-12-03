"""Stage 3: polities.jsonl, one line per state (people rows are skipped; the 27 hunter-gatherer
rows, flag 2, are kept with "flag": 2 so a reader can skip them, as the brief counts 2,668).

Titles resolve to items through English Wikipedia sitelinks (as wd_pol.py does). A name whose
title does not resolve, or whose item is not an exact match, is also looked up by exact English
label among items with at least three sitelinks (as wd_pol2.py does) and reported as "alt_qid".
Run: python3 own_polities.py"""
import json, os, re
from own_wd import DATA, OUT, jl_write, log, sparql, qid, val, lit, batched
from own_facts import facts

LABEL_LANGS = ('la grc el de fr it es pt ca oc nl da sv no nb nn is fi et lv lt pl cs sk hu ro bg sr hr bs sl mk sq uk be ru tr ota az ka hy he ar fa ku ur '
               'hi bn pa mr gu ta te kn ml si ne bo my th lo km vi id ms jv tl zh zh-hant zh-hans zh-cn zh-tw zh-hk ja ko mn kk uz tk ky tg ps am ti so sw ha yo ig zu xh af mg '
               'qu ay gn nah ga gd cy br eu mt lb rm fy sa pi cop akk sux egy got non ang fro gmh en mul pt-br sr-ec sr-el fil yue').split()

e = json.load(open(os.path.join(DATA, 'eras.json')))
P = [p for p in e['polities'] if p[4] != 1]
log(len(P), 'states of', len(e['polities']))

def titles(p):
    t = p[3]
    if isinstance(t, str): return [t]
    return [x[1] for x in t if x[1]]

allt = sorted({t for p in P for t in titles(p) if t})
res = {}
rows = batched(allt, lambda b: 'SELECT ?t ?item WHERE { VALUES ?t { %s } ?a schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t }' % ' '.join(lit(t) + '@en' for t in b), 150)
for r in rows: res[val(r, 't')] = qid(val(r, 'item'))
log(len(allt), 'titles,', len(res), 'resolved')

names = sorted({p[0] for p in P})
alt = {}
rows = batched(names, lambda b: '''SELECT ?n ?item ?sl WHERE { VALUES ?n { %s } ?item rdfs:label ?n; wikibase:sitelinks ?sl.
  FILTER(?sl >= 3) FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 } FILTER NOT EXISTS { ?item wdt:P31 wd:Q16521 } FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }''' % ' '.join(lit(n) + '@en' for n in b), 120)
for r in rows:
    n = val(r, 'n'); sl = int(val(r, 'sl')); q = qid(val(r, 'item'))
    if n not in alt or sl > alt[n][1]: alt[n] = (q, sl)

def pick_wiki(p):
    ts = titles(p)
    for t in ts:
        if t == p[0]: return t
    return ts[-1] if ts else None

recs = []
for p in P:
    w = pick_wiki(p)
    q = res.get(w); via = 'title' if q else None
    if not q:
        for t in titles(p):
            if res.get(t): q = res[t]; via = 'other-title'; break
    rec = {'key': 'pol|' + p[0], 'name': p[0], 'wiki': w, 'qid': q, 'qid_via': via, 'flag': p[4]}
    if isinstance(p[3], list): rec['wiki_all'] = [[x[0], x[1], res.get(x[1])] for x in p[3]]
    rng = [x for x in (p[5], p[6]) if x]
    rec['first'] = min(x[0] for x in rng) if rng else None
    rec['last'] = max(x[1] for x in rng) if rng else None
    rec['modern'] = p[5]; rec['dated'] = p[6]
    recs.append(rec)

qs = {r['qid'] for r in recs if r['qid']} | {alt[r['name']][0] for r in recs if r['name'] in alt}
F = facts(qs, LABEL_LANGS, with_p37=True)
for r in recs:
    f = F.get(r['qid']) if r['qid'] else None
    en = f['labels'].get('en') if f else None
    nm = r['name'].casefold()   # case-insensitive: Tokugawa Shogunate | Tokugawa shogunate
    r['exact'] = bool(f) and ((en or '').casefold() == nm or (r['wiki'] or '').replace('_', ' ').casefold() == nm)
    a = alt.get(r['name'])
    if a and (not f or a[0] != r['qid']) and not r['exact']:
        r['alt_qid'] = a[0]; r['alt_sitelinks'] = a[1]
        af = F[a[0]]
        r['alt'] = {'qid': a[0], 'en': af['labels'].get('en'), 'sl': af['sl'], 'official_langs': af['p37'], 'country': af['p17'], 'native': af['native'], 'official': af['official'], 'labels': af['labels']}
    r['official_langs'] = f['p37'] if f else []
    r['native'] = f['native'] if f else []
    r['official'] = f['official'] if f else []
    r['country'] = f['p17'] if f else []
    r['country_q'] = f['p17q'] if f else []
    r['sitelinks'] = f['sl'] if f else None
    r['en'] = en
    r['roman'] = ({**f['roman'], **({'translit': f['translit']} if f['translit'] else {})}) if f else {}
    r['labels'] = f['labels'] if f else {}
jl_write(os.path.join(OUT, 'polities.jsonl'), recs)
from collections import Counter
print(len(recs), 'states;', sum(1 for r in recs if r['qid']), 'with an item;', sum(1 for r in recs if r['exact']), 'exact;', sum(1 for r in recs if r.get('alt_qid')), 'with a label-search alternative;',
      sum(1 for r in recs if r['official_langs']), 'with P37;', Counter(r['qid_via'] for r in recs))
