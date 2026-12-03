"""Shared helpers for the own-language (endonym) lookups.

A polite Wikidata query-service client: descriptive User-Agent, a pause between
real requests, retries with back-off on 429 and 5xx, and every response cached on
disk (keyed by a hash of the query) so a re-run fetches nothing twice.
"""
import hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'CHRONIA-own-names/1.0 (historical atlas; endonym lookup; https://chroniaatlas.com)'
WORK = os.environ.get('OWN_WORK', '/home/claude/work/own')
REPO = os.environ.get('REPO', os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')))
DATA = os.path.join(REPO, 'chronia', 'data')
CACHE = os.path.join(WORK, 'wd')
OUT = os.path.join(WORK, 'out')
NE = os.path.join(WORK, 'ne')
PAUSE = float(os.environ.get('OWN_PAUSE', '1.0'))
for d in (CACHE, OUT, NE):
    os.makedirs(d, exist_ok=True)

_last = [0.0]


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def sparql(q, tries=6):
    """Run one SPARQL query; returns the list of bindings. Cached on disk."""
    h = hashlib.sha256(q.encode()).hexdigest()[:40]
    fn = os.path.join(CACHE, h + '.json')
    if os.path.exists(fn):
        return json.load(open(fn))
    data = urllib.parse.urlencode({'query': q, 'format': 'json'}).encode()
    err = None
    for i in range(tries):
        wait = _last[0] + PAUSE - time.time()
        if wait > 0:
            time.sleep(wait)
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=data, headers={
                'User-Agent': UA, 'Accept': 'application/sparql-results+json',
                'Content-Type': 'application/x-www-form-urlencoded'})
            with urllib.request.urlopen(req, timeout=180) as r:
                res = json.load(r)['results']['bindings']
            _last[0] = time.time()
            tmp = fn + '.tmp'
            json.dump(res, open(tmp, 'w'), ensure_ascii=False)
            os.replace(tmp, fn)
            return res
        except urllib.error.HTTPError as e:
            _last[0] = time.time()
            err = 'HTTP %s' % e.code
            if e.code in (429, 503, 500, 502, 504):
                ra = e.headers.get('Retry-After')
                time.sleep(min(120, int(ra)) if ra and ra.isdigit() else 5 * 2 ** i)
            else:
                break
        except Exception as e:  # timeouts, resets
            _last[0] = time.time()
            err = str(e)[:100]
            time.sleep(5 * 2 ** i)
        log('retry', i, err)
    raise RuntimeError('sparql failed: %s' % err)


def lit(s):
    return json.dumps(s, ensure_ascii=False)


def qid(uri):
    return uri.rsplit('/', 1)[1]


def val(r, k):
    return r[k]['value'] if k in r else None


def batched(items, build, B=200, merge=None):
    """Run build(batch) -> query for each batch of at most B items; if a batch
    fails, halve it (smaller batches rather than dropped fields). Returns rows."""
    out = []

    def go(b):
        try:
            out.extend(sparql(build(b)))
        except RuntimeError as e:
            if len(b) == 1:
                log('GIVING UP on', b, e)
                raise
            log('splitting batch of', len(b))
            h = len(b) // 2
            go(b[:h]); go(b[h:])
    for i in range(0, len(items), B):
        go(items[i:i + B])
        if (i // B) % 5 == 0:
            log('  batch', i, '/', len(items))
    return out


# Wikidata codes to try for a language code the atlas uses, in order of preference.
LABEL_CHAIN = {
    'zh': ['zh-hans', 'zh-cn', 'zh', 'zh-sg', 'zh-my'],
    'zh-hant': ['zh-hant', 'zh-tw', 'zh-hk', 'zh'],
    'zh-hans': ['zh-hans', 'zh-cn', 'zh'],
    'nb': ['nb', 'no'], 'no': ['nb', 'no'],
    'pt': ['pt', 'pt-br'],
    'sr': ['sr', 'sr-ec', 'sr-el'],
    'ms': ['ms', 'ms-arab'],
    'tl': ['tl', 'fil'],
    'fa': ['fa', 'pes', 'prs'],
    'ku': ['ku', 'ku-latn', 'ckb', 'kmr'],
    'ar': ['ar', 'arz'],
    'de': ['de', 'de-ch'],
    'uz': ['uz', 'uz-latn'],
    'ro': ['ro', 'mo'],
    'mn': ['mn'], 'ky': ['ky'], 'kk': ['kk', 'kk-cyrl', 'kk-latn'], 'az': ['az'], 'tg': ['tg', 'tg-cyrl'],
}


def chain(lang):
    return LABEL_CHAIN.get(lang, [lang])


def pick(labels, lang):
    """Item's label in `lang` (using the fallback chain) or None. -> (text, code)."""
    for c in chain(lang):
        if labels.get(c):
            return labels[c], c
    return None, None


LATIN_LANGS_NOT = {  # languages whose principal script is not Latin (ISO 15924 by Wikidata code)
    'ru': 'Cyrl', 'uk': 'Cyrl', 'be': 'Cyrl', 'bg': 'Cyrl', 'sr': 'Cyrl', 'mk': 'Cyrl', 'kk': 'Cyrl', 'ky': 'Cyrl',
    'tg': 'Cyrl', 'mn': 'Cyrl', 'ab': 'Cyrl', 'os': 'Cyrl',
    'el': 'Grek', 'ka': 'Geor', 'hy': 'Armn', 'he': 'Hebr', 'yi': 'Hebr',
    'ar': 'Arab', 'fa': 'Arab', 'ur': 'Arab', 'ps': 'Arab', 'ku': 'Arab', 'ckb': 'Arab', 'sd': 'Arab', 'ug': 'Arab',
    'dv': 'Thaa', 'hi': 'Deva', 'ne': 'Deva', 'mr': 'Deva', 'sa': 'Deva', 'bn': 'Beng', 'pa': 'Guru', 'gu': 'Gujr',
    'ta': 'Taml', 'te': 'Telu', 'kn': 'Knda', 'ml': 'Mlym', 'si': 'Sinh', 'or': 'Orya', 'bo': 'Tibt', 'dz': 'Tibt',
    'my': 'Mymr', 'th': 'Thai', 'lo': 'Laoo', 'km': 'Khmr', 'zh': 'Hans', 'zh-hant': 'Hant', 'ja': 'Jpan',
    'ko': 'Kore', 'am': 'Ethi', 'ti': 'Ethi',
}


def script_of(lang):
    return LATIN_LANGS_NOT.get(lang, 'Latn')


LATIN_RE = re.compile(r"^[A-Za-zÀ-ɏḀ-ỿĀ-ſ'’ʻʼ`´\-. ,/&()0-9]+$")


def is_latin(s):
    """True if s is made only of Latin letters (with diacritics) and ordinary punctuation."""
    return bool(s) and bool(LATIN_RE.match(s)) and any(c.isalpha() for c in s)


def iso_for_point(lon, lat):
    from own_geo import country_at
    return country_at(lon, lat)


def jl_write(path, rows):
    with open(path, 'w') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False, separators=(',', ':')) + '\n')


def jl_read(path):
    return [json.loads(l) for l in open(path) if l.strip()]
