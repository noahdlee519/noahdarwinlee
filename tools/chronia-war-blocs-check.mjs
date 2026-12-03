// The Second World War's zones of control are painted by alliance: everything the Axis holds in one colour and
// everything the Allies hold in another, the same from 1939 to 1945, whoever's army it is. (Painted in the map
// colour of the state that held each zone, as other wars are, German-held Europe was one pastel and Italian-held
// land another, and each changed whenever its state's map colour did: seen 2 December 2026.) Other wars are
// painted as before.   node tools/chronia-war-blocs-check.mjs [base URL]   (serve the repository root, port 8123)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] || "http://localhost:8123/chronia/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem("chronia-tour", "1"); localStorage.setItem("chronia-key", "0"); } catch (e) {} });
await page.goto(base, { waitUntil: "load" });
await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
await page.evaluate(() => { const i = document.querySelector('input[data-layer="control"]') || document.getElementById("layer-control"); if (i && !i.checked) i.click(); });
let bad = 0, n = 0;
const say = (ok, what, got) => { n++; if (!ok) { bad++; console.log("FAIL " + what + ": got " + JSON.stringify(got)); } };
const P = { London: [-0.12, 51.5], Berlin: [13.4, 52.52], Paris: [2.35, 48.85], Rome: [12.5, 41.9], Moscow: [37.62, 55.75], Kyiv: [30.52, 50.45], Vichy: [3.42, 46.12], Oslo: [10.75, 59.91], Stockholm: [18.07, 59.33], Warsaw: [21.01, 52.23], Tokyo: [139.69, 35.68], Manila: [120.98, 14.6], Belgrade: [20.46, 44.8], Vienna: [16.37, 48.21] };
async function at(t, view) {
  await page.evaluate(([t, v]) => { const c = window.__chronia; c.setFlat && c.setFlat(true); c.setYear(t); c.setView(v[0], v[1], v[2]); }, [t, view]);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(250); if (await page.evaluate(() => window.__chronia.controlDrawn())) break; }
  await page.waitForTimeout(1500);
  return page.evaluate((P) => Object.fromEntries(Object.entries(P).map(([k, ll]) => [k, window.__chronia.heldAt(ll)])), P);
}
const EU = [22, 50, 3.2], ASIA = [125, 25, 3];
const col = (h) => h ? h.colour + "@" + h.alpha : null;
const dates = { "October 1939": 1939.8, "July 1940": 1940.54, "May 1941": 1941.4, "August 1941": 1941.6, "November 1942": 1942.87, "July 1944": 1944.54, "March 1945": 1945.2 };
const seen = {};
for (const [name, t] of Object.entries(dates)) seen[name] = await at(t, EU);
const AXIS = col(seen["November 1942"].Berlin), ALLIES = col(seen["November 1942"].London);
say(AXIS && ALLIES && AXIS !== ALLIES, "the Axis and the Allies have a colour each, and they differ", [AXIS, ALLIES]);
say(seen["November 1942"].Berlin.wash && seen["November 1942"].London.wash, "both are washes of the side's own colour, not a state's map colour", seen["November 1942"]);
// One colour for everything a side holds, at home and abroad.
for (const town of ["Berlin", "Paris", "Rome", "Oslo", "Warsaw", "Kyiv", "Vichy"]) say(col(seen["November 1942"][town]) === AXIS, "November 1942: " + town + " is in the Axis's colour", seen["November 1942"][town]);
for (const town of ["London", "Moscow"]) say(col(seen["November 1942"][town]) === ALLIES, "November 1942: " + town + " is in the Allies' colour", seen["November 1942"][town]);
// The same colour at every date.
for (const name of Object.keys(dates)) {
  say(col(seen[name].Berlin) === AXIS, name + ": Berlin is in the same Axis colour", seen[name].Berlin);
  say(col(seen[name].London) === ALLIES, name + ": London is in the same Allied colour", seen[name].London);
}
say(col(seen["July 1944"].Rome) === ALLIES && col(seen["November 1942"].Rome) === AXIS, "Rome changes hands, and so colour, by July 1944", [seen["November 1942"].Rome, seen["July 1944"].Rome]);
// The Soviet Union: its own colour before 22 June 1941, the Allies' from then.
const early = col(seen["May 1941"].Moscow);
say(early && early !== ALLIES && early !== AXIS, "May 1941: the Soviet Union is in a colour of its own", seen["May 1941"].Moscow);
say(col(seen["October 1939"].Moscow) === early, "October 1939: the same Soviet colour", seen["October 1939"].Moscow);
for (const name of ["August 1941", "November 1942", "July 1944", "March 1945"]) say(col(seen[name].Moscow) === ALLIES && seen[name].Moscow.side === "soviet", name + ": the Soviet Union is in the Allies' colour", seen[name].Moscow);
// Vichy France keeps a colour of its own; a neutral is in no zone.
const vichy = col(seen["May 1941"].Vichy);
say(seen["May 1941"].Vichy && seen["May 1941"].Vichy.side === "vichy" && vichy !== AXIS && vichy !== ALLIES && vichy !== early, "May 1941: Vichy France is in a colour of its own", seen["May 1941"].Vichy);
say(seen["November 1942"].Stockholm === null, "neutral Sweden is in no zone", seen["November 1942"].Stockholm);
// Asia and the Pacific: the same two colours.
const asia = await at(1942.5, ASIA);
say(col(asia.Tokyo) === AXIS && col(asia.Manila) === AXIS, "June 1942 in Asia: Tokyo and Manila are in the same Axis colour as Berlin", [asia.Tokyo, asia.Manila]);
// Another war is painted as before: Austrian-held Serbia in Austria-Hungary's own map colour.
const ww1 = await at(1916.5, [18, 47, 3.6]);
say(ww1.Belgrade && ww1.Belgrade.war === "ww1" && !ww1.Belgrade.wash && ww1.Belgrade.alpha === 1, "July 1916: Belgrade, held by the Central Powers, is in a state's map colour, not a wash", ww1.Belgrade);
say(errors.length === 0, "no page errors", errors);
await browser.close();
console.log(bad ? bad + " of " + n + " checks failed" : "all " + n + " checks passed");
process.exit(bad ? 1 : 0);
