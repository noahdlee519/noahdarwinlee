// CHRONIA: the card's picture is from the time the map shows (Noah, 23 December 2026: "the image of the
// city/country/state on the blurb should be from that era. Right now it's just the main wikipedia image"; 24 December:
// "yes, build this way"). The card asks Wikipedia for the files of the place's article (and of "History of" and
// "Timeline of" it), reads the date Wikimedia Commons gives for each one's making, and shows the one nearest the map's
// year with its date under it ("Dated 1888"); where none is from the time it keeps the article's own picture and says so
// ("A picture from today"). This check stubs Wikipedia with a few of its own answers of 24 December 2026 (the Congo Free
// State's article, shortened) and counts the requests.
//   node tools/chronia-era-picture-check.mjs [URL]     (default http://localhost:8123/chronia/)
// The choosing itself (dates, tolerance, ranking) is chronia/tools/era-picture.test.mjs, which needs no browser.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || process.env.CHRONIA_URL || "http://localhost:8123/chronia/";
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": got " + JSON.stringify(got))); };

// The API's addresses end like this (seen on the live site, 24 December 2026); the card must not carry it into its link.
const UTM = "?utm_source=en.wikipedia.org&utm_campaign=imageinfo&utm_content=";
const up = (name, w) => "https://upload.wikimedia.org/wikipedia/commons/" + (w ? "thumb/" : "") + "a/ab/" + encodeURIComponent(name.replace(/ /g, "_")) + (w ? "/" + w + "px-" + encodeURIComponent(name.replace(/ /g, "_")) + (/\.svg$/.test(name) ? ".png" : "") : "");
// name, type, width, height, the date as Commons gives it, artist
const CONGO = [
  ["Flag of the Congo Free State.svg", "svg+xml", 900, 600, "2010-03-07", "Moyogo"],
  ["196 Boma. - La revu.jpg", "jpeg", 1429, 1085, "1899 <div style=\"display: none;\">date QS:P571,+1899-00-00T00:00:00Z/9</div>", "Unknown"],
  ["Cartoon depicting Leopold 2 and other emperial powers at Berlin conference 1884.jpg", "jpeg", 3675, 4095, "1884", "François Maréchal"],
  ["Kongovrijstaat.jpg", "jpeg", 499, 511, "1890s", "Unknown"],
  ["Nsala of Wala in the Nsongo District.jpg", "jpeg", 2666, 1513, "1904-05-15", "<a href=\"//commons.wikimedia.org/wiki/Alice_Seeley_Harris\">Alice Seeley Harris</a>"],
  ["Punch congo rubber cartoon.jpg", "jpeg", 864, 1152, "Published on 28 November 1906", "Edward Linley Sambourne"],
  ["StoryoftheCongoFreeState 382.jpg", "jpeg", 1238, 775, "1897", "Henry Wellington Wack"],
  ["État Indépendant du Congo 1888.jpg", "jpeg", 3792, 3240, "1888-03-01", "Institut national de géographie"],
  ["Belgique - Bruxelles - Statue équestre de Léopold II - 01.jpg", "jpeg", 2402, 3603, "Taken in 2014", "Someone"],
  ["Henry Morton Stanley 1.jpg", "jpeg", 911, 1433, "1872", "London Stereoscopic Company"],
  ["Vers l'avenir.ogg", "ogg", 0, 0, "2024-06-06", ""],
];
const OTHER = [
  ["Royal Standard of the King of France.svg", "svg+xml", 900, 600, "2009-05-02", "Sodacan"],
  ["Louis XIV of France.jpg", "jpeg", 1390, 1975, "1701", "Hyacinthe Rigaud"],
  ["PA00078776-Cathédrale Notre-Dame de Reims 5.jpg", "jpeg", 4568, 3426, "2013-04-20 12:33:07", "Someone"],
];
// What Commons' own shelves hold for the Congo Free State in 1890, in the stub: two engravings of that year (two of the
// thirty it gave on 25 December 2026).
const SHELF = [
  ["Yambuya RDC congo 1890.jpg", "jpeg", 2055, 1370, "1890", "Unknown", "Yambuya|Congo Free State in the 1890s|19th-century engravings"],
  ["Huntley & Palmers biscuit tin on a Congo trading steamer, Upper Congo.jpg", "jpeg", 2000, 1428, "1890", "Unknown", "Congo River|Congo Free State in the 1890s"],
];
const infoOf = (f, w) => ({ size: 1, width: f[2], height: f[3], mime: f[1] === "ogg" ? "application/ogg" : "image/" + f[1], url: up(f[0]) + UTM + "original", thumburl: up(f[0], w || 330) + UTM + "thumbnail",
  extmetadata: { DateTimeOriginal: { value: f[4] }, Artist: { value: f[5] }, LicenseShortName: { value: "Public domain" }, ObjectName: { value: f[0].replace(/\.[a-z]+$/, "") }, Categories: { value: f[6] || "" } } });
const setOf = (title) => /Congo/.test(title) ? CONGO : OTHER;
const summary = (title) => { const lead = setOf(title)[0]; return { type: "standard", title, extract: title + " in the stub.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title) } },
  thumbnail: { source: up(lead[0], 320) + UTM.replace("imageinfo", "restbase") + "thumbnail", width: 320, height: 213 }, originalimage: { source: up(lead[0]) + UTM.replace("imageinfo", "restbase") + "original", width: lead[2], height: lead[3] } }; };
// Every picture is a plate of 330 by 282 in the stub (the shape of the map of 1888), so the card can be looked at:
// ERA_SHOT=<file.png> saves a picture of the card with its period picture.
const PLATE = '<svg xmlns="http://www.w3.org/2000/svg" width="330" height="282"><rect width="330" height="282" fill="#d9c7a0"/><path d="M20 200 Q90 60 170 150 T310 90" fill="none" stroke="#6b5334" stroke-width="3"/><rect x="8" y="8" width="314" height="266" fill="none" stroke="#6b5334"/></svg>';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "1"); } catch (e) {} });
const asked = [];
await ctx.route(/wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality/, (r) => r.fulfill({ status: 404, body: "" }));
await ctx.route(/functions\/v1\/|supabase\.co/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
await ctx.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", body: PLATE }));
await ctx.route(/commons\.wikimedia\.org/, (r) => {
  const q = new URL(r.request().url()).searchParams, search = q.get("gsrsearch") || "";
  const shelf = /^incategory:"([^"]*)"/.exec(search);
  asked.push(shelf ? "commons-shelves:" + shelf[1] : "commons-text:" + search);
  const pages = {};
  if (shelf && shelf[1].split("|").includes("1890 in the Congo Free State")) SHELF.forEach((f, i) => { pages[900 + i] = { title: "File:" + f[0], index: i + 1, imageinfo: [infoOf(f, q.get("iiurlwidth"))] }; });
  return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(Object.keys(pages).length ? { query: { pages } } : { batchcomplete: "" }) });
});
await ctx.route(/wikipedia\.org/, (r) => {
  const u = new URL(r.request().url()), json = (o) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
  const sum = /\/api\/rest_v1\/page\/summary\/(.+)$/.exec(u.pathname);
  if (sum) { asked.push("summary"); return json(summary(decodeURIComponent(sum[1]).replace(/_/g, " "))); }
  const q = u.searchParams, titles = (q.get("titles") || "").split("|");
  if (q.get("list") === "prefixsearch") { asked.push("periods:" + q.get("pssearch")); return json({ query: { prefixsearch: [{ title: "History of the Congo Free State (1885–1908)" }, { title: "History of the Congo Free State (1908–1960)" }] } }); }
  if (q.get("prop") === "images") { asked.push("images:" + titles.join("|")); const t = titles[0]; return json({ query: { pages: { 1: { title: t, images: setOf(t).map((f) => ({ ns: 6, title: "File:" + f[0] })) }, "-1": { title: "History of " + t, missing: "" } } } }); }
  if (q.get("prop") === "imageinfo" && /extmetadata/.test(q.get("iiprop") || "")) {
    asked.push("imageinfo:" + titles.length);
    const pages = {}; let i = 0;
    titles.forEach((t) => { const f = CONGO.concat(OTHER).find((x) => "File:" + x[0] === t); if (!f) return;
      pages[-(++i)] = { title: t, imagerepository: "shared", imageinfo: [{ size: 1, width: f[2], height: f[3], mime: f[1] === "ogg" ? "application/ogg" : "image/" + f[1], url: up(f[0]) + UTM + "original", thumburl: up(f[0], q.get("iiurlwidth") || 330) + UTM + "thumbnail",
        extmetadata: { DateTimeOriginal: { value: f[4] }, Artist: { value: f[5] }, LicenseShortName: { value: "Public domain" }, ObjectName: { value: f[0].replace(/\.[a-z]+$/, "") }, Categories: { value: "" } } }] }; });
    return json({ query: { pages } });
  }
  asked.push("other:" + (q.get("prop") || u.pathname));
  return r.fulfill({ status: 404, body: "" });
});
const page = await ctx.newPage(), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.getByText("Skip the tour").click({ timeout: 3000 }).catch(() => {});

// The card of `name` on `date`: its picture's address, the line under it, and what was asked of Wikipedia for it.
async function card(date, name, settle) {
  asked.length = 0;
  await page.evaluate((d) => window.__chronia.setYear(d), date);
  let found = false;
  for (let i = 0; i < 80 && !found; i++) {
    await page.waitForTimeout(250);
    // A place ([lon, lat]) stands for the state that holds it on that date, whatever its name then.
    found = await page.evaluate((nm) => {
      const c = window.__chronia;
      if (!c.ready()) return false;
      if (Array.isArray(nm)) { c.setView(nm[0], nm[1], 6); const q = c.project(nm[0], nm[1]); nm = q ? c.hitAt(q[0], q[1]) : null; }
      return !!nm && c.selectName(nm);
    }, name);
  }
  let got = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    got = await page.evaluate(() => { const z = document.getElementById("wiki-zoom"), im = document.getElementById("wiki-img"), w = document.getElementById("wiki-when");
      const nav = document.getElementById("wiki-nav"), cnt = document.getElementById("wiki-count");
      return { shown: !!z && !z.hidden, src: im ? decodeURIComponent(im.getAttribute("src") || "") : "", when: w && !w.hidden ? w.textContent : null, name: (window.__chronia.card() || {}).name, count: nav && !nav.hidden && cnt ? cnt.textContent : null }; });
    if (got.shown && (!settle || settle(got))) break;
  }
  await page.waitForTimeout(400);
  return Object.assign(got, { found, asked: asked.slice() });
}

let c = await card("1890-07-01", "Congo Free State", (g) => g.when);
say(c.shown && /État_Indépendant_du_Congo_1888\.jpg$/.test(c.src), "the Congo Free State in 1890 shows the map of the state printed in 1888, from its article, not today's drawing of its flag", c);
say(c.when === "Dated 1888", "and says under it when it was made", c.when);
const shelves = c.asked.filter((a) => /^commons-shelves:/.test(a));
say(shelves.length === 1 && shelves[0].split(":")[1].split("|").slice(0, 3).join("|") === "1890 in Congo Free State|1890 in the Congo Free State|Congo Free State in the 1890s", "Commons is asked once, for the year's, the decade's, and the century's shelves of the place", shelves);
const list = c.asked.filter((a) => /^images:/.test(a));
say(list.length === 1 && ["Congo Free State", "History of Congo Free State", "1890 in the Congo Free State", "History of the Congo Free State (1885–1908)"].every((t) => list[0].slice(7).split("|").includes(t)) && !/1908–1960/.test(list[0]), "Wikipedia is asked for the files of the place's article, its history, the year's article, and the history of the period that holds 1890", list);
say(c.asked.filter((a) => /^images|^imageinfo|^commons|^periods/.test(a)).length <= 8, "and the card asks for its pictures eight times at most", c.asked);
say(/330px-[^?]+$/.test(c.src), "at one of Wikimedia's standard thumbnail widths, by the file's own address", c.src);

if (process.env.ERA_SHOT) await page.locator("#card").screenshot({ path: process.env.ERA_SHOT });
await page.click("#wiki-zoom", { timeout: 3000 }).catch(() => {});
await page.waitForTimeout(600);
if (process.env.ERA_SHOT) await page.screenshot({ path: process.env.ERA_SHOT.replace(/\.png$/, "-large.png") });
await page.waitForTimeout(400);
const box = await page.evaluate(() => ({ open: !document.getElementById("lightbox").hidden, cap: document.getElementById("lightbox-cap").textContent, href: document.getElementById("lightbox-src").href }));
say(box.open && box.cap === "État Indépendant du Congo 1888 | 1888 | Institut national de géographie | Public domain", "opened large, the picture carries its date, its maker, and its licence", box);
say(/File:%C3%89tat_Ind%C3%A9pendant_du_Congo_1888\.jpg$/.test(box.href), "and links to its own page", box.href);
await page.keyboard.press("Escape");

// The carousel (Noah, 25 December 2026: "i want a carousel of images, up to 6 for any blurb"): the six nearest in time
// of the stub's seven from within sixteen years of 1890, stepped through under the picture and in the large view.
const snap = () => page.evaluate(() => ({ src: decodeURIComponent(document.getElementById("wiki-img").getAttribute("src") || "").split("/").pop(), when: document.getElementById("wiki-when").textContent, count: document.getElementById("wiki-count") ? document.getElementById("wiki-count").textContent : null,
  box: document.getElementById("lightbox").hidden ? null : { cap: document.getElementById("lightbox-cap").textContent, count: (document.getElementById("lightbox-count") || {}).textContent, href: decodeURIComponent(document.getElementById("lightbox-src").href).split("/").pop() } }));
say(c.count === "1 / 6", "the card has six pictures to step through, and says which one shows", c.count);
const seen = [await snap()];
for (let i = 0; i < 6; i++) { await page.click("#wiki-next", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(120); seen.push(await snap()); }
say(new Set(seen.slice(0, 6).map((x) => x.src)).size === 6 && seen.slice(0, 6).every((x, i) => x.count === (i + 1) + " / 6" && /^Dated /.test(x.when)), "the next button shows each of the six in turn, each with its own date", seen.map((x) => [x.src, x.when, x.count]));
say(seen.slice(0, 6).some((x) => /Yambuya_RDC_congo_1890/.test(x.src)) && seen.slice(0, 6).some((x) => /Huntley/.test(x.src)), "the two engravings of 1890 from Commons' shelf for that year among them", seen.slice(0, 6).map((x) => x.src));
const far = seen.slice(0, 6).map((x) => Math.abs(+(/\d{4}/.exec(x.when) || [0])[0] - 1890)), firstFar = far.findIndex((d) => d > 5);
say(far.filter((d) => d <= 5).length >= 4 && (firstFar < 0 || far.slice(firstFar).every((d) => d > 5)) && far.every((d) => d <= 16), "those within five years of 1890 before any further off", far);
say(seen[6].src === seen[0].src && seen[6].count === "1 / 6", "and comes round to the first again", seen[6]);
await page.click("#wiki-prev", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(120);
let at = await snap();
say(at.src === seen[5].src && at.count === "6 / 6", "the previous button goes back, from the first to the last", at);
await page.click("#wiki-zoom", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(500);
at = await snap();
say(at.box && at.box.count === "6 / 6" && at.box.href === "File:" + seen[5].src.replace(/^330px-/, ""), "opened large, it is the sixth picture that shows, with its number", at.box);
await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
at = await snap();
say(at.box && at.box.count === "1 / 6" && /^État Indépendant du Congo 1888 /.test(at.box.cap) && at.count === "1 / 6", "the right arrow key steps the large picture on, and the card with it", at);
await page.click("#lightbox-prev", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300);
at = await snap();
say(at.box && at.box.count === "6 / 6", "and the large view's own buttons step too", at.box);
await page.keyboard.press("Escape"); await page.waitForTimeout(200);
await page.evaluate(() => { for (let i = 0; i < 1; i++) document.getElementById("wiki-next").click(); });

c = await card("1905-07-01", "Congo Free State", (g) => g.when && !/1888/.test(g.when));
say(/Nsala_of_Wala/.test(c.src) && c.when === "Dated 1904", "in 1905 the same card shows a photograph of 1904", c);
say(!c.asked.some((a) => /^imageinfo|^periods/.test(a)) && c.asked.filter((a) => /^commons-shelves/.test(a)).length === 1, "without asking again about the files it knows or the period's histories: only for the new year's article and shelves", c.asked);

// Played through time the card is drawn again at every change of the map: it asks only when the date has rested. The
// four years' maps are loaded first, so that the card opens on each at once.
const DATES = ["1891-07-01", "1892-07-01", "1893-07-01", "1894-07-01"];
for (const d of DATES) { await page.evaluate((d) => window.__chronia.setYear(d), d); for (let i = 0; i < 60; i++) { await page.waitForTimeout(200); if (await page.evaluate(() => window.__chronia.ready() && window.__chronia.selectName("Congo Free State"))) break; } }
await page.waitForTimeout(2500);
asked.length = 0;
let opened = 0;
for (const d of DATES) { if (await page.evaluate((d) => { const c = window.__chronia; c.setYear(d); return c.selectName("Congo Free State"); }, d)) opened++; await page.waitForTimeout(90); }
const during = await page.evaluate(() => !document.getElementById("wiki-fig").hidden);
await page.waitForTimeout(2500);
const rested = asked.filter((a) => /^commons-shelves|^images/.test(a));
say(opened >= 3 && rested.length === 0, "the card opened on four dates within half a second asks for nothing it already has (each date's answer is kept)", { opened, rested: rested.map((a) => a.slice(0, 40)) });
say(during, "and keeps its pictures meanwhile", during);
asked.length = 0;
for (const d of ["1896-07-01", "1897-07-01", "1898-07-01"]) { await page.evaluate((d) => window.__chronia.setYear(d), d); for (let i = 0; i < 60; i++) { await page.waitForTimeout(200); if (await page.evaluate(() => window.__chronia.ready())) break; } }
asked.length = 0; opened = 0;
for (const d of ["1896-07-01", "1897-07-01", "1898-07-01"]) { if (await page.evaluate((d) => { const c = window.__chronia; c.setYear(d); return c.selectName("Congo Free State"); }, d)) opened++; await page.waitForTimeout(90); }
await page.waitForTimeout(2500);
const once = asked.filter((a) => /^commons-shelves/.test(a));
say(opened === 3 && once.length === 1 && /^commons-shelves:1898 in /.test(once[0]), "and on three new dates within a third of a second asks Commons once, for the last", { opened, once: once.map((a) => a.slice(0, 40)) });

c = await card("1300-07-01", [2.35, 48.85], (g) => g.when && !/1904/.test(g.when));
say(c.shown && /Royal_Standard/.test(c.src) && c.when === "A picture from today", "where no picture is from the time (Paris's state in 1300, in the stub), the article's own picture stays and is said to be of today", c);
say(c.count === null, "with nothing to step through, and so no buttons", c.count);
say(c.asked.some((a) => /^commons-text:".+" \(1300 OR 1299 OR 1301 OR 1298 OR 1302\)/.test(a)), "having also looked on Commons for files that name the place and the years about 1300", c.asked.filter((a) => /^commons/.test(a)));
await page.click("#wiki-zoom", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(400);
at = await snap();
say(at.box && at.box.href === "File:Royal_Standard_of_the_King_of_France.svg", "the article's own picture links to its own page too, whatever Wikipedia adds to its address", at.box);
await page.keyboard.press("Escape"); await page.waitForTimeout(200);

c = await card("2020-07-01", [2.35, 48.85], (g) => g.count);
say(c.shown && /Royal_Standard/.test(c.src) && c.when === null && c.count === "1 / 2", "a card of the last 25 years opens on the article's own picture, with no line under it, and has the article's recent pictures after it", c);
await page.click("#wiki-next", { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(150);
at = await snap();
say(/Reims/.test(at.src) && at.when === "Dated 2013" && at.count === "2 / 2", "the second being a photograph of 2013, with its date", at);

say(errors.length === 0, "no page errors", errors.slice(0, 3));
await browser.close();
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
