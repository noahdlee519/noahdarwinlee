// The Index's data: node --test tools/build-index.test.mjs (after node tools/build-index.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { joinsLine, mergeSpans, letterOf } from "./build-index.mjs";

const DATA = new URL("../chronia/index/data.json", import.meta.url);
const PAGE = new URL("../chronia/index/index.html", import.meta.url);
let D = null;
const data = () => D || (D = JSON.parse(fs.readFileSync(DATA, "utf8")));
// A line member is a form index, or [form index, first year, last year] for a form that belongs to the line only then.
const fi = (m) => (Array.isArray(m) ? m[0] : m);
const lineOf = (name) => {
  const l = data().lines.find((x) => x[0] === name);
  assert.ok(l, "a line named " + name);
  return l[1].map((m) => data().forms[fi(m)][0]);
};
const yearOf = (s) => +/^-?\d+/.exec(s)[0];

test("joinsLine: held at least half and share at least 15%", () => {
  assert.equal(joinsLine({ held: 0.5, share: 0.15 }), true);
  assert.equal(joinsLine({ held: 0.49, share: 0.9 }), false);
  assert.equal(joinsLine({ held: 0.9, share: 0.14 }), false);
});

test("mergeSpans joins consecutive dates at each resolution", () => {
  assert.deepEqual(mergeSpans(["1700", "1701", "1703", "1702", "1710"], "year"), [["1700", "1703"], ["1710", "1710"]]);
  assert.deepEqual(mergeSpans(["-2", "-1", "1", "2"], "year"), [["-2", "2"]], "no year 0 on the map");
  assert.deepEqual(mergeSpans(["1700-11", "1700-12", "1701-01", "1701-03"], "month"), [["1700-11", "1701-01"], ["1701-03", "1701-03"]]);
  assert.deepEqual(mergeSpans(["1900-02-28", "1900-03-01", "1900-03-03"], "day"), [["1900-02-28", "1900-03-01"], ["1900-03-03", "1900-03-03"]]);
  assert.deepEqual(mergeSpans([], "day"), []);
});

test("letterOf folds accents and leading punctuation", () => {
  assert.equal(letterOf("Ålborg"), "A");
  assert.equal(letterOf("'Abbasid Caliphate"), "A");
  assert.equal(letterOf("Ōtomo"), "O");
  assert.equal(letterOf("denmark"), "D");
  assert.equal(letterOf("Øresund"), "O");
  assert.equal(letterOf("北京"), "#");
  assert.equal(letterOf("1st"), "#");
});

test("Denmark's line has the Kingdom of Denmark, Denmark-Norway, and Denmark", () => {
  const l = lineOf("Denmark");
  for (const n of ["Kingdom of Denmark", "Denmark-Norway", "Denmark"]) assert.ok(l.includes(n), n);
});

test("Norway's line has Denmark-Norway but not the Kingdom of Denmark", () => {
  const l = lineOf("Norway");
  assert.ok(l.includes("Denmark-Norway"));
  assert.ok(!l.includes("Kingdom of Denmark"));
  assert.ok(l.includes("Norway"), "a line is never empty of its modern form");
});

test("France's line has no Roman Empire, and Rome is an entry of its own", () => {
  assert.ok(!lineOf("France").includes("Roman Empire"));
  assert.ok(lineOf("Roman Empire").includes("Byzantine Empire"));
});

test("empires stay their own entries: the Roman Empire is in no modern country's line, the Mongol Empire in no line", () => {
  const holding = (n) => {
    const i = data().forms.findIndex((f) => f[0] === n);
    assert.ok(i >= 0, n);
    return data().lines.filter((l) => l[1].some((m) => fi(m) === i)).map((l) => l[0]);
  };
  assert.deepEqual(holding("Roman Empire"), ["Roman Empire"]);
  assert.deepEqual(holding("Byzantine Empire"), ["Roman Empire"], "a form of Rome's tag joins no other line");
  assert.deepEqual(holding("Mongol Empire"), ["Mongol Empire"]);
  assert.deepEqual(data().lines.find((l) => l[0] === "Mongol Empire")[1].length, 1, "an entry of its own");
  assert.deepEqual(holding("Western Roman Empire"), ["Western Roman Empire"]);
  for (const k of ["South Korea", "North Korea"]) for (const f of ["Joseon", "Korean Empire"]) assert.ok(holding(f).includes(k), f + " in " + k);
});

test("disputed areas are not entries, and count toward the recognised country", () => {
  const names = data().lines.map((l) => l[0]);
  for (const n of ["Crimea", "Donetsk Oblast", "Golan Heights", "Aksai Chin", "Jammu and Kashmir"]) assert.ok(!names.includes(n), n);
  assert.ok(lineOf("Ukraine").includes("Crimea"));
  for (const n of ["Abkhazia", "Transnistria", "Northern Cyprus", "Somaliland", "Greenland", "Puerto Rico", "Palestine"]) assert.ok(names.includes(n), n);
});

test("Yamnaya culture is a people in no line", () => {
  const i = data().forms.findIndex((f) => f[0] === "Yamnaya culture");
  assert.ok(i >= 0);
  assert.equal(data().forms[i][1], 1);
  assert.ok(!data().lines.some((l) => l[1].some((m) => fi(m) === i)));
  assert.ok(!data().lines.some((l) => l[1].some((m) => data().forms[fi(m)][1] !== 0)), "no people or band is in a line");
});

test("London's names include Londinium", () => {
  const c = data().cities.find((x) => x[0] === "London");
  assert.ok(c);
  assert.ok(c[3].some((n) => n[1] === "Londinium"));
  assert.equal(c[2], null);
  assert.equal(c[4], "Q84");
});

test("Denmark's line starts no earlier than AD 700", () => {
  const first = Math.min(...data().lines.find((x) => x[0] === "Denmark")[1].map((m) => yearOf(data().forms[fi(m)][2][0][0])));
  assert.ok(first >= 700, String(first));
});

test("spans are the atlas's ?y= strings at the data's resolution", () => {
  const ok = (s) => {
    const y = yearOf(s);
    if (y < 1648) return /^-?\d+$/.test(s) && y !== 0;
    if (y < 1800) return /^\d{4}-\d{2}$/.test(s);
    return /^\d{4}-\d{2}-\d{2}$/.test(s);
  };
  for (const f of data().forms) for (const [a, b] of f[2]) assert.ok(ok(a) && ok(b), f[0] + " " + a + " " + b);
});

test("the page lists every entry and reference as plain links, and data.json is lean", () => {
  const html = fs.readFileSync(PAGE, "utf8");
  assert.match(html, /<title>Index \| CHRONIA<\/title>/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /<a href="#e-denmark"[^>]*>Denmark<\/a>/);
  const dn = /<li class="ix-ref">Denmark-Norway, see (.*?)<\/li>/.exec(html);
  assert.ok(dn, "Denmark-Norway is listed as a reference");
  assert.match(dn[1], /^(<a href="#e-[a-z0-9-]+">[^<]+<\/a>)( \| <a href="#e-[a-z0-9-]+">[^<]+<\/a>)*$/, "its entries, as links between |");
  assert.ok(dn[1].includes('<a href="#e-denmark">Denmark</a>') && dn[1].includes('<a href="#e-norway">Norway</a>'));
  assert.match(html, /Londinium, see <a href="#e-c-london">London( \([^)]+\))?<\/a><\/li>/);
  assert.ok(fs.statSync(DATA).size < 1.5e6, "data.json under 1.5 MB");
});

test("a form that passed only in some periods belongs to the line for those years alone", () => {
  const syria = data().forms.findIndex((f) => f[0] === "Syria");
  const m = data().lines.find((l) => l[0] === "Lebanon")[1].find((x) => fi(x) === syria);
  assert.ok(Array.isArray(m), "Syria is in Lebanon's line as [index, from, to]");
  assert.ok(m[1] <= -27 && m[1] >= -100 && m[2] < 700, JSON.stringify(m));
  const inWindow = data().forms[syria][2].filter(([a, b]) => yearOf(b) >= m[1] && yearOf(a) <= m[2]);
  assert.ok(inWindow.length && inWindow.every(([a]) => yearOf(a) < 700), "no span after AD 700 in the window");
  const dn = data().forms.findIndex((f) => f[0] === "Denmark-Norway");
  assert.ok(data().lines.find((l) => l[0] === "Norway")[1].includes(dn), "a whole-form join is a plain index");
  for (const l of data().lines) for (const x of l[1]) if (Array.isArray(x)) assert.ok(x.length === 3 && x[1] <= x[2], l[0] + " " + JSON.stringify(x));
});

test("every id is unique and depends on its own name or key alone", () => {
  const html = fs.readFileSync(PAGE, "utf8");
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "no id twice");
  const keys = [];
  for (const f of ["cities-dated.json", "cities-dated-minor.json"]) for (const r of JSON.parse(fs.readFileSync(new URL("../chronia/data/" + f, import.meta.url), "utf8")).rows) keys.push(r[0]);
  const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const cityIds = new Set([...html.matchAll(/<li id="([^"]+)"><a href="#[^"]+" data-c=/g)].map((m) => m[1]));
  assert.equal(cityIds.size, keys.length);
  for (const k of keys) assert.ok(cityIds.has("e-c-" + slug(k)), "city " + k);
  assert.match(html, /<li id="e-c-london"><a href="#e-c-london" data-c="\d+">London \(United Kingdom\)<\/a>/);
  assert.match(html, /<li id="e-c-aden">/);
  assert.match(html, /<li id="e-p-yamnaya-culture"><a href="#e-p-yamnaya-culture" data-f="\d+">Yamnaya culture<\/a>/);
});

test("no city has a year 0 (the map has none: a year 0 in the city files is AD 1 here)", () => {
  const zero = data().cities.filter((c) => c[1] === 0 || c[2] === 0 || c[3].some((n) => Math.floor(n[0]) === 0)).map((c) => c[0]);
  assert.deepEqual(zero, []);
  const madurai = data().cities.find((c) => c[0] === "Madurai");
  assert.equal(madurai[1], 1, "Madurai since AD 1");
  assert.equal(madurai[3][0][0], 1);
});

// The city files' until is exclusive (the atlas shows a city while since <= t < until, and has no year 0); data.json's is
// the last year the city is on the map, and no name starts after it.
const cityRows = () => ["cities-dated.json", "cities-dated-minor.json"].flatMap((f) => JSON.parse(fs.readFileSync(new URL("../chronia/data/" + f, import.meta.url), "utf8")).rows);
test("a city's last year is the last year the atlas shows it, and no name starts after it", () => {
  const until = new Map(cityRows().map((r) => [r[0], r[5]]));
  const bad = [];
  data().cities.forEach((c) => {
    if (c[2] === null) return;
    if (c[3].some((n) => Math.floor(n[0]) > c[2])) bad.push(c[0] + " has a name after " + c[2]);
  });
  assert.deepEqual(bad, []);
  // Every city's last year is before its exclusive until in the city files, and never 0 (matched by name and since).
  const rows = new Map();
  cityRows().forEach((r) => { const k = r[1] + "|" + (Math.floor(r[4]) === 0 ? 1 : r[4]); rows.set(k, (rows.get(k) || []).concat([r[5] == null ? null : r[5]])); });
  const late = data().cities.filter((c) => {
    const u = rows.get(c[0] + "|" + c[1]);
    assert.ok(u, "a row for " + c[0]);
    return c[2] === 0 || (c[2] !== null && !u.some((x) => x !== null && c[2] < x && Math.ceil(x) - 1 <= c[2] + (c[2] === -1 ? 2 : 0)));
  }).map((c) => c[0] + " " + c[2]);
  assert.deepEqual(late, []);
  assert.ok(until.size > 0);
});

test("Ostia ends in 1 BC, Carthage in 697, and Knossos has no name after 1101 BC", () => {
  const city = (n) => data().cities.find((c) => c[0] === n);
  assert.equal(city("Ostia")[2], -1);
  assert.equal(city("Carthage")[2], 697);
  const k = city("Knossos");
  assert.equal(k[2], -1101);
  assert.deepEqual(k[3].map((n) => n[1]), ["Cnossus"]);
});
