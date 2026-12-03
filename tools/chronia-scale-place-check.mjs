// The scale bars sit on the bottom line of the lowest tab at the map's bottom right, to its left: beside Changes, or,
// when Zones of control is on and the Wars tab stands under Changes, beside Wars. Where the key leaves no room on that
// line (a narrow phone), they go above the topmost tab, never over one.
// Run: node tools/chronia-scale-place-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let fails = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : "  " + JSON.stringify(got))); };
const browser = await chromium.launch();

async function open(w, h, zoom) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.evaluate((zoom) => { const c = window.__chronia; c.setFlat(true); c.setYear(1943); c.setView(15, 48, zoom); }, zoom);
  await page.waitForTimeout(2500);
  return { ctx, page, errors };
}
const control = (page, on) => page.evaluate((on) => { const i = document.querySelector('input[data-layer="control"]'); if (i.checked !== on) i.click(); }, on);
// Wake the scale and read where everything stands.
async function read(page) {
  await page.evaluate(() => window.__chronia.scale(true));
  await page.waitForTimeout(350);
  return page.evaluate(() => {
    const r = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return b.width && b.height ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null; };
    return { on: document.getElementById("scale").classList.contains("is-on"), scale: r("scale"), changes: r("changes"), wars: r("wars"), key: r("key"),
      gap: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ch-gap")) || 10 };
  });
}
const near = (a, b) => Math.abs(a - b) <= 1.5;
const apart = (a, b) => !a || !b || a.r <= b.l + 0.5 || b.r <= a.l + 0.5 || a.b <= b.t + 0.5 || b.b <= a.t + 0.5;

// A desktop window: room beside the tabs.
{
  const { ctx, page, errors } = await open(1280, 800, 4);
  let s = await read(page);
  say(s.on && s.scale && s.changes && !s.wars, "with Zones of control off, the scale shows and there is no Wars tab", s);
  say(near(s.scale.r, s.changes.l - s.gap) && near(s.scale.b, s.changes.b), "and the scale is on Changes' bottom line, to its left", s);
  await control(page, true);
  await page.waitForFunction(() => !document.getElementById("wars").hidden, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  s = await read(page);
  say(!!s.wars && s.wars.t >= s.changes.b - 0.5, "with Zones of control on, the Wars tab stands under Changes", s);
  say(near(s.scale.r, s.wars.l - s.gap) && near(s.scale.b, s.wars.b), "and the scale is on the Wars tab's bottom line, to its left", s);
  say(apart(s.scale, s.changes) && apart(s.scale, s.wars) && apart(s.scale, s.key), "over neither tab nor the key", s);
  // The move does not wait for the map to move again: the layer's own switch re-places a scale that is showing.
  await control(page, false);
  await page.waitForFunction(() => document.getElementById("wars").hidden, null, { timeout: 20000 });
  let now = await page.evaluate(() => { const b = document.getElementById("scale").getBoundingClientRect(), c = document.getElementById("changes").getBoundingClientRect(); return { on: document.getElementById("scale").classList.contains("is-on"), sb: b.bottom, cb: c.bottom }; });
  say(!now.on || near(now.sb, now.cb), "turning the layer off puts a showing scale back beside Changes at once", now);
  await control(page, true);
  await page.waitForFunction(() => !document.getElementById("wars").hidden, null, { timeout: 20000 });
  now = await page.evaluate(() => { const b = document.getElementById("scale").getBoundingClientRect(), c = document.getElementById("wars").getBoundingClientRect(); return { on: document.getElementById("scale").classList.contains("is-on"), sb: b.bottom, cb: c.bottom }; });
  say(now.on && near(now.sb, now.cb), "and turning it on moves a showing scale beside Wars at once", now);
  say(errors.length === 0, "no page errors (desktop)", errors);
  await ctx.close();
}

// A narrow phone: the key takes the line, so the scale goes above the topmost tab.
{
  const { ctx, page, errors } = await open(375, 667, 9);
  let s = await read(page);
  say(s.on && apart(s.scale, s.changes) && apart(s.scale, s.key), "on a phone, Zones of control off: the scale shows, over neither Changes nor the key", s);
  await control(page, true);
  await page.waitForFunction(() => !document.getElementById("wars").hidden, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  s = await read(page);
  say(s.on && !!s.wars, "on a phone, Zones of control on: the scale shows and the Wars tab is there", s);
  say(apart(s.scale, s.changes) && apart(s.scale, s.wars) && apart(s.scale, s.key), "and the scale is over neither tab nor the key", s);
  say(errors.length === 0, "no page errors (phone)", errors);
  await ctx.close();
}

await browser.close();
console.log(fails ? fails + " of " + n + " checks FAILED" : "all " + n + " checks passed");
process.exit(fails ? 1 : 0);
