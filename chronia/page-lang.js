// The atlas's language for its own pages (the FAQ and Premium; Noah, 25 November 2026). It picks the language as
// lang.js does (?lang=, then the choice kept in this site's storage, then the browser's), loads that language's
// lang/pages-<code>.js, which sets window.CH_PAGE to a table from each English text to its translation, and, once the
// page is read, puts the translations in. A text is looked up by its English HTML with its runs of spaces made one;
// whatever the table lacks stays in English. T() is for the strings a page's own script writes.
(function () {
  var LANGS = ["en", "es", "fr", "de", "nl", "it", "pt", "cs", "pl", "tr", "ru", "zh", "ja", "ko"];
  var pick = function () {
    var q = /[?&]lang=([a-z]{2})\b/.exec(location.search);
    if (q && LANGS.indexOf(q[1]) >= 0) return q[1];
    try { var s = localStorage.getItem("lang"); if (s && LANGS.indexOf(s) >= 0) return s; } catch (e) {}
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"];
    for (var i = 0; i < list.length; i++) { var c = String(list[i]).toLowerCase().slice(0, 2); if (LANGS.indexOf(c) >= 0) return c; }
    return "en";
  };
  var lang = pick();
  window.CH_PAGE = window.CH_PAGE || {};
  window.CH_PAGE_T = function (s, vars) {
    var t = window.CH_PAGE[s] || s;
    return vars ? t.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; }) : t;
  };
  var norm = function (s) { return s.replace(/\s+/g, " ").trim(); };
  var SEL = "h1, h2, h3, p, li, figcaption, a, span, b, summary, dt, dd";
  // The elements that carry text of their own and sit in no other such element: a paragraph is translated whole, with
  // its links and bold words, and a list item that only holds a link is translated through the link.
  // What is marked translate="no" is left out, with all in it (the Index's 10,000 names, which are English by design):
  // each of those elements would otherwise be looked up, and looked for among the units found so far.
  window.CH_PAGE_UNITS = function (root) {
    var out = [];
    root.querySelectorAll(SEL).forEach(function (el) {
      if (el.closest('[translate="no"]')) return;
      for (var a = el.parentElement; a && a !== root; a = a.parentElement) if (out.indexOf(a) >= 0) return;
      for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { out.push(el); return; }
    });
    return out;
  };
  // A page kept in English (data-english-only on its body, or on the atlas's sheet: "binding" for the privacy policy and
  // the terms, "reference" for Sources and method) keeps lang="en" for its text, marks what is translated with the
  // reader's language, and says under its heading, in that language, that the rest is in English.
  var here = (document.currentScript && document.currentScript.getAttribute("src") || "").replace(/[^\/]*$/, "");
  var loaded = {};
  var apply = function (root, lang) {
    var D = window.CH_PAGE, tag = lang === "zh" ? "zh-Hans" : lang;
    var only = root.getAttribute("data-english-only");
    if (root === document.body) { if (!only) document.documentElement.lang = tag; }
    else root.lang = only ? "en" : tag;
    window.CH_PAGE_UNITS(root).forEach(function (el) { var t = D[norm(el.innerHTML)]; if (t) { el.innerHTML = t; if (only) el.lang = tag; } });
    var h1 = root.querySelector("main h1"), note = only && D["(note) " + only];
    if (h1 && note) {
      var p = document.createElement("p");
      p.className = "cp-lang-note"; p.lang = tag; p.textContent = note;
      h1.parentNode.insertBefore(p, h1.nextSibling);
    }
    root.querySelectorAll("[aria-label], img[alt]").forEach(function (el) {
      ["aria-label", "alt"].forEach(function (k) { var v = el.getAttribute(k), t = v && D[norm(v)]; if (t) el.setAttribute(k, t); });
    });
    if (root !== document.body) return;
    if (D[document.title]) document.title = D[document.title];
    var m = document.querySelector('meta[name="description"]');
    if (m && D[m.content]) m.content = D[m.content];
  };
  // Translates root (a page's body, or the atlas's sheet with a page in it) into lang, loading lang/pages-<lang>.js
  // first if it is not yet loaded; then done(). English, and a language whose file cannot be loaded, are left as they are.
  window.CH_PAGE_TRANSLATE = function (root, lang, done) {
    var end = function () { if (done) done(); };
    if (!lang || lang === "en" || LANGS.indexOf(lang) < 0) return end();
    if (loaded[lang] === true) { apply(root, lang); return end(); }
    var s = document.createElement("script");
    s.src = here + "lang/pages-" + lang + ".js";
    s.onload = function () { loaded[lang] = true; apply(root, lang); end(); };
    s.onerror = end;
    document.head.appendChild(s);
  };
  // A page of its own: its language's table is written in while the page is read, so the page is translated before it
  // is first shown. In the atlas (sheet.js loads this file after the atlas is read) nothing is done until asked.
  if (lang === "en" || document.readyState !== "loading") return;
  document.write('<script src="' + here + "lang/pages-" + lang + '.js"><\/script>');
  document.addEventListener("DOMContentLoaded", function () { loaded[lang] = true; window.CH_PAGE_TRANSLATE(document.body, lang); });
})();
