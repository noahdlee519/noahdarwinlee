// CHRONIA: the tint over a hovered or selected piece of disputed land is even, and stays inside it.
// Serve the repository root first (python3 -m http.server 8123), then:
//   node tools/chronia-hover-check.mjs [http://localhost:8123/chronia/]
//
// The tint is the land's fill plus a wide stroke along its coast, which covers the strip where a state's colour runs on
// past its drawn coast to the land's. The stroke was kept off the land of states, peoples, and unnamed land, but not off
// disputed land, which is drawn in stripes apart from those: over Kherson Oblast it tinted the land along the coast
// twice, in blobs with round ends, and Crimea's ran on into Kherson (Noah, 6 December 2026).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
let bad = 0;
const ok = (c, what) => { console.log((c ? "ok   " : "FAIL ") + what); if (!c) bad++; };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1244, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/wikipedia\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ title: "x", extract: "x" }) }));
await page.route(/functions\/v1\/|supabase\.co|googlesyndication|doubleclick/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.getByText("Skip the tour").click({ timeout: 5000 }).catch(() => {});
await page.evaluate(() => { window.__chronia.setYear("2026-11-30"); window.__chronia.setView(34.4, 46.3, 52); });
await page.waitForTimeout(3500);
await page.waitForFunction(() => window.__chronia.ready(), null, { timeout: 60000 });

// The map's pixels (the canvas, so the name plate over the map is not in them), and each grid point's land.
const grab = () => page.evaluate(() => {
  const c = document.querySelector("canvas"), k = c.width / c.getBoundingClientRect().width, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, out = [];
  for (let y = 110; y <= 600; y += 12) for (let x = 20; x <= 1220; x += 12) { const i = (Math.round(y * k) * c.width + Math.round(x * k)) * 4; out.push(d[i] + d[i + 1] + d[i + 2]); }
  return out;
});
const names = await page.evaluate(() => { const out = []; for (let y = 110; y <= 600; y += 12) for (let x = 20; x <= 1220; x += 12) out.push(window.__chronia.hitAt(x, y)); return out; });
const at = async (lon, lat) => page.evaluate(([lon, lat]) => window.__chronia.project(lon, lat), [lon, lat]);
const hover = async (lon, lat) => { const p = await at(lon, lat); await page.mouse.move(p[0], p[1], { steps: 5 }); await page.waitForTimeout(900); };

await hover(36.6, 45.9); // the Sea of Azov: nothing hovered
const plain = await grab();
// How much darker each of a land's points is than with nothing hovered (water inside it, a lake or the Syvash, takes no
// tint, and so does the sea within a land's drawn shape; both are left out by counting only the points that changed.
// The middle of the spread is compared, since a point on the land's edge takes part of the tint).
const tintOf = (now, name) => {
  const d = [];
  names.forEach((n, i) => { if (n === name) d.push(plain[i] - now[i]); });
  const on = d.filter((v) => Math.abs(v) > 3).sort((a, b) => a - b);
  return { n: d.length, on: on.length, mid: on.length ? on[on.length >> 1] : 0, hi: on.length ? on[Math.floor(on.length * 0.97)] : 0, lo: on.length ? on[Math.floor(on.length * 0.15)] : 0 };
};
for (const [name, lon, lat] of [["Kherson Oblast", 33.6, 46.6], ["Zaporizhzhia Oblast", 35.6, 47.2], ["Crimea", 34.2, 45.2]]) {
  await hover(lon, lat);
  const now = await grab(), s = tintOf(now, name);
  ok(s.on > 0.5 * s.n && s.mid > 8, `${name}: hovered, its land is tinted (${s.on} of ${s.n} points, darker by ${s.mid} of 765 at the middle)`);
  // (The two stripes' colours and the fine line between them take the tint a little differently: 39 to 56 of 765 here.)
  ok(s.hi <= 1.25 * s.mid && s.lo >= 0.6 * s.mid, `${name}: the tint is even across it (darker by ${s.lo} to ${s.hi})`);
  for (const other of ["Kherson Oblast", "Zaporizhzhia Oblast", "Crimea"]) {
    if (other === name) continue;
    const o = tintOf(now, other);
    ok(o.on === 0, `${name}: none of its tint on ${other} (${o.on} of ${o.n} points changed)`);
  }
}
ok(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : ""));
await browser.close();
console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);
