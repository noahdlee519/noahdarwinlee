// CHRONIA | the sheet below the map. In the atlas, the atlas's own pages (Sources, Privacy, Terms, Team, FAQ, Premium,
// and the Index) are printed on the same sheet as the map, below it: a link to one fetches the page, puts its band and
// its <main> in #sheet (under the map, out of sight), and moves the map and the page up together by the window's
// height (DESIGN-DIRECTION §6). The north point, the foot's button, Escape, and the browser's Back move them down
// again, and the atlas is as it was: the address, the title, the about note, and the map, which is left alone.
//
// The page is the same file a reader can open on its own: its stylesheets and its own scripts come with it (a script is
// run again each time its page is shown), its links are read from its own address, and it is translated into the
// atlas's language as page-lang.js translates a page. A page that cannot be fetched is loaded as an ordinary page.
//
// window.CH_SHEET = { open(url, { push }), close({ push }), isOpen() }: open shows the page at url (pushing its address
// unless push is false), close goes back to the map. On document, the event "ch-sheet" says { covered: true } once the
// sheet covers the window and { covered: false } as it starts to leave it.
(function () {
  "use strict";
  var host = document.getElementById("sheet");
  if (!host || !window.fetch || !window.DOMParser || !window.Promise || !history.pushState) return;
  var me = document.currentScript && document.currentScript.src;
  var ROOT = new URL(".", me || location.href);
  var PAGES = ["moreinfo", "privacy", "terms", "team", "faq", "premium", "index"];
  var DOWN = 620, UP = 480, FADE = 160, EASE = "cubic-bezier(.62, .04, .2, 1)";
  var body = document.body, about = document.getElementById("about"), aboutBtn = document.getElementById("about-btn");
  var theme = document.querySelector('meta[name="theme-color"]');
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  // shown: the sheet is in the window, or on its way, and the address is the page's; backing: it is on its way down and
  // the tab's history is going back to the atlas's address. st: what the sheet was opened from, kept to put back.
  var shown = false, backing = false, st = {}, ran = [], quiet = [];
  var line = Promise.resolve();
  host.tabIndex = -1;
  // The sheet hangs beside the body, not in it: while the map is away the body clips everything of the map's that
  // reaches past the window (so nothing can be scrolled sideways), and the sheet must not be clipped with it.
  if (host.parentNode !== document.documentElement) document.documentElement.appendChild(host);

  // One thing at a time: an open asked for while the sheet is moving waits for it to stop.
  function queue(f) {
    var p = line.then(f);
    line = p.then(null, function () {});
    return p;
  }
  // The address of one of the sheet's pages under the atlas's root, or null.
  function pageOf(href) {
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.origin !== ROOT.origin || u.pathname.indexOf(ROOT.pathname) !== 0) return null;
    var m = /^([a-z]+)\/(index\.html)?$/.exec(u.pathname.slice(ROOT.pathname.length));
    return m && PAGES.indexOf(m[1]) >= 0 ? u : null;
  }
  function isAtlas(u) { return u.origin === ROOT.origin && (u.pathname === ROOT.pathname || u.pathname === ROOT.pathname + "index.html") && !u.search && !u.hash; }
  function tell(covered) {
    var e;
    try { e = new CustomEvent("ch-sheet", { detail: { covered: covered } }); } catch (x) { e = document.createEvent("CustomEvent"); e.initCustomEvent("ch-sheet", false, false, { covered: covered }); }
    document.dispatchEvent(e);
  }

  // page-lang.js, loaded once, for CH_PAGE_TRANSLATE and the CH_PAGE_T a page's script uses.
  var langReady = null;
  function pageLang() {
    if (!langReady) langReady = new Promise(function (ok) {
      if (window.CH_PAGE_TRANSLATE) return ok();
      var s = document.createElement("script");
      s.src = new URL("page-lang.js", ROOT).href;
      s.onload = s.onerror = function () { ok(); };
      document.head.appendChild(s);
    });
    return langReady;
  }
  // The page's stylesheets from this site that the atlas does not have yet (sheet.css, and Premium's premium.css),
  // added once and kept; the sheet is shown once they have loaded.
  var styles = {};
  function stylesOf(doc, base) {
    var have = {};
    Array.prototype.forEach.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { have[l.href] = true; });
    return Promise.all(Array.prototype.map.call(doc.querySelectorAll('link[rel="stylesheet"][href]'), function (l) {
      var u = new URL(l.getAttribute("href"), base);
      if (u.origin !== location.origin) return null;
      if (styles[u.href]) return styles[u.href];
      if (have[u.href]) return null;
      styles[u.href] = new Promise(function (ok) {
        var n = document.createElement("link");
        n.rel = "stylesheet";
        n.href = u.href;
        n.onload = n.onerror = function () { ok(); };
        document.head.appendChild(n);
      });
      return styles[u.href];
    }));
  }
  // The page into the sheet: its own <style>, its band, and its <main>, as the page has them. (Its addresses are read
  // from the page's address by rebase, once it is translated: a translation is looked up by the English HTML as the page
  // has it, links and all, so a unit with a link in it would not be found once its link was rewritten.)
  function fill(doc) {
    host.textContent = "";
    Array.prototype.forEach.call(doc.querySelectorAll("head style"), function (s) { host.appendChild(document.importNode(s, true)); });
    var band = doc.querySelector("body > .sh-band"), main = doc.querySelector("body > main.sh-sheet");
    if (band) host.appendChild(document.importNode(band, true));
    host.appendChild(document.importNode(main, true));
    var up = host.classList.contains("is-up");
    host.className = "sh-host " + (doc.body.className || "") + (up ? " is-up" : "");
    var only = doc.body.getAttribute("data-english-only");
    if (only) host.setAttribute("data-english-only", only); else host.removeAttribute("data-english-only");
    host.removeAttribute("lang");
  }
  // Every address in the sheet read from the page's address (a link to "../privacy/" in /faq/ is /privacy/, not the
  // atlas's ../privacy/), the translations' links with the rest.
  function rebase(base) {
    Array.prototype.forEach.call(host.querySelectorAll("[href], [src]"), function (el) {
      ["href", "src"].forEach(function (k) {
        var v = el.getAttribute(k);
        // A place on the page itself ("#report") needs no rewriting: with the sheet up, the address is the page's own.
        // (The Index has 10,000 of them.)
        if (v === null || v.charAt(0) === "#" || /^[a-z][a-z0-9+.-]*:/i.test(v)) return;
        try { el.setAttribute(k, new URL(v, base).href); } catch (e) {}
      });
    });
  }
  // The page's own scripts from this site, run again for this showing; those the atlas already runs (go.js, visit.js,
  // va.js) are not, and page-lang.js is the atlas's own (pageLang).
  function runScripts(doc, base) {
    var have = {};
    Array.prototype.forEach.call(document.querySelectorAll("script[src]"), function (s) { have[s.src] = true; });
    Array.prototype.forEach.call(doc.querySelectorAll("script[src]"), function (s) {
      var u = new URL(s.getAttribute("src"), base);
      if (u.origin !== location.origin || have[u.href] || /\/page-lang\.js$/.test(u.pathname)) return;
      var n = document.createElement("script");
      n.src = u.href;
      n.async = false;
      host.appendChild(n);
      ran.push(n);
    });
  }
  function translate() {
    return pageLang().then(function () {
      return new Promise(function (ok) {
        if (window.CH_PAGE_TRANSLATE) window.CH_PAGE_TRANSLATE(host, window.CH_LANG || "en", ok); else ok();
      });
    });
  }
  function toHash(hash, smooth) {
    var id = "";
    try { id = decodeURIComponent(String(hash || "").slice(1)); } catch (e) {}
    // Looked for in the sheet only: the page's ids may also be the atlas's (the FAQ's #report is its report panel's).
    var el = null;
    if (id) try { el = host.querySelector('[id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, "\\$&")) + '"]'); } catch (e) {}
    if (el) el.scrollIntoView({ block: "start", behavior: smooth && !(reduce && reduce.matches) ? "smooth" : "instant" });
  }

  // Arriving at a place on the page (faq/#report): once more when the page's faces have loaded, as the text above it
  // may then be taller or shorter, unless the reader has scrolled since.
  function arrive(hash) {
    if (!hash) return;
    toHash(hash);
    var at = host.scrollTop;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (shown && host.scrollTop === at) toHash(hash); });
  }

  // The map's controls are out of reach (not focusable, not read out) while the sheet covers them.
  function setQuiet(on) {
    if (on) {
      Array.prototype.forEach.call(body.children, function (el) {
        if (el === host || el.tagName === "SCRIPT" || el.inert) return;
        el.inert = true;
        quiet.push(el);
      });
    } else {
      quiet.forEach(function (el) { el.inert = false; });
      quiet = [];
    }
  }
  function setAbout(open) {
    if (!about) return;
    about.classList.toggle("is-open", open);
    about.classList.toggle("is-shut", !open);
    if (!open) about.classList.remove("is-hover");
    if (aboutBtn) aboutBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  // The slide: the map layer (the atlas's body) and the sheet below it move up together by the window's height, or down
  // again. Transform only. With reduced motion the sheet is faded in or out over the map.
  function play(el, frames, ms, easing) {
    if (!el.animate) return Promise.resolve(null);
    var a = el.animate(frames, { duration: ms, easing: easing || "linear", fill: "forwards" });
    return a.finished.then(function () { return a; }, function () { return a; });
  }
  function fading() { return !!(reduce && reduce.matches); }
  function cancel(list) { list.forEach(function (a) { if (a) a.cancel(); }); }
  function cover() {
    body.classList.add("ch-sheet-out");
    host.hidden = false;
    host.scrollTop = 0;
    var go;
    if (fading()) {
      host.classList.add("is-up");
      go = play(host, [{ opacity: 0 }, { opacity: 1 }], FADE).then(function (a) { body.classList.add("ch-sheet-on"); cancel([a]); });
    } else {
      // The two move as one: started in the same moment, with the same length and curve.
      body.classList.add("ch-sheet-on");
      host.classList.add("is-up");
      go = Promise.all([
        play(body, [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], DOWN, EASE),
        play(host, [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], DOWN, EASE)
      ]).then(cancel);
    }
    return go.then(function () {
      if (!shown) return;
      tell(true);
      setQuiet(true);
    });
  }
  function uncover() {
    tell(false);
    var go;
    body.classList.remove("ch-sheet-on");
    if (fading()) go = play(host, [{ opacity: 1 }, { opacity: 0 }], FADE).then(function (a) { return [a]; });
    else {
      host.classList.remove("is-up");
      go = Promise.all([
        play(body, [{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }], UP, EASE),
        play(host, [{ transform: "translateY(0)" }, { transform: "translateY(100%)" }], UP, EASE)
      ]);
    }
    return go.then(function (list) {
      host.hidden = true;
      host.classList.remove("is-up");
      body.classList.remove("ch-sheet-out");
      host.textContent = "";
      ran = [];
      cancel(list);
      // Last, once nothing moves: giving the map back its controls restyles all of it (60 ms in a slow browser).
      setQuiet(false);
    });
  }

  function show(doc, u, push) {
    var first = !shown;
    if (first) {
      st = {
        atlas: push ? location.pathname + location.search + location.hash : (history.state && history.state.atlas) || ROOT.pathname,
        title: document.title,
        theme: theme ? theme.getAttribute("content") : null,
        about: !!about && about.classList.contains("is-open"),
        from: document.activeElement
      };
      setAbout(false);
      if (st.from && about && about.contains(st.from) && st.from.blur) st.from.blur();
    }
    st.url = u.href;
    fill(doc);
    return translate().then(function () {
      rebase(u);
      if (push) {
        var s = { chSheet: 1, atlas: st.atlas, pushed: first ? true : !!st.pushed };
        if (first) history.pushState(s, "", u.href); else history.replaceState(s, "", u.href);
        st.pushed = s.pushed;
      } else st.pushed = !!(history.state && history.state.chSheet && history.state.pushed);
      shown = true;
      runScripts(doc, u);
      document.title = window.CH_PAGE_T ? window.CH_PAGE_T(doc.title) : doc.title;
      var tc = doc.querySelector('meta[name="theme-color"]');
      if (theme && tc) theme.setAttribute("content", tc.getAttribute("content"));
      if (!first) { host.scrollTop = 0; arrive(u.hash); return; }
      return cover().then(function () {
        if (!shown) return;
        try { host.focus({ preventScroll: true }); } catch (e) { host.focus(); }
        arrive(u.hash);
      });
    });
  }

  function open(url, opts) {
    var push = !opts || opts.push !== false;
    return queue(function () {
      var u = new URL(url, location.href);
      if (shown && st.url === u.href) return;
      return fetch(u.href, { credentials: "same-origin" }).then(function (res) {
        if (!res.ok) throw new Error(res.status + " " + u.href);
        return res.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        if (!doc.querySelector("body > main.sh-sheet")) throw new Error("no sheet in " + u.href);
        return Promise.all([stylesOf(doc, u), pageLang()]).then(function () { return show(doc, u, push); });
      }).then(null, function (e) {
        // Not there, or not a sheet: the page is loaded as a page of its own, with no slide (go.js), as it may not be one.
        if (window.console) console.warn("sheet: " + (e && e.message));
        window.CH_PLAIN_LOAD = true;
        location.assign(u.href);
      });
    });
  }

  function close(opts) {
    var push = !opts || opts.push !== false;
    // The sheet's address was pushed by open: going back to the map is going back in the tab's history (popstate then
    // brings the sheet down), so Back after it leaves the atlas, as it did before the page was opened.
    // The sheet starts down at once; until the address is the atlas's again (popstate), isOpen() stays true.
    return queue(function () {
      if (!shown) return;
      shown = false;
      if (push && st.pushed && history.state && history.state.chSheet) { backing = true; history.back(); }
      else if (push) history.replaceState(null, "", st.atlas);
      document.title = st.title;
      if (theme && st.theme !== null) theme.setAttribute("content", st.theme);
      var was = st;
      if (was.about) setAbout(true);
      return uncover().then(function () {
        var to = was.from;
        if (to && to !== document.body && document.contains(to) && to.getClientRects().length && (was.about || !about || !about.contains(to))) {
          try { to.focus({ preventScroll: true }); } catch (e) {}
        }
      });
    });
  }

  window.addEventListener("popstate", function () {
    if (backing) { backing = false; if (!pageOf(location.href)) return; }
    if (pageOf(location.href)) open(location.href, { push: false });
    else if (shown) close({ push: false });
  });

  // Links: in the atlas, one to a sheet page opens it in the sheet; in the sheet, one to another replaces the page, one
  // to a place on the same page goes there, one to the atlas (or [data-sheet-up]) goes back to the map. A click with a
  // modifier key, or not with the main button, is left to the browser (a new tab or window).
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var inSheet = host.contains(a), u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (inSheet && (a.hasAttribute("data-sheet-up") || isAtlas(u))) { e.preventDefault(); close(); return; }
    if (inSheet && u.hash && u.origin === location.origin && u.pathname === location.pathname && u.search === location.search) {
      e.preventDefault();
      toHash(u.hash, true);
      try { history.replaceState(history.state, "", u.href); } catch (x) {}
      return;
    }
    if (pageOf(u.href)) { e.preventDefault(); open(u.href); }
  });

  // Keys: Escape goes back to the map; no other key reaches the map's own handlers while the sheet is up (so the date,
  // the view, and the open card stay as they were). Keys and the pointer in the sheet stay in the sheet.
  window.addEventListener("keydown", function (e) {
    if (!shown) return;
    if (e.key === "Escape") {
      // A search field in the sheet with something typed in it takes Escape for itself: it empties the field (the Index's
      // Find), and the next Escape goes back to the map.
      var t = e.target;
      if (t && t.tagName === "INPUT" && t.type === "search" && t.value && host.contains(t)) return;
      e.preventDefault(); e.stopPropagation(); close(); return;
    }
    if (!host.contains(e.target)) e.stopPropagation();
  }, true);
  ["keydown", "keyup", "pointerdown", "pointermove", "pointerup", "wheel"].forEach(function (type) {
    host.addEventListener(type, function (e) { e.stopPropagation(); });
  });

  window.CH_SHEET = {
    open: open,
    close: close,
    isOpen: function () { return shown || backing; }
  };
})();
