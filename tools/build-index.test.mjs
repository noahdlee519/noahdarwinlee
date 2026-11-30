// The Index's data: node --test tools/build-index.test.mjs (after node tools/build-index.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { joinsLine, mergeSpans, letterOf } from "./build-index.mjs";

const DATA = new URL("../chronia/index/data.json", import.meta.url);
const PAGE = new URL("../chronia/index/index.html", import.meta.url);
let D = null;
const data = () => D || (D = JSON.parse(fs.readFileSync(DATA, "utf8")));
const lineOf = (name) => {
  const l = data().lines.find((x) => x[0] === name);
  assert.ok(l, "a line named " + name);
  return l[1].map((i) => data().forms[i][0]);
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
    return data().lines.filter((l) => l[1].includes(i)).map((l) => l[0]);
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
  assert.ok(!data().lines.some((l) => l[1].includes(i)));
  assert.ok(!data().lines.some((l) => l[1].some((j) => data().forms[j][1] !== 0)), "no people or band is in a line");
});

test("London's names include Londinium", () => {
  const c = data().cities.find((x) => x[0] === "London");
  assert.ok(c);
  assert.ok(c[3].some((n) => n[1] === "Londinium"));
  assert.equal(c[2], null);
  assert.equal(c[4], "Q84");
});

test("Denmark's line starts no earlier than AD 700", () => {
  const first = Math.min(...data().lines.find((x) => x[0] === "Denmark")[1].map((i) => yearOf(data().forms[i][2][0][0])));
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
  assert.match(html, /Londinium, see <a href="#e-london">London( \([^)]+\))?<\/a><\/li>/);
  assert.ok(fs.statSync(DATA).size < 1.5e6, "data.json under 1.5 MB");
});
