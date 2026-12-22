// The marsh's tufts belong to the land: when the map is dragged they move with it, and they are redrawn only when the map is zoomed.
// (They were laid in the screen's own grid, so a dragged marsh slid under tufts that stood still; Noah, 21 December 2026: "the
// marshland texture should not be static. it should be fixed and only change on scroll".)
// For each of the flat map and the globe: the Mesopotamian Marshes in 1900, a picture, the map moved by (7, 5) pixels, a second
// picture. Inside the marsh, the second picture moved back by (7, 5) must match the first far better than the second as it stands.
// Run: node tools/chronia-marsh-anchor-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let fails = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : "  " + JSON.stringify(got))); };
const browser = await chromium.launch();
const DX = 7, DY = 5, BOX = 110;   // the drag, and half the side of the square compared, in pixels

for (const flat of [true, false]) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
  await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality|supabase/, (r) => r.fulfill({ status: 404, body: "" }));
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.evaluate((flat) => { const c = window.__chronia; c.setFlat(flat); c.setYear(1900); c.setView(47.25, 31.35, 60);
    for (const k of ["relief", "cities"]) { const i = document.querySelector('input[data-layer="' + k + '"]'); if (i && i.checked) i.click(); } }, flat);
  await page.waitForTimeout(3500);
  const at = await page.evaluate(() => window.__chronia.project(47.25, 31.35));
  const clip = { x: Math.round(at[0]) - BOX, y: Math.round(at[1]) - BOX, width: 2 * BOX, height: 2 * BOX };
  // A picture of the square as the reader sees it, read back to pixels in the page itself (no image library is needed here).
  const shot = async () => { const png = (await page.screenshot({ clip })).toString("base64");
    const data = await page.evaluate(async (png) => { const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode();
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      return Array.from(g.getImageData(0, 0, im.width, im.height).data); }, png);
    return { width: clip.width, data }; };
  const a = await shot();
  // Move the map as a drag does, by a whole number of pixels: the point that stood (7, 5) up and to the left of the centre comes to the centre.
  await page.evaluate(([x, y]) => { const c = window.__chronia, ll = c.lonLatAt(x, y); c.setView(ll[0], ll[1], 60); }, [at[0] - DX, at[1] - DY]);
  await page.waitForTimeout(2500);
  const moved = await page.evaluate(() => window.__chronia.project(47.25, 31.35));
  const b = await shot();
  const px = (im, x, y) => { const i = (y * im.width + x) * 4; return [im.data[i], im.data[i + 1], im.data[i + 2]]; };
  const d = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
  // Texture: how far the first picture's pixels stand from their own neighbours' mean, so a flat fill would give nothing to compare.
  let withLand = 0, onScreen = 0, count = 0, ink = 0;
  for (let y = 12; y < 2 * BOX - 12; y++) for (let x = 12; x < 2 * BOX - 12; x++) {
    withLand += d(px(a, x, y), px(b, x + DX, y + DY)); onScreen += d(px(a, x, y), px(b, x, y)); count++;
    if (d(px(a, x, y), px(a, x + 9, y + 6)) > 24) ink++;
  }
  const name = flat ? "flat map" : "globe";
  say(Math.abs(moved[0] - at[0] - DX) < 1.5 && Math.abs(moved[1] - at[1] - DY) < 1.5, name + ": the map moved by (7, 5) pixels", { at, moved });
  say(ink / count > 0.03, name + ": the marsh is drawn with its tufts (" + (100 * ink / count).toFixed(1) + "% of pixels differ from a neighbour's)", { ink, count });
  say(withLand < onScreen * 0.5, name + ": the tufts moved with the land (difference " + (withLand / count).toFixed(1) + " a pixel when compared at the land's new place, " + (onScreen / count).toFixed(1) + " at the same place on the screen)", { withLand, onScreen, count });
  say(!errors.length, name + ": no page errors", errors.slice(0, 2));
  await ctx.close();
}
await browser.close();
console.log(fails ? fails + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(fails ? 1 : 0);
