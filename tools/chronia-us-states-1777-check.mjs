// The United States' state lines from 1777 (7 December 2026): the thirteen states are drawn as divisions of the United
// States from 1 January 1777, the first day the map draws it as one polity, and not from 3 September 1783, the first day
// of the Newberry Library's Atlas of Historical County Boundaries. Before 1784 the map had no state lines at all.
//   node tools/chronia-us-states-1777-check.mjs [base URL]   (serve the repository root, port 8123, for the page's part)
//   node tools/chronia-us-states-1777-check.mjs --data        (the data's part only: no browser, no server)
// The page's part had not been run when this was committed (7 December 2026): no local server could be started in that session, so its zoom and its
// expectations of the card are untested. Run it once against a served copy before relying on it.
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dataOnly = process.argv.includes("--data");
const base = process.argv.slice(2).find((a) => !a.startsWith("--")) || "http://localhost:8123/chronia/";
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) { bad++; console.log("FAIL " + what + (got === undefined ? "" : ": got " + JSON.stringify(got))); } };

const THIRTEEN = ["Connecticut", "Delaware", "Georgia", "Maryland", "Massachusetts", "New Hampshire", "New Jersey", "New York", "North Carolina", "Pennsylvania", "Rhode Island", "South Carolina", "Virginia"];
// What the committed data had on 1 July 1784 and 1 July 1800, before this change: nothing after 3 September 1783 moves.
const BEFORE = {
  1784: ["Connecticut", "Delaware", "Erie Triangle Unorganized Federal Territory", "Georgia", "Maryland", "Massachusetts", "New Hampshire", "New Jersey", "New York", "North Carolina", "Pennsylvania", "Rhode Island", "South Carolina", "Unorganized Federal Territory", "Virginia"],
  1800: ["Connecticut", "Delaware", "District of Columbia", "Georgia", "Kentucky", "Maryland", "Massachusetts", "Mississippi Territory", "New Hampshire", "New Jersey", "New York", "North Carolina", "Northwest Territory", "Pennsylvania", "Rhode Island", "South Carolina", "Tennessee", "Vermont", "Virginia"]
};

// Part 1: the data. Days count from 1 January 1886; the divisions layer reads 1 July of the year shown.
const DAY0 = Date.UTC(1886, 0, 1);
const julyDay = (y) => Math.round((Date.UTC(y, 6, 1) - DAY0) / 86400000);
const day = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 86400000);
const us = JSON.parse(readFileSync(resolve(here, "../chronia/data/divisions/us.json"), "utf8"));
const index = JSON.parse(readFileSync(resolve(here, "../chronia/data/divisions.json"), "utf8"));
const reg = index.regions.find((r) => r[0] === "us");
const inForce = (d) => us.rows.filter((r) => r[1] <= d && (r[2] === null || r[2] >= d));
const namesOn = (y) => inForce(julyDay(y)).map((r) => r[0]).sort();
const hasGeo = (r) => { const g = us.topo.objects.d.geometries[r[3]]; return !!g && g.type !== null && Array.isArray(g.arcs) && g.arcs.length > 0; };

say(reg && reg[2] === day(1777, 1, 1), "the region's first day is 1 January 1777", reg && reg[2]);
say(namesOn(1776).length === 0, "1 July 1776: no division", namesOn(1776));
for (const y of [1777, 1780, 1783]) {
  say(JSON.stringify(namesOn(y)) === JSON.stringify(THIRTEEN), "1 July " + y + ": exactly the thirteen states", namesOn(y));
  say(inForce(julyDay(y)).every(hasGeo), "1 July " + y + ": each has a geometry");
}
for (const y of [1784, 1800]) say(JSON.stringify(namesOn(y)) === JSON.stringify(BEFORE[y]), "1 July " + y + ": the spans are what they were", namesOn(y));
// the federal territory of the source's first day keeps that day
const erie = us.rows.filter((r) => r[0] === "Erie Triangle Unorganized Federal Territory");
say(erie.length > 0 && erie.every((r) => r[1] === day(1783, 9, 3)), "the Erie Triangle begins on 3 September 1783", erie.map((r) => r[1]));
say(inForce(day(1783, 9, 2)).length === 13 && inForce(day(1783, 9, 2)).every((r) => THIRTEEN.includes(r[0])), "2 September 1783: the thirteen only");

if (!dataOnly) {
  // Part 2: the page, in 1780 and in 1776, at Virginia and Maryland.
  const { createRequire } = await import("node:module");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ctx.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "0"); } catch (e) {} });
  await ctx.route(/wikipedia\.org|wikidata\.org|accounts\.google|googlesyndication|doubleclick|adtrafficquality/, (r) => r.fulfill({ status: 404, body: "" }));
  await ctx.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  const RICHMOND = [-77.44, 37.54], ANNAPOLIS = [-76.49, 38.98];
  const at = async (year) => {
    await page.evaluate((y) => { const c = window.__chronia; c.setFlat(true); c.setYear(y); c.setView(-77, 38.2, 60); }, year);
    await page.waitForTimeout(4000);
  };
  const under = (ll) => page.evaluate((ll) => { const q = window.__chronia.project(ll[0], ll[1]); return q ? window.__chronia.divisionAt(q[0], q[1]) : "off-screen"; }, ll);
  await at(1780);
  say(await under(RICHMOND) === "Virginia", "1780: Richmond's site is in Virginia", await under(RICHMOND));
  say(await under(ANNAPOLIS) === "Maryland", "1780: Annapolis is in Maryland", await under(ANNAPOLIS));
  const d80 = await page.evaluate(() => window.__chronia.divisions());
  say(d80.regions.some((r) => r.key === "us" && r.names.includes("Virginia") && r.lines > 0), "1780: the page has the United States' divisions with lines", d80);
  await at(1776);
  say(await under(RICHMOND) === null, "1776: no division under Richmond's site", await under(RICHMOND));
  say(await under(ANNAPOLIS) === null, "1776: no division under Annapolis", await under(ANNAPOLIS));
  say(errors.length === 0, "no page errors", errors);
  await browser.close();
}
console.log(n - bad + " of " + n + " checks passed" + (dataOnly ? " (the data's part only)" : ""));
process.exit(bad ? 1 : 0);
