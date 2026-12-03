"""Fetch the facts about a set of Wikidata items that the own-language names are chosen from:
labels in chosen languages, native labels (P1705), official names (P1448), romanisations,
countries (P17), official languages (P37), and sitelink counts. Everything goes through the
cached, polite client in own_wd.py, in batches of at most 200 items."""
from own_wd import sparql, qid, val, lit, batched, log

ROMAN = {  # property -> key in the output's "roman"
    'P2441': 'hepburn', 'P1721': 'pinyin', 'P2125': 'rr_korean', 'P2183': 'iso9', 'P1814': 'kana',
}


def _vals(b):
    return ' '.join('wd:' + x for x in b)


def facts(qids, label_langs, B=200, with_p37=False):
    qids = sorted(set(qids))
    F = {q: {'labels': {}, 'native': [], 'official': [], 'roman': {}, 'translit': [], 'p17': [], 'p17q': [], 'p37': [], 'sl': None} for q in qids}
    # P17 with the country's ISO code, and sitelinks
    rows = batched(qids, lambda b: 'SELECT DISTINCT ?item ?c ?iso ?sl WHERE { VALUES ?item { %s } OPTIONAL { ?item wdt:P17 ?c. OPTIONAL { ?c wdt:P297 ?iso } } OPTIONAL { ?item wikibase:sitelinks ?sl } }' % _vals(b), B)
    for r in rows:
        f = F[qid(val(r, 'item'))]
        if val(r, 'sl'): f['sl'] = int(val(r, 'sl'))
        if val(r, 'c'):
            c = qid(val(r, 'c'))
            if c not in f['p17q']: f['p17q'].append(c)
            if val(r, 'iso') and val(r, 'iso') not in f['p17']: f['p17'].append(val(r, 'iso'))
    # native labels and official names, with transliteration qualifiers (P2440)
    for prop, key in (('P1705', 'native'), ('P1448', 'official')):
        rows = batched(qids, lambda b: 'SELECT DISTINCT ?item ?v ?tr WHERE { VALUES ?item { %s } ?item p:%s ?s. ?s ps:%s ?v. OPTIONAL { ?s pq:P2440 ?tr } }' % (_vals(b), prop, prop), B)
        for r in rows:
            f = F[qid(val(r, 'item'))]
            v = r['v']
            ent = [v.get('xml:lang'), v['value']]
            if ent not in f[key]: f[key].append(ent)
            if val(r, 'tr'):
                t = {'of': prop, 'tag': v.get('xml:lang'), 'text': v['value'], 'tr': val(r, 'tr')}
                if t not in f['translit']: f['translit'].append(t)
    # romanisations
    rows = batched(qids, lambda b: 'SELECT DISTINCT ?item ?p ?v WHERE { VALUES ?item { %s } VALUES ?p { %s } ?item ?p ?v }' % (_vals(b), ' '.join('wdt:' + p for p in ROMAN)), B)
    for r in rows:
        p = val(r, 'p').rsplit('/', 1)[1]
        L = F[qid(val(r, 'item'))]['roman'].setdefault(ROMAN[p], [])
        if val(r, 'v') not in L: L.append(val(r, 'v'))
    # official languages (states)
    if with_p37:
        rows = batched(qids, lambda b: 'SELECT DISTINCT ?item ?code ?lg WHERE { VALUES ?item { %s } ?item wdt:P37 ?lg. OPTIONAL { ?lg wdt:P424 ?code } }' % _vals(b), B)
        for r in rows:
            L = F[qid(val(r, 'item'))]['p37']
            e = val(r, 'code') or qid(val(r, 'lg'))
            if e not in L: L.append(e)
    # labels
    langs = sorted(set(label_langs))
    rows = batched(qids, lambda b: 'SELECT ?item ?l WHERE { VALUES ?item { %s } ?item rdfs:label ?l FILTER(lang(?l) IN (%s)) }' % (_vals(b), ','.join(lit(x) for x in langs)), 100)
    for r in rows:
        F[qid(val(r, 'item'))]['labels'][r['l']['xml:lang']] = r['l']['value']
    return F
