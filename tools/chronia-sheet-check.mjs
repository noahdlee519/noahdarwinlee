// Checks CHRONIA's sheet pages (the pages printed "below the map": the band at their top, and the sheet under it).
// Serve the repository root first (python3 -m http.server 8123), then:
// node tools/chronia-sheet-check.mjs [base URL] [name of one check]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = (process.argv[2] || "http://localhost:8123/chronia/").replace(/\/?$/, "/");
const only = process.argv[3];
const SIZES = [
  ["desktop", { viewport: { width: 1280, height: 900 } }],
  ["iPhone SE", { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]
];
const FAQ_IDS = ["dates", "jump", "uchronia", "control", "signs", "flat", "language", "sources", "accuracy", "report", "notes", "video", "premium", "signin", "reuse"];

const browser = await chromium.launch();
let bad = 0;
const say = (ok, what, detail) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || !detail ? "" : ": " + detail)); };

// Opens a page at one size and gathers its errors. Each page's Content-Security-Policy keeps Google's AdSense tag from
// loading, on purpose, and the browser reports that as an error; it is the one error let through.
const open = async (path, options) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/googlesyndication/.test(m.text() + " " + (m.location().url || ""))) errors.push(m.text()); });
  await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base + path, { waitUntil: "load" });
  return { context, page, errors };
};

// What every sheet page has when arrived at directly: the band with its way back to the atlas, a roller that stays at
// the top of the window, and no sideways scroll.
const band = async (page, name) => {
  const up = await page.evaluate(() => { const a = document.querySelector(".sh-band .sh-up"); return a ? a.href : null; });
  say(up !== null && new URL(up).pathname === new URL(base).pathname, name + ": .sh-band .sh-up leads to the atlas", "its href is " + up);
  say(await page.evaluate(() => !!document.querySelector(".sh-band + main.sh-sheet")), name + ": main.sh-sheet follows the band");
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(150);
  const top = await page.evaluate(() => { const r = document.querySelector(".sh-roller"); return r && window.scrollY > 0 ? r.getBoundingClientRect().top : null; });
  say(top !== null && Math.abs(top) <= 2, name + ": the roller stays at the top after scrolling 1500 px", "its top is at " + top);
  const wide = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  say(wide[0] <= wide[1], name + ": no sideways scroll", wide[0] + " px of page in a window of " + wide[1]);
};

const CHECKS = {
  "faq direct": async () => {
    for (const [size, options] of SIZES) {
      const { context, page, errors } = await open("faq/?lang=en", options);
      const name = "faq, " + size;
      await band(page, name);
      // The answers are in the page as it is served (search engines read them), each under its own address.
      const html = await (await context.request.get(base + "faq/")).text();
      const served = FAQ_IDS.filter((id) => new RegExp('id="' + id + '"[^>]*>\\s*<h2[^>]*>[^<]+</h2>\\s*<p>\\s*\\S').test(html));
      say(served.length === 15, name + ": all 15 answers are in the HTML", "found " + served.length + ": " + served.join(", "));
      const shown = await page.evaluate((ids) => ids.filter((id) => { const p = document.querySelector("#" + id + " p"); return p && p.textContent.trim().length > 60 && p.getBoundingClientRect().height > 0; }), FAQ_IDS);
      say(shown.length === 15, name + ": all 15 answers are shown", "shown: " + shown.join(", "));
      const linked = await page.evaluate((ids) => ids.filter((id) => document.querySelector('.sh-margin a[href="#' + id + '"]')), FAQ_IDS);
      say(linked.length === 15, name + ": the margin lists all 15 questions", "listed: " + linked.join(", "));
      say(errors.length === 0, name + ": no console errors", errors.join(" | "));
      await context.close();
    }
  }
};

for (const [name, run] of Object.entries(CHECKS)) {
  if (only && only !== name) continue;
  console.log("== " + name);
  await run();
}
await browser.close();
console.log(bad ? bad + " failed" : "all passed");
process.exit(bad ? 1 : 0);
