"""Cleaning of a Wikidata label into a table name, after tools/place-names/clean.py (without the
Chinese conversion, which this feature does not need): no brackets, the first comma part of a
town, generic words such as "Province of" or "Landkreis" dropped when the English name has none,
the first letter capitalised, and nothing returned when the result equals the English name."""
import re

GEN_EN = re.compile(r'\b(county|province|district|region|department|oblast|prefecture|governorate|state|municipality|canton|raion|rayon|krai|okrug|parish|division|territory|voivodeship|regency|commune|borough)\b', re.I)
PRE = {
 'es': r'^(provincia|departamento|condado|municipio|distrito|regi[oó]n|estado|cant[oó]n|partido|parroquia|gobernaci[oó]n|prefectura|comuna|regencia) (de la |del |de los |de las |de |)',
 'fr': r"^(province|département|comté|district|région|canton|arrondissement|municipalité|commune|préfecture|gouvernorat|paroisse|régence|État) (de la |de l’|de l'|du |des |de |d’|d')?",
 'de': r'^(Landkreis|Kreis|Provinz|Bezirk|Distrikt|Region|County|Departamento|Departement|Präfektur|Gouvernement|Gemeinde|Kanton|Regierungsbezirk) ',
 'nl': r'^(provincie|district|regio|departement|county|graafschap|gemeente|kanton|prefectuur|gouvernement) ',
 'it': r"^(provincia|distretto|contea|regione|dipartimento|comune|cantone|prefettura|governatorato|municipio|reggenza) (di |del |della |dell’|dell'|dei |delle |degli )?",
 'pt': r'^(província|departamento|condado|distrito|região|município|cantão|prefeitura|governadoria|regência|paróquia) (de |do |da |dos |das )?',
 'cs': r'^(provincie|okres|kraj|distrikt|region|departement|hrabství|prefektura|gubernie|kanton|obec|municipalita) ',
 'pl': r'^(prowincja|hrabstwo|dystrykt|region|departament|okręg|powiat|gmina|prefektura|gubernatorstwo|kanton|regencja) ',
 'sv': r'^(provinsen|länet|distriktet|regionen|kommunen|departementet) ',
 'da': r'^(provinsen|amt|distriktet|regionen|kommune|departementet) ',
 'nb': r'^(provinsen|fylket|distriktet|regionen|kommune|departementet) ',
 'hu': r'^(\S+ )?(megye|tartomány) ',
 'ro': r'^(județul|provincia|regiunea|departamentul|districtul|comuna) ',
 'id': r'^(provinsi|kabupaten|kota|daerah|wilayah) ',
 'vi': r'^(tỉnh|thành phố|huyện|quận|vùng) ',
 'tr': r'^(\S+ )?(ili|ilçesi) ',
 'kl': r'^(Kommuneqarfik) ',
}
SUF = {
 'tr': r' (ili|ilçesi|eyaleti|bölgesi|vilayeti|kontluğu|valiliği|belediyesi|ilçe)$',
 'de': r' (County|Province|District)$',
 'nl': r' (County|District)$',
 'cs': r' (County|okres|kraj)$',
 'pl': r' (County)$',
 'kl': r' (Kommunia)$', 'sv': r' (County)$', 'da': r' (County)$', 'nb': r' (County)$',
 'hu': r' (megye|tartomány)$', 'id': r' (Province)$',
}
def same(a, b):
    """Equal as names: punctuation, hyphens, spaces, and apostrophe style do not make a different name (diacritics do)."""
    k = lambda s: re.sub(r'[\W_]', '', (s or '').lower())
    return k(a) == k(b)


LIST = re.compile(r'(?i)^(list|liste|lista|lijst|elenco|seznam|lijst van|lista de|список|一覧|列表|목록)\b')


def clean(lang, t, eng, cat):
    """cat: 'div', 'city' (a town or city) or 'pol'. Returns the cleaned name or None."""
    if not t: return None
    t = re.sub(r'\s*[\(\[][^\)\]]*[\)\]]', '', t).strip()
    t = re.sub(r'[\(\)\[\]]', '', t).strip()
    if LIST.match(t): return None
    if cat == 'div' and eng and not GEN_EN.search(eng):
        if lang in PRE:
            t2 = re.sub(PRE[lang], '', t, flags=re.I).strip()
            if t2 and t2 != t: t = t2
        if lang in SUF:
            t2 = re.sub(SUF[lang], '', t).strip()
            if t2: t = t2
        t2 = re.sub(r'^(?:Province|District|County|Region|Department|Municipality|Governorate|Prefecture|Parish|State) of ', '', t)
        t2 = re.sub(r' (?:Province|District|County|Region|Department|Municipality|Governorate|Prefecture|Parish)$', '', t2).strip()
        if t2 and t2 != t: t = t2
    if cat == 'city' and eng and ',' not in eng and ',' in t:
        t = t.split(',')[0].strip()
    if t and t[0].islower() and not t.startswith(("'s", 'd’', "d'", 'l’', "l'")): t = t[0].upper() + t[1:]
    if not t or same(t, eng) or len(t) > 60 or re.search(r'\b(\w+) \1\b', t): return None
    return t
