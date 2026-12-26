"""Fill CHRONIA's town names that the main build left in English (26 December 2026).

The main build finds a town's Wikidata item through Natural Earth or by its exact English label within 30 km, and keeps
only items typed as settlements. That missed about 1,600 towns: ancient sites typed as ruins or archaeological sites
(Harappa, Angkor, Carthage), spellings that are Wikidata's alternative names (Pergamum, Pagan), and towns added to the
data after the names were built. This step searches again for the towns and earlier names that have no name in Russian,
Chinese, Japanese, or Korean, and adds what it finds to the `city` key of each language file, without overriding a name
already there.

  python3 fill_c.py search      # finds items, into wd/fill-cands.json (needs query.wikidata.org)
  python3 fill_c.py labels      # fetches labels and Wikipedia titles, into wd/fill-labels.json
  python3 fill_c.py apply ../../chronia/lang   # writes fill-c.json (committed) and the language files

`fill-c.json` keeps the items chosen, `"<name>|<lon>|<lat>": "Q…"`, so `apply` can be run again without the network
after the main build rewrites the language files. `fill-c-manual.json` overrides it: a Q-id, or "" to leave a town out.
"""
import json, os, re, sys, time
from wd import sparql, lit
from clean import clean

REPO = os.environ.get('REPO', '../..')
C = REPO + '/chronia/data/'
L = ['es', 'fr', 'de', 'nl', 'it', 'pt', 'cs', 'pl', 'tr', 'ru', 'zh', 'ja', 'ko']
CHECK = ['ru', 'zh', 'ja', 'ko']  # the languages in another script show a gap plainly
# Kinds of item a town may be: a settlement, a fortification, a castle, a monastery (Iona, Cluny, Lindisfarne), and the
# ancient kinds, a ruin or archaeological site, an ancient city, an abandoned village. ("Former administrative entity"
# was tried and dropped: it takes in kingdoms, dioceses, and dynasties, so Yin became the Shang dynasty.)
ANCIENT = ['Q839954', 'Q109607', 'Q15661340', 'Q350895']
TYPES = ['Q486972', 'Q57821', 'Q23413', 'Q44613', 'Q160742'] + ANCIENT
# A second choice, after every item of the kinds above: an island (Elephantine, Delos) or a county-level city of China
# (Qufu). Administrative units in general were tried and dropped: they brought in states and districts (Goa State, the
# borough of Maidstone).
WEAK = ['Q23442', 'Q1500350']
LANGTAG = {'zh': ['zh-hans', 'zh-cn', 'zh', 'zh-hant', 'zh-tw', 'zh-hk'], 'pt': ['pt-br', 'pt']}


def towns():
    """Every (name, lon, lat, radius km) a town shows, with its Wikidata id or None."""
    out = []
    for f in ['cities-dated.json', 'cities-dated-minor.json']:
        for r in json.load(open(C + f))['rows']:
            q = r[8] if len(r) > 8 and r[8] else None
            old = r[5] is not None or (r[4] is not None and r[4] < 500)
            out.append((r[1], r[2], r[3], 50 if old else 30, q, False))
            for st in (r[7] if len(r) > 7 and r[7] else []):
                if st[1] != r[1]: out.append((st[1], r[2], r[3], 50, q, True))
    return out


def has(tabs, name, q):
    return all((q and t.get('q', {}).get(q + '|' + name)) or t.get('city', {}).get(name) for t in tabs)


def key(n, lon, lat): return '%s|%r|%r' % (n, lon, lat)


def search(outdir):
    tabs = [json.load(open('%s/places-%s.json' % (outdir, l))) for l in CHECK]
    todo = {}
    for n, lon, lat, mx, q, early in towns():
        if not has(tabs, n, q): todo[key(n, lon, lat)] = (n, lon, lat, mx)
    dst = 'wd/fill-cands.json'
    res = json.load(open(dst)) if os.path.exists(dst) else {}
    items = [(k,) + v for k, v in todo.items() if k not in res]
    print('to search', len(items), 'of', len(todo), file=sys.stderr)
    B = 60
    for i in range(0, len(items), B):
        b = items[i:i + B]
        # The language tags are written into the literals: built in the query, they keep it from using the label index.
        vals = ' '.join('(%s %s@%s "Point(%r %r)"^^geo:wktLiteral %d)' % (lit(k), lit(n), lg, float(lon), float(lat), mx)
                        for k, n, lon, lat, mx in b for lg in ('en', 'mul'))
        q = ('SELECT ?k ?item ?d WHERE { VALUES (?k ?n ?pt ?max) { %s } '
             '{ ?item rdfs:label ?n } UNION { ?item skos:altLabel ?n } '
             '?item wdt:P625 ?c. BIND(geof:distance(?c, ?pt) AS ?d) FILTER(?d < ?max) }') % vals
        try: rows = sparql(q)
        except Exception as e: print('fail', i, e, file=sys.stderr); continue
        for k, *_ in b: res.setdefault(k, {})
        for r in rows:
            k = r['k']['value']; it = r['item']['value'].rsplit('/', 1)[1]; d = float(r['d']['value'])
            if it not in res[k] or d < res[k][it]: res[k][it] = round(d, 2)
        if (i // B) % 5 == 0:
            json.dump(res, open(dst, 'w'), ensure_ascii=False); print(i, len(items), file=sys.stderr, flush=True)
        time.sleep(0.3)
    json.dump(res, open(dst, 'w'), ensure_ascii=False)
    # Types, for every candidate.
    tdst = 'wd/fill-types.json'
    typed = json.load(open(tdst)) if os.path.exists(tdst) else {}
    qs = sorted({it for v in res.values() for it in v} - {x for x, t in typed.items() if isinstance(t, str) or t is None})
    for i in range(0, len(qs), 250):
        b = qs[i:i + 250]
        got = {}
        for kind, roots in (('a', ANCIENT), ('s', TYPES), ('w', WEAK)):
            q = 'SELECT DISTINCT ?item WHERE { VALUES ?item { %s } VALUES ?root { %s } ?item wdt:P31/wdt:P279* ?root }' % (
                ' '.join('wd:' + x for x in b), ' '.join('wd:' + t for t in roots))
            try: got[kind] = {r['item']['value'].rsplit('/', 1)[1] for r in sparql(q)}
            except Exception as e: print('fail types', i, e, file=sys.stderr); got = None; break
        if got is None: continue
        for x in b: typed[x] = 'a' if x in got['a'] else 's' if x in got['s'] else 'w' if x in got['w'] else None
        json.dump(typed, open(tdst, 'w')); time.sleep(0.2)
    found = sum(1 for v in res.values() if any(typed.get(it) for it in v))
    print('searched', len(res), 'with a typed item', found, file=sys.stderr)


def close(n, d):
    """Whether the town's name is the item's own English name or a close spelling of it (Pergamum and Pergamon, Pagan and
    Bagan, ratio at least 0.75). Matched only through Wikidata's alternative names, an item was otherwise often the place
    under another era's name (Zancle as Messana, Jianye as Jiankang, Augustodunum as Autun, Stalingrad as Volgograd),
    which would undo the dated names, or another thing of that name (Calagurris as its mint)."""
    import difflib, unicodedata
    f = lambda x: unicodedata.normalize('NFKD', x or '').encode('ascii', 'ignore').decode().lower()
    return any(x and (x == n or difflib.SequenceMatcher(None, f(n), f(x)).ratio() >= 0.75) for x in (d.get('en'), d.get('mul')))


def chosen():
    """The items of a fitting kind whose English name is the town's or close to it (`close`), settlements and sites
    first, each group by distance. An earlier name never takes the town's present item."""
    res = json.load(open('wd/fill-cands.json')); typed = json.load(open('wd/fill-types.json'))
    lab = json.load(open('wd/fill-labels.json')) if os.path.exists('wd/fill-labels.json') else {}
    early = {key(n, lon, lat): q for n, lon, lat, mx, q, e in towns() if e}
    out = {}
    for k, v in res.items():
        n = k.split('|')[0]
        ok = sorted((typed[it] == 'w', d, it) for it, d in v.items() if typed.get(it))
        ok = [o for o in ok if o[2] != early.get(k) and close(n, lab.get(o[2], {}))]
        if ok: out[k] = [o[2] for o in ok]
    return out


def labels():
    res = json.load(open('wd/fill-cands.json')); typed = json.load(open('wd/fill-types.json'))
    ids = sorted({it for v in res.values() for it in v if typed.get(it)})
    dst = 'wd/fill-labels.json'
    lab = json.load(open(dst)) if os.path.exists(dst) else {}
    ids = [x for x in ids if x not in lab]
    tags = sorted({t for l in L for t in LANGTAG.get(l, [l])} | {'en', 'mul'})
    wikis = {'ru': 'ru', 'zh': 'zh', 'ja': 'ja', 'ko': 'ko'}
    for i in range(0, len(ids), 200):
        b = ids[i:i + 200]
        q = ('SELECT ?item ?l WHERE { VALUES ?item { %s } ?item rdfs:label ?l. FILTER(LANG(?l) IN (%s)) }') % (
            ' '.join('wd:' + x for x in b), ','.join(lit(t) for t in tags))
        q2 = ('SELECT ?item ?t ?w WHERE { VALUES ?item { %s } ?a schema:about ?item; schema:name ?t; schema:isPartOf ?w. '
              'FILTER(?w IN (%s)) }') % (' '.join('wd:' + x for x in b), ','.join('<https://%s.wikipedia.org/>' % w for w in wikis.values()))
        try: rows, rows2 = sparql(q), sparql(q2)
        except Exception as e: print('fail', i, e, file=sys.stderr); continue
        for x in b: lab.setdefault(x, {})
        for r in rows:
            lab[r['item']['value'].rsplit('/', 1)[1]][r['l']['xml:lang']] = r['l']['value']
        for r in rows2:
            w = re.match(r'https://(\w+)\.', r['w']['value']).group(1)
            lab[r['item']['value'].rsplit('/', 1)[1]]['wiki:' + w] = r['t']['value']
        json.dump(lab, open(dst, 'w'), ensure_ascii=False); time.sleep(0.3)
    print('labels for', len(lab), file=sys.stderr)


def pick(l, d):
    for t in LANGTAG.get(l, [l]):
        if d.get(t): return d[t]
    return d.get('wiki:' + l)


def apply(outdir):
    if os.path.exists('wd/fill-cands.json'):
        ch = chosen()
        json.dump(dict(sorted(ch.items())), open('fill-c.json', 'w'), ensure_ascii=False, indent=0)
    ch = json.load(open('fill-c.json'))
    man = json.load(open('fill-c-manual.json')) if os.path.exists('fill-c-manual.json') else {}
    ch.update(man)
    lab = json.load(open('wd/fill-labels.json')) if os.path.exists('wd/fill-labels.json') else {}
    if lab:
        keep = {q: lab[q] for q in sorted({x for v in ch.values() for x in ([v] if isinstance(v, str) else v)}) if q in lab}
        json.dump(keep, open('fill-c-labels.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    lab = json.load(open('fill-c-labels.json'))
    for l in L:
        fn = '%s/places-%s.json' % (outdir, l)
        t = json.load(open(fn)); city = t.setdefault('city', {}); q = t.get('q', {})
        # A name is filled only where every town of that name still lacking it agrees on the translation.
        want = {}
        for n, lon, lat, mx, qid, early in towns():
            if (qid and q.get(qid + '|' + n)) or n in city: continue
            items = ch.get(key(n, lon, lat)) or []
            if isinstance(items, str): items = [items] if items else []
            # The first item, settlements and sites before units and islands and each by distance, with a name in
            # the language: the nearest is often a newer duplicate with no labels (Delos, Tyre).
            # The first item with a label in the language decides, even when it is the English name, so a town whose
            # name is the same does not fall through to a district of that name.
            first = next((pick(l, lab.get(it, {})) for it in items if pick(l, lab.get(it, {}))), None)
            name = clean(l, first, n, 'cityname')
            if name: want.setdefault(n, set()).add(name)
        added = 0
        for n, s in want.items():
            if len(s) == 1: city[n] = next(iter(s)); added += 1
        json.dump(t, open(fn, 'w'), ensure_ascii=False, separators=(',', ':'))
        print(l, 'added', added, file=sys.stderr)


if __name__ == '__main__':
    cmd = sys.argv[1]
    os.makedirs('wd', exist_ok=True)
    if cmd == 'search': search(sys.argv[2] if len(sys.argv) > 2 else REPO + '/chronia/lang')
    elif cmd == 'labels': labels()
    elif cmd == 'apply': apply(sys.argv[2])
