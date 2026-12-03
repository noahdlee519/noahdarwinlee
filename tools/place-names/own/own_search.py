"""Find a Wikidata item for a place that has none, the way wd_search.py does: an item whose
English label (then its `mul` label) equals the name, with coordinates within a distance of the
point, and of the right kind (a settlement, an administrative area). Unlike wd_search.py every
candidate is kept until its type is checked, and the nearest one of the right type wins."""
from own_wd import sparql, qid, val, lit, batched, log

ROOTS = {'settle': ('Q486972',), 'admin': ('Q56061', 'Q82794', 'Q10864048', 'Q192611')}


def _typed(cands, kind):
    cands = sorted(cands)
    roots = ' '.join('wd:' + r for r in ROOTS[kind])
    rows = batched(cands, lambda b: 'SELECT DISTINCT ?item WHERE { VALUES ?item { %s } VALUES ?root { %s } ?item wdt:P31/wdt:P279* ?root }' % (' '.join('wd:' + x for x in b), roots), 150)
    return {qid(val(r, 'item')) for r in rows}


def search(items, kind):
    """items: list of (key, name, lon, lat, max_km). -> {key: (qid, km, "en"|"mul")}. geof:distance answers in km."""
    found = {}
    for lang in ('en', 'mul'):
        todo = [r for r in items if r[0] not in found]
        log('search', lang, len(todo))
        def build(b):
            vals = ' '.join('(%s %s "Point(%r %r)"^^geo:wktLiteral %d)' % (lit(r[0]), lit(r[1]) + '@' + lang, float(r[2]), float(r[3]), r[4]) for r in b)
            return 'SELECT ?k ?item ?d WHERE { VALUES (?k ?n ?pt ?max) { %s } ?item rdfs:label ?n; wdt:P625 ?c. BIND(geof:distance(?c, ?pt) AS ?d) FILTER(?d < ?max) }' % vals
        rows = batched(todo, build, 150)
        cand = {}
        for r in rows:
            cand.setdefault(val(r, 'k'), []).append((qid(val(r, 'item')), float(val(r, 'd'))))
        typed = _typed({q for v in cand.values() for q, d in v}, kind) if cand else set()
        for k, v in cand.items():
            v = [x for x in v if x[0] in typed]
            if v:
                q, d = min(v, key=lambda x: x[1])
                found[k] = (q, d, lang)
    return found
