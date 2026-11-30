// Checks CHRONIA's sheet pages (the pages printed "below the map": the band at their top, and the sheet under it).
// Serve the repository root first (python3 -m http.server 8123), then:
// node tools/chronia-sheet-check.mjs [base URL] [name of one check]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = (process.argv[2] || "http://localhost:8123/chronia/").replace(/\/?$/, "/");
const only = process.argv[3];
const SIZES = [
  ["desktop", { viewport: { width: 1280, height: 900 } }],
  ["iPhone SE", { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]
];
const FAQ_IDS = ["dates", "jump", "uchronia", "control", "signs", "flat", "language", "sources", "accuracy", "report", "notes", "video", "premium", "signin", "reuse"];

const browser = await chromium.launch();
let bad = 0;
const failed = [];
const say = (ok, what, detail) => { if (!ok) { bad++; failed.push(what); } console.log((ok ? "ok   " : "FAIL ") + what + (ok || !detail ? "" : ": " + detail)); };

// Opens a page at one size and gathers its errors. Each page's Content-Security-Policy keeps Google's AdSense tag from
// loading, on purpose, and the browser reports that as an error; it is the one error let through.
const open = async (path, options) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/googlesyndication/.test(m.text() + " " + (m.location().url || ""))) errors.push(m.text()); });
  await page.route(/functions\/v1\//, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(base + path, { waitUntil: "load" });
  return { context, page, errors };
};

// What every sheet page has when arrived at directly: the band with its way back to the atlas, a roller that stays at
// the top of the window, and no sideways scroll. The band's coast runs past the right edge of its drawing (so there is
// never bare sea at the window's right), its graduated border has no second line over it, and the north point on the
// foot's brass button is the small one, 12 by 15 px.
const band = async (page, name) => {
  const up = await page.evaluate(() => { const a = document.querySelector(".sh-band .sh-up"); return a ? a.href : null; });
  say(up !== null && new URL(up).pathname === new URL(base).pathname, name + ": .sh-band .sh-up leads to the atlas", "its href is " + up);
  say(await page.evaluate(() => !!document.querySelector(".sh-band + main.sh-sheet")), name + ": main.sh-sheet follows the band");
  const bare = await page.evaluate(() => Array.from(document.querySelectorAll('.sh-band a, .sh-end a')).map((a) => a.getAttribute("href")).filter((h) => /^\/(?!\/)/.test(h)));
  say(bare.length === 0, name + ": the band's and the foot's links are relative", bare.join(", "));
  const coast = await page.evaluate(() => { const p = document.querySelector(".sh-foot svg path"); if (!p) return null; const b = p.getBBox(); return [b.x + b.width, p.ownerSVGElement.viewBox.baseVal.width]; });
  say(coast !== null && coast[0] >= coast[1] + 20, name + ": the coast runs past the right edge of the band", coast && "it ends at " + coast[0] + " of " + coast[1]);
  const over = await page.evaluate(() => { const f = document.querySelector(".sh-foot"); return f ? getComputedStyle(f, "::after").boxShadow : null; });
  say(over === "none", name + ": no second line over the graduated border", "its box-shadow is " + over);
  const north = await page.evaluate(() => { const v = document.querySelector(".sh-end .sh-btn svg"); if (!v) return null; const r = v.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  say(north !== null && north[0] === 12 && north[1] === 15, name + ": the foot button's north point is 12 by 15 px", "it is " + north);
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(150);
  // A short page (Team, on a desktop) cannot scroll past the foot of the map; its roller is then as far up as it goes.
  const top = await page.evaluate(() => { const r = document.querySelector(".sh-roller"), f = document.querySelector(".sh-foot"); return r && f ? r.getBoundingClientRect().top - Math.max(0, f.offsetHeight - window.scrollY) : null; });
  say(top !== null && Math.abs(top) <= 2, name + ": the roller stays at the top after scrolling 1500 px", "it is " + top + " px from there");
  const wide = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  say(wide[0] <= wide[1], name + ": no sideways scroll", wide[0] + " px of page in a window of " + wide[1]);
  await page.evaluate(() => window.scrollTo(0, 0));
};

// The five other pages: the addresses inside each that are linked from elsewhere, and how many numbered sections the
// three long ones have (each listed in the margin).
const PAGES = [
  ["team", { ids: [] }],
  ["moreinfo", { ids: ["short", "strip", "borders", "signs", "capitals", "cities", "divisions", "control", "geography", "notes", "rules", "limits", "licences"], sections: 13 }],
  ["privacy", { ids: ["comments", "uchronia"], sections: 17 }],
  ["terms", { ids: ["use", "premium", "comments", "uchronia"], sections: 16 }],
  ["premium", { ids: ["pm-buy", "pm-have", "pm-go", "pm-note"] }]
];

// The atlas, opened at a date and view (and without its tour), with its errors gathered. The page before it in the
// tab's history is the site's front page, so a second Back can be seen to leave the atlas.
const atlas = async (query, options) => {
  const context = await browser.newContext(options);
  // How many times the sheet has covered the window, and, as it leaves, when its slide (or fade) started and how long it
  // runs: the start time of the sheet's animation, made by sheet.js just after the "ch-sheet" that tells of it, from that
  // moment. It is read when the animation is ready, so a busy main thread later on does not change it.
  await context.addInitScript(() => {
    window.__covers = 0; window.__slideStart = null; window.__slideMs = null;
    document.addEventListener("ch-sheet", (e) => {
      if (e.detail.covered) { window.__covers++; return; }
      const t0 = performance.now(), s = document.getElementById("sheet");
      window.__slideStart = null; window.__slideMs = null;
      queueMicrotask(() => {
        const a = s && s.getAnimations()[0];
        if (a) a.ready.then(() => { if (a.startTime !== null) { window.__slideStart = Math.round(a.startTime - t0); window.__slideMs = a.effect.getTiming().duration; } });
      });
    });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/functions\/v1\/|wikipedia\.org|wikidata\.org/, (r) => r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await page.goto(new URL("/", base).href, { waitUntil: "load" });
  await page.goto(base + query, { waitUntil: "load" });
  await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
  return { context, page, errors };
};
const root = new URL(base).pathname;
// What the window shows: the address, whether the sheet is shown and covers the window, its heading, how far the map
// layer (the atlas's body, which carries the sheet below it) is moved, and whether the about note is open.
const seen = (page) => page.evaluate(() => {
  const s = document.getElementById("sheet"), h = s && s.querySelector("main h1"), r = s && s.getBoundingClientRect();
  const m = new DOMMatrixReadOnly(getComputedStyle(document.body).transform === "none" ? undefined : getComputedStyle(document.body).transform);
  return {
    path: location.pathname, search: location.search, title: document.title,
    shown: !!s && !s.hidden && r.height > 0, top: r ? Math.round(r.top) : null, h1: h ? h.textContent.trim() : null,
    moved: Math.round(m.m42), height: innerHeight,
    about: document.getElementById("about").classList.contains("is-open")
  };
});
const settle = (page, ms) => page.waitForTimeout(ms || 750);
// Waits, up to 3 s, for the sheet to cover the window for the nth time, and says so if it does not.
const covers = (page) => page.evaluate(() => window.__covers);
const coverNo = async (page, n, name) => {
  const ok = await page.waitForFunction((k) => window.__covers >= k, n, { timeout: 3000 }).then(() => true, () => false);
  if (!ok) say(false, name + ": the sheet covers the window within 3 s", "covered " + (await covers(page)) + " times, not " + n);
};
// The slide down and up take 620 ms and 480 ms: the sheet is gone within 1.2 s of the close, and the slide started
// within 100 ms of it (the map's redraw on the way back must not hold it).
const gone = async (page, name) => {
  const ok = await page.waitForFunction(() => document.getElementById("sheet").hidden, null, { timeout: 1200 }).then(() => true, () => false);
  say(ok, name + ": the sheet is gone within 1.2 s", JSON.stringify(await seen(page)));
  const at = await page.waitForFunction(() => window.__slideStart !== null && [window.__slideStart], null, { timeout: 1000 }).then((h) => h.jsonValue().then((v) => v[0]), () => null);
  say(at !== null && at < 100, name + ": the slide up started within 100 ms", "it started at " + at + " ms");
};
// With the sheet open, the window is no wider than itself and cannot be moved sideways, not even by a script.
const notWide = async (page, name) => {
  const w = await page.evaluate(async () => { const was = document.documentElement.scrollWidth; scrollTo(400, 0); await new Promise((r) => requestAnimationFrame(r)); const x = scrollX; scrollTo(0, 0); return [was, innerWidth, x]; });
  say(w[0] <= w[1], name + ": with the sheet open the page is no wider than the window", w[0] + " px of page in " + w[1]);
  say(w[2] === 0, name + ": with the sheet open, scrollTo(400, 0) leaves the window where it is", "scrollX " + w[2]);
};
// The atlas as it was, once the sheet has gone: its address, the map's date and view, and no sheet.
const back = async (page, name, about) => {
  await gone(page, name);
  const s = await seen(page);
  say(s.path === root && /[?&]y=1815(-|&|$)/.test(s.search) && /[?&]v=10\.00,48\.00,3\.00(&|$)/.test(s.search), name + ": the address is the atlas's again, with its date and view", s.path + s.search);
  say(!s.shown && s.moved === 0, name + ": the sheet is gone and the map is back in place", "shown " + s.shown + ", moved " + s.moved);
  say(s.title === "CHRONIA", name + ": the title is the atlas's again", s.title);
  if (about !== undefined) say(s.about === about, name + ": the about note is " + (about ? "open" : "closed") + " again, as it was");
};
// FAQ from the about note (opened first unless it is open), once it covers the window.
const openFaq = async (page, name, noteOpen) => {
  const n = await covers(page);
  if (!noteOpen) await page.click("#about-btn");
  await page.click("#about-tip a.ch-faq-link");
  await coverNo(page, n + 1, name);
};
const openPage = async (page, path, name) => {
  const n = await covers(page);
  await page.evaluate((p) => window.CH_SHEET.open(new URL(p, location.href).href), path);
  await coverNo(page, n + 1, name);
};

const CHECKS = {
  "faq direct": async () => {
    for (const [size, options] of SIZES) {
      const { context, page, errors } = await open("faq/?lang=en", options);
      const name = "faq, " + size;
      await band(page, name);
      // The answers are in the page as it is served (search engines read them), each under its own address.
      const html = await (await context.request.get(base + "faq/")).text();
      const served = FAQ_IDS.filter((id) => new RegExp('id="' + id + '"[^>]*>\\s*<h2[^>]*>[^<]+</h2>\\s*<p>\\s*\\S').test(html));
      say(served.length === 15, name + ": all 15 answers are in the HTML", "found " + served.length + ": " + served.join(", "));
      const shown = await page.evaluate((ids) => ids.filter((id) => { const p = document.querySelector("#" + id + " p"); return p && p.textContent.trim().length > 60 && p.getBoundingClientRect().height > 0; }), FAQ_IDS);
      say(shown.length === 15, name + ": all 15 answers are shown", "shown: " + shown.join(", "));
      const linked = await page.evaluate((ids) => ids.filter((id) => document.querySelector('.sh-margin a[href="#' + id + '"]')), FAQ_IDS);
      say(linked.length === 15, name + ": the margin lists all 15 questions", "listed: " + linked.join(", "));
      say(errors.length === 0, name + ": no console errors", errors.join(" | "));
      await context.close();
    }
  },
  "bands alike": async () => {
    // The six bands are copied by hand; their coasts must not drift apart.
    const context = await browser.newContext();
    const page = await context.newPage();
    const svg = async (path) => { await page.goto(base + path + "/?lang=en", { waitUntil: "load" }); return page.evaluate(() => { const v = document.querySelector(".sh-foot svg"); return v ? v.outerHTML : null; }); };
    const faq = await svg("faq");
    for (const [path] of PAGES) {
      const own = await svg(path);
      say(faq !== null && own === faq, path + ": the band's coast is the FAQ's", own === null ? "it has none" : "it differs");
    }
    await context.close();
  },
  "sheet in atlas": async () => {
    const { context, page, errors } = await atlas("?y=1815&v=10,48,3&tour=0", SIZES[0][1]);
    const name = "atlas, desktop";
    await page.waitForFunction(() => /v=10\.00,48\.00,3\.00/.test(location.search), null, { timeout: 10000 }).catch(() => {});
    const api = await page.evaluate(() => typeof window.CH_SHEET === "object" && ["open", "close", "isOpen"].every((k) => typeof window.CH_SHEET[k] === "function"));
    say(api, name + ": window.CH_SHEET has open, close, and isOpen", "CH_SHEET is " + (await page.evaluate(() => typeof window.CH_SHEET)));
    if (!api) { await context.close(); return; }
    // Told when the sheet covers the window and when it starts to leave it.
    await page.evaluate(() => { window.__sheetEvents = []; document.addEventListener("ch-sheet", (e) => window.__sheetEvents.push(e.detail.covered)); });

    // FAQ from the about note.
    await openFaq(page, name);
    let s = await seen(page);
    say(s.path === root + "faq/", name + ": FAQ in the about note gives the address faq/", s.path + s.search);
    say(s.shown && s.top === 0 && s.h1 === "FAQ", name + ": the sheet covers the window with the FAQ", JSON.stringify(s));
    say(s.moved === -s.height, name + ": the map layer is moved up by the window's height", "moved " + s.moved + " of " + s.height);
    say(s.title === "FAQ | CHRONIA", name + ": the title is the FAQ's", s.title);
    say(!s.about, name + ": the about note is closed");
    say(await page.evaluate(() => window.CH_SHEET.isOpen()), name + ": CH_SHEET.isOpen() is true");
    say(JSON.stringify(await page.evaluate(() => window.__sheetEvents)) === "[true]", name + ": ch-sheet told that the window is covered", JSON.stringify(await page.evaluate(() => window.__sheetEvents)));
    // The roller stays at the top of the sheet's own scroller, and the sheet does not scroll sideways.
    const roll = await page.evaluate(async () => { const s = document.getElementById("sheet"); s.scrollTop = 1500; await new Promise((r) => setTimeout(r, 100)); const t = s.querySelector(".sh-roller").getBoundingClientRect().top; const w = [s.scrollWidth, s.clientWidth]; return [Math.round(t), w]; });
    say(Math.abs(roll[0]) <= 2, name + ": the roller stays at the top of the sheet after scrolling 1500 px", "it is at " + roll[0]);
    say(roll[1][0] <= roll[1][1], name + ": the sheet has no sideways scroll", roll[1].join(" in "));
    await page.evaluate(() => { document.getElementById("sheet").scrollTop = 0; });
    await notWide(page, name);
    // The margin's link to an answer whose id the atlas also uses (its report panel is #report) goes to the answer.
    await page.click('#sheet .sh-margin a[href$="#report"]');
    await page.waitForTimeout(900);
    const rep = await page.evaluate(() => { const s = document.getElementById("sheet"), a = s.querySelector('[id="report"]'); return [s.scrollTop, Math.round(a.getBoundingClientRect().top)]; });
    say(rep[0] > 0 && rep[1] >= 0 && rep[1] < 200, name + ": the margin's link to #report scrolls the sheet to that answer", "scrollTop " + rep[0] + ", the answer's top at " + rep[1]);
    say(/\/faq\/#report$/.test(await page.evaluate(() => location.pathname + location.hash)), name + ": and the address is faq/#report", await page.evaluate(() => location.href));
    // The page's links are its own: the margin's lead within it, the foot's to the other pages.
    const links = await page.evaluate(() => [document.querySelector('#sheet .sh-margin a').href, document.querySelector('#sheet .sh-end a[href*="privacy/"]').href]);
    say(new URL(links[0]).pathname === root + "faq/" && new URL(links[1]).pathname === root + "privacy/", name + ": the page's links are read from its own address", links.join(", "));

    // The north point.
    await page.click("#sheet .sh-roller .sh-up");
    await back(page, name + ", after the north point", true);
    say(JSON.stringify(await page.evaluate(() => window.__sheetEvents)) === "[true,false]", name + ": ch-sheet told that the window is uncovered", JSON.stringify(await page.evaluate(() => window.__sheetEvents)));
    say(!(await page.evaluate(() => window.CH_SHEET.isOpen())), name + ": CH_SHEET.isOpen() is false");

    // Escape.
    await openFaq(page, name + ", for Escape", true);
    await page.keyboard.press("Escape");
    await back(page, name + ", after Escape", true);

    // A card open on the map stays open through the sheet, and Escape closes only the sheet.
    await page.keyboard.press("Escape");
    await page.mouse.click(640, 450);
    await page.waitForFunction(() => !document.getElementById("card").hidden, null, { timeout: 10000 }).catch(() => {});
    const card = await page.evaluate(() => document.getElementById("card-name") && !document.getElementById("card").hidden ? document.getElementById("card-name").textContent : null);
    say(card !== null, name + ": a card opens on the map (for the next lines)");
    await openPage(page, "faq/", name + ", with a card");
    await page.keyboard.press("Escape");
    await back(page, name + ", with a card, after Escape");
    say(await page.evaluate((n) => !document.getElementById("card").hidden && document.getElementById("card-name").textContent === n, card), name + ": the card is still open, on " + card);
    await page.keyboard.press("Escape");
    await page.click("#about-btn");

    // A link in the sheet replaces the page there, and the browser's Back then goes to the map.
    await openFaq(page, name + ", for Privacy", true);
    await page.click('#sheet .sh-end a[href*="privacy/"]');
    await page.waitForFunction(() => { const h = document.querySelector("#sheet main h1"); return h && h.textContent.trim() === "Privacy policy"; }, null, { timeout: 3000 }).catch(() => {});
    s = await seen(page);
    say(s.path === root + "privacy/" && s.shown && s.top === 0 && s.h1 === "Privacy policy" && s.moved === -s.height, name + ": Privacy in the FAQ's foot replaces the page in the sheet", JSON.stringify(s));
    // The browser's Back, twice: to the map, then out of the atlas.
    await page.goBack();
    await back(page, name + ", after Back", true);
    await page.goBack();
    await page.waitForLoadState("load");
    say(new URL(page.url()).pathname === "/", name + ": a second Back leaves the atlas", page.url());

    // A page that is not there (or not yet) is opened as an ordinary page.
    await page.goForward(); await page.waitForLoadState("load");
    await page.waitForFunction(() => window.CH_SHEET, null, { timeout: 60000 });
    await Promise.all([page.waitForURL(/\/index\/$/, { timeout: 10000 }).catch(() => {}), page.evaluate(() => { window.CH_SHEET.open(new URL("index/", location.href).href); })]);
    say(new URL(page.url()).pathname === root + "index/", name + ": a page the sheet cannot fetch is loaded as a page of its own", page.url());
    say(errors.length === 0, name + ": no errors", errors.join(" | "));
    await context.close();

    // Ctrl-click: a new tab, and no sheet.
    {
      const { context, page } = await atlas("?y=1815&v=10,48,3&tour=0", SIZES[0][1]);
      await page.click("#about-btn");
      // Whether the atlas let each Ctrl-click through to the browser (read once every listener has run).
      await page.evaluate(() => { window.__ctrl = []; window.addEventListener("click", (e) => { if (e.ctrlKey) window.__ctrl.push(e.defaultPrevented); }); });
      // Headless Chromium now and then opens no tab for a Ctrl-click the page has let through (about 1 in 7, seen with
      // the atlas taking no part: the click reached the link, with the key, not prevented). So the click is made up to
      // three times, each given 8 s for its tab; the atlas must let every one through and open no sheet for any.
      let t = null;
      for (let i = 0; i < 3 && !t; i++) {
        const tab = context.waitForEvent("page", { timeout: 8000 }).catch(() => null);
        await page.click("#about-tip a.ch-faq-link", { modifiers: ["Control"] });
        t = await tab;
      }
      say(t !== null, "atlas, Ctrl-click: FAQ opens in a new tab");
      const passed = await page.evaluate(() => window.__ctrl);
      say(passed.length > 0 && passed.every((p) => p === false), "atlas, Ctrl-click: the atlas leaves the click to the browser", JSON.stringify(passed));
      await settle(page);
      const s = await seen(page);
      say(!s.shown && s.path === root, "atlas, Ctrl-click: FAQ opens no sheet", JSON.stringify(s));
      await context.close();
    }

    // In the reader's language.
    {
      const { context, page, errors } = await atlas("?lang=fr&tour=0", SIZES[0][1]);
      await openFaq(page, "atlas, French");
      const s = await seen(page);
      say(s.shown && s.h1 === "Questions fréquentes", "atlas, French: the FAQ in the sheet is in French", s.h1);
      say(s.title === "Questions fréquentes | CHRONIA", "atlas, French: and so is its title", s.title);
      say(errors.length === 0, "atlas, French: no errors", errors.join(" | "));
      await context.close();
    }

    // Reduced motion: a quick cross-fade in place of the slide.
    {
      const { context, page } = await atlas("?y=1815&v=10,48,3&tour=0", { ...SIZES[0][1], reducedMotion: "reduce" });
      await openFaq(page, "atlas, reduced motion");
      await page.keyboard.press("Escape");
      await gone(page, "atlas, reduced motion");
      await settle(page, 400);
      const took = await page.evaluate(async () => {
        const link = document.querySelector("#about-tip a.ch-faq-link"), sheet = document.getElementById("sheet");
        let t = performance.now();
        const down = await new Promise((r) => { document.addEventListener("ch-sheet", function on(e) { if (e.detail.covered) { document.removeEventListener("ch-sheet", on); r(performance.now() - t); } }); link.click(); });
        await new Promise((r) => setTimeout(r, 300));
        const up = await new Promise((r) => {
          new MutationObserver((m, o) => { if (sheet.hidden) { o.disconnect(); r(performance.now() - t); } }).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
          t = performance.now();
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        });
        return [Math.round(down), Math.round(up)];
      });
      // On the way up, the fade's own start and length: the sheet is hidden once the fade has ended and the main thread
      // is free, and the map's redraw (during the fade, Task 4) can make that later, though the fade is over by then.
      const fade = await page.waitForFunction(() => window.__slideStart !== null && [window.__slideStart, window.__slideMs], null, { timeout: 1000 }).then((h) => h.jsonValue(), () => [null, null]);
      const up = fade[0] === null ? null : fade[0] + fade[1];
      say(took[0] < 250 && up !== null && up < 250, "atlas, reduced motion: the sheet comes and goes in under 250 ms", "down " + took[0] + " ms, up " + up + " ms (hidden at " + took[1] + " ms)");
      await context.close();
    }

    // On a phone.
    {
      const { context, page, errors } = await atlas("?y=1815&v=10,48,3&tour=0", SIZES[1][1]);
      await openPage(page, "faq/", "atlas, iPhone SE");
      const s = await seen(page);
      say(s.shown && s.top === 0 && s.h1 === "FAQ" && s.moved === -s.height, "atlas, iPhone SE: the FAQ covers the window", JSON.stringify(s));
      // The map's own layers reach past the window's right edge, as they do without the sheet; the window does not scroll.
      await page.mouse.move(180, 400);
      await page.mouse.wheel(600, 0);
      await page.waitForTimeout(200);
      const wide = await page.evaluate(() => { const s = document.getElementById("sheet"); return [s.scrollWidth, s.clientWidth, s.scrollLeft, scrollX]; });
      say(wide[0] <= wide[1] && wide[2] === 0 && wide[3] === 0, "atlas, iPhone SE: no sideways scroll", wide.join(", "));
      await notWide(page, "atlas, iPhone SE");
      await page.evaluate(() => window.CH_SHEET.close());
      await back(page, "atlas, iPhone SE");
      // A link straight to an answer, opened in the sheet, arrives at that answer.
      await openPage(page, "faq/#report", "atlas, iPhone SE, faq/#report");
      await page.waitForTimeout(200);
      const deep = await page.evaluate(() => { const s = document.getElementById("sheet"), a = s.querySelector('[id="report"]'); return [s.scrollTop, Math.round(a.getBoundingClientRect().top)]; });
      say(deep[0] > 0 && deep[1] >= 0 && deep[1] < 200, "atlas, iPhone SE: faq/#report opened in the sheet arrives at that answer", "scrollTop " + deep[0] + ", the answer's top at " + deep[1]);
      await page.evaluate(() => window.CH_SHEET.close());
      await gone(page, "atlas, iPhone SE, from faq/#report");
      say(errors.length === 0, "atlas, iPhone SE: no errors", errors.join(" | "));
      await context.close();
    }

    // Arrived at directly, the north point loads the atlas, sliding down where the browser can (a view transition of
    // the type sheet-up); the atlas loaded from the atlas does not slide.
    {
      const context = await browser.newContext(SIZES[0][1]);
      await context.addInitScript(() => addEventListener("pagereveal", (e) => { const v = e.viewTransition; setTimeout(() => { window.__reveal = v ? Array.from(v.types).join(",") || "plain" : "none"; }, 0); }));
      const page = await context.newPage();
      await page.goto(base + "faq/?lang=en", { waitUntil: "load" });
      await page.click(".sh-band .sh-up");
      await page.waitForURL(new RegExp(root.replace(/\//g, "\\/") + "$"));
      await page.waitForFunction(() => window.__reveal !== undefined);
      const vt = await page.evaluate(() => window.__reveal);
      say(vt === "sheet-up" || vt === "none", "faq direct: the north point loads the atlas with the sheet-up transition", vt);
      await page.evaluate(() => location.assign(location.pathname + "?tour=0&y=1900"));
      await page.waitForLoadState("load");
      await page.waitForFunction(() => window.__reveal !== undefined);
      const again = await page.evaluate(() => window.__reveal);
      say(again !== "sheet-up", "atlas from the atlas: no sheet-up transition", again);
      await context.close();
    }
  },
  "pages direct": async () => {
    for (const [path, want] of PAGES) {
      for (const [size, options] of SIZES) {
        const { context, page, errors } = await open(path + "/?lang=en", options);
        const name = path + ", " + size;
        await band(page, name);
        const missing = await page.evaluate((ids) => ids.filter((id) => !document.getElementById(id)), want.ids);
        say(missing.length === 0, name + ": keeps its addresses (" + (want.ids.join(", ") || "none") + ")", "missing: " + missing.join(", "));
        say(await page.evaluate(() => !document.querySelector('.cp-sheet, .cp-top, .cp-foot, link[href$="page.css"]')), name + ": nothing of the old card is left");
        if (want.sections) {
          // Each numbered section has its heading, with its number before it, and its line in the margin.
          const got = await page.evaluate(() => {
            const heads = Array.from(document.querySelectorAll(".sh-text section[id] > h2.sh-h2")).map((h) => [h.parentNode.id, (h.querySelector(".sh-n") || {}).textContent]);
            return { heads, unlisted: heads.filter(([id]) => !document.querySelector('.sh-margin a[href="#' + id + '"]')).map(([id]) => id), listed: document.querySelectorAll(".sh-margin a").length };
          });
          say(got.heads.length === want.sections && got.heads.every(([, n], i) => n === String(i + 1)), name + ": its " + want.sections + " sections are numbered in order", "found " + got.heads.map(([, n]) => n).join(", "));
          say(got.listed === want.sections && got.unlisted.length === 0, name + ": the margin lists every section", got.listed + " listed; unlisted: " + got.unlisted.join(", "));
          say(await page.evaluate(() => /binding|reference/.test(document.body.getAttribute("data-english-only") || "")), name + ": is kept in English (data-english-only)");
        }
        if (path === "team") {
          const mail = await page.evaluate(() => Array.from(document.querySelectorAll('.sh-sheet a[href^="mailto:"]')).map((a) => a.textContent));
          say(mail.length === 3, name + ": three people, each with an address", mail.join(", "));
        }
        if (path === "premium") {
          // Signed out (no session in this browser), the button reads the same as for anyone and leads to the atlas's sign-in.
          const go = await page.evaluate(() => { const a = document.getElementById("pm-go"); return a ? [a.textContent, a.getAttribute("href"), a.getBoundingClientRect().height, a.classList.contains("sh-btn")] : null; });
          say(go !== null && go[0] === "Get Premium for $10" && go[1] === "../?signin=premium" && go[2] >= 48 && go[3], name + ": #pm-go is the brass button, reading \"Get Premium for $10\" and leading to the sign-in", JSON.stringify(go));
          say(await page.evaluate(() => { const n = document.getElementById("pm-note"); return !!n && n.getAttribute("role") === "status" && !document.getElementById("pm-buy").hidden && document.getElementById("pm-have").hidden; }), name + ": #pm-note is there, the price is shown, and the owner's line is not");
        }
        say(errors.length === 0, name + ": no console errors", errors.join(" | "));
        await context.close();
      }
    }
  },
  "premium in sheet": async () => {
    // Premium in the sheet. Signed out, its button closes the sheet and opens the account panel, as the atlas's
    // ?signin=premium does, with no page loaded; signed in, it still goes on to Stripe's payment page. The account
    // panel's, the save panel's, and the sign-in note's links to Premium and Privacy open the sheet.
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const TOKEN = "h." + b64({ sub: "11111111-1111-4111-8111-111111111111", email: "reader@example.com", user_metadata: { full_name: "A Reader" }, exp: Math.floor(Date.now() / 1000) + 3600 }) + ".s";
    const SESSION = JSON.stringify({ a: TOKEN, r: "refresh-token-refresh-token", e: Date.now() + 3600000 });
    const premiumAtlas = async (signedIn) => {
      const context = await browser.newContext(SIZES[0][1]);
      await context.addInitScript(([s, on]) => {
        window.__covers = 0;
        document.addEventListener("ch-sheet", (e) => { if (e.detail.covered) window.__covers++; });
        try { if (on) localStorage.setItem("chronia-auth", s); } catch (e) {}
      }, [SESSION, signedIn]);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route(/functions\/v1\/|wikipedia\.org|wikidata\.org|accounts\.google\.com/, (r) => {
        const u = r.request().url();
        if (/chronia-premium/.test(u)) {
          const body = JSON.parse(r.request().postData() || "{}"), auth = !!r.request().headers().authorization;
          if (body.action === "status") return r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ open: true, premium: false, signedIn: auth }) });
          if (body.action === "checkout" && auth) return r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/test_123" }) });
        }
        return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
      });
      await page.route("https://checkout.stripe.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>Stripe stand-in</title><h1>Pay</h1>" }));
      await page.goto(base + "?y=1815&v=10,48,3&tour=0", { waitUntil: "load" });
      await page.waitForFunction(() => window.__chronia && window.__chronia.ready(), null, { timeout: 120000 });
      return { context, page, errors };
    };
    const loads = (page) => page.evaluate(() => performance.getEntriesByType("navigation").length + "|" + performance.timeOrigin);
    const accountOpen = (page) => page.evaluate(() => !document.getElementById("account").hidden);
    const shut = async (page, name) => {
      await page.keyboard.press("Escape");
      const ok = await page.waitForFunction(() => document.getElementById("sheet").hidden && !window.CH_SHEET.isOpen(), null, { timeout: 3000 }).then(() => true, () => false);
      if (!ok) say(false, name + ": Escape closes the sheet");
    };
    // A real click on a link in the atlas, opening the sheet on the page it names.
    const viaLink = async (page, sel, h1, name) => {
      const n = await covers(page);
      await page.click(sel);
      await coverNo(page, n + 1, name);
      const s = await seen(page);
      say(s.shown && s.h1 === h1, name + ": opens " + h1 + " in the sheet", JSON.stringify(s));
      await shut(page, name);
    };

    {
      const name = "premium in sheet, signed out";
      const { context, page, errors } = await premiumAtlas(false);
      say(await page.evaluate(() => typeof window.CH_ACCOUNT_OPEN === "function"), name + ": window.CH_ACCOUNT_OPEN is there", String(await page.evaluate(() => typeof window.CH_ACCOUNT_OPEN)));
      // The account panel's links: See CHRONIA Premium, and How CHRONIA uses your account.
      await page.click("#account-btn");
      await page.waitForFunction(() => !document.getElementById("premium-out").hidden, null, { timeout: 10000 }).catch(() => {});
      await viaLink(page, "#premium-out a.ch-premium-buy", "CHRONIA Premium", name + ", account panel's See CHRONIA Premium");
      if (!(await accountOpen(page))) await page.click("#account-btn");
      await viaLink(page, '#account-out a[href="privacy/"]', "Privacy policy", name + ", account panel's How CHRONIA uses your account");
      // The save panel's Leave them out with Premium.
      if (await accountOpen(page)) await page.click("#account-btn");
      await page.click("#save-btn");
      await viaLink(page, "#img-opts-note a", "CHRONIA Premium", name + ", save panel's Leave them out with Premium");
      if (await page.evaluate(() => !document.getElementById("save").hidden)) await page.click("#save-btn");
      // The sign-in note's Privacy (the note is shown here at once, without its minute's wait).
      await page.evaluate(() => { document.getElementById("invite").hidden = false; });
      await viaLink(page, "#invite .ch-invite-foot a", "Privacy policy", name + ", sign-in note's Privacy");
      await page.evaluate(() => { document.getElementById("invite").hidden = true; });

      // Premium from the account panel; its button, signed out, closes the sheet and opens the account panel.
      if (!(await accountOpen(page))) await page.click("#account-btn");
      const before = await loads(page);
      let n = await covers(page);
      await page.click("#premium-out a.ch-premium-buy");
      await coverNo(page, n + 1, name);
      const go = await page.evaluate(() => { const a = document.querySelector("#sheet #pm-go"); return a ? [a.textContent.replace(/\s+/g, " ").trim(), a.href] : null; });
      say(go && go[0] === "Get Premium for $10", name + ": the button reads Get Premium for $10", JSON.stringify(go));
      say(go && go[1] === new URL("?signin=premium", base).href, name + ": the button's address is the atlas's sign-in (for a new tab)", JSON.stringify(go));
      await page.click("#sheet #pm-go");
      const closed = await page.waitForFunction(() => document.getElementById("sheet").hidden && !window.CH_SHEET.isOpen() && !document.getElementById("account").hidden, null, { timeout: 5000 }).then(() => true, () => false);
      const s = await seen(page);
      say(closed, name + ": the button closes the sheet and the account panel is open", JSON.stringify({ ...s, account: await accountOpen(page) }));
      say((await loads(page)) === before, name + ": and no page is loaded", before + " then " + (await loads(page)));
      say(s.path === root && /[?&]y=1815(-|&|$)/.test(s.search) && !/signin/.test(s.search), name + ": the address is the atlas's again", s.path + s.search);
      say(await page.evaluate(() => { const e = document.getElementById("account-premium-step"); return !!e && !e.hidden; }), name + ": the panel says to sign in for Premium, and that Stripe's page comes next");
      say(await page.evaluate(() => sessionStorage.getItem("chronia-premium-back")) === "1", name + ": the atlas remembers to go on to Premium after sign-in");

      // Open, close, open again, and one press runs one handler.
      await openPage(page, "premium/", name);
      await shut(page, name);
      await openPage(page, "premium/", name);
      await page.evaluate(() => { window.__pmBinds = 0; });
      await page.click("#sheet #pm-go");
      await page.waitForFunction(() => document.getElementById("sheet").hidden, null, { timeout: 5000 }).catch(() => {});
      say((await page.evaluate(() => window.__pmBinds)) === 1, name + ": shown twice, Premium's button runs one handler for one press", String(await page.evaluate(() => window.__pmBinds)));
      say(!(await page.evaluate(() => document.body.classList.contains("pm-had"))), name + ": Premium's page leaves nothing on the atlas's body");
      say(errors.length === 0, name + ": no errors", errors.join(" | "));
      await context.close();
    }
    {
      // Signed in: the button in the sheet still goes on to Stripe's payment page.
      const name = "premium in sheet, signed in";
      const { context, page, errors } = await premiumAtlas(true);
      await openPage(page, "premium/", name);
      const ready = await page.waitForFunction(() => { const a = document.querySelector("#sheet #pm-go"); return a && a.getAttribute("href") === "#buy" && a.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 10000 }).then(() => true, () => false);
      say(ready, name + ": the button is ready to buy", await page.evaluate(() => { const a = document.querySelector("#sheet #pm-go"); return a && a.outerHTML; }));
      await Promise.all([page.waitForURL(/checkout\.stripe\.com/, { timeout: 15000 }).catch(() => {}), page.click("#sheet #pm-go")]);
      say(/^https:\/\/checkout\.stripe\.com\//.test(page.url()), name + ": the button opens Stripe's payment page", page.url());
      say(errors.length === 0, name + ": no errors", errors.join(" | "));
      await context.close();
    }
  },
  rest: async () => {
    // While a page covers the window the map rests: it draws nothing and does not play, and on the way back it is drawn at
    // once and plays on. A fly-to the sheet cuts is at its end on return (never part of the way), and the address is the
    // map's: the write the map could not make while the page was up is made once the atlas's address is back.
    const name = "rest, desktop";
    const { context, page, errors } = await atlas("?y=1815&v=10,48,3&tour=0", SIZES[0][1]);
    const api = await page.evaluate(() => typeof window.__chronia.frames === "function");
    say(api, name + ": __chronia.frames() counts the frames drawn", "it is " + (await page.evaluate(() => typeof window.__chronia.frames)));
    if (!api) { await context.close(); return; }
    // The covered moments, and the view at each, taken before the atlas hears of it (window, capturing, comes first).
    await page.evaluate(() => {
      window.__sheetEvents = []; window.__coverView = null;
      window.addEventListener("ch-sheet", (e) => { const v = window.__chronia.view; window.__sheetEvents.push(e.detail.covered); if (e.detail.covered) window.__coverView = [v.lon, v.lat, v.zoom]; }, true);
    });
    const covered = (n) => page.waitForFunction((k) => window.__sheetEvents.length >= k, n, { timeout: 15000 });
    const frames = () => page.evaluate(() => window.__chronia.frames());

    // Playing, then FAQ.
    await page.evaluate(() => window.__chronia.play(true));
    await page.waitForTimeout(600);
    const f0 = await frames();
    say(f0 > 0 && !!(await page.evaluate(() => window.__chronia.playing())), name + ": the map plays and draws (for the next lines)", "frames " + f0);
    await page.evaluate(() => window.CH_SHEET.open(new URL("faq/", location.href).href));
    await covered(1);
    await page.waitForTimeout(1000);
    const f1 = await frames(), y1 = await page.evaluate(() => window.__chronia.year());
    await page.waitForTimeout(1000);
    const f2 = await frames(), y2 = await page.evaluate(() => window.__chronia.year());
    say(f2 === f1, name + ": with the page up, no frames are drawn", (f2 - f1) + " frames in a second");
    say(y2 === y1, name + ": and the date stands still", y1 + " then " + y2);
    say((await page.evaluate(() => window.__chronia.playing())) === false, name + ": and the map is not playing", String(await page.evaluate(() => window.__chronia.playing())));
    await page.evaluate(() => window.CH_SHEET.close());
    await page.waitForTimeout(1000);
    const f3 = await frames();
    say(f3 > f2, name + ": back on the map, frames are drawn again within a second", (f3 - f2) + " frames");
    say(!!(await page.evaluate(() => window.__chronia.playing())), name + ": and it plays again", String(await page.evaluate(() => window.__chronia.playing())));
    await page.evaluate(() => window.__chronia.play(false));
    await page.waitForTimeout(500);

    // A search's fly-to, all the way, for where it ends.
    const fly = async () => {
      await page.evaluate(() => window.__chronia.search("Japan"));
      await page.focus("#search-input");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
    };
    const viewNow = () => page.evaluate(() => { const v = window.__chronia.view; return [v.lon, v.lat, v.zoom]; });
    const near = (a, b) => Math.abs(((a[0] - b[0] + 540) % 360) - 180) < 0.01 && Math.abs(a[1] - b[1]) < 0.01 && Math.abs(a[2] / b[2] - 1) < 0.001;
    const start = await viewNow();
    await fly();
    await page.waitForTimeout(2500);
    const end = await viewNow();
    say(!near(start, end), name + ": a search for Japan flies the map there (for the next lines)", JSON.stringify([start, end]));
    // Again from the start, with FAQ opened as it sets off.
    await page.evaluate(() => { window.__chronia.setView(10, 48, 3); });
    await page.waitForTimeout(600);
    const start2 = await viewNow();
    await fly();
    await page.evaluate(() => window.CH_SHEET.open(new URL("faq/", location.href).href));
    await covered(3);
    const mid = await page.evaluate(() => window.__coverView);
    say(!near(mid, start2) && !near(mid, end), name + ": the page covers the window while the map is on its way (for the next lines)", JSON.stringify(mid));
    await page.waitForTimeout(800);
    const f4 = await frames();
    await page.evaluate(() => window.CH_SHEET.close());
    await page.waitForTimeout(1500);
    const after = await viewNow();
    say((await frames()) > f4, name + ": the map, moved while covered, is drawn again on the way back", "no frames");
    say(near(after, end), name + ": back on the map, the fly-to is at its end, not part of the way", JSON.stringify({ after, end, start: start2 }));
    const addr = await page.evaluate(() => [location.pathname, location.search, !!(history.state && history.state.chSheet)]);
    const v = /[?&]v=(-?[\d.]+),(-?[\d.]+),([\d.]+)/.exec(addr[1]);
    say(addr[0] === root && !addr[2] && v && near([+v[1], +v[2], +v[3]], [end[0], end[1], +end[2].toFixed(2)]) , name + ": and the atlas's address shows that view", addr.join(" "));
    say(errors.length === 0, name + ": no errors", errors.join(" | "));
    await context.close();
  }
};

for (const [name, run] of Object.entries(CHECKS)) {
  if (only && only !== name) continue;
  console.log("== " + name);
  await run();
}
await browser.close();
console.log(bad ? bad + " failed: " + failed.join(" | ") : "all passed");
process.exit(bad ? 1 : 0);
