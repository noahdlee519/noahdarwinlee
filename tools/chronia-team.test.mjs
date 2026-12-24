// The team page (chronia/team/): who is on it, and what it shows of them. Noah, 24 December 2026: "add Hannah Chen to
// the team list. and overhaul the whole page so that the only email visible is mine. dont show the roles either".
// Run: node --test tools/chronia-team.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const root = new URL("../chronia/", import.meta.url);
const html = readFileSync(new URL("team/index.html", root), "utf8");
const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
const NOAH = "noahdlee519@gmail.com";
const CONTACT = 'Write to the team at <a class="tm-mail" href="mailto:' + NOAH + '">' + NOAH + "</a>.";
const CODES = ["cs", "de", "es", "fr", "it", "ja", "ko", "nl", "pl", "pt", "ru", "tr", "zh"];

test("the team is Noah, Jai, Nikolas, and Hannah, in that order", () => {
  const names = [...main.matchAll(/class="tm-name"[^>]*>([^<]+)</g)].map((m) => m[1].trim());
  assert.deepEqual(names, ["Noah Lee", "Jai Shah", "Nikolas Polsinelli", "Hannah Chen"]);
});

test("the only address on the page is Noah's", () => {
  const found = [...new Set(html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])];
  assert.deepEqual(found, [NOAH]);
  assert.deepEqual([...html.matchAll(/href="mailto:([^"]+)"/g)].map((m) => m[1]), [NOAH]);
});

test("no one's part is shown", () => {
  assert.doesNotMatch(main.replace(/<!--[\s\S]*?-->/g, ""), /Founder|Editor|sh-label/);
});

test("the line with the address is on the page, and in every language with the same link", () => {
  assert.ok(main.replace(/\s+/g, " ").includes(CONTACT), "the page has the line");
  const require = createRequire(import.meta.url);
  for (const c of CODES) {
    globalThis.window = {};
    const file = new URL("lang/pages-" + c + ".js", root).pathname;
    delete require.cache[file];
    require(file);
    const t = globalThis.window.CH_PAGE[CONTACT];
    assert.ok(t, c + " has the line");
    assert.ok(t.includes('<a class="tm-mail" href="mailto:' + NOAH + '">' + NOAH + "</a>"), c + " keeps the link");
    for (const k of ["Founder", "Editor"]) assert.ok(!(k in globalThis.window.CH_PAGE), c + " no longer carries " + k);
  }
});
