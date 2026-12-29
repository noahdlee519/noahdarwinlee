(function () {
  "use strict";

  var HANDFUL = 5;

  // Each card's picture is a 7 by 7 grid of dots, after the pattern on the
  // home page: o a dot, # a blue square, + a small dot, . nothing.
  var ART = {
    maps: "..ooo..|.o###o.|.o###o.|..o#o..|...o...|+..o..+|.+++++.",
    cities: "...o...|..ooo..|o.o#o..|o.ooo.o|ooo#ooo|o#ooo#o|ooo#ooo",
    art: "..ooo..|.o+o#o.|o+ooo#o|ooooooo|o#oo...|.o+oo..|..ooo..",
    games: ".......|.ooooo.|oo+oo#o|o+++o#o|oo+oo#o|ooo.ooo|.o...o.",
    sound: "..ooooo|..o...o|..o...o|..o...o|.##..##|###.###|.#...#.",
    words: "...o...|..ooo..|..o.o..|.oo.oo.|.o###o.|oo...oo|o.....o",
    science: "......#|.....o#|...o.o#|.o.o.o#|.o.o.o#|.o.o.o#|+++++++",
    nature: "o..o..o|.o...o.|..###..|o.###.o|..###..|.o...o.|o..o..o",
    tools: ".oooooo|ooooooo|.oooooo|...##..|...##..|...##..|...##..",
    odd: ".ooooo.|ooooooo|o#oo#oo|ooooooo|ooooooo|ooooooo|o.o.o.o",
    reading: ".oo.oo.|o++o++o|o++o++o|o++o++o|o++o++o|ooo#ooo|...#...",
    personal: "...o...|..ooo..|.ooooo.|ooooooo|.oo#oo.|.oo#oo.|.oo#oo."
  };

  var cardsEl = document.getElementById("pj-cards");
  var go = document.getElementById("pj-go");
  var more = document.getElementById("pj-more");
  var results = document.getElementById("pj-results");
  var title = document.getElementById("pj-title");
  var list = document.getElementById("pj-list");

  var categories = [], sites = [], picked = [], queue = [];

  function picture(id) {
    var out = "";
    (ART[id] || "").split("|").forEach(function (row, y) {
      row.split("").forEach(function (c, x) {
        var cx = x * 10 + 5, cy = y * 10 + 5;
        if (c === "o") out += '<circle cx="' + cx + '" cy="' + cy + '" r="4.2"/>';
        if (c === "+") out += '<circle cx="' + cx + '" cy="' + cy + '" r="1.7"/>';
        if (c === "#") out += '<rect class="pj-blue" x="' + (cx - 4) + '" y="' + (cy - 4) + '" width="8" height="8"/>';
      });
    });
    return '<svg viewBox="0 0 70 70" aria-hidden="true">' + out + "</svg>";
  }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // Deals one site from each picked category in turn, so that every pick is
  // in the first handful. Within a category, sites that fit more of the picks
  // come first.
  function deal() {
    var used = {}, out = [];
    var piles = shuffle(picked).map(function (id) {
      return shuffle(sites.filter(function (s) { return s.tags.indexOf(id) !== -1; }))
        .sort(function (a, b) { return fit(b) - fit(a); });
    });
    while (piles.some(function (p) { return p.length; })) {
      piles.forEach(function (p) {
        var s;
        do { s = p.shift(); } while (s && used[s.url]);
        if (s) {
          used[s.url] = true;
          out.push(s);
        }
      });
    }
    return out;
  }

  function fit(site) {
    return site.tags.filter(function (t) { return picked.indexOf(t) !== -1; }).length;
  }

  function nameOf(id) {
    return categories.filter(function (c) { return c.id === id; })[0].name;
  }

  function add(parent, tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  // A strip of screenshots: swipe it, or use the arrows. The files are
  // pictures/<id>-1.webp, -2, and so on, as many as the site's "pictures".
  function carousel(site) {
    var box = document.createElement("div"), total = site.pictures, at = 0;
    box.className = "pj-carousel";
    var strip = add(box, "div", "pj-strip");
    for (var i = 1; i <= total; i++) {
      var img = add(strip, "img");
      img.width = 800;
      img.height = 500;
      img.alt = "Screenshot of " + site.name + (total > 1 ? ", " + i + " of " + total : "");
      img.src = "pictures/" + site.id + "-" + i + ".webp";
    }
    if (total < 2) return box;

    strip.tabIndex = 0;
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", "Screenshots of " + site.name);
    var bar = add(box, "div", "pj-bar");
    arrow("\u2190", "Previous screenshot of ", -1);
    var count = add(bar, "span", "pj-count", "1 / " + total);
    arrow("\u2192", "Next screenshot of ", 1);

    function arrow(sign, label, step) {
      var b = add(bar, "button", "pj-arrow", sign);
      b.type = "button";
      b.setAttribute("aria-label", label + site.name);
      b.addEventListener("click", function () {
        at = (at + step + total) % total;
        strip.scrollTo({ left: at * strip.clientWidth, behavior: calm() ? "auto" : "smooth" });
        count.textContent = at + 1 + " / " + total;
      });
    }

    // After a swipe, the count follows wherever the strip came to rest.
    var rest = 0;
    strip.addEventListener("scroll", function () {
      clearTimeout(rest);
      rest = setTimeout(function () {
        at = Math.round(strip.scrollLeft / strip.clientWidth);
        count.textContent = at + 1 + " / " + total;
      }, 120);
    }, { passive: true });
    return box;
  }

  function calm() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function show() {
    if (!queue.length) queue = deal();
    var hand = queue.splice(0, HANDFUL);
    list.textContent = "";
    hand.forEach(function (s) {
      var li = add(list, "li");
      li.appendChild(carousel(s));
      var a = add(li, "a", "pj-site");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      add(a, "span", "pj-name", s.name);
      add(a, "span", "pj-about", s.about);
      add(a, "span", "pj-meta", (s.by && s.by !== s.name ? ["by " + s.by] : []).concat(s.tags.map(nameOf)).join(" | "));
    });
    title.textContent = hand.length === 1 ? "One for you" : "A few for you";
    results.hidden = false;
    title.focus({ preventScroll: true });
    results.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  }

  function start(data) {
    categories = data.categories;
    sites = data.sites;
    categories.forEach(function (c) {
      var b = add(cardsEl, "button", "pj-card");
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = picture(c.id);
      add(b, "span", "", c.name);
      b.addEventListener("click", function () {
        var at = picked.indexOf(c.id);
        if (at === -1) picked.push(c.id);
        else picked.splice(at, 1);
        b.setAttribute("aria-pressed", String(at === -1));
        go.disabled = !picked.length;
        results.hidden = true;
        queue = [];
      });
    });
  }

  go.addEventListener("click", function () {
    queue = [];
    show();
  });
  more.addEventListener("click", show);

  fetch("sites.json")
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(start)
    .catch(function () {
      add(cardsEl, "p", "pj-lead", "The list didn’t load. Please refresh the page to try again.");
    });
})();
