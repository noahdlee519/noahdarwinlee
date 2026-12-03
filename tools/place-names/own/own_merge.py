"""Merges and screens the naming pass's answers. Run from the work folder ($OWN_WORK): reads done/*.json, out/, and tasks/, writes merged.json and same.json."""
import json,glob,re,collections,sys,unicodedata
import os
R=os.path.normpath(os.path.dirname(os.path.abspath(__file__))+"/../../../chronia/data")+"/"
pol={};
for l in open("out/polities.jsonl"):
    r=json.loads(l); pol[r["key"]]=r
meta={}
for fn in ("out/cities.jsonl","out/divisions.jsonl"):
    for l in open(fn):
        r=json.loads(l); meta[r["key"]]=r
# years each city name is shown
span={}
for f in ("cities-dated.json","cities-dated-minor.json"):
    for row in json.load(open(R+f))["rows"]:
        name,frm,to=row[1],row[4],row[5]
        steps=[s for s in row[7:] if isinstance(s,list) and s and isinstance(s[0],list)]
        steps=steps[0] if steps else None
        if not steps: span.setdefault(name,[]).append((frm,to)); continue
        for i,(y,n) in enumerate(steps):
            a=max(y,frm) if frm is not None else y
            b=steps[i+1][0] if i+1<len(steps) else to
            span.setdefault(n,[]).append((a,b))
def years(key):
    part,rest=key.split("|",1); n=rest.split("|",1)[1] if part=="q" else rest
    if part=="pol":
        r=pol.get(key); return f"{r.get('first')}..{r.get('last')}" if r else ""
    if part in("q","city"):
        s=span.get(n); 
        if s: return "; ".join(f"{a}..{b if b is not None else 'now'}" for a,b in s[:3])
    return ""
OK=re.compile(r"^[A-Za-zÀ-ÖØ-öø-ɏḀ-ỿəƏ' .\-’]+$")
def load():
    out={}; why=collections.Counter(); same=set()
    for f in sorted(glob.glob("done/*.json")):
        task=f.split("/")[-1][:-5]
        try: d=json.load(open(f))
        except Exception as e: print("BAD",f,e); continue
        if isinstance(d,list): d={k:"=" for k in d}
        for k,v in d.items():
            if isinstance(v,dict): own,lang,sure=v["own"],v.get("lang",""),v.get("sure","")
            else:
                own=v; m=meta.get(k); lang=(m or {}).get("lang",""); sure=""
            part,rest=k.split("|",1)
            en=rest.split("|",1)[1] if part in("q","div") else rest
            if own=="=": own=en
            own=unicodedata.normalize("NFC",own.strip())
            if part not in("pol","q","city","div"): why["badpart"]+=1; continue
            if k not in pol and k not in meta: why["unknown key"]+=1; continue
            if not own or not OK.match(own): why["not latin"]+=1; print("  not latin:",k,own); continue
            if own==en: same.add(k); continue
            if len(own)>60: why["long"]+=1; continue
            out[k]=dict(own=own,lang=lang,sure=sure,en=en,task=task,years=years(k))
    return out,why,same
if __name__=="__main__":
    out,why,same=load()
    # Cyrillic and Greek: the transliteration that comes out as the English name
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import own_translit as tr, csv
    for t in ("cyrillic-greek-1","cyrillic-greek-2","cyrillic-greek-div"):
        for r in csv.DictReader(open(f"tasks/{t}.tsv",newline="",encoding="utf-8"),delimiter="\t"):
            if r["key"] not in tr.CORR and tr.draft_value(r)==r["English name on the map"]: same.add(r["key"])
    # Latin-alphabet rows set aside before the naming: the label in the country's language is the English name
    auto=json.load(open("out/auto.json")); autokeys=set(p+"|"+k for p in auto for k in auto[p])
    for key,r in meta.items():
        if key in autokeys: continue
        if r.get("script")=="Latn" and r.get("label") and r["label"].strip()==r["name"].strip(): same.add(key)
    same-=set(out)
    json.dump(sorted(same),open("same.json","w"),ensure_ascii=False)
    print(len(out),dict(why),"same",len(same)); print(collections.Counter(k.split("|")[0] for k in out))
    json.dump(out,open("merged.json","w"),ensure_ascii=False,indent=0)
