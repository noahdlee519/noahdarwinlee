// Checks that the map does not answer the pointer while the paper roll is still opening the page (Noah, 21 December 2026:
// "you can still hover over places that havent appeared just yet and see their tooltips. can you only make that possible
// after the loading animation finishes").
// Serve the built site first (node tools/build-chronia-site.mjs, then python3 -m http.server 8731 in chronia-site), then:
//   node tools/chronia-intro-check.mjs [base URL]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8731/";
const browser = await chromium.launch();
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": " + got)); };

async function open(opts, seen) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 800 } }, opts));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript((seen) => { try { localStorage.setItem("chronia-tour", "1"); if (seen) sessionStorage.setItem("chronia-opened", "1"); } catch (e) {} }, !!seen);
  await page.route(/wikipedia\.org|wikidata\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ title: "x", extract: "An extract." }) }));
  await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base + "?y=1750-07", { waitUntil: "load" });
  // The mouse is already over the page as it loads.
  await page.mouse.move(700, 380);
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  return page;
}
const state = (page) => page.evaluate(() => ({
  veil: !!document.querySelector(".ch-veil"),
  tip: !document.getElementById("tip").hidden,
  over: document.getElementById("globe").classList.contains("is-over"),
  card: window.__chronia.card().open,
  pin: !document.getElementById("pin-menu").hidden,
}));
// A place that is land in a state on the opening view: the middle of the Ottoman Empire's or Russia's name will do; found by the page.
const land = (page) => page.evaluate(() => { for (const [lon, lat] of [[35, 39], [40, 55], [2.5, 47], [20, 50], [78, 22], [105, 35]]) { const p = window.__chronia.project(lon, lat); if (p && p[0] > 80 && p[0] < innerWidth - 80 && p[1] > 140 && p[1] < innerHeight - 220 && window.__chronia.hitAt(p[0], p[1])) return p; } return null; });

// 1. With the opening.
{
  const page = await open({});
  const pt = await land(page);
  say(!!pt, "a state lies under a point of the opening view", JSON.stringify(pt));
  const s0 = await state(page);
  say(s0.veil, "the paper roll is opening the page");
  // Hover, click, and the right button, while it opens.
  await page.mouse.move(pt[0] + 6, pt[1] + 4);
  await page.mouse.move(pt[0], pt[1]);
  await page.waitForTimeout(250);
  const s1 = await state(page);
  say(s1.veil && !s1.tip && !s1.over, "a state under the pointer shows no tooltip and no shade while it opens", JSON.stringify(s1));
  await page.mouse.click(pt[0], pt[1]);
  await page.waitForTimeout(250);
  const s2 = await state(page);
  say(s2.veil && !s2.card, "a click opens no card", JSON.stringify(s2));
  await page.mouse.click(pt[0], pt[1], { button: "right" });
  await page.waitForTimeout(250);
  const s3 = await state(page);
  say(s3.veil && !s3.pin, "the right button opens no menu", JSON.stringify(s3));
  // The mouse rests where it is: when the opening ends, the place answers without a move.
  await page.waitForFunction(() => !document.querySelector(".ch-veil"), null, { timeout: 8000 });
  await page.waitForTimeout(400);
  const s4 = await state(page);
  say(s4.tip && s4.over && !s4.card, "once it has opened, the place the mouse rests on shows its tooltip, with no move of the mouse", JSON.stringify(s4));
  await page.mouse.click(pt[0], pt[1]);
  await page.waitForTimeout(900);
  say((await state(page)).card, "and a click opens its card");
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await page.close();
}

// 2. With no opening (a reader back in the same tab, or reduced motion): the map answers at once.
for (const [what, opts, seen] of [["back in the same tab", {}, true], ["with reduced motion", { reducedMotion: "reduce" }, false]]) {
  const page = await open(opts, seen);
  const pt = await land(page);
  // "At once" is the page's first frames, which are slow without a graphics card, and the finer lines' arrival, which
  // hides a tooltip until the mouse moves again (useSnap): well short of the opening's 2.7 seconds all the same.
  const t0 = Date.now();
  let s = null, took = 0;
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(pt[0] + (i % 2) * 4, pt[1]);
    await page.waitForTimeout(110);
    s = await state(page);
    took = Date.now() - t0;
    if (s.tip && s.over) break;
  }
  say(!s.veil && s.tip && s.over && took < 1600, what + ", there is no opening and the map answers at once", took + " ms, " + JSON.stringify(s));
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await page.close();
}

await browser.close();
console.log(bad ? bad + " FAILED" : "passed");
process.exit(bad ? 1 : 0);
