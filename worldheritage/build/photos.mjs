// Batched: 50 files/articles a request, paced under Wikimedia's ~10 a minute. Resumable (data/cache).
import fs from 'fs';
const J=(f,v)=>v===undefined?(fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):null):fs.writeFileSync(f,JSON.stringify(v));
const d=J('data/whc.json'),H={'User-Agent':'heritage-map-build/1.0','Accept-Encoding':'gzip'},sleep=ms=>new Promise(r=>setTimeout(r,ms));
let last=0;async function get(u,gap=6300){for(let i=0;i<8;i++){await sleep(Math.max(0,last+gap-Date.now()));last=Date.now();const r=await fetch(u,{headers:H}).catch(()=>null);
  if(r?.ok)return r.json();const w=+(r?.headers.get('retry-after')||10);console.log('wait',r?.status,w);await sleep(w*1000+1000)}throw Error('gave up '+u.slice(0,150))}
const chunk=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const S='data/cache/links.json';let links=J(S);
if(!links){const j=await get('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent('SELECT ?x ?t WHERE { ?x wdt:P757 ?id . ?a schema:about ?x ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }'));links={};for(const b of j.results.bindings)links[b.x.value.split('/').pop()]=b.t.value;J(S,links)}
const by={};for(const r of J('data/wd.json').results.bindings){const k=r.id.value.split('-')[0].replace(/^0+/,'').replace(/(bis|ter|quater|rev)$/i,'');(by[k]??=[]).push({q:r.x.value.split('/').pop(),exact:r.id.value==k,im:r.im&&decodeURIComponent(r.im.value.split('FilePath/')[1]).replace(/_/g,' ')})}
const uniq=a=>[...new Set(a)],main={},art={};
for(const x of d){const L=(by[x.id_no]||[]).sort((a,b)=>b.exact-a.exact);main[x.id_no]=uniq(L.map(l=>l.im).filter(Boolean)).slice(0,5);const t=uniq(L.map(l=>links[l.q]).filter(Boolean));art[x.id_no]=t.length?t.slice(0,2):[x.name_en]}
const IF='data/cache/info.json',info=J(IF)||{};
async function infos(files,tag){const c=chunk(uniq(files).filter(f=>!(f in info)),50);let n=0;for(const b of c){const j=await get('https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:2,titles:b.map(f=>'File:'+f).join('|'),prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:960,iiextmetadatafilter:'Artist|LicenseShortName'}));
  const nm={};for(const z of j.query.normalized||[])nm[z.from]=z.to;const pg={};for(const p of j.query.pages)pg[p.title]=p;
  for(const f of b){const i=pg[nm['File:'+f]||'File:'+f]?.imageinfo?.[0];const s=h=>(h||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&#?\w+;/g,' ').replace(/\s+/g,' ').trim();
   info[f]=i?{t:i.thumburl?.split('?')[0],w:i.width,h:i.height,m:i.mime,a:s(i.extmetadata?.Artist?.value).slice(0,70),l:s(i.extmetadata?.LicenseShortName?.value)}:0}
  J(IF,info);if(++n%10==0||n==c.length)console.log(tag,n+'/'+c.length,new Date().toLocaleTimeString())}}
await infos(Object.values(main).flat(),'main');console.log('STAGE1');
const AF='data/cache/art.json',ai=J(AF)||{};
const ts=uniq(Object.values(art).flat()).filter(t=>!(t in ai)),tc=chunk(ts,50);let n=0;
for(const b of tc){const acc={},alias={};let c={};do{const j=await get('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:2,redirects:1,titles:b.join('|'),prop:'images',imlimit:500,...c}));
   for(const z of [...j.query?.normalized||[],...j.query?.redirects||[]])alias[z.from]=z.to;for(const p of j.query?.pages||[])(acc[p.title]??=[]).push(...(p.images||[]).map(i=>i.title.replace(/^File:/,'')));c=j.continue}while(c);
  for(const t of b){let k=t;for(let i=0;i<3&&alias[k];i++)k=alias[k];ai[t]=(acc[k]||[]).filter(f=>/\.jpe?g$/i.test(f))}J(AF,ai);console.log('articles',++n+'/'+tc.length)}
const bad=/\b(map|plan|mapa|karte|carte|logo|arms|flag|diagram|locat|sign|plaque|stamp|poster|drawing|engraving|lithograph|painting|manuscript|book|coin|bust|portrait|president|king|queen|prince|minister|sir|1[4-8]\d\d|19[0-4]\d)\b|map|plan of|LOC|signature/i;
const no=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),stop=new Set('the and of historic centre center site sites cultural landscape town city national park old ancient with its from region area'.split(' '));
const cand={};for(const x of d){const tk=no(x.name_en+' '+art[x.id_no].join(' ')).split(/[^a-z]+/).filter(w=>w.length>3&&!stop.has(w));
  const need=6-main[x.id_no].length;if(need<=0){cand[x.id_no]=[];continue}
  const fs=uniq(art[x.id_no].flatMap(t=>ai[t]||[])).filter(f=>!bad.test(f)&&!main[x.id_no].includes(f)).map((f,i)=>({f,i,s:tk.some(w=>no(f).includes(w))?1:0})).sort((a,b)=>b.s-a.s||a.i-b.i);
  const st=new Map,o=[];for(const c of fs){const k=no(c.f).replace(/[^a-z]/g,'').slice(0,14);if((st.get(k)||0)>1)continue;st.set(k,(st.get(k)||0)+1);o.push(c.f);if(o.length>=need)break}cand[x.id_no]=o}
J('data/cache/cand.json',{main,cand,art});
for(let r=0;r<3;r++)await infos(Object.values(cand).flatMap(c=>c.slice(r*2,r*2+2)),'extra'+r);
console.log('ALLDONE');
