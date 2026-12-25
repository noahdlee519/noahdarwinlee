// node --test chronia/tools/era-picture.test.mjs
// The card's picture from the time the map shows (Noah, 23 December 2026: "the image of the city/country/state on the
// blurb should be from that era. Right now it's just the main wikipedia image"). The functions that read the date a
// file gives for its making, decide whether a file is a picture at all, and choose among an article's files the one
// nearest the map's year are cut out of chronia/app.js (between the two "A period picture" marker comments) and run
// here without a browser, as claims.test.mjs does. The dates and the file lists below are Wikipedia's own answers of
// 24 December 2026 (the articles Timbuktu, History of Timbuktu, Kingdom of France, and Congo Free State), shortened.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const src = readFileSync(join(root, "chronia/app.js"), "utf8");
const from = src.indexOf("  // ---- A period picture: from here"), to = src.indexOf("  // ---- A period picture: to here");
const cut = from >= 0 && to > from ? src.slice(from, to) : "";
const E = cut ? new Function(cut + "\nreturn { eraWhen, eraTolerance, eraUsable, eraWords, eraPick, eraPicks: typeof eraPicks === 'function' ? eraPicks : null, eraLabel, eraPlaces: typeof eraPlaces === 'function' ? eraPlaces : null, eraCats: typeof eraCats === 'function' ? eraCats : null, eraPeriods: typeof eraPeriods === 'function' ? eraPeriods : null };")() : {};
const when = (s) => E.eraWhen(s);
const span = (a, b, about) => ({ a, b: b === undefined ? a : b, about: !!about });

test("a plain year, a day, and a camera's date give the year", () => {
  assert.deepEqual(when("1896"), span(1896));
  assert.deepEqual(when("2011-08-04"), span(2011));
  assert.deepEqual(when("2013-04-24 16:19:03"), span(2013));
  assert.deepEqual(when("1940-06"), span(1940));
  assert.deepEqual(when("Taken on 29 August 1944"), span(1944));
  assert.deepEqual(when("Published on 28 November 1906"), span(1906));
  assert.deepEqual(when("31 July 2005 (original upload date)"), span(2005));
  assert.deepEqual(when("November-December 1993"), span(1993));
  assert.deepEqual(when('<time class="dtstart" datetime="1885">1885</time>'), span(1885));
});

test("Commons' machine date is read before the words around it", () => {
  assert.deepEqual(when("14 July 1789 date QS:P571,+1789-07-14T00:00:00Z/11"), span(1789));
  assert.deepEqual(when("circa 1810 date QS:P,+1810-00-00T00:00:00Z/9,P1480,Q5727902"), span(1810, 1810, true));
  assert.deepEqual(when("between 1778 and 1779 date QS:P,+1778-00-00T00:00:00Z/9,P1319,+1778-00-00T00:00:00Z/9,P1326,+1779-00-00T00:00:00Z/9"), span(1778, 1779));
  assert.deepEqual(when("17 th century date QS:P571,+1650-00-00T00:00:00Z/7"), span(1601, 1700));
  assert.deepEqual(when("before 1905 date QS:P,+1905-00-00T00:00:00Z/7,P1326,+1905-00-00T00:00:00Z/9"), span(1890, 1905, true));
  assert.deepEqual(when("1880s date QS:P571,+1880-00-00T00:00:00Z/8"), span(1880, 1889));
});

test("spans, decades, centuries, and rough dates in words", () => {
  assert.deepEqual(when("1890s"), span(1890, 1899));
  assert.deepEqual(when("1885–1890"), span(1885, 1890));
  assert.deepEqual(when("between circa 1888 and circa 1908"), span(1888, 1908, true));
  assert.deepEqual(when("created circa 1922"), span(1922, 1922, true));
  assert.deepEqual(when("circa 850"), span(850, 850, true));
  assert.deepEqual(when("19th century"), span(1801, 1900));
  assert.deepEqual(when("XVIIIe siècle"), span(1701, 1800));
  assert.deepEqual(when("5th century BC"), span(-500, -401));
  assert.deepEqual(when("79 AD"), span(79));
});

test("what is no date gives nothing", () => {
  for (const s of ["", "Unknown date", "See c:File:Blank.png", "0008-02-09", "fin XIXe siècle - début XXe siècle", null, undefined]) assert.equal(when(s), null, JSON.stringify(s));
});

test("the further back the map is, the wider the time a picture may come from", () => {
  assert.equal(E.eraTolerance(1950, 2026), 12);
  assert.equal(E.eraTolerance(1885, 2026), 17);
  assert.equal(E.eraTolerance(1700, 2026), 39);
  assert.equal(E.eraTolerance(1500, 2026), 63);
  assert.equal(E.eraTolerance(-500, 2026), 250);
});

const f = (name, mime, w, h, date, more) => Object.assign({ name, mime: "image/" + mime, w, h, date, cats: "", obj: "" }, more || {});
test("only a picture large enough to show is used: no drawing in SVG, sound, blank, flag, or sign", () => {
  assert.equal(E.eraUsable(f("Barth 1858 Timbuktu from terrace.jpg", "jpeg", 3263, 2088, "1858")), true);
  assert.equal(E.eraUsable(f("Flag of Brazil.svg", "svg+xml", 720, 504, "1889")), false);
  assert.equal(E.eraUsable(Object.assign(f("Marche Henri IV.ogg", "ogg", 0, 0, "1581"), { mime: "application/ogg" })), false);
  assert.equal(E.eraUsable(f("Blank.png", "png", 3, 2, "")), false);
  assert.equal(E.eraUsable(f("Arms of Mali.png", "png", 351, 232, "2017")), false);
  assert.equal(E.eraUsable(f("Flag of the Congo Free State.png", "png", 900, 600, "1885")), false);
  assert.equal(E.eraUsable(f("Old scan.tif", "tiff", 4000, 3000, "1885")), false);
  for (const n of ["Bandera de México (1864-1867).png", "Escudo de armas del Segundo Imperio Mexicano.jpg", "Protège palatinats drapeau mexicain.jpg", "Wappen Deutsches Reich 1925.jpg", "Blason France moderne.png"]) assert.equal(E.eraUsable(f(n, "jpeg", 900, 600, "1865")), false, n);
});

test("a place's own words, without the words every state shares", () => {
  assert.deepEqual(E.eraWords(["Congo Free State"]), ["congo"]);
  assert.deepEqual(E.eraWords(["Timbuktu", "Tombouctou"]), ["timbuktu", "tombouctou"]);
  assert.deepEqual(E.eraWords(["Kingdom of France", "France"]), ["france"]);
  assert.deepEqual(E.eraWords(["French Third Republic"]), []);
});

const TIMBUKTU = [
  f("A camel ride in the Sahara Desert.jpg", "jpeg", 3264, 2176, "2009-03-26 09:19:48"),
  f("Barth 1858 Timbuktu from terrace.jpg", "jpeg", 3263, 2088, "1858"),
  f("Caillie 1830 Timbuktu view.jpg", "jpeg", 974, 771, "1830"),
  f("Sankore Madrasah.jpg", "jpeg", 1899, 2529, "2021-04-21 16:05:19", { lead: true }),
  f("Arms of Mali.png", "png", 351, 232, "2017"),
  f("Dubois 1896 p341 Timbuktu plan.jpg", "jpeg", 1426, 1873, "1896"),
  f("René Caillié.jpg", "jpeg", 1792, 2479, "1830 date QS:P571,+1830-00-00T00:00:00Z/9", { cats: "Portraits of René Caillié|1830 portraits" }),
  f("TIMBUKTU-EINZUG.jpg", "jpeg", 3594, 2207, "1857"),
  f("Kuntamarabut.jpg", "jpeg", 907, 1167, ""),
];
const FRANCE = [
  f("Carte de France divisée suivant les quatre départements.jpg", "jpeg", 11023, 8768, "1746 date QS:P571,+1746-00-00T00:00:00Z/9"),
  f("France anciennes provinces 1789.jpg", "jpeg", 1147, 916, "1926"),
  f("Henry IV of france by pourbous younger.jpg", "jpeg", 2556, 4018, "1610"),
  f("Louis XIIIval grace.jpg", "jpeg", 484, 707, "17 th century date QS:P571,+1650-00-00T00:00:00Z/7"),
  f("Louis XIV of France.jpg", "jpeg", 1390, 1975, "1701"),
  f("Louis XV, King of France (1710-1774) edited 2.jpg", "jpeg", 1834, 2436, "1763"),
  f("PA00078776-Cathédrale Notre-Dame de Reims 5.jpg", "jpeg", 4568, 3426, "2013-04-20 12:33:07"),
  f("Marche Henri IV.ogg", "ogg", 0, 0, "1581"),
];
const pick = (files, year, words) => { const r = E.eraPick(files, year, { words: words || [], now: 2026 }); return r && r.file.name; };

test("the picture nearest the map's year is chosen, among those made within its time", () => {
  assert.equal(pick(TIMBUKTU, 1890, ["timbuktu"]), "Dubois 1896 p341 Timbuktu plan.jpg");
  assert.ok(["TIMBUKTU-EINZUG.jpg", "Barth 1858 Timbuktu from terrace.jpg"].includes(pick(TIMBUKTU, 1850, ["timbuktu"])));
  assert.equal(pick(TIMBUKTU, 1830, ["timbuktu"]), "Caillie 1830 Timbuktu view.jpg", "the view, not the traveller's portrait of the same year");
  assert.equal(pick(FRANCE, 1700, ["france"]), "Louis XIV of France.jpg");
  assert.equal(pick(FRANCE, 1750, ["france"]), "Carte de France divisée suivant les quatre départements.jpg");
});

test("no picture from the time gives nothing, and today's photographs are never passed off as old", () => {
  assert.equal(pick(TIMBUKTU, 1600, ["timbuktu"]), null);
  assert.equal(pick(TIMBUKTU, 1400, ["timbuktu"]), null);
  assert.equal(pick(FRANCE, 1300, ["france"]), null);
  assert.equal(pick([], 1885, []), null);
});

test("the choice says when the picture was made", () => {
  const r = E.eraPick(TIMBUKTU, 1890, { words: ["timbuktu"], now: 2026 });
  assert.deepEqual(r.when, span(1896));
});

test("a file named for the place comes before one that only stands in its article, and a view before a table of figures", () => {
  const files = [f("Crucifixion of Saint Peter-Caravaggio (c.1600).jpg", "jpeg", 2000, 2600, "1600", { cats: "Santa Maria del Popolo (Rome)" }), f("Rome 1593 Tempesta.jpg", "jpeg", 3000, 2000, "1593")];
  assert.equal(pick(files, 1600, ["rome"]), "Rome 1593 Tempesta.jpg");
  const cairo = [f("Cairo weather observations by French savants.jpg", "jpeg", 1200, 900, "1802"), f("Cairo citadel 1809.jpg", "jpeg", 1200, 900, "1809")];
  assert.equal(pick(cairo, 1800, ["cairo"]), "Cairo citadel 1809.jpg");
});

test("the article's own first picture is preferred when it is from the time", () => {
  const files = [f("A scene.jpg", "jpeg", 1200, 900, "1884"), f("The town.jpg", "jpeg", 1200, 900, "1887", { lead: true })];
  assert.equal(pick(files, 1885, []), "The town.jpg");
});

// Noah, 25 December 2026: "i want a carousel of images, up to 6 for any blurb".
test("up to six pictures are chosen, the best first, each once", () => {
  const six = E.eraPicks(TIMBUKTU, 1850, { words: ["timbuktu"], now: 2026 }, 6).map((r) => r.file.name);
  assert.deepEqual(six, ["TIMBUKTU-EINZUG.jpg", "Barth 1858 Timbuktu from terrace.jpg", "Caillie 1830 Timbuktu view.jpg", "René Caillié.jpg"]);
  assert.equal(six[0], pick(TIMBUKTU, 1850, ["timbuktu"]), "the first is the one eraPick gives");
  const many = Array.from({ length: 9 }, (_, i) => f("View " + i + ".jpg", "jpeg", 1200, 900, String(1880 + i)));
  assert.deepEqual(E.eraPicks(many, 1884, { now: 2026 }, 6).map((r) => r.file.name), ["View 4.jpg", "View 3.jpg", "View 5.jpg", "View 2.jpg", "View 6.jpg", "View 1.jpg"]);
  assert.deepEqual(E.eraPicks(TIMBUKTU, 1400, { now: 2026 }, 6), []);
});

test("the line under a picture: its date, or that it is not from the time", () => {
  assert.deepEqual(E.eraLabel(span(1896), 1890, 2026), { key: "Dated {date}", date: span(1896) });
  assert.deepEqual(E.eraLabel(span(1810, 1810, true), 1812, 2026), { key: "Dated {date}", date: span(1810, 1810, true) });
  assert.deepEqual(E.eraLabel(span(2021), 1890, 2026), { key: "A picture from today", date: null });
  assert.deepEqual(E.eraLabel(span(1926), 1789, 2026), { key: "A later picture, dated {date}", date: span(1926) });
  assert.deepEqual(E.eraLabel(span(1701), 1900, 2026), { key: "An earlier picture, dated {date}", date: span(1701) });
  assert.deepEqual(E.eraLabel(null, 1890, 2026), { key: "An undated picture", date: null });
});

// Noah, 25 December 2026: "spend more time finding more sources and doing thorough research to get better images for
// places. for example, netherlands only has one image in 1948. and the US has images from 1956 in 1948 which is pretty
// far off. surely there are closer images? we need more pics". Wikimedia Commons files what the archives have given it
// (the Dutch Nationaal Archief, the Bundesarchiv, the US National Archives, the Library of Congress, Gallica, the
// Rijksmuseum) under the year, the decade, and the century of each place: "1948 in the Netherlands", "Netherlands in
// the 1940s", "Paris in the 17th century". The names below are categories found there on 25 December 2026.
test("the names Commons files a place's years under: the country of a kingdom, a republic, or a dynasty first", () => {
  assert.deepEqual(E.eraPlaces(["Netherlands"]), ["Netherlands"]);
  assert.deepEqual(E.eraPlaces(["Kingdom of France", "Kingdom of France"]), ["France", "Kingdom of France"]);
  assert.deepEqual(E.eraPlaces(["Kingdom of the Netherlands"]), ["Netherlands", "Kingdom of the Netherlands"]);
  assert.deepEqual(E.eraPlaces(["French Third Republic"]), ["France", "French Third Republic"]);
  assert.deepEqual(E.eraPlaces(["German Empire"]), ["Germany", "German Empire"]);
  assert.deepEqual(E.eraPlaces(["Empire of Japan"]), ["Japan", "Empire of Japan"]);
  assert.deepEqual(E.eraPlaces(["Qing dynasty"]), ["China", "Qing dynasty"]);
  assert.deepEqual(E.eraPlaces(["Republic of China (1912–1949)"]), ["China", "Republic of China"]);
  assert.deepEqual(E.eraPlaces(["Ottoman Empire"]), ["Ottoman Empire"]);
  assert.deepEqual(E.eraPlaces(["Congo Free State", "Congo Free State"]), ["Congo Free State"]);
  assert.deepEqual(E.eraPlaces(["French Indochina"]), ["French Indochina"], "a colony is not its ruler's country");
  assert.deepEqual(E.eraPlaces(["Paris", "Lutetia", "Paris"]), ["Paris", "Lutetia"]);
});

test("the categories asked of Commons for a place and a year: the year first, then the decade, the century, and the years beside", () => {
  const nl = E.eraCats(["Netherlands"], 1948).split("|");
  assert.deepEqual(nl.slice(0, 4), ["1948 in Netherlands", "1948 in the Netherlands", "Netherlands in the 1940s", "Netherlands in the 20th century"]);
  for (const c of ["1947 in the Netherlands", "1949 in the Netherlands", "Netherlands in the 1950s"]) assert.ok(nl.includes(c), c);
  const fr = E.eraCats(["France", "Kingdom of France"], 1700).split("|");
  assert.deepEqual(fr.slice(0, 6), ["1700 in France", "1700 in the France", "France in the 1700s", "1700 in Kingdom of France", "1700 in the Kingdom of France", "Kingdom of France in the 1700s"]);
  assert.ok(fr.includes("France in the 17th century") && fr.includes("France in the 18th century"), "1700 ends one century and stands beside the next");
  assert.ok(E.eraCats(["Roman Empire"], 100).split("|").includes("Roman Empire in the 1st century"));
  assert.ok(E.eraCats(["United States", "United States of America", "America"], 1948).length <= 262, "Commons takes a search of 300 characters at most");
  assert.equal(E.eraCats(["Egypt"], -1500), "", "Commons has no such shelves before the year 1");
  assert.equal(E.eraCats([], 1948), "");
});

test("pictures within a few years of the map's come before any further off, however well they are named", () => {
  const files = [f("United States capitol 1954.jpg", "jpeg", 1200, 900, "1954", { lead: true }), f("A street.jpg", "jpeg", 1200, 900, "1948"), f("Another road.jpg", "jpeg", 1200, 900, "1949")];
  assert.deepEqual(E.eraPicks(files, 1948, { words: ["united", "states"], now: 2026 }, 6).map((r) => r.file.name), ["A street.jpg", "Another road.jpg", "United States capitol 1954.jpg"]);
});

test("one picture of a series, not six: files whose names begin alike are shown once", () => {
  const files = ["172b", "216", "280", "412"].map((n) => f("StoryoftheCongoFreeState " + n + ".jpg", "jpeg", 1200, 900, "1890")).concat([f("Boma harbour.jpg", "jpeg", 1200, 900, "1891")]);
  assert.deepEqual(E.eraPicks(files, 1890, { now: 2026 }, 6).map((r) => r.file.name), ["Boma harbour.jpg", "StoryoftheCongoFreeState 172b.jpg"], "the harbour first, as a view, and one plate of the book");
});

test("a view or a map comes before a comic, an advertisement, a museum's object, or a person", () => {
  const year = [
    f("AmericasBestComics2601.jpg", "jpeg", 1586, 2356, "1948", { cats: "1948 comic books|America's Best Comics" }),
    f("PollyPigtailsNo30pp26.png", "png", 1008, 1376, "1948", { cats: "Comic book advertisements|1948 advertisements in the United States" }),
    f("Arthur Godfrey - George Cooper.jpg", "jpeg", 2991, 2126, "1948", { cats: "Arthur Godfrey|People of the United States in 1948" }),
    f("Myrtle Street Reservoir under construction, 1948.jpg", "jpeg", 2992, 2315, "1948", { cats: "1948 in the United States|Reservoirs in Washington (state)" }),
    f("Medieval Brooch (FindID 592229).jpg", "jpeg", 1904, 978, "1948", { cats: "Portable Antiquities Scheme" }),
  ];
  const order = E.eraPicks(year, 1948, { now: 2026 }, 6).map((r) => r.file.name);
  assert.equal(order[0], "Myrtle Street Reservoir under construction, 1948.jpg");
  assert.equal(order[1], "Arthur Godfrey - George Cooper.jpg");
});

test("two pictures of one aeroplane are one thing: names that begin alike, whatever follows", () => {
  const files = [f("Curtiss XP-87 on ramp.jpg", "jpeg", 1200, 900, "1948"), f("Curtiss XP-87 following crash.jpg", "jpeg", 1200, 900, "1948"), f("Berlin airlift.jpg", "jpeg", 1200, 900, "1948")];
  assert.deepEqual(E.eraPicks(files, 1948, { now: 2026 }, 6).map((r) => r.file.name), ["Curtiss XP-87 on ramp.jpg", "Berlin airlift.jpg"]);
});

test("a picture from the place's articles comes before one from a shelf of the same year: an editor chose it for the place", () => {
  const files = [f("Woodshed looking westerly.jpg", "jpeg", 1200, 900, "1948"), f("C-54 landing at Tempelhof.jpg", "jpeg", 1200, 900, "1948", { art: true })];
  assert.deepEqual(E.eraPicks(files, 1948, { now: 2026 }, 6).map((r) => r.file.name), ["C-54 landing at Tempelhof.jpg", "Woodshed looking westerly.jpg"]);
});

// Wikipedia's titles of 25 December 2026.
test("Wikipedia's histories of a place by period: those whose years hold the map's", () => {
  const us = ["History of the United States (1945–1964)", "History of the United States (1964–1980)", "History of United States prison systems", "History of the United States (1789–1815)"];
  assert.deepEqual(E.eraPeriods(us, 1948), ["History of the United States (1945–1964)"]);
  assert.deepEqual(E.eraPeriods(["History of Poland (1569-1795)", "History of Poland (1648-1764)", "History of Poland (1945–1989)"], 1700), ["History of Poland (1569-1795)", "History of Poland (1648-1764)"]);
  assert.deepEqual(E.eraPeriods(["History of the Netherlands (1900–present)", "History of Netherlands-Russia relations"], 1948), ["History of the Netherlands (1900–present)"]);
  assert.deepEqual(E.eraPeriods(["History of Mexico (state)", "History of Mexico City"], 1865), []);
});
