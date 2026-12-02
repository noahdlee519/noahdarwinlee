(function () {
  "use strict";
  var URL = "https://jvcmeuqlyygpwelmvxuv.supabase.co/rest/v1/rpc/count_visit";
  var KEY = "sb_publishable_riL2FDo90GdB6yD7-Y3oNQ_3qSzudbu";
  var STORE = "chronia-last-view", GAP = 30 * 60000, now = Date.now(), last = 0;
  if (navigator.webdriver) return;
  try {
    last = +localStorage.getItem(STORE) || 0;
    localStorage.setItem(STORE, String(now));
  } catch (e) { }
  if (now - last < GAP) return;
  try {
    fetch(URL, {
      method: "POST",
      keepalive: true,
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: "{}",
    }).catch(function () { });
  } catch (e) { }
})();

// CHRONIA's daily totals of what readers do (Noah, 2 December 2026; the privacy page, section 3): CH_TALLY("play") asks
// the database to add one to the day's total for that action, at most once a day for each action in this browser, so a
// total says about how many readers did it. Nothing about the reader is sent: only the action's name. Only on
// chroniaatlas.com, never for automated browsers, and never in a browser with va-disable set (Noah's own).
(function () {
  "use strict";
  var URL = "https://jvcmeuqlyygpwelmvxuv.supabase.co/rest/v1/rpc/count_action";
  var KEY = "sb_publishable_riL2FDo90GdB6yD7-Y3oNQ_3qSzudbu", STORE = "chronia-tally";
  var off = navigator.webdriver || !/(^|\.)chroniaatlas\.com$/.test(location.hostname);
  try { if (localStorage.getItem("va-disable")) off = true; } catch (e) { }
  window.CH_TALLY = function (action) {
    if (off) return;
    var day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), done = {};
    try {
      done = JSON.parse(localStorage.getItem(STORE) || "{}") || {};
      if (done.day !== day) done = { day: day, a: [] };
      if (done.a.indexOf(action) >= 0) return;
      done.a.push(action);
      localStorage.setItem(STORE, JSON.stringify(done));
    } catch (e) { }
    try {
      fetch(URL, {
        method: "POST",
        keepalive: true,
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ a: action }),
      }).catch(function () { });
    } catch (e) { }
  };
})();
