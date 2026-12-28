// Builds map-states.json for the wikibox editor: us-atlas state shapes fitted to the layout of Wikipedia's
// ElectoralCollege2024.svg (1020 x 593), with each number placed where Wikipedia puts it inside its state
// (`c`: [centre x, baseline y]). Alaska is the exception: its outline here differs from Wikipedia's, so its number
// sits in the middle of this shape.
// Run from the top of the repo: node wikibox/build-states.mjs path/to/us-atlas/states-albers-10m.json
// (us-atlas is not one of the site's dependencies; `npm pack us-atlas@3` fetches it).
import fs from 'fs';
import {feature} from 'topojson-client';
import {geoPath, geoTransform} from 'd3-geo';
const us = JSON.parse(fs.readFileSync(process.argv[2] || 'node_modules/us-atlas/states-albers-10m.json'));
const OUT = new URL('./map-states.json', import.meta.url);
const fips = {"01":"AL","02":"AK","04":"AZ","05":"AR","06":"CA","08":"CO","09":"CT","10":"DE","11":"DC","12":"FL","13":"GA","15":"HI","16":"ID","17":"IL","18":"IN","19":"IA","20":"KS","21":"KY","22":"LA","23":"ME","24":"MD","25":"MA","26":"MI","27":"MN","28":"MS","29":"MO","30":"MT","31":"NE","32":"NV","33":"NH","34":"NJ","35":"NM","36":"NY","37":"NC","38":"ND","39":"OH","40":"OK","41":"OR","42":"PA","44":"RI","45":"SC","46":"SD","47":"TN","48":"TX","49":"UT","50":"VT","51":"VA","53":"WA","54":"WV","55":"WI","56":"WY"};
// Wikipedia's map, read from the SVG in a browser: state bounding box [x, y, w, h] and number [centre x, baseline y].
const W = {AK:[[9,433.5,209.3,155.4],[117.8,504]],HI:[[233.1,510.1,113.5,72.7],[268.8,565]],WA:[[58.2,6.4,116.1,84.8],[120.6,62]],OR:[[26.2,60.6,139.7,115.7],[95.8,136]],CA:[[14,148,139.3,238.8],[70.6,298]],NV:[[77.3,166.7,110.5,170.5],[127.8,242]],AZ:[[134.8,295.9,118.1,138.3],[197.6,368]],UT:[[167.8,187.5,96.4,122],[216.8,265]],ID:[[141.2,27.6,103.7,167.5],[190.8,162]],MT:[[184.9,30.4,177.1,112.7],[277.8,100]],WY:[[233.2,130.5,121.3,100.8],[297.8,191]],CO:[[254,223.4,126.2,98.1],[312.8,281.55]],NM:[[236.5,310.6,120.8,125.8],[297.8,381]],TX:[[282.8,333.4,243.1,238.2],[425.6,458]],OK:[[357.9,321.8,149.3,78.9],[458.8,370]],KS:[[375.5,256.8,128.6,68.5],[441.8,303]],NE:[[348.1,187.7,142.3,70.9],[418.8,232]],SD:[[352.5,123,120.8,80.3],[412.8,170]],ND:[[357.3,56.6,113.7,71],[412.8,103]],MN:[[462.8,52.9,114.5,127.7],[499.6,129]],WI:[[529.4,103.9,91.4,96.1],[576.6,163]],IL:[[556,198.1,68.8,123.5],[594.6,261]],IA:[[471.1,180.3,103.9,68.3],[520.8,224]],MO:[[485.4,244.1,115,101],[540.6,306]],AR:[[504.9,334.5,86.1,78.4],[541.8,384]],LA:[[516.6,412.9,98.6,86.7],[543.8,452]],MS:[[563.3,364.8,61.4,108.5],[594.8,428]],AL:[[621.2,360.9,65.4,108.4],[648.8,422]],GA:[[667.7,355.8,93.4,97.9],[712.6,419]],FL:[[638.7,444.5,159.3,134.5],[758.6,505]],SC:[[708,347,88.2,66.6],[752.8,380]],NC:[[689.9,298.4,154.7,67.6],[778.6,342]],TN:[[585,315.9,145.4,50.2],[648.6,353]],KY:[[596.1,267.8,125.4,64.2],[673.8,311]],IN:[[618.6,210.2,51.6,90.6],[645.6,262]],MI:[[567.5,74.7,130.8,137.3],[660.6,193]],OH:[[663.8,195.4,72.6,82],[700.6,248]],WV:[[709.5,224.9,78.1,78],[737.8,281]],VA:[[702,245.5,132.7,73.7],[782.6,294]],PA:[[732.4,178.8,99.8,64.3],[779.6,220]],NY:[[744.6,106.6,126.9,97.6],[813.6,167]],ME:[[864.5,36.9,62.9,100.2],[881.8,110]],
  CT:[[844.1,165.5,29.1,28.8]],DE:[[818.3,227,18.4,28.9]],MA:[[843.2,143,61.5,32.6]],MD:[[757.5,230,79.5,40.5]],NH:[[855,92.2,27.8,59.4]],NJ:[[822.6,189.9,23.7,54]],RI:[[871.2,163.8,13.4,16]],VT:[[832,99.6,28.3,54.3]],DC:[[790.6,241.4,19.8,19]]};
// Wikipedia's leader lines: [label end, state end], and split-district discs [state, centre].
const LINES = {NH:[[844,62],[857,91]],VT:[[832,86],[840,103]],MA:[[923,156],[889,153]],RI:[[923,190],[882,178]],CT:[[917,217],[866,184]],NJ:[[895,252],[845,230]],DE:[[888,276],[837,250]],MD:[[879,294],[833,261]],DC:[[861,312],[800,251]]};
const DISC = {ME:[889,66],NE:[457,236]};

const feats = feature(us, us.objects.states).features.filter(f => fips[f.id]);
const raw = geoPath();
const b0 = {}; for (const f of feats) b0[fips[f.id]] = raw.bounds(f);
const low = Object.keys(b0).filter(k => k !== 'AK' && k !== 'HI');
const mx0 = Math.min(...low.map(k => b0[k][0][0])), mx1 = Math.max(...low.map(k => b0[k][1][0])), my0 = Math.min(...low.map(k => b0[k][0][1])), my1 = Math.max(...low.map(k => b0[k][1][1]));
const wx0 = 14, wx1 = 927.4, wy0 = 6.4, wy1 = 579;
const fitLow = {a:(wx1 - wx0) / (mx1 - mx0), c:(wy1 - wy0) / (my1 - my0)}; fitLow.b = wx0 - fitLow.a * mx0; fitLow.d = wy0 - fitLow.c * my0;
function fitInto(id){ const [[x0,y0],[x1,y1]] = b0[id], [wx,wy,ww,wh] = W[id][0]; const s = Math.min(ww / (x1 - x0), wh / (y1 - y0)); return {a:s, c:s, b:wx + (ww - s * (x1 - x0)) / 2 - s * x0, d:wy + (wh - s * (y1 - y0)) / 2 - s * y0}; }
const fits = {AK:fitInto('AK'), HI:fitInto('HI')};
const out = []; const resid = [];
const r1 = v => Math.round(v * 10) / 10;
// The middle of a shape, for a number that is wider than it is tall: the centre of mass of the largest piece when that
// sits comfortably inside, otherwise the spot farthest from every edge (found on a grid, in a space squashed sideways).
function middle(ring){
  const K = 1.4, r = ring.map(([x, y]) => [x / K, y]);
  const inside = (px, py) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++){ const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
  const edge = (px, py) => { let m = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++){ const [x1, y1] = r[j], [x2, y2] = r[i], dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(px - x1 - t * dx, py - y1 - t * dy)); } return m; };
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++){ const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; }
  cx /= 3 * a; cy /= 3 * a;
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]); let best = [cx, cy, -1];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 1) if (inside(x, y)){ const d = edge(x, y); if (d > best[2]) best = [x, y, d]; }
  const mass = inside(cx, cy) && edge(cx, cy) >= 0.75 * best[2];
  return {at: mass ? [cx * K, cy] : [best[0] * K, best[1]], how: mass ? 'mass' : 'farthest', room: best[2]};
}
const ringArea = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(s / 2); };

for (const f of feats){
  const id = fips[f.id], t = fits[id] || fitLow;
  const path = geoPath(geoTransform({point(x, y){ this.stream.point(t.a * x + t.b, t.c * y + t.d); }}));
  const [[x0,y0],[x1,y1]] = path.bounds(f), [wx,wy,ww,wh] = W[id][0];
  const map = ([px, py]) => [r1(x0 + (px - wx) / ww * (x1 - x0)), r1(y0 + (py - wy) / wh * (y1 - y0))];
  let d = path(f).replace(/(\d+\.\d+)/g, m => (+m).toFixed(1).replace(/\.0$/, ''));
  const rec = {id};
  if (id === 'DC'){ const [cx, cy] = path.centroid(f); rec.dot = [r1(cx), r1(cy)]; d = ''; }
  rec.d = d;
  if (W[id][1]) rec.c = map(W[id][1]);
  if (id === 'AK'){ // this Alaska is not Wikipedia's drawing, so its number goes in the middle of this shape instead
    const polys = f.geometry.coordinates.map(p => p[0].map(([x, y]) => [t.a * x + t.b, t.c * y + t.d])).sort((p, q) => ringArea(q) - ringArea(p));
    const mid = middle(polys[0]).at; rec.c = [r1(mid[0]), r1(mid[1] + 10)];
  }
  if (LINES[id]) rec.line = [LINES[id][0], id === 'DC' ? rec.dot : map(LINES[id][1])];
  if (DISC[id]) rec.disc = map(DISC[id]);
  out.push(rec);
  resid.push([id, r1(x0 - wx), r1(y0 - wy), r1((x1 - x0) - ww), r1((y1 - y0) - wh)]);
}
out.sort((p, q) => p.id < q.id ? -1 : 1);
fs.writeFileSync(OUT, '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
console.log('fit', fitLow, fits);
console.log('bytes', fs.statSync(OUT).size);
console.log('largest bbox differences from Wikipedia (dx, dy, dw, dh):');
console.log(resid.sort((p, q) => Math.max(...q.slice(1).map(Math.abs)) - Math.max(...p.slice(1).map(Math.abs))).slice(0, 14).map(r => r.join(' ')).join('\n'));
console.log(out.filter(o => ['DC','ME','NE','TX','NH'].includes(o.id)).map(o => JSON.stringify({id:o.id,c:o.c,line:o.line,disc:o.disc,dot:o.dot})).join('\n'));
