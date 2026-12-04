// The information panel's list of keys: each key's explanation is at most one line in English (Noah, 4 December 2026),
// at a desktop window's width and at a phone's.
// Run: node tools/chronia-keys-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let fails = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : "  " + JSON.stringify(got))); };
const browser = await chromium.launch();
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-lang", "en"); } catch (e) {} });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.click("#about-btn");
  await page.waitForSelector(".ch-keys dd", { state: "visible" });
  const rows = await page.evaluate(() => [...document.querySelectorAll(".ch-keys dd")].map((dd) => {
    const r = document.createRange(); r.selectNodeContents(dd);
    const tops = [...new Set([...r.getClientRects()].map((q) => Math.round(q.top)))];
    return { text: dd.textContent.trim(), lines: tops.length };
  }));
  say(rows.length >= 10, w + " wide: the keys are listed", rows.length);
  const long = rows.filter((x) => x.lines !== 1);
  say(long.length === 0, w + " wide: every key's explanation is one line", long);
  say(errors.length === 0, w + " wide: no page errors", errors);
  await ctx.close();
}
await browser.close();
console.log(fails ? fails + " of " + n + " checks FAILED" : "all " + n + " checks passed");
process.exit(fails ? 1 : 0);
