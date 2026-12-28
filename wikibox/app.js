'use strict';
/* Election wikibox editor (noahdarwinlee.com/wikibox/). Plain script: data, pure tally logic, then DOM rendering. */

/* ---------- data ---------- */
const NAMES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
const STATE_IDS = Object.keys(NAMES);

/* Electoral votes from the 2020 census: in force for the 2024 and 2028 elections. */
const EV2020 = {AL:9,AK:3,AZ:11,AR:6,CA:54,CO:10,CT:7,DE:3,DC:3,FL:30,GA:16,HI:4,ID:4,IL:19,IN:11,IA:6,KS:6,KY:8,LA:8,ME:4,MD:10,MA:11,MI:15,MN:10,MS:6,MO:10,MT:4,NE:5,NV:6,NH:4,NJ:14,NM:5,NY:28,NC:16,ND:3,OH:17,OK:7,OR:8,PA:19,RI:4,SC:9,SD:3,TN:11,TX:40,UT:6,VT:3,VA:13,WA:12,WV:4,WI:10,WY:3};

/* Every other set is stored as its difference from the 2020s numbers. */
const PLANS = {
  '2020s': {label:'2020s: 2024 and 2028', note:'Actual numbers from the 2020 census.', delta:{}},
  '2030s': {label:'2030s estimate: latest forecast', note:'For 2032, 2036, and 2040. American Redistricting Project forecast of 17 December 2026, from the Census Bureau\u2019s 2026 population estimates. Nine seats move.',
    delta:{TX:3,FL:2,AZ:1,ID:1,NC:1,UT:1,CA:-3,IL:-1,MN:-1,NY:-1,OR:-1,PA:-1,RI:-1}},
  '2030s-mid': {label:'2030s estimate: bigger shift', note:'Median of three forecasts published in January 2026 (Brennan Center, Carnegie Mellon, American Redistricting Project), as reported by Decision Desk HQ. Twelve seats move.',
    delta:{TX:4,FL:3,GA:1,NC:1,AZ:1,ID:1,UT:1,CA:-4,NY:-2,IL:-1,MN:-1,OR:-1,PA:-1,RI:-1,WI:-1}},
  '2030s-high': {label:'2030s estimate: biggest shift', note:'Jonathan Cervas (Carnegie Mellon) forecast of January 2026. Thirteen seats move.',
    delta:{TX:4,FL:4,GA:1,NC:1,AZ:1,ID:1,UT:1,CA:-4,NY:-2,IL:-2,MN:-1,OR:-1,PA:-1,RI:-1,WI:-1}},
  '2010s': {label:'2010s: 2012, 2016, and 2020', note:'Actual numbers from the 2010 census.',
    delta:{CA:1,CO:-1,FL:-1,IL:1,MI:1,MT:-1,NY:1,NC:-1,OH:1,OR:-1,PA:1,TX:-2,WV:1}}
};
const SPLIT = ['ME','NE'];

const REP16 = 'AL AK AZ AR FL GA ID IN IA KS KY LA MI MS MO MT NE NC ND OH OK PA SC SD TN TX UT WV WI WY'.split(' ');
const PRESETS = {
  '2016': {rep:REP16, dist:{ME2:'rep'}},
  '2020': {rep:REP16.filter(s => !['AZ','GA','MI','PA','WI'].includes(s)), dist:{ME2:'rep',NE2:'dem'}},
  '2024': {rep:REP16.concat('NV'), dist:{ME2:'rep',NE2:'dem'}}
};

/* ---------- pure logic ---------- */
function evTable(st){
  const t = Object.assign({}, EV2020);
  const d = (PLANS[st.plan] || PLANS['2020s']).delta;
  for (const k in d) t[k] += d[k];
  for (const k in (st.customEV || {})){
    const v = parseInt(st.customEV[k], 10);
    if (k in t && Number.isFinite(v) && v >= 0) t[k] = v;
  }
  return t;
}
function planValue(st, s){ return EV2020[s] + ((PLANS[st.plan] || PLANS['2020s']).delta[s] || 0); }

function applyPreset(st, key){
  const p = PRESETS[key], a = st.cands[0].id, b = st.cands[1].id;
  st.winners = {}; st.districts = {};
  for (const s of STATE_IDS) st.winners[s] = key === 'clear' ? '' : (p.rep.includes(s) ? b : a);
  if (p) for (const d in p.dist){
    const id = p.dist[d] === 'rep' ? b : a;
    if (st.winners[d.slice(0, 2)] !== id) st.districts[d] = id;
  }
}

function compute(st){
  const ev = evTable(st), ids = st.cands.map(c => c.id);
  const valid = id => ids.includes(id) ? id : '';
  const tally = {'':0}, carried = {}, per = {}, others = [];
  ids.forEach(i => { tally[i] = 0; carried[i] = {states:0, dc:false, dists:[]}; });
  let total = 0;
  for (const s of STATE_IDS){
    const n = ev[s]; total += n;
    const w = valid(st.winners[s]);
    let main = n; const boxes = [];
    if (SPLIT.includes(s)){
      const group = {};
      for (let i = 1; i <= Math.max(0, n - 2); i++){
        const raw = st.districts[s + i];
        const dw = (raw === undefined || raw === null || raw === 'same') ? w : valid(raw);
        if (dw !== w){
          main--; group[dw] = (group[dw] || 0) + 1; tally[dw]++;
          if (dw) carried[dw].dists.push(s + '-' + String(i).padStart(2, '0'));
        }
      }
      for (const k in group) boxes.push({cand:k, n:group[k]});
    }
    for (const f of (st.faithless || [])){
      if (f.state !== s || !w) continue;
      const k = Math.min(Math.max(0, parseInt(f.n, 10) || 0), main);
      const nm = (f.to || '').trim();
      if (!k || !nm) continue;
      const hit = st.cands.find(c => c.name.trim().toLowerCase() === nm.toLowerCase());
      if (hit && hit.id === w) continue;
      main -= k;
      if (hit){ tally[hit.id] += k; boxes.push({cand:hit.id, n:k}); }
      else {
        let o = others.find(x => x.name.toLowerCase() === nm.toLowerCase());
        if (!o){ o = {name:nm, color:f.color || '#9b9b9b', n:0, parts:[]}; others.push(o); }
        o.n += k; o.parts.push({s, n:k});
        boxes.push({color:o.color, n:k});
      }
    }
    tally[w] += main;
    if (w){ if (s === 'DC') carried[w].dc = true; else carried[w].states++; }
    per[s] = {ev:n, winner:w, main, boxes};
  }
  const majority = Math.floor(total / 2) + 1;
  const elected = ids.find(i => tally[i] >= majority) || '';
  return {ev, tally, carried, per, others, total, majority, elected};
}

function carriedText(c){
  return String(c.states) + (c.dc ? ' + DC' : '') + c.dists.map(d => ' + ' + d).join('');
}
function hexToRgb(h){
  const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return [150,150,150];
  const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255];
}
function colorName(hex){
  const [r,g,b] = hexToRgb(hex).map(v => v / 255);
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.12) return l < 0.2 ? 'Black' : l > 0.85 ? 'White' : 'Gray';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return h < 15 ? 'Red' : h < 45 ? 'Orange' : h < 70 ? 'Yellow' : h < 165 ? 'Green' : h < 200 ? 'Teal' : h < 255 ? 'Blue' : h < 290 ? 'Purple' : h < 335 ? 'Pink' : 'Red';
}
function inkOn(hex){
  const [r,g,b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 120 ? '#000' : '#fff';
}
function lastWord(t){ return String(t || '').trim().split(/\s+/).pop(); }
function shortName(c){
  if (c.short && c.short.trim()) return c.short.trim();
  return lastWord(c.name);
}
function num(v){ const n = parseFloat(String(v || '').replace(/\[[^\]]*\]/g, '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : null; }
function soleMax(vals){
  let best = -1, bi = -1, tie = false;
  vals.forEach((v, i) => { if (v === null) return; if (v > best){ best = v; bi = i; tie = false; } else if (v === best) tie = true; });
  return tie ? -1 : bi;
}

function defaultState(){
  const st = {
    v:2, zoom:1, autoRefs:true, title:'2028 United States presidential election', showFlag:true, date:'November 7, 2028', prev:'2024', next:'2032',
    turnout:'', turnoutChange:'', turnoutDir:'none', plan:'2020s', customEV:{},
    cands:[
      {id:'c1', name:'Alex Rivera', short:'', party:'Democratic', home:'Colorado', mate:'Jordan Blake', bar:'#0044c9', map:'#698dc5', pv:'', pct:'', photo:''},
      {id:'c2', name:'Morgan Hayes', short:'', party:'Republican', home:'Ohio', mate:'Taylor Brooks', bar:'#e81b23', map:'#f07763', pv:'', pct:'', photo:''}
    ],
    winners:{}, districts:{}, faithless:[], brush:'c1', nextId:3,
    before:{name:'', party:''}, after:{name:'', party:''}, caption:''
  };
  applyPreset(st, '2024');
  return st;
}
function normalize(raw){
  const st = Object.assign(defaultState(), raw || {});
  if (!Array.isArray(st.cands) || st.cands.length < 2) st.cands = defaultState().cands;
  st.cands = st.cands.slice(0, 4).map((c, i) => Object.assign({id:'c' + (i + 1), name:'', short:'', party:'', home:'', mate:'', bar:'#888888', map:'#aaaaaa', pv:'', pct:'', evNote:'', photo:''}, c));
  if (!PLANS[st.plan]) st.plan = '2020s';
  for (const k of ['winners','districts','customEV']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
  if (!Array.isArray(st.faithless)) st.faithless = [];
  st.before = Object.assign({name:'', party:''}, st.before); st.after = Object.assign({name:'', party:''}, st.after);
  if (st.brush && !st.cands.some(c => c.id === st.brush)) st.brush = st.cands[0].id;
  if (raw && !(raw.v >= 2)){ /* projects saved before the Wikipedia restyle: move the old default colors to Wikipedia's */
    const swap = {'#3333ff':'#0044c9', '#5b8fd0':'#698dc5', '#ee6a5f':'#f07763'};
    st.cands.forEach(c => { c.bar = swap[c.bar] || c.bar; c.map = swap[c.map] || c.map; });
  }
  st.v = 2;
  if (![1, 1.5, 2].includes(st.zoom)) st.zoom = 1;
  return st;
}

if (typeof module !== 'undefined') module.exports = {EV2020, PLANS, STATE_IDS, evTable, compute, applyPreset, defaultState, carriedText, colorName, normalize, shortName};

/* ---------- page ---------- */
if (typeof document !== 'undefined') (function(){
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KEY = 'wikibox-editor-v1';
  const GRAY = '#d0d3d8';
  let state, shapes = null, photoFor = null, saveTimer = 0;

  /* The map follows Wikipedia's ElectoralCollege2024.svg (1020 x 593): map-states.json carries each state's shape fitted to
     that layout and the spot where Wikipedia sets its number. Small states are labelled in the Atlantic, at these
     positions, with a leader line: */
  const CALLOUT = {NH:[800,58],VT:[790,82],MA:[927,164],RI:[925,199],CT:[918,228],NJ:[898,260],DE:[891,284],MD:[883,305],DC:[864,327]};
  const FLAG = (() => {
    let s = '<svg viewBox="0 0 76 40" width="50" height="26" aria-hidden="true"><rect width="76" height="40" fill="#fff"/>';
    for (let i = 0; i < 13; i += 2) s += `<rect y="${(i * 40 / 13).toFixed(2)}" width="76" height="${(40 / 13).toFixed(2)}" fill="#b22234"/>`;
    s += '<rect width="30.4" height="21.54" fill="#3c3b6e"/>';
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) s += `<circle cx="${(2.53 + c * 5.07 + (r % 2 ? 2.53 : 0)).toFixed(2)}" cy="${(2.15 + r * 2.15).toFixed(2)}" r="0.8" fill="#fff"/>`;
    return s + '</svg>';
  })();
  const PERSON = '<svg viewBox="0 0 150 200" width="150" height="200" aria-hidden="true"><rect width="150" height="200" fill="#eaecf0"/><circle cx="75" cy="78" r="33" fill="#c8ccd1"/><path d="M15 200c0-46 26-72 60-72s60 26 60 72z" fill="#c8ccd1"/></svg>';
  /* Wikipedia's turnout triangles fill their 11px box edge to edge, so the gap to the number is one plain space */
  const UP = '<svg class="tri" viewBox="0 0 11 11" width="11" height="11" aria-label="Increase"><path d="M0 10h11L5.5.5z" fill="#00a000"/></svg>';
  const DOWN = '<svg class="tri" viewBox="0 0 11 11" width="11" height="11" aria-label="Decrease"><path d="M0 1h11L5.5 10.5z" fill="#f00"/></svg>';

  const cand = id => state.cands.find(c => c.id === id);
  const fillFor = id => { const c = cand(id); return c ? c.map : GRAY; };

  /* ---------- persistence ---------- */
  function persist(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked: the page still works */ } }, 300);
  }
  function loadLocal(){ try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function say(msg, bad){ const el = $('status'); el.textContent = msg; el.classList.toggle('bad', !!bad); }

  /* ---------- the wikibox ----------
     Markup and measurements follow the infobox on en.wikipedia.org/wiki/2024_United_States_presidential_election. */
  function renderBox(r){
    const N = state.cands.length;
    /* a bracketed marker such as [1] or [a] typed after a value becomes a Wikipedia footnote marker */
    const REF = /\[([0-9a-z]{1,3})\]/gi;
    const refs = t => (String(t).match(REF) || []).map(m => `<sup class="reference"><a>${esc(m)}</a></sup>`).join('');
    const bare = t => String(t).replace(REF, '').trim();
    const withRefs = t => t ? esc(bare(t)) + refs(t) : '';
    const lk = t => `<a>${esc(bare(t))}</a>` + refs(t);
    /* Wikipedia cites turnout as [1] and the vote counts as [2]; add those unless the value carries its own marker */
    const cite = (t, n) => t && state.autoRefs && !/\[[0-9a-z]{1,3}\]/i.test(t) ? t + '[' + n + ']' : t;
    const cell = 'display:table-cell;vertical-align:middle;';
    $('wbTitle').textContent = state.title;
    $('wbFlagRow').hidden = !state.showFlag;
    $('wbNav').innerHTML = `<div style="width:100%;margin:1px;display:inline-table"><div style="${cell}text-align:left;padding:0 0.5em 0 0;width:20%">${state.prev ? '\u2190\u00a0' + lk(state.prev) : ''}</div><div style="${cell}text-align:center;padding:0 1px;width:60%"><b>${esc(state.date)}</b></div><div style="${cell}text-align:right;padding:0 0 0 0.5em;width:20%">${state.next ? lk(state.next) + '\u00a0\u2192' : ''}</div></div>`;
    $('wbHeader').innerHTML = `<hr>${r.total} members of the ${lk('Electoral College')}<br>${r.majority} electoral votes needed to win`;

    $('wbTurnoutRow').hidden = !state.turnout;
    const ch = state.turnoutChange.trim(), pp = /^(.*?)\s*pp$/i.exec(ch);
    $('wbTurnout').innerHTML = withRefs(cite(state.turnout, 1)) + (ch ? ` (${state.turnoutDir === 'up' ? UP + '\u00a0' : state.turnoutDir === 'down' ? DOWN + '\u00a0' : ''}${pp ? esc(pp[1]) + '\u00a0' + lk('pp') : esc(ch)})` : '');

    const row = (label, cells) => cells.every(c => !c) ? '' : `<tr><th style="width:75px;text-align:left">${label}</th>${cells.map(c => `<td style="width:75px;text-align:center">${c || ''}</td>`).join('')}</tr>`;
    const boldAt = (i, cells) => cells.map((c, j) => { /* the footnote marker stays outside the bold, as on Wikipedia */
      if (!c || j !== i) return c;
      const k = c.indexOf('<sup');
      return k < 0 ? `<b>${c}</b>` : `<b>${c.slice(0, k)}</b>${c.slice(k)}`;
    });
    const win = state.cands.findIndex(c => c.id === r.elected);
    const carriedHtml = k => String(k.states) + (k.dc ? ' + ' + lk('DC') : '') + k.dists.map(d => ' + ' + lk(d)).join('');
    let t = '<table style="background:transparent;color:inherit;width:100%"><tbody><tr><td></td>';
    t += state.cands.map(c => `<td style="text-align:center;border-bottom:6px solid ${esc(c.bar)}"><span class="ph" data-photo="${c.id}" title="Choose a photo">${c.photo ? `<img alt="" height="200" src="${esc(c.photo)}">` : PERSON}</span></td>`).join('') + '</tr>';
    t += row('Nominee', boldAt(win, state.cands.map(c => c.name ? lk(c.name) : '')));
    t += row('Party', state.cands.map(c => c.party ? lk(c.party) : ''));
    t += row('Home\u00a0state', state.cands.map(c => c.home ? lk(c.home) : ''));
    t += row('Running\u00a0mate', boldAt(win, state.cands.map(c => c.mate ? lk(c.mate) : '')));
    t += row('Electoral\u00a0vote', boldAt(soleMax(state.cands.map(c => r.tally[c.id])), state.cands.map(c => String(r.tally[c.id]) + refs(c.evNote || ''))));
    t += row('States\u00a0carried', boldAt(soleMax(state.cands.map(c => { const k = r.carried[c.id]; return k.states + (k.dc ? 0.5 : 0) + k.dists.length * 0.01; })), state.cands.map(c => carriedHtml(r.carried[c.id]))));
    t += row('Popular\u00a0vote', boldAt(soleMax(state.cands.map(c => num(c.pv))), state.cands.map(c => withRefs(cite(c.pv, 2)))));
    t += row('Percentage', boldAt(soleMax(state.cands.map(c => num(c.pct))), state.cands.map(c => withRefs(cite(c.pct, 2)))));
    $('wbCands').innerHTML = t + '</tbody></table>';

    /* caption */
    let cap;
    if (state.caption.trim()) cap = esc(state.caption);
    else {
      const pure = {Red:'red', Blue:'blue'};
      const parts = state.cands.filter(c => r.carried[c.id].states || r.carried[c.id].dc).map((c, i) => {
        const word = colorName(c.bar), mate = c.mate && c.mate !== 'Running mate' ? '/' + esc(lastWord(c.mate)) : '';
        return `<span style="color:${pure[word] || esc(c.bar)}">${i ? word.toLowerCase() : word}</span> denotes ${i ? 'those' : 'states'} won by ${esc(shortName(c))}${mate}`;
      });
      const joined = parts.length > 1 ? parts.slice(0, -1).join(', ') + (parts.length > 2 ? ', and ' : ' and ') + parts[parts.length - 1] : parts.join('');
      cap = 'Presidential election results map.' + (joined ? ' ' + joined + '.' : '') + ' Numbers indicate ' + lk('electoral votes') + ' cast by each state and the ' + lk('District of Columbia') + '.';
      if (r.others.length) cap += ' ' + lk('Faithless electors') + ': ' + r.others.map(o => `${esc(o.name)} ${o.n} (${o.parts.map(p => p.s).join(', ')})`).join(', ') + '.';
    }
    $('wbCap').innerHTML = cap;

    /* footer */
    const el = cand(r.elected);
    const after = {name:state.after.name || (el ? el.name : ''), party:state.after.party || (el && !state.after.name ? el.party : '')};
    const col = (head, p, align) => `<td style="width:50%;text-align:${align}">${p.name ? `<b>${head}</b><br><p>${lk(p.name)}${p.party ? '<br>' + lk(p.party) : ''}</p>` : ''}</td>`;
    $('wbFootRow').hidden = !(state.before.name || after.name);
    $('wbFoot').innerHTML = '<hr><table class="foot" style="background:transparent;color:inherit;width:100%"><tbody><tr>' + col('President before election', state.before, 'left') + col('Elected President', after, 'right') + '</tr></tbody></table>';
    $('boxzoom').style.zoom = state.zoom;
    document.querySelectorAll('[data-zoom]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.zoom === state.zoom)));
  }

  /* ---------- the map ---------- */
  function star(cx, cy, R, r){
    let d = '';
    for (let i = 0; i < 10; i++){ const a = Math.PI * (i / 5 - 0.5), k = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + k * Math.cos(a)).toFixed(1) + ' ' + (cy + k * Math.sin(a)).toFixed(1); }
    return d + 'Z';
  }
  function buildMap(){
    let s = '<svg id="mapsvg" viewBox="0 0 1020 593" width="348" role="img" aria-label="Electoral map. Click a state to assign it."><g id="mpStates">', lines = '', dc = '';
    for (const p of shapes){
      const title = `<title>${esc(NAMES[p.id])}</title>`;
      /* the District of Columbia is drawn as a star large enough to see, as on Wikipedia */
      if (p.dot) dc = `<path data-s="${p.id}" class="dc" d="${star(p.dot[0], p.dot[1], 10.4, 4.2)}">${title}</path>`; /* drawn last, on top of its neighbours */
      else s += `<path data-s="${p.id}" d="${p.d}">${title}</path>`;
      if (p.line) lines += `M${p.line[0][0]} ${p.line[0][1]}L${p.line[1][0]} ${p.line[1][1]}`;
    }
    /* inset frames around Alaska and Hawaii, then the leader lines */
    s += dc + `</g><g id="mpLines"><path class="frame" d="M215,493v55l36,45 M0,425h147l68,68h85l54,54v46"/><path class="lead" d="${lines}"/></g>`;
    $('wbMap').innerHTML = s + '<g id="mpLabels"></g><g id="mpLegend"></g></svg>';
  }
  function renderMap(r){
    if (!shapes) return;
    const svg = $('mapsvg');
    svg.querySelectorAll('#mpStates [data-s]').forEach(p => p.setAttribute('fill', fillFor(r.per[p.dataset.s].winner)));
    let s = '';
    /* a district or elector that went another way is a disc with its count, as on Wikipedia's map */
    const disc = (x, y, b) => {
      const col = b.color || fillFor(b.cand);
      return `<circle cx="${x}" cy="${y}" r="14" fill="${esc(col)}"/><text class="dn" x="${x}" y="${y + 9}" text-anchor="middle" fill="${inkOn(col)}">${b.n}</text>`;
    };
    for (const p of shapes){
      const st = r.per[p.id], fill = fillFor(st.winner), n = st.boxes.length;
      if (CALLOUT[p.id]){
        const [x, y] = CALLOUT[p.id], txt = p.id + ' ' + st.main;
        s += `<text class="co" data-s="${p.id}" x="${x}" y="${y}">${txt}</text>`;
        st.boxes.forEach((b, i) => { s += disc(x + 37 + String(st.main).length * 12.6 + 20 + i * 30, y - 8, b); });
      } else if (p.disc){ /* Maine and Nebraska: the number stays put and the discs sit where Wikipedia has them */
        s += `<text x="${p.c[0]}" y="${p.c[1]}" text-anchor="middle" fill="${inkOn(fill)}">${st.main}</text>`;
        st.boxes.forEach((b, i) => { s += disc(p.disc[0] + i * 30, p.disc[1], b); });
      } else {
        const tw = String(st.main).length * 16, x = p.c[0] - n * 15;
        s += `<text x="${x}" y="${p.c[1]}" text-anchor="middle" fill="${p.id === 'HI' ? '#000' : inkOn(fill)}">${st.main}</text>`;
        st.boxes.forEach((b, i) => { s += disc(x + tw / 2 + 17 + i * 30, p.c[1] - 10, b); });
      }
    }
    $('mpLabels').innerHTML = s;
    /* legend */
    const items = state.cands.map(c => ({color:c.map, name:shortName(c)})).concat(r.others.map(o => ({color:o.color, name:lastWord(o.name)})));
    if (r.tally[''] > 0) items.push({color:GRAY, name:'Unassigned'});
    let l = '', y = Math.min(406, 583 - 33 * items.length);
    for (const it of items){
      l += `<rect x="828" y="${y}" width="19" height="19" fill="${esc(it.color)}" stroke="#000" stroke-width="0.8"/><text x="855" y="${y + 19}"${it.name.length > 10 ? ' textLength="160" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(it.name)}</text>`;
      y += 33;
    }
    $('mpLegend').innerHTML = l;
  }

  /* ---------- stage chrome ---------- */
  function renderTally(r){
    const segs = state.cands.map(c => ({n:r.tally[c.id], col:c.map, name:shortName(c)}));
    r.others.forEach(o => segs.push({n:o.n, col:o.color, name:o.name}));
    segs.splice(1, 0, {n:r.tally[''], col:GRAY, name:'Unassigned', gap:true});
    $('tallyBar').innerHTML = segs.filter(s => s.n > 0).map(s => `<i style="flex:${s.n};background:${esc(s.col)}" title="${esc(s.name)} ${s.n}"></i>`).join('');
    $('tallyNums').innerHTML = state.cands.map(c => `<span><i style="background:${esc(c.map)}"></i>${esc(shortName(c))} <b>${r.tally[c.id]}</b></span>`).join('') +
      (r.tally[''] ? `<span><i style="background:${GRAY}"></i>Unassigned <b>${r.tally['']}</b></span>` : '') + `<span class="need">${r.majority} to win</span>`;
  }
  function renderBrush(){
    $('brush').innerHTML = state.cands.map((c, i) => `<button type="button" class="chip${state.brush === c.id ? ' on' : ''}" data-brush="${c.id}" aria-pressed="${state.brush === c.id}"><i style="background:${esc(c.map)}"></i>${esc(shortName(c))}<kbd>${i + 1}</kbd></button>`).join('') +
      `<button type="button" class="chip${state.brush === '' ? ' on' : ''}" data-brush="" aria-pressed="${state.brush === ''}"><i style="background:${GRAY}"></i>Unassigned<kbd>0</kbd></button>`;
  }

  /* ---------- editor panel ---------- */
  function candOptions(sel, lead){
    return (lead || '') + state.cands.map(c => `<option value="${c.id}"${sel === c.id ? ' selected' : ''}>${esc(c.name || shortName(c))}</option>`).join('');
  }
  function renderCands(){
    const f = (c, k, label, extra) => `<label class="f${extra || ''}"><span>${label}</span><input id="c-${c.id}-${k}" data-c="${c.id}" data-f="${k}" value="${esc(c[k])}" autocomplete="off"></label>`;
    $('cands').innerHTML = state.cands.map((c, i) => `<div class="card" style="--sw:${esc(c.bar)}">
      <div class="card-h"><b>Candidate ${i + 1}</b>${state.cands.length > 2 ? `<button type="button" class="link" data-act="rmCand" data-id="${c.id}">Remove</button>` : ''}</div>
      <div class="grid2">${f(c, 'name', 'Nominee')}${f(c, 'short', 'Short name on map')}${f(c, 'party', 'Party')}${f(c, 'home', 'Home state')}${f(c, 'mate', 'Running mate', ' wide')}${f(c, 'pv', 'Popular vote')}${f(c, 'pct', 'Percentage')}${f(c, 'evNote', 'Electoral vote footnote', ' wide')}
      <label class="f"><span>Bar color</span><input type="color" id="c-${c.id}-bar" data-c="${c.id}" data-f="bar" value="${esc(c.bar)}"></label>
      <label class="f"><span>Map color</span><input type="color" id="c-${c.id}-map" data-c="${c.id}" data-f="map" value="${esc(c.map)}"></label></div>
      <div class="row"><button type="button" class="btn sm" data-photo="${c.id}">${c.photo ? 'Replace photo' : 'Add photo'}</button>${c.photo ? `<button type="button" class="link" data-act="rmPhoto" data-id="${c.id}">Remove photo</button>` : ''}</div></div>`).join('');
    $('addCand').hidden = state.cands.length >= 4;
  }
  function renderDistricts(r){
    let h = '';
    for (const s of SPLIT) for (let i = 1; i <= Math.max(0, r.ev[s] - 2); i++){
      const k = s + i, v = state.districts[k];
      h += `<label class="f"><span>${s}-${String(i).padStart(2, '0')}</span><select id="d-${k}" data-d="${k}"><option value="same">Same as statewide</option>${candOptions(v)}<option value=""${v === '' ? ' selected' : ''}>Unassigned</option></select></label>`;
    }
    $('districts').innerHTML = h;
  }
  function renderFaithless(){
    $('faithless').innerHTML = state.faithless.map((f, i) => `<div class="frow">
      <select id="f-${i}-state" data-fi="${i}" data-f="state" aria-label="State">${STATE_IDS.map(s => `<option value="${s}"${f.state === s ? ' selected' : ''}>${s}</option>`).join('')}</select>
      <input id="f-${i}-n" data-fi="${i}" data-f="n" type="number" min="1" value="${esc(f.n)}" aria-label="Votes">
      <input id="f-${i}-to" data-fi="${i}" data-f="to" value="${esc(f.to)}" placeholder="Voted for" aria-label="Voted for" autocomplete="off">
      <input id="f-${i}-color" data-fi="${i}" data-f="color" type="color" value="${esc(f.color)}" aria-label="Color">
      <button type="button" class="link" data-act="rmFaith" data-id="${i}" aria-label="Remove">\u00d7</button></div>`).join('');
  }
  function renderEvGrid(r){
    $('evGrid').innerHTML = STATE_IDS.map(s => `<label class="evc${r.ev[s] !== EV2020[s] ? ' diff' : ''}" title="${esc(NAMES[s])}"><span>${s}</span><input id="ev-${s}" data-ev="${s}" type="number" min="0" inputmode="numeric" value="${r.ev[s]}"></label>`).join('');
  }
  function renderPlanNote(r){
    const p = PLANS[state.plan], custom = Object.keys(state.customEV).length;
    const d = Object.keys(p.delta).filter(k => state.plan !== '2020s').sort((a, b) => p.delta[b] - p.delta[a]).map(k => `${k} ${p.delta[k] > 0 ? '+' : '\u2212'}${Math.abs(p.delta[k])}`).join(', ');
    $('planNote').innerHTML = esc(p.note) + (d ? `<br><span class="mono">vs 2020s: ${esc(d)}</span>` : '') + `<br>Total <b class="mono">${r.total}</b>${r.total !== 538 ? ' (the real Electoral College has 538)' : ''}${custom ? `. ${custom} state${custom > 1 ? 's' : ''} edited by hand.` : ''}`;
    $('resetEv').hidden = !custom;
  }
  function syncStatic(){
    document.querySelectorAll('[data-k]').forEach(el => {
      const v = el.dataset.k.split('.').reduce((o, k) => o[k], state);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    });
    $('plan').value = state.plan;
  }

  function render(structural){
    const r = compute(state);
    renderBox(r); renderMap(r); renderTally(r); renderBrush(); renderPlanNote(r);
    if (structural){ renderCands(); renderFaithless(); renderEvGrid(r); renderDistricts(r); syncStatic(); }
    else {
      document.querySelectorAll('#evGrid .evc').forEach(el => el.classList.toggle('diff', r.ev[el.querySelector('input').dataset.ev] !== EV2020[el.querySelector('input').dataset.ev]));
      if (!$('districts').contains(document.activeElement)) renderDistricts(r);
    }
    persist();
  }

  /* ---------- painting ---------- */
  function paint(s, to){
    if (state.winners[s] === to && !SPLIT.includes(s)) return false;
    state.winners[s] = to;
    if (SPLIT.includes(s)) for (const k in state.districts) if (k.startsWith(s)) delete state.districts[k];
    return true;
  }
  let stroke = null;
  function mapDown(e){
    const t = e.target.closest('[data-s]'); if (!t) return;
    const s = t.dataset.s;
    stroke = (state.winners[s] === state.brush && !Object.keys(state.districts).some(k => k.startsWith(s))) ? '' : state.brush;
    if (paint(s, stroke)) render(false);
    if (e.pointerType !== 'mouse') stroke = null;
  }
  function mapOver(e){
    if (stroke === null || !(e.buttons & 1)) return;
    const t = e.target.closest('[data-s]');
    if (t && paint(t.dataset.s, stroke)) render(false);
  }

  /* ---------- files ---------- */
  function readPhoto(file){
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image();
        im.onerror = rej;
        im.onload = () => {
          const W = 360, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
          const sc = Math.max(W / im.width, H / im.height), w = im.width * sc, h = im.height * sc, ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
          ctx.drawImage(im, (W - w) / 2, (H - h) * 0.25, w, h);
          res(cv.toDataURL('image/jpeg', 0.86));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  const fileStem = () => (state.title || 'wikibox').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'wikibox';
  /* The PNG is the box itself, drawn again from the same markup and the same style rules (the wbCss block), so the
     picture cannot drift from what is on screen. Twice Wikipedia's size, for sharpness. */
  async function renderPng(){
    const node = $('wikibox');
    $('boxzoom').style.zoom = 1;
    let w, h, markup;
    try {
      const r = node.getBoundingClientRect(); w = Math.ceil(r.width); h = Math.ceil(r.height);
      const clone = node.cloneNode(true);
      clone.style.display = 'block';
      clone.querySelectorAll('title').forEach(t => t.remove());
      markup = new XMLSerializer().serializeToString(clone);
    } finally { $('boxzoom').style.zoom = state.zoom; }
    const css = ($('wbCss').textContent + (self.WIKIBOX_MAPFONT_CSS || '')).replace(/]]>/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;width:${w}px;height:${h}px;background:#fff"><style><![CDATA[${css}]]></style>${markup}</div></foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    await new Promise(res => setTimeout(res, 60)); /* gives the map's typeface a moment to be ready inside the picture */
    const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('the browser could not encode the image')), 'image/png'));
  }
  function download(filename, blob){
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    say('Saved ' + filename + '.');
  }
  async function savePng(){
    say('Rendering image\u2026');
    try { download(fileStem() + '.png', await renderPng()); }
    catch (e) { say('Could not render the image: ' + (e && e.message || 'unknown error'), true); }
  }
  function saveProject(){
    download(fileStem() + '.json', new Blob([JSON.stringify(state)], {type:'application/json'}));
  }
  function adopt(raw){ state = normalize(raw); render(true); }

  /* ---------- events ---------- */
  function wire(){
    const panel = $('panel');
    panel.addEventListener('input', e => {
      const el = e.target, d = el.dataset;
      if (d.k){ const path = d.k.split('.'), last = path.pop(); path.reduce((o, k) => o[k], state)[last] = el.type === 'checkbox' ? el.checked : el.value; render(false); }
      else if (d.c){ cand(d.c)[d.f] = el.value; if (d.f === 'bar') el.closest('.card').style.setProperty('--sw', el.value); render(false); }
      else if (d.fi !== undefined){ state.faithless[+d.fi][d.f] = el.value; render(false); }
      else if (d.ev){
        const v = parseInt(el.value, 10);
        if (!Number.isFinite(v) || v === planValue(state, d.ev)) delete state.customEV[d.ev]; else state.customEV[d.ev] = v;
        render(false);
      }
      else if (d.d){ if (el.value === 'same') delete state.districts[d.d]; else state.districts[d.d] = el.value; render(false); }
      else if (el.id === 'plan'){ state.plan = el.value; render(true); }
    });
    document.addEventListener('click', async e => {
      const ph = e.target.closest('[data-photo]');
      if (ph){ photoFor = ph.dataset.photo; $('photoFile').click(); return; }
      const zb = e.target.closest('[data-zoom]');
      if (zb){ state.zoom = +zb.dataset.zoom; render(false); return; }
      const br = e.target.closest('[data-brush]');
      if (br){ state.brush = br.dataset.brush; renderBrush(); persist(); return; }
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act, id = b.dataset.id;
      if (act === 'png') return savePng();
      if (act === 'saveProject') return saveProject();
      if (act === 'openProject') return $('openFile').click();
      if (act === 'reset'){
        if (b.dataset.armed){ delete b.dataset.armed; b.textContent = 'Start over'; adopt(null); say('Reset to the starting example.'); }
        else { b.dataset.armed = '1'; b.textContent = 'Click again to erase'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Start over'; }, 4000); }
        return;
      }
      if (act === 'preset'){ applyPreset(state, id); return render(true); }
      if (act === 'addCand'){
        const extra = [['#fed105','#f3d35b','Independent'],['#17aa5c','#74c796','Green']][state.cands.length - 2] || ['#888888','#aaaaaa','Independent'];
        state.cands.push({id:'c' + (state.nextId++), name:'Casey Morgan', short:'', party:extra[2], home:'', mate:'', bar:extra[0], map:extra[1], pv:'', pct:'', photo:''});
        return render(true);
      }
      if (act === 'rmCand'){
        state.cands = state.cands.filter(c => c.id !== id);
        for (const s in state.winners) if (state.winners[s] === id) state.winners[s] = '';
        for (const k in state.districts) if (state.districts[k] === id) delete state.districts[k];
        if (state.brush === id) state.brush = state.cands[0].id;
        return render(true);
      }
      if (act === 'rmPhoto'){ cand(id).photo = ''; return render(true); }
      if (act === 'addFaith'){ state.faithless.push({state:'TX', n:1, to:'', color:'#8fd17a'}); return render(true); }
      if (act === 'rmFaith'){ state.faithless.splice(+id, 1); return render(true); }
      if (act === 'resetEv'){ state.customEV = {}; return render(true); }
    });
    $('photoFile').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f || !cand(photoFor)) return;
      try { cand(photoFor).photo = await readPhoto(f); render(true); }
      catch (err) { say('That file could not be read as an image. Try a JPEG or PNG.', true); }
    });
    $('openFile').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { const raw = JSON.parse(await f.text()); if (!raw || !Array.isArray(raw.cands)) throw 0; adopt(raw); say('Opened ' + f.name + '.'); }
      catch (err) { say('That file is not a wikibox project. Choose a .json file saved from this page.', true); }
    });
    const map = $('wbMap');
    map.addEventListener('pointerdown', mapDown);
    map.addEventListener('pointerover', mapOver);
    addEventListener('pointerup', () => { stroke = null; });
    addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '0'){ state.brush = ''; renderBrush(); }
      else if (/^[1-4]$/.test(e.key) && state.cands[+e.key - 1]){ state.brush = state.cands[+e.key - 1].id; renderBrush(); }
    });
  }

  /* ---------- boot ---------- */
  function start(){
    state = normalize(loadLocal());
    if (self.WIKIBOX_MAPFONT_CSS){ const st = document.createElement('style'); st.textContent = self.WIKIBOX_MAPFONT_CSS; document.head.appendChild(st); }
    $('wbFlag').innerHTML = FLAG;
    $('plan').innerHTML = Object.keys(PLANS).map(k => `<option value="${k}">${esc(PLANS[k].label)}</option>`).join('');
    wire(); render(true);
    fetch('map-states.json').then(r => r.json()).then(j => { shapes = j; buildMap(); render(false); })
      .catch(() => { $('wbMap').innerHTML = '<p class="maperr">The map shapes did not load. Reload the page to try again.</p>'; });
  }
  start();
})();
