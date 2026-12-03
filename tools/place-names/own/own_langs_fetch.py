"""Stage 1a: every modern country and territory (items with an ISO 3166-1 alpha-2 code
and not dissolved) with its official languages (P37) from Wikidata. Writes
$OWN_WORK/out/languages-raw.json. Run: python3 own_langs_fetch.py"""
import json, os
from own_wd import sparql, qid, val, OUT, log

Q = '''SELECT ?c ?iso ?cl ?st ?lang ?code ?ll ?rank ?sp ?ws WHERE {
  ?c wdt:P297 ?iso. FILTER NOT EXISTS { ?c wdt:P576 [] }
  OPTIONAL { ?c rdfs:label ?cl FILTER(lang(?cl)="en") }
  OPTIONAL { ?c p:P37 ?st. ?st ps:P37 ?lang. ?st wikibase:rank ?rank. FILTER(?rank != wikibase:DeprecatedRank)
    FILTER NOT EXISTS { ?st pq:P582 [] }
    OPTIONAL { ?lang wdt:P424 ?code } OPTIONAL { ?lang rdfs:label ?ll FILTER(lang(?ll)="en") }
    OPTIONAL { ?lang wdt:P1098 ?sp } OPTIONAL { ?lang wdt:P282/wdt:P506 ?ws } }
}'''
rows = sparql(Q)
out = {}
for r in rows:
    iso = val(r, 'iso')
    c = out.setdefault(iso, {'qid': qid(val(r, 'c')), 'en': val(r, 'cl'), 'official': {}})
    if val(r, 'lang'):
        l = qid(val(r, 'lang'))
        o = c['official'].setdefault(l, {'qid': l, 'code': val(r, 'code'), 'name': val(r, 'll'), 'speakers': None, 'rank': val(r, 'rank').rsplit('#', 1)[1]})
        if val(r, 'sp'):
            o['speakers'] = max(float(val(r, 'sp')), o['speakers'] or 0)
# several items can share a code (e.g. a country and its disputed twin): report
bycode = {}
for iso, c in out.items():
    c['official'] = list(c['official'].values())
print(len(out), 'ISO codes;', sum(1 for c in out.values() if not c['official']), 'without P37;',
      sum(1 for c in out.values() if len(c['official']) > 1), 'with several')
json.dump(out, open(os.path.join(OUT, 'languages-raw.json'), 'w'), ensure_ascii=False, indent=1, sort_keys=True)
