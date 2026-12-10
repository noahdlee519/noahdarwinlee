(function () {
  "use strict";
  var trigger = document.querySelector(".art-portfolio");
  if (!trigger) return;

  var PAGES = parseInt(trigger.getAttribute("data-pages"), 10) || 0;
  var BASE = trigger.getAttribute("data-pages-base") || "";
  var PDF = trigger.getAttribute("href");
  var HASH = "#design-portfolio";
  if (!PAGES || !BASE) return;

  var box = null;
  var scroller = null;
  var counter = null;
  var closer = null;
  var pages = [];
  var cameFrom = null;
  var pushed = false;
  var observer = null;
  var seen = {};

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function build() {
    box = el("div", "pf-viewer");
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Design portfolio");

    var bar = el("div", "pf-bar");
    var title = el("p", "pf-title");
    title.appendChild(el("span", "pf-name", "Design portfolio"));
    counter = el("span", "pf-count", "1 / " + PAGES);
    counter.setAttribute("aria-live", "polite");
    title.appendChild(counter);

    var actions = el("div", "pf-actions");
    var dl = el("a", "pf-action", "Download PDF");
    dl.href = PDF;
    dl.setAttribute("download", "");
    var tab = el("a", "pf-action pf-tab", "Open PDF");
    tab.href = PDF;
    tab.target = "_blank";
    tab.rel = "noopener";
    closer = el("button", "pf-action pf-close", "esc");
    closer.type = "button";
    closer.setAttribute("aria-label", "Close (esc)");
    closer.title = "Close";
    actions.appendChild(tab);
    actions.appendChild(dl);
    actions.appendChild(closer);
    bar.appendChild(title);
    bar.appendChild(actions);

    scroller = el("div", "pf-scroll");
    var list = el("ol", "pf-pages");
    for (var i = 1; i <= PAGES; i++) {
      var li = el("li", "pf-page");
      li.setAttribute("data-page", String(i));
      var img = document.createElement("img");
      img.alt = "Page " + i + " of " + PAGES;
      img.width = 2000;
      img.height = 1375;
      img.decoding = "async";
      img.loading = i <= 2 ? "eager" : "lazy";
      img.setAttribute("data-src", BASE + "p" + pad(i) + "-1000.webp");
      img.setAttribute(
        "data-srcset",
        BASE + "p" + pad(i) + "-1000.webp 1000w, " + BASE + "p" + pad(i) + "-2000.webp 2000w"
      );
      img.sizes = "(min-width: 1500px) 1400px, 94vw";
      img.addEventListener("load", function () {
        this.parentNode.classList.add("is-loaded");
      });
      li.appendChild(img);
      list.appendChild(li);
      pages.push(li);
    }
    scroller.appendChild(list);

    box.appendChild(bar);
    box.appendChild(scroller);
    document.body.appendChild(box);

    closer.addEventListener("click", function () {
      close(true);
    });
    scroller.addEventListener("click", function (e) {
      if (e.target === scroller || e.target === list) close(true);
    });
    box.addEventListener("keydown", trap);

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(onSeen, {
        root: scroller,
        threshold: [0, 0.25, 0.5, 0.75, 1]
      });
      pages.forEach(function (p) {
        observer.observe(p);
      });
    } else {
      scroller.addEventListener("scroll", fallbackCount, { passive: true });
    }
  }

  function fill() {
    pages.forEach(function (li) {
      var img = li.firstChild;
      if (img.getAttribute("src")) return;
      img.srcset = img.getAttribute("data-srcset");
      img.src = img.getAttribute("data-src");
    });
  }

  function onSeen(entries) {
    entries.forEach(function (e) {
      seen[e.target.getAttribute("data-page")] = e.intersectionRatio;
    });
    var best = 1;
    var most = -1;
    for (var k in seen) {
      if (seen[k] > most || (seen[k] === most && +k < best)) {
        most = seen[k];
        best = +k;
      }
    }
    counter.textContent = best + " / " + PAGES;
  }

  function fallbackCount() {
    var mid = scroller.getBoundingClientRect().top + scroller.clientHeight / 2;
    for (var i = 0; i < pages.length; i++) {
      var r = pages[i].getBoundingClientRect();
      if (r.bottom >= mid) {
        counter.textContent = i + 1 + " / " + PAGES;
        return;
      }
    }
  }

  function trap(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key !== "Tab") return;
    var f = box.querySelectorAll("a, button");
    var first = f[0];
    var last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function open(fromHash) {
    if (!box) build();
    if (!box.hidden) return;
    fill();
    cameFrom = document.activeElement;
    box.hidden = false;
    scroller.scrollTop = 0;
    document.body.classList.add("is-zoomed");
    requestAnimationFrame(function () {
      box.classList.add("is-open");
    });
    closer.focus({ preventScroll: true });
    if (!fromHash && location.hash !== HASH && window.history && history.pushState) {
      history.pushState({ pf: true }, "", HASH);
      pushed = true;
    }
  }

  function close(byUser) {
    if (!box || box.hidden) return;
    box.classList.remove("is-open");
    box.hidden = true;
    document.body.classList.remove("is-zoomed");
    if (cameFrom && cameFrom.focus) cameFrom.focus({ preventScroll: true });
    cameFrom = null;
    if (byUser && location.hash === HASH) {
      if (pushed) {
        pushed = false;
        history.back();
      } else if (history.replaceState) {
        history.replaceState(null, "", location.pathname + location.search);
      }
    }
  }

  trigger.addEventListener("click", function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    open(false);
  });

  window.addEventListener("popstate", function () {
    if (location.hash === HASH) open(true);
    else {
      pushed = false;
      close(false);
    }
  });

  if (location.hash === HASH) open(true);
})();
