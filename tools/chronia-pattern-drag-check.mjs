// On the globe, the lines of a colonial claim and a marsh's reed marks are fixed to the land: when the globe is turned they go with the
// land under them, everywhere on the screen. (They followed one place near the middle of the screen, which is exact on the flat map,
// where a drag moves every place alike. A turned globe moves each place its own way, so away from that place the lines crept over the
// land, by a quarter of their spacing for every 150 px or so of a drag. Noah, 25 December 2026: "is it possible to make the marsh and
// the colonial lines fixed to the map and not moving with the user's dragging around".)
// Each case reads the pattern about one place on the land before and after the view is moved in ten steps, as a drag moves it: where
// the lines (or the rows and columns of reed marks) lie about that place, as a share of their spacing. The difference is how far the
// pattern slid over the land, in pixels. The terrain, the towns, and the grid are turned off so that only the pattern is read.
// Run: node tools/chronia-pattern-drag-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let fails = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : "  " + JSON.stringify(got))); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 });
// No tour, and no invitation to sign in, which comes up over the map after a minute on the page.
await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-signin-later", String(Date.now())); } catch (e) {} });
await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality|supabase/, (r) => r.fulfill({ status: 404, body: "" }));
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
const layer = (k, on) => page.evaluate(([k, on]) => { const i = document.querySelector('input[data-layer="' + k + '"]'); if (i && i.checked !== on) i.click(); }, [k, on]);
for (const k of ["relief", "cities", "capitals", "grid", "subdivisions"]) await layer(k, false);
const HALF = 22;
// Where the pattern lies about the place: for each wave [x, y, spacing] (a direction on the screen and the spacing along it), the
// strength of that wave in the picture about the place and its phase there, in turns.
async function read(pt, waves) {
  const at = await page.evaluate(([pt]) => { const c = window.__chronia, p = c.project(pt[0], pt[1]); return p ? { p, h: c.hitAt(p[0], p[1], true) } : null; }, [pt]);
  if (!at) return null;
  const x = Math.round(at.p[0]), y = Math.round(at.p[1]);
  if (x < HALF + 2 || y < HALF + 2 || x > 1100 - HALF - 2 || y > 800 - HALF - 2) return null;
  const png = (await page.screenshot({ clip: { x: x - HALF, y: y - HALF, width: 2 * HALF + 1, height: 2 * HALF + 1 } })).toString("base64");
  const got = await page.evaluate(async ([png, dx, dy, waves]) => {
    const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode();
    const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height; const g = cv.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data, half = (im.width - 1) / 2; let mean = 0;
    for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2];
    mean /= d.length / 4;
    return waves.map(([wx, wy, gap]) => {
      let re = 0, imag = 0;
      for (let yy = 0; yy < im.height; yy++) for (let xx = 0; xx < im.width; xx++) {
        const i = 4 * (yy * im.width + xx), v = d[i] + d[i + 1] + d[i + 2] - mean, a = -2 * Math.PI * ((xx - half - dx) * wx + (yy - half - dy) * wy) / gap;
        re += v * Math.cos(a); imag += v * Math.sin(a);
      }
      return { strength: Math.hypot(re, imag) / (im.width * im.height), turn: Math.atan2(imag, re) / (2 * Math.PI) };
    });
  }, [png, at.p[0] - x, at.p[1] - y, waves]);
  return { p: at.p, h: at.h, waves: got };
}
// A claim's lines run from upper left to lower right, 9 px apart. A marsh's reed marks stand in rows 6 px apart and columns 9 px apart.
const R2 = Math.SQRT1_2, LINES = [[R2, -R2, 9]], REEDS = [[1, 0, 9], [0, 1, 6]];
async function slide(flat, date, view, zoom, pt, move, waves) {
  await page.evaluate(([flat, d, v, z]) => { const c = window.__chronia; c.setFlat(!!flat); c.setYear(d); c.setView(v[0], v[1], z); }, [flat, date, view, zoom]);
  await page.waitForTimeout(3200);
  const a = await read(pt, waves);
  for (let i = 1; i <= 10; i++) { await page.evaluate(([v, z, m, i]) => window.__chronia.setView(v[0] + m[0] * i / 10, v[1] + m[1] * i / 10, z), [view, zoom, move, i]); await page.waitForTimeout(60); }
  await page.waitForTimeout(700);
  const b = await read(pt, waves);
  if (!a || !b) return null;
  const by = waves.map((w, i) => { let t = b.waves[i].turn - a.waves[i].turn; t -= Math.round(t); return t * w[2]; });
  return { name: a.h && a.h.name, claim: a.h && a.h.claim, moved: Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), slid: Math.hypot(...by), strength: Math.min(...a.waves.map((w) => w.strength), ...b.waves.map((w) => w.strength)) };
}
const fmt = (r) => r ? "the land moved " + Math.round(r.moved) + " px and the pattern slid " + r.slid.toFixed(2) + " px over it" : "the place is off the screen";
// The lines of a claim, on the globe: at the whole continent, at a region, and close in, at places in the middle and off it.
for (const [date, view, zoom, pt, move, what] of [
  ["1800-07-01", [-60, -10], 2, [-53.5, -12], [8, 5], "the upper Xingu with South America whole on the globe"],
  ["1800-07-01", [-60, -10], 5, [-53.5, -12], [5, 3], "the upper Xingu at a region's zoom"],
  ["1800-07-01", [-60, -10], 5, [-53.5, -12], [14, -9], "the upper Xingu after a long turn of the globe"],
  ["1800-07-01", [-55, -12], 20, [-58, -9], [1.5, 1], "the Juruena close in, off the middle of the screen"],
  ["1860-07-01", [-100, 55], 4, [-108, 58], [9, -4], "the Dene's land with the north of the globe turned"],
]) {
  const r = await slide(false, date, view, zoom, pt, move, LINES);
  say(r && r.claim && r.strength > 4 && r.moved > 40 && r.slid < 0.75, "claim lines, " + what + ": " + fmt(r) + (r ? " (" + r.name + ", claimed by " + r.claim + ")" : ""), r);
}
// Laid straight across the screen, the lines stand wider apart and off their slant once the globe has turned far from where they were
// laid. So when it comes to rest more than 25 degrees away they are laid afresh, as after a zoom: evenly spaced and at their slant again.
{
  await page.evaluate(() => { const c = window.__chronia; c.setFlat(false); c.setYear("1860-07-01"); c.setView(-60, -10, 4); });
  await page.waitForTimeout(3200);
  // (The page counts as moving for as long as a drag lasts; the check says so itself, since it moves the view without a pointer.)
  for (let i = 1; i <= 12; i++) { await page.evaluate(([i]) => { const c = window.__chronia; c.moving(true); c.setView(-60 - 44 * i / 12, -10 + 66 * i / 12, 4); }, [i]); await page.waitForTimeout(60); }
  await page.evaluate(() => { const c = window.__chronia; c.moving(false); c.setView(-104, 56, 4); });
  await page.waitForTimeout(1200);
  const r = await read([-108, 58], LINES);
  say(r && r.h && r.h.claim && r.waves[0].strength > 15, "after a turn from Brazil to Canada the lines over the Dene's land are laid afresh, 9 px apart at their slant (strength " + (r ? r.waves[0].strength.toFixed(1) : "none") + ")", r);
}
// The flat map, where it was always so.
{
  const r = await slide(true, "1800-07-01", [-60, -10], 5, [-53.5, -12], [5, 3], LINES);
  say(r && r.claim && r.moved > 40 && r.slid < 0.75, "claim lines on the flat map: " + fmt(r), r);
}
// A marsh's reed marks, on the globe: the Mesopotamian Marshes in 1900, in the middle of the screen and off it.
await layer("water", true);
for (const [view, zoom, move, what] of [
  [[47.1, 31.3], 30, [1.2, 0.8], "in the middle of the screen"],
  [[45.2, 32.2], 30, [-0.8, 0.9], "off the middle of the screen"],
  [[44.6, 29.6], 22, [2.5, 2.2], "from one corner of the screen to the other"],
]) {
  const r = await slide(false, "1900-07-01", view, zoom, [47.25, 31.2], move, REEDS);
  say(r && r.strength > 1.5 && r.moved > 30 && r.slid < 0.9, "reed marks of the Mesopotamian Marshes " + what + ": " + fmt(r), r);
}
say(errors.length === 0, "no error on the page", errors);
await browser.close();
console.log(fails ? `${fails} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);
