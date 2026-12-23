// While the map is being zoomed, the lines of a colonial claim (and the stripes of disputed land and a marsh's reed marks, which share
// their anchor) keep to the land: they grow and shrink with it, and are laid afresh at their own spacing only once the zooming has
// stopped. (They were laid afresh on every frame of a zoom, so the lines swept across the land; Noah, 23 December 2026: "when youre
// zooming, the colonial claim lines should only update when you stop zooming. righ tnow it is kind of dizzying".)
// The Yeke Kingdom in 1890 on the flat map, claimed by the Congo Free State: a picture; the map zoomed by a quarter and kept creeping in by
// a hair, as a zoom still under way does; a second picture, which must match the first one enlarged by a quarter; then rest, and the
// patterns' scale is back to one and the picture has changed.
// Run: node tools/chronia-pattern-zoom-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let fails = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : "  " + JSON.stringify(got))); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality|supabase/, (r) => r.fulfill({ status: 404, body: "" }));
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
const LL = [26.97, -10.40], Z = 30, K = 1.25, BOX = 90;
await page.evaluate(([ll, z]) => { const c = window.__chronia; c.setFlat(true); c.setYear("1890-07-01"); c.setView(ll[0], ll[1], z);
  for (const k of ["relief", "cities", "water"]) { const i = document.querySelector('input[data-layer="' + k + '"]'); if (i && i.checked) i.click(); } }, [LL, Z]);
await page.waitForTimeout(3500);
const hit = await page.evaluate(([ll]) => { const c = window.__chronia, p = c.project(ll[0], ll[1]); return { p, h: c.hitAt(p[0], p[1], true), k: c.patternScale && c.patternScale() }; }, [LL]);
say(hit.h && hit.h.claim === "Congo Free State", "Bunkeya in 1890 is claimed land (" + (hit.h && hit.h.name) + ", claimed by " + (hit.h && hit.h.claim) + ")", hit);
say(hit.k === 1, "at rest the patterns are at their own scale", hit.k);
const clip = (half) => ({ x: Math.round(hit.p[0]) - half, y: Math.round(hit.p[1]) - half, width: 2 * half, height: 2 * half });
const shot = async (half) => (await page.screenshot({ clip: clip(half) })).toString("base64");
// The mean difference a pixel between picture b and picture a enlarged by k about its middle (k = 1: as it stands), read in the page.
const differ = (a, b, k) => page.evaluate(async ([a, b, k]) => {
  const load = async (s) => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); return im; };
  const A = await load(a), B = await load(b), w = B.width, h = B.height;
  const ca = document.createElement("canvas"); ca.width = w; ca.height = h; const ga = ca.getContext("2d");
  ga.imageSmoothingEnabled = true; ga.drawImage(A, w / 2 - A.width * k / 2, h / 2 - A.height * k / 2, A.width * k, A.height * k);
  const cb = document.createElement("canvas"); cb.width = w; cb.height = h; const gb = cb.getContext("2d"); gb.drawImage(B, 0, 0);
  const da = ga.getImageData(0, 0, w, h).data, db = gb.getImageData(0, 0, w, h).data; let sum = 0, cnt = 0;
  for (let i = 0; i < da.length; i += 4) { sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); cnt++; }
  return sum / cnt; }, [a, b, k]);
const a = await shot(BOX);
// Zoom by a quarter, and keep the zoom moving by a hair every 60 ms while the picture is taken, as a zoom still under way does.
await page.evaluate(([ll, z]) => { const c = window.__chronia; let i = 0; c.setView(ll[0], ll[1], z);
  window.__zoomTick = setInterval(() => { i++; c.setView(ll[0], ll[1], z * (1 + i * 2e-6)); }, 60); }, [LL, Z * K]);
await page.waitForTimeout(400);
const during = await page.evaluate(() => window.__chronia.patternScale && window.__chronia.patternScale());
const b1 = await shot(BOX);
await page.evaluate(([ll, z]) => { clearInterval(window.__zoomTick); window.__chronia.setView(ll[0], ll[1], z); }, [LL, Z * K]);
say(during != null && Math.abs(during - K) < 0.01, "while the zoom goes on, the patterns are enlarged with the map (scale " + during + ")", during);
const glued = await differ(a, b1, K), swept = await differ(a, b1, 1);
say(glued < swept * 0.5, "the picture during the zoom is the first picture enlarged by a quarter (difference " + glued.toFixed(1) + " a pixel; " + swept.toFixed(1) + " against the first picture as it stood)", { glued, swept });
await page.waitForTimeout(900);
const after = await page.evaluate(() => window.__chronia.patternScale && window.__chronia.patternScale());
const b2 = await shot(BOX);
say(after === 1, "once the zoom has stopped, the patterns are back at their own scale", after);
const relaid = await differ(b1, b2, 1);
say(relaid > 6, "and the lines have been laid afresh (the picture at rest differs from the one during the zoom by " + relaid.toFixed(1) + " a pixel)", relaid);
// A drag does not change the scale.
await page.evaluate(([ll, z]) => window.__chronia.setView(ll[0] + 0.05, ll[1] + 0.03, z), [LL, Z * K]);
await page.waitForTimeout(300);
say((await page.evaluate(() => window.__chronia.patternScale && window.__chronia.patternScale())) === 1, "moving the map without zooming leaves the patterns at their own scale");
say(!errors.length, "no page errors", errors.slice(0, 2));
await browser.close();
console.log(fails ? fails + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(fails ? 1 : 0);
