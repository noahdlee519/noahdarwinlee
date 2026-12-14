// Checks the three questions an investigation suggests after each answer: node tools/chronia-investigate-next-check.mjs [base URL]
// Serve the built site first (node tools/build-chronia-site.mjs, then python3 -m http.server 8731 in chronia-site).
// chronia-investigate is stood in for here, so nothing is asked of the model and none of the day's investigations is used.
// Under each answer: three buttons headed "You might ask next"; pressing one asks it as the reader's question; a new answer
// brings its own three; a failed question brings the last three back; they are kept with the answer for a reopened
// investigation; and an investigation's last answer has none.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8731/";
const browser = await chromium.launch();
const sizes = { desk: { width: 1280, height: 860 }, phone: { width: 390, height: 780 } };
const fail = []; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail.push(m); };
for (const [name, vp] of Object.entries(sizes)) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: name === "phone", isMobile: name === "phone" });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
  let asks = 0, lastQ = "", failNext = false;
  await page.route("**/functions/v1/chronia-investigate", async (route) => {
    const b = JSON.parse(route.request().postData() || "{}");
    const h = { "access-control-allow-origin": "*", "content-type": "application/json" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...h, "access-control-allow-headers": "*", "access-control-allow-methods": "POST" } });
    if (b.action === "status") return route.fulfill({ status: 200, headers: h, body: JSON.stringify({ left: 5, cap: 5, premium: false, spent: false, ready: true, search: true }) });
    asks++; lastQ = b.question;
    if (failNext) { failNext = false; return route.fulfill({ status: 502, headers: h, body: JSON.stringify({ error: "upstream" }) }); }
    const left = asks >= 4 ? 0 : 12 - asks;
    const next = left > 0 ? ["Who commanded the Allied armies in Paris in " + asks + "?", "What became of Napoleon after Waterloo, and where was he sent by the British government?", "How did Parisians live under the occupation?"] : [];
    return route.fulfill({ status: 200, headers: h, body: JSON.stringify({ id: "00000000-0000-4000-8000-000000000001", ticket: "a".repeat(48), answer: "Answer " + asks + ". In July 1815 Paris was occupied by the Allied armies after Waterloo.\n\nLouis XVIII returned on 8 July.", sources: [{ url: "https://example.org/paris", title: "Paris in 1815" }], next, left: 4, turns_left: left }) });
  });
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.evaluate(() => { window.__chronia.setYear("July 15, 1815"); window.__chronia.setView(2.35, 48.86, 30); });
  await page.waitForTimeout(1500);
  // open the point menu with the keyboard, then "Just this spot"
  await page.focus("#globe"); await page.keyboard.press("Shift+F10"); await page.waitForTimeout(400);
  await page.locator("#pin-menu button", { hasText: "Investigate this location" }).click(); await page.waitForTimeout(300);
  await page.click("#box-spot"); await page.waitForTimeout(400);
  await page.click("#inv-send");
  await page.waitForSelector(".ch-inv-next .ch-inv-ask");
  let n = await page.locator(".ch-inv-ask").count();
  ok(n === 3, name + ": three questions under the first answer (" + n + ")");
  ok((await page.locator(".ch-inv-next p").textContent()) === "You might ask next", name + ": headed 'You might ask next'");
  const second = await page.locator(".ch-inv-ask").nth(1).textContent();
  await page.locator(".ch-inv-ask").nth(1).click();
  await page.waitForFunction(() => document.querySelectorAll(".ch-inv-msg.is-ai").length === 2);
  ok(lastQ === second, name + ": pressing one asks it");
  ok((await page.locator(".ch-inv-msg.is-me").last().textContent()) === second, name + ": and shows it as the reader's question");
  ok((await page.locator(".ch-inv-next").count()) === 1 && (await page.locator(".ch-inv-ask").first().textContent()).includes(" in 2?"), name + ": the new answer has its own three, and the old ones are gone");
  ok((await page.evaluate(() => document.querySelector("#inv-log").lastElementChild.className)) === "ch-inv-next", name + ": they sit under the latest answer");
  // a failure brings the last three back
  failNext = true;
  await page.fill("#inv-q", "And then?"); await page.click("#inv-send");
  await page.waitForFunction(() => /could not answer/.test(document.querySelector("#inv-log").textContent));
  ok((await page.locator(".ch-inv-ask").count()) === 3, name + ": a failed question brings the three back");
  // reopen from storage
  await page.click("#inv-close");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("chronia-investigations"))[0].msgs.slice(-1)[0].next.length);
  ok(saved === 3, name + ": the three are kept with the answer");
  await page.evaluate(() => { document.querySelector("#globe").focus(); });
  await page.keyboard.press("Shift+F10"); await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelector("#pin-recent").open = true; }); await page.locator("#pin-recent .ch-recent-item").first().click(); await page.waitForTimeout(600);
  ok((await page.locator(".ch-inv-ask").count()) === 3, name + ": a reopened investigation shows them");
  // the last answer (no questions left) has none
  await page.locator(".ch-inv-ask").first().click();
  await page.waitForFunction(() => document.querySelectorAll(".ch-inv-msg.is-ai").length === 3);
  ok((await page.locator(".ch-inv-next").count()) === 0, name + ": the investigation's last answer has none");
  ok(errs.length === 0, name + ": no page errors " + errs.join(" | "));
  await ctx.close();
}
await browser.close();
console.log(fail.length ? fail.length + " FAILED" : "all passed");
process.exit(fail.length ? 1 : 0);
