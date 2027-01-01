(function () {
  "use strict";

  var HAND = 5;

  // Each picture is a 7 by 7 grid of dots, after the pattern on the home page:
  // o a dot, # a square in the accent color, + a small dot, . nothing.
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
    person: "..ooo..|..ooo..|..ooo..|.......|.#####.|#######|#######"
  };

  // Example searches that roll past in the empty search box. Each one finds
  // something, so check any new ones against sites.json.
  var HINTS = {
    projects: ["subway", "birds", "old new york", "trains", "rain", "poetry", "london", "cooking", "the moon", "puzzles", "japan", "flags", "mountains", "alphabets", "sleep", "basketball", "movies", "invisible cow", "sand", "bicycles", "san francisco", "ruins", "synth", "infinite zoom", "geography", "clocks", "comics", "chinese", "1990s", "wildflowers", "airports", "trombone", "illusions", "game theory", "walking", "satellites", "star wars", "mazes", "memory", "radio", "postcards", "architecture", "ohio", "osint"],
    people: ["games", "japan", "poet", "maps", "sailboat", "physics", "comics", "bots", "charts", "conlang", "essays", "brooklyn", "novelist", "finland", "music", "olive oil", "rock band", "clocks", "paintings", "bicycles", "drawings", "antarctica", "basketball", "1990s", "benches", "san francisco", "anxiety", "css", "illusions", "pepys", "cartography"]
  };

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, finder = $("finder"), handEl = $("hand"), openEl = $("open");
  var input = $("q"), dealBtn = $("deal"), clearBtn = $("clear"), none = $("none");

  var cats = [], all = { people: [], projects: [] }, byId = {}, worksOf = {};
  var state = { mode: "projects", q: "", tags: [], maker: null };
  var pile = [], at = 0, hand = [], cards = [], up = -1, open = -1;

  function calm() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }

  function add(parent, tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    if (tag === "button") el.type = "button";
    parent.appendChild(el);
    return el;
  }

  function art(parent, id) {
    var out = "";
    ART[id].split("|").forEach(function (row, y) {
      row.split("").forEach(function (c, x) {
        var cx = x * 10 + 5, cy = y * 10 + 5;
        if (c === "o") out += '<circle cx="' + cx + '" cy="' + cy + '" r="4.4"/>';
        if (c === "+") out += '<circle cx="' + cx + '" cy="' + cy + '" r="2"/>';
        if (c === "#") out += '<rect x="' + (cx - 4.4) + '" y="' + (cy - 4.4) + '" width="8.8" height="8.8"/>';
      });
    });
    parent.insertAdjacentHTML("beforeend", '<svg class="art" viewBox="0 0 70 70" aria-hidden="true">' + out + "</svg>");
  }

  // Lets a name such as "ambient.garden" break after its dot.
  function named(el, name) {
    name.split(/(?<=\.)(?=\w)/).forEach(function (part, i) {
      if (i) el.appendChild(document.createElement("wbr"));
      el.appendChild(document.createTextNode(part));
    });
  }

  function suit(x) { return x.person ? "person" : x.tags[0]; }
  function catName(id) { return cats.filter(function (c) { return c.id === id; })[0].name; }

  /* ---- Finding ---- */

  function plain(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "");
  }
  function words(s) { return plain(s).split(/[^a-z0-9]+/).filter(Boolean); }

  // Every search word has to be found somewhere. A word in the name counts
  // most, then the maker, then everything else.
  function score(x, terms) {
    var total = 0, whole = terms.join("");
    // "old nyc" should find OldNYC, and "ambient garden" ambient.garden
    if (terms.length > 1 && whole.length > 3 && x.flat.indexOf(whole) !== -1) return 100;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], best = 0;
      // "maps" should also find "map"
      var short = t.length > 3 && t.slice(-1) === "s" ? t.slice(0, -1) : t;
      x.index.forEach(function (field) {
        field.words.forEach(function (w) {
          if (w === t || w === short) best = Math.max(best, field.weight * 2);
          else if (w.indexOf(short) === 0) best = Math.max(best, field.weight);
        });
      });
      if (!best && t.length > 3 && x.flat.indexOf(t) !== -1) best = 1;
      if (!best) return 0;
      total += best;
    }
    return total;
  }

  function index(x) {
    var by = x.person ? worksOf[x.id].map(function (w) { return w.name; }).join(" ") : x.by;
    var rest = [x.about, x.keywords, x.tags.map(catName).join(" ")].join(" ");
    x.index = [
      { weight: 8, words: words(x.name) },
      { weight: 4, words: words(by) },
      { weight: 2, words: words(rest) }
    ];
    x.flat = plain(x.name).replace(/[^a-z0-9]+/g, "");
  }

  function fit(x) { return x.tags.filter(function (t) { return state.tags.indexOf(t) !== -1; }).length; }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // Best matches first; equal ones in a random order.
  function find(mode) {
    var terms = words(state.q);
    return shuffle(all[mode]).map(function (x) {
      var f = state.tags.length ? fit(x) : 1;
      return { x: x, s: f && (terms.length ? score(x, terms) : 1), f: f };
    }).filter(function (r) { return r.s; })
      .sort(function (a, b) { return b.s - a.s || b.f - a.f; })
      .map(function (r) { return r.x; });
  }

  // With several categories and no search, takes one from each in turn, so
  // every pick is in the first hand.
  function mix(found) {
    if (state.tags.length < 2 || words(state.q).length) return found;
    var used = {}, out = [], piles = state.tags.map(function (t) {
      return found.filter(function (x) { return x.tags.indexOf(t) !== -1; });
    });
    while (out.length < found.length) {
      piles.forEach(function (p) {
        var x;
        do { x = p.shift(); } while (x && used[x.id]);
        if (x) { used[x.id] = true; out.push(x); }
      });
    }
    return out;
  }

  function refresh() {
    var found = { projects: find("projects"), people: find("people") };
    if (state.maker) {
      var m = byId[state.maker];
      pile = [m].concat(worksOf[m.id]);
    } else pile = mix(found[state.mode]);
    at = 0;
    chrome(found);
    deal();
  }

  function chrome(found) {
    document.querySelectorAll("[data-mode]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
    });
    document.querySelectorAll(".tag").forEach(function (b) {
      b.setAttribute("aria-pressed", String(state.tags.indexOf(b.dataset.tag) !== -1));
    });
    if (input.value !== state.q) input.value = state.q;
    if (rolling !== state.mode) roll();
    dealBtn.hidden = pile.length <= HAND;
    clearBtn.hidden = !(state.maker || state.q || state.tags.length);
    clearBtn.textContent = state.maker ? "Showing " + byId[state.maker].name + ". Show everything" : "Clear";
    none.hidden = !!pile.length;
    none.textContent = "";
    if (!pile.length) {
      var other = state.mode === "projects" ? "people" : "projects", n = found[other].length;
      add(none, "span", "", "No " + state.mode + " match that. ");
      if (n) {
        var one = other === "people" ? "person does" : "project does", many = other + " do";
        add(none, "button", "link", n + " " + (n === 1 ? one : many)).addEventListener("click", function () { setMode(other); });
      } else add(none, "span", "", "Try a broader word.");
    }
  }

  /* ---- Example searches ---- */

  var rolling = "", reel = [], shown = null;

  // Shows the next example. The old one leaves upward as it comes in.
  function roll() {
    var fresh = rolling !== state.mode, old = shown;
    if (fresh) reel = [];
    rolling = state.mode;
    if (!reel.length) {
      reel = shuffle(HINTS[rolling]);
      if (old && reel[0] === old.textContent) reel.push(reel.shift());
    }
    shown = add($("reel"), "span", "", reel.shift());
    if (!old) return;
    if (calm()) return old.remove();
    var how = { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" };
    shown.animate([{ transform: "translateY(100%)", opacity: 0 }, { transform: "none", opacity: 1 }], how);
    old.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-100%)", opacity: 0 }], how).onfinish = function () { old.remove(); };
  }

  // Holds still while someone is in the box, reading a card, or on another
  // tab, and for anyone who has asked for less motion.
  setInterval(function () {
    if (!rolling || input.value || document.activeElement === input || open >= 0 || document.hidden || calm()) return;
    roll();
  }, 2200);

  function setMode(m) {
    state.mode = m;
    state.maker = null;
    refresh();
    save();
  }

  /* ---- The hand ---- */

  function deal() {
    if (at >= pile.length) {
      at = 0;
      if (!state.maker && !words(state.q).length) pile = mix(shuffle(pile).sort(function (a, b) { return fit(b) - fit(a); }));
    }
    lay(pile.slice(at, at + HAND));
    at += HAND;
  }

  function lay(list, still) {
    hand = list;
    up = -1;
    cards.forEach(function (c) { c.remove(); });
    cards = hand.map(function (x, i) {
      var b = add(handEl, "button", still || calm() ? "card" : "card is-new");
      b.setAttribute("aria-label", x.name + (x.person ? ", person" : x.by ? ", by " + x.by : "") + ". " + x.about);
      var head = add(b, "span", "head");
      art(head, suit(x));
      var title = add(head, "span", "title");
      named(add(title, "span", "name"), x.name);
      if (x.by) add(title, "span", "by", x.by);
      var img = add(b, "img");
      img.alt = "";
      img.width = 800;
      img.height = 500;
      img.draggable = false;
      img.src = "pictures/" + x.id + "-1.webp";
      add(b, "span", "about", x.about);
      b.addEventListener("click", function () {
        if (slid) return;
        if (open === i) shut();
        else show(i);
      });
      b.addEventListener("focus", function () { if (b.matches(":focus-visible")) lift(i); });
      b.addEventListener("blur", function () { if (up === i) lift(-1); });
      return b;
    });
    place();
    if (cards.length && !still) {
      void handEl.offsetWidth;
      cards.forEach(function (c, i) {
        setTimeout(function () { c.classList.remove("is-new"); }, 30 + i * 55);
      });
    }
    $("say").textContent = hand.length ? "Your hand: " + hand.map(function (x) { return x.name; }).join(", ") : "";
  }

  // Works out the size of the cards and fans them across the bottom.
  function place() {
    var W = handEl.clientWidth, small = narrow(), n = cards.length;
    if (open < 0) {
      var room = handEl.clientHeight;
      var h = Math.max(small ? 296 : 330, Math.min(small ? 400 : 470, room * 0.94));
      handEl.style.setProperty("--h", h + "px");
      handEl.style.setProperty("--w", Math.round(small ? h * 0.68 : Math.min(h * 0.68, Math.max(200, (W - 60) / HAND))) + "px");
    }
    var ch = parseFloat(handEl.style.getPropertyValue("--h")), cw = parseFloat(handEl.style.getPropertyValue("--w"));
    var gap = Math.min(cw * 0.97, (W - cw - (small ? 16 : 60)) / Math.max(1, n - 1));
    var rest = Math.max(open < 0 ? 38 : 8, open < 0 ? handEl.clientHeight - ch * 0.93 : 8);
    cards.forEach(function (c, i) {
      var d = i - (n - 1) / 2;
      c.style.setProperty("--x", d * gap + "px");
      c.style.setProperty("--y", rest + (open < 0 ? d * d * (small ? 3 : 5) : i === open ? -6 : 8) + "px");
      c.style.setProperty("--r", open < 0 ? d * (small ? 2.4 : 3) + "deg" : "0deg");
      c.classList.toggle("is-open", i === open);
      c.setAttribute("aria-expanded", String(i === open));
    });
    lift(small && open < 0 && up < 0 ? n >> 1 : up);
  }

  function narrow() { return handEl.clientWidth <= 900; }

  // On a phone one card is always in front, with the rest fanned out behind it.
  function lift(i) {
    var small = narrow();
    if (small && i < 0 && open < 0) i = up;
    up = i;
    var front = open >= 0 ? open : up;
    cards.forEach(function (c, j) {
      c.classList.toggle("is-up", j === i && open < 0);
      c.style.zIndex = small ? HAND - Math.abs(j - front) : j;
    });
  }

  // The card under a finger, sharing the width of the hand out evenly.
  function under(x) {
    return Math.max(0, Math.min(cards.length - 1, Math.floor(x / handEl.clientWidth * cards.length)));
  }

  // Slide a finger along the hand to raise each card in turn; tap to open.
  var from = null, slid = false;
  handEl.addEventListener("pointerdown", function (e) {
    slid = false;
    from = e.pointerType === "mouse" ? null : e.clientX;
  });
  handEl.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") return lift(e.target.closest(".card") ? cards.indexOf(e.target.closest(".card")) : -1);
    if (from === null) return;
    if (Math.abs(e.clientX - from) > 8) slid = true;
    if (slid) lift(under(e.clientX));
  });
  handEl.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") lift(-1); });
  ["pointerup", "pointercancel"].forEach(function (t) {
    addEventListener(t, function () { from = null; });
  });

  /* ---- An open card ---- */

  function show(i, quiet) {
    var first = open < 0, back = i < open, start = cards[i].getBoundingClientRect();
    open = up = i;
    document.body.classList.add("is-reading");
    finder.inert = true;
    fill(hand[i]);
    openEl.hidden = false;
    place();
    if (!calm()) {
      if (first) {
        var end = openEl.getBoundingClientRect();
        openEl.animate([
          { transform: "translate(" + (start.left - end.left) + "px," + (start.top - end.top) + "px) scale(" + start.width / end.width + "," + start.height / end.height + ")", opacity: 0.4 },
          { transform: "none", opacity: 1 }
        ], { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      } else {
        openEl.querySelector(".body").animate([
          { transform: "translateX(" + (back ? -70 : 70) + "px)", opacity: 0 },
          { transform: "none", opacity: 1 }
        ], { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      }
    }
    $("open-name").focus({ preventScroll: true });
    if (!quiet) save(first);
  }

  function shut(quiet) {
    if (open < 0) return;
    var was = open;
    open = -1;
    if (!narrow()) up = -1;
    openEl.hidden = true;
    openEl.textContent = "";
    document.body.classList.remove("is-reading");
    finder.inert = false;
    place();
    if (quiet) return;
    if (cards[was]) cards[was].focus({ preventScroll: true });
    save(true);
  }

  function step(d) { show((open + d + hand.length) % hand.length); }

  function fill(x) {
    openEl.textContent = "";
    var x1 = add(openEl, "button", "x");
    x1.setAttribute("aria-label", "Close");
    x1.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="m2 2 14 14M16 2 2 16"/></svg>';
    x1.addEventListener("click", function () { shut(); });

    var body = add(openEl, "div", "body");
    pictures(add(body, "div", "pics"), x);
    var t = add(body, "div", "text");
    var h = add(t, "h2");
    named(h, x.name);
    h.id = "open-name";
    h.tabIndex = -1;
    add(t, "p", "blurb", x.about);
    if (x.by) add(t, "p", "by", "by " + x.by);
    var a = add(t, "a", "visit", x.person ? "Visit their site" : "Visit the site");
    a.href = x.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";

    if (x.person && worksOf[x.id].length) {
      var box = add(t, "div", "more");
      add(box, "h3", "", worksOf[x.id].length === 1 ? "Project" : "Projects");
      var ul = add(box, "ul");
      worksOf[x.id].forEach(function (w) {
        add(add(ul, "li"), "button", "link", w.name).addEventListener("click", function () { gather(x.id, w.id); });
      });
    }
    if (!x.person && x.makers.length) {
      var who = add(t, "div", "more");
      x.makers.forEach(function (m) {
        add(add(who, "div"), "button", "link", "More from " + byId[m].name).addEventListener("click", function () { gather(m, m); });
      });
    }
    var kinds = add(t, "p", "kinds");
    x.tags.forEach(function (id) {
      var s = add(kinds, "span");
      art(s, id);
      s.appendChild(document.createTextNode(catName(id)));
    });
  }

  // Deals a person and their projects, and opens one of them.
  function gather(personId, openId) {
    state.maker = personId;
    state.q = "";
    state.tags = [];
    pile = [byId[personId]].concat(worksOf[personId]);
    var i = pile.indexOf(byId[openId]);
    at = Math.floor(i / HAND) * HAND;
    chrome({ projects: find("projects"), people: find("people") });
    open = -1;
    lay(pile.slice(at, at + HAND), true);
    at += HAND;
    show(i % HAND, true);
    save(true);
  }

  // A strip of screenshots: swipe it, or use the arrows. The files are
  // pictures/<id>-1.webp, -2, and so on, as many as the entry's "pictures".
  function pictures(box, x) {
    var total = x.pictures, now = 0, strip = add(box, "div", "strip");
    for (var i = 1; i <= total; i++) {
      var img = add(strip, "img");
      img.width = 800;
      img.height = 500;
      img.alt = "Screenshot of " + (x.person ? x.name + "’s site" : x.name) + (total > 1 ? ", " + i + " of " + total : "");
      img.src = "pictures/" + x.id + "-" + i + ".webp";
    }
    if (total < 2) return;
    strip.tabIndex = 0;
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", "Screenshots");
    var bar = add(box, "div", "pbar");
    arrow("\u2190", "Previous picture", -1);
    var count = add(bar, "span", "", "1 / " + total);
    arrow("\u2192", "Next picture", 1);
    function arrow(sign, label, d) {
      var b = add(bar, "button", "arrow", sign);
      b.setAttribute("aria-label", label);
      b.addEventListener("click", function () {
        now = (now + d + total) % total;
        strip.scrollTo({ left: now * strip.clientWidth, behavior: calm() ? "auto" : "smooth" });
        count.textContent = now + 1 + " / " + total;
      });
    }
    var rest = 0;
    strip.addEventListener("scroll", function () {
      clearTimeout(rest);
      rest = setTimeout(function () {
        if (!strip.clientWidth) return;
        now = Math.round(strip.scrollLeft / strip.clientWidth);
        count.textContent = now + 1 + " / " + total;
      }, 120);
    }, { passive: true });
  }

  // Swipe anywhere but the pictures to go to the next card.
  var touch = null;
  openEl.addEventListener("touchstart", function (e) {
    touch = e.touches.length === 1 && !e.target.closest(".strip") ? e.touches[0] : null;
  }, { passive: true });
  openEl.addEventListener("touchend", function (e) {
    if (!touch || hand.length < 2) return;
    var dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---- Keys, history, and theme ---- */

  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var typing = document.activeElement === input;
    if (e.key === "Escape" && open >= 0) return shut();
    if (e.key === "/" && !typing && open < 0) {
      e.preventDefault();
      return input.focus();
    }
    var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d || typing) return;
    if (open >= 0) {
      if (document.activeElement.closest(".strip")) return;
      e.preventDefault();
      if (hand.length > 1) step(d);
    } else {
      var i = cards.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      cards[(i + d + cards.length) % cards.length].focus();
    }
  });
  document.addEventListener("click", function (e) {
    if (open >= 0 && e.target.isConnected && !e.target.closest(".open, .card")) shut();
  });

  // The address names the open card, so it can be shared, and the browser's
  // back button returns to the hand before it.
  function save(push) {
    var s = {
      mode: state.mode, q: state.q, tags: state.tags.slice(), maker: state.maker, open: open,
      hand: hand.map(function (x) { return x.id; }), pile: pile.map(function (x) { return x.id; }), at: at
    };
    history[push ? "pushState" : "replaceState"](s, "", location.pathname + location.search + (open >= 0 ? "#" + hand[open].id : ""));
  }
  function restore(s) {
    var get = function (id) { return byId[id]; };
    shut(true);
    state = { mode: s.mode, q: s.q, tags: s.tags.slice(), maker: s.maker };
    pile = s.pile.map(get);
    at = s.at;
    chrome({ projects: find("projects"), people: find("people") });
    lay(s.hand.map(get), true);
    if (s.open >= 0) show(s.open, true);
  }
  function linked() {
    var x = byId[decodeURIComponent(location.hash.slice(1))];
    if (!x) return false;
    state = { mode: x.person ? "people" : "projects", q: "", tags: [], maker: null };
    pile = [x].concat(find(state.mode).filter(function (y) { return y !== x; }));
    at = HAND;
    chrome({ projects: find("projects"), people: find("people") });
    shut(true);
    lay(pile.slice(0, HAND), true);
    show(0, true);
    save();
    return true;
  }
  addEventListener("popstate", function (e) {
    if (e.state && e.state.hand) restore(e.state);
    else linked();
  });

  var themes = { white: ["White", "dark"], dark: ["Night", "white"] };
  function theme(t) {
    root.setAttribute("data-theme", t);
    var next = themes[themes[t][1]][0].toLowerCase();
    $("theme").setAttribute("aria-label", themes[t][0] + " theme. Switch to " + next + ".");
    $("theme").title = "Switch to " + next;
  }
  $("theme").addEventListener("click", function () {
    var t = themes[root.getAttribute("data-theme")][1];
    theme(t);
    try { localStorage.setItem("ndl-theme", t); } catch (e) {}
  });
  theme(root.getAttribute("data-theme"));

  /* ---- Start ---- */

  function start(data) {
    cats = data.categories;
    all = { people: data.people, projects: data.projects };
    all.people.forEach(function (p) { p.person = true; byId[p.id] = p; worksOf[p.id] = []; });
    all.projects.forEach(function (p) {
      byId[p.id] = p;
      p.makers.forEach(function (m) { worksOf[m].push(p); });
    });
    all.people.concat(all.projects).forEach(index);

    cats.forEach(function (c) {
      var b = add($("tags"), "button", "tag");
      b.dataset.tag = c.id;
      art(b, c.id);
      b.appendChild(document.createTextNode(c.name));
      b.addEventListener("click", function () {
        var i = state.tags.indexOf(c.id);
        if (i < 0) state.tags.push(c.id);
        else state.tags.splice(i, 1);
        state.maker = null;
        refresh();
        save();
      });
    });
    document.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.dataset.mode); });
    });
    var wait = 0;
    input.addEventListener("input", function () {
      clearTimeout(wait);
      wait = setTimeout(function () {
        state.q = input.value;
        state.maker = null;
        refresh();
        save();
      }, 160);
    });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") input.blur(); });
    dealBtn.addEventListener("click", function () { deal(); save(); });
    clearBtn.addEventListener("click", function () {
      state.q = "";
      state.tags = [];
      state.maker = null;
      refresh();
      save();
      input.focus({ preventScroll: true });
    });
    new ResizeObserver(place).observe(handEl);

    if (history.state && history.state.hand && history.state.hand.every(function (id) { return byId[id]; })) restore(history.state);
    else if (!linked()) { refresh(); save(); }
  }

  fetch("sites.json")
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(start)
    .catch(function (e) {
      console.error(e);
      none.hidden = false;
      none.textContent = "The cards didn’t load. Please refresh the page to try again.";
    });
})();
