"""Splits what the lookup left into task files for the naming pass. Run from the work folder ($OWN_WORK, default /home/claude/work/own): reads out/, writes tasks/."""
import json, collections, os
O="out/"; T="tasks/"
auto=json.load(open(O+"auto.json"))
autokeys=set(["pol|"+k for k in auto["pol"]]+["q|"+k for k in auto["q"]]+["city|"+k for k in auto["city"]]+["div|"+k for k in auto["div"]])
def tags(a): return "; ".join(f"{t}:{x}" for t,x in (a or [])[:6])
def roman(r):
    out=[]
    for k,v in (r or {}).items():
        if k=="translit": out+= [f"{x.get('tag')}:{x.get('tr')}" for x in v[:3] if x.get('tr')]
        elif isinstance(v,list): out+=[f"{k}:{x}" for x in v[:2]]
        else: out.append(f"{k}:{v}")
    return "; ".join(dict.fromkeys(out))
GROUP={"Latn":"latin","Cyrl":"cyrillic-greek","Grek":"cyrillic-greek","Geor":"cyrillic-greek","Armn":"cyrillic-greek","Arab":"arabic-script","Hans":"cjk","Hant":"cjk","Jpan":"cjk","Kore":"cjk"}
files=collections.defaultdict(list); skipped=collections.Counter()
for fn,kind in (("cities.jsonl","place"),("divisions.jsonl","division")):
    for l in open(O+fn):
        r=json.loads(l); key=r["key"]
        if key in autokeys: skipped["auto"]+=1; continue
        if not r.get("label") and not r.get("native"): skipped["nodata"]+=1; continue
        if r.get("script")=="Latn" and r.get("label") and r["label"].strip().lower()==r["name"].strip().lower(): skipped["same"]+=1; continue
        g=GROUP.get(r.get("script"),"other-scripts")
        alt=r.get("alt") or {}
        row=[key,r["name"],r.get("country") or "",r.get("lang") or "",r.get("label") or "",tags(r.get("native")),roman(r.get("roman")),r.get("en") or "",
             ("found %skm"%r.get("found_km") if r.get("found") else ""),(("historic name of %s %s"%(r.get("main"),r.get("years") or "")) if r.get("historic") else ""),
             (("other item: %s | %s | %s"%(alt.get("en"),alt.get("label"),tags(alt.get("native")))) if alt else ""),r.get("name_local") or ""]
        files[g+("-div" if kind=="division" else "")].append("\t".join(str(x).replace("\t"," ").replace("\n"," ") for x in row))
head="key\tEnglish name on the map\tcountry\tlanguage\tWikidata label in that language\tnative names (tag:text)\tromanisations Wikidata holds\tthe item's English label\thow the item was found\thistorical\tanother item nearby\tNatural Earth local name"
for g,rows in files.items():
    n=1+len(rows)//380
    for i in range(n):
        part=rows[i::n]; name=g+(f"-{i+1}" if n>1 else "")
        open(T+name+".tsv","w").write(head+"\n"+"\n".join(part)+"\n"); print(name,len(part))
print(dict(skipped))
# states
rows=[json.loads(l) for l in open(O+"polities.jsonl")]
rows=[r for r in rows if r["key"] not in autokeys and r.get("flag")!=2]
rows.sort(key=lambda r:r["name"].lower())
n=8
for i in range(n):
    part=rows[i*len(rows)//n:(i+1)*len(rows)//n]
    out=["key\tEnglish name on the map\tyears on the map\tWikipedia title\titem matches the name exactly\tofficial languages (Wikidata)\tnative names (tag:text)\tofficial names (tag:text)\tlanguages the item has a label in"]
    for r in part:
        out.append("\t".join([r["key"],r["name"],f"{r.get('first')} to {r.get('last')}",r.get("wiki") or "",("yes" if r.get("exact") else ("no" if r.get("qid") else "no item")),",".join(r.get("official_langs") or []),tags(r.get("native")),tags(r.get("official")),",".join(sorted((r.get("labels") or {}).keys()))]))
    open(T+f"states-{i+1}.tsv","w").write("\n".join(out)+"\n"); print("states-%d"%(i+1),len(part),part[0]["name"],"..",part[-1]["name"])
