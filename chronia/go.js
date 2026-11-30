// CHRONIA lives at chroniaatlas.com. On noahdarwinlee.com (GitHub Pages, which cannot redirect), its old
// pages send their visitors on to the same page there, with the date and view in the link.
(function () {
  if (!/(^|\.)noahdarwinlee\.com$|\.github\.io$/.test(location.hostname)) return;
  var path = location.pathname.replace(/^(\/noahdarwinlee)?\/chronia(\/|$)/, "/");
  location.replace("https://chroniaatlas.com" + path + location.search + location.hash);
})();
// From one of the atlas's pages arrived at directly (Sources, FAQ, and the rest) to the atlas, or the other way, the
// browser may show the change as one (a cross-document view transition, which app.css and sheet.css ask for): it is
// named sheet-up into the atlas and sheet-down into a page, and the stylesheets slide only those. Any other change
// (the atlas to itself, a page to another) is shown at once. This runs in the head, before the page is first shown.
(function () {
  var me = document.currentScript && document.currentScript.src;
  if (!me || !window.URL) return;
  var root = new URL(".", me).pathname;
  var kind = function (href) {
    var p;
    try { p = new URL(href).pathname; } catch (e) { return ""; }
    if (p === root || p === root + "index.html") return "atlas";
    return /^(moreinfo|privacy|terms|team|faq|premium|index)\/(index\.html)?$/.test(p.slice(root.length)) && p.indexOf(root) === 0 ? "page" : "";
  };
  var slide = function (from, to) {
    var a = kind(from), b = kind(to);
    return a === "page" && b === "atlas" ? "sheet-up" : a === "atlas" && b === "page" ? "sheet-down" : "";
  };
  // A change not shown as one rejects its promises; nothing waits on them, so they are caught.
  var calm = function (vt) {
    var quiet = function () {};
    ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (vt[k] && vt[k].then) vt[k].then(quiet, quiet); });
  };
  // Leaving: a change that will not slide is let go here (left to the next page, which may not ask for one at all,
  // the browser reports it as an error). So is the atlas's fall back to loading a page it could not fetch (sheet.js).
  window.addEventListener("pageswap", function (e) {
    var vt = e.viewTransition, to = e.activation && e.activation.entry && e.activation.entry.url;
    if (!vt) return;
    calm(vt);
    if (!to || window.CH_PLAIN_LOAD || !slide(location.href, to)) vt.skipTransition();
  });
  window.addEventListener("pagereveal", function (e) {
    var vt = e.viewTransition;
    if (!vt) return;
    calm(vt);
    var from = window.navigation && navigation.activation && navigation.activation.from;
    var type = from && from.url ? slide(from.url, location.href) : "";
    if (type && vt.types) vt.types.add(type); else vt.skipTransition();
  });
})();
