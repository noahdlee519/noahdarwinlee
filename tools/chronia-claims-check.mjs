// CHRONIA: land a colony claimed and did not yet control (the partition of Africa; Noah, 17 December 2026: "a colony
// claimed but did not yet control should show the claim as well (for example hatched)"). The land stays its African
// state's, in its colour and name, with thin lines of the claimant colony's colour over the fill; the card says "Claimed
// by {colony} since {date}"; the key has "Colonial claim" (Noah, 23 December 2026; "Claimed, not yet controlled" before); and __chronia.hitAt(x, y, true) gives the claim.
// First run on 18 December 2026 against a local preview (23 checks), which found that the card's function had the name of
// an existing one (claimsOf, of the sign-in code) and threw on every click; it is landClaimsOf now.
//   node tools/chronia-claims-check.mjs [claims URL] [today's URL]
// The first address (or CHRONIA_CLAIMS_URL; default http://localhost:8123/chronia/) is a page whose data has claims: a copy
// of chronia/ whose data/ is chronia/data/ with a build that has them copied over it (the fast build of the box 10° E to
// 42° E, 35° S to 2° N in /home/claude/work/partition/out/sample, or the full build). The second (or CHRONIA_TODAY_URL),
// when given, is a page with data built before claims (the live site's): there nothing may differ. The data's own part is
// chronia/tools/claims.test.mjs, which needs no browser.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const claimsBase = process.argv[2] || process.env.CHRONIA_CLAIMS_URL || "http://localhost:8123/chronia/";
const todayBase = process.argv[3] || process.env.CHRONIA_TODAY_URL || null;
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": got " + JSON.stringify(got))); };

const BUNKEYA = [26.97, -10.40];
const browser = await chromium.launch();

// A page in a context of its own, with the outside world stubbed, at twice the pixels (so a line one pixel wide on the
// map is two on the canvas and keeps its colour in the middle), with the terrain, towns, capitals, and divisions off so
// that the fills are the palette's own colours.
async function open(base, query = "") {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "1"); } catch (e) {} });
  await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality/, (r) => r.fulfill({ status: 404, body: "" }));
  await ctx.route(/functions\/v1\/|supabase\.co/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + query, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.getByText("Skip the tour").click({ timeout: 3000 }).catch(() => {});
  await page.evaluate(() => { for (const l of ["relief", "cities", "capitals", "subdivisions", "grid"]) window.__chronia.setLayer(l, false); });
  return { page, errors, close: () => ctx.close() };
}
// To a date and a view, and wait until the point reads `want` (a name, or any name if want is true).
async function goTo(page, date, [lon, lat], zoom, want = true) {
  await page.evaluate(([d, lon, lat, z]) => { window.__chronia.setYear(d); window.__chronia.setView(lon, lat, z); }, [date, lon, lat, zoom]);
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(250);
    const got = await page.evaluate(([lon, lat]) => { const q = window.__chronia.project(lon, lat); return window.__chronia.ready() && q ? window.__chronia.hitAt(q[0], q[1]) : null; }, [lon, lat]);
    if (got && (want === true || got === want)) break;
  }
  await page.waitForTimeout(800);
}
const hitFull = (page, [lon, lat]) => page.evaluate(([lon, lat]) => { const q = window.__chronia.project(lon, lat); return q ? window.__chronia.hitAt(q[0], q[1], true) : null; }, [lon, lat]);
const hitName = (page, [lon, lat]) => page.evaluate(([lon, lat]) => { const q = window.__chronia.project(lon, lat); return q ? window.__chronia.hitAt(q[0], q[1]) : null; }, [lon, lat]);
// The card's facts once the claim's date has settled (it may move back before 1886 when the file of 1885 comes).
async function cardFacts(page, name, until) {
  await page.evaluate((nm) => window.__chronia.selectName(nm), name);
  let facts = "";
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(250); facts = (await page.evaluate(() => window.__chronia.card().facts)) || ""; if (!until || until.test(facts)) break; }
  return facts;
}
// The colours of the palette (fills --ch-c0 to 9, their strong forms --ch-b0 to 9, and the borders' ink).
const palette = (page) => page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement), hex = (v) => { v = v.trim(); return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  return { c: [...Array(10)].map((_, i) => hex(cs.getPropertyValue("--ch-c" + i))), b: [...Array(10)].map((_, i) => hex(cs.getPropertyValue("--ch-b" + i))), border: hex(cs.getPropertyValue("--ch-border")) };
});
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nearest = (list, col) => { let k = -1, d = Infinity; list.forEach((x, i) => { const e = dist(x, col); if (e < d) { d = e; k = i; } }); return [k, d]; };
// The pixels of the canvas on a grid over a box around a point, kept where the point and its four neighbours 6 pixels
// away are all `name` (so no border, band, or label edge of another state is in them): each a cell of 6 by 6 canvas
// pixels, returned as a flat list of [r, g, b].
// With claimed set (true or false), only cells whose land is claimed or is not are counted: one people may be claimed in one
// zone and not in the next (the Luvale on the Free State's side and on Angola's, in the full data).
const cellsOf = (page, ll, name, claimed) => page.evaluate(([lon, lat, name, claimed]) => {
  const C = window.__chronia, q = C.project(lon, lat);
  if (!q) return [];
  C.fillAt(lon, lat); // draws the frame
  const c = document.getElementById("globe"), k = c.width / c.getBoundingClientRect().width, g = c.getContext("2d"), out = [];
  for (let y = q[1] - 90; y <= q[1] + 90; y += 9) for (let x = q[0] - 90; x <= q[0] + 90; x += 9) {
    if ([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].some(([dx, dy]) => { const h = C.hitAt(x + dx, y + dy, true); return !h || h.name !== name || (claimed != null && !!h.claim !== claimed); })) continue;
    const d = g.getImageData(Math.round(x * k) - 3, Math.round(y * k) - 3, 6, 6).data;
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]);
  }
  return out;
}, [ll[0], ll[1], name, claimed == null ? null : claimed]);
// How many pixels are in the line's colour: nearer it than the fill, and within 40 of it.
const inLine = (px, line, fill) => px.filter((p) => dist(p, line) < 40 && dist(p, line) < dist(p, fill)).length;
// The share of pixels that are not the fill (further than 30 from it): a claim's lines over a flat fill against a flat fill alone. On the
// full data the count of pixels near the line's own colour proved too weak a sign (the lines are one pixel wide and antialiased: 13 of
// 5,472 in the claimed Yeke Kingdom against 38 of 4,284 in the unclaimed Luvale beside it, 19 December 2026), so the share is what is asserted.
const offFill = (px, fill) => px.length ? px.filter((p) => dist(p, fill) > 30).length / px.length : 0;

// Part 1: a page with claims.
{
  const { page, errors, close } = await open(claimsBase);
  const pal = await palette(page);

  // Bunkeya, 1 July 1890: Msiri's Yeke Kingdom, claimed by the Congo Free State since its proclamation (1 July 1885).
  await goTo(page, "1890-07-01", BUNKEYA, 14, "Yeke Kingdom");
  const h1890 = await hitFull(page, BUNKEYA);
  say(h1890 && h1890.name === "Yeke Kingdom" && h1890.claim === "Congo Free State", "Bunkeya on 1 July 1890 is the Yeke Kingdom, claimed by the Congo Free State", h1890);
  say(await hitName(page, BUNKEYA) === "Yeke Kingdom", "hitAt without its third argument still gives the name alone");
  // The tooltip names the claimant (Noah, 21 December 2026: "the claimed but not controlled layer should show which country
  // is claiming it on hover"). A point of the kingdom clear of any city's mark is found beside Bunkeya.
  const tipAt = async () => {
    for (const [dx, dy] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40], [60, 60]]) {
      const at = await page.evaluate(([ll, dx, dy]) => { const p = window.__chronia.project(ll[0], ll[1]), h = window.__chronia.hitAt(p[0] + dx, p[1] + dy, true); return h && h.name === "Yeke Kingdom" && h.claim ? [p[0] + dx, p[1] + dy] : null; }, [BUNKEYA, dx, dy]);
      if (!at) continue;
      await page.mouse.move(at[0] + 3, at[1] + 2);
      await page.mouse.move(at[0], at[1]);
      await page.waitForTimeout(500);
      const t = await page.evaluate(() => { const el = document.getElementById("tip"); return el.hidden ? "" : el.textContent; });
      if (/Yeke Kingdom/.test(t)) return t;
    }
    return "";
  };
  const tipText = await tipAt();
  say(/^Yeke Kingdom/.test(tipText) && /claimed by the Congo Free State \(Belgium\)$/.test(tipText), "the tooltip over the Yeke Kingdom names its claimant: claimed by the Congo Free State (Belgium)", tipText);
  await page.mouse.move(5, 5);
  say((await page.evaluate(() => window.__chronia.keyRows())).includes("claim"), "the key shows \"Colonial claim\"");
  say(await page.evaluate(() => { const li = document.querySelector('#key-list li[data-key="claim"]'); return li ? li.textContent.trim() : null; }) === "Colonial claim", "the key's label");

  // The hatching: the Free State's colour is read from its fill on its own land, and its strong form is the line's.
  let cfs = null;
  for (const ll of [[18, -1], [20, -3], [23, 0], [16, -4.6], [25, -2]]) { const h = await hitFull(page, ll); if (h && h.name === "Congo Free State") { cfs = ll; break; } }
  say(!!cfs, "a point of the Congo Free State's own land on 1 July 1890 was found");
  const yekeFill = await page.evaluate(([lon, lat]) => window.__chronia.fillAt(lon, lat), BUNKEYA);
  const [yk] = nearest(pal.c, yekeFill);
  const cfsFill = cfs ? await page.evaluate(([lon, lat]) => window.__chronia.fillAt(lon, lat), cfs) : null;
  const [ck] = cfsFill ? nearest(pal.c, cfsFill) : [-1];
  const line = ck >= 0 && ck !== yk ? pal.b[ck] : pal.border;
  const yeke = await cellsOf(page, BUNKEYA, "Yeke Kingdom", true);
  const inYeke = inLine(yeke, line, yekeFill);
  const yekeOff = offFill(yeke, yekeFill);
  say(yeke.length > 500 && inYeke > 0 && yekeOff > 0.05, `the claim's lines are drawn over the Yeke Kingdom's fill (${(yekeOff * 100).toFixed(1)}% of ${yeke.length} pixels are not the fill; ${inYeke} in the line's own colour)`, { inYeke, yekeOff, of: yeke.length, line, fill: yekeFill });

  // A neighbouring state with no claim: none of those pixels.
  let other = null;
  for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 3], [-5, -3], [5, -3], [-5, 3], [7, 0], [0, -7]]) {
    const ll = [BUNKEYA[0] + dx, BUNKEYA[1] + dy], h = await hitFull(page, ll);
    if (h && !h.claim && !["Yeke Kingdom", "Luba Empire", "Congo Free State"].includes(h.name)) { other = { ll, name: h.name }; break; }
  }
  say(!!other, "an unclaimed neighbour of the Yeke Kingdom was found");
  if (other) {
    await page.evaluate(([lon, lat]) => window.__chronia.setView(lon, lat, 14), other.ll);
    await page.waitForTimeout(1200);
    const fill = await page.evaluate(([lon, lat]) => window.__chronia.fillAt(lon, lat), other.ll), px = await cellsOf(page, other.ll, other.name, false);
    const k = inLine(px, line, fill);
    const off = offFill(px, fill);
    say(px.length > 200 && off < yekeOff / 2, `no lines over unclaimed ${other.name} (${(off * 100).toFixed(1)}% of ${px.length} pixels are not the fill, against ${(yekeOff * 100).toFixed(1)}% in the claimed Yeke Kingdom; ${k} in the line's colour)`, { k, off, yekeOff, of: px.length });
  }

  // The card: one line for the claim, with the claim's first day (July 1, 1885 in English).
  await page.evaluate(([lon, lat]) => window.__chronia.setView(lon, lat, 14), BUNKEYA);
  const f1890 = await cardFacts(page, "Yeke Kingdom", /1885/);
  say(/Claimed by Congo Free State \(Belgium\) since July 1, 1885/.test(f1890), "the Yeke Kingdom's card: \"Claimed by Congo Free State (Belgium) since July 1, 1885\"", f1890);

  // Bunkeya, 1 July 1892: Msiri was killed on 20 December 1891 and the zone is the Free State's own land.
  await goTo(page, "1892-07-01", BUNKEYA, 14, "Congo Free State");
  const h1892 = await hitFull(page, BUNKEYA);
  say(h1892 && h1892.name === "Congo Free State" && h1892.claim === null, "Bunkeya on 1 July 1892 is the Congo Free State's, with no claim", h1892);
  const f1892 = await cardFacts(page, "Congo Free State");
  say(f1892 && !/Claimed by/.test(f1892), "the Congo Free State's card has no claim's line", f1892);
  say(errors.length === 0, "no error on the page with claims", errors);
  await close();
}

// Part 2: in French, the card's line is the French sentence ("1 juillet 1885", as the page writes a day in French).
{
  const { page, errors, close } = await open(claimsBase, "?lang=fr");
  await goTo(page, "1890-07-01", BUNKEYA, 14, "Yeke Kingdom");
  const f = await cardFacts(page, "Yeke Kingdom", /1885/);
  say(/Revendiqué par .+ depuis le 1 juillet 1885/.test(f), "in French: \"Revendiqué par … depuis le 1 juillet 1885\"", f);
  say(await page.evaluate(() => { const li = document.querySelector('#key-list li[data-key="claim"]'); return li ? li.textContent.trim() : null; }) === "Revendication coloniale", "in French, the key's label");
  say(errors.length === 0, "no error on the French page", errors);
  await close();
}

// Part 3: a page with data built before claims: nothing differs.
if (todayBase) {
  const { page, errors, close } = await open(todayBase);
  for (const [date, ll, want] of [["1900-07-01", [2.35, 48.86], "French Third Republic"], ["1900-07-01", [13.4, 52.52], "German Empire"], ["1900-07-01", [12.5, 41.9], "Kingdom of Italy"]]) {
    await goTo(page, date, ll, 14, want);
    const h = await hitFull(page, ll), plain = await hitName(page, ll);
    say(plain === want && h && h.name === want && h.claim === null, `today's data: ${want} on ${date}, with no claim`, { plain, h });
  }
  await goTo(page, "1890-07-01", BUNKEYA, 14);
  const h = await hitFull(page, BUNKEYA);
  say(h && h.claim === null, "today's data: Bunkeya on 1 July 1890 has no claim", h);
  say(!(await page.evaluate(() => window.__chronia.keyRows())).includes("claim"), "today's data: the key's claim entry is hidden");
  say(await page.evaluate(() => !!document.querySelector('#key-list li[data-key="claim"]')), "today's data: the key's claim entry is still in the page");
  const f = await cardFacts(page, h && h.name ? h.name : "Congo Free State");
  say(!/Claimed by/.test(f || ""), "today's data: no claim's line on the card", f);
  say(errors.length === 0, "today's data: no error on the page", errors);
  await close();
} else console.log("(no address for a page with today's data: its part is skipped; give it as the second argument)");

// Part 4: the nations inside the claims on today's United States, 1764 to 1885 (Noah, 21 December 2026: "can you run through the
// rest of the world across history to find areas that were claimed but not controlled, starting with US expansion out west from
// colonial times on"). The land is the nation's, claimed by whoever the treaties gave it to, until the nation ceded it (Royce's
// areas); then it is the United States' with no claim. Skipped with CHRONIA_CLAIMS_US=0 (a page whose data is Africa's sample only).
if (process.env.CHRONIA_CLAIMS_US !== "0") {
  const { page, errors, close } = await open(claimsBase);
  for (const [date, ll, want, claim, what] of [
    ["1770-07-01", [-83, 40.2], "Shawnee", "Kingdom of Great Britain", "the Ohio Country in 1770 is the Shawnee's, claimed by Great Britain (the Treaty of Paris, 1763)"],
    ["1770-07-01", [-94, 37.5], "Osage", "Spanish Louisiana", "the Osage in 1770, claimed by Spanish Louisiana"],
    ["1810-07-01", [-88, 33], "Choctaw", "United States", "the Choctaw in 1810, claimed by the United States"],
    ["1810-07-01", [-94, 37.5], "United States", null, "the Osage's land east of their line of 1808 is the United States' in 1810, with no claim"],
    ["1830-07-01", [-101, 33], "Comanche", "Federated Republic of Mexico", "the Comanche in 1830, claimed by Mexico"],
    ["1845-07-01", [-111.5, 32.0], "Akimel O'odham", "Centralist Mexico", "the Akimel O'odham in 1845, claimed by Mexico (the Gadsden Purchase came in 1854)"],
    ["1845-07-01", [-88, 33], "United States", null, "the Choctaw's land east of the Mississippi is the United States' in 1845 (ceded in 1830)"],
  ]) {
    await goTo(page, date, ll, 12, want);
    const h = await hitFull(page, ll);
    say(h && h.name === want && (h.claim || null) === claim, what, h);
  }
  // The card of a nation says who claims it.
  await goTo(page, "1810-07-01", [-88, 33], 12, "Choctaw");
  const f = await cardFacts(page, "Choctaw", /Claimed by/);
  say(/Claimed by United States/.test(f), "the Choctaw's card in 1810: \"Claimed by United States …\"", f);
  say(errors.length === 0, "no error on the page with the United States' claims", errors);
  await close();
}

// Part 5: the regions of 23 December 2026 (Noah: "please work on applying the next regions"): the Kazakh steppe after the khans,
// Circassia, Chechnya, and the Imamate, the Llano Estacado, and the Southern Cone's frontier. Skipped with CHRONIA_CLAIMS_NEXT=0.
if (process.env.CHRONIA_CLAIMS_NEXT !== "0") {
  const { page, errors, close } = await open(claimsBase);
  for (const [date, ll, want, claim, what] of [
    ["1830-07-01", [61.3, 48.6], "Kazakhs", "Russian Empire", "the Irgiz in 1830 is the Kazakhs', claimed by Russia"],
    ["1850-07-01", [61.3, 48.6], "Russian Empire", null, "the Irgiz in 1850 is Russia's (the forts of 1845)"],
    ["1826-07-01", [69.4, 53.3], "Russian Empire", null, "Kokchetav in 1826 is Russia's (the district of April 1824)"],
    ["1800-07-01", [39.5, 44.5], "Circassians", "Ottoman Empire", "Circassia in 1800, claimed by the Ottoman Empire (Jassy, 1792)"],
    ["1840-07-01", [39.5, 44.5], "Circassians", "Russian Empire", "Circassia in 1840, claimed by Russia (Adrianople, 1829)"],
    ["1850-07-01", [45.7, 43.2], "Caucasian Imamate", "Russian Empire", "the Imamate in Chechnya in 1850, claimed by Russia"],
    ["1870-07-01", [-102, 33.5], "Comanche", "United States", "the Llano Estacado in 1870 is the Comanche's, claimed by the United States"],
    ["1875-07-01", [-102, 33.5], "United States", null, "the Llano Estacado in 1875 is the United States' (Quanah Parker came in on 2 June)"],
    ["1800-07-01", [-72.6, -38.7], "Wallmapu (Mapuche)", null, "the Araucanía in 1800 is the Mapuche's, with no claim"],
    ["1857-07-01", [-72.6, -38.7], "Wallmapu (Mapuche)", "Chile", "the Araucanía in 1857, claimed by Chile"],
    ["1882-07-01", [-72.6, -38.7], "Chile", null, "Temuco in 1882 is Chile's (24 February 1881)"],
    ["1857-07-01", [-63.4, -37.2], "Wallmapu (Mapuche)", "Argentine Confederation", "the Salinas Grandes in 1857, claimed by the Argentine Confederation"],
    ["1880-07-01", [-63.4, -37.2], "Argentina", null, "the Salinas Grandes in 1880 are Argentina's (the Río Negro, 1879)"],
    ["1885-07-01", [-70, -49], "Aónikenk (Tehuelche)", "Argentina", "Santa Cruz in 1885 is still the Aónikenk's, claimed by Argentina"],
    ["1857-07-01", [-59.5, -25], "Qom", "Paraguay", "Formosa in 1857 is the Qom's, claimed by Paraguay"],
    ["1880-07-01", [-59.5, -25], "Qom", "Argentina", "Formosa's interior in 1880, claimed by Argentina (the treaty of 1876)"],
  ]) {
    await goTo(page, date, ll, 12, want);
    const h = await hitFull(page, ll);
    say(h && h.name === want && (h.claim || null) === claim, what, h);
  }
  say(errors.length === 0, "no error on the page with the claims of 23 December", errors);
  await close();
}

// Part 6: Canada and Australia (Noah, 23 December 2026: "yes, feel free to upload canada's data. and australia next"): the nations
// under Rupert's Land, the North-West, and British Columbia until a treaty or a district, and the Aboriginal nations beyond the
// frontier of settlement. Skipped with CHRONIA_CLAIMS_CA_AU=0.
if (process.env.CHRONIA_CLAIMS_CA_AU !== "0") {
  const { page, errors, close } = await open(claimsBase);
  for (const [date, ll, want, claim, what] of [
    ["1700-07-01", [-104.6, 50.4], "Assiniboine", "Rupert's Land", "the Qu'Appelle in 1700 is the Assiniboine's, claimed by Rupert's Land"],
    ["1830-07-01", [-97.1, 49.9], "Ojibwe", "Rupert's Land", "the Red River in 1830 is the Ojibwe's, claimed by Rupert's Land"],
    ["1860-07-01", [-97.1, 49.9], "Rupert's Land", null, "the Red River in 1860 is Rupert's Land's (Assiniboia, 25 June 1841)"],
    ["1873-07-01", [-104.6, 50.4], "Assiniboine", "Canada", "the Qu'Appelle in 1873, claimed by Canada"],
    ["1876-07-01", [-104.6, 50.4], "Canada", null, "the Qu'Appelle in 1876 is Canada's (Treaty 4, 15 September 1874)"],
    ["1840-07-01", [-81, 46.5], "Ojibwe", "Upper Canada", "the north shore of Lake Huron in 1840, claimed by Upper Canada"],
    ["1852-07-01", [-81, 46.5], "Province of Canada", null, "the north shore of Lake Huron in 1852 is the Province of Canada's (the Robinson-Huron Treaty)"],
    ["1860-07-01", [-114.4, 62.4], "Dene", "North-Western Territory", "Great Slave Lake in 1860, claimed by the North-Western Territory"],
    ["1885-07-01", [-114.4, 62.4], "Dene", "Canada", "Great Slave Lake in 1885 is still the Dene's, claimed by Canada (Treaty 8 is of 1899)"],
    ["1860-07-01", [-120.3, 50.7], "Secwepemc", "British Columbia", "the Thompson in 1860, claimed by British Columbia"],
    ["1885-07-01", [-84, 53], "Cree", "Canada", "the Attawapiskat in 1885 is still the Cree's, claimed by Canada (Treaty 9 is of 1905)"],
    ["1800-07-01", [149.58, -33.42], "Wiradjuri", "New South Wales", "Bathurst's plains in 1800 are the Wiradjuri's, claimed by New South Wales"],
    ["1830-07-01", [149.58, -33.42], "New South Wales", null, "Bathurst in 1830 is New South Wales's (the limits of location)"],
    ["1830-07-01", [145.9, -30.1], "Wongaibon", "New South Wales", "the Darling in 1830 is still beyond the frontier, claimed by New South Wales"],
    ["1800-07-01", [115.95, -31.95], "Wajuk", null, "the Swan River in 1800 is the Wajuk's, with no claim"],
    ["1830-07-01", [117.1, -20.9], "Ngarluma", "Swan River Colony", "the North-West in 1830, claimed by the Swan River Colony"],
    ["1870-07-01", [117.1, -20.9], "Western Australia", null, "Roebourne in 1870 is Western Australia's"],
    ["1870-07-01", [133.87, -23.7], "Arrernte", "South Australia", "the MacDonnell Ranges in 1870, claimed by South Australia"],
    ["1885-07-01", [125, -24.5], "Ngaanyatjarra", "Western Australia", "the Gibson Desert in 1885 is still beyond the frontier, claimed by Western Australia"],
  ]) {
    await goTo(page, date, ll, 12, want);
    const h = await hitFull(page, ll);
    say(h && h.name === want && (h.claim || null) === claim, what, h);
  }
  say(errors.length === 0, "no error on the page with the claims of Canada and Australia", errors);
  await close();
}

// Part 7: South America (Noah, 23 December 2026: "colonlian latin america needs an overhaul along a similar vein. there are also
// weird little patches of small land that brazil owns"): the peoples under the line of Tordesillas to 1748 and beyond the frontier
// from 1749, Brazil's forts on its western line, and the day British Columbia's claim begins ("why is the britich columbia stripe
// blue like the US?"). Skipped with CHRONIA_CLAIMS_SAM=0.
if (process.env.CHRONIA_CLAIMS_SAM !== "0") {
  const { page, errors, close } = await open(claimsBase);
  for (const [date, ll, want, claim, what] of [
    ["1737-09-15", [-53.5, -12.0], "Kaiabi", "Spanish Empire", "the upper Xingu in 1737 is the Kaiabi's, claimed by Spain west of the line of Tordesillas"],
    ["1737-09-15", [-45.0, -12.2], "Amazon hunter-gatherers", "Colonial Brazil", "the west of Bahia in 1737, claimed by Colonial Brazil east of the line"],
    ["1737-09-15", [-50.14, -15.93], "Colonial Brazil", null, "Vila Boa de Goiás in 1737 is Colonial Brazil's, as a district"],
    ["1760-07-01", [-53.5, -12.0], "Kaiabi", "Colonial Brazil", "the upper Xingu in 1760 is still the Kaiabi's, claimed by Colonial Brazil"],
    ["1885-07-01", [-53.5, -12.0], "Kaiabi", "Empire of Brazil", "the upper Xingu in 1885, claimed by the Empire of Brazil"],
    ["1748-07-01", [-59.95, -15.0], "Tekohá (Guarani)", "Spanish Empire", "the Guaporé in 1748, claimed by Spain west of the line"],
    ["1750-07-01", [-59.95, -15.0], "Tekohá (Guarani)", "Colonial Brazil", "the Guaporé in 1750, claimed by Colonial Brazil before Vila Bela"],
    ["1760-07-01", [-59.95, -15.0], "Colonial Brazil", null, "Vila Bela in 1760 is Colonial Brazil's, not the Viceroyalty of Peru's"],
    ["1760-07-01", [-65.0, -14.8], "Mojeño", "Viceroyalty of Peru", "Mojos in 1760, claimed by the Viceroyalty of Peru"],
    ["1760-07-01", [-67.09, -0.13], "Amazon hunter-gatherers", "Viceroyalty of New Granada", "the upper Rio Negro in 1760, before the fort of São Gabriel"],
    ["1802-07-01", [-67.09, -0.13], "Colonial Brazil", null, "São Gabriel da Cachoeira in 1802 is Colonial Brazil's, not New Granada's"],
    ["1830-07-01", [-57.65, -19.0], "Empire of Brazil", null, "Corumbá in 1830 is the Empire of Brazil's, not Bolivia's"],
    ["1830-07-01", [-54.8, -22.2], "Tekohá (Guarani)", "Paraguay", "the land north of the Apa in 1830, claimed by Paraguay"],
    ["1885-07-01", [-51.4, -22.1], "Tekohá (Guarani)", "Empire of Brazil", "the west of São Paulo in 1885 is still beyond the frontier"],
    ["1760-07-01", [-69, -45], "Aónikenk (Tehuelche)", "Viceroyalty of Peru", "Patagonia in 1760, claimed by the Viceroyalty of Peru"],
    ["1885-07-01", [-73.0, 0.5], "Karijona", "Colombia", "the Caquetá in 1885, claimed by Colombia"],
    ["1858-01-15", [-120.3, 50.7], "Secwepemc", "New Caledonia", "the Thompson on 15 January 1858 is claimed by New Caledonia: British Columbia begins on 19 November"],
    ["1858-12-01", [-120.3, 50.7], "Secwepemc", "British Columbia", "the Thompson on 1 December 1858, claimed by British Columbia"],
  ]) {
    await goTo(page, date, ll, 12, want);
    const h = await hitFull(page, ll);
    say(h && h.name === want && (h.claim || null) === claim, what, h);
  }
  say(errors.length === 0, "no error on the page with the claims of South America", errors);
  await close();
}

await browser.close();
console.log(bad ? `${bad} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(bad ? 1 : 0);
