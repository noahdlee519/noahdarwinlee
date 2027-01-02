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
// 6. Fingers that turn round while the band is stretched (Noah's recording of 1 January 2027: the bar stretched 17 px
//    past the present, then in one frame stood 8 px the other way, a jump of 25 px, and wandered off toward the past).
//    The turn lets the stretch out first, by as much as the fingers go back; only what is left over moves the window.
{
  // Where the strip of years stands, in px from its place at rest at the end: the stretch and the window together.
  const shiftOf = () => page.evaluate(() => { const m = /translateX\(([-\d.]+)px\)/.exec(document.getElementById("ticks-strip").style.transform || ""); return m ? +m[1] : 0; });
  const markerOff = () => page.evaluate(() => document.getElementById("range").classList.contains("is-off"));
  await toEnd(); await settle();
  const rest = await shiftOf();
  await run(rep(12, 20), 0);
  const pulled = (await shiftOf()) - rest;
  await run([-3], 0);
  const after = (await shiftOf()) - rest;
  say(pulled < -10 && Math.abs(after - pulled) <= 3.5, "a step of 3 px back while stretched moves the years by at most 3 px (they stood at " + pulled.toFixed(1) + " px, then " + after.toFixed(1) + ")");
  await settle();
  // A pull with a small step back in every five (an unsteady hand) never takes the window off the end.
  await toEnd(); await settle();
  const s = await page.evaluate(async ([steps, rest]) => {
    const track = document.getElementById("track"), strip = document.getElementById("ticks-strip"), r = track.getBoundingClientRect(), out = [];
    const at = () => { const m = /translateX\(([-\d.]+)px\)/.exec(strip.style.transform || ""); return (m ? +m[1] : 0) - rest; };
    for (const d of steps) {
      track.dispatchEvent(new WheelEvent("wheel", { deltaX: d, deltaY: 0, deltaMode: 0, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      out.push(at());
      await new Promise((res) => setTimeout(res, 16));
    }
    return out;
  }, [rep(60, (i) => (i % 5 === 4 ? -4 : 12 + (i % 3))), rest]);
  say(Math.max(...s.slice(5)) <= 0.5, "a pull with a small step back in every five never leaves the end (furthest toward the past " + Math.max(...s.slice(5)).toFixed(1) + " px)");
  say(Math.max(...s.slice(1).map((v, i) => Math.abs(v - s[i]))) <= 6, "and the years never jump (largest step " + Math.max(...s.slice(1).map((v, i) => Math.abs(v - s[i]))).toFixed(1) + " px)");
  await settle();
  // A real turn: 200 px into the end, then 600 px back. The window ends about 400 px toward the past, and no step of
  // the years is larger than the fingers' own.
  await toEnd(); await settle();
  const t = await page.evaluate(async ([steps, rest]) => {
    const track = document.getElementById("track"), strip = document.getElementById("ticks-strip"), r = track.getBoundingClientRect(), out = [];
    const at = () => { const m = /translateX\(([-\d.]+)px\)/.exec(strip.style.transform || ""); return (m ? +m[1] : 0) - rest; };
    for (const d of steps) {
      track.dispatchEvent(new WheelEvent("wheel", { deltaX: d, deltaY: 0, deltaMode: 0, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      out.push(at());
      await new Promise((res) => setTimeout(res, 16));
    }
    return out;
  }, [rep(10, 20).concat(rep(30, -20)), rest]);
  const last = t[t.length - 1], big = Math.max(...t.slice(1).map((v, i) => Math.abs(v - t[i])));
  say(last > 380 && last < 420, "a real turn, 200 px in and 600 px back, leaves the window 400 px toward the past (" + last.toFixed(0) + ")");
  say(big <= 20.5, "and no step of the years is larger than the fingers' 20 px (largest " + big.toFixed(1) + ")");
  await settle();
  // 7. The marker leaves as the years do: scrolled 4 px off the end it is still there, 4 px further on, and it is
  //    gone only when all of its 18 px are past the end.
  await toEnd(); await settle();
  const markerAt = () => page.evaluate(() => { const r = document.getElementById("range"), m = /translateX\(([-\d.]+)px\)/.exec(r.style.transform || ""); return m ? +m[1] : 0; });
  await run([-4], 0);
  say(!(await markerOff()) && Math.abs((await markerAt()) - 4) < 0.6, "scrolled 4 px toward the past from the end, the marker is still shown, 4 px on (" + (await markerAt()).toFixed(1) + " px, hidden: " + (await markerOff()) + ")");
  await run(rep(3, -10), 0);
  say(await markerOff(), "and 34 px on it is gone");
  await settle();
}
// 8. A hand that pushes along the bar at a slant (Noah, 1 January 2027, fingers going one way only, toward the future,
//    on a trackpad: the bar wandered toward the past). Curling fingers move down and left at once; where the downward
//    part was the larger the page took it alone, and down reads as toward the past. The bar lies sideways, so a
//    gesture with a real sideways part is read by that part, and a gesture keeps the axis it began on.
{
  const send = (pairs) => page.evaluate(async (pairs) => {
    const track = document.getElementById("track"), strip = document.getElementById("ticks-strip"), range = document.getElementById("range"), r = track.getBoundingClientRect(), out = [];
    const num = (el) => { const m = /translateX\(([-\d.]+)px\)/.exec(el.style.transform || ""); return m ? +m[1] : 0; };
    const x0 = num(strip);
    for (const [dx, dy] of pairs) {
      track.dispatchEvent(new WheelEvent("wheel", { deltaX: dx, deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
      out.push(num(strip) - x0);
      await new Promise((res) => setTimeout(res, 16));
    }
    return out;
  }, pairs);
  const mid = async () => { await page.evaluate(() => window.__chronia.setYear(1600)); await page.waitForFunction(() => window.__chronia.ready()); await settle(); };
  await mid();
  let m = await send(rep(30, [6, -8]));
  say(m[m.length - 1] < -150, "in the middle, thirty steps of 6 px sideways and 8 px down move the years toward the future (" + m[m.length - 1].toFixed(0) + " px; the strip goes left)");
  await mid();
  m = await send(rep(40, (i) => [6, i % 2 ? -8 : -5]));
  const back = Math.max(0, ...m.slice(1).map((v, i) => v - m[i]));
  say(back < 0.5, "a slant that wavers about 45 degrees never steps backward (largest step back " + back.toFixed(1) + " px)");
  await toEnd(); await settle();
  m = await send(rep(40, (i) => [6, i % 2 ? -8 : -5]));
  say(Math.max(...m) <= 0.5 && m[m.length - 1] < -5, "at the end the same hand stretches the band and never leaves the end (furthest toward the past " + Math.max(...m).toFixed(1) + " px, stretch " + m[m.length - 1].toFixed(1) + ")");
  await settle();
  await mid();
  m = await send(rep(10, [0, 40]));
  say(m[m.length - 1] < -350, "a mouse wheel, up and down only, still moves the years (" + m[m.length - 1].toFixed(0) + " px)");
  await page.waitForTimeout(400);
  m = await send(rep(20, [2, -12]));
  say(m[m.length - 1] > 200, "and so does a two-finger scroll straight down with a little drift sideways, by its downward part (" + m[m.length - 1].toFixed(0) + " px)");
  await settle();
}
console.log("page errors: " + (errors.length ? errors.join(" | ") : "none"));
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
