// Lists, for each of CHRONIA's own pages that uses page-lang.js, the texts that lang/pages-<code>.js lacks.
// It loads each page in English, collects its text units as page-lang.js does (CH_PAGE_UNITS, with runs of spaces made
// one), its aria-labels and alts, and its title and description, and looks each one up in the 13 tables. On a page kept
// in English (data-english-only) only what stands around the text is asked for: the band, the heading, the foot, the
// colophon, the labels of the band, the foot, and the margin, the title, and the description. Names, addresses, the
// price, and the word "Premium" stay as they are in every language and are not asked for. It also lists the keys no
// page uses any more (some are used by pages outside this list, such as reports/ and comments/).
// Serve the repository root first (python3 -m http.server 8123), then:
// node tools/chronia-page-lang-check.mjs [base URL]
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = process.argv[2] || "http://localhost:8123/chronia/";
const PAGES = ["faq/", "team/", "premium/", "moreinfo/", "privacy/", "terms/", "index/"];
const CODES = ["es", "fr", "de", "nl", "it", "pt", "cs", "pl", "tr", "ru", "zh", "ja", "ko"];
// Texts only a page's script writes in some states (premium.js through CH_PAGE_T), so not seen on a plain load.
// A page whose own script writes words through CH_PAGE_T as T("…") (the Index's entries): those keys are asked for too.
const SCRIPT_KEYS = { "index/": "../chronia/index/index.js" };
const SCRIPTED = /\{name\}|^Checking|^Opening Stripe|^Premium can't|^Sign in again|^The payment page|^You have|^Thank you|^Get Premium|^Signed in as/;

const tables = {};
for (const c of CODES) {
  const src = readFileSync(new URL("../chronia/lang/pages-" + c + ".js", import.meta.url), "utf8");
  tables[c] = JSON.parse(src.replace(/^\s*window\.CH_PAGE\s*=\s*/, "").replace(/;\s*$/, ""));
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route(/googlesyndication|google-analytics|googletagmanager|\/_vercel\//, (r) => r.abort());
await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
const used = new Set();
let missing = 0;
for (const p of PAGES) {
  await page.goto(base + p + "?lang=en", { waitUntil: "load" });
  await page.waitForTimeout(300);
  const keys = await page.evaluate(() => {
    const norm = (s) => s.replace(/\s+/g, " ").trim();
    const body = document.body, only = body.getAttribute("data-english-only");
    const around = (el) => !only || el.closest(".sh-band, main h1, footer.sh-end, .sh-colophon");
    const labelled = (el) => !only || el.closest(".sh-band, footer.sh-end, nav.sh-margin");
    // Kept as they are in every language: the team's names and addresses, the price, and the button premium.js labels.
    const kept = (el) => !el.closest(".tm-name, .tm-mail, a[href^='mailto:'], .pm-amount, #pm-go");
    const out = window.CH_PAGE_UNITS(body).filter((el) => around(el) && kept(el)).map((el) => norm(el.innerHTML));
    [...body.querySelectorAll("[aria-label], img[alt]")].filter(labelled).forEach((el) => {
      ["aria-label", "alt"].forEach((k) => { const v = el.getAttribute(k); if (v) out.push(norm(v)); });
    });
    out.push(document.title);
    const m = document.querySelector('meta[name="description"]');
    if (m) out.push(m.content);
    if (only) out.push("(note) " + only);
    return [...new Set(out)].filter((k) => /[A-Za-z]/.test(k) && k !== "CHRONIA" && k !== "Premium");
  });
  if (SCRIPT_KEYS[p]) {
    const src = readFileSync(new URL(SCRIPT_KEYS[p], import.meta.url), "utf8");
    for (const m of src.matchAll(/\bT\("((?:[^"\\]|\\.)*)"/g)) { const k = JSON.parse('"' + m[1] + '"'); if (!keys.includes(k)) keys.push(k); }
  }
  keys.forEach((k) => used.add(k));
  for (const c of CODES) {
    const lack = keys.filter((k) => !(k in tables[c]));
    missing += lack.length;
    if (lack.length) console.log("MISSING " + p + " " + c + " (" + lack.length + "): " + lack.map((k) => JSON.stringify(k.length > 70 ? k.slice(0, 70) + "…" : k)).join(", "));
  }
  console.log("checked " + p + ": " + keys.length + " texts");
}
await browser.close();
for (const c of CODES) {
  const dead = Object.keys(tables[c]).filter((k) => !used.has(k) && !SCRIPTED.test(k));
  if (dead.length) console.log("unused in " + c + " (" + dead.length + "): " + dead.map((k) => JSON.stringify(k.length > 50 ? k.slice(0, 50) + "…" : k)).join(", "));
}
console.log(missing ? missing + " missing" : "none missing");
process.exit(missing ? 1 : 0);
