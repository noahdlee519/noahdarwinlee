// A state's land is its own colour right up to its border and its coast, where a people's land meets it on the shore.
// (A people's colour is run on past its drawn coast to the land's edge with a wide line along that coast, 20 km to either side, and the
// line was drawn over the states' fills: where a people's coast ended at a colony's border the line's round end lay inside the colony as a
// beige patch with a circular edge, and the colony's coast band was rubbed out along it. Noah, 24 December 2026, of Sydney on 15 July 1815:
// "there are circular edges inside owned regions that are beige instead of the color of the coutnry".)
// Each case is a colony on a coast with peoples' land to either side: every point of the screen that the page says is the colony's is read
// from a picture, and all but a few of them (the names, the towns' marks, the borders' dots) must be the colony's colour, not the
// peoples'. The terrain, the waters, and the towns are turned off so the fills are flat.
// Run: node tools/chronia-bleed-check.mjs [base URL]   (serve the repository root, port 8123)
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
await page.evaluate(() => { for (const k of ["relief", "cities", "capitals", "water", "grid", "subdivisions"]) { const i = document.querySelector('input[data-layer="' + k + '"]'); if (i && i.checked) i.click(); } });
// The share of the state's points that are drawn in the peoples' colour, and how many points were read.
// (The page's hit test takes about 10 ms a point, so the points are 10 px apart in the 420 px about the middle: 1,800 a case.)
const STEP = 10, BOX = [340, 190, 760, 610];
async function patchShare(state) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async ([png, state, STEP, BOX]) => {
    const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode();
    const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height; const g = cv.getContext("2d"); g.drawImage(im, 0, 0);
    const c = window.__chronia;
    // The peoples' colour is the commonest beige of the picture (light, red only a little over green, and well over blue, which
    // the sea is not): their hatched land fills most of it. A name's pale edge is a few shades off it and does not count.
    const px = g.getImageData(BOX[0], BOX[1], BOX[2] - BOX[0], BOX[3] - BOX[1]).data, seen = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], gr = px[i + 1], bl = px[i + 2];
      if (r > 200 && r - gr < 20 && r > bl + 15) { const k = r << 16 | gr << 8 | bl; seen.set(k, (seen.get(k) || 0) + 1); }
    }
    let top = 0, most = 0;
    seen.forEach((v, k) => { if (v > most) { most = v; top = k; } });
    const paper = [top >> 16, top >> 8 & 255, top & 255];
    let own = 0, pale = 0; const at = [];
    for (let y = BOX[1]; y < BOX[3]; y += STEP) for (let x = BOX[0]; x < BOX[2]; x += STEP) {
      const h = c.hitAt(x, y, true);
      if (!h || h.name !== state || h.claim) continue;
      own++;
      const d = g.getImageData(x, y, 1, 1).data;
      if (most && Math.abs(d[0] - paper[0]) <= 4 && Math.abs(d[1] - paper[1]) <= 4 && Math.abs(d[2] - paper[2]) <= 4) { pale++; if (at.length < 4) at.push([x, y, d[0], d[1], d[2]]); }
    }
    return { own, pale, share: own ? pale / own : 0, at, paper };
  }, [png, state, STEP, BOX]);
}
for (const [date, ll, zoom, state, what] of [
  ["1815-07-15", [151.0, -33.75], 40, "New South Wales", "Sydney on 15 July 1815: New South Wales between the Guringai's shore and the Tharawal's"],
  ["1835-07-01", [115.9, -32.2], 30, "Western Australia", "Perth in 1835: Western Australia on the Noongar's shore"],
  ["1840-07-01", [138.6, -34.9], 30, "South Australia", "Adelaide in 1840: South Australia on the Kaurna's shore"],
  ["1840-07-01", [144.9, -38.0], 30, "New South Wales", "Port Phillip in 1840: New South Wales's district on the Kulin's shore"],
  ["1700-07-01", [-57.6, -34.3], 60, "Colonial Brazil", "Colonia del Sacramento in 1700: Colonial Brazil's district on the Charrúa's shore"],
]) {
  await page.evaluate(([d, ll, z]) => { const c = window.__chronia; c.setFlat(true); c.setYear(d); c.setView(ll[0], ll[1], z); }, [date, ll, zoom]);
  await page.waitForTimeout(4500);
  const r = await patchShare(state);
  say(r.own >= 60 && r.share < 0.01, what + " (" + r.pale + " of " + r.own + " points in a people's colour)", r);
}
say(errors.length === 0, "no error on the page", errors);
await browser.close();
console.log(fails ? `${fails} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);
