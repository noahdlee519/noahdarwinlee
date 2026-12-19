// Checks that Europe's borders hold still across the seam of 1 January 1886: node tools/chronia-seam-view-check.mjs [base URL]
// Serve the built site first (node tools/build-chronia-site.mjs, then python3 -m http.server 8731 in chronia-site).
// The map to 1885 is the table's and from 1886 CShapes 2.0's, and nothing happened to these borders that night (Noah, 16
// December 2026: "the transition between 1885 and 1886 in europe has borders that are slightly changing all around. this needs to
// be rectified"). At each view below, along a border that did not move, the map is drawn on 31 December 1885 and on 1 January
// 1886 with the capitals, cities, seas, rivers, relief, grid, and divisions off, and the pixels that differ are counted. A
// border that turns from dotted to solid, or shifts by a pixel along its length, changes thousands. The names of the states are
// placed afresh on each map, so the boxes of their letters on either day are left out of the count (a name drawn twice is left
// out once, so some letters are counted). Before the seam was closed these views differed by 11,000 to 48,000 pixels; with the
// lines closed but still dotted on one side and simplified differently, by 3,100 to 14,000; now by 1,000 to 4,200, which is the
// letters, Liechtenstein's and Andorra's outlines, and the thin line of Bulgaria's border with the Ottoman Empire, which the two
// sides draw differently (the Rila Monastery's valley). tools/chronia-seam-check.mjs measures the same seam in square
// kilometres from the data.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8731/";
// [name, longitude, latitude, zoom, the most pixels that may differ of the 1200 by 900]
const VIEWS = [
  ["the Rhine, from Luxembourg to Lake Constance", 7.5, 48.6, 40, 4000],
  ["the Alps, from the Stelvio to Tarvisio", 11.2, 46.6, 40, 6000],
  ["the Pyrenees", 0.5, 42.7, 40, 2600],
  ["Russia's border with Germany and Austria-Hungary", 19.5, 51.5, 25, 2000],
  ["the Carpathians and the lower Danube", 25.5, 45.5, 25, 3500],
  ["Serbia, Montenegro, and Bosnia", 20, 43.6, 40, 6000],
  ["the Minho and the Douro, Portugal's border with Spain", -7, 41.2, 40, 2500]
];
const NAMES = ["German Empire", "French Third Republic", "Switzerland", "Luxembourg", "Belgium", "Netherlands", "Austria-Hungary", "Kingdom of Italy", "Kingdom of Spain", "Kingdom of Portugal", "Andorra", "Russian Empire", "Kingdom of Romania",
  "Kingdom of Serbia", "Principality of Montenegro", "Bosnia and Herzegovina", "Ottoman Empire", "Principality of Bulgaria", "Eastern Rumelia", "Kingdom of Greece", "Liechtenstein", "Monaco", "San Marino", "Denmark"];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "0"); } catch (e) {} });
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.evaluate(() => { for (const k of ["capitals", "cities", "seas", "water", "relief", "grid", "subdivisions"]) window.__chronia.setLayer(k, false); });
const fail = []; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail.push(m); };
const grab = async (date, lon, lat, z) => {
  await page.evaluate(([date, lon, lat, z]) => { window.__chronia.setYear(date); window.__chronia.setView(lon, lat, z); }, [date, lon, lat, z]);
  // The detailed lines of a file arrive after its first map, and the map is drawn again with them.
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !window.__chronia.rough(), null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.evaluate(([key, names]) => {
    const c = document.getElementById("globe"), boxes = [];
    for (const n of names) { const l = window.__chronia.labelBox(n); if (l && l[3]) for (const b of l[3]) boxes.push([b.x, b.y, b.w, b.h]); }
    (window.__seam = window.__seam || {})[key] = { px: c.getContext("2d").getImageData(0, 0, c.width, c.height), boxes };
  }, [date, NAMES]);
};
for (const [name, lon, lat, z, most] of VIEWS) {
  await grab("December 31, 1885", lon, lat, z);
  await grab("January 1, 1886", lon, lat, z);
  const n = await page.evaluate(() => {
    const A = window.__seam["December 31, 1885"], B = window.__seam["January 1, 1886"], a = A.px, b = B.px;
    if (a.width !== b.width || a.height !== b.height) return -1;
    // The letters' boxes of both days, a little widened, in the canvas's own pixels.
    const k = a.width / 1200, skip = new Uint8Array(a.width * a.height);
    for (const [x, y, w, h] of A.boxes.concat(B.boxes)) for (let j = Math.max(0, Math.floor((y - 8) * k)); j < Math.min(a.height, Math.ceil((y + h + 8) * k)); j++) for (let i = Math.max(0, Math.floor((x - 8) * k)); i < Math.min(a.width, Math.ceil((x + w + 8) * k)); i++) skip[j * a.width + i] = 1;
    let n = 0;
    for (let i = 0; i < a.data.length; i += 4) if (!skip[i >> 2] && Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 40) n++;
    // Counted in the page's own pixels, whatever the screen's density.
    return Math.round(n / (k * k));
  });
  ok(n >= 0 && n <= most, name + ": " + n + " pixels differ between 31 December 1885 and 1 January 1886 (at most " + most + ")");
}
ok(!errs.length, "no errors on the page" + (errs.length ? ": " + errs[0] : ""));
await browser.close();
console.log(fail.length ? fail.length + " FAILED" : "passed");
process.exit(fail.length ? 1 : 0);
