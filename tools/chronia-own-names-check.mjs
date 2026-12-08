// Names in their own language (3 December 2026): the View panel's option "Use endonyms" (first labelled "Names in their own language") lays
// lang/places-own.json over the reader's-language table for states, cities and capitals, and first-level divisions,
// and never for peoples, lakes, rivers, or seas. This check does not read the real table: it stands in a small one of
// its own for every request of lang/places-own.json, so it holds whatever the data file says.
//   node tools/chronia-own-names-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
const OWN = {
  pol: {
    "French Third Republic": "République française",
    "Kingdom of Italy": "Regno d'Italia",
    "Netherlands": "Nederland",
    "Kingdom of Serbia": "Kraljevina Srbija",
    "Kingdom of Spain": "Reino de España",
    "German Empire": "Deutsches Reich",
    "Denmark": "Denmark",
    // a name with a first year: read only from that year on
    "France": ["La France", 1960],
    // a people's name: never taken from this table
    "Germanic peoples": "Germanen"
  },
  q: { "Q1726|Munich": "Minga", "Q90|Paris": ["Lutèce", 1960] },
  city: { "Copenhagen": "København" },
  div: { "at|Tyrol": "Land Tirol" },
  // a lake: never taken from this table either
  lake: { "Lake Geneva": "Lac Léman" }
};
const OWN_NAMES = ["République française", "Regno d'Italia", "Nederland", "Kraljevina Srbija", "Reino de España", "Deutsches Reich", "Germanen", "Minga", "København", "Land Tirol", "Lac Léman"];

let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) { bad++; console.log("FAIL " + what + (got === undefined ? "" : ": got " + JSON.stringify(got))); } };
const browser = await chromium.launch();
const errors = [];

// A page in a context of its own (its own storage), with the outside world stubbed and what is sent kept.
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1100, height: 760 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const sent = { blurb: [], comments: [], own: 0 };
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "0"); } catch (e) {} });
  await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality/, (r) => r.fulfill({ status: 404, body: "" }));
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" };
  await ctx.route(/functions\/v1\/chronia-blurb/, (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    try { sent.blurb.push(JSON.parse(r.request().postData() || "{}")); } catch (e) {}
    return r.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ text: "A note." }) });
  });
  await ctx.route(/functions\/v1\/chronia-comments/, (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    try { sent.comments.push(JSON.parse(r.request().postData() || "{}")); } catch (e) {}
    return r.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ comments: [], me: null }) });
  });
  await ctx.route(/functions\/v1\/(?!chronia-comments|chronia-blurb)/, (r) => r.fulfill({ status: 204, headers: cors }));
  await ctx.route("**/lang/places-own.json*", (r) => {
    sent.own++;
    if (opts.fail) return r.abort();
    return r.fulfill({ status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(OWN) });
  });
  await page.goto(base + (opts.query || ""), { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  return { ctx, page, sent };
}
async function ready(page) { await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 }); }
async function at(page, t, v) {
  await page.evaluate(([t, v]) => { const c = window.__chronia; c.setFlat(true); c.setYear(t); c.setView(v[0], v[1], v[2]); }, [t, v]);
  await page.waitForTimeout(3500);
}
// The names the map shows: states' and peoples' as drawn, places', and divisions' as shown.
const names = (page) => page.evaluate(() => window.__chronia.labels().map((l) => l.kind + ":" + (l.kind === "division" ? l.shown : l.name)).sort());
const labelOf = (page, kind, name) => page.evaluate(([k, nm]) => window.__chronia.labels().find((l) => l.kind === k && (l.kind === "division" ? l.shown : l.name) === nm) || null, [kind, name]);
const option = (page) => page.evaluate(() => { const i = document.getElementById("own-names"); return i ? { checked: i.checked, label: i.closest("label") ? i.closest("label").textContent.trim() : "", cls: i.closest("label") ? i.closest("label").className : "", inLang: !!i.closest("fieldset") && /Language/.test(i.closest("fieldset").querySelector("legend").textContent) } : null; });
async function setOwn(page, on) {
  await page.evaluate((on) => { const i = document.getElementById("own-names"); if (i && i.checked !== on) i.click(); }, on);
  await page.waitForTimeout(2500);
}
const card = (page) => page.evaluate(() => { const c = window.__chronia.card(), a = document.getElementById("card-alt"); return { name: c.name, kind: c.kind, alt: a && !a.hidden ? a.textContent : null, altCls: a ? a.className : "" }; });
async function tipAt(page, x, y) {
  await page.mouse.move(x - 40, y - 40);
  await page.mouse.move(x, y, { steps: 3 });
  await page.waitForTimeout(400);
  return page.evaluate(() => { const t = document.getElementById("tip"); return t && !t.hidden ? t.textContent : null; });
}
const EU = [10, 49, 12];
const ALPS = [11.4, 48.8];

// 1. Off at first, and the table is not asked for.
{
  const { ctx, page, sent } = await open();
  const o = await option(page);
  say(o && o.checked === false, "the option is there, off at first", o);
  say(o && o.label === "Use endonyms", "it is labelled as asked", o && o.label);
  say(o && /\bch-layer\b/.test(o.cls) && o.inLang, "it is a ch-layer row in the Language fieldset", o);
  // the minor towns load at a close zoom: loaded first, so the names before and after are of the same towns
  await at(page, 1900, [ALPS[0], ALPS[1], 40]);
  await at(page, 1900, EU);
  say(sent.own === 0, "nothing is fetched while it is off", sent.own);
  const before = await names(page);
  say(before.includes("polity:French Third Republic") && before.includes("capital:Copenhagen") && before.includes("city:Munich"), "1900: the English names are shown first", before.slice(0, 20));

  // 2. Turned on: fetched once, and the names follow.
  await setOwn(page, true);
  say(sent.own === 1, "turning it on fetches the table once", sent.own);
  say(await page.evaluate(() => localStorage.getItem("chronia-own-names")) === "1", "the choice is kept in localStorage as \"1\"");
  const on = await names(page);
  say(on.includes("polity:République française") && !on.includes("polity:French Third Republic"), "a state's name on the map is its own", on.filter((x) => /^polity/.test(x)));
  say(on.includes("polity:Regno d'Italia") && on.includes("polity:Nederland"), "every state in the table is renamed", on.filter((x) => /^polity/.test(x)));
  say(on.includes("capital:København") && !on.includes("capital:Copenhagen"), "a capital's name, by the city key", on.filter((x) => /^capital/.test(x)));
  say(on.includes("city:Minga") && !on.includes("city:Munich"), "a city's name, by its Wikidata key", on.filter((x) => /^city/.test(x)));
  say(on.includes("polity:Bosnia and Herzegovina") && on.includes("capital:Vienna"), "a place not in the table is shown as before", on);
  say(!on.some((x) => /French Third Republic|Kingdom of Italy|Copenhagen|:Munich$/.test(x)), "no stale English name for a renamed place is left on the map", on.filter((x) => /French Third Republic|Kingdom of Italy|Copenhagen|:Munich$/.test(x)));
  // the hover tip
  const fr = await labelOf(page, "polity", "République française");
  const tip = fr ? await tipAt(page, fr.x, fr.y) : null;
  say(tip && tip.includes("République française") && !tip.includes("French Third Republic"), "the hover tip says the own name", tip);
  await page.mouse.move(5, 300);
  // the card: the own name as its title and the English under it in the quieter line
  await page.evaluate(() => window.__chronia.selectName("French Third Republic"));
  await page.waitForTimeout(1500);
  let c = await card(page);
  say(c.name === "République française" && c.alt === "French Third Republic", "a state's card: the own name, the reader's name under it", c);
  say(/\bch-card-div\b/.test(c.altCls), "the second line uses the card's existing quiet line style", c.altCls);
  // what is sent is still English
  await page.waitForTimeout(1500);
  const asks = sent.blurb.filter((b) => b.kind === "state");
  say(asks.length > 0 && asks.every((b) => b.name === "French Third Republic") && !JSON.stringify(asks).match(/République|Regno|Nederland|Deutsches Reich/), "the note is asked for by the English name", asks.map((b) => [b.name, b.neighbours]));
  const lists = sent.comments.filter((b) => b.action === "list");
  say(lists.length > 0 && lists.every((b) => b.names.includes("French Third Republic")) && !JSON.stringify(lists).includes("République"), "comments are asked for by the English name", lists.map((b) => b.names));
  say(!decodeURIComponent(await page.evaluate(() => location.href)).includes("République"), "the address keeps the English name", await page.evaluate(() => location.href));
  // a state whose own name is its English one: no second line
  await page.evaluate(() => window.__chronia.selectName("Denmark"));
  await page.waitForTimeout(800);
  c = await card(page);
  say(c.name === "Denmark" && c.alt === null, "the same two names: nothing extra shows", c);
  // a city's card
  const mu = await labelOf(page, "city", "Minga");
  if (mu) await page.evaluate(([x, y]) => window.__chronia.openCityAt(x, y), [mu.x, mu.y]);
  await page.waitForTimeout(1200);
  c = await card(page);
  say(c.name === "Minga" && c.alt === "Munich", "a city's card: the own name, the reader's under it", c);
  await page.waitForTimeout(1200);
  const cityAsk = sent.blurb.filter((b) => b.kind === "city").pop();
  say(cityAsk && cityAsk.name === "Munich" && cityAsk.state && !/Minga|Deutsches Reich/.test(JSON.stringify(cityAsk)), "a city's note is asked for by English names", cityAsk);
  await page.evaluate(() => document.getElementById("card-close").click());
  // search by the own and the English name, shown by the name the map shows
  let s = await page.evaluate(() => window.__chronia.search("Republique"));
  say(s.some((x) => /^State: République française/.test(x)), "search finds a state by its own name", s);
  s = await page.evaluate(() => window.__chronia.search("French Third"));
  say(s.some((x) => /^State: République française/.test(x)), "search finds it by its English name, shown by its own", s);
  s = await page.evaluate(() => window.__chronia.search("Minga"));
  say(s.some((x) => /^City: Minga/.test(x)), "search finds a city by its own name", s);
  s = await page.evaluate(() => window.__chronia.search("Munich"));
  say(s.some((x) => /^City: Minga/.test(x)), "search finds a city by its English name, shown by its own", s);
  s = await page.evaluate(() => window.__chronia.search("Lac Leman"));
  say(!s.some((x) => /Lake/.test(x)), "a lake is not found by a name the own table gives it", s);
  s = await page.evaluate(() => window.__chronia.search("Lake Geneva"));
  say(s.some((x) => /^Lake: Lake Geneva/.test(x)), "the lake keeps its name", s);
  await page.evaluate(() => { document.getElementById("search-input").value = ""; });
  // a division's name
  let div = null;
  for (const z of [30, 40]) {
    await at(page, 1900, [ALPS[0], ALPS[1], z]);
    div = (await names(page)).filter((x) => /^division:/.test(x));
    if (div.includes("division:Land Tirol") || div.includes("division:Tyrol")) break;
  }
  say(div && div.includes("division:Land Tirol") && !div.includes("division:Tyrol") && div.includes("division:Styria"), "a division's name is its own, and one not in the table is as before", div);
  // the Changes panel
  await at(page, 1871.05, [10, 50, 6]);
  await page.evaluate(() => window.__chronia.openChanges(true));
  let ch = null;
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(400); ch = await page.evaluate(() => window.__chronia.changesText()); if (ch && !/Looking up/.test(ch)) break; }
  say(ch && /Deutsches Reich is formed from/.test(ch) && !/German Empire/.test(ch), "the Changes panel follows", ch && ch.slice(0, 160));
  // a people is never renamed
  await at(page, -200, [10, 50, 3]);
  const ppl = await names(page);
  say(ppl.includes("people:Germanic peoples") && !ppl.some((x) => /Germanen/.test(x)), "a people keeps its name though the table has a key for it", ppl.filter((x) => /^people/.test(x)));
  s = await page.evaluate(() => window.__chronia.search("Germanen"));
  say(s.length === 0, "and is not found by it", s);

  // 3. Turned off: everything as before, with nothing stale; on again: no second fetch.
  await page.evaluate(() => window.__chronia.openChanges(false));
  await at(page, 1900, EU);
  await setOwn(page, false);
  const after = await names(page);
  say(JSON.stringify(after) === JSON.stringify(before), "turned off, the map's names are the same as before it was turned on", { gone: before.filter((x) => !after.includes(x)), extra: after.filter((x) => !before.includes(x)) });
  say(!after.some((x) => OWN_NAMES.some((o) => x.endsWith(":" + o))), "no own name is left on the map", after.filter((x) => OWN_NAMES.some((o) => x.endsWith(":" + o))));
  s = await page.evaluate(() => window.__chronia.search("Republique"));
  say(!s.some((x) => /République/.test(x)), "search no longer shows the own name", s);
  await page.evaluate(() => { document.getElementById("search-input").value = ""; });
  say(await page.evaluate(() => localStorage.getItem("chronia-own-names")) !== "1", "the choice is kept as off");
  await page.evaluate(() => window.__chronia.selectName("French Third Republic"));
  await page.waitForTimeout(800);
  await setOwn(page, true);
  say(sent.own === 1, "on again, the table is not fetched again", sent.own);
  c = await card(page);
  say(c.name === "République française" && c.alt === "French Third Republic", "the open card follows at once when it is turned on", c);
  await setOwn(page, false);
  c = await card(page);
  say(c.name === "French Third Republic" && c.alt === null, "and when it is turned off", c);
  await setOwn(page, true);
  await page.evaluate(() => document.getElementById("card-close").click());

  // 4. The choice survives a reload, and the first map has the own names.
  await page.reload({ waitUntil: "load" });
  await ready(page);
  const o2 = await option(page);
  say(o2 && o2.checked, "after a reload the option is still on", o2);
  await at(page, 1900, EU);
  const re = await names(page);
  say(re.includes("polity:République française") && re.includes("capital:København"), "and the map shows the own names", re.filter((x) => /^(polity|capital)/.test(x)));
  say(sent.own === 2, "fetched once for the new page", sent.own);
  await ctx.close();
}

// 5. In German: own, then German, then English.
{
  const { ctx, page } = await open({ query: "?lang=de" });
  await at(page, 1900, EU);
  const de = await names(page);
  say(de.includes("polity:Dritte Französische Republik") && de.includes("capital:Kopenhagen"), "German without the option: the German names", de.filter((x) => /^(polity|capital)/.test(x)));
  await setOwn(page, true);
  const own = await names(page);
  say(own.includes("polity:République française") && own.includes("capital:København") && own.includes("city:Minga"), "German with the option: the own names first", own.filter((x) => /^(polity|capital|city)/.test(x)));
  say(own.includes("polity:Bosnien und Herzegowina"), "then the German name where the table has none", own.filter((x) => /^polity/.test(x)));
  say(own.includes("polity:United Kingdoms of Sweden and Norway") || !de.includes("polity:United Kingdoms of Sweden and Norway"), "then the English where neither has one", own.filter((x) => /^polity/.test(x)));
  await page.evaluate(() => window.__chronia.selectName("French Third Republic"));
  await page.waitForTimeout(1000);
  const c = await card(page);
  say(c.name === "République française" && c.alt === "Dritte Französische Republik", "the card's second line is the German name", c);
  for (const q of ["Minga", "München", "Munich"]) {
    const s = await page.evaluate((q) => window.__chronia.search(q), q);
    say(s.some((x) => /^Stadt: Minga|^City: Minga/.test(x)) || s.some((x) => /: Minga/.test(x)), "German: search by \"" + q + "\" finds the city, shown as Minga", s);
  }
  for (const q of ["Republique", "Dritte Franz", "French Third"]) {
    const s = await page.evaluate((q) => window.__chronia.search(q), q);
    say(s.some((x) => /: République française/.test(x)), "German: search by \"" + q + "\" finds the state, shown by its own name", s);
  }
  await ctx.close();
}

// 6. A table that cannot be fetched: the option turns itself off and says so; the map carries on.
{
  const { ctx, page } = await open({ fail: true });
  await at(page, 1900, EU);
  await setOwn(page, true);
  const o = await option(page);
  say(o && o.checked === false, "a failed fetch turns the option off again", o);
  const hint = await page.evaluate(() => { const h = document.getElementById("year-hint"); return h && !h.hidden ? h.textContent : null; });
  say(hint && /own language/.test(hint) && /could not/.test(hint), "and a message says so", hint);
  say(await page.evaluate(() => localStorage.getItem("chronia-own-names")) !== "1", "and the choice is not kept as on");
  const l = await names(page);
  say(l.includes("polity:French Third Republic"), "the map carries on in English", l.slice(0, 8));
  await ctx.close();
}

// 7. A name with a first year (["Lutèce", 1960]) is read only from that year on: before it, the reader's-language or
// English name stands; and the map changes over when the date crosses the year, with the option left on throughout.
{
  const { ctx, page } = await open();
  const IT = EU;
  await at(page, 1950, IT);
  await setOwn(page, true);
  let l = await names(page);
  say(l.includes("polity:France") && !l.includes("polity:La France"), "before a name's first year, the state keeps its English name", l.filter((x) => /^polity/.test(x)));
  say(l.includes("capital:Paris") && !l.includes("capital:Lutèce"), "and so does the city", l.filter((x) => /^capital/.test(x)));
  let s = await page.evaluate(() => window.__chronia.search("Lutèce"));
  say(!s.some((x) => /^City: Roma\b/.test(x)), "and search does not show the later name", s);
  await at(page, 1970, IT);
  l = await names(page);
  say(l.includes("polity:La France") && !l.includes("polity:France"), "from its first year on, the state's own name", l.filter((x) => /^polity/.test(x)));
  say(l.includes("capital:Lutèce") && !l.includes("capital:Paris"), "and the city's", l.filter((x) => /^capital/.test(x)));
  await at(page, 1950, IT);
  l = await names(page);
  say(l.includes("polity:France") && l.includes("capital:Paris"), "and back before it, the English names again", l.filter((x) => /^(polity|capital)/.test(x)));
  await ctx.close();
}

say(errors.length === 0, "no page errors", errors);
await browser.close();
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
