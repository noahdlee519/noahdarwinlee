// Checks the timeline's rubber band under a trackpad's scroll: node tools/chronia-band-check.mjs [base URL]
// Serve the repository root first (python3 -m http.server 8123).
// A trackpad sends wheel events while the fingers move and goes on sending them, ever smaller, for a second or
// more after they lift (its glide). The band must hold while the fingers pull, spring back as soon as they
// lift, and only bounce when a glide runs into an end.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); } catch (e) {} });
await page.route(/wikipedia\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });

// A glide as a trackpad sends it: whole pixels, from `v` px a step, losing 4% a step, down to a long tail of ones.
const glideOf = (v) => { const out = []; for (let x = v; x >= 0.5; x *= 0.96) out.push(Math.max(1, Math.round(x))); for (let i = 0; i < 25; i++) out.push(1); return out; };
const rep = (n, f) => Array.from({ length: n }, (_, i) => (typeof f === "function" ? f(i) : f));
// Sends the steps 16 ms apart (or a step given as [px, ms], that long before the next) at the track and samples the band's stretch (px) every frame.
// Returns the samples as [ms, stretch, step index or -1 once the steps are over].
const run = (steps, tailMs = 400) => page.evaluate(async ([steps, tailMs]) => {
  const track = document.getElementById("track"), range = document.getElementById("range") || document.querySelector("#track input[type=range]");
  const bandNow = () => { const m = /translateX\(([-\d.]+)px\)/.exec(range.style.transform || ""); return m ? +m[1] : 0; };
  const r = track.getBoundingClientRect(), out = [], t0 = performance.now();
  let i = 0, done = false;
  const sample = () => { out.push([Math.round(performance.now() - t0), bandNow(), done ? -1 : i]); if (!done || performance.now() < endAt) requestAnimationFrame(sample); else finish(); };
  let endAt = Infinity, finish;
  const p = new Promise((res) => { finish = res; });
  requestAnimationFrame(sample);
  for (; i < steps.length; i++) {
    track.dispatchEvent(new WheelEvent("wheel", { deltaX: Array.isArray(steps[i]) ? steps[i][0] : steps[i], deltaY: 0, deltaMode: 0, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    await new Promise((res) => setTimeout(res, Array.isArray(steps[i]) ? steps[i][1] : 16));
  }
  done = true; endAt = performance.now() + tailMs;
  await p;
  return out;
}, [steps, tailMs]);
const toEnd = () => page.evaluate(() => { window.__chronia.setYear("2099-12-31"); });
const settle = () => page.waitForTimeout(500);
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what); };
const stretched = (s) => Math.abs(s[1]) > 1;
// How long after sample index `from` the band is still stretched.
const heldAfter = (samples, pred) => { const a = samples.find(pred); if (!a) return 0; const later = samples.filter((s) => s[0] >= a[0] && stretched(s)); return later.length ? later[later.length - 1][0] - a[0] : 0; };

// 1. The fingers pull past the present for half a second, a little unevenly, then lift at speed.
for (const [name, speed] of [["a fast pull", 24], ["a slow pull", 6]]) {
  await toEnd(); await settle();
  const pull = rep(32, (i) => speed + (i % 3 === 0 ? 2 : i % 3 === 1 ? -1 : 0)), glide = glideOf(speed);
  const s = await run(pull.concat(glide));
  const during = s.filter((x) => x[2] >= 8 && x[2] < pull.length);
  say(during.length > 5 && during.every(stretched), name + " holds the band while the fingers pull (least stretch " + Math.min(...during.map((x) => Math.abs(x[1]))).toFixed(1) + " px)");
  const held = heldAfter(s, (x) => x[2] >= pull.length);
  say(held <= 250, name + ": the band is back " + held + " ms after the fingers lift (at most 250), though the glide lasts " + glide.length * 16 + " ms");
}
// 2. A glide runs into the end: the fingers lifted before the window got there.
for (const [name, speed] of [["a fast glide", 60], ["a slow glide", 12]]) {
  await toEnd(); await settle();
  await run(rep(10, -20), 300); // back from the end, by 200 px
  await settle();
  const s = await run(glideOf(speed));
  const first = s.find(stretched);
  const held = first ? heldAfter(s, (x) => x === first) : 0;
  say(held <= 350, name + " into the end: stretched for " + held + " ms (at most 350), peak " + Math.max(0, ...s.map((x) => Math.abs(x[1]))).toFixed(1) + " px");
  say(!stretched(s[s.length - 1]), name + " into the end: at rest afterwards");
}
// 3. Fingers that slow down and pull again, without lifting: the band stretches again.
{
  await toEnd(); await settle();
  const s = await run(rep(12, 20).concat([18, 15, 12, 9, 7, 5, 4], rep(20, 22)), 300);
  const again = s.filter((x) => x[2] >= 12 + 7 + 8 && x[2] >= 0);
  say(again.length > 3 && again.every(stretched), "a pull that slows and goes on stretches the band again");
  say(!stretched(s[s.length - 1]), "and it is at rest 300 ms after the scrolling stops");
}
// 4. A slow, steady pull (two pixels a step) still stretches the band, and a glide's tail of even steps doesn't.
{
  await toEnd(); await settle();
  const s = await run(rep(30, 2), 300);
  say(s.filter((x) => x[2] >= 12).every(stretched), "a slow, even pull stretches the band (" + Math.max(...s.map((x) => Math.abs(x[1]))).toFixed(1) + " px)");
  await toEnd(); await settle();
  await run(rep(3, -8), 300); await settle(); // back by 24 px, so the glide arrives in its tail
  const g = await run([6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3].concat(rep(14, 2), rep(25, 1)));
  const first = g.find(stretched), held = first ? heldAfter(g, (x) => x === first) : 0;
  say(held <= 350, "a glide that arrives in its tail: stretched for " + held + " ms (at most 350)");
}
// 5. A slow drag at the end never lets go until the fingers do: no spring back and stretch again (a stutter).
{
  const never = (s, from) => s.filter((x) => x[2] >= from).every(stretched);
  await toEnd(); await settle();
  let s = await run(rep(30, (i) => [1 + (i * 7 % 3 === 0 ? 1 : 0), 60 + (i * 37 % 90)]), 200);
  say(never(s, 3), "a slow drag in sparse steps (60 to 150 ms apart) holds the band throughout");
  await toEnd(); await settle();
  s = await run(rep(80, (i) => [2, 1, 2, 2, 1, 1, 2, 1, 1, 1, 2, 1, 3, 2, 2, 1][i % 16]), 200);
  say(never(s, 6), "a slow, uneven drag (1 to 3 px a step) holds the band throughout");
  await toEnd(); await settle();
  s = await run(rep(10, 20).concat([16, 12, 9, 6, 4, 3], rep(60, (i) => [[2, 40], [1, 70], [2, 35], [1, 90], [1, 55]][i % 5])), 200);
  say(never(s, 6), "a pull that slows to a crawl and goes on holds the band throughout");
  say(!stretched(s[s.length - 1]) || (await run([], 400)).every((x) => !stretched(x) || x[0] < 250), "and lets go within 0.45 seconds of the last step");
}
console.log("page errors: " + (errors.length ? errors.join(" | ") : "none"));
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
