#!/usr/bin/env python3
"""Deterministic transliteration of Cyrillic / Greek / Georgian / Armenian labels
for the CHRONIA own-language place names (see BRIEF-places.md).

Tables: Russian (BGN/PCGN, plain), Ukrainian (national 2010 = BGN/PCGN since 2019),
Bulgarian (BGN/PCGN), Serbian and Macedonian (own Latin alphabets), Kazakh, Kyrgyz,
Tajik, Mongolian (BGN/PCGN, apostrophes dropped), Greek (ELOT 743 with digraph rules),
Georgian (national 2002, no apostrophes), Armenian (BGN/PCGN, no apostrophes).

Usage:
  translit_cyrl_grek.py draft  <task.tsv>        print key | English | label | table output
  translit_cyrl_grek.py build  <task> <outdir>   write <task>.json from table + corrections
The corrections (CORR) are what a table cannot know; they were made after reading every row.
"""
import sys, os, json, csv, unicodedata, re

VOW_RU = set("аеёиоуыэюяйъь")


def _case(src, out):
    if not out:
        return out
    if src.isupper():
        return out[0].upper() + out[1:]
    return out


def _words_apply(text, fn):
    return text


# ---------------------------------------------------------------- Russian (BGN/PCGN)
RU = dict(zip("абвгдежзийклмнопрстуфхцчшщъыьэюя",
              ["a", "b", "v", "g", "d", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s",
               "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "", "e", "yu", "ya"]))


def ru(s):
    out = []
    for i, ch in enumerate(s):
        lo = ch.lower()
        prev = s[i - 1].lower() if i else " "
        if lo in "её":
            init = (i == 0) or (not prev.isalpha()) or prev in VOW_RU
            base = "e" if lo == "е" else "ë"
            t = ("y" + base) if init else base
        elif lo in RU:
            t = RU[lo]
        else:
            out.append(ch)
            continue
        out.append(t[:1].upper() + t[1:] if ch.isupper() else t)
    return "".join(out)


# ---------------------------------------------------------------- Ukrainian (national 2010)
UK = dict(zip("абвгґдежзиіклмнопрстуфхцчшщь",
              ["a", "b", "v", "h", "g", "d", "e", "zh", "z", "y", "i", "k", "l", "m", "n", "o", "p", "r", "s",
               "t", "u", "f", "kh", "ts", "ch", "sh", "shch", ""]))


def uk(s):
    out = []
    low = s.lower()
    for i, ch in enumerate(s):
        lo = ch.lower()
        init = (i == 0) or (not s[i - 1].isalpha() and s[i - 1] not in "'’ʼ")
        if lo in "'’ʼ":
            continue
        if lo == "з" and low[i + 1:i + 2] == "г":
            t = "z"
        elif lo == "г" and i and low[i - 1] == "з":
            t = "gh"
        elif lo == "є":
            t = "ye" if init else "ie"
        elif lo == "ї":
            t = "yi" if init else "i"
        elif lo == "й":
            t = "y" if init else "i"
        elif lo == "ю":
            t = "yu" if init else "iu"
        elif lo == "я":
            t = "ya" if init else "ia"
        elif lo in UK:
            t = UK[lo]
        else:
            out.append(ch)
            continue
        out.append(t.capitalize() if ch.isupper() and t else t)
    return "".join(out)


# ---------------------------------------------------------------- Bulgarian (BGN/PCGN)
BG = dict(zip("абвгдежзийклмнопрстуфхцчшщъьюя",
              ["a", "b", "v", "g", "d", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s",
               "t", "u", "f", "kh", "ts", "ch", "sh", "sht", "ŭ", "y", "yu", "ya"]))


def bg(s):
    out = []
    for ch in s:
        lo = ch.lower()
        if lo in BG:
            t = BG[lo]
            out.append(t.capitalize() if ch.isupper() else t)
        else:
            out.append(ch)
    return "".join(out)


# ---------------------------------------------------------------- Serbian / Macedonian (own Latin)
SR = dict(zip("абвгдђежзијклљмнњопрстћуфхцчџш",
              ["a", "b", "v", "g", "d", "đ", "e", "ž", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p",
               "r", "s", "t", "ć", "u", "f", "h", "c", "č", "dž", "š"]))
MK = dict(zip("абвгдѓежзѕијклљмнњопрстќуфхцчџш",
              ["a", "b", "v", "g", "d", "gj", "e", "ž", "z", "dz", "i", "j", "k", "l", "lj", "m", "n", "nj", "o",
               "p", "r", "s", "t", "kj", "u", "f", "h", "c", "č", "dž", "š"]))


def _simple(table):
    def f(s):
        out = []
        for ch in s:
            lo = ch.lower()
            if lo in table:
                t = table[lo]
                out.append(t.capitalize() if ch.isupper() else t)
            else:
                out.append(ch)
        return "".join(out)
    return f


sr = _simple(SR)
mk = _simple(MK)

# ---------------------------------------------------------------- Kazakh (BGN/PCGN, plain apostrophes)
KK = dict(zip("аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя",
              ["a", "ä", "b", "v", "g", "gh", "d", "e", "yo", "zh", "z", "i", "y", "k", "q", "l", "m", "n", "ng",
               "o", "ö", "p", "r", "s", "t", "u", "u", "ü", "f", "kh", "h", "ts", "ch", "sh", "shch", "", "y", "i",
               "", "e", "yu", "ya"]))
kk = _simple(KK)

# ---------------------------------------------------------------- Kyrgyz (BGN/PCGN)
KY = dict(zip("абвгдеёжзийклмнңоөпрстуүфхцчшщъыьэюя",
              ["a", "b", "v", "g", "d", "e", "yo", "j", "z", "i", "y", "k", "l", "m", "n", "ng", "o", "ö", "p",
               "r", "s", "t", "u", "ü", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "", "e", "yu", "ya"]))
ky = _simple(KY)

# ---------------------------------------------------------------- Tajik (BGN/PCGN, macrons dropped)
TG = dict(zip("абвгғдеёжзиӣйкқлмнопрстуӯфхҳцчҷшъэюя",
              ["a", "b", "v", "g", "gh", "d", "e", "yo", "zh", "z", "i", "i", "y", "k", "q", "l", "m", "n", "o",
               "p", "r", "s", "t", "u", "u", "f", "kh", "h", "ts", "ch", "j", "sh", "", "e", "yu", "ya"]))
tg = _simple(TG)

# ---------------------------------------------------------------- Mongolian (BGN/PCGN; soft sign -> i as in Govi)
MN = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюяөү",
              ["a", "b", "v", "g", "d", "ye", "yo", "j", "z", "i", "i", "k", "l", "m", "n", "o", "p", "r", "s",
               "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "i", "e", "yu", "ya", "ö", "ü"]))
mn = _simple(MN)

# ---------------------------------------------------------------- Georgian (national 2002, no apostrophes)
KA = dict(zip("აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ",
              ["a", "b", "g", "d", "e", "v", "z", "t", "i", "k", "l", "m", "n", "o", "p", "zh", "r", "s", "t", "u",
               "p", "k", "gh", "q", "sh", "ch", "ts", "dz", "ts", "ch", "kh", "j", "h"]))


def ka(s):
    out = "".join(KA.get(c, c) for c in s)
    return out[:1].upper() + out[1:]


# ---------------------------------------------------------------- Armenian (BGN/PCGN, no apostrophes)
HY = dict(zip("աբգդզէըթժիլխծկհձղճմյնշչպջռսվտրցփքօֆ",
              ["a", "b", "g", "d", "z", "e", "e", "t", "zh", "i", "l", "kh", "ts", "k", "h", "dz", "gh", "ch",
               "m", "y", "n", "sh", "ch", "p", "j", "rr", "s", "v", "t", "r", "ts", "p", "k", "o", "f"]))


def hy(s):
    out = []
    low = s.lower()
    i = 0
    while i < len(low):
        c = low[i]
        init = i == 0 or low[i - 1] in " -"
        if c == "ո" and low[i + 1:i + 2] == "ւ":
            t = "u"; i += 1
        elif c == "ե":
            t = "ye" if init else "e"
        elif c == "ո":
            t = "vo" if init else "o"
        elif c == "և":
            t = "ev"
        else:
            t = HY.get(c, c)
        out.append(t)
        i += 1
    r = "".join(out)
    return r[:1].upper() + r[1:]


# ---------------------------------------------------------------- Greek (ELOT 743)
G1 = dict(zip("αβγδεζηθικλμνξοπρσςτυφχψω",
              ["a", "v", "g", "d", "e", "z", "i", "th", "i", "k", "l", "m", "n", "x", "o", "p", "r", "s", "s",
               "t", "y", "f", "ch", "ps", "o"]))
VOICELESS = set("θκξπστφχψ")


def el(s):
    # decompose: keep marks to know accent (tonos) and diaeresis
    d = unicodedata.normalize("NFD", s)
    letters = []  # (base letter lowercase, upper?, tonos?, dialytika?)
    for ch in d:
        if unicodedata.combining(ch):
            if letters:
                b, u, t, di = letters[-1]
                if ch == "́":
                    t = True
                elif ch == "̈":
                    di = True
                letters[-1] = (b, u, t, di)
            continue
        letters.append((ch.lower(), ch.isupper(), False, False))
    out = []
    i = 0
    n = len(letters)
    while i < n:
        b, u, t, di = letters[i]
        nxt = letters[i + 1] if i + 1 < n else None
        prv = letters[i - 1][0] if i else " "
        t2 = None
        if nxt and not di:
            nb, nu, nt, ndi = nxt
            if not ndi:
                pair = b + nb
                if pair in ("αι", "ει", "οι") and True:
                    t2 = {"αι": "ai", "ει": "ei", "οι": "oi"}[pair]
                elif pair == "υι":
                    t2 = "yi"
                elif pair == "ου":
                    t2 = "ou"
                elif pair in ("αυ", "ευ", "ηυ"):
                    after = letters[i + 2][0] if i + 2 < n else " "
                    f = "f" if (after in VOICELESS or not after.isalpha()) else "v"
                    t2 = {"αυ": "a", "ευ": "e", "ηυ": "i"}[pair] + f
                elif pair == "γγ":
                    t2 = "ng"
                elif pair == "γκ":
                    t2 = "g" if i == 0 or not prv.isalpha() else "gk"
                elif pair == "γξ":
                    t2 = "nx"
                elif pair == "γχ":
                    t2 = "nch"
                elif pair == "μπ":
                    t2 = "b" if i == 0 or not prv.isalpha() else "mp"
                elif pair == "ντ":
                    t2 = "nt"
                # a tonos on the FIRST vowel breaks the vowel digraphs
                if t2 and t and pair in ("αι", "ει", "οι", "υι", "ου", "αυ", "ευ", "ηυ"):
                    t2 = None
        if t2:
            out.append(t2[:1].upper() + t2[1:] if u else t2)
            i += 2
            continue
        t1 = G1.get(b, b)
        out.append(t1[:1].upper() + t1[1:] if u else t1)
        i += 1
    return "".join(out)


FUNCS = {"ru": ru, "uk": uk, "bg": bg, "sr": sr, "mk": mk, "kk": kk, "ky": ky, "tg": tg, "mn": mn,
         "ka": ka, "hy": hy, "el": el}


def translit(lang, label):
    if re.search(r"[A-Za-z]", label) and not re.search(r"[Ѐ-ӿͰ-ϿႠ-ჿ԰-֏]", label):
        return label  # already Latin (Serbian Latin labels)
    return FUNCS[lang](label)


# ---------------------------------------------------------------- label clean-up before the table
GREEK_PREFIX = ("Αρχαία ", "αρχαία ")
GREEK_SUFFIX = (" Θήρας", " Κύπρου", " Φωκιδας", " Ιπποθοωντίδας", " Βοιωτίας")
SUFFIX_STRIP = {"kk": (" облысы", " қаласы", " хот"), "ky": (" шаары",), "mn": (" хот",)}


def clean(lang, label):
    s = label.strip()
    s = re.sub(r"\s*\(.*?\)", "", s)
    if lang == "el":
        for p in GREEK_PREFIX:
            if s.startswith(p):
                s = s[len(p):]
        for p in GREEK_SUFFIX:
            if s.endswith(p):
                s = s[:-len(p)]
    for p in SUFFIX_STRIP.get(lang, ()):
        if s.endswith(p):
            s = s[:-len(p)]
    return s


def draft_value(row):
    return translit(row["language"], clean(row["language"], row["Wikidata label in that language"]))


# ---------------------------------------------------------------- corrections after reading every row
# value = name to write; None = leave the row out.  Keys not listed use the table output
# (and are dropped if identical to the English name on the map, brief rule 6).
OMIT_REASON = {}
CORR = {
    # ---- historical names (rule 5): table output is the modern name, so fix or drop
    "city|Petrograd": None, "city|Salonica": None, "city|Tiflis": None, "city|Erivan": None,
    "city|Scupi": None, "city|Philippopolis": None, "city|Serdica": None, "city|Odessus": None,
    "city|Neapolis": None, "city|Kharkov": None, "city|Kuybyshev": None, "city|Sverdlovsk": None,
    "city|Yekaterinoslav": None, "city|Lwów": None, "city|Stalino": None, "city|Kuznetsk": None,
    "city|Molotov": None, "city|Tsaritsyn": None, "city|Naissus": None, "city|Cernăuți": None,
    "city|Ustinov": None, "city|Zhdanov": None, "city|Pishpek": None, "city|Yelisavetgrad": None,
    "city|Kirovo": None, "city|Lugansk": None, "city|Urga": None, "city|Stalinabad": None,
    "city|Ordzhonikidze": None, "city|Brest-Litovsk": None, "city|Pautalia": None,
    "city|Petrovsk-Port": None, "city|Leninakan": None, "city|Khlynov": None, "city|Aulie-Ata": None,
    "city|Dzhambul": None, "city|Chimkent": None, "city|Aktyubinsk": None, "city|Akmolinsk": None,
    "city|Akmola": None, "city|Kustanay": None, "city|Kirovakan": None, "city|Alexandria Eschate": None,
    "city|Leninabad": None, "city|Perovsk": None, "city|Stanisławów": None, "city|Proskurov": None,
    "city|Guryev": None, "city|Heraclea Lyncestis": None, "city|Doclea": None, "city|Mesembria": None,
    "city|Leningrad": None, "city|Erebuni": None, "city|Candia": None, "city|Üsküb": None,
    "city|Königsberg": None, "city|Singidunum": None, "city|Kalinin": None, "city|Sredets": None,
    "city|Dnipropetrovsk": None, "city|Lemberg": None, "city|Lvov": None, "city|Yuzovka": None,
    "city|Stalinsk": None, "city|Stalingrad": None, "city|Alma-Ata": None, "city|Chernigov": None,
    "city|Aleksandrovsk": None, "city|Krivoy Rog": None, "city|Monastir": None, "city|Beroea": None,
    "city|Chkalov": None, "city|Czernowitz": None, "city|Chernovtsy": None, "city|Frunze": None,
    "city|Zinovievsk": None, "city|Voroshilovgrad": None, "city|Dyushambe": None,
    "city|Petropavlovsk": None, "city|Simbirsk": None, "city|Brześć": None, "city|Alexandropol": None,
    "city|Vyatka": None, "city|Mirzoyan": None, "city|Uralsk": None, "city|Tselinograd": None,
    "city|Nur-Sultan": None, "city|Nikolayevsk": None, "city|Karakilisa": None, "city|Khodzhent": None,
    "city|Semipalatinsk": None, "city|Ak-Mechet": None, "city|Kzyl-Orda": None, "city|Stanislau": None,
    "city|Ungvár": None, "city|Shevchenko": None, "city|Batum": None,
    "city|Gorky": "Gorkiy", "city|Verny": "Vernyy", "city|Stavropol-on-Volga": "Stavropol-na-Volge",
    "city|Kirovograd": "Kirovohrad",
    "city|Athenae": "Athinai", "city|Demetrias": "Dimitrias", "city|Cydonea": "Kydonia",
    "city|Neapaphus": "Nea Pafos", "city|Corcyra": "Kerkyra", "city|Thessalonica": "Thessaloniki",
    "city|Patrae": "Patra", "city|Hrodna": "Grodno",
    # ---- wrong item / not sure
    "q|Q487689|Jalal-Abad": None, "q|Q33280|Syevyerodonetsk": None, "city|Neon": None,
    "city|Oescus": None, "city|Marion": None, "city|Proerna": None,
    # ---- usual form differs from the table
    "city|Aegium": "Aigio",
    "div|ru|Moscow": None,
    # ---- divisions (rule 4): republics keep the word the English name has
    "div|ru|Chechen Republic": "Chechenskaya Respublika",
    "div|ru|Chuvash Republic": "Chuvashskaya Respublika",
    "div|ru|Karachay-Cherkess Republic": "Karachayevo-Cherkesskaya Respublika",
    "div|ru|Mari El Republic": "Respublika Mariy El",
    "div|ru|Republic of Adygea": "Respublika Adygeya",
    "div|ru|Republic of Buryatia": "Respublika Buryatiya",
    "div|ru|Republic of Dagestan": "Respublika Dagestan",
    "div|ru|Republic of Ingushetia": "Respublika Ingushetiya",
    "div|ru|Republic of Kalmykia": "Respublika Kalmykiya",
    "div|ru|Republic of Khakassia": "Respublika Khakasiya",
    "div|ru|Republic of Mordovia": "Respublika Mordoviya",
    "div|ru|Republic of North Ossetia-Alania": "Respublika Severnaya Osetiya-Alaniya",
    "div|ru|Republic of Tatarstan": "Respublika Tatarstan",
    "div|ru|Sakha Republic": "Respublika Sakha",
    "div|ru|Tuva Republic": "Respublika Tyva",
    "div|ru|Udmurt Republic": "Udmurtskaya Respublika",
    "div|ru|Khanty-Mansi Autonomous Okrug": "Khanty-Mansiyskiy avtonomnyy okrug",
    "div|ru|Nizhny Novgorod": "Nizhniy Novgorod",
    "div|ru|Oryol": "Orël",
    "div|ua|Autonomous Republic of Crimea": "Avtonomna Respublika Krym",
    "div|kz|Almaty": None,
    "div|kz|Almaty Region": "Almaty oblysy",
    "div|kz|South Kazakhstan": "Ongtüstik Qazaqstan",
}


def load_corr():
    here = os.path.dirname(os.path.abspath(__file__))
    p = os.path.join(here, "corrections_cyrl_grek.json")
    return None


def read_rows(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def main():
    mode, task = sys.argv[1], sys.argv[2]
    rows = read_rows(task)
    if mode == "draft":
        for r in rows:
            print("\t".join([r["key"], r["English name on the map"], r["language"],
                             r["Wikidata label in that language"], draft_value(r)]))
        return
    outdir = sys.argv[3]
    name = os.path.splitext(os.path.basename(task))[0]
    res = {}
    for r in rows:
        k = r["key"]
        if k in CORR:
            v = CORR[k]
        else:
            v = draft_value(r)
            en = r["English name on the map"]
            if k.startswith("div|") and re.search(r"( oblast| kray| okrug)$", v) and not re.search(r"Oblast|Krai|Okrug", en):
                v = None  # stem equals the English name (or is not derivable): left out
            if v == en:
                v = None
        if v:
            res[k] = v
    with open(os.path.join(outdir, name + ".json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print(name, len(res), "named of", len(rows))


if __name__ == "__main__":
    main()
