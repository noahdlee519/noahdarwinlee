"""Writes the task files for a second naming pass over what the first left without a choice: every state, and every
historical city name, that has no name in names/chosen.json, no mark in names/same.json, no automatic name in
names/auto.json, no ruling in own_build.py's FIX, and no leave-out in names/left-out.json. Run from the work folder
($OWN_WORK) after the lookup (see the README): reads out/, writes tasks2/. Then, once the naming agents have written
done2/: `--merge` screens their answers and writes the review sheets (review2/*.tsv); once the reviewers have written
review2/*.json, `--apply` writes the names into names/chosen.json and the leave-outs into names/left-out.json.

A historical city name is keyed to its city's Wikidata item (q|Q36433|Oporto, not city|Oporto) when the city has one,
so that a name shared with another place (Guangzhou's Canton and Canton in Ohio) cannot clash.
"""
import ast, collections, csv, glob, json, os, re, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__)) + "/"
O = "out/"
T = "tasks2/"


def fixed_keys():
    tree = ast.parse(open(HERE + "own_build.py", encoding="utf-8").read())
    for node in tree.body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "FIX":
            return {ast.literal_eval(k) for k in node.value.keys}
    return set()


def settled():
    chosen = json.load(open(HERE + "names/chosen.json"))
    same = set(json.load(open(HERE + "names/same.json")))
    auto = json.load(open(HERE + "names/auto.json"))
    left = json.load(open(HERE + "names/left-out.json")) if os.path.exists(HERE + "names/left-out.json") else {}
    return set(chosen) | same | set(left) | fixed_keys() | {p + "|" + k for p in auto for k in auto[p]}


def tags(a):
    return "; ".join(f"{t}:{x}" for t, x in (a or [])[:6])


def roman(r):
    out = []
    for k, v in (r or {}).items():
        if k == "translit":
            out += [f"{x.get('tag')}:{x.get('tr')}" for x in v[:3] if x.get("tr")]
        elif isinstance(v, list):
            out += [f"{k}:{x}" for x in v[:2]]
        else:
            out.append(f"{k}:{v}")
    return "; ".join(dict.fromkeys(out))


GROUP = {"Latn": "latin", "Cyrl": "cyrillic-greek", "Grek": "cyrillic-greek", "Geor": "cyrillic-greek", "Armn": "cyrillic-greek",
         "Arab": "arabic-script", "Hans": "cjk", "Hant": "cjk", "Jpan": "cjk", "Kore": "cjk"}
CITY_HEAD = ("key\tEnglish name on the map\tcountry\tlanguage\tWikidata label in that language\tnative names (tag:text)\t"
             "romanisations Wikidata holds\tthe item's English label\thow the item was found\thistorical\tother item\tNatural Earth's own name")
STATE_HEAD = ("key\tEnglish name on the map\tyears on the map\tWikipedia title\titem matches the name exactly\t"
              "official languages (Wikidata)\tnative names (tag:text)\tofficial names (tag:text)\tlanguages the item has a label in")


def clean(x):
    return str(x).replace("\t", " ").replace("\n", " ")


def main():
    done = settled()
    os.makedirs(T, exist_ok=True)
    count = collections.Counter()
    files = collections.defaultdict(list)
    for line in open(O + "cities.jsonl"):
        r = json.loads(line)
        if not r.get("historic"):
            continue
        key = f"q|{r['qid']}|{r['name']}" if r.get("qid") else r["key"]
        if key in done or r["key"] in done:
            count["city settled"] += 1
            continue
        alt = r.get("alt") or {}
        row = [key, r["name"], r.get("country") or "", r.get("lang") or "", r.get("label") or "", tags(r.get("native")),
               roman(r.get("roman")), r.get("en") or "", ("found %skm" % r.get("found_km")) if r.get("found") else "",
               "historic name of %s %s" % (r.get("main"), r.get("years") or ""),
               ("other item: %s | %s | %s" % (alt.get("en"), alt.get("label"), tags(alt.get("native")))) if alt else "",
               r.get("name_local") or ""]
        files["cities-" + GROUP.get(r.get("script"), "other-scripts")].append("\t".join(clean(x) for x in row))
        count["city task"] += 1
    for name, rows in files.items():
        open(T + name + ".tsv", "w", encoding="utf-8").write(CITY_HEAD + "\n" + "\n".join(rows) + "\n")
        print(name, len(rows))
    states = []
    for line in open(O + "polities.jsonl"):
        r = json.loads(line)
        if r.get("flag") == 2:
            continue
        if r["key"] in done:
            count["state settled"] += 1
            continue
        states.append(r)
    states.sort(key=lambda r: r["name"].lower())
    n = max(1, round(len(states) / 190))
    for i in range(n):
        part = states[i * len(states) // n:(i + 1) * len(states) // n]
        out = [STATE_HEAD]
        for r in part:
            out.append("\t".join(clean(x) for x in [
                r["key"], r["name"], f"{r.get('first')} to {r.get('last')}", r.get("wiki") or "",
                "yes" if r.get("exact") else ("no" if r.get("qid") else "no item"), ",".join(r.get("official_langs") or []),
                tags(r.get("native")), tags(r.get("official")), ",".join(sorted((r.get("labels") or {}).keys()))[:300]]))
        open(T + f"states-{i + 1}.tsv", "w", encoding="utf-8").write("\n".join(out) + "\n")
        print(f"states-{i + 1}", len(part), part[0]["name"], "..", part[-1]["name"])
        count["state task"] += len(part)
    print(dict(count))


OK = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ɏḀ-ỿəƏʻ' .’()–-]+$")


def answers():
    """The naming agents' answers (done2/), screened: every key from a task, every name in Latin letters, every row
    named or left out once."""
    rows = {}
    for f in sorted(glob.glob(T + "*.tsv")):
        task = os.path.basename(f)[:-4]
        for r in csv.DictReader(open(f, newline="", encoding="utf-8"), delimiter="\t"):
            rows[r["key"]] = (task, r)
    named, left, problems = {}, {}, collections.Counter()
    for f in sorted(glob.glob("done2/*.json")):
        task = os.path.basename(f)[:-5]
        out = task.endswith("-out")
        d = json.load(open(f, encoding="utf-8"))
        for k, v in d.items():
            if k not in rows:
                problems["unknown key"] += 1
                print("  unknown key", task, k)
                continue
            if out:
                left[k] = v
                continue
            own = v["own"] if isinstance(v, dict) else v
            own = unicodedata.normalize("NFC", str(own).strip())
            if not own or len(own) > 60 or not OK.match(own):
                problems["not latin"] += 1
                print("  not latin", k, own)
                continue
            named[k] = {"own": own, "lang": (v.get("lang") if isinstance(v, dict) else "") or rows[k][1].get("language", ""),
                        "sure": v.get("sure", "") if isinstance(v, dict) else "", "cc": rows[k][1].get("country", ""), "task": rows[k][0]}
    both = set(named) & set(left)
    missing = set(rows) - set(named) - set(left)
    print("named", len(named), "left out", len(left), "in both", len(both), "in neither", len(missing), dict(problems))
    for k in sorted(missing)[:20]:
        print("  in neither", rows[k][0], k)
    return rows, named, left, missing


def merge():
    rows, named, left, missing = answers()
    os.makedirs("review2", exist_ok=True)
    sheets = collections.defaultdict(list)
    for k, v in named.items():
        task, r = rows[k]
        years = r.get("years on the map") or r.get("historical", "")
        sheet = "states" if k.startswith("pol|") else "cities"
        sheets[sheet].append((v["lang"], k, r["English name on the map"], years, v["own"], v["sure"]))
    for name, lines in sheets.items():
        lines.sort()
        open(f"review2/{name}.tsv", "w", encoding="utf-8").write(
            "key\tlanguage\tEnglish name on the map\tyears shown\tproposed own-language name\tconfidence\n" +
            "".join("\t".join([k, lang, en, yrs, own, sure]) + "\n" for lang, k, en, yrs, own, sure in lines))
        print(name, len(lines))
    json.dump(named, open("merged2.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)


def apply():
    """Writes the reviewed names into names/chosen.json and the leave-outs into names/left-out.json."""
    rows, named, left, missing = answers()
    for f in sorted(glob.glob("review2/*.json")):
        for k, v in json.load(open(f, encoding="utf-8")).items():
            if k not in named:
                print("  review names an unknown key", k)
                continue
            if v is None:
                left[k] = "dropped in review"
                del named[k]
            else:
                named[k]["own"] = unicodedata.normalize("NFC", v.strip())
    chosen = json.load(open(HERE + "names/chosen.json", encoding="utf-8"))
    for k, v in named.items():
        chosen[k] = {"own": v["own"], "lang": v["lang"], "cc": v["cc"], **({"sure": v["sure"]} if v["sure"] else {})}
    json.dump(dict(sorted(chosen.items())), open(HERE + "names/chosen.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    path = HERE + "names/left-out.json"
    old = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
    old.update(left)
    json.dump(dict(sorted(old.items())), open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("chosen", len(chosen), "left out", len(old))


if __name__ == "__main__":
    import sys
    {"--merge": merge, "--apply": apply}.get(sys.argv[1] if len(sys.argv) > 1 else "", main)()
