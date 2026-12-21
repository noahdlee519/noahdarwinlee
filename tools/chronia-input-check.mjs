// Checks how CHRONIA's map answers the wheel, the arrow keys, and the space bar (20 December 2026, after a reader's notes of
// 15 December 2026: zooming "feels pretty slow and draggy"; with the arrow keys "the UX could be smoother and slightly
// slower"; and "the space bar doesn't 'unpause'" after a click on the timeline or a country).
// Serve the built site first (node tools/build-chronia-site.mjs, then python3 -m http.server 8731 in chronia-site), then:
//   node tools/chronia-input-check.mjs [base URL]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8731/";
const browser = await chromium.launch();
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || got === undefined ? "" : ": " + got)); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

async function open(reduce) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: reduce ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "0"); } catch (e) {} });
  await page.route(/wikipedia\.org|wikidata\.org/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ title: "x", extract: "An extract." }) }));
  await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base + "?y=1750-07", { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  await page.evaluate(() => window.__chronia.setView(10, 48, 4));
  await page.waitForTimeout(2500);
  return page;
}
const zoom = (page) => page.evaluate(() => window.__chronia.view.zoom);
const wheel = (page, dy, ctrl) => page.evaluate(([dy, ctrl]) => {
  const c = document.getElementById("globe"), r = c.getBoundingClientRect();
  c.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, deltaMode: 0, ctrlKey: !!ctrl, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
  return window.__chronia.view.zoom;
}, [dy, ctrl]);

// 1. The wheel: eased, 30% a notch, and turns add up.
{
  const page = await open(false);
  const z0 = await zoom(page), atOnce = await wheel(page, -100);
  say(near(atOnce, z0, 1e-9), "a notch of the wheel does not set the zoom at once", atOnce + " from " + z0);
  // Every frame of it: the zoom never goes the wrong way (the first frame did, when its time was earlier than the wheel's).
  const seen = await page.evaluate(() => new Promise((res) => { const out = []; const t0 = performance.now(); const f = () => { out.push(window.__chronia.view.zoom); if (performance.now() - t0 < 60) requestAnimationFrame(f); else res(out); }; requestAnimationFrame(f); }));
  say(seen.every((z, i) => z >= (i ? seen[i - 1] : z0) - 1e-9), "and the zoom never steps back on the way in", seen.map((z) => z.toFixed(3)).join(" "));
  const mid = await zoom(page);
  await page.waitForTimeout(700);
  const z1 = await zoom(page);
  say(mid > z0 * 1.01 && mid < z1 * 0.995, "it is under way after a twentieth of a second, and not yet there", mid + " between " + z0 + " and " + z1);
  say(near(z1 / z0, Math.exp(0.26), 0.01), "and comes to rest 30% closer", (z1 / z0).toFixed(4));
  await wheel(page, -100); await page.waitForTimeout(30); await wheel(page, -100);
  await page.waitForTimeout(800);
  const z2 = await zoom(page);
  say(near(z2 / z1, Math.exp(0.52), 0.02), "two notches in quick succession add up", (z2 / z1).toFixed(4));
  // A trackpad's pinch (wheel events with Ctrl) follows the fingers: at once, and at the browsers' rate.
  const z3 = await wheel(page, -10, true);
  say(near(z3 / z2, Math.exp(0.1), 0.005), "a trackpad's pinch zooms at once, by its own rate", (z3 / z2).toFixed(4));
  // One event counts for 260 pixels at most.
  await wheel(page, 5000); await page.waitForTimeout(900);
  const z4 = await zoom(page);
  say(near(z3 / z4, Math.exp(0.0026 * 260), 0.03), "one huge turn of a free-spinning wheel counts for 260 pixels", (z3 / z4).toFixed(4));
  // The names are carried through a zoom, not laid out afresh in every frame.
  await page.evaluate(() => window.__chronia.setView(10, 48, 6));
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => window.__chronia.perfState().labels);
  for (let i = 0; i < 24; i++) { await wheel(page, -12); await page.waitForTimeout(25); }
  await page.waitForTimeout(120);
  const after = await page.evaluate(() => window.__chronia.perfState().labels);
  const laid = after.layouts - before.layouts, carried = after.carried - before.carried;
  say(carried >= 3 && carried > laid, "during a zoom the names are carried in more frames than they are laid out afresh", "carried " + carried + ", laid out " + laid);
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await page.close();
}

// 2. With reduced motion the wheel sets the zoom at once.
{
  const page = await open(true);
  const z0 = await zoom(page), z1 = await wheel(page, -100);
  say(near(z1 / z0, Math.exp(0.26), 0.005), "with reduced motion a notch zooms at once", (z1 / z0).toFixed(4));
  const p0 = await page.evaluate(() => window.__chronia.project(10, 48));
  await page.keyboard.press("ArrowRight");
  const p1 = await page.evaluate(() => window.__chronia.project(10, 48));
  say(near(p0[0] - p1[0], 80, 2), "and an arrow key steps the map a tenth of the shorter side at once", (p0[0] - p1[0]).toFixed(1));
  await page.close();
}

// 3. The arrow keys: an even speed while held, the same east as north, a glide to rest, and a tap about a tenth of the side.
{
  const page = await open(false);
  const at = () => page.evaluate(() => { const p = window.__chronia.project(10, 48); return [p[0], p[1], performance.now()]; });
  const home = async () => { await page.evaluate(() => window.__chronia.setView(10, 48, 4)); await page.waitForTimeout(700); };
  // At rest: the place has not moved over three looks in a row, a fifth of a second after the key (a slow first frame is not rest).
  const rest = async () => { await page.waitForTimeout(200); let a = await at(), still = 0; for (let i = 0; i < 40; i++) { await page.waitForTimeout(120); const b = await at(); still = Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05 ? still + 1 : 0; if (still >= 3) return b; a = b; } return null; };
  const where = () => page.evaluate(() => ({ lon: window.__chronia.view.lon, lat: window.__chronia.view.lat, km: window.__chronia.scale().kmPerPx, t: performance.now() }));
  // The speed of the middle of the screen from 0.4 to 1.3 seconds into a hold, in pixels a second.
  const held = async (keys, axis) => {
    await home();
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(400);
    const a = await where();
    await page.waitForTimeout(900);
    const b = await where();
    for (const k of keys.slice().reverse()) await page.keyboard.up(k);
    const end = await rest();
    // The move of the middle of the screen, in pixels: a degree is 111.195 km, and a degree east that times the cosine of the latitude.
    const perDeg = 111.195 / a.km, sec = (b.t - a.t) / 1000, cos = Math.cos((a.lat + b.lat) / 2 * Math.PI / 180);
    const vx = (a.lon - b.lon) * cos * perDeg / sec, vy = (b.lat - a.lat) * perDeg / sec;
    return { v: Math.abs(axis ? vy : vx), vx: vx, vy: vy, rested: !!end };
  };
  await page.locator("#globe").focus();
  // 0.6 of the shorter side (800 pixels) a second is 480 pixels a second.
  const east = await held(["ArrowRight"], 0);
  say(near(east.v, 480, 60), "a held arrow key moves the map 0.6 of the screen's shorter side a second", east.v.toFixed(0) + " px a second");
  say(east.rested, "and it comes to rest when the key is let go");
  const north = await held(["ArrowUp"], 1);
  say(near(north.v / east.v, 1, 0.1), "north and south at the same speed as east and west, at Europe's latitude", north.v.toFixed(0) + " and " + east.v.toFixed(0));
  const both = await held(["ArrowLeft", "ArrowUp"], 0);
  say(both.vx > 250 && both.vy > 250 && near(both.vx / both.vy, 1, 0.15) && near(Math.hypot(both.vx, both.vy), 480, 70), "two arrow keys held together move it aslant, no faster", both.vx.toFixed(0) + ", " + both.vy.toFixed(0));
  const fast = await held(["Shift", "ArrowRight"], 0);
  say(near(fast.v / east.v, 2.5, 0.3), "and with Shift it goes two and a half times as fast", (fast.v / east.v).toFixed(2));
  // No wait for the keyboard's repeat: the map is under way a fifth of a second after the key goes down.
  await home();
  const p0 = await at();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(220);
  const p1 = await at();
  await page.waitForTimeout(300);
  const p2 = await at();
  await page.keyboard.up("ArrowRight");
  say(p0[0] - p1[0] > 25 && p1[0] - p2[0] > 60, "a held key moves the map from the start, with no wait for the keyboard's repeat", (p0[0] - p1[0]).toFixed(0) + " then " + (p1[0] - p2[0]).toFixed(0));
  await rest();
  // A tap.
  await home();
  const q0 = await at();
  await page.keyboard.press("ArrowDown");
  const q1 = await rest();
  say(q1 && q0[1] - q1[1] > 50 && q0[1] - q1[1] < 130, "a tap moves the map about a tenth of the shorter side", q1 ? (q0[1] - q1[1]).toFixed(1) + " px" : "never came to rest");
  // A drag keeps the place under the pointer, east and west as well as north and south.
  await home();
  const d0 = await at();
  await page.mouse.move(d0[0], d0[1]); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(d0[0] + i * 10, d0[1]);
  const d1 = await at();
  for (let i = 1; i <= 10; i++) await page.mouse.move(d0[0] + 100, d0[1] + i * 10);
  const d2 = await at();
  await page.mouse.up();
  say(near(d1[0] - d0[0], 100, 3) && near(d2[1] - d1[1], 100, 3), "a drag of 100 pixels moves the place under the pointer 100 pixels, east as well as south", (d1[0] - d0[0]).toFixed(1) + " and " + (d2[1] - d1[1]).toFixed(1));
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await page.close();
}

// 4. The space bar plays and pauses, wherever the pointer last clicked.
{
  const page = await open(false);
  const playing = () => page.evaluate(() => !!window.__chronia.playing());
  // After a click on the timeline (the slider keeps the focus).
  const tr = await page.locator("#track").boundingBox();
  await page.mouse.click(tr.x + tr.width * 0.4, tr.y + tr.height / 2);
  await page.waitForTimeout(600);
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  say(await playing(), "after a click on the timeline the space bar plays");
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  say(!(await playing()), "and pauses again");
  // After a click on a country, with its card open.
  const pt = await page.evaluate(() => window.__chronia.project(2.5, 47));
  await page.mouse.click(pt[0], pt[1]);
  await page.waitForTimeout(900);
  const open1 = await page.evaluate(() => window.__chronia.card().open);
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  say(open1 && (await playing()), "after a click on the map, with a card open, the space bar plays");
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  say(!(await playing()), "and pauses");
  // After a click on the play button itself: one press, one change (the button must not also answer the key).
  await page.click("#play");
  await page.waitForTimeout(200);
  const was = await playing();
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  say(was && !(await playing()), "after a click on the play button the space bar pauses, once");
  // In a box to type in, the space bar types.
  await page.click("#search-btn");
  await page.waitForTimeout(300);
  await page.keyboard.type("new york");
  await page.waitForTimeout(200);
  say(!(await playing()) && (await page.inputValue("#search-input")) === "new york", "in the search box it types a space", await page.inputValue("#search-input"));
  await page.keyboard.press("Escape");
  // A button reached with the Tab key takes the space bar itself.
  await page.locator("#globe").focus();
  await page.keyboard.press("Tab");
  await page.evaluate(() => document.getElementById("layers-btn").focus());
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  say(!(await playing()) && (await page.evaluate(() => window.__chronia.layersOpen ? window.__chronia.layersOpen() : !document.getElementById("layers").hidden)), "a button reached with the Tab key takes the space bar itself");
  say(!page.errors.length, "no errors on the page", page.errors[0]);
  await page.close();
}

await browser.close();
console.log(bad ? bad + " FAILED" : "passed");
process.exit(bad ? 1 : 0);
