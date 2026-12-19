"""Builds chronia/lang/places-own.json, the table behind "Names in their own language".

    python3 own_build.py          writes the table and prints its counts
    python3 own_build.py --check  builds it in memory and fails if the file on disk differs or a key or value is bad

It reads only what is committed: names/chosen.json (the names chosen by the naming and review passes: see the README),
names/same.json (the places whose English name on the map already is their own name), names/auto.json (the names
that needed no judgment, from own_auto.py), and the atlas's own data. FIX below holds the rulings made by hand after
reading the passes' output; a ruling there wins over everything else.
"""
import json,collections,re,sys,os
HERE=os.path.dirname(os.path.abspath(__file__))+"/"
R=os.path.normpath(HERE+"../../../chronia")+"/"
chosen=json.load(open(HERE+"names/chosen.json")); same=set(json.load(open(HERE+"names/same.json"))); auto=json.load(open(HERE+"names/auto.json"))
m={k:{"own":v["own"],"en":k.split("|")[-1],"lang":v.get("lang",""),"cc":v.get("cc","")} for k,v in chosen.items()}
owner={k:v.get("id") for k,v in chosen.items()}
log=collections.Counter()
SAME="="   # the English name on the map is the own name
FIX={
 # ancient Greek and Punic towns the map shows only to AD 500: not modern Italian
 "city|Croton":None,"city|Metapontum":None,"city|Lilybaeum":None,
 # the data build of 4 December 2026 made Oman one state from 1744 (Oman, then the Sultanate of Muscat and Oman) and left
 # Illinois a people only
 "pol|Sultanate of Oman":None,"pol|Illinois":None,
 # the African data builds of 5 and 6 December 2026 no longer have these two under these names
 "pol|Portuguese East Africa":None,"pol|Freetown Colony":None,
 # the data build of 7 December 2026 (North America's nations and colonies, and the Caribbean's table): three names are gone, and the
 # Caribbean's colonies are under their own names
 "pol|Dutch Guiana":None,"pol|German South West Africa":None,"pol|French Colony of Guiana":None,"pol|British North America":None,
 "pol|French Guiana":"Guyane française","pol|Surinam":"Suriname","pol|Danish West Indies":"Dansk Vestindien",
 "pol|Saint-Domingue":SAME,"pol|Guadeloupe":SAME,"pol|Martinique":SAME,"pol|Cuba":SAME,"pol|Puerto Rico":SAME,"pol|Santo Domingo":SAME,"pol|Curaçao":SAME,
 "pol|Jamaica":SAME,"pol|Barbados":SAME,"pol|Bahamas":SAME,"pol|Bermuda":SAME,"pol|Sultanate of Muscat and Oman":"Saltanat Masqat wa Uman",
 # Guangzhou's Canton: the first pass gave it to Canton in Ohio (14 December 2026)
 "q|Q16572|Canton":"Guangzhou",
 "city|Persepolis":"Parsa","pol|Vichy France":"État français","pol|Saudi Arabia":"As-Saudiyya",
 # today's countries: short names for short names, and the ones the first pass left out
 "pol|North Korea":"Joseon","pol|Bulgaria":"Balgariya","pol|Maldives":"Dhivehi Raajje","pol|Mauritius":SAME,"pol|Ireland":SAME,"pol|Isle of Man":SAME,
 "pol|Cyprus":"Kypros","pol|Eritrea":"Ertra","pol|Mauritania":"Muritaniya","pol|Sudan":"As-Sudan","pol|Laos":"Lao",
 "pol|Nepal":SAME,"pol|Taiwan":SAME,"pol|Qatar":SAME,"pol|Afghanistan":SAME,"pol|Kyrgyzstan":SAME,"pol|Pakistan":SAME,"pol|Bangladesh":SAME,"pol|Myanmar":SAME,"pol|Belarus":SAME,"pol|Eswatini":SAME,"pol|Sri Lanka":SAME,"pol|Iran":SAME,
 # a country's most widely spoken language is not every place's: the language of the place itself
 "q|Q134121|Namur":SAME,"q|Q3992|Liège":SAME,"q|Q83407|Mons":SAME,"city|Tournai":SAME,"q|Q239|Brussels":"Bruxelles",
 "q|Q71|Geneva":"Genève","city|Fribourg":SAME,
 "q|Q215277|Jaffna":"Yalppanam","q|Q323873|Trincomalee":"Tirukonamalai","q|Q810963|Batticaloa":"Mattakkalappu","city|Vavuniya":SAME,
 "q|Q430776|Nazareth":"An-Nasira",
 "q|Q340|Montreal":"Montréal","div|ca|Quebec":"Québec",
 "div|es|Catalonia":"Catalunya","div|es|Basque Country":"Euskadi","div|es|Biscay":"Bizkaia","div|es|Valencian Community":"Comunitat Valenciana","div|es|Balearic Islands":"Illes Balears","q|Q8757|A Coruña":SAME,
 "div|fi|Åland":SAME,
 # Hindi forms of places whose own language is not Hindi, and coinages nobody there uses
 "q|Q10086|Mysuru":SAME,"city|Mysore":None,"q|Q1070|Ahmedabad":None,"q|Q1361|Hyderabad":None,"q|Q1640079|Hyderabad":None,"q|Q167715|Thiruvananthapuram":SAME,
 "q|Q207324|Cuttack":None,"q|Q207754|Tiruchirappalli":SAME,"q|Q25563103|Warangal":SAME,"q|Q279951|Cuddalore":None,"q|Q3619248|Vizianagaram":None,"q|Q41496|Thanjavur":SAME,
 "q|Q61434|Nellore":None,"q|Q836527|Tiruppur":SAME,"q|Q913399|Kumbakonam":SAME,"q|Q9885|Coimbatore":None,"city|Chittoor":None,"city|Manyakheta":None,
 "div|in|Assam":None,"div|in|Karnataka":SAME,"div|in|Kerala":None,"div|in|West Bengal":None,"div|in|Dadra and Nagar Haveli and Daman and Diu":None,"div|in|Daman and Diu":None,"div|in|Jammu and Kashmir":None,
 "q|Q1467|Cebu City":SAME,"q|Q594275|General Santos":SAME,"div|ph|Mountain Province":SAME,"div|ph|Dinagat Islands":SAME,
 "city|Bishoftu":SAME,"q|Q673275|Sodo":SAME,
 # Hong Kong, Macau, and Taiwan write their own names in Latin letters as the map already has them
 "q|Q14773|Macau":SAME,"q|Q8646|Hong Kong":SAME,"q|Q181557|Kaohsiung":SAME,"q|Q1867|Taipei":SAME,"q|Q245023|Taichung":SAME,"q|Q249994|Hsinchu":SAME,"q|Q249996|Keelung":SAME,"q|Q713310|Hualien":SAME,"q|Q713381|Taitung":SAME,
 # non-Han places of China: the official romanisation is the name the map has (Harbin, Hohhot, Lhasa), not a pinyin reading
 "q|Q16959|Ürümqi":SAME,"q|Q205922|Qiqihar":SAME,"q|Q421648|Aksu":SAME,"q|Q42956|Harbin":SAME,"q|Q535534|Hohhot":SAME,"q|Q5869|Lhasa":SAME,"q|Q868527|Turpan":SAME,"city|Hohhot":SAME,"div|cn|Inner Mongolia":"Nei Mongol",
 "city|Tsitsihar":"Qiqihar",
 # ancient towns and sites the map shows only in antiquity, given in a modern language: left as they are
 "q|Q857618|Yarkand":None,"city|Antium":None,"city|Capera":None,"city|Castulo":None,"city|Cumae":None,"city|Cures":None,"city|Ercavica":None,"city|Göbekli Tepe":None,"city|Halaesa":None,"city|Hattusa":None,"city|Helorus":None,"city|Kashgar":None,"city|Numantia":None,"city|Sapinuwa":None,"city|Soluntum":None,"city|Tullum":None,"city|Turfan":None,"city|Urumchi":None,"city|Veleia":None,"city|Velia":None,"city|Novgorod":None,
}
for k,v in FIX.items():
    en=k.split("|")[-1]
    if v is None: m.pop(k,None); same.discard(k)
    elif v==SAME: m.pop(k,None); same.add(k)
    elif k in m: m[k]["own"]=v
    else: m[k]={"own":v,"en":en,"lang":"ar" if k in ("pol|Mauritania","pol|Sudan","pol|Sultanate of Muscat and Oman") else "","cc":""}
# A name with the first year it applies. A place's present language may have come long after the map first shows the
# place: Arabic names from the conquests on (the Maghreb a lifetime later), and two cities by the year they changed hands.
MAGHREB={"LY","TN","DZ","MA","MR","EH"}
FROM={"city|Adrianople":1369,"city|Trebizond":1461}
def since(k,v):
    if k in FROM: return FROM[k]
    if v.get("lang")=="ar": return 700 if v.get("cc") in MAGHREB else 640
    return None
T={"pol":{},"q":{},"city":{},"div":{}}
def put(k,val):
    part,rest=k.split("|",1); T[part][rest]=val
for p in auto:
    for k,v in auto[p].items():
        if (p+"|"+k) not in FIX: T[p][k]=v
for k,v in m.items():
    own=v["own"]; own=own[0].upper()+own[1:]
    if own==v["en"]: same.add(k); continue
    y=since(k,v); put(k,[own,y] if y else own)
for k in same:
    part,rest=k.split("|",1)
    if rest not in T[part]: T[part][rest]=rest.split("|",1)[1] if part in("q","div") else rest; log["same "+part]+=1
# one English name, several cities: a name in the `city` part is read for every city shown under that name that has
# no entry of its own in `q`, so it must be right for all of them; one that is not, and was chosen for a city with an
# item, goes to `q` under that item (Guangzhou's Canton, not Canton in Ohio), as the atlas looks a city's every name up
# by its item first (since 14 December 2026; before, only its main name)
shown=collections.defaultdict(dict)   # name -> {city id: (qid or None, is main name)}
for f in ("cities-dated.json","cities-dated-minor.json"):
    for row in json.load(open(R+"data/"+f))["rows"]:
        cid,name=row[0],row[1]; qid=next((x for x in row[7:] if isinstance(x,str) and re.match(r"Q\d+$",x)),None)
        shown[name][cid]=(qid,True)
        for x in row[7:]:
            if isinstance(x,list) and x and isinstance(x[0],list):
                for y,n in x: shown[n].setdefault(cid,(qid,n==name))
for name in list(T["city"]):
    own=T["city"][name]; own=own[0] if isinstance(own,list) else own; ids=shown.get(name,{})
    if len(ids)<=1: continue
    me=owner.get("city|"+name); bad=False
    for cid,(qid,main) in ids.items():
        if cid==me: continue
        if main and qid and (qid+"|"+name) in T["q"]: continue          # that city has its own entry
        if own==name: continue                                           # the English name: harmless
        if main and qid: T["q"][qid+"|"+name]=name; log["shielded"]+=1; continue
        bad=True
    if bad:
        mine=ids.get(me,(None,False))[0] if me else None
        if mine and (mine+"|"+name) not in T["q"]:
            T["q"][mine+"|"+name]=T["city"][name]; log["moved to its own city's item"]+=1
        else: print("  dropped city|"+name,"=",own,list(ids)); log["dropped: one name, several cities"]+=1
        del T["city"][name]
OK=re.compile(r"^[A-Za-zÀ-ÖØ-öø-ɏḀ-ỿəƏʻ' .’()–-]+$")
# every key names something the atlas has, and no people
bad=[]
eras=json.load(open(R+"data/eras.json"))
states={p[0] for p in eras["polities"] if p[4]!=1}; peoples={p[0] for p in eras["polities"] if p[4]==1}
divs=set(); di=json.load(open(R+"data/divisions.json"))
for reg in di["regions"]:
    for row in json.load(open(R+"data/"+reg[5]))["rows"]: divs.add(reg[0]+"|"+row[0])
mains={(v[0],n) for n,ids in shown.items() for cid,v in ids.items() if v[0]}
for k in T["pol"]:
    if k in peoples and k not in states: bad.append("a people: "+k)
    elif k not in states: bad.append("no such state: "+k)
for k in T["div"]:
    if k not in divs: bad.append("no such division: "+k)
for k in T["city"]:
    if k not in shown: bad.append("no such city name: "+k)
for k in T["q"]:
    q,n=k.split("|",1)
    if (q,n) not in mains: bad.append("no such city: "+k)
for p in T:
    for k,v in T[p].items():
        if isinstance(v,list) and len(v)==2 and isinstance(v[1],int): v=v[0]
        if not isinstance(v,str) or not v or len(v)>60 or (not OK.match(v) and v!=k.split("|")[-1]): bad.append("bad value: %s|%s = %r"%(p,k,v))
out={p:dict(sorted(T[p].items())) for p in ("pol","q","city","div")}
s=json.dumps(out,ensure_ascii=False,separators=(",",":"))
named={p:sum(1 for k,v in out[p].items() if v!=k.split("|")[-1]) for p in out}
print("with a first year",sum(1 for p in out for v in out[p].values() if isinstance(v,list)))
print("entries",{p:len(out[p]) for p in out},"of which differ from the English",named,"bytes",len(s.encode()),dict(log))
for b in bad[:40]: print("  "+b)
if "--check" in sys.argv:
    if bad or open(R+"lang/places-own.json").read()!=s: sys.exit("places-own.json: %d bad entries, or the file on disk is not what this builds"%len(bad))
    print("ok")
else:
    open(R+"lang/places-own.json","w").write(s)
    if bad: sys.exit("%d bad entries"%len(bad))
