'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’ʿ']/g,'').toLowerCase();
const KIND={C:'Cultural',N:'Natural',M:'Mixed'},CONT=['Africa','Asia','Europe','North America','South America','Oceania'];
const CRIT={i:'A masterpiece of human creative genius',ii:'An important exchange of ideas in architecture, technology or design',iii:'Exceptional testimony to a tradition or civilization',iv:'An outstanding example of a type of building or landscape',v:'An outstanding example of traditional settlement or land use',vi:'Tied to events, beliefs or works of universal significance',vii:'Exceptional natural beauty or natural phenomena',viii:'A record of the Earth’s history and geology',ix:'Ongoing ecological and biological processes',x:'Vital habitat for biodiversity and threatened species'};
// Year built runs on uneven steps, since most sites fall in the last thousand years.
const ERA=[-1e9,-10000,-3000,-1000,-500,1,500,1000,1200,1400,1500,1600,1700,1800,1900,1e9];
const eraY=y=>y===-1e9?'Earliest':y===1e9?'today':y<0?Math.abs(y).toLocaleString('en')+' BCE':y===1?'1 CE':String(y);
const eraOf=y=>{let i=0;while(i<ERA.length-2&&y>=ERA[i+1])i++;return i};
const Y0=1978;let Y1=2026;
const IMG='https://upload.wikimedia.org/wikipedia/commons/',THUMB='https://thumb.wikimedia.org/wikipedia/commons/';
const src=(p,w)=>/^thumb\//.test(p[0])?THUMB+p[0].replace('/960px-',`/${w}px-`):IMG+p[0];
const ARROW={p:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>',n:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>'};
const still=matchMedia('(prefers-reduced-motion:reduce)'),small=matchMedia('(max-width:820px)');

let S=[],byId=new Map,shown=[],hits=new Set,sel=null,hover=null,COUNTRIES=[];
const F={q:'',kind:new Set,continent:new Set,country:new Set,listed:[Y0,Y1],built:[0,ERA.length-1],danger:false,mine:new Set,inview:false,sort:'az'};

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
  $('#danger').setAttribute('aria-pressed',F.danger);
  $('#clear').hidden=!(F.kind.size||F.continent.size||F.country.size||F.mine.size||F.danger||F.q||!full.listed()||!full.built());
  $('#sort').value=F.sort;$('#inview').checked=F.inview;
  page=0;$('#cards').textContent='';if(!keepScroll)$('#list').scrollTop=0;
  if(n)more();else $('#cards').innerHTML='<div class="empty"><b>No sites match</b>Remove a filter, or check the spelling of your search.'+(F.inview?' You’re also limiting the list to the map view.':'')+'</div>';
  draw();save();
}
function builtText(){const [a,b]=F.built;return a===0?`before ${eraY(ERA[b])}`:b===ERA.length-1?`${eraY(ERA[a])} or later`:`${eraY(ERA[a])} to ${eraY(ERA[b])}`}
function clearAll(){F.q='';$('#q').value='';F.kind.clear();F.continent.clear();F.country.clear();F.mine.clear();F.danger=false;F.listed=[Y0,Y1];F.built=[0,ERA.length-1];closePop();apply();fit([])}

/* ---------- Address bar ---------- */
function save(){
  const p=new URLSearchParams;if(F.q)p.set('q',F.q);if(F.kind.size)p.set('type',[...F.kind].join(''));
  if(F.continent.size)p.set('continent',[...F.continent].join('|'));if(F.country.size)p.set('country',[...F.country].join('|'));
  if(!full.listed())p.set('listed',F.listed.join('-'));if(!full.built())p.set('built',F.built.join('-'));
  if(F.mine.size)p.set('mine',[...F.mine].join('|'));if(F.danger)p.set('danger','1');if(F.sort!=='az'&&F.sort!=='near')p.set('sort',F.sort);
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
  F.danger=p.has('danger');if(p.get('sort')!=='near'&&SORT[p.get('sort')])F.sort=p.get('sort');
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
const kmText=k=>k<1?'Under 1 km':Math.round(k).toLocaleString('en')+' km';
const places=(s,n=3)=>s.c.length>n?`${s.c.slice(0,n-1).join(', ')} and ${s.c.length-n+1} more`:s.c.join(', ');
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
  const u=`https://whc.unesco.org/en/list/${s.i}/`,near=s.g?S.filter(o=>o!==s&&o.g).map(o=>[d3.geoDistance(s.g,o.g)*6371,o]).sort((a,b)=>a[0]-b[0]).slice(0,4):[];
  D.append(bar,car,credit);
  D.insertAdjacentHTML('beforeend',`<h2>${esc(s.n)}</h2><p class="where"><i class="mk ${s.k}"></i>${esc(s.c.join(', '))}</p>
   <div class="keep" role="group" aria-label="My list">${Object.entries(MINE).map(([k,v])=>`<button data-mine="${k}" aria-pressed="${mine[s.i]===k}">${v}</button>`).join('')}</div>
   <p class="d">${s.d?esc(s.d):'UNESCO has not published a short description of this site yet.'}</p>
   <dl class="facts"><dt>Listed</dt><dd>${s.y}</dd>
   ${s.k==='N'?'':`<dt>Built</dt><dd>${s.b?esc(s.b[2]):'UNESCO’s text gives no date'}</dd>`}
   ${s.x?`<dt>In danger</dt><dd class="bad">${s.x>1?`On the danger list since ${s.x}`:'On the danger list'}</dd>`:''}
   <dt>Type</dt><dd>${KIND[s.k]}</dd>
   ${s.a?`<dt>Area</dt><dd>${s.a>=1000?Math.round(s.a/100).toLocaleString('en')+' km²':s.a.toLocaleString('en')+' hectares'}</dd>`:''}
   ${s.m?`<dt>Locations</dt><dd>${s.m} separate places, shown as one point</dd>`:''}
   ${s.ap?'<dt>Map point</dt><dd>Approximate. UNESCO gives no coordinates</dd>':''}
   ${s.q.length?`<dt>Listed for</dt><dd><ul>${s.q.map(c=>`<li>${CRIT[c]} (${c})</li>`).join('')}</ul></dd>`:''}</dl>
   <p class="links"><a href="${u}" target="_blank" rel="noopener">Read more at UNESCO</a><a href="${u}gallery/" target="_blank" rel="noopener">UNESCO’s photos</a>${s.g&&!s.ap?`<a href="https://www.openstreetmap.org/?mlat=${s.g[1]}&mlon=${s.g[0]}#map=13/${s.g[1]}/${s.g[0]}" target="_blank" rel="noopener">Street map</a>`:''}</p>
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
let W=0,H=0,R=1,T=d3.zoomIdentity,proj,land,lines,labels=[],topo,raf=0;
const zoom=d3.zoom().scaleExtent([1,160]).on('zoom',e=>{T=e.transform;$('#zworld').hidden=T.k<1.05;draw()}).on('end',()=>{if(F.inview)apply()});
const sc=s=>[T.applyX(s.X),T.applyY(s.Y)];
const onScreen=s=>{if(!s.g)return false;const [x,y]=sc(s);return x>=0&&y>=0&&x<=W&&y<=H};
function size(){
  const b=cv.getBoundingClientRect();if(!b.width||!b.height)return;const ow=W,oh=H,c=ow?[T.invertX(ow/2)/ow,T.invertY(oh/2)/oh]:null,k=T.k;
  W=b.width;H=b.height;R=Math.min(3,devicePixelRatio||1);cv.width=W*R;cv.height=H*R;
  // Whole inhabited world in view; Antarctica has no sites, so the frame leaves it out.
  proj=d3.geoNaturalEarth1().fitExtent([[12,12],[W-12,H-12]],{type:'MultiPoint',coordinates:[[-178,20],[178,20],[0,80],[0,-56],[-168,66],[179,-45]]});
  const g=d3.geoPath(proj);land=new Path2D(g(topojson.merge(topo,topo.objects.countries.geometries.filter(o=>o.id!=='010'))));
  lines=new Path2D(g(topojson.mesh(topo,topo.objects.countries,(a,b)=>a!==b)));
  labels=topojson.feature(topo,topo.objects.countries).features.filter(f=>f.id!=='010').map(f=>{let big=f;if(f.geometry.type==='MultiPolygon'){let m=-1;for(const c of f.geometry.coordinates){const q={type:'Polygon',coordinates:c},a=d3.geoArea(q);if(a>m){m=a;big=q}}}
    const [[x0,y0],[x1,y1]]=g.bounds(big),[x,y]=g.centroid(big);return{n:RENAME[f.properties.name]||f.properties.name,x,y,w:x1-x0,h:y1-y0}}).filter(l=>isFinite(l.x)).sort((a,b)=>b.w*b.h-a.w*a.h);
  for(const s of S)if(s.g)[s.X,s.Y]=proj(s.g);
  zoom.extent([[0,0],[W,H]]).translateExtent([[-W*.15,-H*.15],[W*1.15,H*1.15]]);
  if(c)d3.select(cv).call(zoom.transform,d3.zoomIdentity.translate(W/2-c[0]*W*k,H/2-c[1]*H*k).scale(k));
  draw();
}
const draw=()=>{raf||=requestAnimationFrame(paint)};
const rad=()=>Math.min(6.5,(W<600?2:2.5)+Math.log2(T.k)*.75);
function mark(k,x,y,r,mono){
  if(k==='C'){cx.fillStyle=mono||'#1f35d6';cx.fillRect(x-r*.88,y-r*.88,r*1.76,r*1.76)}
  else if(k==='N'){cx.fillStyle=mono||'#0b8457';cx.beginPath();cx.arc(x,y,r,0,7);cx.fill()}
  else{const o=r*1.3;cx.beginPath();cx.arc(x,y,o,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=Math.max(1,r*.32);cx.strokeStyle=mono||'#0b8457';cx.stroke();const q=r*.55;cx.fillStyle=mono||'#1f35d6';cx.fillRect(x-q,y-q,q*2,q*2)}
}
function paint(){
  raf=0;if(!land)return;cx.setTransform(R,0,0,R,0,0);cx.clearRect(0,0,W,H);
  cx.save();cx.translate(T.x,T.y);cx.scale(T.k,T.k);cx.fillStyle='#eceef0';cx.fill(land);cx.lineWidth=1/T.k;cx.strokeStyle='#fff';cx.stroke(lines);cx.restore();
  if(TL.on)return paintTime();
  const r=rad(),vis=s=>{if(!s.g)return null;const p=sc(s);return p[0]<-9||p[1]<-9||p[0]>W+9||p[1]>H+9?null:p};
  if(hits.size<S.length)for(const s of S){if(hits.has(s))continue;const p=vis(s);if(p){cx.fillStyle='#c3c8cd';cx.beginPath();cx.arc(p[0],p[1],Math.max(1,r*.42),0,7);cx.fill()}}
  if(T.k>2){cx.font='400 12px "Akkurat Local",Sora,"Helvetica Neue",Arial,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle='#5f6870';cx.strokeStyle='#eceef0';cx.lineWidth=3;cx.lineJoin='round';const put=[];
    for(const l of labels){const x=T.applyX(l.x),y=T.applyY(l.y);if(x<-60||y<-20||x>W+60||y>H+20)continue;const w=cx.measureText(l.n).width;if(l.w*T.k<w*.9||l.h*T.k<16)continue;
      if(put.some(p=>Math.abs(p[0]-x)<(p[2]+w)/2+6&&Math.abs(p[1]-y)<16))continue;put.push([x,y,w]);cx.strokeText(l.n,x,y);cx.fillText(l.n,x,y)}}
  for(const k of 'CNM')for(const s of S){if(s.k!==k||!hits.has(s))continue;const p=vis(s);if(!p)continue;if(T.k>5&&k!=='M'){cx.fillStyle='#fff';cx.beginPath();if(k==='C')cx.rect(p[0]-r*.88-1,p[1]-r*.88-1,r*1.76+2,r*1.76+2);else cx.arc(p[0],p[1],r+1,0,7);cx.fill()}mark(k,p[0],p[1],r)}
  for(const s of new Set([sel,hover])){if(!s||!s.g)continue;const [x,y]=sc(s),q=Math.max(6.5,r*1.35);cx.beginPath();cx.arc(x,y,q*1.9,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=1.5;cx.strokeStyle='#14171a';cx.stroke();mark(s.k,x,y,q*(s.k==='M'?.8:.9))}
}
function pickAt(x,y,rch){let b=null,m=rch*rch;for(const s of hits){if(!s.g||TL.on&&!(when(s)<=TL.t))continue;const [a,c]=sc(s),d=(a-x)**2+(c-y)**2;if(d<m){m=d;b=s}}return b}
function tipFor(s,x,y){if(!s){tip.hidden=true;return}tip.innerHTML=`<b>${esc(s.n)}</b>${esc(places(s,3))}`;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.transform=`translate(${Math.max(8,Math.min(W-w-8,x-w/2))}px,${y-h-18<4?y+20:y-h-18}px)`}
cv.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||e.buttons){tipFor(null);return}const s=pickAt(e.offsetX,e.offsetY,14);cv.classList.toggle('over',!!s);if(s!==hover){hover=s;draw()}s?tipFor(s,...sc(s)):tipFor(null)});
cv.addEventListener('pointerleave',()=>{hover=null;tipFor(null);draw()});
cv.addEventListener('click',e=>{const s=pickAt(e.offsetX,e.offsetY,small.matches?24:14);if(s){tipFor(null);open(s)}});
cv.addEventListener('keydown',e=>{const m={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key],z=d3.select(cv);if(m){e.preventDefault();z.call(zoom.translateBy,m[0]/T.k,m[1]/T.k)}else if(e.key==='+'||e.key==='=')z.call(zoom.scaleBy,1.6);else if(e.key==='-')z.call(zoom.scaleBy,1/1.6)});
const move=(t,ms=650)=>{const z=d3.select(cv);still.matches?z.call(zoom.transform,t):z.transition().duration(ms).call(zoom.transform,t)};
const step=k=>{const z=d3.select(cv);(still.matches?z:z.transition().duration(220)).call(zoom.scaleBy,k)};
$('#zin').onclick=()=>step(2);$('#zout').onclick=()=>step(.5);$('#zworld').onclick=()=>move(d3.zoomIdentity);
function toSite(s){if(!s.g||small.matches)return;const k=Math.max(T.k,5);if(T.k>=5){const [x,y]=sc(s);if(x>60&&y>60&&x<W-60&&y<H-60)return}move(d3.zoomIdentity.translate(W/2-s.X*k,H/2-s.Y*k).scale(k))}
function fit(a){a=a.filter(s=>s.g);if(!a.length)return move(d3.zoomIdentity);const x=d3.extent(a,s=>s.X),y=d3.extent(a,s=>s.Y),k=Math.max(1,Math.min(24,.8/Math.max((x[1]-x[0])/W,(y[1]-y[0])/H,.001)));move(d3.zoomIdentity.translate(W/2-k*(x[0]+x[1])/2,H/2-k*(y[0]+y[1])/2).scale(k))}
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
  const r=rad(),t=TL.t;let n=0,all=0;
  for(const s of hits){const w=when(s);if(!(w>=0))continue;all++;if(w>t+1e-9)continue;n++;if(!s.g)continue;const [x,y]=sc(s);if(x<-9||y<-9||x>W+9||y>H+9)continue;
    const age=(t-w)/.035,fresh=!still.matches&&TL.run&&age<1?1-age:0;
    if(fresh){cx.globalAlpha=fresh*.3;cx.beginPath();cx.arc(x,y,r+12*(1-fresh),0,7);cx.fillStyle=s.k==='N'?'#0b8457':'#1f35d6';cx.fill();cx.globalAlpha=1}
    mark(s.k,x,y,r*(1+fresh*.7))}
  for(const h of new Set([sel,hover]))if(h?.g&&(h===sel||hits.has(h)&&when(h)<=t)){const [x,y]=sc(h);if(h===sel)mark(h.k,x,y,r+1);cx.beginPath();cx.arc(x,y,r+5,0,7);cx.lineWidth=1.5;cx.strokeStyle='#14171a';cx.stroke()}
  $('#tyear').textContent=yearAt(t);$('#tcount').textContent=small.matches?`${n.toLocaleString('en')} sites`:`${n.toLocaleString('en')} of ${all.toLocaleString('en')} sites`;
  const g=$('#trange');g.value=t*1000;g.setAttribute('aria-valuetext',yearAt(t));
}
function tick(now){if(!TL.run)return;TL.t=Math.min(1,TL.t+Math.min(100,now-TL.last)/(TL.by==='built'?22000:14000));TL.last=now;draw();if(TL.t>=1)return play(false);requestAnimationFrame(tick)}
function play(on){TL.run=on;if(on&&TL.t>=1)TL.t=0;const b=$('#tgo');b.innerHTML=on?'<svg viewBox="0 0 16 16"><path d="M5 3v10M11 3v10"/></svg>':'<svg viewBox="0 0 16 16"><path class="f" d="M4 2.5v11l9-5.5z"/></svg>';b.setAttribute('aria-label',on?'Pause':'Play');if(on){TL.last=performance.now();requestAnimationFrame(tick)}draw()}
function timeline(on){TL.on=on;$('#time').hidden=!on;$('#tplay').hidden=on;$('.map').classList.toggle('timed',on);tipFor(null);if(on){if(sel)close();TL.t=0;play(true);$('#tgo').focus()}else{play(false);$('#tplay').focus()}}
$('#tplay').onclick=()=>timeline(true);$('#tclose').onclick=()=>timeline(false);$('#tgo').onclick=()=>play(!TL.run);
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

/* ---------- Events ---------- */
document.querySelectorAll('.dd').forEach(b=>b.onclick=()=>showPop(b));
document.addEventListener('pointerdown',e=>{if(openPop&&!P.contains(e.target)&&!e.target.closest('.dd'))closePop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')openPop?closePop(true):sel?close():TL.on&&timeline(false);
  else if(e.key==='/'&&!/INPUT|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}});
let qt;$('#q').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{F.q=fold(e.target.value).trim();if(sel)close();apply();$('#q').focus()},120)};
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{const k=b.dataset.kind;F.kind.has(k)?F.kind.delete(k):F.kind.add(k);closePop();if(sel)close();apply()});
$('#danger').onclick=()=>{F.danger=!F.danger;closePop();if(sel)close();apply()};
$('#clear').onclick=()=>{if(sel)close();clearAll()};
const say=t=>{$('#msg').textContent=t||'';$('#msg').hidden=!t};
$('#sort').onchange=e=>{const v=e.target.value,was=F.sort;say();if(v!=='near'){F.sort=v;return apply()}
  const no=t=>{F.sort=was;$('#sort').value=was;say(t)};if(!navigator.geolocation)return no('This browser can’t share your location.');
  say('Finding where you are…');navigator.geolocation.getCurrentPosition(p=>{if($('#sort').value!=='near')return;const me=[p.coords.longitude,p.coords.latitude];for(const s of S)if(s.g)s.km=d3.geoDistance(me,s.g)*6371;say();F.sort='near';apply()},
    r=>{if($('#sort').value==='near')no(r.code===1?'Allow location for this page in your browser to sort by distance.':'Your location couldn’t be found. Try again in a moment.')},{timeout:12000,maximumAge:6e5})};$('#inview').onchange=e=>{F.inview=e.target.checked;apply()};
addEventListener('hashchange',()=>{const s=byId.get(+location.hash.slice(1));s?s!==sel&&open(s):close()});

Promise.all(['data/sites.json','data/countries-50m.json'].map(u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()}))).then(([d,t])=>{
  topo=t;S=d;Y1=Math.max(...d.map(s=>s.y));F.listed=[Y0,Y1];
  for(const s of d){s.fn=fold(s.n);s.fc=fold(s.c.join(' '));s.hay=s.fn+' '+s.fc+' '+fold(s.d);s.sn=s.n.replace(/^[^\p{L}\p{N}]+/u,'').replace(/^(The|Le|La|Les|Los|El)\s+|^L[’']/i,'');if(s.b)s.e=eraOf(s.b[0]);byId.set(s.i,s)}
  COUNTRIES=[...new Set(d.flatMap(s=>s.c))].sort((a,b)=>a.localeCompare(b,'en'));
  $('#q').placeholder=`Search ${d.length.toLocaleString('en')} sites`;
  load();size();new ResizeObserver(size).observe(cv);d3.select(cv).call(zoom).on('dblclick.zoom',null);
  document.fonts.load('12px "Akkurat Local"').then(draw,()=>{});
  const s=byId.get(+location.hash.slice(1));apply();if(F.country.size||F.continent.size)fitPlaces();if(s)open(s,true);
}).catch(e=>{console.error(e);$('#cards').innerHTML='<div class="empty"><b>The site list didn’t load</b>Check your connection and reload the page. If you opened this file directly, start it through a local web server.</div>'});
