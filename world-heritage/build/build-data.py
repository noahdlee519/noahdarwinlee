"""Builds data/sites.json from UNESCO's open dataset (whc001, CC BY-SA 4.0), Commons photos and dates read from UNESCO's text.
Usage: python3 build/build-data.py <folder with whc.json, dates.json, miss.json, cache/>"""
import json,re,sys,os,html,statistics,unicodedata
D=sys.argv[1];P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
L=lambda f:json.load(open(os.path.join(D,f)))
raw=L('whc.json');dates=L('dates.json');info=L('cache/info.json')
c=L('cache/cand.json') if os.path.exists(D+'/cache/cand.json') else {'main':{},'cand':{}}
SHORT={'United Kingdom of Great Britain and Northern Ireland':'United Kingdom','Iran (Islamic Republic of)':'Iran','United States of America':'United States','Republic of Korea':'South Korea',"Democratic People's Republic of Korea":'North Korea','Netherlands (Kingdom of the)':'Netherlands','Viet Nam':'Vietnam','Bolivia (Plurinational State of)':'Bolivia','United Republic of Tanzania':'Tanzania','Syrian Arab Republic':'Syria',"Lao People's Democratic Republic":'Laos','Venezuela (Bolivarian Republic of)':'Venezuela','Micronesia (Federated States of)':'Micronesia','Republic of Moldova':'Moldova','Russian Federation':'Russia','Congo':'Republic of the Congo','State of Palestine':'Palestine','Jerusalem (Site proposed by Jordan)':'Jerusalem (site proposed by Jordan)'}
C={}
for k,v in {'Europe':'Italy,France,Germany,Spain,United Kingdom,Russia,Greece,Poland,Czechia,Portugal,Belgium,Sweden,Denmark,Netherlands,Switzerland,Austria,Romania,Croatia,Bulgaria,Finland,Ukraine,Slovakia,Norway,Hungary,Bosnia and Herzegovina,Lithuania,Slovenia,Serbia,Montenegro,Albania,Belarus,Latvia,Iceland,Malta,North Macedonia,Estonia,Ireland,Holy See,San Marino,Moldova,Andorra,Luxembourg',
'Asia':"China,India,Iran,Japan,Türkiye,South Korea,Indonesia,Thailand,Vietnam,Israel,Uzbekistan,Jordan,Saudi Arabia,Sri Lanka,Lebanon,Mongolia,Kazakhstan,Palestine,Malaysia,Iraq,Philippines,Syria,Pakistan,Tajikistan,Cambodia,Turkmenistan,Azerbaijan,Yemen,Oman,Georgia,Laos,Nepal,United Arab Emirates,North Korea,Bahrain,Kyrgyzstan,Armenia,Cyprus,Bangladesh,Myanmar,Afghanistan,Singapore,Qatar,Jerusalem (site proposed by Jordan)",
'Africa':"South Africa,Ethiopia,Tunisia,Morocco,Kenya,Senegal,Tanzania,Egypt,Algeria,Côte d'Ivoire,Zimbabwe,Democratic Republic of the Congo,Libya,Burkina Faso,Mali,Cameroon,Malawi,Sudan,Niger,Madagascar,Benin,Uganda,Republic of the Congo,Rwanda,Gabon,Chad,Botswana,Namibia,Central African Republic,Mauritius,Gambia,Nigeria,Mozambique,Mauritania,Seychelles,Ghana,South Sudan,Comoros,Sao Tome and Principe,Sierra Leone,Guinea-Bissau,Angola,Eritrea,Cabo Verde,Togo,Lesotho,Zambia,Guinea",
'North America':'Mexico,United States,Canada,Cuba,Panama,Guatemala,Costa Rica,Jamaica,Nicaragua,Honduras,Antigua and Barbuda,Barbados,Saint Lucia,Saint Kitts and Nevis,Dominica,Belize,El Salvador,Dominican Republic,Haiti',
'South America':'Brazil,Peru,Argentina,Colombia,Chile,Bolivia,Ecuador,Suriname,Uruguay,Venezuela,Paraguay',
'Oceania':'Australia,New Zealand,Fiji,Palau,Kiribati,Marshall Islands,Vanuatu,Papua New Guinea,Solomon Islands,Micronesia'}.items():
    for n in v.split(','):C[n]=k
def where(country,lat,lon):
    base=C[country]
    if country=='Türkiye' and lat>40.2 and lon<29.05:return ['Europe','Asia'] if lon>28 else ['Europe']
    if country=='Russia':return ['Asia'] if lon>60 else ['Europe']
    if base=='Europe' and country in('France','United Kingdom','Denmark','Netherlands','Spain','Portugal','Norway'):
        if lon<-100 or lon>140:return ['Oceania']
        if lon<-30:return ['South America'] if lat<8 and country!='United Kingdom' else ['North America'] if lat>8 else ['South America']
        if lat<30:return ['Africa']
    if country=='United States' and lon<-150 and lat<30:return ['Oceania']
    if country=='Chile' and lon<-100:return ['Oceania']
    if country=='Yemen' and lon>53 and lat<13:return ['Asia','Africa']
    return [base]
def cl(t):return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t or ''))).strip()
APPROX={'1567':(50.2,2.9)} # Western Front, Belgium to France: UNESCO lists no coordinates
miss={}
for b in L('miss.json')['results']['bindings']:
    lon,lat=map(float,re.findall(r'-?[\d.]+',b['c']['value']));miss.setdefault(b['id']['value'].split('-')[0],[]).append((lat,lon))
PRE=r'^https://(upload|thumb)\.wikimedia\.org/wikipedia/commons/'
SKIP=re.compile(r"\b(non political|napoleon|landesmuseum|ubhd|anatomy|anatomical|map|plan|logo|flag|cart|carta|mappa|satellite|landsat|advert\w*|maquette|scale model|advertisement|signature|poster|stamp|coin)\b|location|panneau|siglo xv",re.I)
STOP=set('the of and in its at with on from to site sites cultural landscape historic centre center property town city old ancient national park region area natural archaeological complex system monuments remains heritage'.split())
import collections
ART=L('cache/art.json') if os.path.exists(D+'/cache/art.json') else {}
SEEN=collections.Counter(f for v in ART.values() for f in set(v)) # photos on several articles are usually banners, not the site
def fold(t):return re.sub('[\u0300-\u036f]','',unicodedata.normalize('NFD',t)).lower()
REVIEW=json.load(open(P+'/build/source/photo-review.json')) if os.path.exists(P+'/build/source/photo-review.json') else {}
def photos(i,name):
    """Main photos first, then article photos named after the site. Others only fill in when few match."""
    tk=[w for w in re.findall('[a-z]+',fold(name+' '+' '.join(c.get('art',{}).get(i,[])))) if len(w)>3 and w not in STOP]
    extra=c['cand'].get(i,[]);hit=[f for f in extra if any(w in fold(f) for w in tk)];rest=[f for f in extra if f not in hit and SEEN[f]<3]
    main=c['main'].get(i,[]);n=len([f for f in main if info.get(f)])+len(hit)
    o=[]
    for f in main+hit+(rest[:3-n] if n<3 else []):
        p=info.get(f)
        if not p or not p.get('t') or p['w']<640 or not re.search('jpeg|png|webp',p['m']) or not .6<p['w']/p['h']<4.2:continue
        if f in REVIEW.get('drop',[]) or i+'|'+f in REVIEW.get('drop',[]) or SKIP.search(f) or f in [z[1] for z in o]:continue
        o.append([re.sub(PRE,'',p['t']),f,p['a'],p['l']])
    return o[:6]
out=[]
for x in raw:
    i=x['id_no'];g=x['geo_point_2d'];ap=0
    if g:lat,lon=g['lat'],g['lon']
    else:
        m=miss.get(i,[]);ap=1
        lat,lon=(statistics.median(a for a,_ in m),statistics.median(b for _,b in m)) if m else APPROX.get(i,(None,None))
    cs=[SHORT.get(n,n) for n in x['states_names']]
    if x['transboundary']=='true' or lat is None:
        co=[C[n] for n in cs]
    else:co=[k for n in cs for k in where(n,lat,lon)]
    o={'i':int(i),'n':cl(x['name_en']),'d':cl(x['short_description_en']),'c':cs,'r':list(dict.fromkeys(co)),'k':x['category'][0],'y':int(x['date_inscribed']),
       'q':re.findall(r'\(([ivx]+)\)',x['criteria_txt'] or ''),'p':photos(i,x['name_en'])}
    if lat is not None:o['g']=[round(lon,4),round(lat,4)]
    if ap:o['ap']=1
    if x['danger']=='true':
        ys=re.findall(r'Y (\d{4})',x['danger_list'] or '');o['x']=int(ys[-1]) if ys else 1
    if x['area_hectares']:o['a']=round(x['area_hectares'],1)
    if i in dates and x['category']!='Natural':o['b']=dates[i]
    # Every location of a site that has several: [lon, lat, name]
    q=x.get('components_list') or [];q=json.loads(q) if isinstance(q,str) else q
    q=[[round(z['longitude'],4),round(z['latitude'],4),cl(z.get('name'))] for z in q if z.get('latitude') is not None and z.get('longitude') is not None]
    if len(q)>1:o['l']=q
    out.append(o)
out.sort(key=lambda o:o['i'])
json.dump(out,open(P+'/data/sites.json','w'),ensure_ascii=False,separators=(',',':'))
from collections import Counter
print(len(out),'sites;',sum(not o['p'] for o in out),'without photo;',Counter(len(o['p']) for o in out),'no location:',[o['n'] for o in out if 'g' not in o],'dated',sum('b' in o for o in out))
print(Counter(r for o in out for r in o['r']),'multi',[(o['n'],o['r']) for o in out if len(o['r'])>1][:20]);print('no desc',[o['i'] for o in out if not o['d']],os.path.getsize(P+'/data/sites.json')//1024,'KB')
