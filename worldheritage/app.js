'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’ʿ']/g,'').toLowerCase();
const KIND={C:'Cultural',N:'Natural',M:'Mixed'},CONT=['Africa','Asia','Europe','North America','South America','Oceania'];
const CRIT={i:'A masterpiece of human creative genius',ii:'An important exchange of ideas in architecture, technology, or design',iii:'Exceptional testimony to a tradition or civilization',iv:'An outstanding example of a type of building or landscape',v:'An outstanding example of traditional settlement or land use',vi:'Tied to events, beliefs, or works of universal significance',vii:'Exceptional natural beauty or natural phenomena',viii:'A record of the Earth’s history and geology',ix:'Ongoing ecological and biological processes',x:'Vital habitat for biodiversity and threatened species'};
// Year built runs on uneven steps, since most sites fall in the last thousand years.
const ERA=[-1e9,-10000,-3000,-1000,-500,1,500,1000,1200,1400,1500,1600,1700,1800,1900,1e9];
const eraY=y=>y===-1e9?'Earliest':y===1e9?'today':y<0?Math.abs(y).toLocaleString('en')+' BCE':y===1?'1 CE':String(y);
const eraOf=y=>{let i=0;while(i<ERA.length-2&&y>=ERA[i+1])i++;return i};
const Y0=1978;let Y1=2026;
const IMG='https://upload.wikimedia.org/wikipedia/commons/',THUMB='https://thumb.wikimedia.org/wikipedia/commons/';
const src=(p,w)=>/^thumb\//.test(p[0])?THUMB+p[0].replace('/960px-',`/${w}px-`):IMG+p[0];
const ARROW={p:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>',n:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>'};
const still=matchMedia('(prefers-reduced-motion:reduce)'),small=matchMedia('(max-width:820px)');

// The map is drawn on a canvas, so its colours are picked here. They match the ones in style.css.
const PAL={light:{paper:'#fff',land:'#eceef0',ink:'#14171a',soft:'#5f6870',dim:'#c3c8cd',C:'#1f35d6',N:'#0b8457'},dark:{paper:'#15181b',land:'#2a2f34',ink:'#eceef0',soft:'#a3acb4',dim:'#545c64',C:'#8596ff',N:'#3fbf8a'}};
// Over the satellite photo, lines and country names are white with a dark edge, whatever the theme.
const OVER={dim:'rgba(255,255,255,.6)',soft:'#fff',land:'rgba(0,0,0,.6)',line:'#fff',edge:'rgba(0,0,0,.45)'};
let SAT=false,K;const colours=()=>{const p=PAL[document.documentElement.dataset.theme]||PAL.light;K=SAT?{...p,...OVER}:p};colours();

let S=[],byId=new Map,shown=[],hits=new Set,sel=null,hover=null,COUNTRIES=[];
const F={q:'',kind:new Set,continent:new Set,country:new Set,listed:[Y0,Y1],built:[0,ERA.length-1],danger:false,single:false,mine:new Set,inview:false,sort:'az'};

/* ---------- My list: kept in this browser only ---------- */
const MINE={been:'Been here',want:'Want to go'};let mine={};
try{mine=JSON.parse(localStorage.getItem('wh-list'))||{}}catch{}
function setMine(s,v){mine[s.i]===v?delete mine[s.i]:mine[s.i]=v;try{localStorage.setItem('wh-list',JSON.stringify(mine))}catch{}}


/* ---------- Filtering ---------- */
const full={listed:()=>F.listed[0]<=Y0&&F.listed[1]>=Y1,built:()=>F.built[0]===0&&F.built[1]===ERA.length-1};
function pass(s,skip){
  if(F.q&&!F.q.split(/\s+/).every(w=>s.hay.includes(w)))return false;
  if(skip!=='kind'&&F.kind.size&&!F.kind.has(s.k))return false;
  if(skip!=='continent'&&F.continent.size&&!s.r.some(r=>F.continent.has(r)))return false;
  if(skip!=='country'&&F.country.size&&!s.c.some(c=>F.country.has(c)))return false;
  if(skip!=='listed'&&!full.listed()&&(s.y<F.listed[0]||s.y>F.listed[1]))return false;
  if(skip!=='built'&&!full.built()&&(!s.b||s.e<F.built[0]||s.e>=F.built[1]))return false;
  if(skip!=='mine'&&F.mine.size&&!F.mine.has(mine[s.i]))return false;
  if(F.single&&s.L.length>1)return false;
  return !F.danger||!!s.x;
}
const name=(a,b)=>a.sn.localeCompare(b.sn,'en');
const last=(f,d)=>(a,b)=>{const x=f(a),y=f(b);return x==null?(y==null?name(a,b):1):y==null?-1:(x-y)*d||name(a,b)};
const SORT={az:name,za:(a,b)=>name(b,a),new:last(s=>s.y,-1),old:last(s=>s.y,1),bold:last(s=>s.b?.[0],1),bnew:last(s=>s.b?.[0],-1),country:(a,b)=>a.c[0].localeCompare(b.c[0],'en')||name(a,b),area:last(s=>s.a,-1),near:last(s=>s.km,1)};
function rank(s){if(!F.q)return 0;return s.fn.startsWith(F.q)?0:s.fn.includes(F.q)?1:s.fc.includes(F.q)?2:3}
function apply(keepScroll){
  const all=S.filter(s=>pass(s));hits=new Set(all);$('#msg').hidden=true;
  shown=(F.inview?all.filter(onScreen):all).sort(SORT[F.sort]);
  if(F.q&&F.sort==='az')shown.sort((a,b)=>rank(a)-rank(b));
  const n=shown.length;$('#count').textContent=n===S.length?`${n.toLocaleString('en')} sites`:`${n.toLocaleString('en')} of ${S.length.toLocaleString('en')} sites`;
  const set=(k,label,on)=>{const b=$(`[data-pop=${k}]`);b.textContent=label;b.classList.toggle('on',on)};
  const many=(k,one)=>{const v=[...F[k]];set(k,v.length===0?one:v.length===1?v[0]:`${v[0]} + ${v.length-1} more`,v.length>0)};
  set('mine',F.mine.size===1?MINE[[...F.mine][0]]:'My list',F.mine.size>0);
  many('continent','Continent');many('country','Country');
  set('listed',full.listed()?'Year listed':F.listed[0]===F.listed[1]?`Listed ${F.listed[0]}`:`Listed ${F.listed[0]} to ${F.listed[1]}`,!full.listed());
  set('built',full.built()?'Year built':`Built ${builtText()}`,!full.built());
  document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',F.kind.has(b.dataset.kind)));
  $('#danger').setAttribute('aria-pressed',F.danger);$('#single').setAttribute('aria-pressed',F.single);
  $('#clear').hidden=!(F.kind.size||F.continent.size||F.country.size||F.mine.size||F.danger||F.single||F.q||!full.listed()||!full.built());
  $('#sort').value=F.sort;$('#inview').checked=F.inview;
  page=0;$('#cards').textContent='';if(!keepScroll)$('#list').scrollTop=0;
  if(n)more();else $('#cards').innerHTML='<div class="empty"><b>No sites match</b>Remove a filter, or check the spelling of your search.'+(F.inview?' You’re also limiting the list to the map view.':'')+'</div>';
  draw();save();
}
function builtText(){const [a,b]=F.built;return a===0?`before ${eraY(ERA[b])}`:b===ERA.length-1?`${eraY(ERA[a])} or later`:`${eraY(ERA[a])} to ${eraY(ERA[b])}`}
function clearAll(){F.q='';$('#q').value='';F.kind.clear();F.continent.clear();F.country.clear();F.mine.clear();F.danger=F.single=false;F.listed=[Y0,Y1];F.built=[0,ERA.length-1];closePop();apply();fit([])}

/* ---------- Address bar ---------- */
function save(){
  const p=new URLSearchParams;if(F.q)p.set('q',F.q);if(F.kind.size)p.set('type',[...F.kind].join(''));
  if(F.continent.size)p.set('continent',[...F.continent].join('|'));if(F.country.size)p.set('country',[...F.country].join('|'));
  if(!full.listed())p.set('listed',F.listed.join('-'));if(!full.built())p.set('built',F.built.join('-'));
  if(F.mine.size)p.set('mine',[...F.mine].join('|'));if(F.danger)p.set('danger','1');if(F.single)p.set('single','1');if(SAT)p.set('satellite','1');if(F.sort!=='az'&&F.sort!=='near')p.set('sort',F.sort);
  const u=(p.size?'?'+p:location.pathname)+(sel?'#'+sel.i:'');if(u!==location.search+location.hash)history.replaceState(null,'',u);
}
function load(){
  const p=new URLSearchParams(location.search),nums=k=>(p.get(k)||'').split('-').map(Number);
  F.q=fold(p.get('q')||'').trim();$('#q').value=p.get('q')||'';
  for(const c of p.get('type')||'')if(KIND[c])F.kind.add(c);
  for(const c of (p.get('continent')||'').split('|'))if(CONT.includes(c))F.continent.add(c);
  for(const c of (p.get('country')||'').split('|'))if(COUNTRIES.includes(c))F.country.add(c);
  let [a,b]=nums('listed');if(a>=Y0&&b<=Y1&&a<=b)F.listed=[a,b];[a,b]=nums('built');if(a>=0&&b<ERA.length&&a<b)F.built=[a,b];
  for(const m of (p.get('mine')||'').split('|'))if(MINE[m])F.mine.add(m);
  F.danger=p.has('danger');F.single=p.has('single');SAT=p.has('satellite');colours();satButton();if(p.get('sort')!=='near'&&SORT[p.get('sort')])F.sort=p.get('sort');
}

/* ---------- Cards ---------- */
let page=0;const STEP=24;
function carousel(s,w,eager){
  const el=document.createElement('div');el.className='car';
  if(!s.p.length){el.innerHTML=`<div class="none"><i class="mk ${s.k}"></i>No free photo found</div>`;return el}
  const n=s.p.length;
  el.innerHTML=`<div class="track"></div>${n>1?`<button class="nav p" aria-label="Previous photo" disabled>${ARROW.p}</button><button class="nav n" aria-label="Next photo">${ARROW.n}</button><span class="num">1/${n}</span>`:''}`;
  const tr=el.firstChild;let at=0;
  const imgs=s.p.map((p,i)=>{const m=new Image;m.alt=i?`${s.n}, photo ${i+1}`:s.n;m.decoding='async';if(!eager)m.loading='lazy';
    m.onerror=()=>{if(!m.dataset.o&&/^thumb\//.test(p[0])){m.dataset.o=1;m.src=IMG+p[0].replace(/^thumb\//,'').replace(/\/[^/]+$/,'')}else m.style.visibility='hidden'};
    tr.append(m);return m});
  const get=i=>{const m=imgs[i];if(m&&!m.src&&!m.dataset.s){m.dataset.s=1;m.src=src(s.p[i],w)}};
  get(0);if(eager)get(1);
  if(n>1){const [b,f]=el.querySelectorAll('.nav'),num=el.querySelector('.num');
    const show=i=>{if(i===at)return;at=i;b.disabled=i===0;f.disabled=i===n-1;num.textContent=`${i+1}/${n}`;get(i);get(i+1);el.onshow?.(i)};
    const go=d=>{const i=Math.max(0,Math.min(n-1,at+d));get(i);get(i+1);tr.scrollTo({left:i*tr.clientWidth,behavior:still.matches?'auto':'smooth'})};
    b.onclick=e=>{e.stopPropagation();go(-1)};f.onclick=e=>{e.stopPropagation();go(1)};
    el.addEventListener('pointerenter',()=>get(1),{once:true});tr.addEventListener('touchstart',()=>get(1),{once:true,passive:true});
    tr.addEventListener('scroll',()=>show(Math.round(tr.scrollLeft/tr.clientWidth)),{passive:true});
  }
  return el;
}
// Kilometres between the closest locations of two sites; V holds them as points on a unit sphere.
const vec=([x,y])=>{x*=Math.PI/180;y*=Math.PI/180;const c=Math.cos(y);return[c*Math.cos(x),c*Math.sin(x),Math.sin(y)]};
const apart=(A,B)=>{let m=4;for(const a of A)for(const b of B){const d=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;if(d<m)m=d}return 2*Math.asin(Math.sqrt(m)/2)*6371};
const kmText=k=>k<1?'Under 1 km':Math.round(k).toLocaleString('en')+' km';
const places=(s,n=3)=>s.c.length>n?`${s.c.slice(0,n-1).join(', ')}${n>2?',':''} and ${s.c.length-n+1} more`:s.c.join(', ');
function card(s){
  const el=document.createElement('article');el.className='card';
  const car=carousel(s,500);car.addEventListener('click',e=>{if(!e.target.closest('.nav'))open(s)});
  const byBuilt=F.sort==='bold'||F.sort==='bnew';
  el.append(car);el.insertAdjacentHTML('beforeend',`<h2><button>${esc(s.n)}</button></h2><p class="meta"><i class="mk ${s.k}" title="${KIND[s.k]}"></i><span>${esc(places(s,2))}</span><span class="yr">${F.sort==='near'&&s.km!=null?kmText(s.km):byBuilt?(s.b?'Built '+esc(s.b[2]):'No build date'):'Listed '+s.y}</span></p>${s.x?'<p class="meta bad">In danger</p>':''}${mine[s.i]?`<p class="meta my">${MINE[mine[s.i]]}</p>`:''}<p class="d">${esc(s.d)}</p>`);
  el.querySelector('h2 button').onclick=()=>open(s);
  el.onpointerenter=()=>{hover=s;draw()};el.onpointerleave=()=>{hover=null;draw()};
  return el;
}
function more(){const f=document.createDocumentFragment();for(const s of shown.slice(page*STEP,(page+1)*STEP))f.append(card(s));page++;$('#cards').append(f)}
new IntersectionObserver(e=>{if(e[0].isIntersecting&&page&&page*STEP<shown.length)more()},{root:$('#list'),rootMargin:'900px'}).observe($('#more'));

/* ---------- One site ---------- */
const osm=g=>`https://www.openstreetmap.org/?mlat=${g[1]}&mlon=${g[0]}#map=13/${g[1]}/${g[0]}`;
const locList=a=>`<ul class="locs">${a.map(l=>`<li><a href="${osm(l)}" target="_blank" rel="noopener">${esc(l[2]||'Unnamed location')}</a></li>`).join('')}</ul>`;
let back=null,stale=false; // stale: My list changed while a site was open, so the cards need redrawing
function open(s,quiet){
  if(!sel)back=document.activeElement;if(TL.run)play(false);
  sel=s;const D=$('#detail'),at=shown.indexOf(s);D.textContent='';
  const bar=document.createElement('div');bar.className='dbar';
  bar.innerHTML=`<button>${ARROW.p}All sites</button><button ${at<1?'disabled':''}>Previous</button><button ${at<0||at>=shown.length-1?'disabled':''}>Next</button>`;
  const [x,p,n]=bar.children;x.onclick=close;p.onclick=()=>open(shown[at-1]);n.onclick=()=>open(shown[at+1]);
  const car=carousel(s,960,true),credit=document.createElement('p');credit.className='credit';
  const cr=i=>{const h=s.p[i];if(h)credit.innerHTML=`Photo: <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(h[1].replace(/ /g,'_'))}" target="_blank" rel="noopener">${esc(h[2]||'Wikimedia Commons')}</a>${h[3]?', '+esc(h[3]):''}`};
  cr(0);car.onshow=cr;
  const u=`https://whc.unesco.org/en/list/${s.i}/`,near=s.g?S.filter(o=>o!==s&&o.g).map(o=>[apart(s.V,o.V),o]).sort((a,b)=>a[0]-b[0]).slice(0,4):[];
  D.append(bar,car,credit);
  D.insertAdjacentHTML('beforeend',`<h2>${esc(s.n)}</h2><p class="where"><i class="mk ${s.k}"></i>${esc(s.c.join(', '))}</p>
   <div class="keep" role="group" aria-label="My list">${Object.entries(MINE).map(([k,v])=>`<button data-mine="${k}" aria-pressed="${mine[s.i]===k}">${v}</button>`).join('')}</div>
   <p class="d">${s.d?esc(s.d):'UNESCO has not published a short description of this site yet.'}</p>
   <dl class="facts"><dt>Listed</dt><dd>${s.y}</dd>
   ${s.k==='N'?'':`<dt>Built</dt><dd>${s.b?esc(s.b[2]):'UNESCO’s text gives no date'}</dd>`}
   ${s.x?`<dt>In danger</dt><dd class="bad">${s.x>1?`On the danger list since ${s.x}`:'On the danger list'}</dd>`:''}
   <dt>Type</dt><dd>${KIND[s.k]}</dd>
   ${s.a?`<dt>Area</dt><dd>${s.a>=1000?Math.round(s.a/100).toLocaleString('en')+' km²':s.a.toLocaleString('en')+' hectares'}</dd>`:''}
   ${s.l?`<dt>Locations</dt><dd>${s.l.length} places, joined by a line on the map</dd>`:''}
   ${s.ap?'<dt>Map point</dt><dd>Approximate. UNESCO gives no coordinates</dd>':''}
   ${s.q.length?`<dt>Listed for</dt><dd><ul>${s.q.map(c=>`<li>${CRIT[c]} (${c})</li>`).join('')}</ul></dd>`:''}</dl>
   <p class="links"><a href="${u}" target="_blank" rel="noopener">Read more at UNESCO</a><a href="${u}gallery/" target="_blank" rel="noopener">UNESCO’s photos</a>${s.g&&!s.ap&&!s.l?`<a href="${osm(s.g)}" target="_blank" rel="noopener">Street map</a>`:''}</p>
   ${s.l?`<h3>Locations</h3>${locList(s.l.slice(0,s.l.length>10?8:10))}${s.l.length>10?`<details class="all"><summary>${s.l.length-8} more</summary>${locList(s.l.slice(8))}</details>`:''}`:''}
   ${near.length?'<h3>Nearest sites</h3><ul class="near"></ul>':''}`);
  D.querySelectorAll('[data-mine]').forEach(b=>b.onclick=()=>{setMine(s,b.dataset.mine);D.querySelectorAll('[data-mine]').forEach(x=>x.setAttribute('aria-pressed',mine[s.i]===x.dataset.mine));stale=true});
  for(const [km,o] of near){const li=document.createElement('li');li.innerHTML=`<button><i class="mk ${o.k}"></i><span>${esc(o.n)}</span><em>${km<1?'under 1':Math.round(km).toLocaleString('en')} km</em></button>`;li.firstChild.onclick=()=>open(o);D.querySelector('.near').append(li)}
  D.hidden=false;D.scrollTop=0;$('#list').inert=true;if(!quiet)D.focus({preventScroll:true});
  document.title=`${s.n}, World Heritage map`;save();toSite(s);draw();
}
function close(){if(!sel)return;sel=null;$('#detail').hidden=true;$('#list').inert=false;document.title='World Heritage map';save();draw();if(stale){stale=false;const y=$('#list').scrollTop,p=page;apply(true);while(page<p&&page*STEP<shown.length)more();$('#list').scrollTop=y}if(back?.isConnected)back.focus({preventScroll:true})}

/* ---------- Map ---------- */
const cv=$('#map'),cx=cv.getContext('2d'),tip=$('#tip');
const RENAME={Turkey:'Türkiye',Macedonia:'North Macedonia','Bosnia and Herz.':'Bosnia and Herzegovina','Dem. Rep. Congo':'DR Congo','S. Sudan':'South Sudan','W. Sahara':'Western Sahara','Central African Rep.':'Central African Republic','Eq. Guinea':'Equatorial Guinea','Dominican Rep.':'Dominican Republic'};
let W=0,H=0,R=1,MAXK=160,T=d3.zoomIdentity,proj,land,lines,labels=[],topo,raf=0;
const zoom=d3.zoom().scaleExtent([1,160]).on('zoom',e=>{T=e.transform;draw()}).on('end',()=>{if(F.inview)apply()});
const sc=s=>[T.applyX(s.X)+(s.dx||0),T.applyY(s.Y)+(s.dy||0)];
const inView=(p,m=0)=>{const [x,y]=sc(p);return x>=-m&&y>=-m&&x<=W+m&&y<=H+m};
const onScreen=s=>s.L.some(p=>inView(p));
// s.L holds every location of a site. Ones too close to tell apart at this zoom are drawn as one mark, which counts how many it stands for.
function spots(s){
  if(s.L.length<2)return s.L;
  const lv=level();if(s.lv===lv)return s.at;
  const c=rad(2**lv)*2.4/2**lv,m=new Map;for(const p of s.L){const k=Math.floor(p.X/c)+','+Math.floor(p.Y/c);let o=m.get(k);o?o.n++:m.set(k,o={X:p.X,Y:p.Y,t:p.t,n:1});p.o=o}
  s.lv=lv;return s.at=[...m.values()];
}
// Sites too crowded to tell apart are drawn as one bubble holding their number. Worked out once per half step of zoom, so
// bubbles come apart as the map zooms in; at the closest zoom, marks still on top of each other are fanned out instead.
const level=()=>Math.floor(Math.log2(T.k)*2+1e-6)/2,CLOSEST=7,bubR=n=>7+1.6*Math.log2(n);
let groups=[],gkey=[];
function group(){
  const lv=level(),key=[lv,hits,TL.on,W,H];if(key.every((v,i)=>v===gkey[i]))return;gkey=key;groups=[];
  const k=2**lv,r=rad(k),near=8+r*1.8,pts=[];
  for(const s of S)for(const p of spots(s)){p.b=null;p.dx=p.dy=0;if(!TL.on&&hits.has(s))pts.push({s,p,x:p.X*k,y:p.Y*k})}
  const grid=(a,c)=>{const m=new Map;for(const q of a){const g=Math.floor(q.x/c)+','+Math.floor(q.y/c);m.has(g)?m.get(g).push(q):m.set(g,[q])}
    return(q,d)=>{const out=[],i=Math.floor(q.x/c),j=Math.floor(q.y/c);for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(const o of m.get(u+','+v)||[])if((o.x-q.x)**2+(o.y-q.y)**2<d*d)out.push(o);return out}};
  const around=grid(pts,near),sites=a=>new Set(a.map(q=>q.s));
  if(lv>=CLOSEST){const done=new Set;for(const q of pts){if(done.has(q))continue;const a=around(q,r*2).filter(o=>!done.has(o));a.forEach(o=>done.add(o));if(sites(a).size<2)continue;
    const R0=Math.max(r*1.8,a.length*r*2.6/(2*Math.PI)),x=d3.mean(a,o=>o.x),y=d3.mean(a,o=>o.y);a.forEach((o,i)=>{const t=2*Math.PI*i/a.length-Math.PI/2;o.p.dx=x-o.x+R0*Math.cos(t);o.p.dy=y-o.y+R0*Math.sin(t)})}return}
  // Start from the most crowded spots. Two sites share a bubble only when their marks really overlap; three or more when they crowd.
  for(const q of pts)q.c=sites(around(q,near)).size;
  let B=[];const free=new Set(pts),make=a=>{const b={a,s:sites(a),x:d3.mean(a,q=>q.x),y:d3.mean(a,q=>q.y)};b.r=bubR(b.s.size);return b};
  for(const q of [...pts].sort((a,b)=>b.c-a.c)){if(q.c<2||!free.has(q))continue;let a=around(q,near).filter(o=>free.has(o));if(sites(a).size<3)a=a.filter(o=>(o.x-q.x)**2+(o.y-q.y)**2<(r*1.5)**2);
    if(sites(a).size<2)continue;a.forEach(o=>free.delete(o));B.push(make(a))}
  // Bubbles that would touch become one, and take in any mark they would cover.
  for(let go=true;go;){go=false;
    for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];if((a.x-b.x)**2+(a.y-b.y)**2<(a.r+b.r+1)**2){B[i]=make([...a.a,...b.a]);B.splice(j,1);j=i;go=true}}
    for(let i=0;i<B.length;i++){const b=B[i],a=[];for(const q of free)if((q.x-b.x)**2+(q.y-b.y)**2<(b.r+r*.6)**2)a.push(q);if(a.length){a.forEach(q=>free.delete(q));B[i]=make([...b.a,...a]);go=true}}}
  groups=B.map(b=>{const g={X:b.x/k,Y:b.y/k,r:b.r,s:[...b.s],p:b.a.map(q=>q.p)};let n=0;for(const s of g.s)n+=s.k==='N'?1:s.k==='M'?.5:0;g.nat=n/g.s.length;for(const p of g.p)p.b=g;return g});
}
// A bubble's rim is split between cultural and natural sites; a mixed site counts half to each.
function bubble(g){
  const [x,y]=sc(g),n=g.s.length,on=g===overG;cx.beginPath();cx.arc(x,y,g.r+1.5,0,7);cx.fillStyle=K.paper;cx.fill();
  const a=-Math.PI/2,m=a+2*Math.PI*g.nat;cx.lineCap='butt';cx.lineWidth=on?3:2;
  if(g.nat<1){cx.beginPath();cx.arc(x,y,g.r-.5,m,a+2*Math.PI);cx.strokeStyle=K.C;cx.stroke()}
  if(g.nat>0){cx.beginPath();cx.arc(x,y,g.r-.5,a,m);cx.strokeStyle=K.N;cx.stroke()}
  cx.font=`500 ${n>99?12.5:n>19?12:11}px "Akkurat Local",Sora,"Helvetica Neue",Arial,sans-serif`;cx.textAlign='center';cx.textBaseline='alphabetic';cx.fillStyle=K.ink;cx.fillText(n,x,y+4);
}
// Zoom to what a bubble holds, always far enough in to start splitting it.
function burst(g){const x=d3.extent(g.p,p=>p.X),y=d3.extent(g.p,p=>p.Y),k=Math.min(MAXK,Math.max(T.k*2,.7/Math.max((x[1]-x[0])/W,(y[1]-y[0])/H,1e-6)));
  move(d3.zoomIdentity.translate(W/2-k*(x[0]+x[1])/2,H/2-k*(y[0]+y[1])/2).scale(k))}
// The shortest set of lines that joins every location of a site, as pairs from s.L.
function joins(L){
  const out=[],n=L.length,d=new Array(n).fill(Infinity),from=new Array(n).fill(0),left=new Set(d.keys());let a=0;left.delete(0);
  while(left.size){let b=-1;for(const j of left){const q=(L[j].X-L[a].X)**2+(L[j].Y-L[a].Y)**2;if(q<d[j]){d[j]=q;from[j]=a}if(b<0||d[j]<d[b])b=j}out.push([L[from[b]],L[b]]);left.delete(b);a=b}
  return out;
}
function strings(list,w,alpha=1,exact){
  const end=p=>!exact&&p.o?.b||p; // a line into a bubble runs to its middle
  cx.beginPath();for(const s of list)for(const j of s.J){const a=end(j[0]),b=end(j[1]);if(a===b)continue;const x0=T.applyX(a.X),y0=T.applyY(a.Y),x1=T.applyX(b.X),y1=T.applyY(b.Y);
    if(Math.max(x0,x1)<0||Math.max(y0,y1)<0||Math.min(x0,x1)>W||Math.min(y0,y1)>H||Math.abs(x0-x1)+Math.abs(y0-y1)<2)continue;cx.moveTo(x0,y0);cx.lineTo(x1,y1)}
  cx.lineCap='round';cx.globalAlpha=alpha;if(K.edge){cx.lineWidth=w+1.6;cx.strokeStyle=K.edge;cx.stroke()}cx.lineWidth=w;cx.strokeStyle=K.line||K.ink;cx.stroke();cx.globalAlpha=1;
}
function size(){
  gkey=[];  const b=cv.getBoundingClientRect();if(!b.width||!b.height)return;const ow=W,oh=H,c=ow?[T.invertX(ow/2)/ow,T.invertY(oh/2)/oh]:null,k=T.k;
  W=b.width;H=b.height;R=Math.min(3,devicePixelRatio||1);cv.width=W*R;cv.height=H*R;
  // Whole inhabited world in view; Antarctica has no sites, so the frame leaves it out.
  // The satellite photo comes in square Mercator tiles, so the map changes to that projection to match it.
  proj=(SAT?d3.geoMercator():d3.geoNaturalEarth1()).fitExtent([[12,12],[W-12,H-12]],{type:'MultiPoint',coordinates:[[-178,20],[178,20],[0,80],[0,-56],[-168,66],[179,-45]]});
  MAXK=SAT?2**(TOPZ+9)/(2*Math.PI*proj.scale()):160;zoom.scaleExtent([1,MAXK]);
  const g=d3.geoPath(proj);land=new Path2D(g(topojson.merge(topo,topo.objects.countries.geometries.filter(o=>o.id!=='010'))));
  lines=new Path2D(g(topojson.mesh(topo,topo.objects.countries,(a,b)=>a!==b)));
  labels=topojson.feature(topo,topo.objects.countries).features.filter(f=>f.id!=='010').map(f=>{let big=f;if(f.geometry.type==='MultiPolygon'){let m=-1;for(const c of f.geometry.coordinates){const q={type:'Polygon',coordinates:c},a=d3.geoArea(q);if(a>m){m=a;big=q}}}
    const [[x0,y0],[x1,y1]]=g.bounds(big),[x,y]=g.centroid(big);return{n:RENAME[f.properties.name]||f.properties.name,x,y,w:x1-x0,h:y1-y0}}).filter(l=>isFinite(l.x)).sort((a,b)=>b.w*b.h-a.w*a.h);
  for(const s of S){for(const p of s.L)[p.X,p.Y]=proj(p.g);s.J||=joins(s.L);s.lv=null;
    // Where one point has to stand for the site, use its most central location rather than an empty spot between them.
    if(s.g){const [x,y]=proj(s.g),c=s.L.reduce((a,b)=>(b.X-x)**2+(b.Y-y)**2<(a.X-x)**2+(a.Y-y)**2?b:a);s.X=c.X;s.Y=c.Y}}
  zoom.extent([[0,0],[W,H]]).translateExtent([[-W*.15,-H*.15],[W*1.15,H*1.15]]);
  if(c)d3.select(cv).call(zoom.transform,d3.zoomIdentity.translate(W/2-c[0]*W*k,H/2-c[1]*H*k).scale(k));
  draw();
}
const draw=()=>{raf||=requestAnimationFrame(paint)};

/* ---------- Satellite photo ---------- */
const TOPZ=14,tiles=new Map; // the photo has 10 m detail, which zoom level 14 shows in full
const tileURL=(z,x,y)=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;
function tile(z,x,y,ask){
  const id=z+'/'+x+'/'+y;let m=tiles.get(id);
  if(m){tiles.delete(id);tiles.set(id,m)}
  else if(ask){m=new Image;m.decoding='async';m.onload=()=>{m.ok=true;if(SAT)draw()};m.onerror=()=>{m.bad=true;setTimeout(()=>{if(tiles.get(id)===m)tiles.delete(id)},15000)};m.src=tileURL(z,x,y);tiles.set(id,m)}
  return m;
}
function photo(){
  const s=proj.scale(),[tx,ty]=proj.translate(),w=2*Math.PI*s*T.k,X0=T.applyX(tx-Math.PI*s),Y0=T.applyY(ty-Math.PI*s);
  cx.fillStyle='#0a1a30';cx.fillRect(0,0,W,H);
  const z=Math.max(0,Math.min(TOPZ,Math.ceil(Math.log2(w*Math.min(R,2)/256)-.4))),n=2**z,t=w/n,px=v=>Math.round(v*R)/R,want=new Set;
  // Past the date line the photo repeats, so a wide screen has no blank edges.
  for(let y=Math.max(0,Math.floor(-Y0/t));y<n&&Y0+y*t<H;y++)for(let i=Math.floor(-X0/t);X0+i*t<W;i++){
    const x=((i%n)+n)%n,l=px(X0+i*t),u=px(Y0+y*t),dw=px(X0+(i+1)*t)-l,dh=px(Y0+(y+1)*t)-u,m=tile(z,x,y,true);want.add(m);
    if(m.ok){cx.drawImage(m,l,u,dw,dh);continue}
    // Until a tile arrives, stretch the matching part of a coarser one.
    for(let d=1;d<=z;d++){const q=2**d,o=tile(z-d,Math.floor(x/q),Math.floor(y/q),z-d<=1);if(o&&z-d<=1)want.add(o);if(o?.ok){const c=o.naturalWidth/q;cx.drawImage(o,(x%q)*c,(y%q)*c,c,c,l,u,dw,dh);break}}
  }
  // Drop requests the map has already moved past, then the tiles used longest ago.
  for(const [id,m] of tiles)if(!want.has(m)&&!m.ok&&!m.bad){m.onload=m.onerror=null;m.src='';tiles.delete(id)}
  for(const [id,m] of tiles){if(tiles.size<=400)break;if(!want.has(m))tiles.delete(id)}
}
function satButton(){$('#sat').setAttribute('aria-pressed',SAT);$('#satby').hidden=!SAT}
// Turning the photo on or off keeps the same place in the middle at about the same size.
function setSat(on){
  if(!land)return;d3.select(cv).interrupt();const k=T.k,p=[T.invertX(W/2),T.invertY(H/2)],g=proj.invert(p)||[0,20];g[0]=Math.max(-179,Math.min(179,g[0]));g[1]=Math.max(-60,Math.min(80,g[1]));
  const span=()=>Math.abs(proj([g[0],g[1]+.01])[1]-proj(g)[1]),was=span();
  SAT=on;colours();satButton();size();
  const n=k<1.05?1:Math.max(1,Math.min(MAXK,k*was/span())),[x,y]=proj(g);
  d3.select(cv).call(zoom.transform,n===1?d3.zoomIdentity:d3.zoomIdentity.translate(W/2-x*n,H/2-y*n).scale(n));
  hover=overG=null;tipFor(null);F.inview?apply():save();
}
$('#sat').onclick=()=>setSat(!SAT);

const rad=(k=T.k)=>Math.min(6.5,(W<600?2:2.5)+Math.log2(k)*.75);
function mark(k,x,y,r,mono){
  if(k==='C'){cx.fillStyle=mono||K.C;cx.fillRect(x-r*.88,y-r*.88,r*1.76,r*1.76)}
  else if(k==='N'){cx.fillStyle=mono||K.N;cx.beginPath();cx.arc(x,y,r,0,7);cx.fill()}
  else{const o=r*1.3;cx.beginPath();cx.arc(x,y,o,0,7);cx.fillStyle=K.paper;cx.fill();cx.lineWidth=Math.max(1,r*.32);cx.strokeStyle=mono||K.N;cx.stroke();const q=r*.55;cx.fillStyle=mono||K.C;cx.fillRect(x-q,y-q,q*2,q*2)}
}
function paint(){
  raf=0;if(!land)return;cx.setTransform(R,0,0,R,0,0);cx.clearRect(0,0,W,H);
  if(SAT)photo();
  cx.save();cx.translate(T.x,T.y);cx.scale(T.k,T.k);
  if(!SAT){cx.fillStyle=K.land;cx.fill(land);cx.lineWidth=1/T.k;cx.strokeStyle=K.paper;cx.stroke(lines)}
  else if(T.k<120){cx.globalAlpha=Math.min(.45,(120-T.k)/120);cx.lineWidth=.8/T.k;cx.strokeStyle='#fff';cx.stroke(lines)} // the borders are too coarse to show up close
  cx.restore();
  group();if(TL.on)return paintTime();
  const r=rad();
  if(hits.size<S.length){cx.fillStyle=K.dim;for(const s of S)if(!hits.has(s)&&!(F.single&&s.L.length>1))for(const p of spots(s))if(inView(p,9)){const [x,y]=sc(p);cx.beginPath();cx.arc(x,y,Math.max(1,r*.42),0,7);cx.fill()}}
  strings(hits,.8,sel||hover?.25:.6);
  if(T.k>2){cx.font='400 12px "Akkurat Local",Sora,"Helvetica Neue",Arial,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle=K.soft;cx.strokeStyle=K.land;cx.lineWidth=3;cx.lineJoin='round';const put=[];
    for(const l of labels){const x=T.applyX(l.x),y=T.applyY(l.y);if(x<-60||y<-20||x>W+60||y>H+20)continue;const w=cx.measureText(l.n).width;if(l.w*T.k<w*.9||l.h*T.k<16)continue;
      if(put.some(p=>Math.abs(p[0]-x)<(p[2]+w)/2+6&&Math.abs(p[1]-y)<16))continue;put.push([x,y,w]);cx.strokeText(l.n,x,y);cx.fillText(l.n,x,y)}}
  for(const k of 'CNM')for(const s of S){if(s.k!==k||!hits.has(s))continue;for(const q of spots(s)){if(q.b||!inView(q,9))continue;const p=sc(q);if((SAT||T.k>5)&&k!=='M'){cx.fillStyle=K.paper;cx.beginPath();if(k==='C')cx.rect(p[0]-r*.88-1,p[1]-r*.88-1,r*1.76+2,r*1.76+2);else cx.arc(p[0],p[1],r+1,0,7);cx.fill()}mark(k,p[0],p[1],r)}}
  for(const g of groups)if(inView(g,24))bubble(g);
  for(const s of new Set([sel,hover]))if(s)ring(s,r);
}
// The open or pointed-at site: a ring at each location, joined by a heavier line.
function ring(s,r){
  const many=s.L.length>1,q=many?Math.max(4,r*1.15):Math.max(6.5,r*1.35),o=many?q+3.5:q*1.9,at=spots(s).filter(p=>inView(p,20)).map(sc),disc=(e,c)=>{cx.fillStyle=c;for(const [x,y] of at){cx.beginPath();cx.arc(x,y,e,0,7);cx.fill()}};
  strings([s],1.75,1,true);disc(o+.75,K.ink);disc(o-.75,K.paper);for(const [x,y] of at)mark(s.k,x,y,q*(s.k==='M'?.8:.9));
}
// The nearest location to a point on the map, as [site, location].
function pickAt(x,y,rch){let b=null,m=rch*rch;for(const s of hits){if(TL.on&&!(when(s)<=TL.t))continue;for(const p of spots(s)){if(p.b)continue;const [a,c]=sc(p),d=(a-x)**2+(c-y)**2;if(d<m){m=d;b=[s,p]}}}return b}
let overG=null;
const bubbleAt=(x,y,m)=>groups.find(g=>{const [a,b]=sc(g);return(a-x)**2+(b-y)**2<(g.r+m)**2});
function place(x,y,r){tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.transform=`translate(${Math.max(8,Math.min(W-w-8,x-w/2))}px,${y-h-r<4?y+r+2:y-h-r}px)`}
function tipGroup(g){const n=g.s.length,a=[...g.s].sort(name).slice(0,n>5?3:5);tip.innerHTML=`<b>${n} sites</b>${a.map(s=>esc(s.n.length>44?s.n.slice(0,42).trim()+'…':s.n)).join('<br>')}${n>a.length?`<br>and ${n-a.length} more`:''}`;place(...sc(g),g.r+8)}
function tipFor(at){if(!at){tip.hidden=true;return}const [s,p]=at,[x,y]=sc(p),all=s.L.length;tip.innerHTML=`<b>${esc(s.n)}</b>${all>1?esc(p.n>1?`${p.n} of its ${all} locations`:p.t||`One of ${all} locations`)+'<br>':''}${esc(places(s,3))}`;place(x,y,18)}
cv.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||e.buttons){overG=null;tipFor(null);return}const g=bubbleAt(e.offsetX,e.offsetY,1)||null,at=g?null:pickAt(e.offsetX,e.offsetY,14),s=at?at[0]:null;cv.classList.toggle('over',!!(s||g));if(s!==hover||g!==overG){hover=s;overG=g;draw()}g?tipGroup(g):tipFor(at)});
cv.addEventListener('pointerleave',()=>{hover=overG=null;tipFor(null);draw()});
cv.addEventListener('click',e=>{const g=bubbleAt(e.offsetX,e.offsetY,small.matches?6:1);if(g){overG=null;tipFor(null);return burst(g)}const at=pickAt(e.offsetX,e.offsetY,small.matches?24:14);if(at){tipFor(null);open(at[0])}});
cv.addEventListener('keydown',e=>{const m={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key],z=d3.select(cv);if(m){e.preventDefault();z.call(zoom.translateBy,m[0]/T.k,m[1]/T.k)}else if(e.key==='+'||e.key==='=')z.call(zoom.scaleBy,1.6);else if(e.key==='-')z.call(zoom.scaleBy,1/1.6)});
const move=(t,ms=650)=>{const z=d3.select(cv);still.matches?z.call(zoom.transform,t):z.transition().duration(ms).call(zoom.transform,t)};
const step=k=>{const z=d3.select(cv);(still.matches?z:z.transition().duration(220)).call(zoom.scaleBy,k)};
$('#zin').onclick=()=>step(2);$('#zout').onclick=()=>step(.5);
function toSite(s){if(!s.g||small.matches)return;
  if(s.L.length>1){const x=d3.extent(s.L,p=>p.X),y=d3.extent(s.L,p=>p.Y),seen=s.L.every(p=>inView(p,-24)),wide=Math.max(x[1]-x[0],y[1]-y[0])*T.k;return seen&&wide>W*.2?undefined:frame(x,y,40)}
  const k=Math.max(T.k,5);if(T.k>=5){const [x,y]=sc(s);if(x>60&&y>60&&x<W-60&&y<H-60)return}move(d3.zoomIdentity.translate(W/2-s.X*k,H/2-s.Y*k).scale(k))}
function fit(a){a=a.filter(s=>s.g);if(!a.length)return move(d3.zoomIdentity);const x=d3.extent(a,s=>s.X),y=d3.extent(a,s=>s.Y);frame(x,y,24)}
function frame(x,y,most){const k=Math.max(1,Math.min(most,.8/Math.max((x[1]-x[0])/W,(y[1]-y[0])/H,.001)));move(d3.zoomIdentity.translate(W/2-k*(x[0]+x[1])/2,H/2-k*(y[0]+y[1])/2).scale(k))}
// Filtering by place moves the map there; far-flung territories don't drag the view out.
function fitPlaces(){if(!F.continent.size&&!F.country.size)return fit([]);const a=[...hits].filter(s=>s.g&&(s.c.length===1||F.country.size));if(a.length<6)return fit(a);const q=(f,p)=>d3.quantile(a.map(f).sort(d3.ascending),p),[x0,x1,y0,y1]=[q(s=>s.X,.04),q(s=>s.X,.96),q(s=>s.Y,.04),q(s=>s.Y,.96)];fit(a.filter(s=>s.X>=x0&&s.X<=x1&&s.Y>=y0&&s.Y<=y1))}

/* ---------- Play through time ---------- */
const TL={on:false,by:'built',t:0,run:false,last:0},FIRST=-45000;
const eraEdge=i=>i===0?FIRST:i===ERA.length-1?Y1:ERA[i];
// Position 0 to 1. Built years use the same uneven steps as the filter; listed years are even.
function when(s){if(TL.by==='listed')return (s.y-Y0)/(Y1-Y0);if(!s.b)return NaN;const y=s.b[0],i=s.e,a=eraEdge(i),b=eraEdge(i+1);return (i+Math.max(0,Math.min(1,(y-a)/(b-a))))/(ERA.length-1)}
function yearAt(t){if(TL.by==='listed')return String(Math.floor(Y0+t*(Y1-Y0)+1e-6));const n=ERA.length-1,i=Math.min(n-1,Math.floor(t*n)),a=eraEdge(i),b=eraEdge(i+1),y=a+(t*n-i)*(b-a);
  const q=y<-10000?1000:y<-1000?100:y<1500?10:1,r=Math.round(y/q)*q||1;return r<0?Math.abs(r).toLocaleString('en')+' BCE':r<1000?r+' CE':String(r)}
function paintTime(){
  const r=rad(),t=TL.t,now=[];let all=0;
  for(const s of hits){const w=when(s);if(!(w>=0))continue;all++;if(w<=t+1e-9)now.push(s)}
  const n=now.length;strings(now,.8,.6);
  for(const s of now){const age=(t-when(s))/.035,fresh=!still.matches&&TL.run&&age<1?1-age:0;
    for(const p of spots(s)){if(!inView(p,9))continue;const [x,y]=sc(p);
      if(fresh){cx.globalAlpha=fresh*.3;cx.beginPath();cx.arc(x,y,r+12*(1-fresh),0,7);cx.fillStyle=s.k==='N'?K.N:K.C;cx.fill();cx.globalAlpha=1}
      if(SAT&&s.k!=='M'){cx.fillStyle=K.paper;cx.beginPath();if(s.k==='C')cx.rect(x-r*.88-1,y-r*.88-1,r*1.76+2,r*1.76+2);else cx.arc(x,y,r+1,0,7);cx.fill()}
      mark(s.k,x,y,r*(1+fresh*.7))}}
  for(const h of new Set([sel,hover]))if(h&&(h===sel||hits.has(h)&&when(h)<=t))ring(h,r);
  $('#tyear').textContent=yearAt(t);$('#tcount').textContent=small.matches?`${n.toLocaleString('en')} sites`:`${n.toLocaleString('en')} of ${all.toLocaleString('en')} sites`;
  const g=$('#trange');g.value=t*1000;g.setAttribute('aria-valuetext',yearAt(t));
}
function tick(now){if(!TL.run)return;TL.t=Math.min(1,TL.t+Math.min(100,now-TL.last)/(TL.by==='built'?22000:14000));TL.last=now;draw();if(TL.t>=1)return play(false);requestAnimationFrame(tick)}
function play(on){TL.run=on;if(on&&TL.t>=1)TL.t=0;const b=$('#tgo');b.innerHTML=on?'<svg viewBox="0 0 16 16"><path d="M5 3v10M11 3v10"/></svg>':'<svg viewBox="0 0 16 16"><path class="f" d="M4 2.5v11l9-5.5z"/></svg>';b.setAttribute('aria-label',on?'Pause':'Play');if(on){TL.last=performance.now();requestAnimationFrame(tick)}draw()}
function timeline(on){TL.on=on;$('#time').hidden=!on;$('#tplay').setAttribute('aria-pressed',on);$('#tplay').title=on?'Close the timeline':'Play through time';$('.map').classList.toggle('timed',on);tipFor(null);if(on){if(sel)close();TL.t=0;play(true);$('#tgo').focus()}else{play(false);$('#tplay').focus()}}
$('#tplay').onclick=()=>timeline(!TL.on);$('#tclose').onclick=()=>timeline(false);$('#tgo').onclick=()=>play(!TL.run);
$('#trange').oninput=e=>{const v=e.target.value/1000;if(TL.run)play(false);TL.t=v;draw()};
document.querySelectorAll('[data-by]').forEach(b=>b.onclick=()=>{TL.by=b.dataset.by;document.querySelectorAll('[data-by]').forEach(x=>x.setAttribute('aria-pressed',x===b));TL.t=0;play(true)});

/* ---------- Filter menus ---------- */
const P=$('#pop');let openPop=null;
function closePop(focus){if(!openPop)return;P.hidden=true;openPop.setAttribute('aria-expanded','false');if(focus)openPop.focus();openPop=null}
function showPop(b){
  const was=openPop;closePop();if(was===b)return;openPop=b;b.setAttribute('aria-expanded','true');const k=b.dataset.pop;P.setAttribute('aria-label',b.textContent);
  k==='mine'?minePop():k==='continent'||k==='country'?listPop(k):rangePop(k);P.hidden=false;
  const r=b.getBoundingClientRect();P.style.left=Math.max(8,Math.min(innerWidth-328,r.left))+'px';P.style.top=r.bottom+6+'px';P.querySelector('input')?.focus({preventScroll:true});
}
function listPop(k){
  const vals=k==='continent'?CONT:COUNTRIES,prop=k==='continent'?'r':'c',cnt=new Map;for(const s of S)if(pass(s,k))for(const v of s[prop])cnt.set(v,(cnt.get(v)||0)+1);
  P.innerHTML=(k==='country'?'<input class="f" type="text" placeholder="Find a country" aria-label="Find a country">':'')+'<div class="opts"></div>';
  const o=P.querySelector('.opts');
  const order=[...vals].sort((a,b)=>F[k].has(b)-F[k].has(a));
  for(const v of order){const l=document.createElement('label'),n=cnt.get(v)||0;if(!n)l.className='z';l.dataset.v=fold(v);l.innerHTML=`<input type="checkbox" ${F[k].has(v)?'checked':''}><span>${esc(v)}</span><span>${n}</span>`;l.firstChild.onchange=e=>{e.target.checked?F[k].add(v):F[k].delete(v);apply();fitPlaces()};o.append(l)}
  const f=P.querySelector('.f');if(f)f.oninput=()=>{const q=fold(f.value.trim());for(const l of o.children)l.hidden=!l.dataset.v.includes(q)};
}
function minePop(){
  const n=v=>S.filter(s=>mine[s.i]===v&&pass(s,'mine')).length;
  P.innerHTML='<div class="opts">'+Object.entries(MINE).map(([k,v])=>`<label><input type="checkbox" value="${k}" ${F.mine.has(k)?'checked':''}><span>${v}</span><span>${n(k)}</span></label>`).join('')+'</div><p class="note">'+(Object.keys(mine).length?'Saved in this browser only.':'Open any site and choose “Been here” or “Want to go” to start your list. It’s saved in this browser only.')+'</p>';
  P.querySelectorAll('input').forEach(i=>i.onchange=()=>{i.checked?F.mine.add(i.value):F.mine.delete(i.value);if(sel)close();apply()});
}
function rangePop(k){
  const L=k==='listed',lo=L?Y0:0,hi=L?Y1:ERA.length-1,bins=new Array(L?Y1-Y0+1:ERA.length-1).fill(0);let undated=0;
  for(const s of S)if(pass(s,k)){if(L)bins[s.y-Y0]++;else if(s.b)bins[s.e]++;else if(s.k!=='N')undated++}
  const m=Math.max(...bins,1);
  P.innerHTML=`<div class="range"><output></output><div class="hist">${bins.map((b,i)=>`<i style="height:${b/m*100}%" title="${L?Y0+i:eraY(ERA[i])+' to '+eraY(ERA[i+1])}: ${b}"></i>`).join('')}</div>
   <div class="two"><input type="range" min="${lo}" max="${hi}" value="${F[k][0]}" aria-label="From"><input type="range" min="${lo}" max="${hi}" value="${F[k][1]}" aria-label="To"></div>
   <div class="ends"><span>${L?Y0:'Earliest'}</span><span>${L?Y1:'Today'}</span></div>${L?'':`<p class="note">Goes by when building began. Leaves out natural sites${undated?` and ${undated} others with no date in UNESCO’s text`:''}.</p>`}</div>`;
  const [a,b]=P.querySelectorAll('.two input'),out=P.querySelector('output'),bars=[...P.querySelectorAll('.hist i')];
  const show=()=>{out.textContent=L?(full.listed()?'Any year':F.listed[0]===F.listed[1]?F.listed[0]:`${F.listed[0]} to ${F.listed[1]}`):(full.built()?'Any time':builtText().replace(/^./,c=>c.toUpperCase()));bars.forEach((i,n)=>i.classList.toggle('on',L?Y0+n>=F.listed[0]&&Y0+n<=F.listed[1]:n>=F.built[0]&&n<F.built[1]));a.style.zIndex=+a.value>(lo+hi)/2?2:1};
  const gap=L?0:1;let t;const go=e=>{let x=+a.value,y=+b.value;if(x>y-gap){if(e.target===a){x=Math.max(lo,y-gap);a.value=x;if(x>y-gap){y=x+gap;b.value=y}}else{y=Math.min(hi,x+gap);b.value=y;if(x>y-gap){x=y-gap;a.value=x}}}F[k]=[x,y];show();clearTimeout(t);t=setTimeout(apply,60)};
  a.oninput=b.oninput=go;show();
}

/* ---------- Light and dark: shares the choice made on the rest of noahdarwinlee.com ---------- */
const root=document.documentElement,night=matchMedia('(prefers-color-scheme:dark)');let day='light';
const chosen=()=>{try{const t=localStorage.getItem('ndl-theme');return /^(dark|light|white)$/.test(t)?t:null}catch{return null}};
function theme(){const t=chosen(),d=t?t==='dark':night.matches;if(t&&t!=='dark')day=t;root.dataset.theme=d?'dark':'light';colours();const b=$('#theme'),l=d?'Light mode':'Dark mode';b.setAttribute('aria-label',l);b.title=l;draw()}
$('#theme').onclick=()=>{try{localStorage.setItem('ndl-theme',root.dataset.theme==='dark'?day:'dark')}catch{}theme()};
night.addEventListener('change',theme);addEventListener('storage',e=>{if(e.key==='ndl-theme')theme()});addEventListener('pageshow',theme);theme();

/* ---------- Events ---------- */
// The note by the title: opens on hover, keyboard focus, or a tap.
const info=$('#info'),about=on=>{$('#about').hidden=!on;info.setAttribute('aria-expanded',on)},titleBox=$('.title');
info.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')about(true)});titleBox.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')about(false)});
info.onfocus=()=>{if(info.matches(':focus-visible'))about(true)};info.onblur=()=>about(false);
info.onclick=e=>{if(e.pointerType==='touch'||e.pointerType==='pen')about($('#about').hidden);else about(true)};
document.querySelectorAll('.dd').forEach(b=>b.onclick=()=>showPop(b));
document.addEventListener('pointerdown',e=>{if(openPop&&!P.contains(e.target)&&!e.target.closest('.dd'))closePop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')!$('#about').hidden?about(false):openPop?closePop(true):sel?close():TL.on&&timeline(false);
  else if(e.key==='/'&&!/INPUT|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}});
let qt;$('#q').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{F.q=fold(e.target.value).trim();if(sel)close();apply();$('#q').focus()},120)};
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{const k=b.dataset.kind;F.kind.has(k)?F.kind.delete(k):F.kind.add(k);closePop();if(sel)close();apply()});
$('#danger').onclick=()=>{F.danger=!F.danger;closePop();if(sel)close();apply()};
$('#single').onclick=()=>{F.single=!F.single;closePop();if(sel)close();apply()};
$('#clear').onclick=()=>{if(sel)close();clearAll()};
const say=t=>{$('#msg').textContent=t||'';$('#msg').hidden=!t};
$('#sort').onchange=e=>{const v=e.target.value,was=F.sort;say();if(v!=='near'){F.sort=v;return apply()}
  const no=t=>{F.sort=was;$('#sort').value=was;say(t)};if(!navigator.geolocation)return no('This browser can’t share your location.');
  say('Finding where you are…');navigator.geolocation.getCurrentPosition(p=>{if($('#sort').value!=='near')return;const me=[vec([p.coords.longitude,p.coords.latitude])];for(const s of S)if(s.g)s.km=apart(me,s.V);say();F.sort='near';apply()},
    r=>{if($('#sort').value==='near')no(r.code===1?'Allow location for this page in your browser to sort by distance.':'Your location couldn’t be found. Try again in a moment.')},{timeout:12000,maximumAge:6e5})};$('#inview').onchange=e=>{F.inview=e.target.checked;apply()};
addEventListener('hashchange',()=>{const s=byId.get(+location.hash.slice(1));s?s!==sel&&open(s):close()});

Promise.all(['data/sites.json','data/countries-50m.json'].map(u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()}))).then(([d,t])=>{
  topo=t;S=d;Y1=Math.max(...d.map(s=>s.y));F.listed=[Y0,Y1];
  for(const s of d){s.fn=fold(s.n);s.fc=fold(s.c.join(' '));s.hay=s.fn+' '+s.fc+' '+fold(s.d);s.sn=s.n.replace(/^[^\p{L}\p{N}]+/u,'').replace(/^(The|Le|La|Les|Los|El)\s+|^L[’']/i,'');if(s.b)s.e=eraOf(s.b[0]);s.L=s.l?s.l.map(([x,y,t])=>({g:[x,y],t,n:1})):s.g?[{g:s.g,t:'',n:1}]:[];s.V=s.L.map(p=>vec(p.g));byId.set(s.i,s)}
  COUNTRIES=[...new Set(d.flatMap(s=>s.c))].sort((a,b)=>a.localeCompare(b,'en'));
  $('#q').placeholder=`Search ${d.length.toLocaleString('en')} sites`;
  load();size();new ResizeObserver(()=>{const b=cv.getBoundingClientRect();if(b.width!==W||b.height!==H)size()}).observe(cv);d3.select(cv).call(zoom).on('dblclick.zoom',null);
  document.fonts.load('12px "Akkurat Local"').then(draw,()=>{});
  const s=byId.get(+location.hash.slice(1));apply();if(F.country.size||F.continent.size)fitPlaces();if(s)open(s,true);
}).catch(e=>{console.error(e);$('#cards').innerHTML='<div class="empty"><b>The site list didn’t load</b>Check your connection and reload the page. If you opened this file directly, start it through a local web server.</div>'});
