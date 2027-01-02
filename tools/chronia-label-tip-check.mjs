// CHRONIA: over the letters of a country's name on the map, the tip names the country, with its flag, and not the
// first-level division the letters happen to lie on.
// Serve the repository root first (python3 -m http.server 8123), then:
//   node tools/chronia-label-tip-check.mjs [http://localhost:8123/chronia/]
//
// Noah, 1 January 2027, with the pointer on UNITED STATES and the tip reading "Oklahoma, United States": "when you
// hover over the name label on the map of a country, it should show the country, not the subdivision. so if you hover
// here, it should have the little flag tooltip and the United States." A click on a name already opened what the name
// names (27 November 2026); the tip now says the same.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let bad = 0;
const ok = (c, what) => { console.log((c ? "ok   " : "FAIL ") + what); if (!c) bad++; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 860 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
await page.route(/wikipedia\.org|wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
await page.route(/functions\/v1\/|supabase\.co|googlesyndication|doubleclick/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.getByText("Skip the tour").click({ timeout: 3000 }).catch(() => {});

const tipAt = async (x, y) => {
  await page.mouse.move(x - 40, y - 30); await page.mouse.move(x, y, { steps: 4 });
  await page.waitForTimeout(500);
  return page.evaluate(() => { const t = document.getElementById("tip"); if (t.hidden) return null; const s = t.querySelector("small"); return { text: [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(""), small: s ? s.textContent : "", icon: (t.querySelector("svg") || { innerHTML: "" }).innerHTML }; });
};
const show = async (date, lon, lat, zoom) => {
  await page.evaluate(([date, lon, lat, zoom]) => { window.__chronia.setYear(date); window.__chronia.setView(lon, lat, zoom); }, [date, lon, lat, zoom]);
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.__chronia.ready(), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
};
// The letters of a state's name: the middle of each of its boxes that lies on the map and clear of the controls.
const letters = (name) => page.evaluate((name) => {
  const l = window.__chronia.labels().find((q) => q.kind === "polity" && q.name === name && q.boxes);
  return l ? l.boxes.map((b) => [b.x + b.w / 2, b.y + b.h / 2]).filter((p) => p[0] > 60 && p[0] < innerWidth - 60 && p[1] > 120 && p[1] < innerHeight - 160 && document.elementFromPoint(p[0], p[1]) === document.querySelector("canvas")) : null;
}, name);

await show("2026-06-15", -97, 38, 6);
ok(await page.evaluate(() => document.querySelector('input[data-layer="subdivisions"]').checked), "first-level divisions are shown");
// A point in the United States that no name lies on still names its state.
const plain = await page.evaluate(() => {
  const ls = window.__chronia.labels(), c = window.__chronia;
  for (const [lon, lat] of [[-99.5, 31.5], [-105.5, 39], [-89, 40], [-83.5, 32.7], [-100, 44.4], [-111.7, 34.2]]) {
    const p = c.project(lon, lat);
    if (!p || c.hitAt(p[0], p[1]) !== "United States") continue;
    if (ls.some((l) => l.box && p[0] >= l.box.x - 6 && p[0] <= l.box.x + l.box.w + 6 && p[1] >= l.box.y - 6 && p[1] <= l.box.y + l.box.h + 6)) continue;
    return p;
  }
  return null;
});
ok(!!plain, "found open land in the United States with no name on it");
const flagIcon = plain ? null : null;
if (plain) { const t = await tipAt(plain[0], plain[1]); ok(!!t && /, United States$/.test(t.text) && t.text !== "United States", "on open land the tip names the state and the country (" + (t && t.text) + ")"); }
const us = await letters("United States");
ok(us && us.length > 0, "UNITED STATES is written on the map (" + (us ? us.length : 0) + " boxes to try)");
let regionIcon = "";
if (plain) { const t = await tipAt(plain[0], plain[1]); regionIcon = t ? t.icon : ""; }
for (const p of (us || []).slice(0, 4)) {
  const t = await tipAt(p[0], p[1]);
  ok(!!t && t.text === "United States", "on the letters at " + Math.round(p[0]) + ", " + Math.round(p[1]) + " the tip reads United States (" + (t && t.text) + ")");
  ok(!!t && t.icon && t.icon !== regionIcon, "with the flag, not the division's mark");
}
// A click there still opens the country.
if (us && us.length) {
  await page.mouse.click(us[0][0], us[0][1]);
  await page.waitForTimeout(1200);
  const card = await page.evaluate(() => window.__chronia.card());
  ok(card && card.open && card.name === "United States", "a click on the letters opens the United States (" + (card && card.name) + ")");
  await page.keyboard.press("Escape");
}
// A name that lies on another state's land names its own state: POLAND in 1316, over its duchies.
await show(1316, 19.5, 52, 14);
const pl = await page.evaluate(() => {
  const c = window.__chronia, out = [];
  for (const l of c.labels()) {
    if (l.kind !== "polity" || !l.boxes || l.sea) continue;
    for (const b of l.boxes) { const x = b.x + b.w / 2, y = b.y + b.h / 2, under = c.hitAt(x, y); if (under && under !== l.name && x > 60 && x < innerWidth - 60 && y > 120 && y < innerHeight - 160 && document.elementFromPoint(x, y) === document.querySelector("canvas")) out.push([x, y, l.name, under]); }
  }
  return out;
});
ok(pl.length > 0, "in 1316 some name lies on another state's land (" + pl.slice(0, 3).map((p) => p[2] + " on " + p[3]).join("; ") + ")");
for (const p of pl.slice(0, 2)) { const t = await tipAt(p[0], p[1]); ok(!!t && t.text === p[2], "on " + p[2] + "'s letters over " + p[3] + " the tip reads " + p[2] + " (" + (t && t.text) + ")"); }
console.log("page errors: " + (errors.length ? errors.join(" | ") : "none"));
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
