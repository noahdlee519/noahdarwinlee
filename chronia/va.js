// Vercel Web Analytics for chroniaatlas.com (see the privacy page, section 3). It counts page views with the
// page's path, where the visitor came from, their country and region, and their browser, system, and kind of
// device, with no cookies; Vercel tells one visitor from another by a hash of the request that it drops after
// a day. Only on chroniaatlas.com (the same pages are served from noahdarwinlee.com/chronia/, which only
// redirects here), never for automated browsers, and never in a browser with va-disable set in its storage
// (localStorage.setItem("va-disable", "1") leaves Noah's own visits out). The address is sent without anything
// after the path but its campaign tags (utm_*), so the date and view in the # part never leave the browser.
(function () {
  "use strict";
  if (!/(^|\.)chroniaatlas\.com$/.test(location.hostname) || navigator.webdriver) return;
  try { if (localStorage.getItem("va-disable")) return; } catch (e) { }
  var tags = "";
  try {
    var keep = new URLSearchParams();
    new URLSearchParams(location.search).forEach(function (v, k) { if (/^utm_(source|medium|campaign|content|term)$/.test(k)) keep.set(k, v.slice(0, 100)); });
    tags = keep.toString();
  } catch (e) { }
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va("beforeSend", function (ev) {
    // Campaign tags (utm_source, utm_medium, utm_campaign, utm_content, utm_term) go with the first page view, so a
    // tagged link (a LinkedIn post's, say) is credited to where it was shared; nothing else after the path is sent. They
    // are read as the page opens, since the atlas soon writes its own date and view in their place (Noah, 2 December 2026).
    try {
      var u = new URL(ev.url);
      ev.url = u.origin + u.pathname + (tags ? "?" + tags : "");
      tags = "";
    } catch (e) { }
    return ev;
  });
  var s = document.createElement("script");
  s.defer = true;
  s.src = "/_vercel/insights/script.js";
  document.head.appendChild(s);
})();
