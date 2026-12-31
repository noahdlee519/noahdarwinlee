// Second pass: name search on Commons for sites the first pass left without a usable photo.
// Usage: node build/photos-fill.mjs <source folder>   (after photos.mjs; then run build-data.py)
import fs from 'fs';
const D=process.argv[2]+'/',J=(f,v)=>v===undefined?JSON.parse(fs.readFileSync(D+f)):fs.writeFileSync(D+f,JSON.stringify(v));
const raw=J('whc.json'),info=J('cache/info.json'),c=J('cache/cand.json'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const no=s=>s.normalize('NFD').replace(/[\u0300-\u036f’ʿ'`]/g,'').toLowerCase();
const badName=/\b(map|plan|logo|flag|mapa|karte|carte|sign|plaque|stamp|poster|drawing|engraving|painting|manuscript|book|coin|portrait|conference|meeting|workshop|1[4-8]\d\d|19[0-4]\d)\b|location|panneau|pdf/i;
const good=f=>{const p=info[f];return p&&p.t&&p.w>=640&&/jpeg|png|webp/.test(p.m)&&p.w/p.h>.6&&p.w/p.h<4.2&&!/\b(map|plan|logo|flag)\b|location|panneau/i.test(f)};
const stop=new Set('the of and in its at with on from to a an site sites cultural landscape landscapes historic centre center property properties town city old ancient national park region area natural archaeological complex system monuments remains heritage architectural ensemble buildings church churches related early late state great houses works industrial memorial traditional'.split(' '));
const clean=h=>(h||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&#?\w+;/g,' ').replace(/\s+/g,' ').trim();
let last=0;async function search(q){for(let i=0;i<6;i++){await sleep(Math.max(0,last+6300-Date.now()));last=Date.now();
  const r=await fetch('https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:2,generator:'search',gsrsearch:'filetype:bitmap '+q,gsrnamespace:6,gsrlimit:20,prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:960,iiextmetadatafilter:'Artist|LicenseShortName'}),{headers:{'User-Agent':'heritage-map-build/1.0'}}).catch(()=>null);
  const j=r?.ok?await r.json().catch(()=>null):null;if(j&&!j.error)return(j.query?.pages||[]).sort((a,b)=>a.index-b.index); // a busy search answers 200 with an error inside
  await sleep(1000*(+(r?.headers.get('retry-after')||10)+1))}console.log('NO ANSWER for',q);return[]}
const todo=raw.filter(x=>![...(c.main[x.id_no]||[]),...(c.cand[x.id_no]||[])].some(good));console.log(todo.length,'sites without a photo');let got=0;const left=[];
for(const x of todo){const words=x.name_en.replace(/[^\p{L}\p{N}’' ]+/gu,' ').split(/\s+/).filter(w=>w.length>2&&!stop.has(no(w))),out=[];
  for(const q of [words.slice(0,4),words.slice(0,2)]){if(!q.length)continue;
    for(const p of await search(q.join(' '))){const f=p.title.replace(/^File:/,''),i=p.imageinfo?.[0];if(!i||i.mime!=='image/jpeg'||badName.test(f)||i.width<1000)continue;
      const need=words.slice(0,3).filter(w=>w.length>3),hit=need.filter(w=>no(f).includes(no(w))).length;if(hit<Math.min(2,need.length)&&!(need[0]?.length>6&&no(f).includes(no(need[0]))))continue;
      info[f]={t:i.thumburl?.split('?')[0],w:i.width,h:i.height,m:i.mime,a:clean(i.extmetadata?.Artist?.value).slice(0,70),l:clean(i.extmetadata?.LicenseShortName?.value)};if(good(f)&&!out.includes(f))out.push(f)}
    if(out.length)break}
  if(out.length){c.cand[x.id_no]=out.slice(0,5);got++;console.log('+',x.id_no,x.name_en,'=>',out.slice(0,3).join(' ; '))}else left.push(x.id_no+' '+x.name_en);
  J('cache/info.json',info);J('cache/cand.json',c)}
console.log('filled',got,'still none',left.length,'\n'+left.join('\n'));console.log('FILLDONE');
