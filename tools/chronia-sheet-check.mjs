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
// the top of the window, and no sideways scroll. The band's coast runs past the right edge of its drawing (so there is
// never bare sea at the window's right), its graduated border has no second line over it, and the north point on the
// foot's brass button is the small one, 12 by 15 px.
const band = async (page, name) => {
  const up = await page.evaluate(() => { const a = document.querySelector(".sh-band .sh-up"); return a ? a.href : null; });
  say(up !== null && new URL(up).pathname === new URL(base).pathname, name + ": .sh-band .sh-up leads to the atlas", "its href is " + up);
  say(await page.evaluate(() => !!document.querySelector(".sh-band + main.sh-sheet")), name + ": main.sh-sheet follows the band");
  const bare = await page.evaluate(() => Array.from(document.querySelectorAll('.sh-band a, .sh-end a')).map((a) => a.getAttribute("href")).filter((h) => /^\/(?!\/)/.test(h)));
  say(bare.length === 0, name + ": the band's and the foot's links are relative", bare.join(", "));
  const coast = await page.evaluate(() => { const p = document.querySelector(".sh-foot svg path"); if (!p) return null; const b = p.getBBox(); return [b.x + b.width, p.ownerSVGElement.viewBox.baseVal.width]; });
  say(coast !== null && coast[0] >= coast[1] + 20, name + ": the coast runs past the right edge of the band", coast && "it ends at " + coast[0] + " of " + coast[1]);
  const over = await page.evaluate(() => { const f = document.querySelector(".sh-foot"); return f ? getComputedStyle(f, "::after").boxShadow : null; });
  say(over === "none", name + ": no second line over the graduated border", "its box-shadow is " + over);
  const north = await page.evaluate(() => { const v = document.querySelector(".sh-end .sh-btn svg"); if (!v) return null; const r = v.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  say(north !== null && north[0] === 12 && north[1] === 15, name + ": the foot button's north point is 12 by 15 px", "it is " + north);
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(150);
  // A short page (Team, on a desktop) cannot scroll past the foot of the map; its roller is then as far up as it goes.
  const top = await page.evaluate(() => { const r = document.querySelector(".sh-roller"), f = document.querySelector(".sh-foot"); return r && f ? r.getBoundingClientRect().top - Math.max(0, f.offsetHeight - window.scrollY) : null; });
  say(top !== null && Math.abs(top) <= 2, name + ": the roller stays at the top after scrolling 1500 px", "it is " + top + " px from there");
  const wide = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  say(wide[0] <= wide[1], name + ": no sideways scroll", wide[0] + " px of page in a window of " + wide[1]);
  await page.evaluate(() => window.scrollTo(0, 0));
};

// The five other pages: the addresses inside each that are linked from elsewhere, and how many numbered sections the
// three long ones have (each listed in the margin).
const PAGES = [
  ["team", { ids: [] }],
  ["moreinfo", { ids: ["short", "strip", "borders", "signs", "capitals", "cities", "divisions", "control", "geography", "notes", "rules", "limits", "licences"], sections: 13 }],
  ["privacy", { ids: ["comments", "uchronia"], sections: 17 }],
  ["terms", { ids: ["use", "premium", "comments", "uchronia"], sections: 16 }],
  ["premium", { ids: ["pm-buy", "pm-have", "pm-go", "pm-note"] }]
];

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
  },
  "pages direct": async () => {
    for (const [path, want] of PAGES) {
      for (const [size, options] of SIZES) {
        const { context, page, errors } = await open(path + "/?lang=en", options);
        const name = path + ", " + size;
        await band(page, name);
        const missing = await page.evaluate((ids) => ids.filter((id) => !document.getElementById(id)), want.ids);
        say(missing.length === 0, name + ": keeps its addresses (" + (want.ids.join(", ") || "none") + ")", "missing: " + missing.join(", "));
        say(await page.evaluate(() => !document.querySelector('.cp-sheet, .cp-top, .cp-foot, link[href$="page.css"]')), name + ": nothing of the old card is left");
        if (want.sections) {
          // Each numbered section has its heading, with its number before it, and its line in the margin.
          const got = await page.evaluate(() => {
            const heads = Array.from(document.querySelectorAll(".sh-text section[id] > h2.sh-h2")).map((h) => [h.parentNode.id, (h.querySelector(".sh-n") || {}).textContent]);
            return { heads, unlisted: heads.filter(([id]) => !document.querySelector('.sh-margin a[href="#' + id + '"]')).map(([id]) => id), listed: document.querySelectorAll(".sh-margin a").length };
          });
          say(got.heads.length === want.sections && got.heads.every(([, n], i) => n === String(i + 1)), name + ": its " + want.sections + " sections are numbered in order", "found " + got.heads.map(([, n]) => n).join(", "));
          say(got.listed === want.sections && got.unlisted.length === 0, name + ": the margin lists every section", got.listed + " listed; unlisted: " + got.unlisted.join(", "));
          say(await page.evaluate(() => /binding|reference/.test(document.body.getAttribute("data-english-only") || "")), name + ": is kept in English (data-english-only)");
        }
        if (path === "team") {
          const mail = await page.evaluate(() => Array.from(document.querySelectorAll('.sh-sheet a[href^="mailto:"]')).map((a) => a.textContent));
          say(mail.length === 3, name + ": three people, each with an address", mail.join(", "));
        }
        if (path === "premium") {
          // Signed out (no session in this browser), the button reads the same as for anyone and leads to the atlas's sign-in.
          const go = await page.evaluate(() => { const a = document.getElementById("pm-go"); return a ? [a.textContent, a.getAttribute("href"), a.getBoundingClientRect().height, a.classList.contains("sh-btn")] : null; });
          say(go !== null && go[0] === "Get Premium for $10" && go[1] === "../?signin=premium" && go[2] >= 48 && go[3], name + ": #pm-go is the brass button, reading \"Get Premium for $10\" and leading to the sign-in", JSON.stringify(go));
          say(await page.evaluate(() => { const n = document.getElementById("pm-note"); return !!n && n.getAttribute("role") === "status" && !document.getElementById("pm-buy").hidden && document.getElementById("pm-have").hidden; }), name + ": #pm-note is there, the price is shown, and the owner's line is not");
        }
        say(errors.length === 0, name + ": no console errors", errors.join(" | "));
        await context.close();
      }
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
