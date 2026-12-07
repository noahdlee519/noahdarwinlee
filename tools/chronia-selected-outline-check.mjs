// The line round a selected state, and the wash round a followed one, follow the land as the map draws it.
// A state's shape is drawn on today's land and to its sources' coarse coasts, while the map draws the land of the date:
// in AD 928 the Fens are sea. Until 7 December 2026 the selected state's line was ruled along its shape, so England's
// ran straight across the Fens from Lincolnshire to Norfolk and left the Fens' own shore unlined (Noah, 7 December 2026),
// and a followed state's wash was cut along its shape too.
//
//   node tools/chronia-selected-outline-check.mjs <base URL>
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let bad = 0;
const ok = (c, what) => { console.log((c ? "ok   " : "FAIL ") + what); if (!c) bad++; };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
// (The page catches an error in a drawing and writes it to the console; the rest of that drawing, the names with it, is lost.)
page.on("console", (m) => { if (m.type() === "error" && /Error/.test(m.text())) errors.push(m.text().split("\n")[0]); });
await page.route(/wikipedia\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ title: "x", extract: "x" }) }));
await page.route(/functions\/v1\/|supabase\.co|googlesyndication|doubleclick/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.getByText("Skip the tour").click({ timeout: 5000 }).catch(() => {});
const settle = async (ms = 2500) => { await page.waitForTimeout(ms); await page.waitForFunction(() => window.__chronia.ready(), null, { timeout: 60000 }); };

// A window of the canvas: its pixels as [r, g, b] per point, and who holds each point of a grid of it.
const STEP = 6;
const grab = (box) => page.evaluate(([x0, y0, x1, y1]) => {
  const c = document.querySelector("canvas"), k = c.width / c.getBoundingClientRect().width, w = x1 - x0, h = y1 - y0;
  const d = c.getContext("2d").getImageData(Math.round(x0 * k), Math.round(y0 * k), Math.round(w * k), Math.round(h * k)).data, out = new Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (Math.round(y * k) * Math.round(w * k) + Math.round(x * k)) * 4, o = (y * w + x) * 3; out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; }
  return out;
}, box);
const holders = (box) => page.evaluate(([x0, y0, x1, y1, step]) => { const out = []; for (let y = y0; y < y1; y += step) { const row = []; for (let x = x0; x < x1; x += step) row.push(window.__chronia.hitAt(x, y)); out.push(row); } return out; }, [...box, STEP]);
const diffOf = (a, b, i) => Math.abs(a[i * 3] - b[i * 3]) + Math.abs(a[i * 3 + 1] - b[i * 3 + 1]) + Math.abs(a[i * 3 + 2] - b[i * 3 + 2]);

// 1. England selected in AD 928, over the Fens and the Wash. The page's own hit test will not do here (it reads the land
// at its coarse level, where the Fens are land), so the land as drawn is read from the picture: selecting a state tints
// its land a little, and rules the line in solid dark red.
{
  const box = [380, 190, 860, 630], w = box[2] - box[0], h = box[3] - box[1], NAME = "Kingdom of England";
  await page.evaluate(() => { window.__chronia.setYear("928"); window.__chronia.setView(0.1, 52.8, 60); });
  await settle(3500);
  await page.mouse.move(1000, 700);
  await settle(600);
  const plain = await grab(box);
  const seaAt = await page.evaluate(() => window.__chronia.project(1.0, 53.3)), si = (Math.round(seaAt[1] - box[1]) * w + Math.round(seaAt[0] - box[0])) * 3, sea = [plain[si], plain[si + 1], plain[si + 2]];
  const at = await page.evaluate(() => window.__chronia.project(-0.9, 52.4));
  await page.mouse.click(at[0], at[1]);
  await settle(1500);
  await page.mouse.move(1000, 700);
  await settle(600);
  ok((await page.evaluate(() => window.__chronia.selected())) === NAME, "AD 928: the Kingdom of England is selected");
  const now = await grab(box);
  const LINE = 2, TINT = 1, kind = new Uint8Array(w * h), isSea = new Uint8Array(w * h);
  let lines = 0, tints = 0;
  for (let i = 0; i < w * h; i++) {
    const d = diffOf(plain, now, i), wet = Math.abs(plain[i * 3] - sea[0]) + Math.abs(plain[i * 3 + 1] - sea[1]) + Math.abs(plain[i * 3 + 2] - sea[2]) < 60;
    // (The line's soft edge changes a point of sea a little too, which is not a tint.)
    if (d >= 110) { kind[i] = LINE; lines++; } else if (d >= 5 && !wet) { kind[i] = TINT; tints++; } else if (d < 5 && wet) isSea[i] = 1;
  }
  ok(lines > 400 && tints > 0.3 * w * h, `its land is tinted and the line round it is drawn (${tints} points of land and ${lines} of line in a window of ${w} by ${h})`);
  const anyNear = (x, y, r, f) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && f(yy * w + xx)) return true; } return false; };
  // Every point of the line lies against the state's land as drawn.
  let off = 0, offAt = null;
  for (let y = 5; y < h - 5; y++) for (let x = 5; x < w - 5; x++) {
    if (kind[y * w + x] !== LINE) continue;
    if (!anyNear(x, y, 4, (i) => kind[i] === TINT)) { off++; if (!offAt) offAt = [x + box[0], y + box[1]]; }
  }
  ok(off <= 0.01 * lines, `the line keeps to the edge of its land as the map draws it (${off} of ${lines} points have none of its land within 4 px` + (offAt ? `, such as (${offAt[0]}, ${offAt[1]})` : "") + ")");
  // And every stretch of its shore is lined: the Fens' too.
  let shore = 0, bare = 0, bareAt = null;
  for (let y = 6; y < h - 6; y += 2) for (let x = 6; x < w - 6; x += 2) {
    if (kind[y * w + x] !== TINT || !anyNear(x, y, 3, (i) => isSea[i] === 1)) continue;
    shore++;
    if (!anyNear(x, y, 5, (i) => kind[i] === LINE)) { bare++; if (!bareAt) bareAt = [x + box[0], y + box[1]]; }
  }
  // (The state's own name lies over the line where it crosses the shore, here at the foot of the Fens.)
  ok(shore > 300 && bare <= 0.04 * shore, `every stretch of its shore is lined (${bare} of ${shore} points of its land beside the sea have no line within 5 px` + (bareAt ? `, such as (${bareAt[0]}, ${bareAt[1]})` : "") + ")");
}

// 2. Britain followed through time: the wash lies on the land of the states beyond it (Ireland's and West Francia: the
// Welsh kingdoms are its subjects in these years, and keep their colours), and on none of England's.
{
  await page.locator("#card-follow-btn").click();
  await page.waitForFunction(() => !document.getElementById("follow").hidden, null, { timeout: 10000 });
  // The camera flies to the land and the years begin to play; they are then stopped where they stand.
  await page.waitForFunction(() => window.__chronia.playing(), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.keyboard.press("p");
  // The camera rides a spring, and comes to rest a while after the years stop.
  const viewNow = () => page.evaluate(() => { const v = window.__chronia.view; return [v.lon, v.lat, v.zoom].join(); });
  for (let k = 0, last = ""; k < 40; k++) { await page.waitForTimeout(700); const v = await viewNow(); if (v === last) break; last = v; }
  await settle(800);
  const playing = await page.evaluate(() => window.__chronia.playing());
  const box = [300, 130, 1000, 640], w = box[2] - box[0], h = box[3] - box[1];
  await page.mouse.move(1000, 700);
  await settle(600);
  const shown = await page.evaluate(() => window.__chronia.shown());
  const washed = await grab(box), who = await holders(box);
  await page.locator("#follow-stop").click();
  await settle(1500);
  ok(!playing && (await page.evaluate(() => window.__chronia.shown())) === shown, `following Britain, stopped at ${shown}, and the same date with the following ended`);
  const plain = await grab(box);
  const name = (await page.evaluate(() => document.getElementById("follow-name").textContent)) || "Kingdom of England";
  let own = 0, ownWashed = 0, others = 0, othersPlain = 0, at = null;
  who.forEach((row, gy) => row.forEach((n, gx) => {
    const x = gx * STEP, y = gy * STEP;
    if (!n || x >= w || y >= h) return;
    // (The hit test takes a bay or an estuary for the land beside it; the sea is never washed.)
    const pi = (y * w + x) * 3;
    if (plain[pi] < plain[pi + 1] + 2) return; // the sea and the rings along its shore are cool; every land colour is warm
    // The middle of a point's neighbourhood, so that a name or a border through it does not decide.
    let d = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) d.push(diffOf(plain, washed, yy * w + xx)); }
    d.sort((a, b) => a - b);
    const mid = d[d.length >> 1];
    if (n === name) { own++; if (mid > 12) { ownWashed++; if (!at) at = [x + box[0], y + box[1]]; } }
    else if (/^Kingdom of (Munster|Leinster)$|^West Francia$|^Connacht$/.test(n)) { others++; if (mid <= 4) othersPlain++; }
  }));
  ok(own > 200 && ownWashed <= 0.01 * own, `none of the wash lies on the ${name}'s land as drawn (${ownWashed} of ${own} points are washed` + (at ? `, such as (${at[0]}, ${at[1]})` : "") + ")");
  ok(others > 100 && othersPlain <= 0.05 * others, `the other states' land is washed (${othersPlain} of ${others} points are not)`);
}
// 3. A state of the years from 1886, on the globe from afar: the Russian Empire in 1900, which reaches past the antimeridian.
{
  await page.keyboard.press("Escape");
  await page.evaluate(() => { window.__chronia.setYear("1900"); window.__chronia.setView(60, 55, 2.6); });
  await settle(3500);
  const box = [300, 150, 700, 420], w = box[2] - box[0], h = box[3] - box[1];
  await page.mouse.move(1000, 700);
  await settle(600);
  const plain = await grab(box);
  const at = await page.evaluate(() => window.__chronia.project(60, 58));
  await page.mouse.click(at[0], at[1]);
  await settle(2500);
  await page.mouse.move(1000, 700);
  await settle(600);
  const now = await grab(box);
  // The line's own dark red (#8c2a1a), where there was none before.
  const red = (a, i) => Math.abs(a[i * 3] - 140) + Math.abs(a[i * 3 + 1] - 42) + Math.abs(a[i * 3 + 2] - 26) < 45;
  let lines = 0;
  for (let i = 0; i < w * h; i++) if (red(now, i) && !red(plain, i)) lines++;
  ok((await page.evaluate(() => window.__chronia.selected())) === "Russian Empire" && lines > 300, `1900, from afar: the Russian Empire is selected and lined (${lines} points of line in a window of ${w} by ${h})`);
}
ok(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : ""));
await browser.close();
console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);
