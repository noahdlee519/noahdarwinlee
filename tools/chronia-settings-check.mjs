// Checks CHRONIA's Settings panel and its text size, the panels' one width, the Wikipedia link's place in the card's
// Sources, and the key's marks for a city and a town (20 December 2026, after a reader's notes of 15 December 2026).
// Serve the built site first (node tools/build-chronia-site.mjs, then python3 -m http.server 8731 in chronia-site), then:
//   node tools/chronia-settings-check.mjs [base URL]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8731/";
const browser = await chromium.launch();
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": " + got)); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

async function open(ctx, query) {
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); if (!localStorage.getItem("chronia-key")) localStorage.setItem("chronia-key", "1"); } catch (e) {} });
  await page.route(/wikipedia\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ title: "Kingdom of France", extract: "An extract.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Kingdom_of_France" } } }) }));
  await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base + (query || "?y=1750-07"), { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  return page;
}
const px = (page, sel, prop) => page.evaluate(([s, p]) => { const el = document.querySelector(s); return el ? parseFloat(getComputedStyle(el)[p]) : NaN; }, [sel, prop]);
// The names on the timeline that lie over one another: pairs on one row whose boxes overlap.
const evClash = (page) => page.evaluate(() => {
  const rows = [[], []];
  document.querySelectorAll("#tl-events .ch-ev").forEach((el) => { const r = el.getBoundingClientRect(); rows[el.classList.contains("ch-ev-row1") ? 1 : 0].push([r.left, r.right, el.firstChild.textContent]); });
  const out = [];
  rows.forEach((row) => { row.sort((a, b) => a[0] - b[0]); for (let i = 1; i < row.length; i++) if (row[i][0] < row[i - 1][1] - 0.5) out.push(row[i - 1][2] + " / " + row[i][2]); });
  return { n: rows[0].length + rows[1].length, clash: out };
});

// 1. The desktop page.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await open(ctx);
  const btn = await page.evaluate(() => { const b = document.getElementById("layers-btn"); return { label: b.getAttribute("aria-label"), text: b.textContent.trim(), tip: b.getAttribute("data-tip") }; });
  say(/Settings/.test(btn.label + " " + btn.text + " " + btn.tip) && !/\bView\b/.test(btn.label + " " + btn.text + " " + btn.tip), "the button is named Settings, not View", JSON.stringify(btn));
  await page.click("#layers-btn");
  await page.waitForTimeout(300);
  say((await page.textContent("#layers-title")).trim() === "Settings", "and so is its panel");
  const sizes = await page.evaluate(() => Array.from(document.querySelectorAll('#text-sizes input[name="text-size"]')).map((i) => [i.value, i.getAttribute("aria-label"), i.checked]));
  say(sizes.length === 4 && sizes[0][2] && sizes.map((s) => s[1]).join(" ") === "Standard Large Larger Largest", "the panel offers four text sizes, Standard chosen", JSON.stringify(sizes));
  // One width for the panels that drop from the top row.
  const widths = {};
  for (const [b, p] of [["#layers-btn", "#layers"], ["#search-btn", "#search"], ["#save-btn", "#save"], ["#report-btn", "#report"], ["#account-btn", "#account"]]) {
    if (!(await page.$(b))) { widths[p] = "no button"; continue; }
    if (await page.evaluate((s) => document.querySelector(s).hidden, p)) { await page.click(b); await page.waitForTimeout(250); }
    widths[p] = Math.round(await px(page, p, "width"));
  }
  await page.keyboard.press("Escape");
  say(Object.values(widths).every((w) => w === 300), "the panels of the top row are all 300 pixels wide", JSON.stringify(widths));
  // A country's card: the Wikipedia link is in Sources, not under the text.
  await page.evaluate(() => window.__chronia.setView(10, 48, 4));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__chronia.selectName("Kingdom of France"));
  await page.waitForTimeout(1500);
  const cardFont = await px(page, "#wiki-text", "fontSize"), cardW = await px(page, "#card", "width"), titleFont = await px(page, "#card-name", "fontSize");
  const face = await page.evaluate(() => {
    const src = document.getElementById("src"), out = [];
    document.querySelectorAll("#card a[href*='wikipedia.org']").forEach((a) => out.push({ inSrc: !!src && src.contains(a), text: a.textContent.trim().slice(0, 60), line: a.closest("p, li, div") ? a.closest("p, li, div").textContent.trim().slice(0, 80) : "" }));
    return { old: !!document.getElementById("wiki-more"), links: out, api: window.__chronia.card() };
  });
  say(!face.old && face.links.length > 0 && face.links.every((l) => l.inSrc), "the card's Wikipedia links are all in its Sources section", JSON.stringify(face.links));
  say(/wikipedia\.org/.test(face.api.href || ""), "and the page still reports the article's address", face.api.href);
  // The line under the turn buttons names the ways a computer has: no twisting of fingers.
  const how = (await page.textContent("#turn-how")).trim();
  say(how === "Or drag with Shift held, or the right button.", "on a computer the turn's line names Shift and the right button only", how);
  // The map's own names and marks at the standard size.
  const mapSizes = () => page.evaluate(() => { const o = {}; window.__chronia.labels().forEach((l) => { if (!o[l.kind] || l.size > o[l.kind]) o[l.kind] = l.size; }); return o; });
  await page.evaluate(() => window.__chronia.card().open && document.getElementById("card-close") && document.getElementById("card-close").click());
  await page.waitForTimeout(1200);
  const map1 = await mapSizes();
  // Larger text.
  if (await page.evaluate(() => document.getElementById("layers").hidden)) await page.click("#layers-btn");
  await page.waitForTimeout(250);
  const before = await evClash(page);
  await page.click('#text-sizes label:nth-child(4)');
  await page.waitForTimeout(900);
  const root = await page.evaluate(() => { const st = getComputedStyle(document.documentElement); const el = document.querySelector(".ch-root") || document.body; const s2 = getComputedStyle(el); return { t: (st.getPropertyValue("--ch-text") || s2.getPropertyValue("--ch-text")).trim(), w: (st.getPropertyValue("--ch-text-w") || s2.getPropertyValue("--ch-text-w")).trim(), stored: localStorage.getItem("chronia-text") }; });
  say(+root.t === 1.5 && near(+root.w, 1.24, 0.001) && +root.stored === 1.5, "Largest sets the text half as large again, and is kept", JSON.stringify(root));
  const f2 = await px(page, "#wiki-text", "fontSize"), w2 = await px(page, "#card", "width"), t2 = await px(page, "#card-name", "fontSize");
  say(near(f2 / cardFont, 1.5, 0.01) && near(t2 / titleFont, 1.5, 0.01), "the card's text and title are half as large again", (f2 / cardFont).toFixed(3) + ", " + (t2 / titleFont).toFixed(3));
  say(near(w2 / cardW, 1.24, 0.02), "and the card a quarter wider", cardW + " to " + w2);
  say(near(await px(page, "#layers", "width"), 372, 1.5), "the panel is 372 pixels wide", await px(page, "#layers", "width"));
  const fit = await page.evaluate(() => { const el = document.getElementById("layers"), r = el.getBoundingClientRect(); return { bottom: r.bottom, h: innerHeight, scrolls: el.scrollHeight > el.clientHeight + 1, over: getComputedStyle(el).overflowY }; });
  say(fit.bottom <= fit.h && (!fit.scrolls || fit.over === "auto"), "it ends within the window, and scrolls if it is too tall", JSON.stringify(fit));
  await page.waitForTimeout(1500);
  const map2 = await mapSizes();
  say(near(map2.capital / map1.capital, 1.5, 0.02) && near(map2.town / map1.town, 1.5, 0.02) && map2.polity > map1.polity * 1.15, "the map's own names are larger too: the capitals' and towns' half as large again, and the largest state's name with them", JSON.stringify(map1) + " to " + JSON.stringify(map2));
  const sample = await page.evaluate(() => { const r = document.querySelector(".ch-key-sample").getBoundingClientRect(); return [r.width, r.height]; });
  say(near(sample[0], 45, 0.6) && near(sample[1], 27, 0.6), "and the key's samples", sample.join(" by "));
  const rows = await page.evaluate(() => { const a = [...document.querySelectorAll("#tl-events .ch-ev-row1")].map((e) => e.getBoundingClientRect().bottom), b = [...document.querySelectorAll("#tl-events .ch-ev:not(.ch-ev-row1)")].map((e) => e.getBoundingClientRect().top); return { upper: Math.max(...a), lower: Math.min(...b) }; });
  say(rows.upper <= rows.lower + 2, "the timeline's two rows of events do not touch", JSON.stringify(rows));
  const after = await evClash(page);
  say(before.clash.length === 0 && after.clash.length === 0 && after.n > 0 && after.n <= before.n, "the timeline's events do not lie over one another at either size (fewer are named at the larger)", before.n + " names, then " + after.n + "; " + after.clash.slice(0, 3).join("; "));
  // The key: a city is a solid dot and a town a ring.
  const key = await page.evaluate(() => { const t = document.querySelector(".ch-key-sample .k-town"); if (!t) return null; const s = getComputedStyle(t); return { fill: s.fill, stroke: s.stroke }; });
  say(key && /none|rgba\(0, 0, 0, 0\)/.test(key.fill) && !/none/.test(key.stroke), "the key shows a town as a ring", JSON.stringify(key));
  // Kept across a reload.
  const again = await open(ctx);
  const kept = await again.evaluate(() => ({ t: (getComputedStyle(document.documentElement).getPropertyValue("--ch-text") || getComputedStyle(document.querySelector(".ch-root") || document.body).getPropertyValue("--ch-text")).trim(), checked: (document.querySelector('#text-sizes input:checked') || {}).value }));
  say(+kept.t === 1.5 && kept.checked === "1.5", "the size is kept when the page is opened again", JSON.stringify(kept));
  const clash2 = await evClash(again);
  say(clash2.clash.length === 0 && clash2.n > 0, "and the timeline's events are placed for it from the start", clash2.clash.slice(0, 3).join("; "));
  // Back to Standard.
  await again.click("#layers-btn");
  await again.waitForTimeout(250);
  await again.click('#text-sizes label:nth-child(1)');
  await again.waitForTimeout(600);
  say(near(await px(again, "#layers", "width"), 300, 1) && (await again.evaluate(() => localStorage.getItem("chronia-text"))) === null, "Standard puts it back, and nothing is kept");
  say(!page.errors.length && !again.errors.length, "no errors on the page", page.errors[0] || again.errors[0]);
  await ctx.close();
}

// 2. A phone, at the largest text: nothing wider than the screen.
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await open(ctx);
  await page.evaluate(() => { localStorage.setItem("chronia-text", "1.5"); });
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById("layers-btn").click());
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const el = document.getElementById("layers"), r = el.getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom, w: innerWidth, h: innerHeight, shown: !el.hidden, doc: document.documentElement.scrollWidth }; });
  say(box.shown && box.left >= -0.5 && box.right <= box.w + 0.5 && box.bottom <= box.h + 0.5 && box.doc <= box.w + 1, "on a phone at the largest text the Settings panel lies within the screen", JSON.stringify(box));
  await page.evaluate(() => document.getElementById("layers-btn").click());
  await page.evaluate(() => window.__chronia.selectName("Kingdom of France"));
  await page.waitForTimeout(1500);
  const how = await page.evaluate(() => document.getElementById("turn-how").textContent.trim());
  say(how === "Or twist two fingers.", "on a phone the turn's line names two fingers only", how);
  const c = await page.evaluate(() => { const r = document.getElementById("card").getBoundingClientRect(); return { left: r.left, right: r.right, w: innerWidth, doc: document.documentElement.scrollWidth }; });
  say(c.left >= -0.5 && c.right <= c.w + 0.5 && c.doc <= c.w + 1, "and so does a country's card", JSON.stringify(c));
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await ctx.close();
}

await browser.close();
console.log(bad ? bad + " FAILED" : "passed");
process.exit(bad ? 1 : 0);
