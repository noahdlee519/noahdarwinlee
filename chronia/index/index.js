// CHRONIA | the Index (index/): what the page does once it is read. The page itself is written whole by
// tools/build-index.mjs (every name is a plain link in it), so without this script it is the three lists.
//
// | Pressing a name opens its entry under it, one at a time (pressing it again, or the entry's Close, shuts it): its
//   timeline, a band to each form of a country's line (or to each name of a city), on a scale that runs from 5% of the
//   entry's length before its first date to 5% after its last; each band's dates; and its Wikipedia articles.
// | A press on a band opens the map at the year under the pointer with that form's card (?y=<date>&card=<form>, or
//   &city=<name>): in the atlas's sheet the sheet goes back up first (CH_SHEET.close) and the atlas is then loaded at
//   that address; on the page of its own the band is a plain link.
// | Find filters the names as it is typed in, accents folded, and finds an entry by its other names too (the forms
//   of its line, a city's earlier names). Escape empties it.
//
// The entries' details are index/data.json (see "The Index" in the README), fetched once: when the first entry is
// opened, or when Find is first used. The words written here go through page-lang.js's CH_PAGE_T, so the page's
// language has them where lang/pages-<code>.js does. In the sheet this file is run again each time the page is shown;
// everything it listens to is in the page, and goes with it.
(function () {
  "use strict";
  // The page: the atlas's sheet when the Index is in it, or else the document.
  var sheet = document.getElementById("sheet");
  var root = sheet && sheet.querySelector(".ix-list") ? sheet : document;
  var lists = Array.prototype.slice.call(root.querySelectorAll(".ix-list"));
  if (!lists.length) return;
  var me = document.currentScript && document.currentScript.src;
  var DATA = me ? new URL("data.json", me).href : "data.json";
  var T = function (s, vars) {
    if (window.CH_PAGE_T) return window.CH_PAGE_T(s, vars);
    return vars ? s.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; }) : s;
  };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  var inAtlas = function () { return !!(window.CH_SHEET && window.CH_SHEET.isOpen && window.CH_SHEET.isOpen() && root !== document); };

  // ---- Dates. A date is one of the atlas's ?y= strings: a year (BC negative, and no year 0), a month, or a day. ----

  // Years as the atlas writes them: "500 BC", "AD 800", "1815".
  function eraYear(y) { return y < 0 ? T("{y} BC", { y: -y }) : y < 1000 ? T("AD {y}", { y: y }) : String(y); }
  function parse(s) {
    var m = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?$/.exec(String(s));
    return m ? { y: +m[1], m: m[2] ? +m[2] : 0, d: m[3] ? +m[3] : 0 } : null;
  }
  // Where a year stands on a scale with no year 0 (1 BC is 0, 2 BC is -1), and back.
  function ofYear(y) { return y < 0 ? y + 1 : y; }
  function toYear(a) { a = Math.floor(a); return a <= 0 ? a - 1 : a; }
  // Where a date begins on the scale, and where it ends (a year ends a year on, a month a twelfth, a day a day).
  function startOf(s) { var p = parse(s); return ofYear(p.y) + (p.m ? (p.m - 1) / 12 : 0) + (p.d ? (p.d - 1) / 372 : 0); }
  function endOf(s) { var p = parse(s); return ofYear(p.y) + (p.m ? (p.m - 1) / 12 : 0) + (p.d ? p.d / 372 : p.m ? 1 / 12 : 1); }
  function yearOf(s) { return parse(s).y; }

  // ---- The data: fetched once, and kept for the next time the page is shown in the sheet. ----

  var data = null;
  function load() {
    if (!window.CH_INDEX_DATA) {
      window.CH_INDEX_DATA = fetch(DATA, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error(r.status + " " + DATA);
        return r.json();
      }).then(function (d) {
        // The map's last day: a span that ends on it runs to today.
        var last = "";
        d.forms.forEach(function (f) { var e = f[2].length ? f[2][f[2].length - 1][1] : ""; if (e.length === 10 && e > last) last = e; });
        d.today = last;
        // How many entries each form is in: one in more than one is drawn hatched.
        d.shared = new Uint16Array(d.forms.length);
        d.lines.forEach(function (l) { l[1].forEach(function (m) { d.shared[typeof m === "number" ? m : m[0]]++; }); });
        return d;
      });
      window.CH_INDEX_DATA.then(null, function () { window.CH_INDEX_DATA = null; });
    }
    return window.CH_INDEX_DATA.then(function (d) { data = d; return d; });
  }

  // A form's spans, or only those within a line's years for it ([first year, last year]), cut to them.
  function spansOf(form, win) {
    if (!win) return form[2];
    var out = [];
    form[2].forEach(function (s) {
      var a = yearOf(s[0]), b = yearOf(s[1]);
      if (b < win[0] || a > win[1]) return;
      out.push([a < win[0] ? String(win[0]) : s[0], b > win[1] ? String(win[1]) : s[1]]);
    });
    return out;
  }
  // The periods of a form's Wikipedia titles, where its title changes by period: for each title, its periods
  // [[from, to], ...] within the spans shown (a title's years run from its first year to the year before the next title's;
  // the first title's from the form's first year, the last one's to its last), each cut to the spans it holds.
  function titlePeriods(form, spans) {
    var w = form[3], out = {};
    if (w.length < 2 || !spans.length) return null;
    var first = yearOf(spans[0][0]), last = yearOf(spans[spans.length - 1][1]);
    w.forEach(function (t, k) {
      var a = k === 0 ? Math.min(t[0], first) : t[0];
      var e = k + 1 < w.length ? toYear(ofYear(w[k + 1][0]) - 1) : Math.max(t[0], last);
      var from = null, to = null;
      spans.forEach(function (s) {
        var sa = yearOf(s[0]), sb = yearOf(s[1]);
        if (sb < a || sa > e) return;
        var f = sa < a ? String(a) : s[0], g = sb > e ? String(e) : s[1];
        if (from === null) from = f;
        to = g;
      });
      if (from === null) return;
      // Titles that differ only by the kind of dash are one; a period that follows on from the one before joins it.
      var l = out[titleKey(t[1])] = out[titleKey(t[1])] || [], prev = l[l.length - 1];
      if (prev && ofYear(yearOf(prev[1])) + 1 >= ofYear(yearOf(from))) prev[1] = to;
      else l.push([from, to]);
    });
    return out;
  }
  function titleKey(t) { return t.replace(/[\u2010-\u2015]/g, "-").toLowerCase(); }
  // An entry's bands: { name, spans [[from, to], ...], shared, link (the address's own part: card=<form> or city=<name>) }
  // and its Wikipedia links [[text, address, periods or null], ...].
  function entryOf(a) {
    var bands = [], wiki = [], seen = {};
    var addWiki = function (form, spans) {
      // Where the title changes by period, each title of a period shown here is listed with its years (a title used in
      // several periods once, with each of them; "Denmark in the Viking Age, AD 700 to 1384, 1397 to 1445"); a title of
      // no period shown here is left out.
      var by = titlePeriods(form, spans), dated = !!by && Object.keys(by).length > 1;
      form[3].forEach(function (w) {
        // One article under two spellings of its title (Denmark-Norway and Denmark–Norway) is listed once, with the
        // years of each form that has it (or none, if one lists it without).
        var k = titleKey(w[1]), had = seen[k];
        if (by && !by[k]) return;
        var years = dated ? by[k] : null;
        if (had) {
          if (had.got.indexOf(form[0]) >= 0) return;
          had.got.push(form[0]);
          had.item[2] = had.item[2] && years ? had.item[2].concat(years).sort(function (x, y) { return startOf(x[0]) - startOf(y[0]); }) : null;
          return;
        }
        var item = [w[1], "https://en.wikipedia.org/wiki/" + encodeURIComponent(w[1].replace(/ /g, "_")).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%2C/g, ","), years ? years.slice() : null];
        seen[k] = { item: item, got: [form[0]] };
        wiki.push(item);
      });
    };
    if (a.hasAttribute("data-l")) {
      var line = data.lines[+a.getAttribute("data-l")];
      line[1].forEach(function (m) {
        var i = typeof m === "number" ? m : m[0], f = data.forms[i], spans = spansOf(f, typeof m === "number" ? null : [m[1], m[2]]);
        if (!spans.length) return;
        // The form the entry is named by is the entry's own, whatever other entries it is in too.
        bands.push({ name: f[0], spans: spans, shared: data.shared[i] > 1 && f[0] !== line[0], link: "card=" + encodeURIComponent(f[0]) });
        addWiki(f, spans);
      });
    } else if (a.hasAttribute("data-f")) {
      var f = data.forms[+a.getAttribute("data-f")];
      bands.push({ name: f[0], spans: f[2], shared: false, link: "card=" + encodeURIComponent(f[0]) });
      addWiki(f, f[2]);
    } else {
      // A city: a band to each of its names, from the year it took the name to the year before the next (a change
      // dated within a year, 1930.2356, is in that year for both).
      var c = data.cities[+a.getAttribute("data-c")], byName = {};
      // data.json gives a city's last year on the map (build-index.mjs reads it from the city files' exclusive until).
      var until = c[2] === null ? data.today : String(c[2]);
      c[3].forEach(function (n, k) {
        var from = Math.floor(n[0]), next = c[3][k + 1], to = until;
        if (next) { var ny = Math.floor(next[0]); to = String(next[0] !== ny ? ny : toYear(ofYear(ny) - 1)); }
        if (ofYear(yearOf(to)) < ofYear(from)) to = String(from);
        var b = byName[n[1]];
        if (!b) { b = byName[n[1]] = { name: n[1], spans: [], shared: false, link: "city=" + encodeURIComponent(c[0]) }; bands.push(b); }
        b.spans.push([String(from), to]);
      });
      if (c[4]) wiki.push([c[0], "https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/" + c[4], null]);
    }
    return { bands: bands, wiki: wiki };
  }
  // "1468 to 1814", "1814 to today", "1066".
  function when(span) {
    var a = eraYear(yearOf(span[0])), b = span[1] === data.today ? T("today") : eraYear(yearOf(span[1]));
    return a === b ? a : T("{from} to {to}", { from: a, to: b });
  }

  // ---- An entry, open under its name. ----

  var open = null; // { a (the name's link), li (the entry), watch }
  function setHash(id) {
    try { history.replaceState(history.state, "", id ? "#" + id : location.pathname + location.search); } catch (e) {}
  }
  function shut(keepHash) {
    if (!open) return;
    open.a.setAttribute("aria-expanded", "false");
    open.a.removeAttribute("aria-controls");
    if (open.watch) open.watch.disconnect();
    if (open.li.parentNode) open.li.parentNode.removeChild(open.li);
    open = null;
    if (!keepHash) setHash("");
  }
  function show(a, quiet) {
    var li = a.parentNode;
    if (open && open.a === a) return;
    // Shutting the one above moves this name up the page by its height: the name is kept where it is in the window.
    var was = a.getBoundingClientRect().top;
    shut(true);
    var box = el("li", "ix-entry");
    box.id = "ix-entry";
    box.setAttribute("aria-label", a.textContent);
    var head = el("div", "ix-entry-head");
    head.appendChild(el("h4", "ix-entry-name", a.textContent));
    var close = el("button", "ix-close", T("Close"));
    close.type = "button";
    close.addEventListener("click", function () { shut(); try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); } });
    head.appendChild(close);
    box.appendChild(head);
    var body = el("div", "ix-entry-body");
    body.appendChild(el("p", "ix-wait", "\u2026"));
    box.appendChild(body);
    li.parentNode.insertBefore(box, li.nextSibling);
    a.setAttribute("aria-expanded", "true");
    a.setAttribute("aria-controls", "ix-entry");
    open = { a: a, li: box, watch: null };
    if (!quiet) {
      var now = a.getBoundingClientRect().top, sc = root === document ? null : root;
      if (Math.abs(now - was) > 1) { if (sc) sc.scrollTop += now - was; else window.scrollBy({ top: now - was, behavior: "instant" }); }
    }
    setHash(li.id);
    var mine = open;
    load().then(function () {
      if (open !== mine) return;
      fill(body, entryOf(a));
    }, function () {
      if (open !== mine) return;
      body.textContent = "";
      body.appendChild(el("p", "ix-wait", T("The Index's details could not be loaded. Press the name again to try once more.")));
    });
  }

  var STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000];
  function fill(body, entry) {
    body.textContent = "";
    var t0 = Infinity, t1 = -Infinity;
    entry.bands.forEach(function (b) { b.spans.forEach(function (s) { t0 = Math.min(t0, startOf(s[0])); t1 = Math.max(t1, endOf(s[1])); }); });
    if (!(t1 > t0)) return;
    // The scale: from 5% of the entry's length before its first date to 5% after its last.
    var pad = Math.max((t1 - t0) * 0.05, 0.5), d0 = t0 - pad, d1 = t1 + pad, len = d1 - d0;
    var pct = function (t) { return (t - d0) / len * 100; };
    var time = el("div", "ix-time"), bands = el("ol", "ix-bands"), tracks = [];
    entry.bands.forEach(function (b) {
      var row = el("li", "ix-band" + (b.shared ? " is-shared" : ""));
      row.appendChild(el("span", "ix-band-name", b.name));
      var track = el("span", "ix-track");
      b.spans.forEach(function (s) {
        var link = el("a", "ix-span"), x0 = startOf(s[0]), x1 = endOf(s[1]);
        link.href = "../?y=" + s[0] + "&" + b.link;
        link.setAttribute("aria-label", b.name + ", " + when(s));
        link.style.left = pct(x0).toFixed(3) + "%";
        link.style.width = (pct(x1) - pct(x0)).toFixed(3) + "%";
        link._span = s; link._band = b; link._x = [x0, x1];
        track.appendChild(link);
      });
      row.appendChild(track);
      row.appendChild(el("span", "ix-when", b.spans.map(when).join(" | ")));
      bands.appendChild(row);
      tracks.push(track);
    });
    time.appendChild(bands);
    var axis = el("div", "ix-axis");
    axis.setAttribute("aria-hidden", "true");
    time.appendChild(axis);
    var tip = el("span", "ix-tip");
    tip.hidden = true;
    time.appendChild(tip);
    body.appendChild(time);
    if (entry.bands.some(function (b) { return b.shared; })) body.appendChild(el("p", "ix-note", T("A hatched band is a state that is in other entries too.")));
    if (entry.wiki.length) {
      var p = el("p", "ix-wiki");
      p.appendChild(el("span", "sh-label", T("Wikipedia")));
      entry.wiki.forEach(function (w, k) {
        if (k) p.appendChild(el("i", "", " | "));
        var link = el("a", "", w[0]);
        link.href = w[1]; link.target = "_blank"; link.rel = "noopener";
        p.appendChild(link);
        if (w[2]) p.appendChild(el("span", "ix-wiki-when", ", " + w[2].map(when).join(", ")));
      });
      body.appendChild(p);
    }

    // The ticks, at round years far enough apart for their figures at the scale's width; drawn again when it changes.
    var drawn = 0;
    var ticks = function () {
      var w = axis.clientWidth;
      if (!w || Math.abs(w - drawn) < 1) return;
      drawn = w;
      var bc = toYear(d0) < 0, need = (bc ? 92 : toYear(d0) < 1000 ? 72 : 58) / w * len, step = STEPS[STEPS.length - 1];
      for (var k = 0; k < STEPS.length; k++) if (STEPS[k] >= need) { step = STEPS[k]; break; }
      var at = [];
      // Round years of the calendar (500 BC, AD 500), each placed where its year begins; there is no year 0.
      for (var y = Math.ceil(toYear(d0) / step) * step; y <= toYear(d1); y += step) {
        if (y === 0) continue;
        var x = ofYear(y);
        if (x >= d0 && x <= d1) at.push([y, pct(x)]);
      }
      axis.textContent = "";
      at.forEach(function (t) {
        var s = el("span", "ix-tick" + (t[1] * w / 100 < 30 ? " is-first" : (100 - t[1]) * w / 100 < 30 ? " is-last" : ""));
        s.style.left = t[1].toFixed(3) + "%";
        s.appendChild(el("i", "", eraYear(t[0])));
        axis.appendChild(s);
      });
      tracks.forEach(function (track) {
        Array.prototype.slice.call(track.querySelectorAll("i")).forEach(function (i) { track.removeChild(i); });
        at.forEach(function (t) { var i = el("i"); i.style.left = t[1].toFixed(3) + "%"; track.insertBefore(i, track.firstChild); });
      });
    };
    ticks();
    if (window.ResizeObserver && open) { open.watch = new ResizeObserver(ticks); open.watch.observe(axis); }

    // The date under the pointer on a band, as a ?y= string within the band's span: its first or last date in their own
    // years, and the year alone between them.
    var dateAt = function (link, clientX) {
      var s = link._span, r = link.parentNode.getBoundingClientRect();
      if (clientX === null || !r.width) return s[0];
      var t = d0 + (clientX - r.left) / r.width * len;
      t = Math.max(link._x[0], Math.min(link._x[1] - 1e-6, t));
      var y = toYear(t), a = yearOf(s[0]), b = yearOf(s[1]);
      return y <= a ? s[0] : y >= b ? (a === b ? s[0] : s[1]) : String(y);
    };
    var hrefAt = function (link, clientX) { return "../?y=" + dateAt(link, clientX) + "&" + link._band.link; };
    var tipAt = function (link, clientX) {
      tip.textContent = T("Open the map in {date}", { date: eraYear(yearOf(dateAt(link, clientX))) });
      tip.hidden = false;
      var box = time.getBoundingClientRect(), r = link.getBoundingClientRect();
      var x = (clientX === null ? r.left + Math.min(r.width / 2, 40) : clientX) - box.left, half = tip.offsetWidth / 2;
      tip.style.left = Math.max(0, Math.min(box.width - 2 * half, x - half)) + "px";
      tip.style.top = (r.top - box.top - tip.offsetHeight - 1) + "px";
    };
    time.addEventListener("pointermove", function (e) {
      var link = e.target.closest ? e.target.closest("a.ix-span") : null;
      if (link && e.pointerType !== "touch") tipAt(link, e.clientX); else tip.hidden = true;
    });
    time.addEventListener("pointerleave", function () { tip.hidden = true; });
    time.addEventListener("focusin", function (e) {
      var link = e.target.closest ? e.target.closest("a.ix-span") : null;
      if (link && link.matches(":focus-visible")) tipAt(link, null);
    });
    time.addEventListener("focusout", function () { tip.hidden = true; });
    // A press: the link's address is made that of the year pressed (a press from the keyboard has no place, and goes
    // to the span's first date). In the atlas the map goes to that date with that card, with no load (CH_GOTO in
    // app.js), and the sheet goes down with the map's new address pushed over the Index's (CH_SHEET.down), so Back
    // comes back to the Index with its entry open. A press that asks for a new tab or window is left to the browser,
    // as is every press on the page of its own.
    time.addEventListener("click", function (e) {
      var link = e.target.closest ? e.target.closest("a.ix-span") : null;
      if (!link) return;
      link.setAttribute("href", hrefAt(link, e.detail ? e.clientX : null));
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !inAtlas()) return;
      e.preventDefault();
      var to = link.href, q = new URL(to).searchParams, o = { y: q.get("y") };
      if (q.get("card")) o.card = q.get("card");
      if (q.get("city")) o.city = q.get("city");
      if (window.CH_GOTO && window.CH_SHEET.down && window.CH_GOTO(o)) { window.CH_SHEET.down(to); return; }
      // An atlas that cannot move there (not ready yet): the sheet goes down and the atlas is loaded at that address.
      var go = function () { location.assign(to); };
      window.CH_SHEET.close().then(go, go);
    });
    // The same for a press that opens a menu or a new tab without a click (the middle button, a long press).
    time.addEventListener("pointerdown", function (e) {
      var link = e.target.closest ? e.target.closest("a.ix-span") : null;
      if (link) link.setAttribute("href", hrefAt(link, e.clientX));
    });
  }

  // ---- Find. ----

  var SPECIAL = { "Ø": "O", "ø": "o", "Æ": "A", "æ": "a", "Œ": "O", "œ": "o", "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "Ð": "D", "ð": "d", "Þ": "T", "þ": "t", "ß": "s", "Ħ": "H", "ħ": "h", "ı": "i" };
  // As tools/build-index.mjs folds a name to file it: the special letters, then every accent, off; and in small letters.
  function fold(s) {
    s = String(s).replace(/[ØøÆæŒœŁłĐđÐðÞþßĦħı]/g, function (c) { return SPECIAL[c]; });
    if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.toLowerCase().replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019\u02bb\u02bc]/g, "'").replace(/\s+/g, " ").trim();
  }
  var form = root.querySelector(".ix-find"), q = root.querySelector(".ix-find-q"), none = root.querySelector(".ix-none");
  var items = null, blocks = null, withNames = false, asked = "", cols = 0;
  // Every name on the page, with what it is found by: a reference by its own name, an entry by its name and, once the
  // data has come, by the names of its line's forms or the city's names.
  function gather() {
    if (items) return;
    items = []; blocks = [];
    lists.forEach(function (list) {
      Array.prototype.forEach.call(list.querySelectorAll(".ix-block"), function (block) {
        var b = { el: block, list: list, n: 0, all: 0, link: list.querySelector('.ix-letters a[href$="#' + block.id + '"]') };
        blocks.push(b);
        for (var li = block.querySelector(".ix-names").firstElementChild; li; li = li.nextElementSibling) {
          if (li.className === "ix-entry") continue;
          var ref = li.className === "ix-ref", a = ref ? null : li.firstElementChild;
          var text = ref ? li.firstChild.nodeValue.replace(/,[^,]*$/, "") : a.textContent;
          items.push({ li: li, a: a, b: b, key: fold(text), on: true });
          b.all++;
        }
        b.n = b.all;
      });
    });
  }
  function addNames() {
    if (withNames || !data || !items) return;
    withNames = true;
    items.forEach(function (it) {
      var a = it.a, more = null;
      if (!a) return;
      if (a.hasAttribute("data-l")) more = data.lines[+a.getAttribute("data-l")][1].map(function (m) { return data.forms[typeof m === "number" ? m : m[0]][0]; });
      else if (a.hasAttribute("data-c")) more = data.cities[+a.getAttribute("data-c")][3].map(function (n) { return n[1]; });
      if (more && more.length > 1) it.key += "\n" + fold(more.join("\n"));
    });
  }
  function filter() {
    var want = fold(q.value);
    if (want === asked && (!want || withNames === filter.names)) return;
    gather();
    addNames();
    filter.names = withNames;
    // How many names a row holds, for the room a block out of sight is given (read before anything is changed).
    if (want && !cols) {
      var ul = root.querySelector(".ix-block:not([hidden]) .ix-names");
      cols = ul ? Math.max(1, getComputedStyle(ul).gridTemplateColumns.split(" ").length) : 2;
    }
    if (open && want) shut();
    var shown = 0, k, it, on;
    for (k = 0; k < blocks.length; k++) blocks[k].n = 0;
    for (k = 0; k < items.length; k++) {
      it = items[k];
      on = !want || it.key.indexOf(want) >= 0;
      if (on) { it.b.n++; shown++; }
      if (on !== it.on) { it.on = on; it.li.hidden = !on; }
    }
    var left = {};
    for (k = 0; k < blocks.length; k++) {
      var b = blocks[k], gone = b.n === 0;
      if (b.el.hidden !== gone) {
        b.el.hidden = gone;
        if (b.link) { if (gone) b.link.setAttribute("aria-disabled", "true"); else b.link.removeAttribute("aria-disabled"); }
      }
      // A block out of sight is not laid out, and would keep the height it last had: while Find is in use it is given
      // the height its names now need, as near as can be told.
      b.el.style.containIntrinsicBlockSize = want && !gone ? (36 + Math.max(60, Math.ceil(b.n / cols) * 34)) + "px" : "";
      if (!gone) left[b.list.id] = true;
    }
    lists.forEach(function (list) { var gone = !left[list.id]; if (list.hidden !== gone) list.hidden = gone; });
    if (none) none.hidden = shown > 0;
    asked = want;
  }
  function clearFind() {
    if (!q || !q.value) return;
    q.value = "";
    filter();
  }
  if (form && q) {
    form.hidden = false;
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    // On coming to the field, before a letter is typed: the names are gathered (20 ms of reading the page, which the
    // first keystroke is spared), and the data is asked for, so that an entry is found by its other names from the start.
    q.addEventListener("focus", function () {
      setTimeout(gather, 0);
      load().then(function () { if (q.value) filter(); else if (items) addNames(); }, function () {});
    });
    q.addEventListener("input", filter);
    q.addEventListener("search", filter);
    q.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !q.value) return;
      e.preventDefault();
      e.stopPropagation();
      clearFind();
    });
    // A page come back to (the browser's Back) may have kept what was typed.
    if (q.value) load().then(filter, filter);
  }
  var how = root.querySelector(".ix-how");
  if (how) how.hidden = false;

  // ---- Presses on the lists. ----

  function entryLink(li) {
    var a = li && li.firstElementChild;
    return a && a.tagName === "A" && (a.hasAttribute("data-l") || a.hasAttribute("data-f") || a.hasAttribute("data-c")) ? a : null;
  }
  function byId(id) {
    try { return root.querySelector('[id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, "\\$&")) + '"]'); } catch (e) { return null; }
  }
  function hashOf(a) {
    var h = a.getAttribute("href") || "", i = h.indexOf("#");
    if (i < 0) return "";
    try { return decodeURIComponent(h.slice(i + 1)); } catch (e) { return ""; }
  }
  // Goes to a place in the lists and stays on it while the letter blocks around it are laid out. A block out of sight
  // is taken to be 400 px tall until it is first drawn (content-visibility in index.css), so a jump lands by those
  // guesses and the place moves as the blocks near it are drawn: the jump is made at once, not smoothly (a smooth one
  // draws every block it passes, and the place moves under it), and made again each frame until the place is still,
  // for at most a second and a half, or until the reader scrolls.
  var landing = 0;
  function land(el) {
    var sc = root === document ? null : root, n = 0, still = 0, mine = ++landing;
    var pos = function () { return sc ? sc.scrollTop : window.scrollY; };
    var stop = function () { landing++; };
    var go = function () {
      if (mine !== landing || !el.isConnected) return;
      var was = pos();
      el.scrollIntoView({ block: "start", behavior: "instant" });
      still = Math.abs(pos() - was) < 1 ? still + 1 : 0;
      if (still >= 6) return done();
      if (++n < 90) requestAnimationFrame(go); else done();
    };
    var done = function () { ["wheel", "touchstart", "keydown"].forEach(function (t) { window.removeEventListener(t, stop, true); }); };
    ["wheel", "touchstart", "keydown"].forEach(function (t) { window.addEventListener(t, stop, { capture: true, passive: true }); });
    go();
  }
  Array.prototype.forEach.call(root.querySelectorAll(".ix-groups, .ix-letters"), function (nav) {
    nav.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a[href]") : null, to = a ? byId(hashOf(a)) : null;
      if (!to) return;
      e.preventDefault();
      land(to);
      setHash(to.id);
    });
  });

  // Goes to an entry and opens it (from a reference's link, or the page's own address).
  function lead(li, focus) {
    var a = entryLink(li);
    if (!a) return false;
    if (li.hidden) clearFind();
    show(a, true);
    land(li);
    if (focus) try { a.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  lists.forEach(function (list) {
    list.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest(".ix-names > li > a") : null;
      if (!a || a.parentNode.className === "ix-entry") return;
      if (entryLink(a.parentNode) === a) {
        e.preventDefault();
        if (open && open.a === a) shut(); else show(a);
        return;
      }
      // A reference's link: to the entry it names, opened.
      var li = byId(hashOf(a));
      if (li && lead(li, true)) e.preventDefault();
    });
    // A name is said to open something once it is come to, if its turn below has not come yet.
    list.addEventListener("focusin", function (e) {
      var a = e.target;
      if (a && a.tagName === "A" && !a.hasAttribute("aria-expanded") && entryLink(a.parentNode) === a) a.setAttribute("aria-expanded", "false");
    });
  });

  // Every name is said to open something (aria-expanded="false") soon after the page is read, for a screen reader that
  // reads the lists without moving the focus: 1,000 names at a time, when the browser is idle, so the page is not held
  // (the handler above covers a name come to before its turn). Not in the page as served: without this script the
  // names are plain links. It stops if the page has gone from the sheet.
  (function () {
    var links = root.querySelectorAll(".ix-names > li > a[data-l], .ix-names > li > a[data-f], .ix-names > li > a[data-c]"), at = 0;
    var later = window.requestIdleCallback ? function (f) { window.requestIdleCallback(f, { timeout: 1500 }); } : function (f) { setTimeout(f, 60); };
    var slice = function () {
      if (!lists[0].isConnected) return;
      for (var end = Math.min(links.length, at + 1000); at < end; at++) if (!links[at].hasAttribute("aria-expanded")) links[at].setAttribute("aria-expanded", "false");
      if (at < links.length) later(slice);
    };
    later(slice);
  })();

  // The references say "see" in the page's language, where it has the word (the lists are left out of page-lang.js's
  // walk, their names being English by design).
  var see = T("see");
  if (see !== "see") Array.prototype.forEach.call(root.querySelectorAll(".ix-names > .ix-ref"), function (li) {
    var t = li.firstChild;
    if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/, see\s*$/, ", " + see + " ");
  });

  // Opened at an entry's address (index/#e-denmark), the entry is open.
  var at = "";
  try { at = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  var first = at ? byId(at) : null;
  if (first && entryLink(first)) show(entryLink(first), true);
  if (first) land(first);
})();
