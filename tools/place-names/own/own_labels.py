# Usage: python3 /home/claude/work/own/labels.py ASSIGN.json   where ASSIGN.json is { "pol|Name": "de" | ["la","it"] , ... }
# Prints, for each key, the Wikidata label in each language asked for, with the English label, native names, and official names.
import json,sys,os
want=json.load(open(sys.argv[1])); rows={}
for l in open(os.path.join(os.environ.get("OWN_WORK","/home/claude/work/own"),"out/polities.jsonl")):
    r=json.loads(l)
    if r["key"] in want: rows[r["key"]]=r
for k,langs in want.items():
    r=rows.get(k)
    if not r: print(k+"\tNOT FOUND (check the key)"); continue
    if langs is None: continue
    if isinstance(langs,str): langs=[langs]
    L=r.get("labels") or {}
    got=" | ".join(f"{c}: {L.get(c,'-')}" for c in langs)
    nat="; ".join(f"{t}:{x}" for t,x in (r.get("native") or []) if t in langs or len(r.get("native") or [])<=2)
    off="; ".join(f"{t}:{x}" for t,x in (r.get("official") or []) if t in langs)
    print("\t".join([k,("exact" if r.get("exact") else ("item differs: "+(r.get("en") or "?") if r.get("qid") else "no item")),got,nat,off]))
