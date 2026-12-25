// CHRONIA: hovering a button beside the date underlines the part of the date it moves (the year, the month, or the day),
// in whatever order and words the language writes the date. Noah, 25 December 2026, with a picture of "July 18, 2018"
// and the "Forward a month (9)" tip: "forward and back a month dont underline the month in the display". The underline
// had been worked out by reading the English date of November 2026 ("18 July 2018"); the date has since been written
// month first, and other languages never matched.
//   node tools/chronia-date-mark-check.mjs [URL]     (default http://localhost:8123/chronia/)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || process.env.CHRONIA_URL || "http://localhost:8123/chronia/";
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": got " + JSON.stringify(got))); };
const browser = await chromium.launch();

// The date's field and its underlined copy while `button` is hovered, in language `lang`, on `date`, at a window `width` wide.
async function marks(lang, date, width, buttons) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, locale: "en-US" });
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
  await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality|supabase/, (r) => r.fulfill({ status: 404, body: "" }));
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "?lang=" + lang, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.getByText("Skip the tour").click({ timeout: 1500 }).catch(() => {});
  await page.evaluate((d) => window.__chronia.setYear(d), date);
  await page.waitForFunction(() => window.__chronia.ready(), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const out = { errors };
  for (const b of buttons) {
    await page.mouse.move(5, 400);
    await page.hover("#" + b);
    await page.waitForTimeout(150);
    out[b] = await page.evaluate(() => { const m = document.getElementById("year-mark"), u = m.querySelector("u"); return { field: document.getElementById("year-input").value, on: m.classList.contains("is-on"), html: m.innerHTML, text: m.textContent, u: u ? u.textContent : null }; });
  }
  await ctx.close();
  return out;
}
const sameText = (r) => Object.keys(r).filter((k) => k !== "errors").every((k) => r[k].on && r[k].text === r[k].field);

let r = await marks("en", "2018-07-18", 1300, ["month-up", "month-down", "day-up", "year-up"]);
say(r["month-up"].field === "July 18, 2018", "the date reads July 18, 2018", r["month-up"].field);
say(r["month-up"].on && r["month-up"].u === "July", "Forward a month underlines July", r["month-up"]);
say(r["month-down"].on && r["month-down"].u === "July", "Back a month underlines July", r["month-down"]);
say(r["day-up"].on && r["day-up"].u === "18", "Forward a day underlines 18", r["day-up"]);
say(r["year-up"].on && r["year-up"].u === "2018", "Forward a year underlines 2018", r["year-up"]);
say(sameText(r), "and the underlined copy reads exactly as the field does, so the line sits under the right letters", r);
say(r.errors.length === 0, "no page errors", r.errors);

r = await marks("en", "2018-09-23", 360, ["month-up", "day-up"]);
say(/^Sep 23,? 2018$/.test(r["month-up"].field), "on a narrow phone the month is cut to three letters", r["month-up"].field);
say(r["month-up"].on && r["month-up"].u === "Sep" && r["day-up"].u === "23" && sameText(r), "and the cut month is the one underlined", r);

r = await marks("de", "2018-07-18", 1300, ["month-up", "day-up", "year-up"]);
say(r["month-up"].field === "18. Juli 2018" && r["month-up"].u === "Juli" && r["day-up"].u === "18" && r["year-up"].u === "2018" && sameText(r), "in German (18. Juli 2018) the month, the day, and the year are each underlined", r);

r = await marks("ja", "2018-07-07", 1300, ["month-up", "day-up", "year-up"]);
say(r["month-up"].html === "2018年<u>7</u>月7日" && r["day-up"].html === "2018年7月<u>7</u>日" && r["year-up"].u === "2018" && sameText(r), "in Japanese (2018年7月7日) the month's 7 and the day's 7 are told apart", r);

r = await marks("en", "0800-07-01", 1300, ["year-up"]);
say(r["year-up"].on && /AD 800/.test(r["year-up"].u || "") && sameText(r), "a year under 1000 is underlined with its era", r);

await browser.close();
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
