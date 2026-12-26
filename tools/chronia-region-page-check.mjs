// CHRONIA: a region has a page of its own. Noah, 26 December 2026, with a picture of West Germany's card ("You clicked on
// Baden-Württemberg within West Germany." and, under it, the underlined "Write about Baden-Württemberg in 1983"): "when
// you write about a state or region though, after clicking on the underlined part here, for example, it should make a
// new page for the blurb with a back button to get back to the blurb about the country. that new page should have a
// blurb and pictures, just like if you searched for the state/region from the search bar originally". Until then the
// region's note was written inside the country's card, under the country's pictures.
//   node tools/chronia-region-page-check.mjs [URL]     (default http://localhost:8123/chronia/)
// Wikipedia, Commons, and the note writer are stubbed.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || process.env.CHRONIA_URL || "http://localhost:8123/chronia/";
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": got " + JSON.stringify(got))); };

const up = (name, w) => "https://upload.wikimedia.org/wikipedia/commons/" + (w ? "thumb/" : "") + "a/ab/" + encodeURIComponent(name.replace(/ /g, "_")) + (w ? "/" + w + "px-" + encodeURIComponent(name.replace(/ /g, "_")) : "");
// Baden-Württemberg's article is near Stuttgart; the other "Baden" is a town in Austria, and must not be taken for it.
const PAGES = {
  "Baden-Württemberg": { lead: "Stuttgart Schlossplatz 2015.jpg", lat: 48.54, lon: 9.04 },
  "West Germany": { lead: "Bonn Bundeshaus 1983.jpg", lat: 50.73, lon: 7.1 },
};
const summary = (title) => { const p = PAGES[title]; if (!p) return null; return { type: "standard", title, extract: title + " in the stub.", coordinates: { lat: p.lat, lon: p.lon }, content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title) } },
  thumbnail: { source: up(p.lead, 320), width: 320, height: 213 }, originalimage: { source: up(p.lead), width: 3000, height: 2000 } }; };
const PLATE = '<svg xmlns="http://www.w3.org/2000/svg" width="330" height="220"><rect width="330" height="220" fill="#d9c7a0"/></svg>';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1300, height: 850 } });
await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
const asked = [], notes = [];
await ctx.route(/wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality/, (r) => r.fulfill({ status: 404, body: "" }));
await ctx.route(/supabase\.co/, (r) => {
  const req = r.request(), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (/chronia-blurb/.test(req.url()) && req.method() === "POST") {
    const q = JSON.parse(req.postData() || "{}");
    if (q.peek) return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: "{}" });
    notes.push(q.kind + ":" + q.name);
    return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ text: "A note on " + q.name + " in " + q.year + (q.country ? ", in " + q.country : "") + "." }) });
  }
  return r.fulfill({ status: 204, headers: cors });
});
await ctx.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", body: PLATE }));
await ctx.route(/commons\.wikimedia\.org/, (r) => { asked.push("commons:" + (new URL(r.request().url()).searchParams.get("gsrsearch") || "").slice(0, 60)); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }); });
await ctx.route(/wikipedia\.org/, (r) => {
  const u = new URL(r.request().url()), json = (o) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
  const sum = /\/api\/rest_v1\/page\/summary\/(.+)$/.exec(u.pathname);
  if (sum) { const t = decodeURIComponent(sum[1]).replace(/_/g, " "); asked.push("summary:" + t); const s = summary(t); return s ? json(s) : r.fulfill({ status: 404, body: "" }); }
  const q = u.searchParams;
  if (q.get("list") === "prefixsearch") return json({ query: { prefixsearch: [] } });
  if (q.get("prop") === "images") { asked.push("images:" + (q.get("titles") || "").split("|")[0]); return json({ query: { pages: {} } }); }
  if (q.get("prop") === "imageinfo") {
    const pages = {}; (q.get("titles") || "").split("|").forEach((t, i) => { const nm = t.replace(/^File:/, ""); pages[-(i + 1)] = { title: t, imageinfo: [{ width: 3000, height: 2000, mime: "image/jpeg", url: up(nm), thumburl: up(nm, 330), extmetadata: { DateTimeOriginal: { value: (/\d{4}/.exec(nm) || ["2015"])[0] } } }] }; });
    return json({ query: { pages } });
  }
  return json({});
});
const page = await ctx.newPage(), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.getByText("Skip the tour").click({ timeout: 3000 }).catch(() => {});

const snap = () => page.evaluate(() => {
  const vis = (id) => { const el = document.getElementById(id); return !!el && !el.hidden && el.getClientRects().length > 0; };
  const txt = (id) => { const el = document.getElementById(id); return el ? el.textContent : null; };
  return { open: !document.getElementById("card").hidden, kind: txt("card-kind"), name: txt("card-name"), back: vis("card-back") ? txt("card-back") .trim(): null, div: vis("card-div") ? txt("card-div") : null,
    offer: vis("card-divnote") ? (document.querySelector("#card-divnote button") || {}).textContent || "" : null, inline: vis("divnote-text") ? txt("divnote-text") : null,
    facts: txt("card-facts"), text: txt("wiki-text"), fig: vis("wiki-fig"), img: decodeURIComponent((document.getElementById("wiki-img").getAttribute("src") || "").split("/").pop()), follow: vis("card-follow"), scroll: document.getElementById("card").scrollTop };
});
const until = async (ok, ms = 8000) => { let s; for (let t = 0; t < ms; t += 250) { s = await snap(); if (ok(s)) return s; await page.waitForTimeout(250); } return s; };

// West Germany on 1 July 1983, clicked in the Black Forest, with the divisions' layer on.
await page.evaluate(() => { const c = window.__chronia; c.setYear("1983-07-01"); });
await page.waitForFunction(() => window.__chronia.ready(), null, { timeout: 60000 });
await page.evaluate(() => { const b = document.querySelector('input[data-layer="subdivisions"]'); if (b && !b.checked) b.click(); window.__chronia.setView(8.5, 48.3, 9); });
await page.waitForTimeout(1500);
const pt = await page.evaluate(() => window.__chronia.project(8.5, 48.3));
await page.mouse.click(pt[0], pt[1]);
let s = await until((x) => x.open && x.offer);
say(s.open && s.name === "West Germany" && /Baden-Württemberg within West Germany/.test(s.div || ""), "a click in the Black Forest in 1983 opens West Germany's card, naming Baden-Württemberg", s);
say(s.offer === "Write about Baden-Württemberg in 1983" && s.back === null, "with the underlined offer to write about it, and no back button on a country's card", s);
const country = await until((x) => /A note on West Germany/.test(x.text || "") && x.fig);
say(/A note on West Germany in 1983/.test(country.text || "") && /Bonn_Bundeshaus/.test(country.img), "the country's own note and picture below", country);

await page.evaluate(() => { document.getElementById("card").scrollTop = 200; });
await page.click("#card-divnote button", { timeout: 3000 }).catch(() => {});
s = await until((x) => x.name === "Baden-Württemberg" && /A note on Baden/.test(x.text || "") && x.fig && /Stuttgart/.test(x.img));
if (process.env.REGION_SHOT) await page.locator("#card").screenshot({ path: process.env.REGION_SHOT });
say(s.open && s.name === "Baden-Württemberg" && s.kind === "Region", "the offer opens a page of the region's own: its name as the title, and what it is", s);
say(s.text === "A note on Baden-Württemberg in 1983, in West Germany.", "with its note as the page's text", s.text);
say(s.fig && /Stuttgart_Schlossplatz/.test(s.img), "and its own picture, from its own article", s.img);
say(s.back === "Back to West Germany", "a back button names the country", s.back);
say(s.div === null && s.offer === null && s.inline === null, "the note is not also written inside the country's card", s);
say(/West Germany/.test(s.facts || "") && !s.follow, "the page says which state the region is in", s.facts);
say(s.scroll === 0, "and opens at its top", s.scroll);
say(asked.includes("summary:Baden-Württemberg") && asked.some((a) => /^commons:incategory:"1983 in Baden-Württemberg/.test(a)), "its pictures are looked for under its own name (Commons' shelves for 1983 in Baden-Württemberg)", asked.filter((a) => /Baden/.test(a)));

await page.click("#card-back", { timeout: 3000 }).catch(() => {});
s = await until((x) => x.name === "West Germany" && /A note on West Germany/.test(x.text || "") && x.fig && /Bonn/.test(x.img));
say(s.name === "West Germany" && s.back === null && /Baden-Württemberg within West Germany/.test(s.div || "") && /A note on West Germany in 1983/.test(s.text || "") && /Bonn_Bundeshaus/.test(s.img), "the back button returns to the country's card as it was: its note, its picture, and the region named", s);
say(notes.filter((x) => x === "state:West Germany").length === 1, "without the country's note being written a second time", notes);

// From the search bar the region opens on the same page.
await page.evaluate(() => document.getElementById("card-close").click());
let hits = [];
for (let i = 0; i < 40 && !hits.some((h) => /^Region: Baden-Württemberg/.test(h)); i++) { hits = await page.evaluate(() => window.__chronia.search("Baden-W")); await page.waitForTimeout(250); }
for (let i = 0; i <= hits.findIndex((h) => /^Region: Baden-Württemberg/.test(h)); i++) await page.keyboard.press("ArrowDown");
await page.keyboard.press("Enter");
s = await until((x) => x.open && x.name === "Baden-Württemberg" && /A note on Baden/.test(x.text || "") && x.fig && /Stuttgart/.test(x.img));
say(hits.some((h) => /^Region: Baden-Württemberg/.test(h)) && s.name === "Baden-Württemberg" && s.kind === "Region" && s.back === "Back to West Germany" && /Stuttgart/.test(s.img), "found from the search bar, the region opens on the same page, with the same back button", { hits: hits.slice(0, 3), s });
await page.click("#card-back", { timeout: 3000 }).catch(() => {});
s = await until((x) => x.name === "West Germany");
say(s.name === "West Germany" && s.back === null, "from which the back button opens the country's card", s);

// Another state's card, or closing, leaves the region's page behind.
await page.click("#card-divnote button", { timeout: 3000 }).catch(() => {});
await until((x) => x.name === "Baden-Württemberg");
await page.evaluate(() => window.__chronia.selectName("France"));
s = await until((x) => x.name === "France");
say(s.name === "France" && s.back === null, "another state's card has no back button", s);
say(errors.length === 0, "no page errors", errors.slice(0, 3));
await browser.close();
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
