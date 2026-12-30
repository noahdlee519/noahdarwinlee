// The twenty written worlds, as the page reads them: no road over the water as drawn (but bridges and ferries),
// water named often and at every zoom, no names on the ice sheets, the renamed world, the New York and Illinois
// countries' real names, no "Saint" architects, and parks in the cities.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { WORLDS, slugOf } from '../world.mjs';
import { REAL_PLACES, ARCHITECTS } from '../cultures.mjs';
import { pathLines, drawnWater, Fill } from '../geom.mjs';
import { RIVER_BRIDGE } from '../dry.mjs';
import { WATER_KINDS } from '../labels.mjs';

const dir = new URL('../../../projects/worlds/', import.meta.url);
const written = existsSync(new URL('index.json', dir));
const skip = !written && 'not generated yet';
const read = (rel) => JSON.parse(readFileSync(new URL(rel, dir), 'utf8'));
const worlds = written ? read('index.json').map((w) => {
  const data = read(`${w.slug}.json`), detail = read(`detail/${w.slug}.json`), C = data.detail.chunks, chunks = [];
  for (let r = 0; r < C.rows; r++) for (let c = 0; c < C.cols; c++) chunks.push(read(`detail/${w.slug}/${c}-${r}.json`));
  return { ...w, data, detail, chunks };
}) : [];
const SALT = Object.keys(WATER_KINDS).filter((k) => k !== 'lake' && k !== 'river');

test('the world once called Dick is Zelazny, and nothing written is named dick', { skip }, () => {
  const index = read('index.json');
  assert.ok(index.some((w) => w.name === 'Zelazny' && w.slug === 'zelazny'));
  assert.ok(!index.some((w) => /dick/i.test(w.name + w.slug)), 'dick is still in the index');
  assert.ok(!existsSync(new URL('dick.json', dir)) && !existsSync(new URL('dick.png', dir)) && !existsSync(new URL('detail/dick.json', dir)) && !existsSync(new URL('tiles/dick', dir)), 'files named dick are left');
  // The page still opens old links to it.
  const app = readFileSync(new URL('../../../projects/app.js', import.meta.url), 'utf8');
  assert.match(app, /WORLD_ALIASES = \{ dick: "zelazny" \}/);
  // Its character is kept: polar ice at the top, joined by an isthmus, so five worlds still have polar ice.
  const z = WORLDS.find((w) => w.name === 'Zelazny');
  assert.equal(z.ice, 'n');
  assert.equal(WORLDS.filter((w) => w.ice).length, 5);
  assert.deepEqual(worlds.find((w) => w.slug === 'zelazny').data.polar, 'n');
});

test('no road or street lies over the water as drawn, but on its bridges', { skip }, () => {
  for (const w of worlds) {
    const water = drawnWater(w.data, w.detail, w.chunks);
    const bridges = w.detail.bridges ? [w.detail.bridges.major, w.detail.bridges.minor].filter(Boolean).flatMap((d) => pathLines(d)) : [];
    // Bridges, by a coarse grid of their points.
    const G = 2, onBridge = new Set();
    for (const { pts } of bridges) for (const [x, y] of pts) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) onBridge.add(`${Math.floor(x / G) + dx},${Math.floor(y / G) + dy}`);
    const lines = { ...w.detail.roads, street: w.chunks.map((c) => c.street || '').join(''), minor: w.chunks.map((c) => c.minor || '').join('') };
    for (const [cls, d] of Object.entries(lines)) {
      for (const { pts } of pathLines(d, 8)) {
        let river = 0;
        for (let k = 1; k < pts.length; k++) {
          const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
          const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1));
          for (let j = 1; j <= n; j++) {
            const x = x0 + ((x1 - x0) * j) / n, y = y0 + ((y1 - y0) * j) / n;
            const bridged = onBridge.has(`${Math.floor(x / G)},${Math.floor(y / G)}`);
            if (water.water(x, y)) assert.ok(bridged, `${w.name}: a ${cls} road runs into the water at ${x.toFixed(1)},${y.toFixed(1)}`);
            if (cls !== 'street' && cls !== 'minor' && water.river(x, y)) { river += Math.hypot(x1 - x0, y1 - y0) / n; assert.ok(river <= RIVER_BRIDGE + 0.3, `${w.name}: a ${cls} road runs along a river at ${x.toFixed(1)},${y.toFixed(1)}`); } else river = 0;
          }
        }
      }
    }
    // A bridge is short: no longer than the longest a motorway may have, and a little either side.
    for (const { pts } of bridges) {
      let len = 0;
      for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      assert.ok(len <= 7, `${w.name}: a bridge ${len.toFixed(1)} long`);
    }
  }
});

test('water is named often, of many kinds, and more of it at each closer zoom', { skip }, () => {
  for (const w of worlds) {
    const all = [...w.data.labels, ...w.detail.labels];
    const salt = all.filter((l) => SALT.includes(l.kind));
    assert.ok(salt.length >= 40, `${w.name}: only ${salt.length} names for the sea's water`);
    assert.ok(new Set(salt.map((l) => l.kind)).size >= 7, `${w.name}: the sea's water is named in only ${new Set(salt.map((l) => l.kind)).size} kinds`);
    assert.ok(all.filter((l) => l.kind === 'lake').length >= 2, `${w.name}: few lakes named`);
    const upTo = (z) => salt.filter((l) => l.minZoom <= z).length;
    assert.ok(upTo(1) >= 1 && upTo(1) < upTo(2) && upTo(2) < upTo(3) && upTo(3) < upTo(4) && upTo(4) < upTo(5), `${w.name}: names by zoom ${[1, 2, 3, 4, 5].map(upTo)}`);
    for (const l of salt) assert.ok(l.minZoom >= WATER_KINDS[l.kind], `${w.name}: ${l.text} shows before its kind's zoom`);
    const texts = salt.map((l) => l.text);
    assert.equal(new Set(texts).size, texts.length, `${w.name}: a water name repeats`);
    const forms = { fjord: /fjord$|Fjord$|^Loch /, lagoon: / Lagoon$/, harbour: / Harbour$/, inlet: / Inlet$/, cove: / Cove$/, channel: / Channel$/, sound: / Sound$/, strait: / Strait$| Narrows$/ };
    for (const l of salt) if (forms[l.kind]) assert.match(l.text, forms[l.kind]);
  }
});

test('lakes are named across the worlds, more than before', { skip }, () => {
  const n = worlds.reduce((a, w) => a + [...w.data.labels, ...w.detail.labels].filter((l) => l.kind === 'lake').length, 0);
  assert.ok(n >= 260, `only ${n} lakes named in all twenty worlds`);
});

test('the ice sheets have no names', { skip }, () => {
  for (const w of worlds) for (const l of [...w.data.labels, ...w.detail.labels]) {
    assert.ok(!/^ice-/.test(l.id) && !/Ice Sheet$/.test(l.text), `${w.name}: ${l.text}`);
  }
});

test('the New York and Chicago countries\' places take New York State\'s and Illinois\'s names; no architect is a saint', { skip }, () => {
  const ny = new Set(['New York', ...REAL_PLACES['new-york'].towns]), il = new Set(['Chicago', ...REAL_PLACES.illinois.towns]);
  for (const w of worlds) {
    const nyc = w.data.projects.find((p) => p.id === 'nyc'), chi = w.data.projects.find((p) => p.id === 'chicago');
    // (A place on the very shore may fall a hair outside the coast as drawn, which is simplified: a unit's leeway.)
    const inside = (p) => { const f = new Fill(p.path); return (l) => l.dot && (f.inside(l.dot[0], l.dot[1]) || (l.kind === 'capital' && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([dx, dy]) => f.inside(l.dot[0] + dx, l.dot[1] + dy)))); };
    const places = [...w.data.labels, ...w.detail.labels].filter((l) => ['capital', 'city', 'town', 'village'].includes(l.kind));
    const inNy = places.filter(inside(nyc)), inIl = places.filter(inside(chi));
    assert.ok(inNy.length >= 2 && inIl.length >= 2, `${w.name}: too few places to judge`);
    // (A village just over a border, by the drawn line, may be a neighbour's: one such is allowed.)
    assert.ok(inNy.filter((l) => !ny.has(l.text)).length <= 1, `${w.name}: ${inNy.filter((l) => !ny.has(l.text)).map((l) => l.text)} in the New York country`);
    assert.ok(inIl.filter((l) => !il.has(l.text)).length <= 1, `${w.name}: ${inIl.filter((l) => !il.has(l.text)).map((l) => l.text)} in the Chicago country`);
    assert.ok(inNy.some((l) => l.text === 'New York') && inIl.some((l) => l.text === 'Chicago'), `${w.name}: the capitals are not New York and Chicago`);
    for (const l of places) assert.ok(!/^Saint /.test(l.text) || !ARCHITECTS.includes(l.text.slice(6)), `${w.name}: ${l.text}`);
  }
});

test('cities have small parks, the larger ones named at the closest zoom', { skip }, () => {
  for (const w of worlds) {
    const parks = w.chunks.flatMap((c) => (c.parks ? pathLines(c.parks, 2) : []));
    assert.ok(parks.length >= 40, `${w.name}: only ${parks.length} city parks`);
    const names = w.detail.labels.filter((l) => l.kind === 'citypark');
    assert.ok(names.length >= 1, `${w.name}: no city park is named`);
    for (const l of names) assert.ok(l.minZoom >= 5, `${w.name}: ${l.text} shows from zoom ${l.minZoom}`);
  }
});

test('cities are drawn close in from their own outlines, and the larger have named quarters', { skip }, () => {
  let manhattan = 0, loop = 0;
  for (const w of worlds) {
    const built = w.chunks.flatMap((c) => (c.built ? pathLines(c.built, 2) : [])), core = w.chunks.flatMap((c) => (c.core ? pathLines(c.core, 2) : []));
    assert.ok(built.length >= 200, `${w.name}: only ${built.length} outlines of built-up ground`);
    assert.ok(core.length >= 10, `${w.name}: only ${core.length} city cores`);
    const quarters = w.detail.labels.filter((l) => l.kind === 'district');
    assert.ok(quarters.length >= 12, `${w.name}: only ${quarters.length} quarters named`);
    for (const l of quarters) assert.ok(l.minZoom >= 8, `${w.name}: ${l.text} shows from zoom ${l.minZoom}`);
    if (quarters.some((l) => l.text === 'Manhattan')) manhattan++;
    if (quarters.some((l) => l.text === 'The Loop')) loop++;
  }
  assert.ok(manhattan >= 16 && loop >= 16, `Manhattan is named in ${manhattan} worlds and the Loop in ${loop}`);
});

test('borders: an exclave in most worlds, held whole by its country, and a disputed stretch drawn apart', { skip }, () => {
  let exclaves = 0, disputed = 0;
  for (const w of worlds) {
    // One or two disputed stretches, each with the line its claimant draws beyond it.
    if (w.data.disputed) { disputed++; const c = (w.data.claims || []).length; assert.ok(c <= 2 && pathLines(w.data.disputed).length <= 2 + c, `${w.name}: more than two disputed stretches`); }
    const e = w.data.exclave;
    if (!e) continue;
    exclaves++;
    const holder = w.data.projects.find((p) => p.id === e.of), host = w.data.projects.find((p) => p.id === e.in);
    assert.ok(holder && host && holder.id !== host.id, `${w.name}: the exclave's countries`);
    // A designed exclave lies apart from its country's main body: the holder's shape has more than one ring, and
    // the piece is small beside the country it was cut from.
    assert.ok(new Fill(holder.path).inside(e.x + 0.5, e.y + 0.5) || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => new Fill(holder.path).inside(e.x + dx, e.y + dy)), `${w.name}: the exclave is not ${e.of}'s`);
    assert.ok(pathLines(holder.path, 2).length >= 2, `${w.name}: ${e.of} is in one piece`);
    assert.ok(e.area < 400, `${w.name}: an exclave of ${e.area} units`);
  }
  assert.ok(exclaves >= 10, `only ${exclaves} worlds have an exclave`);
  assert.ok(disputed >= 18, `only ${disputed} worlds have a disputed border`);
});

test('islands come in kinds: atolls, spits, and tidal islands beside the cays, skerries, and barrier islands', { skip }, () => {
  const count = (re) => worlds.filter((w) => [...w.data.labels, ...w.detail.labels].some((l) => l.kind === 'island' && re.test(l.text))).length;
  assert.ok(count(/ Atoll$/) >= 6, `atolls in only ${count(/ Atoll$/)} worlds`);
  assert.ok(count(/ (Spit|Point)$/) >= 12, `spits in only ${count(/ (Spit|Point)$/)} worlds`);
  assert.ok(count(/ Holm$|^Isle of /) >= 8, `tidal islands in only ${count(/ Holm$|^Isle of /)} worlds`);
});

test('the coast has its small forms: fjords, cays, skerries, sandbars, and lagoons behind barrier islands', { skip }, () => {
  const has = (pred) => worlds.filter(pred).length;
  const isl = (w, k) => w.detail.islets && w.detail.islets[k] && w.detail.islets[k].length > 0;
  const named = (w, kind, re) => [...w.data.labels, ...w.detail.labels].some((l) => l.kind === kind && (!re || re.test(l.text)));
  assert.ok(has((w) => named(w, 'fjord')) >= 5, `only ${has((w) => named(w, 'fjord'))} worlds name a fjord`);
  assert.ok(has((w) => named(w, 'island', / (Cays|Keys)$/)) >= 8, 'few worlds have cays');
  assert.ok(has((w) => named(w, 'island', / (Skerries|Rocks)$/)) >= 6, 'few worlds have skerries');
  assert.ok(has((w) => named(w, 'lagoon')) >= 4, 'few worlds have lagoons');
  assert.ok(has((w) => isl(w, 'sand')) >= 12 && has((w) => isl(w, 'rock')) >= 8, 'few worlds have islets');
});

test('in every world the About island is a real island of its own in the open sea, with a village and a named hill', { skip }, () => {
  for (const w of worlds) {
    const { data, detail } = w, [hx, hy] = data.here;
    const coast = new Fill(data.coast, 'evenodd'), lakes = data.lakes ? new Fill(data.lakes) : null;
    const land = (x, y) => coast.inside(x, y) && !(lakes && lakes.inside(x, y));
    assert.ok(land(hx, hy), `${w.name}: the blue dot is not on land`);
    // The land joined to the dot, on a grid a third of a unit apart: its area, and what lies round it.
    const g = 1 / 3, R = 90, n = Math.round((2 * R) / g), seen = new Uint8Array(n * n), stack = [];
    const at = (i, j) => [hx - R + i * g, hy - R + j * g];
    const i0 = Math.round(R / g);
    seen[i0 * n + i0] = 1; stack.push(i0 * n + i0);
    let cells = 0, edgeLake = 0, edgeSea = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    while (stack.length) {
      const k = stack.pop(), i = k % n, j = (k - i) / n;
      cells++;
      const [x, y] = at(i, j);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      assert.ok(i > 0 && j > 0 && i < n - 1 && j < n - 1, `${w.name}: the About island runs on into other land`);
      for (const q of [k - 1, k + 1, k - n, k + n]) {
        if (seen[q]) continue;
        const [qx, qy] = at(q % n, Math.floor(q / n));
        if (land(qx, qy)) { seen[q] = 1; stack.push(q); }
        else if (coast.inside(qx, qy)) edgeLake++;
        else edgeSea++;
      }
    }
    const area = cells * g * g;
    assert.ok(area > 1200, `${w.name}: the About island is only ${area.toFixed(0)} square units`);
    assert.ok(x1 - x0 > 35 && y1 - y0 > 30, `${w.name}: the About island is only ${(x1 - x0).toFixed(0)} by ${(y1 - y0).toFixed(0)} units`);
    // In the open sea, not a lake: its shore is the sea's (but for its own pond).
    assert.ok(edgeSea > 8 * edgeLake, `${w.name}: the About island's shore is a lake's (${edgeLake} lake, ${edgeSea} sea)`);
    // In no country.
    for (const p of data.projects) assert.ok(!new Fill(p.path, 'evenodd').inside(hx, hy), `${w.name}: the About island lies in ${p.id}`);
    // Its places, named, as the rest of the map's are.
    const mine = [...data.labels, ...detail.labels].filter((l) => l.id.startsWith('about'));
    assert.ok(mine.some((l) => l.id === 'about' && l.text === 'About' && l.minZoom === 1), `${w.name}: the island has no name`);
    assert.ok(mine.some((l) => l.kind === 'village' && l.dot), `${w.name}: no village named on the island`);
    assert.ok(mine.some((l) => l.kind === 'peak' && l.dot && l.lines && / m$/.test(l.lines[1])), `${w.name}: no hill named, with its height, on the island`);
    assert.ok(mine.some((l) => l.kind === 'lake'), `${w.name}: no pond named on the island`);
    assert.ok(mine.some((l) => /Lighthouse$/.test(l.text) && l.dot), `${w.name}: no lighthouse on the island`);
    assert.ok(mine.every((l) => !/\bSaint\b|\bSt\.? /.test(l.text)), `${w.name}: a "Saint" on the island`);
  }
});
