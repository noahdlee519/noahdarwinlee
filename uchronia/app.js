(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var LANG = window.CH_LANG || "en", L10N = window.CH_L || {};
  function T(s, o) {
    var t = L10N[s];
    if (t == null) t = s;
    return o ? t.replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }) : t;
  }
  function TA(a) { return a.map(function (x) { return T(x); }); }
  function tplParts(t, o) {
    var out = [];
    t.split(/(\{\w+\})/).forEach(function (p) {
      var m = /^\{(\w+)\}$/.exec(p);
      if (!m) { if (p) out.push(p); return; }
      out.push(o[m[1]] != null ? o[m[1]] : p);
    });
    return out;
  }
  var PL = {};
  function PN(cat, key, en) { var m = PL[cat]; return (m && m[key]) || en; }
  function lowerStep(s) { return LANG === "de" ? s : s.charAt(0).toLowerCase() + s.slice(1); }
  function translatePage(root) {
    if (LANG === "en") return;
    var key = function (v) { return v.replace(/\s+/g, " ").trim(); }, walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [], n;
    while ((n = walker.nextNode())) list.push(n);
    list.forEach(function (t) {
      if (t.parentElement && t.parentElement.closest("script,style,svg,kbd")) return;
      var k = key(t.nodeValue);
      if (k && L10N[k] != null) t.nodeValue = /^\s*/.exec(t.nodeValue)[0] + L10N[k] + /\s*$/.exec(t.nodeValue)[0];
    });
    root.querySelectorAll("[aria-label],[data-tip],[placeholder],[title],[alt]").forEach(function (e) {
      ["aria-label", "data-tip", "placeholder", "title", "alt"].forEach(function (a) { var v = e.getAttribute(a); if (v && L10N[key(v)] != null) e.setAttribute(a, L10N[key(v)]); });
    });
  }
  translatePage(document.body);
  try { if (localStorage.getItem("chronia-premium")) $("about-premium").hidden = true; } catch (e) {}
  if (L10N[document.title]) document.title = L10N[document.title];
  var langSel = $("lang-select"), LANGS = window.CH_LANGS || { en: "English" };
  if (LANG !== "en") $("lang-h").textContent = T("Language") + " | Language";
  Object.keys(LANGS).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = LANGS[k]; o.lang = k; if (k === LANG) o.selected = true; langSel.appendChild(o); });
  langSel.addEventListener("change", function () {
    try { localStorage.setItem("lang", langSel.value); } catch (e) {}
    var u = new URL(location.href);
    u.searchParams.delete("lang");
    location.replace(u.href);
  });
  var canvas = $("globe");
  var ctx = canvas.getContext("2d");
  var satView = document.createElement("canvas"), satCanvas = satView, satShow = null;
  satView.className = "uc-globe uc-globe-sat";
  satView.setAttribute("aria-hidden", "true");
  satView.hidden = true;
  canvas.parentNode.insertBefore(satView, canvas);
  var panel = $("panel"), bar = $("bar"), sheetMode = null;
  var phoneQuery = window.matchMedia("(max-width: 640px)");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = window.matchMedia("(hover: hover)").matches;
  var R_KM = 6371.0088;
  var D2R = Math.PI / 180;
  var TAU = 2 * Math.PI;
  var PALETTE = 10;
  var UNCLAIMED = -1, NEW_DISPUTE = -3;
  var STORE = "uchronia-map", STORE_PREV = "uchronia-map-previous", STORE_SAT = "uchronia-satellite", STORE_FLAT = "uchronia-flat", STORE_FINE = "uchronia-fine", STORE_NAMES = "uchronia-names", STORE_STYLE = "uchronia-style", STORE_SAFE = "uchronia-safe-colours";
  var FONT = "'Familjen Grotesk', 'Helvetica Neue', Helvetica, Arial, sans-serif";
  var SERIF = "'IM Fell English', 'Old Standard TT', Georgia, 'Times New Roman', serif";
  var NAME_MAX = 60;
  var RENAME_KM = 60;
  var MAX_NEW = 2000, MAX_ADDED_CITIES = 8000, MAX_PIECES = 300, MAX_PIECE_POINTS = 60000, SEA = -3;
  var DETAIL_URLS = ["BlueMarble_ShadedRelief_Bathymetry", "BlueMarble_NextGeneration", "BlueMarble_ShadedRelief"].map(function (layer) {
    return "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/" + layer + "/default/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg";
  });
  var DETAIL_MAX_Z = 8, DETAIL_MAX_TILES = 40;
  var reEsc = function (x) { return x.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"); };
  var DEFAULT_NAME = new RegExp("^(New country|" + reEsc(T("New country")) + ")( \\d+)?$");

  function toVec(lon, lat) {
    var l = lon * D2R, p = lat * D2R, c = Math.cos(p);
    return [c * Math.cos(l), c * Math.sin(l), Math.sin(p)];
  }
  function normalize(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function wrap180(x) { return ((x + 180) % 360 + 360) % 360 - 180; }
  function wrapPi(x) { return ((x + Math.PI) % TAU + TAU) % TAU - Math.PI; }
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function isInt(v) { return typeof v === "number" && isFinite(v) && Math.floor(v) === v; }

  var HALF_PI = Math.PI / 2;

  var levels = null, feats = null, geoFull = null, objKey = "provinces";
  var nUnit = 0, nProv = 0, unitProv = null, unitName = [], provName = [], provUnits = [], unitNameL = [], provNameL = [], groupNameL = [];
  var provGroup = null, groupName = [], groupProvs = [], baseObjects = null, detailGeo = null, hasDetail = false;
  var pieces = [], pieceSeq = 0, pieceVersion = 0, lasso = null, unitBox = null, unitCoast = null, edgeHint = -1, PC = window.polygonClipping;
  var unitArea = null, unitNeighbors = null, unitGrid = null, unitClose = null, unitCloseWide = null;
  var CLOSE_KM = 220;
  var arcA = null, arcB = null, arcLines = null, arcSeam = null;
  var countries = [], owner = null, ownerVersion = 0;
  var cities = [], cityIndex = new Map(), citySeq = 0;
  var base = null, fineData = false, sharedOpen = 0;
  var graticule = null, graticuleIdx = [];
  var ui = { tool: "select", country: -1, region: -1, piece: null, city: null, hover: -1, hoverPiece: null, bare: false, whole: false, erase: false, dispute: false, claims: [], satellite: false, fine: false, countryNames: true, cityNames: true, towns: false, scaleBar: true, rivers: true, gridLabels: true, terrain: true, lakes: true, midLakes: true, waterNames: true, regionLines: true };

  var projection = d3.geoOrthographic().clipAngle(90).precision(0.35);
  var view = { lon: 15, lat: 30, zoom: 1 };
  var flat = false;
  var dpr = 1, dprFull = 1, W = 0, H = 0, baseR = 0, baseK = 0, cx = 0, cy = 0, freeL = 0, freeR = 0, freeT = 0, freeB = 0, scaleL = 18, scaleB = 0;
  var MIN_ZOOM = 0.6, MAX_ZOOM = 60;
  var FB = { k: 1, xc: 0, yc: 0, vmin: -Math.PI, vmax: Math.PI, pmin: -HALF_PI, pmax: HALF_PI };


  function layout() {
    dpr = dprFull = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    satCanvas.width = satView.width = canvas.width; satCanvas.height = satView.height = canvas.height;
    sizeRelief(RELIEF_RES);
    var phone = phoneQuery.matches, bare = ui.bare;
    var barH = phone || bare ? 0 : barBase();
    var sheetH = phone && !bare ? Math.min(H * 0.5, panel.getBoundingClientRect().height || 150) : 0;
    var freeW = W, freeH = H - barH - sheetH - (phone && !bare ? 70 : 40);
    cx = W / 2;
    cy = phone ? (H - sheetH) / 2 + 10 : barH + (H - barH) / 2;
    freeL = 0; freeR = W; freeT = barH; freeB = H - sheetH;
    scaleL = phone ? 14 : 18; scaleB = H - sheetH - (phone && !bare ? 12 : 16);
    document.documentElement.style.setProperty("--uc-bar-h", barH + "px");
    if (phone !== sheetMode) { sheetMode = phone; $("file-menu").open = phone; if (!phone) { $("adv").open = false; $("check-menu").open = false; $("account-menu").open = false; } }
    baseR = Math.max(80, Math.min(freeW, freeH) / 2 - 16);
    baseK = Math.max(20, Math.min((freeW - 32) / TAU, (freeH - 24) / Math.PI));
    applyView();
  }

  function zoomRange() {
    if (!flat) return [MIN_ZOOM, MAX_ZOOM];
    return [1, Math.max(2, MAX_ZOOM * baseR / baseK)];
  }
  function applyView() {
    var zr = zoomRange();
    view.zoom = Math.max(zr[0], Math.min(zr[1], view.zoom));
    if (flat) {
      var k = baseK * view.zoom;
      var xc = view.lon * D2R, yc = Math.max(-90, Math.min(90, view.lat)) * D2R;
      var x0 = -Math.PI + (cx - freeL) / k, x1 = Math.PI - (freeR - cx) / k;
      FB.wrap = k * TAU > freeR - freeL + 1;
      xc = FB.wrap ? wrapPi(xc) : x0 > x1 ? 0 : Math.max(x0, Math.min(x1, xc));
      var y0 = (freeB - cy) / k - HALF_PI, y1 = HALF_PI - (cy - freeT) / k;
      yc = y0 > y1 ? 0 : Math.max(y0, Math.min(y1, yc));
      view.lon = xc / D2R; view.lat = yc / D2R;
      FB.k = k; FB.xc = xc; FB.yc = yc;
    } else {
      view.lon = wrap180(view.lon);
      view.lat = Math.max(-90, Math.min(90, view.lat));
      projection.rotate([-view.lon, -view.lat, 0]).scale(baseR * view.zoom).translate([cx, cy]);
    }
  }
  function localScale() { return texPass ? texS : (flat ? baseK : baseR) * view.zoom; }
  function zoomForScale(S) { return S / (flat ? baseK : baseR); }

  var pal = {}, hatch = null, stripeCache = new Map();
  var PAL_KEYS = ["ocean", "grat", "limb", "glow", "border", "prov", "label", "label-halo", "city", "city-ring", "city-label", "city-halo", "select", "select-fill", "hover", "unclaimed", "hatch", "sat-light", "water", "sea-label", "river", "grid-label", "ocean-deep", "river-label"];
  function refreshPalette() {
    var cs = getComputedStyle(document.documentElement);
    PAL_KEYS.forEach(function (k) { pal[k] = cs.getPropertyValue("--uc-" + k).trim(); });
    var was = pal.antique;
    pal.antique = document.documentElement.getAttribute("data-uc-style") === "antique";
    pal.colors = []; pal.bands = []; tints.clear(); stripeCache.clear();
    for (var i = 0; i < PALETTE; i++) {
      pal.colors.push(cs.getPropertyValue("--uc-c" + i).trim() || "#cccccc");
      if (pal.antique) pal.bands.push(cs.getPropertyValue("--uc-b" + i).trim() || "#8a6a4a");
    }
    if (was !== undefined && was !== pal.antique) { remeasure(); fitBar(true); }
    if (pal.antique) loadSea();
    var c = document.createElement("canvas");
    c.width = c.height = 8;
    var hc = c.getContext("2d");
    hc.strokeStyle = pal.hatch; hc.lineWidth = 1.1; hc.lineCap = "square";
    hc.beginPath(); hc.moveTo(-2, 10); hc.lineTo(10, -2); hc.moveTo(-2, 2); hc.lineTo(2, -2); hc.moveTo(6, 10); hc.lineTo(10, 6); hc.stroke();
    hatch = ctx.createPattern(c, "repeat");
    groupsDirty = true;
    renderSwatches();
  }
  var tints = new Map();
  function tintOf(hex) {
    var t = tints.get(hex);
    if (t) return t;
    var m = /^#([0-9a-f]{6})$/i.exec(hex), paper = [243, 234, 211];
    if (!m) return hex;
    var n = parseInt(m[1], 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    t = "rgb(" + rgb.map(function (v, i) { return Math.round(paper[i] + (v - paper[i]) * 0.5); }).join(",") + ")";
    tints.set(hex, t);
    return t;
  }
  var HELD_BY = {
    GBR: "AIA BMU IOT VGB CYM FLK GIB GGY IMN JEY MSR PCN SHN SGS TCA WSB ESB",
    USA: "ASM GUM MNP PRI VIR UMI USG",
    FRA: "PYF NCL WLF ATF CLP BLM MAF SPM",
    NLD: "ABW CUW SXM",
    DNK: "GRL FRO",
    AUS: "ATC CSI HMD IOA NFK",
    NZL: "COK NIU",
    CHN: "HKG MAC",
    FIN: "ALD"
  };
  var SHORT_NAME = { "United Kingdom": "UK", "United States": "US" };
  var DISPUTED_BY = { KAS: "IND PAK", WSD: "MAR SAH" };
  function rulerOf(c) {
    var co = countries[c], r = co ? co.ruler : -1;
    return isInt(r) && r >= 0 && r !== c && countries[r] && countries[r].alive && hasLand(r) ? r : -1;
  }
  function hueOf(c) {
    for (var k = 0, r; k < 8 && (r = rulerOf(c)) >= 0; k++) c = r;
    return c;
  }
  function rules(r, c) {
    for (var k = 0; k < 8 && c >= 0; k++) { if (c === r) return true; c = countries[c] && isInt(countries[c].ruler) ? countries[c].ruler : -1; }
    return false;
  }
  function rulerTag(c) {
    var r = rulerOf(c);
    if (r < 0) return "";
    var n = countries[r].name.trim();
    return "(" + (SHORT_NAME[n] || n) + ")";
  }
  function shownName(c) {
    var t = rulerTag(c);
    return t ? countries[c].name + " " + t : countries[c].name;
  }
  function colorOf(c) {
    if (isDispute(c)) return pal.unclaimed;
    var col = countries[hueOf(c)].color;
    if (typeof col === "number") return pal.colors[col % PALETTE];
    return pal.antique ? tintOf(col) : col;
  }
  function bandOf(c) {
    if (isDispute(c)) return "rgba(0,0,0,0)";
    var col = countries[hueOf(c)].color;
    return typeof col === "number" ? pal.bands[col % PALETTE] : col;
  }
  function isDispute(c) {
    var co = c >= 0 ? countries[c] : null;
    return !!(co && co.claims);
  }
  function claimantsOf(c) {
    return (countries[c] && countries[c].claims || []).filter(function (k) { return countries[k] && countries[k].alive && !countries[k].claims; });
  }
  function liveClaims() {
    return ui.claims.filter(function (k) { return countries[k] && countries[k].alive && !countries[k].claims; });
  }
  function disputeTitle(c) {
    var n = countries[c].name;
    return n && n !== "Disputed" ? T("{name}, disputed between {names}", { name: n, names: claimNames(claimantsOf(c)) }) : T("Disputed between {names}", { names: claimNames(claimantsOf(c)) });
  }
  function claimNames(list) {
    var names = list.map(function (k) { return countries[k].name; });
    return names.length < 3 ? names.join(T(" and ")) : names.slice(0, -1).join(T(", ")) + T(", and ") + names[names.length - 1];
  }
  function findDispute(list) {
    var key = list.slice().sort(function (a, b) { return a - b; }).join(",");
    for (var i = 0; i < countries.length; i++) {
      var co = countries[i];
      if (co.alive && co.claims && co.claims.slice().sort(function (a, b) { return a - b; }).join(",") === key) return i;
    }
    return -1;
  }
  var stripeAnchor = null, stripeT = [0, 0], stripeNow = [0, 0];
  function setStripeT(p) {
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().translateSelf(stripeNow[0], stripeNow[1]).rotateSelf(45).scaleSelf(0.5));
  }
  function anchorStripes(fixed) {
    if (!fixed) {
      var p = stripeAnchor ? projectLL(stripeAnchor.lon, stripeAnchor.lat) : null;
      if (!p || Math.hypot(p[0] - cx, p[1] - cy) > (flat ? Math.max(W, H) : B.r * 0.6)) {
        var ll = lonLatAt(cx, cy), q = ll ? projectLL(ll[0], ll[1]) : null;
        if (q) { stripeAnchor = { lon: ll[0], lat: ll[1], ox: stripeT[0] - q[0], oy: stripeT[1] - q[1] }; p = q; }
      }
      if (p && stripeAnchor) stripeT = [p[0] + stripeAnchor.ox, p[1] + stripeAnchor.oy];
    }
    stripeNow = fixed ? [0, 0] : stripeT;
    stripeCache.forEach(setStripeT);
  }
  function stripes(cols) {
    if (!cols.length) return pal.unclaimed;
    var key = cols.join("|"), p = stripeCache.get(key);
    if (p) return p;
    var B = 12, cv = document.createElement("canvas");
    cv.width = B * cols.length; cv.height = 2;
    var g = cv.getContext("2d");
    cols.forEach(function (col, i) { g.fillStyle = col; g.fillRect(i * B, 0, B, 2); });
    p = ctx.createPattern(cv, "repeat");
    setStripeT(p);
    stripeCache.set(key, p);
    return p;
  }
  function fillOf(c) {
    if (c === NEW_DISPUTE) return stripes(liveClaims().map(colorOf));
    if (isDispute(c)) return stripes(claimantsOf(c).map(colorOf));
    return colorOf(c);
  }
  function remeasure() {
    widthCache.clear(); glyphCache.clear(); if (paintWidths) paintWidths.clear();
    cities.forEach(function (c) { c.w = 0; });
    if (feats) queueLabels(countries.map(function (c, i) { return i; }));
    scheduleRender();
  }

  var renderQueued = false, interacting = 0, settleTimer = null;
  function scheduleRender() {
    if (!renderQueued) { renderQueued = true; requestAnimationFrame(frame); }
  }
  // The globe while it turns, as Google Earth does it: the map is painted once
  // onto a flat image of the whole world (equirectangular, 4096 by 2048), which
  // the graphics card wraps round the globe each frame, so a turn costs almost
  // nothing. Names, cities, and the frame are still drawn on top as usual. The
  // image has about 11 pixels to a degree, so it is used only while the globe is
  // small enough that a pixel of the image covers no more than a pixel of the
  // screen at its centre: any larger, and the turning globe would be blurred and
  // sharpen when it stops. On a sharp (retina) screen that is a globe smaller
  // than the opening one, so there the map is drawn afresh each frame, as CHRONIA's is.
  // The image is painted again, when the map is still, after anything about the map changes.
  var TEX_W = 4096, TEX_H = 2048;
  var mapGen = 0, texPass = false, texS = 0, texZoom = 1, texLine = 1, mapTex = { canvas: null, gl: null, glCanvas: null, key: "", ready: false, timer: 0, failed: false };
  function texKey() {
    return [mapGen, ownerVersion, countriesVersion, pieces.length, pal.antique ? 1 : 0, pal.ocean, (pal.colors || []).join(), ui.terrain, ui.rivers, ui.lakes, ui.midLakes, ui.regionLines, ui.fine,
      fineData ? 1 : 0, seaDeep ? 1 : 0, rivers ? 1 : 0, lakes ? 1 : 0, relief && relief.ready() ? 1 : 0, rd.gen, rd.put.size, Math.round(Math.log2(view.zoom) * 3)].join("|");
  }
  // Whether the image is as sharp as the screen at the globe's centre (slack > 1 allows a larger globe).
  function texSharp(slack) { return projection.scale() * dprFull * D2R <= TEX_W / 360 * slack; }
  function fastGlobe() {
    return interacting > 0 && !flat && !texPass && mapTex.ready && mapTex.key === texKey() && texSharp(1) && !satOn();
  }
  function scheduleTexture() {
    if (mapTex.failed || flat || satOn() || !texSharp(1.4) || mapTex.key === texKey()) return;
    clearTimeout(mapTex.timer);
    mapTex.timer = setTimeout(function () {
      // Not during the opening, whose animation it would stall.
      if (interacting > 0 || stroke || flat || document.documentElement.classList.contains("uc-intro")) return scheduleTexture();
      try { buildTexture(); } catch (e) { mapTex.failed = true; console.warn("map texture", e); }
    }, 900);
  }
  function buildTexture() {
    if (!mapTex.glCanvas) {
      mapTex.glCanvas = document.createElement("canvas");
      mapTex.gl = window.UchroniaSat ? window.UchroniaSat(mapTex.glCanvas) : null;
      if (!mapTex.gl || !mapTex.gl.put) { mapTex.failed = true; return; }
      mapTex.canvas = document.createElement("canvas");
      mapTex.canvas.width = TEX_W; mapTex.canvas.height = TEX_H;
    }
    var key = texKey();
    var keep = { ctx: ctx, W: W, H: H, dpr: dpr, cx: cx, cy: cy, flat: flat, k: FB.k, xc: FB.xc, yc: FB.yc, wrap: FB.wrap, vmin: FB.vmin, vmax: FB.vmax, pmin: FB.pmin, pmax: FB.pmax,
      freeL: freeL, freeR: freeR, freeT: freeT, freeB: freeB, zoom: view.zoom, reliefRes: reliefRes };
    var g = mapTex.canvas.getContext("2d");
    // Lines are drawn into the texture in its own pixels, and the globe shows it smaller or larger than that,
    // so their widths are scaled to come out on the globe as wide as when it is still.
    if (!g.texLines) {
      var lw = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "lineWidth");
      if (lw && lw.set) Object.defineProperty(g, "lineWidth", { configurable: true, get: function () { return lw.get.call(this) / texLine; }, set: function (v) { lw.set.call(this, v * texLine); } });
      g.texLines = true;
    }
    texLine = TEX_W / TAU / (baseR * view.zoom);
    try {
      // The texture shows what the globe shows at this zoom (rivers, region lines, lakes, and the detail of
      // the shapes), not what a flat map 4,096 pixels wide would, so the globe looks the same moving as still.
      texS = baseR * keep.zoom; texZoom = keep.zoom;
      texPass = true;
      ctx = g; W = TEX_W; H = TEX_H; dpr = 1; cx = TEX_W / 2; cy = TEX_H / 2; flat = true;
      freeL = 0; freeR = TEX_W; freeT = 0; freeB = TEX_H;
      FB.k = TEX_W / TAU; FB.xc = 0; FB.yc = 0; FB.wrap = false;
      view.zoom = FB.k / baseK;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, TEX_W, TEX_H);
      draw();
    } finally {
      texPass = false;
      ctx = keep.ctx; W = keep.W; H = keep.H; dpr = keep.dpr; cx = keep.cx; cy = keep.cy; flat = keep.flat;
      FB.k = keep.k; FB.xc = keep.xc; FB.yc = keep.yc; FB.wrap = keep.wrap; FB.vmin = keep.vmin; FB.vmax = keep.vmax; FB.pmin = keep.pmin; FB.pmax = keep.pmax;
      freeL = keep.freeL; freeR = keep.freeR; freeT = keep.freeT; freeB = keep.freeB; view.zoom = keep.zoom;
      reliefRes = -1; reliefKey = "";
      if (relief) sizeRelief(keep.reliefRes);
    }
    mapTex.gl.put(mapTex.canvas);
    mapTex.key = key;
    mapTex.ready = true;
  }
  function drawFast() {
    var S = localScale(), lvl = levelFor(), L = arcLines[lvl], r = B.r, gc = mapTex.glCanvas;
    if (gc.width !== canvas.width || gc.height !== canvas.height) { gc.width = canvas.width; gc.height = canvas.height; }
    mapTex.gl.draw({ flat: false, dpr: dpr, light: 0, sepia: 0, wash: 0, detail: false, cx: cx, cy: cy, e: [B.ex, B.ey, B.ez], n: [B.nx, B.ny, B.nz], c: [B.cx, B.cy, B.cz], r: r });
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);
    if (satView.hidden === false) satView.hidden = true;
    if (r * 1.07 < Math.hypot(W, H)) {
      var glow = ctx.createRadialGradient(cx, cy, r, cx, cy, r * 1.07);
      glow.addColorStop(0, pal.glow); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.07, 0, TAU); ctx.arc(cx, cy, r, 0, TAU, true); ctx.fill();
    }
    ctx.drawImage(gc, 0, 0, W, H);
    mark("fills");
    drawSelectionLine(L);
    if (pal.antique) drawAging(S);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = pal.limb; ctx.lineWidth = pal.antique ? 1.6 : 1; ctx.stroke();
    if (pal.antique) { ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, TAU); ctx.lineWidth = 0.8; ctx.stroke(); }
    mark("borders");
    var placed = fixedBoxes();
    drawLabels(placed);
    drawSeaLabels(placed, S);
    drawLakeLabels(placed, S);
    mark("labels");
    var cityShown = drawCities(placed);
    drawRiverLabels(placed, S);
    drawGridLabels(placed, false);
    paintCities(cityShown, cityDot(S));
    mark("cities");
    drawScale();
    ctx.restore();
  }
  function backing(v) {
    if (dpr === v) return;
    dpr = v;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    // The satellite globe is drawn on its own canvas, at this resolution too: kept at the full size, it drew
    // the globe at the lower scale into its top-left corner, a second, smaller globe while the map moved.
    satCanvas.width = satView.width = canvas.width; satCanvas.height = satView.height = canvas.height;
  }
  function frame(now) {
    renderQueued = false;
    now = now || performance.now();
    backing(dprFull);
    var t0 = performance.now();
    render();
    if (interacting > 0) noteCost(performance.now() - t0);
    else { maybeDetail(); maybeRelief(); scheduleTexture(); }
  }
  function moving() {
    interacting = 1;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () { interacting = 0; scheduleRender(); settled(); }, 140);
    scheduleRender();
  }
  var slow = 0, slowFrames = 0;
  var DETAIL_S = 3600;
  function levelFor() {
    // On a slow device the map draws coarser borders while it moves, and full ones again once it settles.
    var px = localScale(), lag = interacting > 0 ? slow : 0;
    var level = px < 900 ? 0 : px < 2600 ? 1 : 2;
    if (level === 2 && px >= DETAIL_S) {
      wantDetail();
      if (!lag && detailGeo && detailGeo.ready && levels[3]) level = 3;
    }
    return Math.max(0, level - lag);
  }
  function wantDetail() {
    if (!hasDetail || (detailGeo && detailGeo.key === objKey)) return;
    var key = objKey;
    var dg = detailGeo = { key: key, ready: false, failed: false };
    fetchJSON(key === "units" ? "data/units-detail.json" : "data/provinces-detail.json").then(function (d) {
      if (detailGeo !== dg || objKey !== key) return;
      if (!d || !Array.isArray(d.arcs) || d.arcs.length !== arcA.length) throw new Error("the detailed borders do not match");
      dg.topo = { type: "Topology", transform: d.transform, arcs: d.arcs, objects: baseObjects };
      dg.feats = new Array(nUnit); dg.lines = new Array(d.arcs.length);
      prepareDetail(dg, 0, 0);
    }).catch(function (e) { dg.failed = true; console.warn("detailed borders", e); });
  }
  function prepareDetail(dg, i, a) {
    if (detailGeo !== dg) return;
    var t0 = performance.now(), geoms = dg.topo.objects[dg.key].geometries, n = dg.lines.length;
    while (i < nUnit && performance.now() - t0 < 10) { dg.feats[i] = prepare([topojson.feature(dg.topo, geoms[i])])[0]; i++; }
    while (i >= nUnit && a < n && performance.now() - t0 < 10) { dg.lines[a] = prepareArc(topojson.feature(dg.topo, { type: "LineString", arcs: [a] }).geometry.coordinates); a++; }
    if (i < nUnit || a < n) { setTimeout(function () { prepareDetail(dg, i, a); }, 0); return; }
    levels[3] = dg.topo; feats[3] = dg.feats; arcLines[3] = dg.lines;
    shapeCache[3].clear();
    dg.ready = true;
    scheduleRender();
  }
  function noteCost(ms) {
    if (slow) return;
    if (ms > 28) { if (++slowFrames >= 6) { slow = 1; } } else slowFrames = 0;
  }

  var B = { ex: 0, ey: 0, ez: 0, nx: 0, ny: 0, nz: 0, cx: 0, cy: 0, cz: 0, r: 1 };
  function basis() {
    var lon = view.lon * D2R, lat = view.lat * D2R;
    var sl = Math.sin(lon), cl = Math.cos(lon), sp = Math.sin(lat), cp = Math.cos(lat);
    B.ex = -sl; B.ey = cl; B.ez = 0;
    B.nx = -sp * cl; B.ny = -sp * sl; B.nz = cp;
    B.cx = cp * cl; B.cy = cp * sl; B.cz = sp;
    B.r = projection.scale();
  }
  function flatWindow() {
    var k = FB.k, margin = 40 / k;
    FB.vmin = FB.wrap ? FB.xc - cx / k - margin : Math.max(-Math.PI, FB.xc - cx / k - margin);
    FB.vmax = FB.wrap ? FB.xc + (W - cx) / k + margin : Math.min(Math.PI, FB.xc + (W - cx) / k + margin);
    FB.pmin = Math.max(-HALF_PI, FB.yc - (H - cy) / k - margin);
    FB.pmax = Math.min(HALF_PI, FB.yc + cy / k + margin);
  }
  function setupFrame() { if (flat) flatWindow(); else basis(); }

  function capOf(X, Y, Z, n, sx, sy, sz) {
    var c = Math.hypot(sx, sy, sz) > 1e-9 ? normalize([sx, sy, sz]) : [X[0], Y[0], Z[0]];
    var minDot = 1;
    for (var k = 0; k < n; k++) { var d = c[0] * X[k] + c[1] * Y[k] + c[2] * Z[k]; if (d < minDot) minDot = d; }
    return { cx: c[0], cy: c[1], cz: c[2], radius: Math.acos(Math.max(-1, Math.min(1, minDot))) };
  }
  function prepare(featureList) {
    return featureList.map(function (f) {
      var g = f.geometry;
      var polys = !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      var rings = [], sx = 0, sy = 0, sz = 0, all = { X: [], Y: [], Z: [] };
      polys.forEach(function (poly) {
        poly.forEach(function (ring) {
          var n = ring.length, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n);
          for (var k = 0; k < n; k++) {
            var v = toVec(ring[k][0], ring[k][1]);
            X[k] = v[0]; Y[k] = v[1]; Z[k] = v[2]; sx += v[0]; sy += v[1]; sz += v[2];
            all.X.push(v[0]); all.Y.push(v[1]); all.Z.push(v[2]);
          }
          rings.push({ x: X, y: Y, z: Z, n: n });
        });
      });
      if (!rings.length) return { rings: [], cx: 1, cy: 0, cz: 0, radius: -10, geo: null };
      var cap = capOf(all.X, all.Y, all.Z, all.X.length, sx, sy, sz);
      cap.rings = rings;
      cap.geo = g;
      return cap;
    });
  }
  function prepareLine(coords) {
    var n = coords.length, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), sx = 0, sy = 0, sz = 0;
    for (var k = 0; k < n; k++) { var v = toVec(coords[k][0], coords[k][1]); X[k] = v[0]; Y[k] = v[1]; Z[k] = v[2]; sx += v[0]; sy += v[1]; sz += v[2]; }
    var cap = capOf(X, Y, Z, n, sx, sy, sz);
    cap.x = X; cap.y = Y; cap.z = Z; cap.n = n;
    return cap;
  }
  function prepareArc(coords) {
    var parts = null, start = 0;
    for (var k = 1; k < coords.length; k++) {
      var a = coords[k - 1], b = coords[k];
      if ((Math.abs(a[0]) > 179.9999 && Math.abs(b[0]) > 179.9999) || (a[1] < -89.9999 && b[1] < -89.9999)) {
        if (!parts) parts = [];
        if (k - 1 > start) parts.push(coords.slice(start, k));
        start = k;
      }
    }
    if (!parts) return prepareLine(coords);
    if (coords.length - 1 > start) parts.push(coords.slice(start));
    var m = prepareLine(coords);
    m.parts = parts.map(prepareLine);
    return m;
  }
  function makeGraticule() {
    var lines = [];
    for (var lat = -80; lat <= 80; lat += 10) { var pts = []; for (var lon = -180; lon <= 180; lon += 2) pts.push([lon, lat]); lines.push(prepareLine(pts)); }
    for (var lo = -180; lo < 180; lo += 10) {
      var top = lo % 90 === 0 ? 90 : 80, mp = [];
      for (var la = -top; la <= top; la += 2) mp.push([lo, la]);
      lines.push(prepareLine(mp));
    }
    return lines;
  }

  function featureInFront(f) {
    if (f.radius < -1) return false;
    var d = f.cx * B.cx + f.cy * B.cy + f.cz * B.cz;
    var theta = Math.acos(Math.max(-1, Math.min(1, d)));
    if (theta - f.radius > Math.PI / 2) return false;
    if (theta + f.radius < Math.PI / 2) {
      var px = cx + B.r * (f.cx * B.ex + f.cy * B.ey + f.cz * B.ez);
      var py = cy - B.r * (f.cx * B.nx + f.cy * B.ny + f.cz * B.nz);
      var rad = B.r * Math.sin(Math.min(f.radius, Math.PI / 2)) + 2;
      if (px + rad < 0 || px - rad > W || py + rad < 0 || py - rad > H) return false;
    }
    return true;
  }
  function rangeHits(a, b) {
    for (var s = -1; s <= 1; s++) { var sh = s * TAU; if (b + sh >= FB.vmin && a + sh <= FB.vmax) return true; }
    return false;
  }
  function featureInFlat(f) {
    if (f.radius < -1) return false;
    var lat = Math.asin(Math.max(-1, Math.min(1, f.cz))), r = f.radius;
    if (lat + r < FB.pmin || lat - r > FB.pmax) return false;
    if (r >= Math.PI / 2 || Math.abs(lat) + r >= Math.PI / 2 - 1e-6) return true;
    var hw = Math.asin(Math.min(1, Math.sin(r) / Math.cos(lat))) + 1e-3;
    var lc = Math.atan2(f.cy, f.cx);
    return rangeHits(lc - hw, lc + hw);
  }
  function inView(f) { return flat ? featureInFlat(f) : featureInFront(f); }

  var EDGE = 24;
  function outcode(px, py) {
    return (px < -EDGE ? 1 : px > W + EDGE ? 2 : 0) | (py < -EDGE ? 4 : py > H + EDGE ? 8 : 0);
  }
  function traceRing(c, rg) {
    var X = rg.x, Y = rg.y, Z = rg.z, n = rg.n;
    var r = B.r, ex = B.ex, ey = B.ey, ez = B.ez, nx = B.nx, ny = B.ny, nz = B.nz, vx = B.cx, vy = B.cy, vz = B.cz;
    var any = false;
    for (var k = 0; k < n; k++) { if (X[k] * vx + Y[k] * vy + Z[k] * vz > 0) { any = true; break; } }
    if (!any) return;
    // A ring ends with a line back to its first point rather than closePath(): Chromium's closePath()
    // takes longer the more rings a path already holds, so a world of borders took most of a frame.
    var side = 0, lx = 0, ly = 0, held = false, fx = 0, fy = 0;
    for (k = 0; k < n; k++) {
      var x = X[k], y = Y[k], z = Z[k];
      var sx = x * ex + y * ey + z * ez, sy = x * nx + y * ny + z * nz, sz = x * vx + y * vy + z * vz;
      if (sz < 0) { var l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l; }
      var px = cx + r * sx, py = cy - r * sy;
      if (k === 0) { c.moveTo(px, py); fx = px; fy = py; side = outcode(px, py); held = false; continue; }
      var oc = outcode(px, py);
      if (oc & side) { lx = px; ly = py; held = true; side = oc & side; continue; }
      if (held) { c.lineTo(lx, ly); held = false; }
      c.lineTo(px, py);
      side = oc;
    }
    if (held) c.lineTo(lx, ly);
    c.lineTo(fx, fy);
  }
  function traceLine(c, L) {
    if (L.radius < Math.PI / 2 && !featureInFront(L)) return;
    var r = B.r, ex = B.ex, ey = B.ey, ez = B.ez, nx = B.nx, ny = B.ny, nz = B.nz, vx = B.cx, vy = B.cy, vz = B.cz;
    var X = L.x, Y = L.y, Z = L.z, n = L.n, pen = false, side = 0;
    for (var k = 0; k < n; k++) {
      var x = X[k], y = Y[k], z = Z[k];
      var sz = x * vx + y * vy + z * vz;
      if (sz < -0.002) { pen = false; continue; }
      var sx = x * ex + y * ey + z * ez, sy = x * nx + y * ny + z * nz;
      if (sz < 0) { var l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l; }
      var px = cx + r * sx, py = cy - r * sy, oc = outcode(px, py);
      if (!pen) { c.moveTo(px, py); pen = true; side = oc; continue; }
      if (oc & side) { c.moveTo(px, py); side = oc & side; continue; }
      c.lineTo(px, py);
      side = oc;
    }
  }

  function flatArrays(rg) {
    if (rg.L) return;
    var n = rg.n, L = new Float64Array(n), P = new Float64Array(n);
    for (var k = 0; k < n; k++) {
      P[k] = Math.asin(Math.max(-1, Math.min(1, rg.z[k])));
      L[k] = Math.atan2(rg.y[k], rg.x[k]);
    }
    rg.L = L; rg.P = P;
  }
  var scratch = new Float64Array(8192);
  function traceFlat(c, rg, closed) {
    flatArrays(rg);
    var n = rg.n, L = rg.L;
    if (n < 2) return;
    if (scratch.length < n) scratch = new Float64Array(n * 2);
    var l = wrapPi(L[0]), min = l, max = l, sumY = rg.P[0];
    scratch[0] = l;
    for (var k = 1; k < n; k++) {
      var d = L[k] - L[k - 1];
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      l += d; scratch[k] = l;
      if (l < min) min = l; else if (l > max) max = l;
      sumY += rg.P[k];
    }
    var wind = 0;
    if (closed) {
      var dc = L[0] - L[n - 1];
      if (dc > Math.PI) dc -= TAU; else if (dc < -Math.PI) dc += TAU;
      wind = l + dc - scratch[0];
      if (Math.abs(wind) < Math.PI) wind = 0;
      else { if (scratch[0] + wind < min) min = scratch[0] + wind; if (scratch[0] + wind > max) max = scratch[0] + wind; }
    }
    for (var s = -1; s <= 1; s++) {
      var sh = s * TAU;
      if (max + sh < FB.vmin || min + sh > FB.vmax) continue;
      emitFlat(c, rg, n, sh, closed, wind, sumY < 0 ? -1 : 1);
    }
  }
  function emitFlat(c, rg, n, sh, closed, wind, pole) {
    var k = FB.k, x0 = cx - k * FB.xc, y0 = cy + k * FB.yc, P = rg.P;
    var side = 0, lx = 0, ly = 0, held = false, fx = 0, fy = 0;
    for (var i = 0; i < n; i++) {
      var px = x0 + k * (scratch[i] + sh), py = y0 - k * P[i];
      if (i === 0) { c.moveTo(px, py); fx = px; fy = py; side = outcode(px, py); held = false; continue; }
      var oc = outcode(px, py);
      if (oc & side) {
        if (closed) { lx = px; ly = py; held = true; }
        else c.moveTo(px, py);
        side = oc & side;
        continue;
      }
      if (held) { c.lineTo(lx, ly); held = false; }
      c.lineTo(px, py);
      side = oc;
    }
    if (held) c.lineTo(lx, ly);
    if (!closed) return;
    if (wind) {
      var end = x0 + k * (scratch[0] + wind + sh), start = x0 + k * (scratch[0] + sh);
      c.lineTo(end, y0 - k * P[0]);
      c.lineTo(end, y0 - k * pole * HALF_PI);
      c.lineTo(start, y0 - k * pole * HALF_PI);
    }
    c.lineTo(fx, fy);
  }
  function traceOutline(c, d) {
    var k = FB.k, x0 = cx - k * FB.xc, y0 = cy + k * FB.yc;
    d = d || 0;
    if (FB.wrap) { c.rect(-20, y0 - k * HALF_PI - d, W + 40, k * Math.PI + 2 * d); return; }
    c.rect(x0 - k * Math.PI - d, y0 - k * HALF_PI - d, k * TAU + 2 * d, k * Math.PI + 2 * d);
  }

  var geoPathFor = new Map();
  function d3path(c) {
    var p = geoPathFor.get(c);
    if (!p) { p = d3.geoPath(projection, c); geoPathFor.set(c, p); }
    return p;
  }
  function traceFeature(c, f) {
    if (flat) {
      if (!featureInFlat(f)) return;
      for (var j = 0; j < f.rings.length; j++) traceFlat(c, f.rings[j], true);
      return;
    }
    if (!featureInFront(f)) return;
    if (f.radius > Math.PI / 4 && f.geo && -(f.cx * B.cx + f.cy * B.cy + f.cz * B.cz) >= Math.cos(f.radius) - 1e-9) {
      d3path(c)(f.geo);
      return;
    }
    for (var i = 0; i < f.rings.length; i++) traceRing(c, f.rings[i]);
  }
  function traceArc(c, L) {
    if (L.parts) { for (var i = 0; i < L.parts.length; i++) traceArc(c, L.parts[i]); return; }
    if (flat) { if (featureInFlat(L)) traceFlat(c, L, false); return; }
    traceLine(c, L);
  }
  function traceArcs(c, lines, idx) { for (var i = 0; i < idx.length; i++) traceArc(c, lines[idx[i]]); }

  var groups = [], unclaimedUnits = [], unitsOf = [], groupsDirty = true, arcsDirty = true;
  var FINER = new Set("AGO ARG AUS AUT BLR BOL BRA CAN CHN COD CZE DEU DZA ETH IDN IND IRN KAZ KEN MDG MEX MLI MMR MNG MOZ MRT MYS NER PAK PER POL RUS SAU SDN SOL TCD TZA UKR USA ZAF ZMB".split(" "));
  function hasFiner(c) {
    var us = unitsOf[c] || [];
    for (var i = 0; i < us.length; i++) { var o = base.provOwner[unitProv[us[i]]]; if (o >= 0 && FINER.has(base.countries[o].code)) return true; }
    return false;
  }
  var borderArcs = [], provArcs = [], unitArcs = [], coastArcs = [], borderProvArcs = [], borderUnitArcs = [], allProvArcs = [], allUnitArcs = [], fineUnits = new Uint8Array(0);
  // A country's Tier 1 lines (between its regions) and Tier 2 lines (finer
  // ones: counties and districts, and the parts of grouped regions) follow the
  // View menu unless the country says otherwise: co.lines holds, per tier, a
  // bit to hide them (1, 2) or to show them (4, 8) whatever the View menu says.
  function tierOn(c, t) {
    var l = c >= 0 && countries[c] ? countries[c].lines || 0 : 0;
    if (l & t) return false;
    if (l & (t * 4)) return true;
    return t === 1 ? ui.regionLines : ui.regionLines && ui.fine;
  }
  function rebuildGroups() {
    var map = new Map();
    unitsOf = countries.map(function () { return []; });
    unclaimedUnits = [];
    for (var u = 0; u < nUnit; u++) {
      var o = owner[u];
      if (o < 0 || !unitsOf[o]) unclaimedUnits.push(u); else unitsOf[o].push(u);
    }
    for (var c = 0; c < countries.length; c++) {
      if (!unitsOf[c].length) continue;
      var fill = fillOf(c);
      var g = map.get(fill);
      if (!g) { g = { fill: fill, band: pal.antique && !isDispute(c) ? bandOf(c) : null, countries: [] }; map.set(fill, g); }
      g.countries.push(c);
    }
    groups = Array.from(map.values());
    groupsDirty = false;
    bandArcs = null;
  }
  var shapeCache = [new Map(), new Map(), new Map(), new Map()], shapeVersion = new Map();
  var EMPTY_SHAPE = { rings: [], cx: 1, cy: 0, cz: 0, radius: -10, geo: null };
  function touchShapes(list) {
    list.forEach(function (c) { shapeVersion.set(c, (shapeVersion.get(c) || 0) + 1); });
  }
  function shapeOf(c, lvl) {
    var m = shapeCache[lvl], s = m.get(c), v = shapeVersion.get(c) || 0;
    if (s && s.v === v) return s.f;
    var us = c === UNCLAIMED ? unclaimedUnits : unitsOf[c];
    var f = EMPTY_SHAPE;
    if (us && us.length) {
      var t = levels[lvl], g = t.objects[objKey].geometries;
      var merged = topojson.merge(t, us.map(function (u) { return g[u]; }));
      f = prepare([{ geometry: merged }])[0];
    }
    m.set(c, { v: v, f: f });
    return f;
  }
  function freshGroups() { if (groupsDirty) rebuildGroups(); }
  var innerKinds = new Uint8Array(0);
  function rebuildArcs() {
    borderArcs = []; provArcs = []; unitArcs = []; coastArcs = []; borderProvArcs = []; borderUnitArcs = []; allProvArcs = []; allUnitArcs = []; unitCoast = null; bandArcs = null;
    innerKinds = new Uint8Array(countries.length);
    fineUnits = new Uint8Array(countries.length);
    for (var a = 0; a < arcA.length; a++) {
      var A = arcA[a], b = arcB[a];
      if (A < 0) continue;
      if (b < 0) { if (!arcSeam[a]) coastArcs.push(a); continue; }
      var pa = unitProv[A], pb = unitProv[b];
      var apart = pa !== pb && (ui.fine || provGroup[pa] < 0 || provGroup[pa] !== provGroup[pb]);
      (apart ? allProvArcs : allUnitArcs).push(a);
      if (owner[A] !== owner[b]) { borderArcs.push(a); (apart ? borderProvArcs : borderUnitArcs).push(a); continue; }
      var co = owner[A] >= 0 ? countries[owner[A]] : null;
      if (co) innerKinds[owner[A]] |= apart ? 1 : 2;
      if (co && fineData && pa === pb) fineUnits[owner[A]] = 1;
      if (tierOn(owner[A], apart ? 1 : 2)) (apart ? provArcs : unitArcs).push(a);
    }
    arcsDirty = false;
  }
  var selCache = { c: -2, v: -1, arcs: [] };
  function selectionArcs(c) {
    if (selCache.c === c && selCache.v === ownerVersion) return selCache.arcs;
    var out = [];
    for (var a = 0; a < arcA.length; a++) {
      var A = arcA[a];
      if (A < 0 || arcSeam[a]) continue;
      var b = arcB[a], inA = owner[A] === c, inB = b >= 0 && owner[b] === c;
      if (inA !== inB) out.push(a);
    }
    selCache = { c: c, v: ownerVersion, arcs: out };
    return out;
  }
  function ownersChanged(list, keepShapes) {
    ownerVersion++;
    groupsDirty = true;
    arcsDirty = true;
    if (keepShapes) return;
    if (list) touchShapes(list.concat([UNCLAIMED]));
    else { shapeCache.forEach(function (m) { m.clear(); }); }
  }

  function hasLand(c) {
    if (unitsOf[c] && unitsOf[c].length) return true;
    for (var i = 0; i < pieces.length; i++) if (pieces[i].owner === c) return true;
    return false;
  }
  function piecesChanged() {
    pieceVersion++;
    if (ui.piece) ui.piece = pieceById(ui.piece.id);
    if (ui.hoverPiece) ui.hoverPiece = pieceById(ui.hoverPiece.id);
    scheduleRender();
  }
  function pieceById(id) {
    for (var i = 0; i < pieces.length; i++) if (pieces[i].id === id) return pieces[i];
    return null;
  }
  function withOwner(p, o) { return { id: p.id, owner: o, shape: p.shape, edges: null }; }
  function ringSigned(ring) {
    var s = 0;
    for (var i = 0; i + 1 < ring.length; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    return s / 2;
  }
  function toD3(mp) { return mp.map(function (poly) { return poly.map(function (ring) { return ring.slice().reverse(); }); }); }
  function cleanPolys(mp) {
    var q = mp.map(function (poly) { return poly.map(function (ring) { return ring.map(function (pt) { return [Math.round(pt[0] * 1e4) / 1e4, Math.round(pt[1] * 1e4) / 1e4]; }); }); });
    return toD3(PC.union(q).filter(function (poly) { return Math.abs(ringSigned(poly[0])) > 2e-8; }));
  }
  function makeShape(polys) {
    var bbs = [], n = 0;
    polys.forEach(function (poly) {
      var x0 = 180, y0 = 90, x1 = -180, y1 = -90, ring = poly[0];
      for (var i = 0; i < ring.length; i++) {
        var pt = ring[i];
        if (pt[0] < x0) x0 = pt[0]; if (pt[0] > x1) x1 = pt[0];
        if (pt[1] < y0) y0 = pt[1]; if (pt[1] > y1) y1 = pt[1];
      }
      bbs.push([x0, y0, x1, y1]);
      poly.forEach(function (r) { n += r.length; });
    });
    var bb = [180, 90, -180, -90];
    bbs.forEach(function (b) { bb[0] = Math.min(bb[0], b[0]); bb[1] = Math.min(bb[1], b[1]); bb[2] = Math.max(bb[2], b[2]); bb[3] = Math.max(bb[3], b[3]); });
    var geo = { type: "MultiPolygon", coordinates: polys };
    return { polys: polys, geo: geo, f: prepare([{ geometry: geo }])[0], bb: bb, bbs: bbs, n: n, cand: null, candGen: -1, gen: -1, units: [], cover: [], area: 0, labelLand: null, labelGen: -1 };
  }
  function polysContain(polys, x, y) {
    var inside = false;
    for (var a = 0; a < polys.length; a++) for (var b = 0; b < polys[a].length; b++) {
      var ring = polys[a][b];
      for (var i = 0, n = ring.length, j = n - 1; i < n; j = i++) {
        var p = ring[i], q = ring[j];
        if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) inside = !inside;
      }
    }
    return inside;
  }
  function pieceAtLL(lon, lat) {
    for (var i = pieces.length - 1; i >= 0; i--) {
      var bb = pieces[i].shape.bb;
      if (lon < bb[0] || lon > bb[2] || lat < bb[1] || lat > bb[3]) continue;
      if (polysContain(pieces[i].shape.polys, lon, lat)) return pieces[i];
    }
    return null;
  }
  function pieceAt(x, y, u) {
    if (!pieces.length) return null;
    if (u === undefined) u = unitAt(x, y);
    if (u < 0) return null;
    var ll = lonLatAt(x, y);
    return ll ? pieceAtLL(wrap180(ll[0]), ll[1]) : null;
  }
  function pickAt(x, y) {
    var u = unitAt(x, y);
    if (u < 0) return { u: -1, p: null, o: null };
    var p = pieceAt(x, y, u);
    return { u: u, p: p, o: p ? p.owner : owner[u] };
  }
  function shapeCand(s) {
    if (s.cand && s.candGen === geomGen) return s.cand;
    var out = [], bbs = s.bbs;
    for (var u = 0; u < nUnit; u++) {
      var k = u * 4;
      for (var j = 0; j < bbs.length; j++) {
        var bb = bbs[j];
        if (unitBox[k] > bb[2] || unitBox[k + 2] < bb[0] || unitBox[k + 1] > bb[3] || unitBox[k + 3] < bb[1]) continue;
        out.push(u);
        break;
      }
    }
    s.cand = out; s.candGen = geomGen;
    return out;
  }
  function lowInside(u, polys) {
    var f = feats[0][u], ins = 0, outs = 0;
    for (var r = 0; r < f.rings.length; r++) {
      var rg = f.rings[r];
      flatArrays(rg);
      for (var k = 0; k < rg.n; k++) {
        if (polysContain(polys, rg.L[k] / D2R, rg.P[k] / D2R)) ins++; else outs++;
        if (ins && outs) return -1;
      }
    }
    return ins ? 1 : 0;
  }
  function shapeCover(s) {
    if (s.gen === geomGen) return s;
    var cand = shapeCand(s), verts = [];
    s.polys.forEach(function (poly) { poly.forEach(function (ring) { for (var i = 0; i < ring.length; i++) verts.push(ring[i]); }); });
    s.units = []; s.cover = []; s.area = 0; s.labelLand = null;
    cand.forEach(function (u) {
      var k = u * 4, x0 = unitBox[k], y0 = unitBox[k + 1], x1 = unitBox[k + 2], y1 = unitBox[k + 3], near = false, km = 0;
      for (var i = 0; i < verts.length; i++) { var v = verts[i]; if (v[0] >= x0 && v[0] <= x1 && v[1] >= y0 && v[1] <= y1) { near = true; break; } }
      if (!near) {
        var st = lowInside(u, s.polys);
        if (st === 0) return;
        if (st === 1) km = unitArea[u];
      }
      if (!km) {
        var g = geoFull[u].geometry, part = [];
        try { part = PC.intersection(s.polys, g.type === "Polygon" ? [g.coordinates] : g.coordinates); } catch (e) { part = []; }
        part.forEach(function (poly) { var a = d3.geoArea({ type: "Polygon", coordinates: poly }); if (a > TAU) a = 2 * TAU - a; km += a * R_KM * R_KM; });
      }
      if (km > 0) { s.units.push(u); s.cover.push(km); s.area += km; }
    });
    s.gen = geomGen;
    return s;
  }
  function pieceLabelLand(s) {
    if (s.labelLand && s.labelGen === geomGen) return s.labelLand;
    shapeCover(s);
    var land = [];
    if (s.units.length) {
      var t = levels[0], gs = t.objects[objKey].geometries;
      var m = topojson.merge(t, s.units.map(function (u) { return gs[u]; }));
      try { land = m.coordinates.length ? PC.intersection(s.polys, m.coordinates) : []; } catch (e) { land = []; }
    }
    s.labelLand = land; s.labelGen = geomGen;
    return land;
  }
  function withPieces(c, coords) {
    var minus = [], plus = [];
    pieces.forEach(function (p) {
      var s = shapeCover(p.shape);
      if (p.owner === c) { var l = pieceLabelLand(s); if (l.length) plus.push(l); return; }
      for (var i = 0; i < s.units.length; i++) if (owner[s.units[i]] === c) { minus.push(s.polys); return; }
    });
    if (!minus.length && !plus.length) return coords;
    try {
      var g = coords;
      if (minus.length && g.length) g = PC.difference.apply(null, [g].concat(minus));
      if (plus.length) g = PC.union.apply(null, (g.length ? [g] : []).concat(plus));
      return toD3(g);
    } catch (e) { return coords; }
  }
  function countryArea(c) {
    var area = 0;
    (unitsOf[c] || []).forEach(function (u) { area += unitArea[u]; });
    pieces.forEach(function (p) {
      var s = shapeCover(p.shape);
      for (var i = 0; i < s.units.length; i++) if (owner[s.units[i]] === c) area -= s.cover[i];
      if (p.owner === c) area += s.area;
    });
    return Math.max(0, area);
  }
  function cityOwner(c) {
    var u = cityUnit(c);
    if (u < 0) return null;
    if (pieces.length) { var p = pieceAtLL(c.lon, c.lat); if (p) return p.owner; }
    return owner[u];
  }
  function unitHolds(u, lam, phi) {
    var k = u * 4, lon = lam / D2R, lat = phi / D2R;
    if (lon < unitBox[k] || lon > unitBox[k + 2] || lat < unitBox[k + 1] || lat > unitBox[k + 3]) return false;
    return ringsHold(feats[2][u], lam, phi);
  }
  function unitNear(lon, lat) {
    var lam = lon * D2R, phi = lat * D2R;
    if (edgeHint >= 0 && edgeHint < nUnit && unitHolds(edgeHint, lam, phi)) return edgeHint;
    if (!unitGrid) return -1;
    var gx = Math.floor((wrap180(lon) + 180) / 2), gy = Math.floor((Math.max(-89.999, Math.min(89.999, lat)) + 90) / 2);
    var list = unitGrid.get(gx * 100 + gy) || [];
    for (var i = 0; i < list.length; i++) if (unitHolds(list[i], lam, phi)) { edgeHint = list[i]; return list[i]; }
    return -1;
  }
  function edgeKey(p) {
    var h = p.owner + 7, cand = shapeCand(p.shape), bb = p.shape.bb;
    for (var i = 0; i < cand.length; i++) h = (Math.imul(h, 31) + owner[cand[i]] + 3) | 0;
    for (i = 0; i < pieces.length; i++) {
      var q = pieces[i], qb = q.shape.bb;
      if (qb[0] > bb[2] + 0.01 || qb[2] < bb[0] - 0.01 || qb[1] > bb[3] + 0.01 || qb[3] < bb[1] - 0.01) continue;
      h = (Math.imul(h, 31) + q.id * 3 + q.owner + 5) | 0;
    }
    return geomGen + ":" + h + ":" + cand.length;
  }
  function visibleOwnerLL(lon, lat) {
    lon = wrap180(lon); lat = Math.max(-90, Math.min(90, lat));
    var u = unitNear(lon, lat);
    if (u < 0) return SEA;
    for (var i = pieces.length - 1; i >= 0; i--) {
      var q = pieces[i];
      var bb = q.shape.bb;
      if (lon < bb[0] || lon > bb[2] || lat < bb[1] || lat > bb[3]) continue;
      if (polysContain(q.shape.polys, lon, lat)) return q.owner;
    }
    return owner[u];
  }
  function sideOwner(a, b, right) {
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    var cs = Math.max(0.02, Math.cos(my * D2R));
    var dx = (b[0] - a[0]) * cs, dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (!(len > 0)) return SEA;
    var eps = Math.min(2e-3, Math.max(2e-6, len * 0.25));
    var nx = right ? -dy : dy, ny = right ? dx : -dx;
    return visibleOwnerLL(mx + nx / len * eps / cs, my + ny / len * eps);
  }
  function pieceEdges(p) {
    var key = edgeKey(p);
    if (p.edges && p.edges.key === key) return p.edges;
    var rings = [], perim = 0;
    edgeHint = -1;
    p.shape.polys.forEach(function (poly) { poly.forEach(function (ring) { for (var k = 0; k + 1 < ring.length; k++) perim += Math.max(Math.abs(ring[k + 1][0] - ring[k][0]), Math.abs(ring[k + 1][1] - ring[k][1])); }); });
    var step = Math.max(0.004, perim / 2500);
    p.shape.polys.forEach(function (poly) {
      poly.forEach(function (ring, ri) {
        var A = ringSigned(ring), right = ri === 0 ? A < 0 : A > 0;
        var pts = [ring[0]], out = [];
        for (var k = 0; k + 1 < ring.length; k++) {
          var a = ring[k], b = ring[k + 1];
          var m = Math.max(1, Math.min(64, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / step)));
          for (var j = 1; j <= m; j++) {
            var q = j === m ? b : [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m];
            out.push(sideOwner(pts[pts.length - 1], q, right));
            pts.push(q);
          }
        }
        rings.push({ pts: pts, out: out });
      });
    });
    var e = p.edges = { key: key, rings: rings, sel: null, selKey: "" };
    e.borders = edgeRuns(e, function (o) { return o !== SEA && o !== p.owner; });
    return e;
  }
  function edgeRuns(e, pred) {
    var lines = [];
    e.rings.forEach(function (r) {
      var pts = r.pts, out = r.out, n = out.length;
      if (!n) return;
      var start = 0;
      while (start < n && pred(out[start])) start++;
      if (start === n) { lines.push(prepareLine(pts)); return; }
      var cur = null;
      for (var i = 1; i <= n; i++) {
        var k = (start + i) % n;
        if (pred(out[k])) { if (!cur) cur = [pts[k]]; cur.push(pts[k + 1]); }
        else if (cur) { lines.push(prepareLine(cur)); cur = null; }
      }
      if (cur) lines.push(prepareLine(cur));
    });
    return lines;
  }
  function pieceSelRuns(p, c) {
    var e = pieceEdges(p), key = e.key + "|" + c;
    if (e.selKey !== key) { e.sel = edgeRuns(e, function (o) { return o !== SEA && (p.owner === c) !== (o === c); }); e.selKey = key; }
    return e.sel;
  }
  function coastOf(u) {
    if (!unitCoast) {
      unitCoast = new Array(nUnit);
      coastArcs.forEach(function (a) { var A = arcA[a]; (unitCoast[A] || (unitCoast[A] = [])).push(a); });
    }
    return unitCoast[u] || [];
  }
  function visiblePieces() {
    if (!pieces.length) return null;
    var out = [];
    for (var i = 0; i < pieces.length; i++) if (inView(pieces[i].shape.f)) out.push(pieces[i]);
    return out.length ? out : null;
  }
  function clipOutPieces(vis) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-10, -10, W + 20, H + 20);
    for (var i = 0; i < vis.length; i++) traceFeature(ctx, vis[i].shape.f);
    ctx.clip("evenodd");
  }
  function traceLand(c, vis, lvl) {
    var units = new Set(), seen = new Set(), F = feats[lvl];
    vis.forEach(function (p) {
      var cand = shapeCand(p.shape);
      for (var i = 0; i < cand.length; i++) { units.add(cand[i]); seen.add(owner[cand[i]] >= 0 ? owner[cand[i]] : UNCLAIMED); }
    });
    c.beginPath();
    if (units.size <= 120) units.forEach(function (u) { traceFeature(c, F[u]); });
    else seen.forEach(function (o) { traceFeature(c, shapeOf(o, lvl)); });
  }
  function clipToLand(vis, lvl) {
    ctx.save();
    traceLand(ctx, vis, lvl);
    ctx.clip();
  }
  function satTint() { return pal.antique ? 0.45 : 0.22; }
  var WASH = 0.28, WASH_RGB = [233, 217, 180], washCache = new Map();
  function washed(col) {
    var w = washCache.get(col);
    if (w) return w;
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(col), rgb = null;
    if (m) {
      var hx = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1], n = parseInt(hx, 16);
      rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
      var r = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(col);
      if (r) rgb = [+r[1], +r[2], +r[3]];
    }
    w = rgb ? "rgb(" + rgb.map(function (v, i) { var s = 255 - (255 - v) * (255 - WASH_RGB[i]) / 255; return Math.round(v + (s - v) * WASH); }).join(",") + ")" : col;
    washCache.set(col, w);
    return w;
  }
  function punch(paths) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out"; ctx.globalAlpha = 1;
    ctx.beginPath(); paths();
    ctx.fillStyle = "#000"; ctx.fill();
    ctx.restore();
  }
  var layerCanvas = null;
  function layerFill(list, color, relPat) {
    var cv = layerCanvas || (layerCanvas = document.createElement("canvas"));
    if (cv.width !== ctx.canvas.width || cv.height !== ctx.canvas.height) { cv.width = ctx.canvas.width; cv.height = ctx.canvas.height; }
    var g = cv.getContext("2d"), main = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "copy"; g.globalAlpha = 1;
    g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = "source-over";
    g.setTransform(main.getTransform());
    ctx = g;
    try {
      g.beginPath(); g.rect(-10, -10, W + 20, H + 20);
      shade(relPat);
      g.globalCompositeOperation = "destination-in";
      g.beginPath(); list.forEach(function (p) { traceFeature(g, p.shape.f); });
      g.fillStyle = "#000"; g.fill();
    } finally {
      g.globalCompositeOperation = "source-over";
      ctx = main;
    }
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.drawImage(cv, 0, 0);
    main.restore();
  }
  function drawPieceFills(vis, lvl, satellite, satLand, relPat, bl) {
    clipToLand(vis, lvl);
    ctx.globalAlpha = satellite ? satTint() : 1;
    var byOwner = new Map();
    vis.forEach(function (p) {
      var o = p.owner >= 0 && countries[p.owner] ? p.owner : UNCLAIMED;
      if (!byOwner.has(o)) byOwner.set(o, []);
      byOwner.get(o).push(p);
    });
    byOwner.forEach(function (list, o) {
      ctx.beginPath();
      list.forEach(function (p) { traceFeature(ctx, p.shape.f); });
      if (satLand) punch(function () { list.forEach(function (p) { traceFeature(ctx, p.shape.f); }); });
      if (o >= 0) {
        if (relPat && !satLand) { layerFill(list, fillOf(o), relPat); return; }
        ctx.fillStyle = satLand ? washed(fillOf(o)) : fillOf(o); ctx.fill(); shade(relPat); return;
      }
      ctx.fillStyle = satLand ? washed(pal.unclaimed) : pal.unclaimed; ctx.fill(); shade(relPat);
      var ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = hatch; ctx.fill(); ctx.globalAlpha = ga;
    });
    ctx.globalAlpha = 1;
    drawPieceBands(vis, arcLines[lvl], bl, lvl);
    drawPieceHover(vis);
    var c = currentCountry();
    if (c >= 0 && ui.tool === "select" && !ui.city) {
      ctx.beginPath();
      vis.forEach(function (p) { if (p.owner === c) traceFeature(ctx, p.shape.f); });
      ctx.fillStyle = pal["select-fill"]; ctx.fill();
    }
    ctx.restore();
    if (bl) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = satellite ? 0.45 : 0.6;
      ctx.drawImage(bandCanvas, 0, 0);
      ctx.restore();
    }
  }
  var bandCanvas = document.createElement("canvas"), bandCtx = bandCanvas.getContext("2d");
  function bandLayer() {
    if (bandCanvas.width !== ctx.canvas.width || bandCanvas.height !== ctx.canvas.height) { bandCanvas.width = ctx.canvas.width; bandCanvas.height = ctx.canvas.height; }
    var b = bandCtx;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalAlpha = 1; b.globalCompositeOperation = "source-over";
    b.clearRect(0, 0, bandCanvas.width, bandCanvas.height);
    b.setTransform(ctx.getTransform());
    b.lineJoin = "round"; b.lineCap = "round";
    return b;
  }
  function drawPieceBands(vis, L, bl, lvl) {
    var bw = bandWidth(localScale());
    if (!bw || !bl) return;
    bl.save();
    bl.globalCompositeOperation = "destination-out";
    bl.beginPath(); vis.forEach(function (p) { traceFeature(bl, p.shape.f); }); bl.fill();
    bl.restore();
    bl.save();
    traceLand(bl, vis, lvl);
    bl.clip();
    bl.lineWidth = bw * 2;
    vis.forEach(function (p) {
      var e = pieceEdges(p), o = p.owner;
      if (o >= 0 && countries[o]) {
        bl.save();
        bl.beginPath(); traceFeature(bl, p.shape.f); bl.clip();
        bl.beginPath(); e.borders.forEach(function (b) { traceArc(bl, b); });
        shapeCand(p.shape).forEach(function (u) { coastOf(u).forEach(function (a) { traceArc(bl, L[a]); }); });
        bl.strokeStyle = bandOf(o); bl.stroke();
        bl.restore();
      }
      if (!e.next) {
        e.next = new Map();
        e.rings.forEach(function (r) { r.out.forEach(function (n) { if (n !== SEA && n !== o && n >= 0 && !e.next.has(n)) e.next.set(n, edgeRuns(e, function (x) { return x === n; })); }); });
      }
      if (!e.next.size) return;
      bl.save();
      bl.beginPath(); bl.rect(-10, -10, W + 20, H + 20); traceFeature(bl, p.shape.f); bl.clip("evenodd");
      e.next.forEach(function (runs, n) {
        if (!countries[n]) return;
        bl.beginPath(); runs.forEach(function (b) { traceArc(bl, b); });
        bl.strokeStyle = bandOf(n); bl.stroke();
      });
      bl.restore();
    });
    bl.restore();
  }
  function drawPieceHover(vis) {
    var u = ui.hover, hp = ui.hoverPiece;
    if (u < 0 || drag || stroke || cityDrag || lasso) return;
    var vo = hp ? hp.owner : owner[u], list = [];
    if (ui.tool === "paint") {
      var to = brush();
      if (to === null) return;
      if (ui.whole && vo >= 0) vis.forEach(function (p) { if (p.owner === vo && p.owner !== to) list.push(p); });
      else if (hp && vis.indexOf(hp) >= 0) {
        var ru = regionUnits(u), any = hp.owner !== to;
        for (var i = 0; !any && i < ru.length; i++) if (owner[ru[i]] !== to) any = true;
        if (!any) return;
        ctx.beginPath(); traceFeature(ctx, regionShape(u, levelFor()));
      }
      if (list.length) { ctx.beginPath(); list.forEach(function (p) { traceFeature(ctx, p.shape.f); }); }
      else if (!hp || ui.whole) return;
      ctx.globalAlpha = 0.85; ctx.fillStyle = to === UNCLAIMED ? pal.unclaimed : fillOf(to); ctx.fill();
      if (to === UNCLAIMED) { ctx.fillStyle = hatch; ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.setLineDash([3, 3]); ctx.strokeStyle = pal.select; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
    } else if (ui.tool === "select") {
      if (vo < 0 || vo === ui.country) return;
      vis.forEach(function (p) { if (p.owner === vo) list.push(p); });
      if (!list.length) return;
      ctx.beginPath(); list.forEach(function (p) { traceFeature(ctx, p.shape.f); });
      ctx.fillStyle = pal.hover; ctx.fill();
    }
  }
  function drawPieceLines(vis, lvl, L, satellite) {
    clipToLand(vis, lvl);
    ctx.lineJoin = "round";
    ctx.beginPath();
    vis.forEach(function (p) { var b = pieceEdges(p).borders; for (var i = 0; i < b.length; i++) traceArc(ctx, b[i]); });
    ctx.strokeStyle = pal.border; ctx.lineWidth = satellite ? 1.3 : 1.15; ctx.stroke();
    var c = currentCountry();
    if (c >= 0 && !ui.city && !((ui.tool === "paint" || ui.tool === "draw") && (ui.erase || ui.dispute))) {
      ctx.beginPath();
      vis.forEach(function (p) { var r = pieceSelRuns(p, c); for (var i = 0; i < r.length; i++) traceArc(ctx, r[i]); });
      ctx.strokeStyle = pal.select; ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.restore();
    if (c >= 0 && !ui.city && !((ui.tool === "paint" || ui.tool === "draw") && (ui.erase || ui.dispute))) {
      ctx.strokeStyle = pal.select; ctx.lineWidth = 2.2; ctx.lineJoin = "round";
      vis.forEach(function (p) {
        if (p.owner !== c) return;
        ctx.save();
        ctx.beginPath(); traceFeature(ctx, p.shape.f); ctx.clip();
        ctx.beginPath();
        shapeCand(p.shape).forEach(function (u) { coastOf(u).forEach(function (a) { traceArc(ctx, L[a]); }); });
        ctx.stroke();
        ctx.restore();
      });
    }
  }
  function drawStrokeOverlay(F, satellite) {
    var by = new Map();
    stroke.changes.forEach(function (from, u) {
      var o = owner[u];
      if (o === from) return;
      var k = o >= 0 && countries[o] ? o : UNCLAIMED;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(u);
    });
    ctx.globalAlpha = satellite ? satTint() : 1;
    by.forEach(function (list, o) {
      ctx.beginPath();
      list.forEach(function (u) { traceFeature(ctx, F[u]); });
      if (o >= 0) { ctx.fillStyle = fillOf(o); ctx.fill(); return; }
      ctx.fillStyle = pal.unclaimed; ctx.fill();
      var ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = hatch; ctx.fill(); ctx.globalAlpha = ga;
    });
    ctx.globalAlpha = 1;
  }
  function drawRegionLines(L, uArcs, pArcs, ua, pa) {
    if (ua > 0 && uArcs.length) {
      ctx.beginPath(); traceArcs(ctx, L, uArcs);
      ctx.globalAlpha = ua * 0.7; ctx.setLineDash([1, 3]); ctx.lineCap = "round";
      ctx.strokeStyle = pal.prov; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.setLineDash([]); ctx.lineCap = "butt"; ctx.globalAlpha = 1;
    }
    if (pa > 0 && pArcs.length) {
      ctx.beginPath(); traceArcs(ctx, L, pArcs);
      ctx.globalAlpha = pa; ctx.setLineDash([1.5, 3]); ctx.lineCap = "round";
      ctx.strokeStyle = pal.prov; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.setLineDash([]); ctx.lineCap = "butt"; ctx.globalAlpha = 1;
    }
  }
  function drawLasso() {
    if (!lasso) return;
    ctx.beginPath();
    var started = false;
    for (var i = 0; i < lasso.ll.length; i++) {
      var q = lasso.ll[i];
      if (!q) continue;
      var pt = projectLL(q[0], q[1]);
      if (!pt) continue;
      if (!started) { ctx.moveTo(pt[0], pt[1]); started = true; } else ctx.lineTo(pt[0], pt[1]);
    }
    if (!started) return;
    ctx.closePath();
    var to = brush();
    if (to === null) return;
    ctx.globalAlpha = 0.35; ctx.fillStyle = to === UNCLAIMED ? pal.unclaimed : fillOf(to); ctx.fill(); ctx.globalAlpha = 1;
    ctx.setLineDash([4, 3]); ctx.lineJoin = "round"; ctx.strokeStyle = pal.select; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
  }

  var sat = null, satTried = false;
  function satOn() { return ui.satellite && sat && sat.ready(); }

  var marks = null;
  function mark(name) { if (marks) marks.push([name, performance.now()]); }
  var seaDeep = null, seaLow = null, seaPath = null, seaLoad = null;
  function loadSea() {
    if (seaLoad) return;
    seaLoad = fetchJSON("data/sea.json").then(function (t) {
      if (!t.high || !t.low || !t.high.objects.deep || !t.low.objects.deep) throw new Error("sea does not match");
      var fs = topojson.feature(t.high, t.high.objects.deep).features, path = new Path2D();
      fs.forEach(function (f) {
        var g = f.geometry;
        (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.coordinates).forEach(function (poly) {
          poly.forEach(function (ring) {
            ring.forEach(function (pt, k) { if (k) path.lineTo(pt[0] * D2R, pt[1] * D2R); else path.moveTo(pt[0] * D2R, pt[1] * D2R); });
            if (ring.length) path.lineTo(ring[0][0] * D2R, ring[0][1] * D2R);
          });
        });
      });
      seaDeep = prepare(fs); seaPath = path;
      seaLow = prepare(topojson.feature(t.low, t.low.objects.deep).features);
      scheduleRender();
    }).catch(function (e) { console.warn("sea", e); });
  }
  function drawDeep() {
    if (!seaDeep) return;
    ctx.fillStyle = pal["ocean-deep"];
    if (flat) {
      var k = FB.k;
      for (var s = FB.wrap ? -1 : 0; s <= (FB.wrap ? 1 : 0); s++) {
        ctx.save();
        ctx.transform(k, 0, 0, -k, cx - k * (FB.xc - s * TAU), cy + k * FB.yc);
        ctx.fill(seaPath);
        ctx.restore();
      }
      return;
    }
    var list = localScale() < 900 ? seaLow : seaDeep;
    ctx.beginPath();
    for (var i = 0; i < list.length; i++) if (onScreen(list[i])) traceFeature(ctx, list[i]);
    ctx.fill();
  }
  function renderSat() {
    var o = { flat: flat, dpr: dpr, light: parseFloat(pal["sat-light"]) || 0, sepia: pal.antique ? 0.6 : 0, wash: pal.antique ? WASH : 0, detail: detail.shown && !detail.off, cx: cx, cy: cy };
    if (flat) { o.k = FB.k; o.xc = FB.xc; o.yc = FB.yc; o.wrap = !!FB.wrap; }
    else { o.e = [B.ex, B.ey, B.ez]; o.n = [B.nx, B.ny, B.nz]; o.c = [B.cx, B.cy, B.cz]; o.r = B.r; }
    sat.draw(o);
    if (satShow) satShow.transferFromImageBitmap(satCanvas.transferToImageBitmap());
  }
  var reliefCanvas = document.createElement("canvas"), relief = null, reliefTried = false, RELIEF_RES = 0.5, reliefRes = RELIEF_RES;
  function sizeRelief(res) {
    reliefRes = res;
    reliefCanvas.width = Math.max(1, Math.round(W * dpr * res)); reliefCanvas.height = Math.max(1, Math.round(H * dpr * res));
  }
  var rd = { key: "", rect: null, cache: new Map(), gen: 0, retry: {}, put: new Set(), off: false, failed: 0, ok: 0 };
  var RELIEF_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", RELIEF_MAX_Z = 11;
  function reliefOn() {
    if (!ui.terrain || ui.satellite) return false;
    if (!relief && !reliefTried) {
      reliefTried = true;
      relief = window.UchroniaSat ? window.UchroniaSat(reliefCanvas) : null;
      if (relief) {
        relief.onRestore = function () { rd.key = ""; rd.rect = null; scheduleRender(); };
        relief.load([{ src: "data/relief-4096.webp", size: 4096 }], function () { rd.key = ""; scheduleRender(); });
      }
    }
    return !!relief && relief.ready();
  }
  function renderRelief() {
    var o = { flat: flat, dpr: dpr * reliefRes, light: 0, sepia: 0, detail: !!rd.rect && !rd.off, cx: cx, cy: cy };
    if (flat) { o.k = FB.k; o.xc = FB.xc; o.yc = FB.yc; o.wrap = !!FB.wrap; }
    else { o.e = [B.ex, B.ey, B.ez]; o.n = [B.nx, B.ny, B.nz]; o.c = [B.cx, B.cy, B.cz]; o.r = B.r; }
    relief.draw(o);
  }
  var reliefKey = "", reliefPat = false;
  function reliefFrame() {
    var res = RELIEF_RES;
    // The map texture for the moving globe draws the whole world at its own size, so the terrain is drawn at that size too.
    if (res !== reliefRes || reliefCanvas.width !== Math.max(1, Math.round(W * dpr * res)) || reliefCanvas.height !== Math.max(1, Math.round(H * dpr * res))) sizeRelief(res);
    var key = [flat ? 1 : 0, view.lon, view.lat, view.zoom, W, H, dpr, reliefRes, rd.gen, rd.put.size, rd.rect ? 1 : 0].join();
    if (key !== reliefKey || !reliefPat) { renderRelief(); reliefPat = true; reliefKey = key; }
    return reliefPat;
  }
  function shade(on) {
    if (!on) return;
    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = pal.antique ? 0.72 : 0.6;
    ctx.drawImage(reliefCanvas, 0, 0, W, H);
    ctx.restore();
  }
  function maybeRelief() {
    if (rd.off || !relief || !ui.terrain || ui.satellite || !relief.ready()) return;
    var key = [flat ? 1 : 0, view.lon.toFixed(3), view.lat.toFixed(3), view.zoom.toFixed(4), W, H].join();
    if (key === rd.key) return;
    rd.key = key;
    var want = detailWanted(relief, RELIEF_MAX_Z);
    if (!want || want.z < 6) {
      if (rd.rect) { rd.rect = null; relief.endDetail(); scheduleRender(); }
      return;
    }
    var r = rd.rect;
    if (!r || r.z !== want.z || r.x0 !== want.x0 || r.y0 !== want.y0 || r.nx !== want.nx || r.ny !== want.ny) {
      if (!relief.beginDetail(want)) { rd.off = true; return; }
      rd.rect = want; rd.gen++; rd.put = new Set();
    }
    var n = 1 << want.z, any = false;
    for (var j = 0; j < want.ny; j++) for (var i = 0; i < want.nx; i++) {
      var x = (want.x0 + i) % n, y = want.y0 + j, k = want.z + "/" + x + "/" + y;
      if (rd.put.has(k)) continue;
      var t = rd.cache.get(k);
      if (t && t.canvas) { if (relief.putTile(t.canvas, i, j)) { rd.put.add(k); any = true; } continue; }
      if (!t) reliefTile(want.z, x, y, k);
    }
    if (rd.cache.size > 200) { var it = rd.cache.keys(); while (rd.cache.size > 160) { var nk = it.next(); if (nk.done) break; if (!rd.put.has(nk.value)) rd.cache.delete(nk.value); else break; } }
    if (any) scheduleRender();
  }
  function reliefTile(z, x, y, key) {
    var t = { canvas: null }, img = new Image();
    rd.cache.set(key, t);
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = function () {
      try { t.canvas = hillshade(img, z, y); } catch (e) { console.warn("terrain tile", e); rd.off = true; return; }
      rd.ok++;
      if (!rd.rect || rd.rect.z !== z || rd.put.has(key)) return;
      var r = rd.rect, n = 1 << z, i = ((x - r.x0) % n + n) % n, j = y - r.y0;
      if (i < r.nx && j >= 0 && j < r.ny && relief.putTile(t.canvas, i, j)) { rd.put.add(key); scheduleRender(); }
    };
    img.onerror = function () {
      rd.cache.delete(key); rd.failed++;
      if (!rd.ok && rd.failed > 6) { rd.off = true; relief.endDetail(); rd.rect = null; scheduleRender(); return; }
      var tries = (rd.retry[key] || 0) + 1;
      rd.retry[key] = tries;
      if (tries <= 2) setTimeout(function () { rd.key = ""; scheduleRender(); }, 1500 * tries);
    };
    img.src = RELIEF_URL.replace("{z}", z).replace("{x}", x).replace("{y}", y);
  }
  function hillshade(img, z, y) {
    var N = 256, c = document.createElement("canvas");
    c.width = c.height = N;
    var g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    var src = g.getImageData(0, 0, N, N), d = src.data, e = new Float32Array(N * N);
    for (var i = 0; i < N * N; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    var lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / (1 << z))));
    var cell = 40075016 * Math.cos(lat) / (N << z), ex = z <= 6 ? 6 : z <= 8 ? 4 : z <= 10 ? 3 : 2.4;
    var lights = [[-0.7071, 0.7071, 0.6], [0, 1, 0.2], [-1, 0, 0.2]], alt = Math.SQRT1_2;
    for (var row = 0; row < N; row++) for (var col = 0; col < N; col++) {
      var k = row * N + col, h = e[k];
      var l = e[row * N + Math.max(0, col - 1)], r = e[row * N + Math.min(N - 1, col + 1)];
      var u = e[Math.max(0, row - 1) * N + col], dn = e[Math.min(N - 1, row + 1) * N + col];
      var gx = (r - l) / (2 * cell) * ex, gy = (u - dn) / (2 * cell) * ex;
      var nz = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * nz, ny = -gy * nz, v = 0;
      for (var q = 0; q < 3; q++) v += lights[q][2] * ((nx * lights[q][0] + ny * lights[q][1]) * alt + nz * alt - alt);
      var o = Math.round(128 + 127 * Math.tanh(4.2 * v * (v > 0 ? 1.6 : 1)));
      d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = o;
      d[k * 4 + 3] = h > 0 ? 255 : 0;
    }
    g.putImageData(src, 0, 0);
    return c;
  }
  function render() {
    try { draw(); }
    catch (e) { canvas.width = canvas.width; console.error(e); }
  }
  function draw() {
    if (!feats) return;
    mark("start");
    setupFrame();
    anchorStripes(texPass);
    freshGroups();
    if (arcsDirty) rebuildArcs();
    if (fastGlobe()) { drawFast(); return; }
    var lvl = levelFor(), F = feats[lvl], L = arcLines[lvl], S = localScale();
    var satellite = satOn(), satSea = satellite && !pal.antique, satLand = satellite && pal.antique;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);
    if (satView.hidden === satellite) satView.hidden = !satellite;
    if (satellite) renderSat();
    var relPat = !satellite && reliefOn() ? reliefFrame() : null;

    if (flat) {
      if (!satSea) { ctx.beginPath(); traceOutline(ctx); ctx.fillStyle = pal.ocean; ctx.fill(); }
      ctx.save();
      ctx.beginPath(); traceOutline(ctx); ctx.clip();
      if (!satSea) {
        if (pal.antique) drawDeep();
        if (ui.gridLabels) {
          ctx.beginPath(); traceArcs(ctx, graticule, graticuleIdx);
          ctx.strokeStyle = pal.grat; ctx.lineWidth = 0.6; ctx.stroke();
        }
        if (pal.antique) drawWaterLines(L, S);
      }
    } else {
      var r = B.r;
      if (r * 1.07 < Math.hypot(W, H)) {
        var glow = ctx.createRadialGradient(cx, cy, r, cx, cy, r * 1.07);
        glow.addColorStop(0, pal.glow); glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.07, 0, TAU); ctx.arc(cx, cy, r, 0, TAU, true); ctx.fill();
      }
      if (!satSea) {
        ctx.fillStyle = pal.ocean;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
        if (pal.antique) drawDeep();
        if (ui.gridLabels) {
          ctx.beginPath(); traceArcs(ctx, graticule, graticuleIdx);
          ctx.strokeStyle = pal.grat; ctx.lineWidth = 0.6; ctx.stroke();
        }
        if (pal.antique) {
          ctx.save();
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
          drawWaterLines(L, S);
          ctx.restore();
        }
      }
    }

    mark("sea");
    var vis = visiblePieces(), cutFills = vis && satellite;
    if (cutFills) clipOutPieces(vis);
    ctx.globalAlpha = satellite ? satTint() : 1;
    var bandW = bandWidth(S), bl = vis && bandW ? bandLayer() : null;
    if (satLand) {
      groups.forEach(function (gr) { punch(function () { for (var i = 0; i < gr.countries.length; i++) traceFeature(ctx, shapeOf(gr.countries[i], lvl)); }); });
      if (unclaimedUnits.length) punch(function () { traceFeature(ctx, shapeOf(UNCLAIMED, lvl)); });
    }
    for (var g = 0; g < groups.length; g++) {
      var list = groups[g].countries;
      ctx.beginPath();
      for (var i = 0; i < list.length; i++) traceFeature(ctx, shapeOf(list[i], lvl));
      ctx.fillStyle = satLand ? washed(groups[g].fill) : groups[g].fill; ctx.fill();
      shade(relPat);
      if (bl && groups[g].band) {
        bl.save();
        bl.beginPath(); for (i = 0; i < list.length; i++) traceFeature(bl, shapeOf(list[i], lvl)); bl.clip();
        bl.beginPath(); traceArcs(bl, L, bandArcsOf(g));
        bl.strokeStyle = groups[g].band; bl.lineWidth = bandW * 2; bl.stroke();
        bl.restore();
      } else if (bandW && groups[g].band) {
        ctx.save(); ctx.clip();
        ctx.beginPath(); traceArcs(ctx, L, bandArcsOf(g));
        ctx.globalAlpha = satellite ? 0.45 : 0.6;
        ctx.strokeStyle = groups[g].band; ctx.lineWidth = bandW * 2; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
        ctx.restore();
      }
    }
    if (unclaimedUnits.length) {
      ctx.beginPath(); traceFeature(ctx, shapeOf(UNCLAIMED, lvl));
      ctx.fillStyle = satLand ? washed(pal.unclaimed) : pal.unclaimed; ctx.fill();
      shade(relPat);
      ctx.globalAlpha = 1;
      ctx.fillStyle = hatch; ctx.fill();
    }
    ctx.globalAlpha = 1;
    mark("fills");

    if (stroke && !stroke.merged && !texPass) drawStrokeOverlay(F, satellite);
    if (!texPass) { drawHover(F, lvl); drawSelectionFill(F, lvl); }
    mark("overlays");

    if (vis) { if (cutFills) ctx.restore(); drawPieceFills(vis, lvl, satellite, satLand, relPat, bl); }
    drawRivers(S);
    drawLakes(S, satellite);
    var ua = clamp01((S - 700) / 500), pa = provAlpha(S);
    if (vis) clipOutPieces(vis);
    drawRegionLines(L, unitArcs, provArcs, ua, pa);
    if (vis) ctx.restore();
    if (vis && (ua > 0 || pa > 0)) {
      var byTier = new Map();
      vis.forEach(function (p) { var h = (tierOn(p.owner, 1) ? 1 : 0) | (tierOn(p.owner, 2) ? 2 : 0); if (!byTier.has(h)) byTier.set(h, []); byTier.get(h).push(p); });
      byTier.forEach(function (list, h) {
        if (!h) return;
        ctx.save();
        ctx.beginPath(); list.forEach(function (p) { traceFeature(ctx, p.shape.f); }); ctx.clip();
        drawRegionLines(L, h & 2 ? allUnitArcs : [], h & 1 ? allProvArcs : [], ua, pa);
        ctx.restore();
      });
    }
    mark("provlines");
    ctx.lineJoin = "round";
    ctx.beginPath(); traceArcs(ctx, L, coastArcs);
    ctx.globalAlpha = satellite ? 0.55 : 1;
    ctx.strokeStyle = pal.border; ctx.lineWidth = 0.75; ctx.stroke();
    ctx.globalAlpha = 1;
    if (vis) clipOutPieces(vis);
    ctx.beginPath(); traceArcs(ctx, L, borderArcs);
    ctx.strokeStyle = pal.border; ctx.lineWidth = satellite ? 1.3 : 1.15; ctx.stroke();
    if (!texPass) drawSelectionLine(L);
    if (vis) { ctx.restore(); drawPieceLines(vis, lvl, L, satellite); }
    if (texPass) { if (flat) ctx.restore(); ctx.restore(); return; }
    drawLasso();
    if (pal.antique) drawAging(S);

    if (flat) {
      ctx.restore();
      ctx.beginPath(); traceOutline(ctx, 0);
      ctx.strokeStyle = pal.limb; ctx.lineWidth = 1; ctx.stroke();
      if (pal.antique) { ctx.beginPath(); traceOutline(ctx, 5); ctx.lineWidth = 2.4; ctx.stroke(); }
    } else {
      ctx.beginPath(); ctx.arc(cx, cy, B.r, 0, TAU);
      ctx.strokeStyle = pal.limb; ctx.lineWidth = pal.antique ? 1.6 : 1; ctx.stroke();
      if (pal.antique) { ctx.beginPath(); ctx.arc(cx, cy, B.r + 5, 0, TAU); ctx.lineWidth = 0.8; ctx.stroke(); }
    }

    mark("borders");
    var placed = fixedBoxes();
    drawLabels(placed);
    drawSeaLabels(placed, S);
    drawLakeLabels(placed, S);
    mark("labels");
    var cityShown = drawCities(placed);
    drawRiverLabels(placed, S);
    drawGridLabels(placed, satSea);
    drawTowns(placed, S, cityDot(S));
    paintCities(cityShown, cityDot(S));
    mark("cities");
    drawScale();
    ctx.restore();
  }
  function niceStep(raw) {
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    return 5 * p <= raw ? 5 * p : 2 * p <= raw ? 2 * p : p;
  }
  var rivers = null, riverDetail = null, riverDetailLoad = null, RIVERS_FROM = 1.3, RIVERS_FULL = 2.4, RIVER_DETAIL_S = 1300;
  function riverSet(t) {
    if (!t.objects || !t.objects.rivers) throw new Error("rivers do not match");
    var byRank = [], named = new Map();
    topojson.feature(t, t.objects.rivers).features.forEach(function (f) {
      var g = f.geometry, pr = f.properties || {}, r = pr.r;
      if (!g || !(r >= 1)) return;
      (g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []).forEach(function (line) {
        if (line.length < 2) return;
        var L = prepareArc(line);
        (byRank[r] = byRank[r] || []).push(L);
        if (!pr.n) return;
        if (!named.has(pr.n)) named.set(pr.n, { name: PN("river", pr.n, pr.n), r: r, lines: [] });
        var e = named.get(pr.n);
        e.lines.push(L); e.r = Math.min(e.r, r);
      });
    });
    return { byRank: byRank, names: Array.from(named.values()).sort(function (a, b) { return a.r - b.r; }) };
  }
  var riversDone = false;
  function loadRivers() {
    fetchJSON("data/rivers.json").then(function (t) { rivers = riverSet(t); riversDone = true; scheduleRender(); })
      .catch(function (e) { riversDone = true; console.warn("rivers", e); });
  }
  function riverSetFor(S) {
    if (S >= RIVER_DETAIL_S && ui.rivers) {
      if (!riverDetailLoad) riverDetailLoad = fetchJSON("data/rivers-detail.json").then(function (t) { riverDetail = riverSet(t); scheduleRender(); })
        .catch(function (e) { console.warn("river detail", e); });
      if (riverDetail) return riverDetail;
    }
    return rivers;
  }
  function onScreen(L) {
    var p = projectVec(L.cx, L.cy, L.cz, 0, 0);
    if (!p) return true;
    var r = 2 * B.r * Math.sin(Math.min(Math.PI, L.radius) / 2) + 2;
    return p[0] + r > 0 && p[0] - r < W && p[1] + r > 0 && p[1] - r < H;
  }
  function riverRank(S) { return S < 300 ? 2 : S < 520 ? 3 : S < 800 ? 4 : S < 1300 ? 5 : S < 2400 ? 6 : S < 4500 ? 7 : S < 8000 ? 8 : 9; }
  function riverFade() { return clamp01(((texPass ? texZoom : view.zoom) - RIVERS_FROM) / (RIVERS_FULL - RIVERS_FROM)); }
  function drawRivers(S) {
    var fade = riverFade(), set = riverSetFor(S);
    if (!set || !ui.rivers || fade <= 0) return;
    var byRank = set.byRank, top = Math.min(byRank.length - 1, riverRank(S)), w = Math.max(0.6, Math.min(1.5, S / 700));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = pal.river; ctx.lineJoin = "round"; ctx.lineCap = "round";
    for (var r = 1; r <= top; r++) {
      var list = byRank[r];
      if (!list) continue;
      ctx.beginPath();
      for (var i = 0; i < list.length; i++) if (flat || onScreen(list[i])) traceArc(ctx, list[i]);
      ctx.lineWidth = w * (r <= 2 ? 1.35 : r <= 4 ? 1.1 : r <= 6 ? 0.85 : 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
  var glyphSizes = new Map();
  function charWidth(font, ch) {
    var k = font + "|" + ch, w = glyphSizes.get(k);
    if (w == null) { ctx.font = font; w = ctx.measureText(ch).width; glyphSizes.set(k, w); }
    return w;
  }
  function riverLabelRank(S) { return S < 650 ? 0 : S < 1100 ? 2 : S < 2000 ? 4 : S < 3800 ? 6 : S < 7000 ? 7 : 9; }
  function lineKm(L) {
    if (L.km) return L.km;
    var km = new Float64Array(L.n);
    for (var k = 1; k < L.n; k++) {
      var d = L.x[k] * L.x[k - 1] + L.y[k] * L.y[k - 1] + L.z[k] * L.z[k - 1];
      km[k] = km[k - 1] + Math.acos(Math.max(-1, Math.min(1, d))) * R_KM;
    }
    return (L.km = km);
  }
  function leafLines(lines, out) {
    lines.forEach(function (L) { if (L.parts) leafLines(L.parts, out); else out.push(L); });
    return out;
  }
  function riverSpan(L, a, b, box) {
    var km = L.km, lo = 0, hi = L.n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (km[mid] <= a) lo = mid; else hi = mid; }
    var pts = [], kms = [];
    if (flat) flatArrays(L);
    for (var k = lo; k < L.n; k++) {
      var p = projectVec(L.x[k], L.y[k], L.z[k], flat ? L.L[k] : 0, flat ? L.P[k] : 0);
      if (!p || (!flat && p[2] <= 0.05) || p[0] < box[0] || p[0] > box[2] || p[1] < box[1] || p[1] > box[3]) return null;
      if (pts.length && Math.abs(p[0] - pts[pts.length - 1][0]) > W / 2) return null;
      pts.push([p[0], p[1]]); kms.push(km[k]);
      if (km[k] >= b) break;
    }
    if (pts.length < 2 || kms[kms.length - 1] < b || kms[0] > a) return null;
    return smoothRun(pts, kms);
  }
  function smoothRun(pts, kms) {
    var step = 2, res = [pts[0]], rk = [kms[0]];
    for (var k = 1; k < pts.length; k++) {
      var d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]), m = Math.max(1, Math.ceil(d / step));
      for (var j = 1; j <= m; j++) {
        var t = j / m;
        res.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]);
        rk.push(kms[k - 1] + (kms[k] - kms[k - 1]) * t);
      }
    }
    var w = 7, out = [], cum = [0];
    for (k = 0; k < res.length; k++) {
      var sx = 0, sy = 0, c = 0;
      for (j = Math.max(0, k - w); j <= Math.min(res.length - 1, k + w); j++) { sx += res[j][0]; sy += res[j][1]; c++; }
      out.push([sx / c, sy / c]);
      if (k) cum.push(cum[k - 1] + Math.hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]));
    }
    return { pts: out, cum: cum, km: rk, len: cum[cum.length - 1] };
  }
  function runPx(run, km) {
    var lo = 0, hi = run.km.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (run.km[mid] <= km) lo = mid; else hi = mid; }
    var t = run.km[hi] > run.km[lo] ? (km - run.km[lo]) / (run.km[hi] - run.km[lo]) : 0;
    return run.cum[lo] + (run.cum[hi] - run.cum[lo]) * Math.max(0, Math.min(1, t));
  }
  function pointAt(run, s) {
    var cum = run.cum, pts = run.pts, lo = 0, hi = cum.length - 1;
    s = Math.max(0, Math.min(run.len, s));
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
    var seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg;
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
  }
  function glyphsAt(run, s0, ws, sp, tw, f) {
    if (s0 < 0 || s0 + tw > run.len) return null;
    var a = pointAt(run, s0), b = pointAt(run, s0 + tw), back = b[0] < a[0];
    var glyphs = [], turn = 0, d = 0, prev = null;
    for (var j = 0; j < ws.length; j++) {
      var mid = d + ws[j] / 2, s = back ? s0 + tw - mid : s0 + mid;
      var p = pointAt(run, s), q1 = pointAt(run, s - f * 0.7), q2 = pointAt(run, s + f * 0.7);
      var ang = Math.atan2(q2[1] - q1[1], q2[0] - q1[0]) + (back ? Math.PI : 0);
      if (prev !== null) {
        var da = Math.abs(ang - prev); da = Math.min(da, TAU - da);
        if (da > 0.6) return null;
        turn += da;
      }
      prev = ang;
      glyphs.push([p[0] + Math.sin(ang) * f * 0.8, p[1] - Math.cos(ang) * f * 0.8, ang]);
      d += ws[j] + sp;
    }
    return turn < 1.6 ? { glyphs: glyphs, turn: turn } : null;
  }
  var riverPick = new Map();
  function glyphBox(glyphs, f) {
    var gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    glyphs.forEach(function (g) { gx0 = Math.min(gx0, g[0]); gy0 = Math.min(gy0, g[1]); gx1 = Math.max(gx1, g[0]); gy1 = Math.max(gy1, g[1]); });
    return mkBox((gx0 + gx1) / 2, (gy0 + gy1) / 2, (gx1 - gx0) / 2 + f * 0.6, (gy1 - gy0) / 2 + f * 0.6, 0);
  }
  function riverSpot(rv, set, ws, sp, tw, f, box, kmPx, placed) {
    var leaves = rv.leaves || (rv.leaves = leafLines(rv.lines, [])), textKm = tw / kmPx, half = textKm * 0.7, step = textKm * 0.5;
    var key = rv.name, was = riverPick.get(key);
    function at(li, c) {
      var L = leaves[li];
      if (!L) return null;
      lineKm(L);
      if (c + half > L.km[L.n - 1]) return null;
      var run = riverSpan(L, c - half, c + half, box);
      if (!run) return null;
      var g = glyphsAt(run, runPx(run, c) - tw / 2, ws, sp, tw, f);
      if (!g) return null;
      g.box = glyphBox(g.glyphs, f);
      if (collides(placed, g.box)) return null;
      g.li = li; g.ckm = c; g.c = pointAt(run, runPx(run, c));
      return g;
    }
    if (was && was.set !== set && was.v) {
      var moved = nearestOn(leaves, was.v);
      if (moved) { was = { set: set, li: moved.li, ckm: moved.ckm, step: was.step, v: was.v }; riverPick.set(key, was); }
    }
    if (interacting) return was && was.set === set ? at(was.li, was.ckm) : null;
    if (was && was.set === set && was.step > step * 0.8 && was.step < step * 1.25) {
      var keep = at(was.li, was.ckm);
      if (keep) return keep;
    }
    var best = null, mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, diag = Math.hypot(box[2] - box[0], box[3] - box[1]);
    for (var li = 0; li < leaves.length; li++) {
      var L = leaves[li];
      if (!flat && !onScreen(L)) continue;
      lineKm(L);
      var count = Math.floor(L.km[L.n - 1] / step);
      for (var m = 0; m < count; m++) {
        var g = at(li, (m + 0.5) * step);
        if (!g) continue;
        g.score = g.turn + Math.hypot(g.c[0] - mx, g.c[1] - my) / diag;
        if (!best || g.score < best.score) best = g;
      }
    }
    if (best) riverPick.set(key, { set: set, li: best.li, ckm: best.ckm, step: step, v: vecAt(leaves[best.li], best.ckm) });
    return best;
  }
  function vecAt(L, km) {
    var k = 0;
    while (k < L.n - 2 && L.km[k + 1] < km) k++;
    var t = L.km[k + 1] > L.km[k] ? Math.max(0, Math.min(1, (km - L.km[k]) / (L.km[k + 1] - L.km[k]))) : 0;
    return [L.x[k] + (L.x[k + 1] - L.x[k]) * t, L.y[k] + (L.y[k + 1] - L.y[k]) * t, L.z[k] + (L.z[k + 1] - L.z[k]) * t];
  }
  function nearestOn(leaves, v) {
    var best = null, bestDot = -2;
    for (var li = 0; li < leaves.length; li++) {
      var L = leaves[li];
      lineKm(L);
      for (var k = 0; k < L.n; k++) {
        var d = L.x[k] * v[0] + L.y[k] * v[1] + L.z[k] * v[2];
        if (d > bestDot) { bestDot = d; best = { li: li, ckm: L.km[k] }; }
      }
    }
    return best;
  }
  function drawRiverLabels(placed, S) {
    var set = riverSetFor(S), top = riverLabelRank(S);
    if (!set || !ui.rivers || !ui.waterNames || !top || riverFade() < 0.6) return;
    var f = pal.antique ? 11.5 : 10.5, font = (pal.antique ? "italic 400 " : "italic 500 ") + f + "px " + (pal.antique ? SERIF : FONT);
    var box = [freeL + 4, freeT + 4, freeR - 4, freeB - 4], shown = 0, kmPx = (flat ? FB.k : S) / R_KM;
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 3;
    for (var i = 0; i < set.names.length && shown < 40; i++) {
      var rv = set.names[i];
      if (rv.r > top) break;
      var chars = Array.from(rv.name), sp = f * 0.06, ws = [], tw = 0;
      for (var j = 0; j < chars.length; j++) { ws.push(charWidth(font, chars[j])); tw += ws[j] + (j ? sp : 0); }
      var spot = riverSpot(rv, set, ws, sp, tw, f, box, kmPx, placed);
      if (!spot) continue;
      var glyphs = spot.glyphs;
      placed.push(spot.box);
      shown++;
      ctx.font = font; ctx.strokeStyle = pal["label-halo"]; ctx.fillStyle = pal["river-label"];
      for (j = 0; j < glyphs.length; j++) {
        if (chars[j] === " ") continue;
        ctx.save();
        ctx.translate(glyphs[j][0], glyphs[j][1]); ctx.rotate(glyphs[j][2]);
        ctx.strokeText(chars[j], 0, 0); ctx.fillText(chars[j], 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function degrees(v, ns) {
    if (!v) return "0°";
    if (!ns && Math.abs(v) === 180) return "180°";
    return Math.abs(v) + "°" + (ns ? (v > 0 ? "N" : "S") : (v > 0 ? "E" : "W"));
  }
  var gridShown = [];
  function drawGridLabels(placed, satellite) {
    gridShown = [];
    if (!ui.gridLabels || satellite) return;
    var x0 = freeL + 6, x1 = freeR - 6, y0 = freeT + 6, y1 = freeB - 6, items = [], v, p, best, dist;
    if (flat) {
      var k = FB.k, left = FB.wrap ? x0 : Math.max(x0, cx - k * (Math.PI + FB.xc)), right = FB.wrap ? x1 : Math.min(x1, cx + k * (Math.PI - FB.xc));
      var top = Math.max(y0, cy + k * (FB.yc - HALF_PI)), bottom = Math.min(y1, cy + k * (FB.yc + HALF_PI));
      var st = k * 10 * D2R < 46 ? 20 : 10;
      for (v = -Math.floor(80 / st) * st; v <= 80; v += st) {
        var y = cy - k * (v * D2R - FB.yc);
        if (y > top + 16 && y < bottom - 8) items.push([degrees(v, true), left + 3, y, true]);
      }
      for (v = -Math.floor(170 / st) * st; v < 180; v += st) {
        var x = cx + k * (FB.wrap ? wrapPi(v * D2R - FB.xc) : v * D2R - FB.xc);
        if (x > left + 16 && x < right - 16) items.push([degrees(v, false), x, top + 8, false]);
      }
    } else if (B.r > Math.hypot(Math.max(cx - x0, x1 - cx), Math.max(cy - y0, y1 - cy))) {
      edgeCrossings(items, x0 + 2, y0 + 16, x0 + 2, y1 - 8, 1, true, x0 + 3);
      edgeCrossings(items, x0 + 16, y0 + 2, x1 - 16, y0 + 2, 0, false, y0 + 8);
    } else {
      var xT = cx - 0.5 * Math.min(B.r, cx - x0), yT = cy + (view.lat >= 0 ? 0.5 : -0.5) * Math.min(B.r, view.lat >= 0 ? y1 - cy : cy - y0);
      var lat0 = Math.max(-80, Math.min(80, view.lat)), lon = null, lat = null;
      best = Infinity;
      for (v = -180; v < 180; v += 10) {
        p = projectLL(v, lat0);
        if (p && p[2] > 0.3 && p[0] > x0 + 40 && p[0] < x1 - 40 && (dist = Math.abs(p[0] - xT)) < best) { best = dist; lon = v; }
      }
      best = Infinity;
      for (v = -80; v <= 80; v += 10) {
        p = projectLL(view.lon, v);
        if (p && p[2] > 0.3 && p[1] > y0 + 20 && p[1] < y1 - 20 && (dist = Math.abs(p[1] - yT)) < best) { best = dist; lat = v; }
      }
      if (lon !== null) for (v = -80; v <= 80; v += 10) { p = projectLL(lon, v); if (p && p[2] > 0.3) items.push([degrees(v, true), p[0], p[1], false]); }
      if (lat !== null) for (v = -180; v < 180; v += 10) { p = projectLL(v, lat); if (p && p[2] > 0.3) items.push([degrees(v, false), p[0], p[1], false]); }
    }
    if (!items.length) return;
    var small = localScale() < 260;
    ctx.save();
    ctx.font = pal.antique ? "italic 400 " + (small ? 10 : 11.5) + "px " + SERIF : "500 " + (small ? 9.5 : 10.5) + "px " + FONT;
    ctx.textBaseline = "middle"; ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = 3;
    ctx.strokeStyle = pal["label-halo"]; ctx.fillStyle = pal["grid-label"];
    for (var i = 0; i < items.length; i++) {
      var it = items[i], w = ctx.measureText(it[0]).width, mx = it[3] ? it[1] + w / 2 : it[1];
      if (mx - w / 2 < x0 || mx + w / 2 > x1 || it[2] < y0 + 4 || it[2] > y1 - 4) continue;
      var box = mkBox(mx, it[2], w / 2 + 2, 7, 0);
      if (collides(placed, box)) continue;
      placed.push(box);
      gridShown.push(it[0]);
      ctx.strokeText(it[0], mx, it[2]);
      ctx.fillText(it[0], mx, it[2]);
    }
    ctx.restore();
  }
  function edgeCrossings(items, ax, ay, bx, by, axis, ns, at) {
    var n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4), prev = null;
    for (var s = 0; s <= n; s++) {
      var t = s / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, ll = lonLatAt(x, y);
      if (ll && prev) {
        var a = prev[0][axis], b = ll[axis];
        if (!ns && Math.abs(b - a) > 180) b += b < a ? 360 : -360;
        var m = Math.ceil(Math.min(a, b) / 10) * 10;
        if (m <= Math.max(a, b) && a !== b) {
          var f = (m - a) / (b - a), px = prev[1] + (x - prev[1]) * f, py = prev[2] + (y - prev[2]) * f;
          items.push([degrees(ns ? m : ((m + 540) % 360) - 180, ns), ns ? at : px, ns ? py : at, ns]);
        }
      }
      prev = ll ? [ll, x, y] : null;
    }
  }
  function scaleRows() {
    if (!ui.scaleBar) return null;
    var perKm = flat ? FB.k / (R_KM * Math.max(0.05, Math.cos(FB.yc))) : localScale() / R_KM;
    if (!(perKm > 0) || !isFinite(perKm)) return null;
    var km = niceStep(120 / perKm), mi = niceStep(120 / (perKm * 1.609344));
    return [[km * perKm, T(pal.antique ? "{n} kilometres" : "{n} km", { n: km.toLocaleString() })], [mi * perKm * 1.609344, T(pal.antique ? "{n} miles" : "{n} mi", { n: mi.toLocaleString() })]];
  }
  function scaleFont() { return pal.antique ? "italic 400 12.5px " + SERIF : "500 11px " + FONT; }
  var controlsEl = document.querySelector(".uc-controls");
  function fixedBoxes() {
    var out = [], rows = scaleRows();
    if (rows) {
      ctx.save();
      ctx.font = scaleFont();
      var span = 0;
      for (var i = 0; i < 2; i++) span = Math.max(span, rows[i][0] + 7 + ctx.measureText(rows[i][1]).width);
      ctx.restore();
      out.push(Object.assign(mkBox(scaleL + span / 2, scaleB - 8.5, span / 2 + 6, 16, 0), { ui: true }));
    }
    var els = [controlsEl];
    els.forEach(function (el) {
      var r = el && el.getBoundingClientRect();
      if (r && r.width && r.height) out.push(Object.assign(mkBox(r.left + r.width / 2, r.top + r.height / 2, r.width / 2 + 4, r.height / 2 + 4, 0), { ui: true }));
    });
    return out;
  }
  function drawScale() {
    var rows = scaleRows();
    if (!rows) return;
    ctx.save();
    ctx.font = scaleFont();
    ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.lineJoin = "round";
    for (var i = 0; i < 2; i++) {
      var len = rows[i][0], x = scaleL, y = scaleB - (1 - i) * 17;
      if (pal.antique) {
        ctx.fillStyle = pal["label-halo"]; ctx.fillRect(x - 2, y - 4.5, len + 4, 9);
        for (var k = 0; k < 4; k++) {
          ctx.fillStyle = k % 2 ? pal.unclaimed : pal.label;
          ctx.fillRect(x + k * len / 4, y - 2.5, len / 4, 5);
        }
        ctx.strokeStyle = pal.label; ctx.lineWidth = 0.8; ctx.strokeRect(x, y - 2.5, len, 5);
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y + 3.5); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.moveTo(x + len, y - 3.5); ctx.lineTo(x + len, y + 3.5);
        ctx.strokeStyle = pal["label-halo"]; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = pal.label; ctx.lineWidth = 1.3; ctx.stroke();
      }
      ctx.strokeStyle = pal["label-halo"]; ctx.lineWidth = 3;
      ctx.strokeText(rows[i][1], x + len + 7, y);
      ctx.fillStyle = pal.label; ctx.fillText(rows[i][1], x + len + 7, y);
    }
    ctx.restore();
  }

  var aging = null;
  function makeAging() {
    var out = { seams: [] };
    for (var g = 0; g < 12; g++) {
      var l0 = -180 + g * 30, line = [];
      for (var la = -70; la <= 70; la += 2) line.push([l0, la]);
      out.seams.push(prepareLine(line));
    }
    [70, -70].forEach(function (cap) {
      var ring = [];
      for (var lo = -180; lo <= 180; lo += 3) ring.push([lo, cap]);
      out.seams.push(prepareLine(ring));
    });
    return out;
  }
  function drawAging(S) {
    if (!aging) aging = makeAging();
    var A = aging, globe = !flat;
    var seams = clamp01((6000 - S) / 3500);
    ctx.save();
    if (globe) { ctx.beginPath(); ctx.arc(cx, cy, B.r, 0, TAU); ctx.clip(); }
    ctx.globalCompositeOperation = "multiply";
    if (!globe) drawSheet();
    if (globe && seams > 0 && ui.gridLabels) {
      ctx.beginPath(); traceArcs(ctx, A.seams, A.seams.map(function (x, j) { return j; }));
      ctx.strokeStyle = "rgba(96,64,30," + (0.22 * seams) + ")"; ctx.lineWidth = 0.7; ctx.stroke();
    }
    if (globe) {
      var vg = ctx.createRadialGradient(cx - B.r * 0.22, cy - B.r * 0.26, B.r * 0.15, cx, cy, B.r * 1.02);
      vg.addColorStop(0, "rgba(255,255,255,0)"); vg.addColorStop(0.62, "rgba(214,176,112,0.12)"); vg.addColorStop(1, "rgba(150,104,48,0.38)");
      ctx.fillStyle = vg;
      ctx.beginPath(); ctx.arc(cx, cy, B.r, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = "screen";
      var hl = ctx.createRadialGradient(cx - B.r * 0.38, cy - B.r * 0.42, 0, cx - B.r * 0.38, cy - B.r * 0.42, B.r * 0.55);
      hl.addColorStop(0, "rgba(255,248,226,0.2)"); hl.addColorStop(1, "rgba(255,248,226,0)");
      ctx.fillStyle = hl;
      ctx.beginPath(); ctx.arc(cx, cy, B.r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawSheet() {
    var k = FB.k, y0 = cy + k * FB.yc, top = y0 - k * HALF_PI, h = k * Math.PI, e = h * 0.07;
    [[top, top + e, top], [top + h, top + h - e, top + h - e]].forEach(function (d) {
      var gy = ctx.createLinearGradient(0, d[0], 0, d[1]);
      gy.addColorStop(0, "rgba(140,94,40,0.26)"); gy.addColorStop(1, "rgba(140,94,40,0)");
      ctx.fillStyle = gy; ctx.fillRect(0, d[2], W, e);
    });
  }

  function provAlpha(S) {
    var from = ui.tool === "paint" ? 330 : 650, span = 450;
    return clamp01((S - from) / span);
  }

  function brush() {
    if (ui.tool !== "paint" && ui.tool !== "draw") return null;
    if (ui.erase) return UNCLAIMED;
    if (ui.dispute) {
      var cl = liveClaims();
      if (cl.length < 2) return null;
      var d = findDispute(cl);
      return d >= 0 ? d : NEW_DISPUTE;
    }
    return ui.country >= 0 && countries[ui.country] && countries[ui.country].alive ? ui.country : null;
  }
  function fineAt(u) {
    var o = owner[u], l = o >= 0 && countries[o] ? countries[o].lines || 0 : 0;
    if (l & 2) return false;
    return ui.fine || (fineData && !!(l & 8));
  }
  function regionUnits(u) {
    if (u < 0) return [];
    if (fineAt(u)) return [u];
    var p = unitProv[u], g = provGroup[p];
    if (g < 0) return fineData ? provUnits[p] : [u];
    var out = [];
    groupProvs[g].forEach(function (q) { provUnits[q].forEach(function (x) { out.push(x); }); });
    return out;
  }
  function regionName(u) {
    if (u < 0) return "";
    var p = unitProv[u], g = provGroup[p];
    if (!fineAt(u)) return g >= 0 ? groupNameL[g] : provNameL[p];
    if (fineData && provUnits[p].length > 1) return (unitNameL[u] || unitName[u]) + T(", ") + provNameL[p];
    return g >= 0 ? provNameL[p] + T(", ") + groupNameL[g] : provNameL[p];
  }
  function regionTitle(u) {
    if (u < 0) return "";
    var p = unitProv[u], g = provGroup[p];
    if (!fineAt(u)) return g >= 0 ? groupNameL[g] : provNameL[p];
    return fineData && provUnits[p].length > 1 ? unitNameL[u] || unitName[u] : provNameL[p];
  }
  function unitCode(p) { var o = base && base.provOwner[p]; return o >= 0 && base.countries[o] ? base.countries[o].code : ""; }
  var regionShapes = new Map();
  function regionShape(u, lvl) {
    var p = unitProv[u], g = provGroup[p];
    var key = (fineAt(u) ? "u" + u : g >= 0 ? "g" + g : fineData ? "p" + p : "u" + u) + ":" + lvl;
    var f = regionShapes.get(key);
    if (f) return f;
    var list = regionUnits(u);
    if (list.length === 1) f = feats[lvl][list[0]];
    else {
      var t = levels[lvl], gs = t.objects[objKey].geometries;
      f = prepare([{ geometry: topojson.merge(t, list.map(function (q) { return gs[q]; })) }])[0];
    }
    regionShapes.set(key, f);
    return f;
  }
  function drawHover(F, lvl) {
    var u = ui.hover, hp = ui.hoverPiece;
    if (u < 0 || drag || stroke || cityDrag || lasso) return;
    var vo = hp ? hp.owner : owner[u];
    if (ui.tool === "paint") {
      var to = brush();
      if (to === null) return;
      if (hp && !ui.whole) return;
      var whole = ui.whole && vo >= 0, list = whole ? (unitsOf[vo] || []) : regionUnits(u);
      var any = false;
      for (var i = 0; i < list.length; i++) if (owner[list[i]] !== to) { any = true; break; }
      if (!any) return;
      ctx.beginPath();
      traceFeature(ctx, whole ? shapeOf(vo, lvl) : regionShape(u, lvl));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = to === UNCLAIMED ? pal.unclaimed : fillOf(to); ctx.fill();
      if (to === UNCLAIMED) { ctx.fillStyle = hatch; ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.setLineDash([3, 3]); ctx.strokeStyle = pal.select; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
    } else if (ui.tool === "select") {
      var o = vo;
      if (o < 0 || o === ui.country || !unitsOf[o] || !unitsOf[o].length) return;
      ctx.beginPath();
      traceFeature(ctx, shapeOf(o, lvl));
      ctx.fillStyle = pal.hover; ctx.fill();
    }
  }
  function currentCountry() {
    var c = ui.country;
    return c >= 0 && countries[c] && countries[c].alive ? c : -1;
  }
  function drawSelectionFill(F, lvl) {
    var c = currentCountry();
    if (c < 0 || ui.tool !== "select" || ui.city || !unitsOf[c] || !unitsOf[c].length) return;
    ctx.beginPath();
    traceFeature(ctx, shapeOf(c, lvl));
    ctx.fillStyle = pal["select-fill"]; ctx.fill();
  }
  function drawSelectionLine(L) {
    var c = currentCountry();
    if (c < 0 || ui.city || ((ui.tool === "paint" || ui.tool === "draw") && (ui.erase || ui.dispute))) return;
    ctx.beginPath(); traceArcs(ctx, L, selectionArcs(c));
    ctx.strokeStyle = pal.select; ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.stroke();
  }

  function projectVec(x, y, z, lam, phi) {
    if (flat) return [cx + FB.k * (FB.wrap ? wrapPi(lam - FB.xc) : wrapPi(lam) - FB.xc), cy - FB.k * (phi - FB.yc), 1];
    var d = x * B.cx + y * B.cy + z * B.cz;
    if (d <= 0) return null;
    return [cx + B.r * (x * B.ex + y * B.ey + z * B.ez), cy - B.r * (x * B.nx + y * B.ny + z * B.nz), d];
  }
  function projectLL(lon, lat) {
    var v = toVec(lon, lat);
    return projectVec(v[0], v[1], v[2], lon * D2R, lat * D2R);
  }

  var widthCache = new Map();
  function unitWidth(text) {
    var w = widthCache.get(text);
    if (w == null) {
      ctx.font = pal.antique ? "400 100px " + SERIF : "500 100px " + FONT;
      ctx.letterSpacing = pal.antique ? "22px" : "16px";
      w = ctx.measureText(text).width / 100;
      ctx.letterSpacing = "0px";
      widthCache.set(text, w);
    }
    return w;
  }
  var glyphCache = new Map();
  function glyphWidth(ch) {
    var w = glyphCache.get(ch);
    if (w == null) {
      ctx.font = "400 100px " + SERIF; ctx.letterSpacing = "0px";
      w = ctx.measureText(ch).width / 100;
      glyphCache.set(ch, w);
    }
    return w;
  }
  function labelText(name) { return (name || "").trim().toLocaleUpperCase(LANG); }
  function arcOf(L, px, py, w) {
    var b = L.arc[0], e = L.arc[1];
    var pb = projectVec(b.v[0], b.v[1], b.v[2], b.lam, b.phi), pe = projectVec(e.v[0], e.v[1], e.v[2], e.lam, e.phi);
    if (!pb || !pe) return null;
    var ax = pb[0] - px, ay = pb[1] - py, bx = pe[0] - px, by = pe[1] - py;
    if (flat && Math.max(Math.abs(ax), Math.abs(bx)) > Math.PI * FB.k) return null;
    var d = 2 * (ax * by - ay * bx);
    var span = Math.hypot(bx - ax, by - ay);
    if (!(span > 1) || Math.abs(d) < 1e-6 * span * span) return null;
    var a2 = ax * ax + ay * ay, b2 = bx * bx + by * by;
    var ux = (by * a2 - ay * b2) / d, uy = (ax * b2 - bx * a2) / d;
    var R = Math.hypot(ux, uy);
    if (!(R > w * 0.9) || R > w * 40) return null;
    var phi = Math.atan2(-uy, -ux), rx = bx - ax, ry = by - ay;
    if (rx < 0) { rx = -rx; ry = -ry; }
    var dir = -Math.sin(phi) * rx + Math.cos(phi) * ry >= 0 ? 1 : -1;
    var tx = -dir * Math.sin(phi), ty = dir * Math.cos(phi);
    var out = -ty * Math.cos(phi) + tx * Math.sin(phi) > 0 ? 1 : -1;
    return { qx: px + ux, qy: py + uy, R: R, phi: phi, dir: dir, out: out, ang: Math.atan2(ty, tx) };
  }
  function drawArcText(lines, A, f, spacing) {
    var glyphs = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i], ly = (i - (lines.length - 1) / 2) * f * LINE_H, Ri = A.R + A.out * ly;
      var chars = Array.from(line), ws = [], total = 0;
      for (var j = 0; j < chars.length; j++) { var gw = glyphWidth(chars[j]) * f; ws.push(gw); total += gw + spacing; }
      var x = -(total - spacing) / 2;
      for (j = 0; j < chars.length; j++) {
        var xc = x + ws[j] / 2, ph = A.phi + A.dir * xc / Ri;
        x += ws[j] + spacing;
        if (chars[j] === " ") continue;
        glyphs.push(chars[j], A.qx + Ri * Math.cos(ph), A.qy + Ri * Math.sin(ph), ph + A.dir * HALF_PI);
      }
    }
    ctx.save();
    ctx.font = "400 " + f.toFixed(1) + "px " + SERIF;
    ctx.letterSpacing = "0px";
    ctx.lineWidth = Math.max(2, f * 0.22);
    ctx.strokeStyle = pal["label-halo"];
    ctx.fillStyle = pal.label;
    for (var pass = 0; pass < 2; pass++) {
      for (var k = 0; k < glyphs.length; k += 4) {
        var c = Math.cos(glyphs[k + 3]), sn = Math.sin(glyphs[k + 3]);
        ctx.setTransform(dpr * c, dpr * sn, -dpr * sn, dpr * c, dpr * glyphs[k + 1], dpr * glyphs[k + 2]);
        if (pass) ctx.fillText(glyphs[k], 0, 0); else ctx.strokeText(glyphs[k], 0, 0);
      }
    }
    ctx.restore();
  }
  var LINE_H = 1.18, CAP_H = 0.92, TIGHT = 0.1;
  var labelOrder = [], namesShown = new Set(), namesNow = new Set(), besideShown = new Map(), besideNow = new Map();
  function inSight(placed, b) {
    var c = Math.cos(b.ang || 0), s = Math.sin(b.ang || 0);
    for (var k = -2; k <= 2; k++) {
      var x = b.ox + c * b.ex * k / 2.4, y = b.oy + s * b.ex * k / 2.4, hid = x < 0 || x > W || y < 0 || y > H;
      for (var j = 0; j < placed.length && !hid; j++) { var q = placed[j]; if (q.ui && Math.abs(x - q.ox) < q.ex && Math.abs(y - q.oy) < q.ey) hid = true; }
      if (!hid) return true;
    }
    return false;
  }
  function drawLabels(placed) {
    namesNow = new Set(); besideNow = new Map();
    if (!ui.countryNames) { namesShown = namesNow; besideShown = besideNow; return; }
    var S = localScale();
    var kmPx = (flat ? FB.k : S) / R_KM;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    var small = [];
    for (var k = 0; k < labelOrder.length; k++) {
      var c = labelOrder[k], co = countries[c];
      if (!co || !co.alive || !co.label || !hasLand(c)) continue;
      var L = co.label;
      var lines = L.name === co.name ? L.lines : [labelText(co.name)], tag = rulerTag(c), tf = 0, tw = 0, extra = 0;
      if (!lines[0]) continue;
      if (!flat) { globeLabel(c, L, lines, tag, kmPx, placed, small); continue; }
      var arc = null, px = 0, py = 0, f = 0, w = 0, i, sp = pal.antique ? 0.22 : 0.16;
      var bt = pal.antique && L.bent && lines === L.lines ? L.bent : null;
      if (bt) {
        var pb = projectVec(bt.v[0], bt.v[1], bt.v[2], bt.lam, bt.phi);
        if (pb && (flat || pb[2] >= 0.72)) {
          f = Math.min(24, bt.fkm * kmPx * Math.sqrt(flat ? 1 : pb[2]));
          for (i = 0; i < lines.length; i++) w = Math.max(w, unitWidth(lines[i]) * f);
          if (f >= 8.5) arc = arcOf(bt, pb[0], pb[1], w);
          if (arc) { px = pb[0]; py = pb[1]; }
        }
      }
      if (!arc) {
        var p = projectVec(L.v[0], L.v[1], L.v[2], L.lam, L.phi);
        if (!p) continue;
        var fore = flat ? 1 : p[2];
        if (fore < 0.2) continue;
        px = p[0]; py = p[1];
        f = Math.min(24, L.fkm * kmPx * Math.sqrt(fore));
        var loose = 0, tight = 0;
        for (i = 0; i < lines.length; i++) { loose = Math.max(loose, unitWidth(lines[i])); tight = Math.max(tight, unitWidth(lines[i]) - Array.from(lines[i]).length * (sp - TIGHT)); }
        if (pal.antique && f < 8.5 && f * loose / tight >= 8.5) { f *= loose / tight; sp = TIGHT; }
        if (f < 8.5) {
          var rr = L.size * kmPx * Math.sqrt(fore) / 2, kpx = kmPx * Math.sqrt(fore);
          if (L.area < BESIDE_KM2 && rr <= 18 && Math.sqrt(L.area) * kpx >= 6) { small.push({ c: c, lines: tag ? lines.concat([tag]) : lines, x: px, y: py, r: rr }); continue; }
          if (f < 4.2) continue;
          var fs = pal.antique ? TIGHT : sp, fw = (pal.antique ? tight : loose) * 8.5;
          if (!mostlyOwn(c, L, fw / kpx, 8.5 * (CAP_H + LINE_H * (lines.length - 1)) / kpx)) continue;
          f = 8.5; sp = fs;
        }
        w = (sp === TIGHT ? tight : loose) * f;
      }
      if (px < -300 || px > W + 300 || py < -100 || py > H + 100) continue;
      var h = f * (CAP_H + LINE_H * (lines.length - 1)), box;
      if (tag) {
        tf = Math.max(8.5, f * 0.62);
        ctx.font = "italic 400 " + tf.toFixed(1) + "px " + (pal.antique ? SERIF : FONT);
        ctx.letterSpacing = "0px";
        tw = ctx.measureText(tag).width;
        extra = tf * 1.25;
      }
      if (arc) {
        var sag = arc.R - Math.sqrt(Math.max(0, arc.R * arc.R - w * w / 4)), toQ = sag / 2 / arc.R;
        box = mkBox(px + (arc.qx - px) * toQ - Math.sin(arc.ang) * extra / 2, py + (arc.qy - py) * toQ + Math.cos(arc.ang) * extra / 2, Math.max(w, tw) / 2 + 3, h / 2 + sag / 2 + extra / 2 + 2, arc.ang);
      } else {
        var a0 = L.ang && (flat || fore >= 0.72) ? screenAngle(L, px, py) : 0;
        box = mkBox(px - Math.sin(a0) * extra / 2, py + Math.cos(a0) * extra / 2, Math.max(w, tw) / 2 + 3, h / 2 + extra / 2 + 2, a0);
      }
      var ang = box.ang, held = namesShown.has(c);
      if (!flat && !insideDisc(box)) continue;
      if (collides(placed, box, held && inSight(placed, box))) continue;
      placed.push(box);
      namesNow.add(c);
      var spacing = f * sp;
      if (arc) { drawArcText(lines, arc, f, spacing); if (tf) drawTag(tag, px, py, arc.ang, h / 2 + tf * 0.8, tf); continue; }
      if (tf) drawTag(tag, px, py, ang, h / 2 + tf * 0.8, tf);
      ctx.save();
      ctx.translate(px, py);
      if (ang) ctx.rotate(ang);
      ctx.font = (pal.antique ? "400 " : "500 ") + f.toFixed(1) + "px " + (pal.antique ? SERIF : FONT);
      ctx.letterSpacing = spacing.toFixed(2) + "px";
      ctx.lineWidth = Math.max(2, f * 0.22);
      ctx.strokeStyle = pal["label-halo"];
      ctx.fillStyle = pal.label;
      for (i = 0; i < lines.length; i++) {
        var ly = (i - (lines.length - 1) / 2) * f * LINE_H;
        ctx.strokeText(lines[i], spacing / 2, ly);
        ctx.fillText(lines[i], spacing / 2, ly);
      }
      ctx.restore();
    }
    drawBesideLabels(small, placed);
    ctx.letterSpacing = "0px";
    namesShown = namesNow; besideShown = besideNow;
  }
  // On the globe, names are painted onto the sphere: laid out on a small map of the land round them, whose grid
  // follows the parallels and meridians, then carried onto the globe glyph by glyph, so they tilt, curve, and
  // foreshorten with the latitude and longitude lines beneath them.
  var paintWidths = new Map();
  function paintWidth(font, ch) {
    var key = font + "\u0001" + ch, w = paintWidths.get(key);
    if (w == null) {
      ctx.font = font.replace("@", "100px"); ctx.letterSpacing = "0px";
      w = ctx.measureText(ch).width / 100;
      paintWidths.set(key, w);
    }
    return w;
  }
  function onSphere(A, x, y) {
    var lam = A.lam + x / (R_KM * A.cl), phi = A.phi - y / R_KM;
    if (phi > HALF_PI) phi = HALF_PI; else if (phi < -HALF_PI) phi = -HALF_PI;
    var c = Math.cos(phi);
    return projectVec(c * Math.cos(lam), c * Math.sin(lam), Math.sin(phi), lam, phi);
  }
  function planeOf(A, q) {
    return [wrapPi(q.lam - A.lam) * R_KM * A.cl, -(q.phi - A.phi) * R_KM];
  }
  function planeArc(A, bt, w) {
    var pb = planeOf(A, bt.arc[0]), pe = planeOf(A, bt.arc[1]);
    var ax = pb[0], ay = pb[1], bx = pe[0], by = pe[1];
    var d = 2 * (ax * by - ay * bx), span = Math.hypot(bx - ax, by - ay);
    if (!(span > 0) || Math.abs(d) < 1e-6 * span * span) return null;
    var a2 = ax * ax + ay * ay, b2 = bx * bx + by * by;
    var ux = (by * a2 - ay * b2) / d, uy = (ax * b2 - bx * a2) / d, R = Math.hypot(ux, uy);
    if (!(R > w * 0.9) || R > w * 40) return null;
    var phi = Math.atan2(-uy, -ux), rx = bx - ax, ry = by - ay;
    if (rx < 0) { rx = -rx; ry = -ry; }
    var dir = -Math.sin(phi) * rx + Math.cos(phi) * ry >= 0 ? 1 : -1;
    var tx = -dir * Math.sin(phi), ty = dir * Math.cos(phi);
    var out = -ty * Math.cos(phi) + tx * Math.sin(phi) > 0 ? 1 : -1;
    return { qx: ux, qy: uy, R: R, phi: phi, dir: dir, out: out };
  }
  // rows: [{ text, font ("400 @ serif"), size (px), track (px between glyphs), y (px below the centre) }]
  function paintLabel(A, rows, ang, arc, placed, held) {
    var k = 1 / A.kpx, glyphs = [], i, j, e = 4 * k;
    var bx = Math.cos(ang), by = -Math.sin(ang);
    // Which way the name reads on screen, at its middle: if it would read upside down, run it the other way.
    var r0 = arc ? arc.phi + arc.dir * HALF_PI : Math.atan2(by, bx);
    var s0 = onSphere(A, -Math.cos(r0) * e, -Math.sin(r0) * e), s1 = onSphere(A, Math.cos(r0) * e, Math.sin(r0) * e);
    if (!s0 || !s1) return false;
    var sang = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
    if (s1[0] < s0[0]) {
      sang += Math.PI;
      if (arc) arc = { qx: arc.qx, qy: arc.qy, R: arc.R, phi: arc.phi, dir: -arc.dir, out: -arc.out };
      else { bx = -bx; by = -by; }
    }
    if (sang > Math.PI) sang -= TAU;
    var nx = -by, ny = bx;
    for (i = 0; i < rows.length; i++) {
      var row = rows[i], chars = Array.from(row.text), ws = [], total = 0;
      for (j = 0; j < chars.length; j++) { var gw = paintWidth(row.font, chars[j]) * row.size; ws.push(gw); total += gw + row.track; }
      var x = -(total - row.track) / 2;
      for (j = 0; j < chars.length; j++) {
        var xc = x + ws[j] / 2, px, py, rot;
        x += ws[j] + row.track;
        if (chars[j] === " ") continue;
        if (arc) {
          var Ri = arc.R + arc.out * row.y * k, ph = arc.phi + arc.dir * xc * k / Ri;
          px = arc.qx + Ri * Math.cos(ph); py = arc.qy + Ri * Math.sin(ph); rot = ph + arc.dir * HALF_PI;
        } else {
          px = (bx * xc + nx * row.y) * k; py = (by * xc + ny * row.y) * k; rot = Math.atan2(by, bx);
        }
        glyphs.push({ ch: chars[j], x: px, y: py, rot: rot, w: ws[j], row: row });
      }
    }
    if (!glyphs.length) return false;
    var cs = Math.cos(sang), sn = Math.sin(sang), x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, d = 0.5 * k;
    for (i = 0; i < glyphs.length; i++) {
      var g = glyphs[i];
      var P = onSphere(A, g.x, g.y), Px = onSphere(A, g.x + d, g.y), Py = onSphere(A, g.x, g.y + d);
      if (!P || !Px || !Py || P[2] < 0.06) return false;
      var jxx = (Px[0] - P[0]) / d, jxy = (Px[1] - P[1]) / d, jyx = (Py[0] - P[0]) / d, jyy = (Py[1] - P[1]) / d;
      var rc = Math.cos(g.rot) * k, rs = Math.sin(g.rot) * k;
      g.m = [jxx * rc + jyx * rs, jxy * rc + jyy * rs, -jxx * rs + jyx * rc, -jxy * rs + jyy * rc, P[0], P[1]];
      var hw = g.w / 2, hh = g.row.size * CAP_H / 2;
      for (var c = 0; c < 4; c++) {
        var lx = c & 1 ? hw : -hw, ly = c & 2 ? hh : -hh;
        var sx = g.m[0] * lx + g.m[2] * ly + g.m[4] - P[0], sy = g.m[1] * lx + g.m[3] * ly + g.m[5] - P[1];
        var qx = P[0] + sx, qy = P[1] + sy, u = (qx - cx) * cs + (qy - cy) * sn, v = -(qx - cx) * sn + (qy - cy) * cs;
        if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
      }
    }
    var mu = (x0 + x1) / 2, mv = (y0 + y1) / 2;
    var box = mkBox(cx + mu * cs - mv * sn, cy + mu * sn + mv * cs, (x1 - x0) / 2 + 3, (y1 - y0) / 2 + 2, sang);
    if (box.ox < -300 || box.ox > W + 300 || box.oy < -100 || box.oy > H + 100) return false;
    if (!insideDisc(box) || collides(placed, box, held && inSight(placed, box))) return false;
    placed.push(box);
    ctx.save();
    ctx.letterSpacing = "0px";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.strokeStyle = pal["label-halo"]; ctx.fillStyle = pal.label;
    for (var pass = 0; pass < 2; pass++) {
      var font = "";
      for (i = 0; i < glyphs.length; i++) {
        g = glyphs[i];
        if (g.row.css !== font) { font = g.row.css; ctx.font = font; ctx.lineWidth = g.row.halo; }
        var m = g.m;
        ctx.setTransform(dpr * m[0], dpr * m[1], dpr * m[2], dpr * m[3], dpr * m[4], dpr * m[5]);
        if (pass) ctx.fillText(g.ch, 0, 0); else ctx.strokeText(g.ch, 0, 0);
      }
    }
    ctx.restore();
    return true;
  }
  function foreOnScreen(p) {
    var x = Math.max(0, Math.min(W, p[0])), y = Math.max(0, Math.min(H, p[1]));
    if (x === p[0] && y === p[1]) return p[2];
    var d = Math.hypot(x - cx, y - cy) / B.r;
    return d < 1 ? Math.max(p[2], Math.sqrt(1 - d * d)) : p[2];
  }
  function globeLabel(c, L, lines, tag, kmPx, placed, small, straight) {
    var bt = !straight && pal.antique && L.bent && lines === L.lines ? L.bent : null, A = bt || L;
    var p = projectVec(A.v[0], A.v[1], A.v[2], A.lam, A.phi);
    if (!p || p[2] < 0.2) return;
    var fore = foreOnScreen(p), sp = pal.antique ? 0.22 : 0.16, f = Math.min(24, A.fkm * kmPx * Math.sqrt(fore)), i;
    if (bt && f < 8.5) { bt = null; A = L; p = projectVec(A.v[0], A.v[1], A.v[2], A.lam, A.phi); if (!p || p[2] < 0.2) return; fore = foreOnScreen(p); f = Math.min(24, A.fkm * kmPx * Math.sqrt(fore)); }
    var loose = 0, tight = 0;
    for (i = 0; i < lines.length; i++) { loose = Math.max(loose, unitWidth(lines[i])); tight = Math.max(tight, unitWidth(lines[i]) - Array.from(lines[i]).length * (sp - TIGHT)); }
    if (!bt) {
      if (pal.antique && f < 8.5 && f * loose / tight >= 8.5) { f *= loose / tight; sp = TIGHT; }
      if (f < 8.5) {
        var rr = L.size * kmPx * Math.sqrt(fore) / 2, kpx = kmPx * Math.sqrt(fore);
        if (L.area < BESIDE_KM2 && rr <= 18 && Math.sqrt(L.area) * kpx >= 6) { small.push({ c: c, lines: tag ? lines.concat([tag]) : lines, x: p[0], y: p[1], r: rr }); return; }
        if (f < 4.2) return;
        var fs = pal.antique ? TIGHT : sp, fw = (pal.antique ? tight : loose) * 8.5;
        if (!mostlyOwn(c, L, fw / kpx, 8.5 * (CAP_H + LINE_H * (lines.length - 1)) / kpx)) return;
        f = 8.5; sp = fs;
      }
    }
    var w = (sp === TIGHT ? tight : loose) * f;
    var frame = { lam: A.lam, phi: A.phi, cl: Math.max(0.12, Math.cos(A.phi)), kpx: kmPx * Math.sqrt(fore) };
    var arc = bt ? planeArc(frame, bt, w / frame.kpx) : null;
    if (bt && !arc) return globeLabel(c, L, lines, tag, kmPx, placed, small, true);
    var face = pal.antique ? "400 @ " + SERIF : "500 @ " + FONT, rows = [], h = f * (CAP_H + LINE_H * (lines.length - 1));
    for (i = 0; i < lines.length; i++) rows.push({ text: lines[i], font: face, css: face.replace("@", f.toFixed(1) + "px"), size: f, track: f * sp, y: (i - (lines.length - 1) / 2) * f * LINE_H, halo: Math.max(2, f * 0.22) });
    if (tag) {
      var tf = Math.max(8.5, f * 0.62), tface = "italic 400 @ " + (pal.antique ? SERIF : FONT);
      rows.push({ text: tag, font: tface, css: tface.replace("@", tf.toFixed(1) + "px"), size: tf, track: 0, y: h / 2 + tf * 0.8, halo: Math.max(2, tf * 0.3) });
    }
    if (paintLabel(frame, rows, L.ang || 0, arc, placed, namesShown.has(c))) namesNow.add(c);
  }
  function drawTag(tag, x, y, ang, dy, size) {
    ctx.save();
    ctx.translate(x, y);
    if (ang) ctx.rotate(ang);
    ctx.font = "italic 400 " + size.toFixed(1) + "px " + (pal.antique ? SERIF : FONT);
    ctx.letterSpacing = "0px";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(2, size * 0.3);
    ctx.strokeStyle = pal["label-halo"];
    ctx.fillStyle = pal.label;
    ctx.strokeText(tag, 0, dy);
    ctx.fillText(tag, 0, dy);
    ctx.restore();
  }
  var BESIDE_KM2 = 30000;
  function mostlyOwn(c, L, wkm, hkm) {
    var key = Math.round(Math.log2(wkm) * 12) + ":" + L.name;
    if (L.fit && L.fit.key === key) return L.fit.ok;
    var own = 0, foreign = 0, n = 0, cs = Math.cos(L.ang || 0), sn = Math.sin(L.ang || 0), coslat = Math.max(0.05, Math.cos(L.phi));
    for (var i = 0; i < 7; i++) for (var j = 0; j < 3; j++) {
      var u = (i / 6 - 0.5) * wkm * 0.92, v = (j / 2 - 0.5) * hkm * 0.8;
      var x = u * cs - v * sn, y = u * sn + v * cs;
      var o = visibleOwnerLL(L.lon + x / (111.2 * coslat), L.lat + y / 111.2);
      n++;
      if (o === c) own++; else if (o !== SEA) foreign++;
    }
    var ok = own >= n * 0.5 && foreign <= n * 0.2;
    L.fit = { key: key, ok: ok };
    return ok;
  }
  var BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]];
  function overWater(box) {
    var n = 0, wet = 0;
    for (var i = 0; i < 5; i++) for (var j = 0; j < 3; j++) {
      var g = lonLatAt(box.ox + (i / 2 - 1) * box.ex * 0.95, box.oy + (j - 1) * box.ey * 0.85);
      if (!g) continue;
      n++;
      if (visibleOwnerLL(g[0], g[1]) === SEA) wet++;
    }
    return n >= 9 && wet === n;
  }
  function drawBesideLabels(list, placed) {
    if (!list.length) return;
    var f = pal.antique ? 10 : 9.5, sp = f * (pal.antique ? 0.22 : 0.12);
    ctx.font = (pal.antique ? "400 " : "500 ") + f + "px " + (pal.antique ? SERIF : FONT);
    ctx.letterSpacing = sp.toFixed(2) + "px";
    ctx.lineWidth = Math.max(2, f * 0.22); ctx.strokeStyle = pal["label-halo"]; ctx.fillStyle = pal.label;
    list.forEach(function (it) {
      var w = 0;
      it.lines.forEach(function (l) { w = Math.max(w, ctx.measureText(l).width); });
      var h = f * (CAP_H + LINE_H * (it.lines.length - 1)), was = besideShown.get(it.c), dirs = [];
      if (was !== undefined) dirs.push(was);
      for (var d = 0; d < BESIDE.length; d++) if (d !== was) dirs.push(d);
      for (var q = 0; q < dirs.length; q++) {
        d = dirs[q];
        var dx = BESIDE[d][0], dy = BESIDE[d][1], gap = it.r + 5;
        var bx = it.x + dx * (gap + w / 2), by = it.y + dy * (gap + h / 2), box = mkBox(bx, by, w / 2 + 2, h / 2 + 2, 0), held = d === was && inSight(placed, box);
        if (!held && (bx - w / 2 < 4 || bx + w / 2 > W - 4 || by - h / 2 < freeT + 4 || by + h / 2 > freeB - 4)) continue;
        if (!flat && !insideDisc(box)) continue;
        if (collides(placed, box, held) || !overWater(box)) continue;
        placed.push(box);
        besideNow.set(it.c, d);
        for (var i = 0; i < it.lines.length; i++) {
          var ly = by + (i - (it.lines.length - 1) / 2) * f * LINE_H;
          ctx.strokeText(it.lines[i], bx + sp / 2, ly);
          ctx.fillText(it.lines[i], bx + sp / 2, ly);
        }
        return;
      }
    });
  }
  var bandArcs = null;
  function bandArcsOf(g) {
    if (!bandArcs) {
      var at = new Map();
      groups.forEach(function (gr, i) { gr.countries.forEach(function (c) { at.set(c, i); }); });
      bandArcs = groups.map(function () { return []; });
      borderArcs.forEach(function (a) {
        var ga = at.get(owner[arcA[a]]), gb = at.get(owner[arcB[a]]);
        if (ga !== undefined) bandArcs[ga].push(a);
        if (gb !== undefined && gb !== ga) bandArcs[gb].push(a);
      });
      coastArcs.forEach(function (a) { var ga = at.get(owner[arcA[a]]); if (ga !== undefined) bandArcs[ga].push(a); });
    }
    return bandArcs[g] || [];
  }
  function bandWidth(S) { return pal.antique ? Math.min(6.5, Math.max(S / 260, Math.min(2.2, Math.max(1.3, S / 165)))) : 0; }
  function isSpeck(a, S) {
    return !a.parts && a.radius * S < 2 && a.x[0] === a.x[a.n - 1] && a.y[0] === a.y[a.n - 1] && a.z[0] === a.z[a.n - 1];
  }
  function drawWaterLines(L, S) {
    if (!coastArcs.length) return;
    var gap = Math.max(1.25, Math.min(3.4, S < 450 ? S / 240 : Math.max(1.7, S / 520))), n = S < 250 ? 2 : S < 450 ? 3 : 4;
    ctx.save();
    ctx.beginPath();
    for (var k = 0; k < coastArcs.length; k++) { var a = L[coastArcs[k]]; if (!isSpeck(a, S)) traceArc(ctx, a); }
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    for (var i = n; i >= 1; i--) {
      ctx.globalAlpha = 0.3 + 0.7 * (n - i) / (n - 1);
      ctx.strokeStyle = pal.water; ctx.lineWidth = 2 * i * gap + 0.9; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.ocean; ctx.lineWidth = 2 * i * gap - 0.7; ctx.stroke();
    }
    ctx.restore();
  }
  var SEAS = [
    ["North Atlantic Ocean", -42, 31, 1], ["South Atlantic Ocean", -17, -24, 1], ["North Pacific Ocean", -152, 31, 1],
    ["South Pacific Ocean", -122, -27, 1], ["Pacific Ocean", 168, 9, 1], ["Indian Ocean", 79, -22, 1],
    ["Southern Ocean", 95, -59, 1], ["Arctic Ocean", 10, 84, 1],
    ["Mediterranean Sea", 18, 34.6, 2], ["Caribbean Sea", -76, 15, 2], ["Gulf of Mexico", -91, 25, 2], ["North Sea", 3.5, 56, 2],
    ["Baltic Sea", 19.4, 57.6, 2], ["Black Sea", 34.4, 43.3, 2], ["Caspian Sea", 50.8, 42.4, 2], ["Red Sea", 38.4, 20.4, 2],
    ["Arabian Sea", 64, 14, 2], ["Bay of Bengal", 89, 15, 2], ["South China Sea", 114, 13, 2], ["East China Sea", 125.5, 29, 2],
    ["Sea of Japan", 134.5, 40.2, 2], ["Sea of Okhotsk", 150, 54, 2], ["Bering Sea", -178, 58, 2], ["Gulf of Alaska", -146, 56.5, 2],
    ["Hudson Bay", -86, 59.5, 2], ["Labrador Sea", -55, 58, 2], ["Norwegian Sea", 2, 68, 2], ["Barents Sea", 40, 73.5, 2],
    ["Kara Sea", 70, 75, 2], ["Laptev Sea", 125, 76, 2], ["East Siberian Sea", 165, 74, 2], ["Beaufort Sea", -140, 72.5, 2],
    ["Greenland Sea", -5, 76, 2], ["Coral Sea", 155, -16, 2], ["Tasman Sea", 160, -38, 2], ["Philippine Sea", 132, 18, 2],
    ["Gulf of Guinea", 2.5, 1.5, 2], ["Weddell Sea", -45, -72, 2], ["Ross Sea", -175, -76, 2],
    ["Persian Gulf", 51.5, 27, 3], ["Yellow Sea", 123, 35.5, 3], ["Adriatic Sea", 15.6, 42.9, 3], ["Aegean Sea", 25, 38.6, 3],
    ["Tyrrhenian Sea", 12, 40, 3], ["Bay of Biscay", -5, 45.5, 3], ["Java Sea", 110, -5, 3], ["Celebes Sea", 122, 3.5, 3],
    ["Banda Sea", 127, -5.5, 3], ["Arafura Sea", 135, -10, 3], ["Timor Sea", 126, -11.5, 3], ["Gulf of Aden", 48, 12.6, 3],
    ["Andaman Sea", 96, 11, 3], ["Chukchi Sea", -170, 69, 3], ["Mozambique Channel", 41, -18, 3], ["Great Australian Bight", 130, -35.5, 3]
  ].map(function (r) {
    var t = T(r[0]), v = toVec(r[1], r[2]), name = r[3] === 1 ? t.toLocaleUpperCase(LANG) : t, cut = name.lastIndexOf(" ");
    var lines = t !== r[0] ? name.split("\n") : r[3] === 1 && name.split(" ").length > 2 ? [name.slice(0, cut), name.slice(cut + 1)] : [name];
    return { lines: lines, v: v, lam: r[1] * D2R, phi: r[2] * D2R, tier: r[3] };
  });
  function seaShown(t, S) { return t === 1 ? S >= 160 && S < 3000 : t === 2 ? S >= 480 && S < 9000 : S >= 1400 && S < 14000; }
  var lakes = null, lakesLoad = null, LAKES_FROM = 650, SMALL_LAKE = 500, MID_LAKE = 1500, lakesDrawn = 0;
  function lakeHidden(L) { return L.km2 < SMALL_LAKE ? !ui.lakes : L.km2 < MID_LAKE && !ui.midLakes; }
  function lakeKmPx(S) { return (flat ? FB.k : S) / R_KM; }
  function drawLakes(S, satellite) {
    if (S < LAKES_FROM) return;
    if (!lakesLoad) lakesLoad = fetchJSON("data/lakes.json").then(function (rows) {
      lakes = rows.map(function (r) {
        var v = toVec(r[2], r[3]);
        return { name: PN("lake", r[0], r[0]), km2: r[1], v: v, lam: r[2] * D2R, phi: r[3] * D2R, reach: Math.sqrt(r[1]) * 1.6 + 5, f: prepare([{ geometry: { type: "MultiPolygon", coordinates: r[4] } }])[0] };
      });
      scheduleRender();
    }).catch(function (e) { console.warn("lakes", e); });
    if (!lakes) return;
    var kp = lakeKmPx(S), any = false;
    lakesDrawn = 0;
    ctx.beginPath();
    for (var i = 0; i < lakes.length; i++) {
      var L = lakes[i];
      if (Math.sqrt(L.km2) * kp < 2.5) break;
      if (lakeHidden(L)) continue;
      var p = projectVec(L.v[0], L.v[1], L.v[2], L.lam, L.phi), r = L.reach * kp;
      if (!p || p[0] + r < 0 || p[0] - r > W || p[1] + r < 0 || p[1] - r > H) continue;
      traceFeature(ctx, L.f); any = true; lakesDrawn++;
    }
    if (!any) return;
    ctx.save();
    ctx.globalAlpha = satellite ? 0.85 : 1;
    ctx.fillStyle = pal.ocean; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineJoin = "round"; ctx.strokeStyle = pal.border; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.restore();
  }
  function drawLakeLabels(placed, S) {
    if (!lakes || !ui.waterNames || S < LAKES_FROM) return;
    var kp = lakeKmPx(S), size = pal.antique ? 11 : 10;
    ctx.font = (pal.antique ? "italic 400 " + size + "px " + SERIF : "italic 400 " + size + "px " + FONT);
    ctx.letterSpacing = "0.5px";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    for (var i = 0; i < lakes.length; i++) {
      var L = lakes[i];
      if (Math.sqrt(L.km2) * kp < 18) break;
      if (lakeHidden(L)) continue;
      if (!L.name) continue;
      var p = projectVec(L.v[0], L.v[1], L.v[2], L.lam, L.phi);
      if (!p || (!flat && p[2] < 0.3) || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      var label = L.name;
      var w = ctx.measureText(label).width, box = mkBox(p[0], p[1], w / 2 + 2, size * 0.6, 0);
      if (collides(placed, box)) continue;
      placed.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = pal.ocean; ctx.fillStyle = pal["sea-label"];
      ctx.strokeText(label, p[0], p[1]); ctx.fillText(label, p[0], p[1]);
    }
    ctx.letterSpacing = "0px";
  }
  function drawSeaLabels(placed, S) {
    if (!pal.antique || !ui.waterNames) return;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    for (var i = 0; i < SEAS.length; i++) {
      var sl = SEAS[i];
      if (!seaShown(sl.tier, S)) continue;
      var p = projectVec(sl.v[0], sl.v[1], sl.v[2], sl.lam, sl.phi);
      if (!p || (!flat && p[2] < 0.3)) continue;
      var size = sl.tier === 1 ? Math.max(11, Math.min(15, S / 45)) : sl.tier === 2 ? 12.5 : 11, spacing = size * (sl.tier === 1 ? 0.3 : 0.12);
      ctx.font = "italic 400 " + size.toFixed(1) + "px " + SERIF;
      ctx.letterSpacing = spacing.toFixed(2) + "px";
      var w = 0;
      for (var j = 0; j < sl.lines.length; j++) w = Math.max(w, ctx.measureText(sl.lines[j]).width);
      var lh = size * 1.3, box = mkBox(p[0], p[1], w / 2 + 2, (size * 0.6 + lh * (sl.lines.length - 1) / 2), 0);
      if (box.x < -20 || box.y < -20 || box.x + box.w > W + 20 || box.y + box.h > H + 20) continue;
      if (flat) {
        var mx = cx - FB.k * (FB.xc + Math.PI), my = cy + FB.k * (FB.yc - HALF_PI);
        if ((!FB.wrap && (box.x < mx + 4 || box.x + box.w > mx + FB.k * TAU - 4)) || box.y < my + 4 || box.y + box.h > my + FB.k * Math.PI - 4) continue;
      } else if (!insideDisc(box)) continue;
      if (collides(placed, box)) continue;
      placed.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = pal.ocean; ctx.fillStyle = pal["sea-label"];
      for (j = 0; j < sl.lines.length; j++) {
        var ly = p[1] + (j - (sl.lines.length - 1) / 2) * lh;
        ctx.strokeText(sl.lines[j], p[0] + spacing / 2, ly);
        ctx.fillText(sl.lines[j], p[0] + spacing / 2, ly);
      }
    }
    ctx.letterSpacing = "0px";
  }
  function mkBox(ox, oy, ex, ey, ang) {
    var c = Math.abs(Math.cos(ang)), s = Math.abs(Math.sin(ang));
    var hw = ex * c + ey * s, hh = ex * s + ey * c;
    return { x: ox - hw, y: oy - hh, w: hw * 2, h: hh * 2, ox: ox, oy: oy, ex: ex, ey: ey, ang: ang };
  }
  function insideDisc(b) {
    var r2 = B.r * B.r * 0.985, c = Math.cos(b.ang), s = Math.sin(b.ang);
    var ex = b.ex - 3, ey = b.ey - 2;
    for (var i = -1; i <= 1; i += 2) for (var j = -1; j <= 1; j += 2) {
      var dx = b.ox + i * ex * c - j * ey * s - cx, dy = b.oy + i * ex * s + j * ey * c - cy;
      if (dx * dx + dy * dy > r2) return false;
    }
    return true;
  }
  function screenAngle(L, px, py) {
    var v = L.v, lam = L.lam, phi = Math.asin(Math.max(-1, Math.min(1, v[2])));
    var E = [-Math.sin(lam), Math.cos(lam), 0];
    var N = [-Math.sin(phi) * Math.cos(lam), -Math.sin(phi) * Math.sin(lam), Math.cos(phi)];
    var ca = Math.cos(L.ang), sa = Math.sin(L.ang), dl = 0.004;
    var q = normalize([v[0] + dl * (ca * E[0] + sa * N[0]), v[1] + dl * (ca * E[1] + sa * N[1]), v[2] + dl * (ca * E[2] + sa * N[2])]);
    var qp = Math.asin(Math.max(-1, Math.min(1, q[2]))), ql = Math.atan2(q[1], q[0]);
    var p2 = projectVec(q[0], q[1], q[2], ql, qp);
    if (!p2) return 0;
    var a = Math.atan2(p2[1] - py, p2[0] - px);
    if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
    return a;
  }
  function bestSplit(name) {
    var words = name.split(" "), best = null, bestW = Infinity;
    for (var i = 1; i < words.length; i++) {
      var a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
      var w = Math.max(unitWidth(a), unitWidth(b));
      if (w < bestW) { bestW = w; best = [a, b]; }
    }
    return best;
  }
  var BOX_CELL = 48, boxStamp = 0;
  function boxCells(q, fn) {
    var x0 = Math.floor(q.x / BOX_CELL), x1 = Math.floor((q.x + q.w) / BOX_CELL), y0 = Math.floor(q.y / BOX_CELL), y1 = Math.floor((q.y + q.h) / BOX_CELL);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return false;
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) fn(x * 4096 + y);
    return true;
  }
  function hits(b, q) {
    if (!(b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y)) return false;
    return (!b.ang && !q.ang) || overlapRotated(b, q);
  }
  function collides(placed, b, held) {
    var grid = placed.grid;
    if (!grid) { grid = placed.grid = new Map(); placed.wide = []; placed.indexed = 0; }
    for (; placed.indexed < placed.length; placed.indexed++) {
      var q = placed[placed.indexed];
      if (!boxCells(q, function (k) { var l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(q); })) placed.wide.push(q);
    }
    for (var i = 0; i < placed.wide.length; i++) if (!(held && placed.wide[i].ui) && hits(b, placed.wide[i])) return true;
    var stamp = ++boxStamp, hit = false;
    if (!boxCells(b, function (k) {
      if (hit) return;
      var l = grid.get(k);
      if (l) for (var j = 0; j < l.length; j++) { var q = l[j]; if (q.stamp === stamp) continue; q.stamp = stamp; if (!(held && q.ui) && hits(b, q)) { hit = true; return; } }
    })) {
      for (i = 0; i < placed.length; i++) if (!(held && placed[i].ui) && hits(b, placed[i])) return true;
      return false;
    }
    return hit;
  }
  function overlapRotated(a, b) {
    var ca = Math.cos(a.ang), sa = Math.sin(a.ang), cb = Math.cos(b.ang), sb = Math.sin(b.ang);
    var axes = [ca, sa, -sa, ca, cb, sb, -sb, cb];
    var dx = b.ox - a.ox, dy = b.oy - a.oy;
    for (var k = 0; k < 8; k += 2) {
      var ax = axes[k], ay = axes[k + 1];
      var ra = a.ex * Math.abs(ax * ca + ay * sa) + a.ey * Math.abs(-ax * sa + ay * ca);
      var rb = b.ex * Math.abs(ax * cb + ay * sb) + b.ey * Math.abs(-ax * sb + ay * cb);
      if (Math.abs(dx * ax + dy * ay) > ra + rb) return false;
    }
    return true;
  }

  function cityDot(S) { return S < 900 ? 1.7 : S < 2600 ? 2.2 : 2.7; }
  function tierFor(S) { return S >= 5000 ? 5 : S >= 2200 ? 4 : S >= 1300 ? 3 : S >= 850 ? 2 : S >= 560 ? 1 : 0; }
  var cityScreen = [];
  function drawCities(placed) {
    cityScreen = [];
    if (!cities.length) return [];
    var S = localScale(), show = tierFor(S) + (ui.tool === "city" ? 1 : 0), dot = cityDot(S);
    var pad = 3, shown = [];
    for (var i = 0; i < cities.length; i++) {
      var c = cities[i];
      var must = c === ui.city || (cityDrag && cityDrag.city === c);
      if (c.tier > show && !must) continue;
      var p = projectVec(c.x, c.y, c.z, c.lam, c.phi);
      if (!p || (!flat && p[2] <= 0.02)) continue;
      var px = p[0], py = p[1];
      if (px < -20 || py < -20 || px > W + 20 || py > H + 20) continue;
      if (!c.w) { ctx.font = cityFont(c); c.w = ctx.measureText(c.name).width; }
      if (!ui.cityNames && !must && ui.tool !== "city") continue;
      var mr = markSize(c, dot), off = mr + 3, named = true, mbox = mkBox(px, py, mr + 1.5, mr + 1.5, 0);
      if (!must && !c.cap && collides(placed, mbox)) continue;
      var box = named ? mkBox(px + off - pad + c.w / 2 + pad, py, c.w / 2 + pad, pal.antique ? 7.5 : 7, 0) : mkBox(px, py, mr + 3, mr + 3, 0);
      var tx = px + off, ty = py, align = "left";
      if (!must && named && pal.antique && collides(placed, box)) {
        var hh = 7.5, alt = [[px - off - c.w / 2, py, "right", px - off], [px, py - mr - 3 - hh, "center", px], [px, py + mr + 3 + hh, "center", px]];
        for (var t = 0; t < alt.length; t++) {
          var b2 = mkBox(alt[t][0], alt[t][1], c.w / 2 + pad, hh, 0);
          if (!collides(placed, b2)) { box = b2; tx = alt[t][3]; ty = alt[t][1]; align = alt[t][2]; break; }
        }
      }
      if (!must && collides(placed, box)) {
        if (!c.cap) continue;
        named = false; box = null;
      }
      placed.push(mbox);
      if (box) placed.push(box);
      var it = { c: c, x: px, y: py, off: off, named: named, r: mr, tx: tx, ty: ty, align: align };
      shown.push(it);
      cityScreen.push(it);
    }
    return shown;
  }
  function paintCities(shown, dot) {
    var i, s;
    ctx.lineWidth = 1.2;
    for (i = shown.length - 1; i >= 0; i--) {
      s = shown[i];
      drawCityMark(s.c, s.x, s.y, dot);
      if (s.c === ui.city) {
        ctx.strokeStyle = pal.select; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1.2;
      }
    }
    ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.lineJoin = "round"; ctx.lineWidth = pal.antique ? 2.3 : 2.5;
    ctx.strokeStyle = pal["city-halo"];
    var lastFont = "";
    for (i = shown.length - 1; i >= 0; i--) {
      s = shown[i];
      if (!s.named) continue;
      var cf = cityFont(s.c);
      if (cf !== lastFont) { ctx.font = cf; lastFont = cf; }
      ctx.globalAlpha = isTown(s.c) && !pal.antique ? 0.8 : 1;
      ctx.textAlign = s.align;
      ctx.strokeText(s.c.name, s.tx, s.ty);
      ctx.fillStyle = pal["city-label"]; ctx.fillText(s.c.name, s.tx, s.ty);
    }
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }
  var towns = null, townsLoad = null, townHidden = new Set();
  function townMin(S) { return S >= 12000 ? 5 : S >= 8000 ? 15 : S >= 5000 ? 40 : Infinity; }
  function loadTowns() {
    townsLoad = Promise.all([fetchJSON("data/towns.json"), LANG === "en" ? null : fetchJSON("lang/places-" + LANG + "-towns.json").catch(function () { return null; })]).then(function (res) {
      var rows = res[0];
      if (res[1] && res[1].town) PL.town = res[1].town;
      towns = rows.map(function (r) { var v = toVec(r[1], r[2]); return { name: PN("town", r[0] + "|" + r[1] + "|" + r[2], r[0]), en: r[0], pop: r[3], x: v[0], y: v[1], z: v[2], lam: r[1] * D2R, phi: r[2] * D2R, w: 0 }; });
      townCells = new Map();
      rows.forEach(function (r, i) {
        var k = cellKey(Math.floor(r[1]), Math.floor(r[2])), list = townCells.get(k);
        if (!list) townCells.set(k, (list = []));
        list.push(i);
      });
      scheduleRender();
    }).catch(function (e) { console.warn("towns", e); });
  }
  var townCells = null;
  function cellKey(lon, lat) { return ((lon % 360) + 360) % 360 * 181 + lat + 90; }
  function viewCells() {
    var lons = [], lats = [];
    for (var i = 0; i <= 4; i++) for (var j = 0; j <= 4; j++) {
      var g = lonLatAt(freeL + (freeR - freeL) * i / 4, freeT + (freeB - freeT) * j / 4);
      if (!g) return null;
      lons.push(wrap180(g[0] - view.lon)); lats.push(g[1]);
    }
    var x0 = Math.min.apply(null, lons) - 1, x1 = Math.max.apply(null, lons) + 1;
    var y0 = Math.max(-90, Math.min.apply(null, lats) - 1), y1 = Math.min(89, Math.max.apply(null, lats) + 1);
    if (x1 - x0 > 60 || y1 - y0 > 40 || y0 < -80 || y1 > 80) return null;
    var out = [];
    for (var lon = Math.floor(view.lon + x0); lon <= Math.floor(view.lon + x1); lon++) for (var lat = Math.floor(y0); lat <= Math.floor(y1); lat++) out.push(cellKey(lon, lat));
    return out;
  }
  function townOrder() {
    var keys = townCells && viewCells();
    if (!keys) return null;
    var list = [];
    keys.forEach(function (k) { var c = townCells.get(k); if (c) for (var i = 0; i < c.length; i++) list.push(c[i]); });
    return list.sort(function (a, b) { return a - b; });
  }
  function drawTowns(placed, S, dot) {
    var min = townMin(S);
    if (!ui.cityNames || !ui.towns || min === Infinity) return;
    if (!townsLoad) loadTowns();
    if (!towns) return;
    var font = pal.antique ? "400 10.8px " + SERIF : "400 9.5px " + FONT, r = 1.4 * markScale(dot), shown = [];
    ctx.font = font;
    var order = townOrder(), n = order ? order.length : towns.length;
    for (var i = 0; i < n; i++) {
      var ti = order ? order[i] : i, t = towns[ti];
      if (t.pop < min) break;
      if (townHidden.has(ti)) continue;
      var p = projectVec(t.x, t.y, t.z, t.lam, t.phi);
      if (!p || (!flat && p[2] <= 0.05)) continue;
      if (p[0] < -10 || p[1] < -10 || p[0] > W + 10 || p[1] > H + 10) continue;
      if (!t.w) t.w = ctx.measureText(t.name).width;
      var off = r + 4, box = mkBox(p[0] + off + t.w / 2, p[1], t.w / 2 + 2, pal.antique ? 6.5 : 6, 0), mb = mkBox(p[0], p[1], r + 1.5, r + 1.5, 0);
      if (collides(placed, mb) || collides(placed, box)) continue;
      placed.push(mb, box);
      shown.push(p[0], p[1], t);
    }
    if (!shown.length) return;
    ctx.fillStyle = pal["city-halo"]; ctx.beginPath();
    for (i = 0; i < shown.length; i += 3) { ctx.moveTo(shown[i] + r + 1, shown[i + 1]); ctx.arc(shown[i], shown[i + 1], r + 1, 0, TAU); }
    ctx.fill();
    ctx.fillStyle = pal.city; ctx.beginPath();
    for (i = 0; i < shown.length; i += 3) { ctx.moveTo(shown[i] + r, shown[i + 1]); ctx.arc(shown[i], shown[i + 1], r, 0, TAU); }
    ctx.fill();
    ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.lineJoin = "round";
    ctx.lineWidth = pal.antique ? 2 : 2.5; ctx.strokeStyle = pal["city-halo"]; ctx.fillStyle = pal["city-label"];
    ctx.globalAlpha = pal.antique ? 0.92 : 0.75;
    for (i = 0; i < shown.length; i += 3) { ctx.strokeText(shown[i + 2].name, shown[i] + r + 4, shown[i + 1]); ctx.fillText(shown[i + 2].name, shown[i] + r + 4, shown[i + 1]); }
    ctx.globalAlpha = 1;
  }
  function isTown(c) { return !c.cap && c.tier >= 4; }
  function isSmall(c) { return !c.cap && c.tier >= 5; }
  // The Antique names are set as CHRONIA's: regular weight, the capital 12.4px, a city 11.2px, a town 10.8px.
  function cityFont(c) {
    if (pal.antique) return (c.cap ? "400 12.4px " : isTown(c) ? "400 10.8px " : "400 11.2px ") + SERIF;
    return (c.cap ? "500 12px " : isSmall(c) ? "400 9.5px " : isTown(c) ? "400 10px " : "400 11px ") + FONT;
  }
  // CHRONIA's marks: a capital is a ring round a dot on a pale disc, a city a dot, and a town a smaller dot, each with a narrow
  // pale halo; they grow by 15% when the view is close (k).
  function markScale(dot) { return dot > 1.7 ? 1.15 : 1; }
  // Capitals, cities, and towns are drawn 30% larger than CHRONIA's (MARK_BIG); small towns keep its town size.
  var MARK_BIG = 1.3;
  function markSize(c, dot) { var k = markScale(dot), b = k * MARK_BIG; return c.cap ? 4.3 * b : isSmall(c) ? 1.4 * k + 1 : isTown(c) ? 1.4 * b + 1 : 1.85 * b + 1; }
  function drawDot(x, y, r) {
    ctx.fillStyle = pal["city-halo"]; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.city; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  // A capital's mark is a five-pointed star in a ring on a pale disc, as CHRONIA's (Noah, 6 December 2026: "yes, update uchronia
  // too"); the star, point up, reaches just past the ring's inner edge, so that its points barely touch the ring (Noah, 6 December
  // 2026: "can the star sit a bit bigger inside the ring", "i want it to touch the ring barely"), its inner corners at 0.4 of
  // its points.
  function starPath(x, y, R) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.4 : R;
      if (i) ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    ctx.closePath();
  }
  function drawCityMark(c, x, y, dot) {
    var k = markScale(dot);
    if (isSmall(c)) { drawDot(x, y, 1.4 * k); return; }
    k *= MARK_BIG;
    if (c.cap) {
      ctx.fillStyle = pal["city-halo"]; ctx.beginPath(); ctx.arc(x, y, 4.3 * k, 0, TAU); ctx.fill();
      ctx.strokeStyle = pal.city; ctx.lineWidth = 0.85 * MARK_BIG; ctx.beginPath(); ctx.arc(x, y, 3.2 * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = pal.city; starPath(x, y, 3.2 * k - 0.4); ctx.fill();
    } else drawDot(x, y, (isTown(c) ? 1.4 : 1.85) * k);
  }
  // A city is picked by its mark or, as in CHRONIA, by its name; the nearest mark wins.
  function cityAt(x, y, touch) {
    var best = null, bestD = touch ? 18 : 9, pad = touch ? 6 : 2, byName = null, nameD = Infinity;
    for (var i = 0; i < cityScreen.length; i++) {
      var s = cityScreen[i], d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s.c; }
      if (!s.named || d >= nameD) continue;
      var w = s.c.w, x0 = s.align === "left" ? s.tx : s.align === "right" ? s.tx - w : s.tx - w / 2;
      if (x >= x0 - pad && x <= x0 + w + pad && Math.abs(y - s.ty) <= 7 + pad) { nameD = d; byName = s.c; }
    }
    best = best || byName;
    if (best || ui.tool !== "city") return best;
    var show = tierFor(localScale()) + 1;
    bestD = 9;
    for (i = 0; i < cities.length; i++) {
      var c = cities[i];
      if (c.tier > show) continue;
      var p = projectVec(c.x, c.y, c.z, c.lam, c.phi);
      if (!p || (!flat && p[2] <= 0.02)) continue;
      d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }
  function sortCities() {
    cities.sort(function (a, b) { return b.cap - a.cap || a.tier - b.tier || a.rank - b.rank; });
  }

  function visible(lonlat) {
    var rot = projection.rotate();
    return d3.geoDistance(lonlat, [-rot[0], -rot[1]]) < Math.PI / 2 - 1e-6;
  }
  function lonLatAt(x, y) {
    if (flat) {
      var lam = FB.xc + (x - cx) / FB.k, phi = FB.yc - (y - cy) / FB.k;
      if (FB.wrap) lam = wrapPi(lam);
      if (Math.abs(lam) > Math.PI || Math.abs(phi) > HALF_PI) return null;
      return [lam / D2R, phi / D2R];
    }
    var ll = projection.invert([x, y]);
    return ll && isFinite(ll[0]) && visible(ll) ? ll : null;
  }

  function ringsHold(f, lam, phi) {
    var rings = f.rings, inside = false;
    for (var r = 0; r < rings.length; r++) {
      var rg = rings[r];
      flatArrays(rg);
      var X = rg.L, Y = rg.P, n = rg.n;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        if ((Y[i] > phi) !== (Y[j] > phi) && lam < (X[j] - X[i]) * (phi - Y[i]) / (Y[j] - Y[i]) + X[i]) inside = !inside;
      }
    }
    return inside;
  }
  function unitAtLL(lon, lat, F) {
    if (!unitGrid) return -1;
    var lam = lon * D2R, phi = lat * D2R, pad = 0.05;
    var gx = Math.min(179, Math.floor((lon + 180) / 2)), gy = Math.floor((Math.max(-89.999, Math.min(89.999, lat)) + 90) / 2);
    var list = unitGrid.get(gx * 100 + gy) || [];
    for (var i = 0; i < list.length; i++) {
      var u = list[i], k = u * 4;
      if (lon < unitBox[k] - pad || lon > unitBox[k + 2] + pad || lat < unitBox[k + 1] - pad || lat > unitBox[k + 3] + pad) continue;
      if (F[u] && ringsHold(F[u], lam, phi)) return u;
    }
    return -1;
  }
  function unitAt(x, y) {
    if (!feats) return -1;
    var ll = lonLatAt(x, y);
    if (!ll) return -1;
    return unitAtLL(wrap180(ll[0]), ll[1], feats[levelFor()]);
  }

  function buildUnitGrid() {
    unitGrid = new Map();
    unitBox = new Float64Array(nUnit * 4);
    for (var u = 0; u < nUnit; u++) {
      var b = d3.geoBounds(geoFull[u]);
      var x0 = b[0][0], y0 = b[0][1], x1 = b[1][0], y1 = b[1][1];
      unitBox[u * 4] = 1e9; unitBox[u * 4 + 1] = 1e9; unitBox[u * 4 + 2] = -1e9; unitBox[u * 4 + 3] = -1e9;
      if (!isFinite(x0) || !isFinite(y0)) continue;
      if (x1 < x0) { x0 = -180; x1 = 180; }
      unitBox[u * 4] = x0; unitBox[u * 4 + 1] = y0; unitBox[u * 4 + 2] = x1; unitBox[u * 4 + 3] = y1;
      var gx0 = Math.floor((x0 + 180) / 2), gx1 = Math.floor((Math.min(179.999, x1) + 180) / 2);
      var gy0 = Math.floor((y0 + 90) / 2), gy1 = Math.floor((Math.min(89.999, y1) + 90) / 2);
      for (var gx = gx0; gx <= gx1; gx++) for (var gy = gy0; gy <= gy1; gy++) {
        var key = gx * 100 + gy, list = unitGrid.get(key);
        if (!list) { list = []; unitGrid.set(key, list); }
        list.push(u);
      }
    }
  }
  function unitOfPoint(lon, lat, strict) {
    if (!unitGrid) return -1;
    var gx = Math.floor((wrap180(lon) + 180) / 2), gy = Math.floor((Math.max(-89.999, Math.min(89.999, lat)) + 90) / 2);
    var list = unitGrid.get(gx * 100 + gy) || [], lam = lon * D2R, phi = lat * D2R;
    for (var i = 0; i < list.length; i++) if (unitHolds(list[i], lam, phi)) return list[i];
    if (strict) return -1;
    var best = -1, bestD = 0.004;
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
      var l2 = unitGrid.get(((gx + dx + 180) % 180) * 100 + gy + dy) || [];
      for (i = 0; i < l2.length; i++) {
        var d = nearestVertex(geoFull[l2[i]].geometry, lon, lat);
        if (d < bestD) { bestD = d; best = l2[i]; }
      }
    }
    return best;
  }
  function nearestVertex(g, lon, lat) {
    var best = Infinity, v = toVec(lon, lat);
    var polys = !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    for (var a = 0; a < polys.length; a++) for (var b = 0; b < polys[a].length; b++) {
      var ring = polys[a][b];
      for (var k = 0; k < ring.length; k++) {
        var w = toVec(ring[k][0], ring[k][1]);
        var d = 1 - (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]);
        if (d < best) best = d;
      }
    }
    return Math.sqrt(2 * Math.max(0, best));
  }
  function cityUnit(c) {
    if (c.u === -2) c.u = unitOfPoint(c.lon, c.lat);
    return c.u;
  }

  var labelQueue = new Set(), labelTimer = 0, labelPaint = 0;
  function queueLabels(list) {
    var hit = new Set();
    list.forEach(function (c) { if (c >= 0) { labelQueue.add(c); hit.add(c); } });
    if (hit.size) countries.forEach(function (co, i) { if (isInt(co.ruler) && hit.has(co.ruler)) labelQueue.add(i); });
    clearTimeout(labelTimer);
    labelTimer = setTimeout(runLabels, 90);
  }
  var capitalAt = null;
  function runLabels() {
    freshGroups();
    capitalAt = new Map();
    for (var i = 0; i < cities.length; i++) {
      if (!cities[i].cap) continue;
      var o = cityOwner(cities[i]);
      if (o !== null && o >= 0 && !capitalAt.has(o)) capitalAt.set(o, cities[i]);
    }
    var t0 = performance.now();
    while (labelQueue.size && performance.now() - t0 < 14) {
      var c = labelQueue.values().next().value;
      labelQueue.delete(c);
      if (!countries[c]) continue;
      try { computeLabel(c); } catch (e) { countries[c].label = null; }
    }
    sortLabels();
    var now = performance.now();
    if (!labelQueue.size || now - labelPaint > 250) { labelPaint = now; scheduleRender(); }
    if (labelQueue.size) labelTimer = setTimeout(runLabels, 0);
  }
  function sortLabels() {
    labelOrder = [];
    for (var c = 0; c < countries.length; c++) if (countries[c].label) labelOrder.push(c);
    labelOrder.sort(function (a, b) { return countries[b].label.area - countries[a].label.area; });
  }
  function setLabel(co, lon, lat, fkm, lines, ang, area, size) {
    var p = lat * D2R;
    co.label = { v: toVec(lon, lat), lam: lon * D2R, phi: p, lon: lon, lat: lat, fkm: fkm, lines: lines, ang: ang, area: area, size: size, name: co.name };
  }
  function computeLabel(c) {
    var us = unitsOf[c] || [], co = countries[c];
    if (!co.alive || co.claims || !hasLand(c)) { co.label = null; return; }
    var topo = levels[0], geoms = topo.objects[objKey].geometries;
    var coords = us.length ? topojson.merge(topo, us.map(function (u) { return geoms[u]; })).coordinates : [];
    if (pieces.length) coords = withPieces(c, coords);
    var best = null, bestA = 0, allA = 0;
    coords.forEach(function (poly) {
      var a = d3.geoArea({ type: "Polygon", coordinates: poly });
      if (a > TAU) a = 2 * TAU - a;
      allA += a;
      if (a > bestA) { bestA = a; best = poly; }
    });
    var name = labelText(co.name);
    if (!best || !name) {
      if (!us.length) { co.label = null; return; }
      var cen0 = d3.geoCentroid(geoFull[us[0]]);
      setLabel(co, cen0[0], cen0[1], 4, [name], 0, 0, 20);
      return;
    }
    var cen = d3.geoCentroid({ type: "Polygon", coordinates: best });
    var proj = d3.geoAzimuthalEquidistant().rotate([-cen[0], -cen[1]]).scale(R_KM).translate([0, 0]);
    var rings = best.map(function (ring) { return ring.map(function (pt) { var q = proj(pt); return [q[0], -q[1]]; }); });
    var ext = extent(rings[0]);
    var layouts = [[name]];
    if (name.indexOf(" ") > 0) layouts.push(bestSplit(name));
    var capital = capitalAt && capitalAt.get(c), home = null;
    if (capital) { var hq = proj([capital.lon, capital.lat]); if (hq && isFinite(hq[0])) home = [hq[0], -hq[1]]; }
    function search(rs, all) {
      var axis = principalAxis(rs[0]);
      var angles = [0];
      if (axis.elong > 2.1 && Math.abs(axis.angle) > 0.25) angles.push(axis.angle);
      var best0 = null;
      layouts.forEach(function (lines) {
        var uw = 0;
        lines.forEach(function (l) { uw = Math.max(uw, unitWidth(l)); });
        var lh = CAP_H + LINE_H * (lines.length - 1), aspect = Math.max(0.5, uw / lh);
        angles.forEach(function (ang) {
          var cs = Math.cos(ang), sn = Math.sin(ang);
          var sq = rs.map(function (ring) { return ring.map(function (q) { return [(q[0] * cs + q[1] * sn) / aspect, -q[0] * sn + q[1] * cs]; }); });
          var pl = polylabel(sq);
          if (!(pl[2] > 0)) return;
          var avoid = home ? [(home[0] * cs + home[1] * sn) / aspect, -home[0] * sn + home[1] * cs] : null, dmax = pl[2];
          pl = placeLabel(sq, dmax, aspect, pl, avoid);
          var fkm = Math.SQRT2 * pl[2] / lh * 0.9;
          var score = Math.SQRT2 * Math.min(dmax, pl[2] / CENTRE_KEEP) / lh * 0.9 * (ang ? 0.62 : 1) * (lines.length > 1 ? 0.88 : 1);
          var xr = pl[0] * aspect, yr = pl[1];
          var rec = { score: score, fkm: fkm, lines: lines, ang: ang, uw: uw, lh: lh, x: xr * cs - yr * sn, y: xr * sn + yr * cs };
          if (all) all.push(rec);
          if (!best0 || score > best0.score) best0 = rec;
        });
      });
      return best0;
    }
    var top = search(rings), shape = rings, shift = [0, 0];
    var hull = clusterHull(coords, best, proj);
    if (hull) {
      var hc = ringCentroid(hull), home0 = home;
      if (home) home = [home[0] - hc[0], home[1] - hc[1]];
      var hs = hull.map(function (q) { return [q[0] - hc[0], q[1] - hc[1]]; });
      var wide = search([hs]);
      home = home0;
      if (wide) { wide.x += hc[0]; wide.y += hc[1]; }
      var isles = bestA < 0.7 * allA;
      if (wide && (!top || wide.score * (isles ? 0.8 : 0.55) > top.score) && foreignShare(wide, proj, c) < 0.06 && (isles || enclosure(wide, proj, c) >= 0.65)) { top = wide; shape = [hs]; shift = hc; }
    }
    if (!top) {
      setLabel(co, cen[0], cen[1], 4, [name], 0, bestA * R_KM * R_KM, ext);
      return;
    }
    function spotNear(rs, lines, ang, tx, ty) {
      var uw = 0;
      lines.forEach(function (l) { uw = Math.max(uw, unitWidth(l)); });
      var lh = CAP_H + LINE_H * (lines.length - 1), aspect = Math.max(0.5, uw / lh), cs = Math.cos(ang), sn = Math.sin(ang);
      var turn = function (q) { var x = q[0] - tx, y = q[1] - ty; return [(x * cs + y * sn) / aspect, -x * sn + y * cs]; };
      var sq = rs.map(function (ring) { return ring.map(turn); });
      var pl = polylabel(sq);
      if (!(pl[2] > 0)) return null;
      var at = nearCentre(sq, pl[2] * 0.55, aspect, pl, home ? turn(home) : null, pl[2]);
      if (!at) return null;
      var xr = at[0] * aspect, yr = at[1];
      return { score: 0, fkm: Math.SQRT2 * at[2] / lh * 0.9, lines: lines, ang: ang, uw: uw, lh: lh, x: xr * cs - yr * sn + tx, y: xr * sn + yr * cs + ty };
    }
    function bendFor(t, sh, sf) {
      var local = { lines: t.lines, ang: t.ang, fkm: t.fkm, x: t.x - sf[0], y: t.y - sf[1] };
      var b = bendLabel(sh, local, cen[1], home ? [home[0] - sf[0], home[1] - sf[1]] : null);
      if (!b) return null;
      b.x += sf[0]; b.y += sf[1];
      b.arc = b.arc.map(function (q) { return [q[0] + sf[0], q[1] + sf[1]]; });
      return b;
    }
    function sameSpot(a, b) {
      return a.lines.length === b.lines.length && Math.abs(a.ang - b.ang) < 0.1 && Math.hypot(a.x - b.x, a.y - b.y) < 0.4 * Math.min(a.uw * a.fkm, b.uw * b.fkm);
    }
    var bent0 = pal.antique && !UNBENDABLE.test(name) ? bendFor(top, shape, shift) : null;
    var cands = [{ t: top, shape: shape, bent: bent0 }], want = isInt(co.spot) && co.spot > 0 ? co.spot : 0;
    if (want) {
      if (bent0) cands.push({ t: top, shape: shape, bent: null });
      var more = [];
      search(rings, more);
      (top.ang ? [0, top.ang] : [0]).forEach(function (ang) {
        var cs = Math.cos(ang), sn = Math.sin(ang), x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        rings[0].forEach(function (q) {
          var x = q[0] * cs + q[1] * sn, y = -q[0] * sn + q[1] * cs;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        });
        layouts.forEach(function (lines) {
          [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]].forEach(function (k) {
            var u = (x0 + x1) / 2 + k[0] * (x1 - x0), v = (y0 + y1) / 2 + k[1] * (y1 - y0);
            var t = spotNear(rings, lines, ang, u * cs - v * sn, u * sn + v * cs);
            if (t) more.push(t);
          });
        });
      });
      coords.filter(function (poly) { return poly !== best; }).map(function (poly) {
        var a = d3.geoArea({ type: "Polygon", coordinates: poly });
        return { poly: poly, a: a > TAU ? 2 * TAU - a : a };
      }).filter(function (q) { return q.a > 0.12 * bestA && d3.geoDistance(d3.geoCentroid({ type: "Polygon", coordinates: q.poly }), proj.invert([top.x, -top.y])) * R_KM < 2500; }).sort(function (a, b) { return b.a - a.a; }).slice(0, 2).forEach(function (q) {
        var prs = q.poly.map(function (ring) { return ring.map(function (pt) { var r = proj(pt); return [r[0], -r[1]]; }); });
        search(prs, more);
      });
      var most = 0;
      more.forEach(function (t) { most = Math.max(most, t.fkm); });
      more.filter(function (t) { return t.fkm >= 0.4 * Math.min(top.fkm, most); }).sort(function (a, b) { return b.fkm - a.fkm; }).forEach(function (t) {
        if (cands.length >= 8) return;
        if (cands.some(function (q) { return sameSpot(q.t, t); })) return;
        if (foreignShare(t, proj, c) >= 0.06) return;
        cands.push({ t: t, shape: rings, bent: null });
      });
    }
    var pick = cands[want % cands.length];
    var ll = proj.invert([pick.t.x, -pick.t.y]);
    setLabel(co, ll[0], ll[1], pick.t.fkm, pick.t.lines, pick.t.ang, bestA * R_KM * R_KM, ext);
    co.label.sea = pick.shape !== rings;
    co.label.spots = want ? cands.length : 0;
    var bent = pick.bent;
    if (!bent) return;
    var bl = proj.invert([bent.x, -bent.y]);
    co.label.bent = { v: toVec(bl[0], bl[1]), lam: bl[0] * D2R, phi: bl[1] * D2R, fkm: bent.fkm, arc: bent.arc.map(function (q) {
      var g = proj.invert([q[0], -q[1]]);
      return { v: toVec(g[0], g[1]), lam: g[0] * D2R, phi: g[1] * D2R };
    }) };
  }
  function ringCentroid(ring) {
    var a = 0, x = 0, y = 0;
    for (var i = 0; i + 1 < ring.length; i++) {
      var p = ring[i], q = ring[i + 1], k = p[0] * q[1] - q[0] * p[1];
      a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k;
    }
    return a ? [x / (3 * a), y / (3 * a)] : [0, 0];
  }
  function clusterHull(coords, best, proj) {
    var parts = [];
    coords.forEach(function (poly) {
      var pts = poly[0].map(function (pt) { var q = proj(pt); return q && isFinite(q[0]) ? [q[0], -q[1]] : null; }).filter(Boolean);
      if (pts.length < 3) return;
      var bb = [Infinity, Infinity, -Infinity, -Infinity];
      pts.forEach(function (q) { if (q[0] < bb[0]) bb[0] = q[0]; if (q[1] < bb[1]) bb[1] = q[1]; if (q[0] > bb[2]) bb[2] = q[0]; if (q[1] > bb[3]) bb[3] = q[1]; });
      parts.push({ pts: pts, bb: bb, main: poly === best });
    });
    var inn = parts.filter(function (q) { return q.main; });
    if (!inn.length) return null;
    var box = inn[0].bb.slice(), grew = true, GAP = 600;
    var rest = parts.filter(function (q) { return !q.main; });
    while (grew) {
      grew = false;
      rest = rest.filter(function (q) {
        var gx = Math.max(0, q.bb[0] - box[2], box[0] - q.bb[2]), gy = Math.max(0, q.bb[1] - box[3], box[1] - q.bb[3]);
        if (Math.hypot(gx, gy) > GAP) return true;
        inn.push(q); grew = true;
        box = [Math.min(box[0], q.bb[0]), Math.min(box[1], q.bb[1]), Math.max(box[2], q.bb[2]), Math.max(box[3], q.bb[3])];
        return false;
      });
    }
    var all = [];
    inn.forEach(function (q) { for (var i = 0; i < q.pts.length; i++) all.push(q.pts[i]); });
    all.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cross = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var lower = [], upper = [], i;
    for (i = 0; i < all.length; i++) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], all[i]) <= 0) lower.pop(); lower.push(all[i]); }
    for (i = all.length - 1; i >= 0; i--) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], all[i]) <= 0) upper.pop(); upper.push(all[i]); }
    var hull = lower.slice(0, -1).concat(upper.slice(0, -1));
    if (hull.length < 3) return null;
    hull.push(hull[0]);
    return hull;
  }
  function foreignShare(t, proj, c) {
    var line = t.lines.length, w = t.uw * t.fkm, h = t.lh * t.fkm, cs = Math.cos(t.ang), sn = Math.sin(t.ang), bad = 0, n = 0;
    for (var i = 0; i < 9; i++) for (var j = 0; j < 3 + line; j++) {
      var u = (i / 8 - 0.5) * w, v = (j / (2 + line) - 0.5) * h;
      var x = t.x + u * cs - v * sn, y = t.y + u * sn + v * cs, g = proj.invert([x, -y]);
      if (!g || !isFinite(g[0])) continue;
      var o = visibleOwnerLL(g[0], g[1]);
      n++;
      if (o !== SEA && o !== c) bad++;
    }
    return n ? bad / n : 1;
  }
  function enclosure(t, proj, c) {
    var reach = Math.max(t.uw, t.lh) * t.fkm * 1.3, step = Math.max(12, reach / 90), hit = 0, N = 16;
    for (var k = 0; k < N; k++) {
      var a = k / N * TAU, dx = Math.cos(a), dy = Math.sin(a);
      for (var r = step; r <= reach; r += step) {
        var g = proj.invert([t.x + dx * r, -(t.y + dy * r)]);
        if (g && isFinite(g[0]) && visibleOwnerLL(g[0], g[1]) === c) { hit++; break; }
      }
    }
    return hit / N;
  }
  var CENTRE_KEEP = 0.78;
  var UNBENDABLE = /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0FFF\u1000-\u109F\u1780-\u17FF\uFB1D-\uFDFF\uFE70-\uFEFF]|\p{M}/u;
  function clearOf(avoid, x, y, d) {
    if (!avoid) return true;
    var hs = 0.64 * d, dx = x - avoid[0];
    return Math.abs(y - avoid[1]) >= 2.3 * hs || -dx >= 1.4 * hs || dx >= 2.8 * hs;
  }
  function placeLabel(rings, dmax, aspect, start, avoid) {
    var at = nearCentre(rings, dmax * CENTRE_KEEP, aspect, start, avoid, Infinity);
    if (!avoid) return at || start;
    var best = null, bestScore = -1;
    var weigh = function (c) {
      if (!c) return;
      var sc = c[2] * Math.exp(-Math.hypot(c[0] * aspect, c[1]) / (4 * dmax));
      if (sc > bestScore) { bestScore = sc; best = c; }
    };
    weigh(at);
    [0.62, 0.48].forEach(function (k) { var t = dmax * k; weigh(nearCentre(rings, t, aspect, start, avoid, t)); });
    return best || nearCentre(rings, dmax * CENTRE_KEEP, aspect, start, null, Infinity) || start;
  }
  function nearCentre(rings, tau, aspect, start, avoid, cap) {
    var ext = rings[0], minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < ext.length; i++) {
      var p = ext[i];
      if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1];
    }
    var w = maxX - minX, h = maxY - minY, size = Math.min(w, h);
    var d0 = Math.min(start[2], cap);
    var best = clearOf(avoid, start[0], start[1], d0) ? { x: start[0], y: start[1], d: d0, dist: Math.hypot(start[0] * aspect, start[1]) } : { x: start[0], y: start[1], d: d0, dist: Infinity };
    if (!(size > 0) || best.dist === 0) return best.dist === Infinity ? null : [best.x, best.y, best.d];
    var precision = Math.max(w, h) / 150, heap = [];
    function push(c) {
      heap.push(c);
      var i = heap.length - 1;
      while (i > 0) { var j = (i - 1) >> 1; if (heap[j].lb <= heap[i].lb) break; var t = heap[i]; heap[i] = heap[j]; heap[j] = t; i = j; }
    }
    function pop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        var i = 0;
        for (;;) {
          var l = 2 * i + 1, r = l + 1, m = i;
          if (l < heap.length && heap[l].lb < heap[m].lb) m = l;
          if (r < heap.length && heap[r].lb < heap[m].lb) m = r;
          if (m === i) break;
          var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m;
        }
      }
      return top;
    }
    function cell(x, y, half) {
      return { x: x, y: y, h: half, d: signedDistance(x, y, rings), lb: Math.hypot(Math.max(0, Math.abs(x) - half) * aspect, Math.max(0, Math.abs(y) - half)) };
    }
    var half = size / 2;
    for (var x = minX; x < maxX; x += size) for (var y = minY; y < maxY; y += size) push(cell(x + half, y + half, half));
    var guard = 0;
    while (heap.length && guard++ < 6000) {
      var c = pop();
      if (c.lb >= best.dist) break;
      if (c.d + c.h * Math.SQRT2 < tau) continue;
      if (c.d >= tau && clearOf(avoid, c.x, c.y, Math.min(c.d, cap))) {
        var dist = Math.hypot(c.x * aspect, c.y);
        if (dist < best.dist) best = { x: c.x, y: c.y, d: Math.min(c.d, cap), dist: dist };
      }
      if (c.h * 2 <= precision) continue;
      half = c.h / 2;
      push(cell(c.x - half, c.y - half, half));
      push(cell(c.x + half, c.y - half, half));
      push(cell(c.x - half, c.y + half, half));
      push(cell(c.x + half, c.y + half, half));
    }
    return best.dist === Infinity ? null : [best.x, best.y, best.d];
  }
  function bendLabel(rings, straight, lat, home) {
    var best = null, lines = straight.lines, ang = straight.ang, uw = 0;
    lines.forEach(function (l) { uw = Math.max(uw, unitWidth(l)); });
    var lh = CAP_H + LINE_H * (lines.length - 1), aspect = Math.max(0.5, uw / lh), wkm = uw * straight.fkm;
    var cs = Math.cos(ang), sn = Math.sin(ang);
    [1, -1].forEach(function (side) {
      [1.6, 2.6].forEach(function (k) {
        var rho = k * wkm, torn = false;
        var sq = rings.map(function (ring) {
          var prev = null;
          return ring.map(function (q) {
            var x = q[0] * cs + q[1] * sn, y = -q[0] * sn + q[1] * cs, dy = y - side * rho;
            var th = Math.atan2(x, -side * dy), r = Math.max(1e-6, Math.sqrt(x * x + dy * dy));
            if (prev !== null && Math.abs(th - prev) > Math.PI) torn = true;
            prev = th;
            return [th * rho / aspect, side * rho * Math.log(rho / r)];
          });
        });
        if (torn) return;
        var pl = polylabel(sq);
        if (!(pl[2] > 0)) return;
        var avoid = null;
        if (home) {
          var hx = home[0] * cs + home[1] * sn, hy = -home[0] * sn + home[1] * cs, hd = hy - side * rho;
          avoid = [Math.atan2(hx, -side * hd) * rho / aspect, side * rho * Math.log(rho / Math.max(1e-6, Math.hypot(hx, hd)))];
        }
        pl = placeLabel(sq, pl[2], aspect, pl, avoid);
        var r = rho * Math.exp(-side * pl[1] / rho), th0 = pl[0] * aspect / rho;
        var at = function (t, rr) {
          var px = rr * Math.sin(t), py = side * rho - side * rr * Math.cos(t);
          return [px * cs - py * sn, px * sn + py * cs];
        };
        var fkm = Math.SQRT2 * pl[2] * (r / rho) / lh * 0.9;
        for (var tries = 0; tries < 3; tries++, fkm *= 0.85) {
          var score = fkm * ((side > 0) === (lat >= 0) ? 1.08 : 1);
          if (best && score <= best.score) return;
          if (r < 1.05 * uw * fkm) continue;
          var half = uw * fkm / 2 / r, hh = lh * fkm / 2, inside = true;
          for (var i = -2; i <= 2 && inside; i++) for (var j = -1; j <= 1 && inside; j += 2) {
            var q = at(th0 + i * half / 2, r + j * hh);
            if (!inRings(rings, q[0], q[1])) inside = false;
          }
          if (!inside) continue;
          var a = at(th0, r);
          best = { score: score, fkm: fkm, x: a[0], y: a[1], arc: [at(th0 - half, r), at(th0 + half, r)] };
          return;
        }
      });
    });
    return best && best.fkm >= straight.fkm * 0.8 ? best : null;
  }
  function inRings(rings, x, y) {
    var inside = false;
    for (var k = 0; k < rings.length; k++) {
      var ring = rings[k];
      for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        var a = ring[i], b = ring[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
    }
    return inside;
  }
  function extent(ring) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < ring.length; i++) {
      var p = ring[i];
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }
    return Math.max(maxX - minX, maxY - minY) || 20;
  }
  function principalAxis(ring) {
    var n = ring.length, mx = 0, my = 0;
    for (var i = 0; i < n; i++) { mx += ring[i][0]; my += ring[i][1]; }
    mx /= n; my /= n;
    var sxx = 0, syy = 0, sxy = 0;
    for (i = 0; i < n; i++) { var dx = ring[i][0] - mx, dy = ring[i][1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    var angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    var m = (sxx + syy) / 2, d = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
    var l1 = m + d, l2 = Math.max(1e-9, m - d);
    return { angle: angle, elong: Math.sqrt(l1 / l2) };
  }
  function polylabel(rings) {
    var ext = rings[0], minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < ext.length; i++) {
      var p = ext[i];
      if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1];
    }
    var w = maxX - minX, h = maxY - minY, size = Math.min(w, h);
    if (!(size > 0)) return [minX, minY, 0];
    var precision = Math.max(w, h) / 150;
    var heap = [];
    function push(c) {
      heap.push(c);
      var i = heap.length - 1;
      while (i > 0) { var j = (i - 1) >> 1; if (heap[j].max >= heap[i].max) break; var t = heap[i]; heap[i] = heap[j]; heap[j] = t; i = j; }
    }
    function pop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        var i = 0;
        for (;;) {
          var l = 2 * i + 1, r = l + 1, m = i;
          if (l < heap.length && heap[l].max > heap[m].max) m = l;
          if (r < heap.length && heap[r].max > heap[m].max) m = r;
          if (m === i) break;
          var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m;
        }
      }
      return top;
    }
    function cell(x, y, half) { var d = signedDistance(x, y, rings); return { x: x, y: y, h: half, d: d, max: d + half * Math.SQRT2 }; }
    var half = size / 2;
    for (var x = minX; x < maxX; x += size) for (var y = minY; y < maxY; y += size) push(cell(x + half, y + half, half));
    var best = cell(minX + w / 2, minY + h / 2, 0);
    var cen = ringCentroid(ext);
    if (cen) { var cc = cell(cen[0], cen[1], 0); if (cc.d > best.d) best = cc; }
    var guard = 0;
    while (heap.length && guard++ < 5000) {
      var c = pop();
      if (c.d > best.d) best = c;
      if (c.max - best.d <= precision) continue;
      half = c.h / 2;
      push(cell(c.x - half, c.y - half, half));
      push(cell(c.x + half, c.y - half, half));
      push(cell(c.x - half, c.y + half, half));
      push(cell(c.x + half, c.y + half, half));
    }
    return [best.x, best.y, Math.max(0, best.d)];
  }
  function ringCentroid(ring) {
    var area = 0, x = 0, y = 0;
    for (var i = 0, n = ring.length, j = n - 1; i < n; j = i++) {
      var a = ring[i], b = ring[j], f = a[0] * b[1] - b[0] * a[1];
      x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; area += f * 3;
    }
    return area ? [x / area, y / area] : null;
  }
  function signedDistance(x, y, rings) {
    var inside = false, minSq = Infinity;
    for (var k = 0; k < rings.length; k++) {
      var ring = rings[k];
      for (var i = 0, n = ring.length, j = n - 1; i < n; j = i++) {
        var a = ring[i], b = ring[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        var sx = a[0], sy = a[1], dx = b[0] - sx, dy = b[1] - sy;
        if (dx !== 0 || dy !== 0) {
          var t = ((x - sx) * dx + (y - sy) * dy) / (dx * dx + dy * dy);
          if (t > 1) { sx = b[0]; sy = b[1]; } else if (t > 0) { sx += dx * t; sy += dy * t; }
        }
        dx = x - sx; dy = y - sy;
        var dsq = dx * dx + dy * dy;
        if (dsq < minSq) minSq = dsq;
      }
    }
    return (inside ? 1 : -1) * Math.sqrt(minSq);
  }

  var pointers = new Map();
  var drag = null, pinch = null, inertia = null, stroke = null, cityDrag = null, spaceDown = false;
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("mousedown", function (e) { if (e.button === 1) e.preventDefault(); });
  function degPerPx() { return 180 / (Math.PI * projection.scale()); }
  function dist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }
  function panBy(dx, dy) {
    if (flat) {
      view.lon -= dx / FB.k / D2R;
      view.lat += dy / FB.k / D2R;
    } else {
      var s = degPerPx();
      view.lon -= dx * s; view.lat += dy * s;
    }
    applyView();
  }
  function dragView(d, dx, dy) {
    if (flat) {
      view.lon = d.lon - dx / FB.k / D2R;
      view.lat = d.lat + dy / FB.k / D2R;
    } else {
      var s = degPerPx();
      view.lon = d.lon - dx * s; view.lat = d.lat + dy * s;
    }
    applyView();
  }
  function cancelCityDrag() {
    if (!cityDrag) return;
    if (cityDrag.moved && cityIndex.get(cityDrag.city.id) === cityDrag.city) restoreCity(cityDrag.city, cityDrag.from);
    cityDrag = null;
    scheduleRender();
  }
  function blurPanelInput() {
    var ae = document.activeElement;
    if (ae && ae !== canvas && panel.contains(ae) && (ae.tagName === "INPUT" || ae.tagName === "SELECT" || ae.tagName === "TEXTAREA")) ae.blur();
  }

  canvas.addEventListener("pointerdown", function (e) {
    var mouse = e.pointerType === "mouse";
    if (mouse && e.button > 2) return;
    blurPanelInput();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stopInertia(); stopFly(); hideTip();
    if (pointers.size === 2) {
      if (stroke) endStroke();
      cancelLasso();
      cancelCityDrag();
      drag = null;
      canvas.classList.remove("is-dragging");
      var pts = Array.from(pointers.values());
      pinch = { d: dist(pts[0], pts[1]), zoom: view.zoom, mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
      return;
    }
    if (pointers.size > 2) return;
    if (mouse) canvas.focus({ preventScroll: true });
    var turn = mouse && (e.button !== 0 || e.shiftKey || spaceDown);
    if (!turn && ui.tool === "draw") {
      if (mouse && e.altKey) { pickUp(e.clientX, e.clientY); return; }
      startLasso(e.clientX, e.clientY);
      return;
    }
    var c = !turn && ui.tool !== "paint" ? cityAt(e.clientX, e.clientY, !mouse) : null;
    if (c && c === ui.city) { cityDrag = { city: c, x: e.clientX, y: e.clientY, moved: false, from: citySnapshot(c) }; return; }
    if (!turn && ui.tool === "paint" && mouse) {
      if (e.altKey) { pickUp(e.clientX, e.clientY); return; }
      startStroke(e.clientX, e.clientY);
      return;
    }
    drag = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat, moved: false, turnOnly: turn,
      lastT: e.timeStamp || performance.now(), vx: 0, vy: 0, alt: e.altKey, city: c };
    canvas.classList.add("is-dragging");
  });

  canvas.addEventListener("pointermove", function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var nd = dist(pts[0], pts[1]);
      var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      panBy(mx - pinch.mx, my - pinch.my);
      pinch.mx = mx; pinch.my = my;
      zoomAt(pinch.zoom * nd / pinch.d, mx, my, true);
      moving();
      return;
    }
    if (cityDrag) {
      if (cityIndex.get(cityDrag.city.id) !== cityDrag.city) { cityDrag = null; return; }
      if (!cityDrag.moved && Math.hypot(e.clientX - cityDrag.x, e.clientY - cityDrag.y) < 4) return;
      cityDrag.moved = true;
      var ll = lonLatAt(e.clientX, e.clientY);
      if (ll) placeCity(cityDrag.city, ll[0], ll[1]);
      scheduleRender();
      return;
    }
    if (lasso) {
      if (pointers.size <= 1) addLassoPoint(e.clientX, e.clientY);
      return;
    }
    if (stroke) {
      paintAlong(stroke.x, stroke.y, e.clientX, e.clientY);
      stroke.x = e.clientX; stroke.y = e.clientY;
      return;
    }
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      var pl = view.lon, pt = view.lat;
      dragView(drag, dx, dy);
      var now = e.timeStamp || performance.now(), dt = now - drag.lastT;
      if (dt > 100) { drag.vx = 0; drag.vy = 0; }
      else if (dt > 0) {
        var step = Math.max(dt, 8);
        drag.vx = 0.6 * drag.vx + 0.4 * (wrap180(view.lon - pl) / step);
        drag.vy = 0.6 * drag.vy + 0.4 * ((view.lat - pt) / step);
      }
      drag.lastT = now;
      moving();
      return;
    }
    hover(e.clientX, e.clientY);
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) { interacting = 0; scheduleRender(); }
      return;
    }
    if (cityDrag) {
      var cd = cityDrag; cityDrag = null;
      if (cityIndex.get(cd.city.id) !== cd.city) { scheduleRender(); return; }
      if (e.type === "pointercancel") { if (cd.moved) restoreCity(cd.city, cd.from); scheduleRender(); return; }
      if (cd.moved) {
        pushStep(T("Moving a city"), [{ t: "city", id: cd.city.id, from: cd.from, to: citySnapshot(cd.city) }]);
        selectCity(cd.city);
        changed();
      } else selectCity(cd.city);
      return;
    }
    if (lasso) { if (e.type === "pointercancel") cancelLasso(); else finishLasso(); return; }
    if (stroke) { endStroke(); return; }
    if (!drag) return;
    var d = drag; drag = null;
    canvas.classList.remove("is-dragging");
    if (!d.moved) {
      if (e.type !== "pointercancel" && !d.turnOnly) {
        if (d.city && cityIndex.get(d.city.id) === d.city) selectCity(d.city);
        else click(e.clientX, e.clientY, d);
      }
      return;
    }
    var since = (e.timeStamp || performance.now()) - d.lastT;
    var cap = 2 * (flat ? 1 / (FB.k * D2R) : degPerPx()), speed = Math.hypot(d.vx, d.vy);
    if (speed > cap) { d.vx *= cap / speed; d.vy *= cap / speed; }
    if (!reduceMotion && since < 60 && Math.hypot(d.vx, d.vy) > 0.002) startInertia(d.vx, d.vy);
    else { interacting = 0; scheduleRender(); }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("lostpointercapture", function (e) { pointers.delete(e.pointerId); });
  canvas.addEventListener("pointerleave", function () { if (!drag && !stroke && !cityDrag && !lasso) { setHover(-1); hideTip(); } });

  function startInertia(vx, vy) {
    inertia = { vx: vx, vy: vy, t: performance.now() };
    interacting = 1;
    requestAnimationFrame(inertiaStep);
  }
  function inertiaStep() {
    if (!inertia) return;
    var now = performance.now(), dt = Math.min(40, now - inertia.t); inertia.t = now;
    view.lon += inertia.vx * dt; view.lat += inertia.vy * dt;
    var decay = Math.pow(0.0025, dt / 1000);
    inertia.vx *= decay; inertia.vy *= decay;
    applyView();
    if (Math.hypot(inertia.vx, inertia.vy) < 0.0004) { inertia = null; interacting = 0; scheduleRender(); settled(); return; }
    scheduleRender();
    requestAnimationFrame(inertiaStep);
  }
  function stopInertia() { if (inertia) { inertia = null; interacting = 0; } }

  function zoomAt(zoom, x, y, noSettle) {
    var before = lonLatAt(x, y);
    view.zoom = zoom;
    applyView();
    if (before) {
      if (flat) {
        view.lon = before[0] - (x - cx) / FB.k / D2R;
        view.lat = before[1] + (y - cy) / FB.k / D2R;
        applyView();
      } else {
        for (var i = 0; i < 2; i++) {
          var after = projection([before[0], before[1]]);
          if (!after) break;
          var s = degPerPx();
          view.lon -= (x - after[0]) * s;
          view.lat += (y - after[1]) * s;
          applyView();
        }
      }
    }
    if (!noSettle) moving();
  }
  // No page zoom on a touch screen (see the note on touch-action in app.css): Safari's own pinch events are refused wherever they
  // begin. A Mac's trackpad, which sends them too, is left alone.
  if (navigator.maxTouchPoints > 0) ["gesturestart", "gesturechange", "gestureend"].forEach(function (type) {
    document.addEventListener(type, function (e) { e.preventDefault(); }, { passive: false });
  });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    stopInertia(); stopFly(); hideTip();
    var f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016));
    zoomAt(view.zoom * f, e.clientX, e.clientY);
  }, { passive: false });
  $("zoom-in").addEventListener("click", function () { stopFly(); zoomAt(view.zoom * 1.5, cx, cy); });
  $("zoom-out").addEventListener("click", function () { stopFly(); zoomAt(view.zoom / 1.5, cx, cy); });

  canvas.addEventListener("keydown", function (e) {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    var step = 6 / Math.sqrt(view.zoom);
    if (e.key === "ArrowLeft") view.lon -= step;
    else if (e.key === "ArrowRight") view.lon += step;
    else if (e.key === "ArrowUp") view.lat += step;
    else if (e.key === "ArrowDown") view.lat -= step;
    else if (e.key === "+" || e.key === "=") { zoomAt(view.zoom * 1.3, cx, cy); return; }
    else if (e.key === "-" || e.key === "_") { zoomAt(view.zoom / 1.3, cx, cy); return; }
    else return;
    e.preventDefault();
    applyView(); moving();
  });

  function click(x, y, d) {
    var ll = lonLatAt(x, y);
    if (ui.tool === "paint") {
      if (!ll) return;
      if (d.alt) { pickUp(x, y); return; }
      startStroke(x, y);
      endStroke();
      return;
    }
    if (ui.tool === "city") {
      if (!ll) return;
      addCity(ll[0], ll[1]);
      return;
    }
    if (ui.tool === "draw") return;
    var u = ll ? unitAt(x, y) : -1;
    if (u < 0) { ui.country = -1; ui.region = -1; ui.piece = null; ui.city = null; renderPanel(); scheduleRender(); return; }
    var pc = pieceAt(x, y, u);
    ui.city = null;
    ui.piece = pc;
    ui.region = pc ? -1 : u;
    ui.country = pc ? pc.owner : owner[u];
    renderPanel();
    scheduleRender();
  }

  function brushWord(name) { return T("Giving land to {name}", { name: name }); }
  function takeClaim(o) {
    if (isDispute(o)) ui.claims = claimantsOf(o);
    else {
      var cl = liveClaims(), at = cl.indexOf(o);
      if (at >= 0) cl.splice(at, 1); else cl.push(o);
      ui.claims = cl;
    }
    var now = liveClaims();
    toast(now.length ? (now.length > 1 ? T("Disputed between {names}", { names: claimNames(now) }) : T("Claimed by {names}: add another claimant", { names: claimNames(now) })) : T("No claimants yet"));
  }
  function disputeNow() {
    var cl = liveClaims(), d = findDispute(cl);
    if (d >= 0) return { c: d, op: null };
    var op = createCountry("Disputed", 0, cl);
    return { c: op.c, op: op };
  }
  function pickUp(x, y) {
    var pk = pickAt(x, y);
    if (pk.u < 0) return;
    if (ui.dispute) { if (pk.o >= 0) takeClaim(pk.o); renderPanel(); scheduleRender(); return; }
    if (pk.o < 0) { ui.erase = true; toast(T("Leaving land unclaimed")); }
    else { ui.erase = false; ui.dispute = false; ui.country = pk.o; toast(brushWord(countries[ui.country].name)); }
    renderPanel();
    scheduleRender();
  }
  function pickBrushAt(x, y) {
    var pk = pickAt(x, y);
    if (ui.dispute) {
      if (pk.u >= 0 && pk.o >= 0) { takeClaim(pk.o); renderPanel(); scheduleRender(); }
      return;
    }
    if (pk.u >= 0 && pk.o >= 0) {
      ui.country = pk.o; ui.erase = false; ui.dispute = false;
      toast(brushWord(countries[ui.country].name));
      renderPanel(); scheduleRender();
    }
  }

  function startStroke(x, y) {
    if (brush() === null) { pickBrushAt(x, y); return; }
    var made = brush() === NEW_DISPUTE ? disputeNow().op : null;
    stroke = { x: x, y: y, changes: new Map(), touched: new Set(), fresh: new Map(), pieceFrom: null, caps: capOwners(), made: made };
    canvas.classList.add("is-painting");
    paintAt(x, y);
  }
  function paintAt(x, y) {
    var u = unitAt(x, y);
    if (u < 0) return;
    var to = brush();
    if (to === null) return;
    freshGroups();
    var pc = pieceAt(x, y, u), vo = pc ? pc.owner : owner[u];
    if (to >= 0 && !stroke.fresh.has(to)) {
      stroke.fresh.set(to, !hasLand(to) && DEFAULT_NAME.test(countries[to].name) ? { u: u, whole: ui.whole && vo >= 0 ? vo : -1 } : null);
    }
    if (ui.whole && vo >= 0) {
      (unitsOf[vo] || []).slice().forEach(function (q) { assign(q, to); });
      pieces.slice().forEach(function (p) { if (p.owner === vo) assignPiece(p, to); });
      return;
    }
    var ru = regionUnits(u);
    if (pc) cutPieces(ru);
    ru.slice().forEach(function (q) { assign(q, to); });
  }
  function cutPieces(us) {
    var set = new Set(us), coords = [];
    us.forEach(function (q) { var g = geoFull[q].geometry; if (g.type === "Polygon") coords.push(g.coordinates); else g.coordinates.forEach(function (c) { coords.push(c); }); });
    if (!coords.length) return;
    var after = [], cut = false;
    pieces.forEach(function (p) {
      var cover = shapeCover(p.shape).units, hit = false;
      for (var i = 0; i < cover.length; i++) if (set.has(cover[i])) { hit = true; break; }
      if (!hit) { after.push(p); return; }
      var rest;
      try { rest = cleanPolys(PC.difference(p.shape.polys, coords)); } catch (e) { after.push(p); return; }
      cut = true;
      stroke.touched.add(p.owner);
      if (rest.length) after.push({ id: ++pieceSeq, owner: p.owner, shape: makeShape(rest), edges: null });
    });
    if (!cut) return;
    if (!stroke.pieceFrom) stroke.pieceFrom = pieces;
    pieces = after;
    piecesChanged();
  }
  function assignPiece(p, to) {
    if (p.owner === to) return;
    if (!stroke.pieceFrom) { stroke.pieceFrom = pieces; pieces = pieces.slice(); }
    var i = pieces.indexOf(p);
    if (i < 0) return;
    stroke.touched.add(p.owner); stroke.touched.add(to);
    pieces[i] = withOwner(p, to);
    piecesChanged();
  }
  function assign(u, to) {
    if (owner[u] === to) return;
    if (!stroke.changes.has(u)) stroke.changes.set(u, owner[u]);
    var was = owner[u];
    stroke.touched.add(was); stroke.touched.add(to);
    owner[u] = to;
    if (!stroke.merged && stroke.changes.size > 400) { stroke.merged = true; touchShapes(Array.from(stroke.touched).concat([UNCLAIMED])); }
    ownersChanged([was, to], !stroke.merged);
    scheduleRender();
  }
  function paintAlong(x0, y0, x1, y1) {
    var n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
    for (var i = 1; i <= n; i++) paintAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
  }
  function endStroke() {
    var s = stroke; stroke = null;
    canvas.classList.remove("is-painting");
    if (!s) return;
    if (!s.merged && s.changes.size) touchShapes(Array.from(s.touched).concat([UNCLAIMED]));
    var ps = [], from = [], to = [];
    s.changes.forEach(function (f, u) { if (owner[u] !== f) { ps.push(u); from.push(f); to.push(owner[u]); } });
    var ops = [];
    if (ps.length) ops.push({ t: "own", ps: ps, from: from, to: to, g: geomGen });
    if (s.pieceFrom) ops.push({ t: "pieces", from: s.pieceFrom, to: pieces });
    if (s.made) {
      if (ops.length) ops.unshift(s.made);
      else { countries[s.made.c].alive = false; groupsDirty = true; countriesVersion++; }
    }
    if (!ops.length) return;
    var label = s.made || isDispute(brush()) ? T("Making land disputed") : T("Painting");
    s.fresh.forEach(function (info, c) {
      if (!info || !countries[c] || !countries[c].alive) return;
      freshGroups();
      if (!hasLand(c)) return;
      var name = info.whole >= 0 && countries[info.whole] ? countries[info.whole].name : regionTitle(info.u);
      if (name) {
        var co = countries[c], before = { name: co.name, color: co.color };
        co.name = uniqueName(name, c);
        ops.push({ t: "country", c: c, from: before, to: { name: co.name, color: co.color } });
        countriesVersion++;
        label = T("Founding {name}", { name: co.name });
      }
      var capOp = chooseCapital(c);
      if (capOp) ops.push(capOp);
    });
    demoteCaptured(s.caps, ops);
    pushStep(label, ops);
    queueLabels(Array.from(s.touched));
    changed();
  }

  var hoverRAF = 0, hoverAt = null, hoverLater = false;
  function hover(x, y) {
    if (!canHover) return;
    hoverAt = [x, y];
    if (interacting || inertia) { hoverLater = true; return; }
    if (hoverRAF) return;
    hoverRAF = requestAnimationFrame(function () {
      hoverRAF = 0;
      var x = hoverAt[0], y = hoverAt[1];
      var city = ui.tool !== "paint" && ui.tool !== "draw" ? cityAt(x, y) : null;
      canvas.classList.toggle("is-over-city", !!city && city !== ui.city);
      canvas.classList.toggle("is-over-picked", !!city && city === ui.city);
      if (city) {
        setHover(-1);
        showTip(x, y, city.name, city.cap ? T("Capital") : null, city === ui.city ? T("drag to move") : T(canHover ? "click to pick, then drag to move" : "tap to pick, then drag to move"));
        return;
      }
      var u = unitAt(x, y), hp = u >= 0 ? pieceAt(x, y, u) : null;
      setHover(u, hp);
      if (u < 0) { hideTip(); return; }
      var o = hp ? hp.owner : owner[u], main = isDispute(o) ? disputeTitle(o) : o >= 0 ? countries[o].name : T("Unclaimed land");
      var note = null, pickNote = ui.dispute ? T("click to add as a claimant") : T("click to give land to this country");
      if (ui.tool === "paint") {
        var to = brush();
        if (to === null) note = pickNote;
        else if (o !== to) note = to === NEW_DISPUTE || isDispute(to) ? T("to land disputed between {names}", { names: claimNames(liveClaims()) }) : to >= 0 ? T("to {name}", { name: countries[to].name }) : T("to unclaimed land");
      } else if (ui.tool === "draw") {
        if (brush() === null) note = pickNote;
      } else if (ui.tool === "city") note = T("click to found a city here");
      showTip(x, y, main, hp && !(ui.tool === "paint" && !ui.whole) ? T("Drawn land, {name}", { name: regionName(u) }) : regionName(u), note);
    });
  }
  function settled() {
    if (!hoverLater || !hoverAt || drag || inertia) return;
    hoverLater = false;
    hover(hoverAt[0], hoverAt[1]);
  }
  function setHover(u, hp) {
    hp = hp || null;
    if (u === ui.hover && hp === ui.hoverPiece) return;
    ui.hover = u; ui.hoverPiece = hp;
    scheduleRender();
  }
  var tip = $("tip");
  function showTip(x, y, main, sub, note) {
    tip.textContent = "";
    var b = document.createElement("b"); b.textContent = main; b.style.fontWeight = "400"; tip.appendChild(b);
    if (sub) { var s = document.createElement("small"); s.textContent = sub; tip.appendChild(s); }
    if (note) { var n = document.createElement("small"); n.textContent = note; tip.appendChild(n); }
    tip.hidden = false;
    var w = tip.offsetWidth;
    tip.style.left = (x + 14 + w > W ? x - 14 - w - 14 : x) + "px";
    tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }

  var fly = null;
  function flyTo(lon, lat, zoom) {
    stopInertia();
    var zr = zoomRange();
    var toZoom = zoom == null ? view.zoom : Math.max(zr[0], Math.min(zr[1], zoom));
    if (reduceMotion) { view.lon = lon; view.lat = lat; view.zoom = toZoom; applyView(); scheduleRender(); return; }
    var dAngle = d3.geoDistance([view.lon, view.lat], [lon, lat]);
    var ms = Math.min(1400, 450 + dAngle * 350);
    if (flat) {
      fly = { t0: performance.now(), ms: ms, flat: true, lon0: view.lon, dlon: lon - view.lon, lat0: view.lat, lat1: lat, z0: view.zoom, z1: toZoom };
    } else {
      var from = versorFromAngles([-view.lon, -view.lat, 0]);
      var to = versorFromAngles([-lon, -lat, 0]);
      fly = { t0: performance.now(), ms: ms, interp: versorInterpolate(from, to), z0: view.zoom, z1: toZoom };
    }
    interacting = 1;
    requestAnimationFrame(flyStep);
  }
  function flyStep() {
    if (!fly) return;
    var t = Math.min(1, (performance.now() - fly.t0) / fly.ms);
    var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    if (fly.flat) {
      view.lon = fly.lon0 + fly.dlon * e;
      view.lat = fly.lat0 + (fly.lat1 - fly.lat0) * e;
    } else {
      var ang = versorToAngles(fly.interp(e));
      view.lon = -ang[0]; view.lat = -ang[1];
    }
    view.zoom = fly.z0 * Math.pow(fly.z1 / fly.z0, e);
    applyView();
    if (t >= 1) { fly = null; interacting = 0; scheduleRender(); return; }
    scheduleRender();
    requestAnimationFrame(flyStep);
  }
  function stopFly() { if (fly) { fly = null; interacting = 0; } }
  function versorFromAngles(a) {
    var l = a[0] * Math.PI / 360, p = a[1] * Math.PI / 360, g = a[2] * Math.PI / 360;
    var sl = Math.sin(l), cl = Math.cos(l), sp = Math.sin(p), cp = Math.cos(p), sg = Math.sin(g), cg = Math.cos(g);
    return [cl * cp * cg + sl * sp * sg, sl * cp * cg - cl * sp * sg, cl * sp * cg + sl * cp * sg, cl * cp * sg - sl * sp * cg];
  }
  function versorToAngles(q) {
    var a = q[0], b = q[1], c = q[2], d = q[3];
    return [Math.atan2(2 * (a * b + c * d), 1 - 2 * (b * b + c * c)) * 180 / Math.PI,
      Math.asin(Math.max(-1, Math.min(1, 2 * (a * c - d * b)))) * 180 / Math.PI,
      Math.atan2(2 * (a * d + b * c), 1 - 2 * (c * c + d * d)) * 180 / Math.PI];
  }
  function versorInterpolate(a, b) {
    var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (dot < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; dot = -dot; }
    if (dot > 0.9995) return function (t) { var q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), a[3] + t * (b[3] - a[3])]; var l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(function (x) { return x / l; }); };
    var th = Math.acos(dot), s = Math.sin(th);
    return function (t) {
      var wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
      return [wa * a[0] + wb * b[0], wa * a[1] + wb * b[1], wa * a[2] + wb * b[2], wa * a[3] + wb * b[3]];
    };
  }
  function flyToCountry(c) {
    var L = countries[c] && countries[c].label;
    if (!L) return;
    var size = Math.max(L.size || 0, 200);
    var want = (sheetMode ? Math.min(W, H - 220) : Math.min(freeR - freeL, freeB - freeT - 20)) / 2 - 30;
    var S = want / Math.min(1, size / 2 / R_KM * 1.3);
    var zoom = zoomForScale(S);
    var cap = zoomForScale(baseR * 12);
    flyTo(L.lon, L.lat, Math.max(view.zoom, Math.min(zoom, cap)));
  }

  var undoStack = [], redoStack = [], lastEdit = { key: null, t: 0 }, geomGen = 0;
  var toastStep = null;
  function solidPoly(poly) {
    var a = d3.geoArea({ type: "Polygon", coordinates: poly });
    if (a > TAU) a = 2 * TAU - a;
    var km2 = a * R_KM * R_KM, km = d3.geoLength({ type: "LineString", coordinates: poly[0] }) * R_KM;
    return km2 >= 0.3 && km2 / Math.max(km, 1e-6) >= 0.1;
  }
  function polysKm2(polys) {
    var t = 0;
    polys.forEach(function (poly) { var a = d3.geoArea({ type: "Polygon", coordinates: poly }); if (a > TAU) a = 2 * TAU - a; t += a; });
    return t * R_KM * R_KM;
  }
  function prunePieces() {
    if (!pieces.length) return null;
    var after = [], changedAny = false, hit = new Set();
    pieces.forEach(function (p) {
      var s = shapeCover(p.shape), other = false;
      s.units.forEach(function (u, i) { if (s.cover[i] >= 0.5 && owner[u] !== p.owner) other = true; });
      if (!other) { changedAny = true; hit.add(p.owner); return; }
      var polys = p.shape.polys;
      var kept = polys.filter(solidPoly);
      if (kept.length === polys.length || (kept.length && Math.abs(polysKm2(kept) - polysKm2(polys)) < 0.1)) { after.push(p); return; }
      changedAny = true; hit.add(p.owner);
      if (kept.length) after.push({ id: ++pieceSeq, owner: p.owner, shape: makeShape(kept), edges: null });
    });
    if (!changedAny) return null;
    var before = pieces;
    pieces = after;
    piecesChanged();
    queueLabels(Array.from(hit));
    return { t: "pieces", from: before, to: after };
  }
  function freeOrphans(ops) {
    if (!countries.some(function (co) { return isInt(co.ruler) && co.ruler >= 0; })) return;
    freshGroups();
    countries.forEach(function (co, c) {
      var r = co.ruler;
      if (!co.alive || !isInt(r) || r < 0 || (countries[r] && countries[r].alive && hasLand(r))) return;
      co.ruler = -1;
      ops.push({ t: "ruler", c: c, from: r, to: -1 });
      groupsDirty = true;
      countriesVersion++;
      queueLabels([c]);
    });
  }
  function pushStep(label, ops) {
    var pruned = prunePieces();
    if (pruned) ops.push(pruned);
    freeOrphans(ops);
    var step = { label: label, ops: ops };
    if (toastStep) { toastStep = null; hideToast(); }
    undoStack.push(step);
    if (undoStack.length > 400) undoStack.shift();
    redoStack.length = 0;
    lastEdit = { key: null, t: 0 };
    return step;
  }
  function editStep(key, label, op) {
    var top = undoStack[undoStack.length - 1], now = performance.now();
    if (top && lastEdit.key === key && now - lastEdit.t < 3000 && top.ops.length === 1 && top.ops[0].t === op.t && redoStack.length === 0) top.ops[0].to = op.to;
    else pushStep(label, [op]);
    lastEdit = { key: key, t: now };
  }
  function ensureCountry(i) {
    while (countries.length <= i) countries.push({ code: "N" + countries.length, name: "", color: 0, alive: false, label: null });
  }
  function opUnits(op, i) {
    var u = op.ps[i];
    if (op.g === geomGen || !fineData) return [u];
    return provUnits[u] || [];
  }
  function applyOp(op, back) {
    var v;
    if (op.t === "own") {
      for (var i = 0; i < op.ps.length; i++) {
        var val = back ? op.from[i] : op.to[i];
        if (val >= 0) ensureCountry(val);
        var list = opUnits(op, i);
        for (var j = 0; j < list.length; j++) owner[list[j]] = val;
      }
      var touched = new Set(op.from.concat(op.to));
      ownersChanged(Array.from(touched));
      queueLabels(Array.from(touched));
    } else if (op.t === "country") {
      v = back ? op.from : op.to;
      ensureCountry(op.c);
      var co = countries[op.c];
      if (!v) co.alive = false;
      else { co.alive = true; co.name = v.name; co.color = v.color; co.claims = v.claims ? v.claims.slice() : undefined; }
      groupsDirty = true;
      countriesVersion++;
      queueLabels([op.c]);
    } else if (op.t === "ruler") {
      ensureCountry(op.c);
      countries[op.c].ruler = back ? op.from : op.to;
      groupsDirty = true;
      countriesVersion++;
      queueLabels([op.c]);
    } else if (op.t === "lines") {
      ensureCountry(op.c);
      countries[op.c].lines = back ? op.from : op.to;
      arcsDirty = true;
    } else if (op.t === "spot") {
      ensureCountry(op.c);
      countries[op.c].spot = back ? op.from : op.to;
      queueLabels([op.c]);
    } else if (op.t === "city") {
      v = back ? op.from : op.to;
      setCityState(op.id, v);
      sortCities();
    } else if (op.t === "towns") {
      townHidden = new Set(back ? op.from : op.to);
    } else if (op.t === "replace") {
      loadDiff(back ? op.from : op.to, false);
    } else if (op.t === "pieces") {
      var hit = new Set();
      op.from.concat(op.to).forEach(function (p) { hit.add(p.owner); shapeCover(p.shape).units.forEach(function (q) { hit.add(owner[q]); }); });
      pieces = (back ? op.from : op.to).slice();
      piecesChanged();
      queueLabels(Array.from(hit));
    }
  }
  function undo() {
    cancelLasso();
    if (stroke) endStroke();
    cancelCityDrag();
    var s = undoStack.pop();
    if (!s) return;
    for (var i = s.ops.length - 1; i >= 0; i--) applyOp(s.ops[i], true);
    redoStack.push(s);
    lastEdit = { key: null, t: 0 };
    afterHistory();
    toast(T("Undone: {what}", { what: lowerStep(s.label) }));
  }
  function redo() {
    cancelLasso();
    if (stroke) endStroke();
    cancelCityDrag();
    var s = redoStack.pop();
    if (!s) return;
    for (var i = 0; i < s.ops.length; i++) applyOp(s.ops[i], false);
    undoStack.push(s);
    lastEdit = { key: null, t: 0 };
    afterHistory();
    toast(T("Redone: {what}", { what: lowerStep(s.label) }));
  }
  function undoIfTop(step) {
    return function () { if (undoStack[undoStack.length - 1] === step) undo(); };
  }
  function afterHistory() {
    if (ui.city && cityIndex.get(ui.city.id) !== ui.city) ui.city = null;
    if (ui.piece) ui.piece = pieceById(ui.piece.id);
    if (ui.country >= 0 && !(countries[ui.country] && countries[ui.country].alive)) ui.country = -1;
    changed();
  }

  var saveTimer = 0;
  function changed() {
    mapGen++;
    sharedOpen = 0;
    scheduleChecks();
    renderPanel();
    scheduleRender();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }
  function flushSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; save(); } }
  window.addEventListener("pagehide", flushSave);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flushSave(); });

  function uniqueName(stem, except) {
    var taken = new Set();
    countries.forEach(function (c, i) { if (c.alive && !c.claims && i !== except) taken.add(c.name); });
    if (!taken.has(stem)) return stem;
    for (var i = 2; ; i++) if (!taken.has(stem + " " + i)) return stem + " " + i;
  }
  function neighbourCountries(units) {
    var near = new Set();
    units.forEach(function (u) { (unitNeighbors[u] || []).forEach(function (q) { if (owner[q] >= 0 && !isDispute(owner[q])) near.add(owner[q]); }); });
    return Array.from(near);
  }
  function closeCountries(units) {
    var near = new Set();
    if (!unitClose) return [];
    units.forEach(function (u) { (unitClose[u] || []).forEach(function (q) { if (owner[q] >= 0 && !isDispute(owner[q])) near.add(owner[q]); }); });
    return Array.from(near);
  }
  function wheelGap(a, b) {
    var d = Math.abs(a - b) % PALETTE;
    return Math.min(d, PALETTE - d);
  }
  function pickTone(nearColors, used, closeColors) {
    var best = 0, bestScore = Infinity;
    for (var k = 0; k < PALETTE; k++) {
      var clash = 0, gap = 9, closeClash = 0, closeGap = 9;
      nearColors.forEach(function (n) { if (n === k) clash++; gap = Math.min(gap, wheelGap(n, k)); });
      (closeColors || []).forEach(function (n) { if (n === k) closeClash++; closeGap = Math.min(closeGap, wheelGap(n, k)); });
      var score = clash * 1000 + closeClash * 300 - Math.min(gap, 4) * 40 - Math.min(closeGap, 3) * 15 + used[k];
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }
  function freeColor(neighbours, closeBy) {
    freshGroups();
    var used = new Array(PALETTE).fill(0);
    countries.forEach(function (c, i) { if (c.alive && typeof c.color === "number" && unitsOf[i] && unitsOf[i].length) used[c.color % PALETTE]++; });
    var near = [], close = [];
    neighbours.forEach(function (n) { if (n >= 0 && countries[n]) { var h = countries[hueOf(n)]; if (typeof h.color === "number") near.push(h.color % PALETTE); } });
    (closeBy || []).forEach(function (n) { if (n >= 0 && countries[n] && neighbours.indexOf(n) < 0) { var h = countries[hueOf(n)]; if (typeof h.color === "number") close.push(h.color % PALETTE); } });
    return pickTone(near, used, close);
  }
  function createCountry(name, color, claims) {
    var i = countries.length;
    countries.push({ code: "N" + i, name: name, color: color, alive: true, label: null, claims: claims ? claims.slice() : undefined });
    groupsDirty = true;
    countriesVersion++;
    return { t: "country", c: i, from: null, to: claims ? { name: name, color: color, claims: claims.slice() } : { name: name, color: color } };
  }
  var freshCountry = -1;
  function newCountry() {
    var op = createCountry(uniqueName(T("New country")), freeColor([]));
    pushStep(T("New country"), [op]);
    freshCountry = op.c;
    ui.country = op.c; ui.erase = false; ui.dispute = false; ui.city = null; ui.region = -1; ui.piece = null;
    setTool("paint");
    changed();
    if (canHover) { var inp = $("country-name"); inp.focus(); inp.select(); }
  }
  function capOwners() {
    var m = new Map();
    cities.forEach(function (c) { if (c.cap) m.set(c, cityOwner(c)); });
    return m;
  }
  function demoteCaptured(before, ops) {
    var by = new Map(), any = false;
    cities.forEach(function (c) {
      if (!c.cap) return;
      var o = cityOwner(c);
      if (o === null || o < 0) return;
      if (!by.has(o)) by.set(o, []);
      by.get(o).push(c);
    });
    by.forEach(function (list, o) {
      if (list.length < 2) return;
      var native = list.filter(function (c) { return before.get(c) === o; });
      var keep = native.length ? native : [list[0]];
      list.forEach(function (c) {
        if (keep.indexOf(c) >= 0) return;
        var was = citySnapshot(c);
        c.cap = 0; c.w = 0;
        ops.push({ t: "city", id: c.id, from: was, to: citySnapshot(c) });
        any = true;
      });
    });
    if (any) sortCities();
  }
  function chooseCapital(c) {
    var inLand = [];
    for (var i = 0; i < cities.length; i++) if (cityOwner(cities[i]) === c) inLand.push(cities[i]);
    if (!inLand.length || inLand.some(function (x) { return x.cap; })) return null;
    var best = inLand[0];
    var before = citySnapshot(best);
    best.cap = 1; best.tier = Math.min(best.tier, 2); best.w = 0;
    sortCities();
    return { t: "city", id: best.id, from: before, to: citySnapshot(best) };
  }
  function makeIndependent(u) {
    if (u < 0) return;
    var list = regionUnits(u).slice();
    var from = list.map(function (q) { return owner[q]; });
    var near = neighbourCountries(list).concat(from);
    var op = createCountry(uniqueName(regionTitle(u) || T("New country")), freeColor(near, closeCountries(list)));
    list.forEach(function (q) { owner[q] = op.c; });
    ownersChanged(from.concat([op.c]));
    var ops = [op, { t: "own", ps: list, from: from, to: list.map(function () { return op.c; }), g: geomGen }];
    var capOp = chooseCapital(op.c);
    if (capOp) ops.push(capOp);
    pushStep(T("Independence"), ops);
    ui.country = op.c; ui.region = u;
    queueLabels(from.concat([op.c]));
    changed();
  }
  function dissolve(c) {
    freshGroups();
    var us = unitsOf[c].slice(), had = pieces.some(function (p) { return p.owner === c; }), made = c >= base.countries.length;
    if (!us.length && !had && !made) return;
    var ops = [];
    if (us.length) {
      var from = us.map(function () { return c; }), to = us.map(function () { return UNCLAIMED; });
      us.forEach(function (u) { owner[u] = UNCLAIMED; });
      ownersChanged([c]);
      ops.push({ t: "own", ps: us, from: from, to: to, g: geomGen });
    }
    if (had) {
      var before = pieces;
      pieces = pieces.filter(function (p) { return p.owner !== c; });
      piecesChanged();
      ops.push({ t: "pieces", from: before, to: pieces });
    }
    if (made) {
      var co = countries[c];
      ops.push({ t: "country", c: c, from: co.claims ? { name: co.name, color: co.color, claims: co.claims.slice() } : { name: co.name, color: co.color }, to: null });
      co.alive = false;
      groupsDirty = true;
      countriesVersion++;
    }
    var step = pushStep(T(made ? "Deleting {name}" : "Dissolving {name}", { name: countries[c].name }), ops);
    queueLabels([c]);
    changed();
    toast(T(made ? (us.length ? (had ? "{name} deleted, its land left unclaimed and its drawn borders undone" : "{name} deleted, its land left unclaimed") : had ? "{name} deleted and its drawn borders undone" : "{name} deleted") : us.length ? (had ? "{name} dissolved, its land left unclaimed and its drawn borders undone" : "{name} dissolved, its land left unclaimed") : had ? "{name} dissolved and its drawn borders undone" : "{name} dissolved", { name: countries[c].name }), T("Undo"), undoIfTop(step));
    toastStep = step;
  }
  function startLasso(x, y) {
    if (brush() === null) { pickBrushAt(x, y); return; }
    var ll = lonLatAt(x, y);
    lasso = { pts: [[x, y]], ll: [ll ? [ll[0], ll[1]] : null] };
    canvas.classList.add("is-painting");
    hideTip();
    scheduleRender();
  }
  function addLassoPoint(x, y) {
    var last = lasso.pts[lasso.pts.length - 1];
    if (Math.hypot(x - last[0], y - last[1]) < 2 || lasso.pts.length >= 20000) return;
    var ll = lonLatAt(x, y);
    lasso.pts.push([x, y]); lasso.ll.push(ll ? [ll[0], ll[1]] : null);
    scheduleRender();
  }
  function cancelLasso() {
    if (!lasso) return;
    lasso = null;
    canvas.classList.remove("is-painting");
    scheduleRender();
  }
  function screenArea(pts) {
    var a = 0;
    for (var i = 0, n = pts.length, j = n - 1; i < n; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    return Math.abs(a / 2);
  }
  function simplifyPts(pts, tol) {
    var n = pts.length, keep = new Uint8Array(n), t2 = tol * tol, stack = [[0, n - 1]];
    keep[0] = 1; keep[n - 1] = 1;
    while (stack.length) {
      var sg = stack.pop(), a = sg[0], b = sg[1], best = -1, bd = t2;
      var ax = pts[a][0], ay = pts[a][1], dx = pts[b][0] - ax, dy = pts[b][1] - ay, l2 = dx * dx + dy * dy;
      for (var i = a + 1; i < b; i++) {
        var px = pts[i][0] - ax, py = pts[i][1] - ay, d;
        if (l2 > 0) { var t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2)); d = (px - t * dx) * (px - t * dx) + (py - t * dy) * (py - t * dy); }
        else d = px * px + py * py;
        if (d > bd) { bd = d; best = i; }
      }
      if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
    }
    var out = [];
    for (i = 0; i < n; i++) if (keep[i]) out.push(i);
    return out;
  }
  function lassoPolys(ll) {
    var ring = [], off = 0, prev = null, sumLat = 0;
    ll.forEach(function (q) {
      var x = q[0] + off;
      if (!flat && prev !== null) { if (x - prev > 180) { off -= 360; x -= 360; } else if (x - prev < -180) { off += 360; x += 360; } }
      prev = x; ring.push([x, q[1]]); sumLat += q[1];
    });
    var first = ring[0], last = ring[ring.length - 1];
    if (!flat && Math.abs(last[0] - first[0]) > 180) {
      var pole = sumLat < 0 ? -90 : 90;
      ring.push([last[0], pole], [first[0], pole]);
    }
    ring.push([first[0], first[1]]);
    var out = [];
    for (var s = -2; s <= 2; s++) {
      var x0 = -180 + 360 * s, x1 = 180 + 360 * s;
      PC.intersection([ring], [[[x0, -90], [x1, -90], [x1, 90], [x0, 90], [x0, -90]]]).forEach(function (poly) {
        out.push(poly.map(function (r) { return r.map(function (pt) { return [Math.max(-180, Math.min(180, pt[0] - 360 * s)), pt[1]]; }); }));
      });
    }
    return out.length ? cleanPolys(out) : [];
  }
  function finishLasso() {
    var L = lasso;
    cancelLasso();
    if (!L || L.pts.length < 3 || screenArea(L.pts) < 60) return;
    var to = brush();
    if (to === null) return;
    var ll = [];
    var tol = 1.2, keep = simplifyPts(L.pts, tol);
    while (keep.length > 1500 && tol < 40) { tol *= 1.6; keep = simplifyPts(L.pts, tol); }
    keep.forEach(function (i) { if (L.ll[i]) ll.push(L.ll[i]); });
    if (ll.length < 3) return;
    var polys;
    try { polys = lassoPolys(ll); } catch (e) { polys = []; }
    if (!polys.length) return;
    var shape = makeShape(polys);
    shapeCover(shape);
    if (!shape.units.length) { toast(T("Draw round some land to give it away")); return; }
    commitPiece(shape, to);
  }
  function commitPiece(shape, to) {
    if (pieces.length >= MAX_PIECES) { toast(T("That is as many drawn areas as a map can hold, remove some first")); return; }
    var fresh = to >= 0 && !hasLand(to) && DEFAULT_NAME.test(countries[to].name);
    var before = pieces, after = [], touched = new Set([to]), cut = false, caps = capOwners();
    before.forEach(function (p) {
      var bb = p.shape.bb, nb = shape.bb;
      if (bb[0] > nb[2] || bb[2] < nb[0] || bb[1] > nb[3] || bb[3] < nb[1]) { after.push(p); return; }
      var rest;
      try {
        if (!PC.intersection(p.shape.polys, shape.polys).length) { after.push(p); return; }
        rest = cleanPolys(PC.difference(p.shape.polys, shape.polys));
      } catch (e) { after.push(p); return; }
      cut = true; touched.add(p.owner);
      if (rest.length) after.push({ id: ++pieceSeq, owner: p.owner, shape: makeShape(rest), edges: null });
    });
    if (!cut && shape.units.every(function (u) { return owner[u] === to; })) { toast(to >= 0 ? T("That land is {name}'s already", { name: countries[to].name }) : T("That land is unclaimed already")); return; }
    var points = shape.n;
    after.forEach(function (p) { points += p.shape.n; });
    if (points > MAX_PIECE_POINTS) { toast(T("That is as much drawn land as a map can hold, remove some first")); return; }
    var made = null;
    if (to === NEW_DISPUTE) { var dn = disputeNow(); made = dn.op; to = dn.c; touched.add(to); }
    shape.units.forEach(function (u) { touched.add(owner[u]); });
    var piece = { id: ++pieceSeq, owner: to, shape: shape, edges: null };
    after.push(piece);
    pieces = after;
    piecesChanged();
    var ops = [{ t: "pieces", from: before, to: after }], label = isDispute(to) ? T("Making land disputed") : T("Drawing a border");
    if (made) ops.unshift(made);
    if (fresh) {
      var name = cityIn(piece) || titleUnder(shape);
      if (name) {
        var co = countries[to], was = { name: co.name, color: co.color };
        co.name = uniqueName(name, to);
        ops.push({ t: "country", c: to, from: was, to: { name: co.name, color: co.color } });
        countriesVersion++;
        label = T("Founding {name}", { name: co.name });
      }
      var capOp = chooseCapital(to);
      if (capOp) ops.push(capOp);
    }
    demoteCaptured(caps, ops);
    pushStep(label, ops);
    queueLabels(Array.from(touched));
    changed();
  }
  function cityIn(p) {
    for (var i = 0; i < cities.length; i++) {
      var c = cities[i];
      if (cityUnit(c) >= 0 && pieceAtLL(c.lon, c.lat) === p) return c.name;
    }
    return "";
  }
  function titleUnder(s) {
    var best = -1, km = 0;
    for (var i = 0; i < s.units.length; i++) if (s.cover[i] > km) { km = s.cover[i]; best = s.units[i]; }
    return best >= 0 ? regionTitle(best) : "";
  }
  function removePiece(p) {
    var i = pieces.indexOf(p);
    if (i < 0) return;
    var before = pieces, after = pieces.slice();
    after.splice(i, 1);
    var touched = [p.owner];
    shapeCover(p.shape).units.forEach(function (u) { touched.push(owner[u]); });
    pieces = after;
    piecesChanged();
    var step = pushStep(T("Removing drawn land"), [{ t: "pieces", from: before, to: after }]);
    ui.piece = null;
    queueLabels(touched);
    changed();
    toast(T("Drawn land removed"), T("Undo"), undoIfTop(step));
    toastStep = step;
  }
  function pieceIndependent(p) {
    var i = pieces.indexOf(p);
    if (i < 0) return;
    var s = shapeCover(p.shape), from = p.owner;
    var near = neighbourCountries(s.units).concat(s.units.map(function (u) { return owner[u]; }), [from]);
    var op = createCountry(uniqueName(cityIn(p) || titleUnder(s) || T("New country")), freeColor(near, closeCountries(s.units)));
    var before = pieces;
    pieces = pieces.slice();
    pieces[i] = withOwner(p, op.c);
    piecesChanged();
    var ops = [op, { t: "pieces", from: before, to: pieces }];
    var capOp = chooseCapital(op.c);
    if (capOp) ops.push(capOp);
    pushStep(T("Independence"), ops);
    ui.country = op.c; ui.piece = pieces[i];
    queueLabels([from, op.c]);
    changed();
  }
  function setCountryName(c, name) {
    var co = countries[c];
    var before = { name: co.name, color: co.color };
    co.name = name;
    editStep("name:" + c, T("Renaming"), { t: "country", c: c, from: before, to: { name: name, color: co.color } });
    queueLabels([c]);
    changed();
  }
  function setCountryColor(c, color) {
    var co = countries[c];
    if (co.color === color) return;
    var before = { name: co.name, color: co.color };
    co.color = color;
    groupsDirty = true;
    editStep("color:" + c, T("Recolouring"), { t: "country", c: c, from: before, to: { name: co.name, color: color } });
    changed();
  }

  function recolorFreed(c, was, ops) {
    var co = countries[c];
    if (was < 0 || !countries[was] || typeof co.color !== "number" || co.color !== countries[hueOf(was)].color) return;
    freshGroups();
    var us = unitsOf[c] || [];
    var nc = freeColor(neighbourCountries(us).concat([was]), closeCountries(us));
    ops.push({ t: "country", c: c, from: { name: co.name, color: co.color }, to: { name: co.name, color: nc } });
    co.color = nc;
  }
  function setCountryRuler(c, r) {
    var co = countries[c], was = isInt(co.ruler) ? co.ruler : -1;
    if (r === c || (r >= 0 && rules(c, r))) return;
    if (was === r) return;
    co.ruler = r;
    groupsDirty = true;
    countriesVersion++;
    var ops = [{ t: "ruler", c: c, from: was, to: r }];
    if (r < 0) recolorFreed(c, was, ops);
    pushStep(r >= 0 ? T("Making {name} a subject of {ruler}", { name: co.name, ruler: countries[r].name }) : T("Freeing {name}", { name: co.name }), ops);
    queueLabels([c]);
    changed();
  }

  function setCountryLines(c, lines) {
    var co = countries[c], was = co.lines || 0;
    if (was === lines) return;
    co.lines = lines;
    arcsDirty = true;
    var t = (was ^ lines) & 5 ? 1 : 2, on = !!(lines & (t * 4)) || (!(lines & t) && (t === 1 ? ui.regionLines : ui.regionLines && ui.fine));
    var label = T(on ? (t === 1 ? "Showing region lines" : "Showing finer lines") : t === 1 ? "Hiding region lines" : "Hiding finer lines");
    pushStep(label, [{ t: "lines", c: c, from: was, to: lines }]);
    changed();
  }
  function moveName(c) {
    var co = countries[c];
    if (!co || !co.alive) return;
    var was = isInt(co.spot) ? co.spot : 0;
    freshGroups();
    co.spot = was + 1;
    try { computeLabel(c); } catch (e) { co.spot = was; queueLabels([c]); return; }
    var n = co.label && co.label.spots || 1;
    if (co.spot >= n) {
      co.spot = 0;
      try { computeLabel(c); } catch (e) { co.label = null; }
    }
    sortLabels();
    if (co.spot === was) { scheduleRender(); toast(T("{name}’s name has no other place that fits", { name: co.name })); return; }
    editStep("spot" + c, T("Moving the name of {name}", { name: co.name }), { t: "spot", c: c, from: was, to: co.spot });
    changed();
  }
  function citySnapshot(c) { return { name: c.name, lon: c.lon, lat: c.lat, tier: c.tier, cap: c.cap }; }
  function cityById(id) { return cityIndex.get(id) || null; }
  function placeCity(c, lon, lat) {
    c.lon = lon; c.lat = lat;
    var v = toVec(lon, lat), p = lat * D2R;
    c.x = v[0]; c.y = v[1]; c.z = v[2];
    c.lam = lon * D2R; c.phi = p;
    c.u = -2;
  }
  function restoreCity(c, s) { placeCity(c, s.lon, s.lat); }
  var cityRank = 0;
  function setCityState(id, v) {
    var c = cityIndex.get(id);
    if (!v) {
      if (c) { var at = cities.indexOf(c); if (at >= 0) cities.splice(at, 1); cityIndex.delete(id); }
      if (ui.city === c) ui.city = null;
      return;
    }
    var m = /^u(\d+)$/.exec(id);
    if (m) citySeq = Math.max(citySeq, +m[1]);
    if (!c) { c = { id: id, rank: id.charAt(0) === "b" ? +id.slice(1) : 100000 + (++cityRank) }; cities.push(c); cityIndex.set(id, c); }
    c.name = v.name; c.tier = v.tier; c.cap = v.cap; c.w = 0;
    placeCity(c, v.lon, v.lat);
  }
  function selectCity(c) {
    ui.city = c; ui.country = -1; ui.region = -1; ui.piece = null;
    renderPanel(); scheduleRender();
  }
  function addCity(lon, lat) {
    var id = "u" + (++citySeq);
    var v = { name: T("New city"), lon: lon, lat: lat, tier: 3, cap: 0 };
    setCityState(id, v);
    sortCities();
    pushStep(T("Founding a city"), [{ t: "city", id: id, from: null, to: v }]);
    selectCity(cityById(id));
    changed();
    if (canHover) { var inp = $("city-name"); inp.focus(); inp.select(); }
  }
  function deleteCity(c) {
    if (!c) return;
    var snap = citySnapshot(c);
    setCityState(c.id, null);
    var step = pushStep(T("Deleting {name}", { name: snap.name }), [{ t: "city", id: c.id, from: snap, to: null }]);
    ui.city = null;
    changed();
    toast(T("{name} deleted", { name: snap.name }), T("Undo"), undoIfTop(step));
    toastStep = step;
  }
  function setCityName(c, name) {
    var before = citySnapshot(c);
    c.name = name; c.w = 0;
    editStep("cname:" + c.id, T("Renaming a city"), { t: "city", id: c.id, from: before, to: citySnapshot(c) });
    changed();
  }
  function setCitySize(c, size) {
    var before = citySnapshot(c);
    if (size === "capital") { c.cap = 1; c.tier = Math.min(c.tier, 2); }
    else if (size === "city") { c.cap = 0; c.tier = Math.min(c.tier, 3); }
    else if (size === "small") { c.cap = 0; c.tier = 5; }
    else { c.cap = 0; c.tier = 4; }
    c.w = 0;
    sortCities();
    pushStep(T("Resizing a city"), [{ t: "city", id: c.id, from: before, to: citySnapshot(c) }]);
    changed();
  }
  // The country a city stands in, or -1 for unclaimed or disputed land.
  function cityCountry(c) {
    var o = cityOwner(c);
    return o === null || o === undefined || o < 0 || isDispute(o) || !countries[o] ? -1 : o;
  }
  function citySize(c) { return c.cap ? "capital" : c.tier >= 5 ? "small" : c.tier >= 4 ? "town" : "city"; }

  var lastLand = "paint";
  function landTool() { return ui.tool === "paint" || ui.tool === "draw"; }
  function setTool(t) {
    if (stroke) endStroke();
    cancelLasso();
    if (t === "land") t = landTool() ? ui.tool : lastLand;
    if (t === "paint" || t === "draw") lastLand = t;
    ui.tool = t;
    if (t === "paint" || t === "draw") ui.city = null;
    if (t === "city") ui.country = -1;
    if (t !== "select") ui.piece = null;
    hideTip();
    renderPanel();
    scheduleRender();
  }

  var hint = $("hint");
  function setHint(parts) {
    hint.textContent = "";
    parts.forEach(function (p) {
      if (typeof p === "string") hint.appendChild(document.createTextNode(p));
      else { var b = document.createElement("b"); b.textContent = p.b; hint.appendChild(b); }
    });
  }
  var pickVersion = -1, countriesVersion = 0;
  function regionCount(c) {
    var us = unitsOf[c] || [];
    var l = countries[c] ? countries[c].lines || 0 : 0;
    if (!(l & 2) && (ui.fine || (fineData && l & 8))) return us.length;
    var s = new Set();
    us.forEach(function (u) { var p = unitProv[u], g = provGroup[p]; s.add(g >= 0 ? -1 - g : p); });
    return s.size;
  }
  function renderPanel() {
    if (!feats) return;
    freshGroups();
    document.querySelectorAll("[data-tool]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tool === ui.tool || (b.dataset.tool === "land" && landTool()))); });
    canvas.classList.toggle("is-tool-paint", ui.tool === "paint");
    canvas.classList.toggle("is-tool-city", ui.tool === "city");
    canvas.classList.toggle("is-tool-draw", ui.tool === "draw");
    var H = function (hover, touch) { return T(canHover ? hover : touch); };
    var G = function (map, globe) { return T(flat ? map : globe); };
    var c = currentCountry();
    var shift = canHover ? G(" | Shift-drag moves the map", " | Shift-drag moves the globe") + T(" | Alt-click picks a country") : "";
    if (ui.tool === "select") {
      if (ui.city) setHint([G("Drag the city on the map to move it", "Drag the city on the globe to move it")]);
      else if (c < 0 && ui.region >= 0 && owner[ui.region] < 0) setHint([T("No country holds this land")]);
      else if (isDispute(c)) setHint([disputeTitle(c)]);
      else if (c >= 0) setHint(tplParts(T("Rename or recolour {name}, or paint its borders"), { name: { b: countries[c].name } }));
      else setHint([H("Click a country or a city to change it, or found a new country", "Tap a country or a city to change it, or found a new country")]);
    } else if (ui.tool === "paint") {
      var to = brush();
      if (to === UNCLAIMED) setHint([H("Click or drag over regions to leave them unclaimed", "Tap regions to leave them unclaimed") + shift]);
      else if (ui.dispute && to === null) setHint([H("Click the countries that claim the land, at least two, or add them in the bar", "Tap the countries that claim the land, at least two, or add them in the bar")]);
      else if (ui.dispute) setHint([T(ui.whole ? (canHover ? "Click or drag over countries to make them disputed between {names}" : "Tap countries to make them disputed between {names}") : canHover ? "Click or drag over regions to make them disputed between {names}" : "Tap regions to make them disputed between {names}", { names: claimNames(liveClaims()) }) + shift]);
      else if (to === null) setHint([H("Click a country to give land to, or found a new one", "Tap a country to give land to, or found a new one")]);
      else setHint(tplParts(T(ui.whole ? (canHover ? "Click or drag over countries to give them whole to {name}" : "Tap countries to give them whole to {name}") : canHover ? "Click or drag over regions to give them to {name}" : "Tap regions to give them to {name}"), { name: { b: countries[to].name } }).concat(shift ? [shift] : []));
    } else if (ui.tool === "draw") {
      var dto = brush();
      var dmore = canHover ? shift : G(" | two fingers move the map", " | two fingers move the globe");
      if (dto === UNCLAIMED) setHint([H("Drag round land to leave it unclaimed", "Draw round land to leave it unclaimed") + dmore]);
      else if (ui.dispute && dto === null) setHint([H("Click the countries that claim the land, at least two, or add them in the bar", "Tap the countries that claim the land, at least two, or add them in the bar")]);
      else if (ui.dispute) setHint([T(canHover ? "Drag round land to make it disputed between {names}" : "Draw round land to make it disputed between {names}", { names: claimNames(liveClaims()) }) + dmore]);
      else if (dto === null) setHint([H("Click a country to give land to, or found a new one", "Tap a country to give land to, or found a new one")]);
      else setHint(tplParts(T(canHover ? "Drag round land to give it to {name}" : "Draw round land to give it to {name}"), { name: { b: countries[dto].name } }).concat([dmore]));
    } else {
      setHint([T(canHover ? (flat ? "Click the map to found a city, or pick a city, then drag it to move it" : "Click the globe to found a city, or pick a city, then drag it to move it") : flat ? "Tap the map to found a city, or pick a city, then drag it to move it" : "Tap the globe to found a city, or pick a city, then drag it to move it")]);
    }

    if (freshCountry >= 0 && c !== freshCountry) scheduleChecks();
    var showCountry = c >= 0 && !ui.city && ui.tool !== "city" && !((ui.tool === "paint" || ui.tool === "draw") && (ui.erase || ui.dispute)) && !isDispute(c);
    $("country-pane").hidden = !showCountry;
    if (showCountry) {
      var inp = $("country-name");
      if (document.activeElement !== inp) inp.value = countries[c].name;
      var col = countries[c].color;
      document.querySelectorAll(".uc-swatch[data-color]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.color === col)); });
      var custom = document.querySelector(".uc-swatch-custom");
      if (custom) {
        custom.setAttribute("aria-pressed", String(typeof col === "string"));
        custom.style.background = typeof col === "string" ? col : "none";
      }
      var n = regionCount(c), land = hasLand(c), drawn = 0, capital = null;
      pieces.forEach(function (p) { if (p.owner === c) drawn++; });
      if (land) for (var i = 0; i < cities.length; i++) { if (cities[i].cap && cityOwner(cities[i]) === c) { capital = cities[i]; break; } }
      var parts = [];
      if (n || !drawn) parts.push(T(n === 1 ? "{n} region" : "{n} regions", { n: n.toLocaleString() }));
      if (drawn) parts.push(T(drawn === 1 ? "{n} drawn area" : "{n} drawn areas", { n: drawn }));
      var facts = land ? parts.join(T(" and ")) + " | " + Math.round(countryArea(c)).toLocaleString() + " km²" + (capital ? " | " + T("capital {name}", { name: capital.name }) : "") : T("No land yet: Give land (B) gives it some");
      $("country-facts").textContent = facts;
      if (ui.tool === "select" && !ui.city && !sheetMode) setHint([{ b: countries[c].name }, ": " + facts]);
      var own = countries[c].lines || 0;
      if (arcsDirty) { freshGroups(); rebuildArcs(); }
      var kinds = innerKinds[c] || 0, has1 = !!(kinds & 1), has2 = !!(kinds & 2) || (!fineData && hasFiner(c));
      var on1 = has1 && tierOn(c, 1), on2 = has2 && tierOn(c, 2);
      $("lines-1").setAttribute("aria-pressed", String(on1));
      $("lines-2").setAttribute("aria-pressed", String(on2));
      $("lines-1").disabled = !has1;
      $("lines-2").disabled = !has2;
      var just = T(" in this country, whatever the View menu says");
      setTip($("lines-1"), !has1 ? T("It is a single region, with no borders inside it")
        : T(on1 ? "Hide the borders between its states, provinces, and regions" : "Show the borders between its states, provinces, and regions") + (own & 5 ? just : ""));
      setTip($("lines-2"), !has2 ? T("Its regions have no finer divisions inside them")
        : T(on2 ? "Hide its finer borders, such as counties and districts" : "Show its finer borders, such as counties and districts") + (own & 10 ? just : ""));
      $("inner").hidden = ui.tool !== "select";
      var rr = rulerOf(c);
      $("subject-row").hidden = ui.tool !== "select" || !land;
      $("swatches").hidden = rr >= 0;
      $("subject-name").textContent = rr >= 0 ? countries[rr].name : T("no one");
      if (subjectVersion !== countriesVersion + "/" + ownerVersion || +$("subject-pick").dataset.c !== c) fillSubjectPick(c);
      $("paint-with").hidden = ui.tool !== "select";
      $("dissolve").hidden = !land && c < base.countries.length;
      $("dissolve").textContent = T(c >= base.countries.length ? "Delete" : "Dissolve");
      $("move-name").hidden = ui.tool !== "select" || !land || !ui.countryNames || !countries[c].label;
      syncCountryPick(c);
    }
    var r0 = ui.region, pc0 = ui.tool === "select" && !ui.city ? ui.piece : null;
    var showRegion = !pc0 && ui.tool === "select" && !ui.city && r0 >= 0 && r0 < nUnit && ((c >= 0 && owner[r0] === c && regionUnits(r0).length < (unitsOf[c] || []).length) || owner[r0] < 0 || isDispute(owner[r0]));
    $("region-line").hidden = !showRegion && !pc0;
    $("remove-piece").hidden = !pc0;
    if (pc0) $("region-name").textContent = pc0.owner < 0 ? T("Drawn land, unclaimed") : isDispute(pc0.owner) ? T("Drawn land, disputed between {names}", { names: claimNames(claimantsOf(pc0.owner)) }) : T("Drawn land");
    else if (showRegion) $("region-name").textContent = owner[r0] < 0 ? T("Region: {name}, unclaimed", { name: regionName(r0) }) : isDispute(owner[r0]) ? T("Region: {name}, disputed between {names}", { name: regionName(r0), names: claimNames(claimantsOf(owner[r0])) }) : T("Region: {name}", { name: regionName(r0) });
    $("land-pane").hidden = !landTool();
    if (landTool()) {
      var bto = ui.dispute ? currentCountry() : brush(), named = bto !== null && bto >= 0 && !isDispute(bto);
      $("land-to").setAttribute("aria-pressed", String(!ui.erase && !ui.dispute));
      $("paint-dispute").setAttribute("aria-pressed", String(ui.dispute));
      $("claims-row").hidden = !ui.dispute;
      if (ui.dispute) renderClaims();
      $("land-to-name").textContent = named ? countries[bto].name : "a country";
      $("land-to-dot").style.background = named ? colorOf(bto) : "none";
      $("land-to-dot").style.boxShadow = named && pal.antique ? "inset 0 0 0 2px " + bandOf(bto) : "none";
      $("paint-erase").setAttribute("aria-pressed", String(ui.erase));
      $("paint-regions").setAttribute("aria-pressed", String(ui.tool === "paint" && !(ui.whole && !ui.erase)));
      $("paint-whole").setAttribute("aria-pressed", String(ui.tool === "paint" && ui.whole && !ui.erase));
      $("paint-whole").disabled = ui.erase;
      $("brush-lasso").setAttribute("aria-pressed", String(ui.tool === "draw"));
    }

    var showCity = !!ui.city && ui.tool !== "paint";
    $("city-pane").hidden = !showCity;
    bar.classList.toggle("has-ctx", showCountry || landTool() || showCity || !$("region-line").hidden);
    if (showCity) {
      var cin = $("city-name");
      if (document.activeElement !== cin) cin.value = ui.city.name;
      var size = citySize(ui.city), within = cityCountry(ui.city);
      $("city-in").hidden = within < 0;
      if (within >= 0) {
        $("city-in-name").textContent = countries[within].name;
        setTip($("city-in"), T("Open {name}", { name: countries[within].name }));
      }
      document.querySelectorAll("#city-size button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.size === size)); });
    }
    $("undo").disabled = !undoStack.length;
    $("redo").disabled = !redoStack.length;
    var undoWhat = undoStack.length ? T("Undo {what}", { what: lowerStep(undoStack[undoStack.length - 1].label) }) : T("Undo");
    setTip($("undo"), undoWhat + " (Ctrl+Z)");
    $("undo").setAttribute("aria-label", undoWhat);
    var redoWhat = redoStack.length ? T("Redo {what}", { what: lowerStep(redoStack[redoStack.length - 1].label) }) : T("Redo");
    setTip($("redo"), redoWhat + " (Ctrl+Shift+Z)");
    $("redo").setAttribute("aria-label", redoWhat);
    $("fine").checked = ui.fine;
    $("fine").disabled = !ui.regionLines || (!!fineLoad && !fineData);
    $("fine").closest("label").classList.toggle("is-locked", !ui.regionLines);
    var st = currentStyle();
    document.querySelectorAll("#style-seg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.style === st)); });
    $("show-countries").checked = ui.countryNames;
    $("show-cities").checked = ui.cityNames;
    $("show-towns").checked = !!ui.towns;
    $("show-scale").checked = ui.scaleBar;
    $("show-grid").checked = ui.gridLabels;
    $("show-rivers").checked = ui.rivers;
    $("show-terrain").checked = ui.terrain;
    $("show-lakes").checked = ui.lakes;
    $("show-mid-lakes").checked = ui.midLakes;
    $("show-water-names").checked = ui.waterNames;
    $("show-region-lines").checked = ui.regionLines;
  }
  function syncCountryPick(c) {
    var sel = $("country-pick");
    if (pickVersion !== countriesVersion || sel.options.length < 2) fillCountryPick();
    sel.value = String(c);
  }
  function listedCountry(i) {
    var co = countries[i];
    return !!co && co.alive && !co.claims && (hasLand(i) || i >= base.countries.length);
  }
  function fillCountryPick() {
    var sel = $("country-pick");
    sel.textContent = "";
    var head = new Option(T("Choose a country"), "");
    head.disabled = true;
    sel.appendChild(head);
    var list = [], cur = currentCountry();
    freshGroups();
    countries.forEach(function (co, i) { if ((i === cur && co.alive && !co.claims) || listedCountry(i)) list.push(i); });
    list.sort(function (a, b) { return countries[a].name.localeCompare(countries[b].name); });
    list.forEach(function (i) { sel.appendChild(new Option(countries[i].name || T("Unnamed"), String(i))); });
    pickVersion = countriesVersion;
    var c = currentCountry();
    sel.value = c >= 0 ? String(c) : "";
  }
  var subjectVersion = -1;
  function fillSubjectPick(c) {
    var sel = $("subject-pick");
    sel.textContent = "";
    sel.appendChild(new Option(T("No one: it rules itself"), "-1"));
    var list = [];
    freshGroups();
    countries.forEach(function (co, i) { if (i !== c && listedCountry(i) && !rules(c, i)) list.push(i); });
    list.sort(function (a, b) { return countries[a].name.localeCompare(countries[b].name); });
    list.forEach(function (i) { sel.appendChild(new Option(countries[i].name || T("Unnamed"), String(i))); });
    sel.value = String(rulerOf(c));
    sel.dataset.c = String(c);
    subjectVersion = countriesVersion + "/" + ownerVersion;
  }
  $("subject-pick").addEventListener("change", function () {
    var c = currentCountry(), v = +$("subject-pick").value;
    if (c < 0 || !isInt(v)) return;
    setCountryRuler(c, v);
  });
  var SWATCH_NAMES = TA(["Yellow", "Apricot", "Sand", "Salmon", "Pink", "Lavender", "Periwinkle", "Sky blue", "Mint", "Lime"]);
  var SWATCH_NAMES_ANTIQUE = TA(["Yellow", "Orange", "Buff", "Salmon", "Rose", "Lavender", "Blue", "Violet", "Green", "Olive"]);
  function renderSwatches() {
    var box = $("swatches");
    if (!box) return;
    box.textContent = "";
    for (var i = 0; i < PALETTE; i++) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "uc-swatch"; b.dataset.color = String(i);
      b.style.background = pal.colors[i];
      if (pal.antique) b.style.setProperty("--band", pal.bands[i]);
      b.setAttribute("aria-label", (pal.antique ? SWATCH_NAMES_ANTIQUE : SWATCH_NAMES)[i] || T("Colour {n}", { n: i + 1 }));
      setTip(b, b.getAttribute("aria-label"));
      b.setAttribute("aria-pressed", "false");
      box.appendChild(b);
    }
    var custom = document.createElement("label");
    custom.className = "uc-swatch uc-swatch-custom";
    setTip(custom, T("Any colour"));
    var cross = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    cross.setAttribute("viewBox", "0 0 12 12"); cross.setAttribute("width", "12"); cross.setAttribute("height", "12");
    cross.setAttribute("aria-hidden", "true"); cross.setAttribute("focusable", "false");
    var arm = document.createElementNS("http://www.w3.org/2000/svg", "path");
    arm.setAttribute("d", "M6 1.5v9M1.5 6h9"); arm.setAttribute("fill", "none"); arm.setAttribute("stroke", "currentColor");
    arm.setAttribute("stroke-width", "1.3"); arm.setAttribute("stroke-linecap", "round");
    cross.appendChild(arm);
    custom.appendChild(cross);
    var input = document.createElement("input");
    input.type = "color"; input.setAttribute("aria-label", T("Any colour"));
    custom.appendChild(input);
    box.appendChild(custom);
    input.addEventListener("input", function () { var c = currentCountry(); if (c >= 0) setCountryColor(c, input.value.toLowerCase()); });
  }
  $("swatches").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".uc-swatch[data-color]");
    var c = currentCountry();
    if (!b || c < 0) return;
    setCountryColor(c, +b.dataset.color);
    lastEdit = { key: null, t: 0 };
  });

  document.querySelectorAll("[data-tool]").forEach(function (b) { b.addEventListener("click", function () { setTool(b.dataset.tool); }); });
  $("country-name").addEventListener("input", function () {
    var c = currentCountry();
    if (c < 0) return;
    setCountryName(c, $("country-name").value.slice(0, NAME_MAX));
    countriesVersion++;
  });
  $("country-name").addEventListener("blur", function () {
    var c = currentCountry();
    if (c < 0) return;
    if (!countries[c].name.trim()) { setCountryName(c, T("Unnamed country")); $("country-name").value = countries[c].name; }
    lastEdit = { key: null, t: 0 };
  });
  $("country-name").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); $("country-name").blur(); } });
  $("country-pick").addEventListener("change", function () {
    var v = $("country-pick").value;
    if (v === "") return;
    ui.country = +v; ui.erase = false; ui.dispute = false; ui.region = -1; ui.piece = null; ui.city = null;
    renderPanel(); scheduleRender();
    flyToCountry(ui.country);
  });
  $("country-pick").addEventListener("pointerdown", fillCountryPick);
  $("country-pick").addEventListener("focus", fillCountryPick);
  [1, 2].forEach(function (bit) {
    $("lines-" + bit).addEventListener("click", function () {
      var c = currentCountry();
      if (c < 0) return;
      // Turn this tier the other way for this country. Where that matches the
      // View menu again, the country goes back to following it.
      var lines = (countries[c].lines || 0) & ~(bit | bit * 4), want = !tierOn(c, bit);
      var view = bit === 1 ? ui.regionLines : ui.regionLines && ui.fine;
      if (want !== view) lines |= want ? bit * 4 : bit;
      if (bit === 2 && want && !fineData && hasFiner(c)) { loadFine().then(function () { setCountryLines(c, lines); renderPanel(); scheduleRender(); }); return; }
      setCountryLines(c, lines);
    });
  });
  $("paint-with").addEventListener("click", function () { ui.erase = false; ui.dispute = false; setTool("paint"); });
  $("dissolve").addEventListener("click", function () { var c = currentCountry(); if (c >= 0) dissolve(c); });
  $("move-name").addEventListener("click", function () { var c = currentCountry(); if (c >= 0) moveName(c); });
  $("remove-piece").addEventListener("click", function () { if (ui.piece) removePiece(ui.piece); });
  $("land-to").addEventListener("click", function () { ui.erase = false; ui.dispute = false; renderPanel(); scheduleRender(); });
  $("brush-lasso").addEventListener("click", function () { setTool("draw"); });
  $("new-country").addEventListener("click", newCountry);
  $("paint-regions").addEventListener("click", function () { ui.whole = false; if (ui.tool !== "paint") setTool("paint"); else { renderPanel(); scheduleRender(); } });
  $("paint-whole").addEventListener("click", function () { ui.whole = true; ui.erase = false; ui.dispute = false; if (ui.tool !== "paint") setTool("paint"); else { renderPanel(); scheduleRender(); } });
  $("paint-erase").addEventListener("click", function () { ui.erase = true; ui.dispute = false; ui.whole = false; renderPanel(); scheduleRender(); });
  $("paint-dispute").addEventListener("click", function () {
    ui.dispute = true; ui.erase = false;
    var c = currentCountry();
    if (!liveClaims().length && c >= 0 && !isDispute(c)) ui.claims = [c];
    renderPanel(); scheduleRender();
  });
  $("claims-add").addEventListener("change", function () {
    var v = +this.value;
    this.value = "";
    if (isInt(v) && v >= 0) takeClaim(v);
    renderPanel(); scheduleRender();
  });
  var claimsVersion = "";
  function renderClaims() {
    var cl = liveClaims(), box = $("claims-list");
    ui.claims = cl;
    box.textContent = "";
    cl.forEach(function (k) {
      var b = document.createElement("button"), dot = document.createElement("span");
      b.type = "button"; b.className = "uc-claim";
      dot.className = "uc-dot"; dot.style.background = colorOf(k);
      dot.style.boxShadow = pal.antique ? "inset 0 0 0 2px " + bandOf(k) : "none";
      b.appendChild(dot); b.appendChild(document.createTextNode(countries[k].name + " \u00d7"));
      b.setAttribute("aria-label", T("Remove {name} from the claimants", { name: countries[k].name }));
      b.addEventListener("click", function () { ui.claims = liveClaims().filter(function (x) { return x !== k; }); renderPanel(); scheduleRender(); });
      box.appendChild(b);
    });
    var key = countriesVersion + "/" + ownerVersion + "/" + cl.join(",");
    if (key === claimsVersion) return;
    claimsVersion = key;
    var sel = $("claims-add"), head = T(cl.length ? "add another" : "add a country"), list = [];
    sel.textContent = "";
    sel.appendChild(new Option(head, ""));
    freshGroups();
    countries.forEach(function (co, i) { if (listedCountry(i) && cl.indexOf(i) < 0) list.push(i); });
    list.sort(function (a, b) { return countries[a].name.localeCompare(countries[b].name); });
    list.forEach(function (i) { sel.appendChild(new Option(countries[i].name || T("Unnamed"), String(i))); });
    sel.value = "";
    $("claims-add-name").textContent = head;
  }
  $("city-name").addEventListener("input", function () { if (ui.city) setCityName(ui.city, $("city-name").value.slice(0, NAME_MAX)); });
  $("city-name").addEventListener("blur", function () {
    if (ui.city && !ui.city.name.trim()) { setCityName(ui.city, T("Unnamed city")); $("city-name").value = ui.city.name; }
    lastEdit = { key: null, t: 0 };
  });
  $("city-name").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); $("city-name").blur(); } });
  document.querySelectorAll("#city-size button").forEach(function (b) {
    b.addEventListener("click", function () { if (ui.city && citySize(ui.city) !== b.dataset.size) setCitySize(ui.city, b.dataset.size); });
  });
  $("city-delete").addEventListener("click", function () { deleteCity(ui.city); });
  // "in [country]" beside the city's name opens that country's pane.
  $("city-in").addEventListener("click", function () {
    var o = ui.city ? cityCountry(ui.city) : -1;
    if (o < 0) return;
    if (ui.tool !== "select") setTool("select");
    ui.city = null; ui.country = o; ui.region = -1; ui.piece = null;
    hideTip(); renderPanel(); scheduleRender();
  });
  $("undo").addEventListener("click", undo);
  $("redo").addEventListener("click", redo);

  function typing(e) {
    var t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }
  document.addEventListener("keydown", function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === "z" || e.key === "Z")) {
      if (typing(e)) return;
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if (mod && (e.key === "y" || e.key === "Y")) { if (typing(e)) return; e.preventDefault(); redo(); return; }
    if (typing(e) || mod || e.altKey) return;
    if (e.key === " " && !spaceDown) { spaceDown = true; canvas.classList.add("is-turning"); if (e.target === canvas || e.target === document.body) e.preventDefault(); return; }
    var k = e.key.toLowerCase();
    if (k === "v") setTool("select");
    else if (k === "b") setTool("paint");
    else if (k === "d") setTool("draw");
    else if (k === "c") setTool("city");
    else if (k === "s") setSatellite(!ui.satellite);
    else if (k === "h") setBare(!ui.bare);
    else if (k === "m") setFlat(!flat);
    else if ((e.key === "Delete" || e.key === "Backspace") && ui.city) { e.preventDefault(); deleteCity(ui.city); }
    else if ((e.key === "Delete" || e.key === "Backspace") && ui.piece && ui.tool === "select") { e.preventDefault(); removePiece(ui.piece); }
    else if (e.key === "Escape") {
      if (lasso) { cancelLasso(); return; }
      if (ui.city) ui.city = null;
      else if (ui.tool !== "select") { setTool("select"); return; }
      else { ui.country = -1; ui.region = -1; ui.piece = null; }
      renderPanel(); scheduleRender();
    }
  });
  document.addEventListener("keyup", function (e) { if (e.key === " ") { spaceDown = false; canvas.classList.remove("is-turning"); } });
  window.addEventListener("blur", function () { spaceDown = false; canvas.classList.remove("is-turning"); });

  var globeView = null;
  function setFlat(on) {
    if (on === flat || !feats) return;
    stopInertia(); stopFly();
    var S = localScale(), wasZoom = view.zoom;
    if (on) globeView = { lon: view.lon, lat: view.lat, zoom: view.zoom };
    flat = on;
    if (flat) view.zoom = wasZoom <= 1.25 ? (W <= 640 ? 2 : 1) : zoomForScale(S);
    else if (wasZoom <= 1.35) {
      view.zoom = 1;
      if (globeView) view.lat = globeView.lat;
    } else view.zoom = zoomForScale(S);
    applyView();
    detail.key = "";
    $("flat-btn").setAttribute("aria-pressed", String(flat));
    $("flat-btn").setAttribute("aria-label", T(flat ? "Globe" : "Flat map"));
    setTip($("flat-btn"), T(flat ? "Globe (M)" : "Flat map (M)"));
    try { localStorage.setItem(STORE_FLAT, flat ? "1" : "0"); } catch (e) { }
    renderPanel();
    moving();
  }
  $("flat-btn").addEventListener("click", function () { setFlat(!flat); });

  function setSatellite(on) {
    if (on && !sat && !satTried) {
      satTried = true;
      if (window.UchroniaSat && window.OffscreenCanvas) {
        try {
          var off = new OffscreenCanvas(canvas.width, canvas.height), show = satView.getContext("bitmaprenderer");
          sat = show && off.transferToImageBitmap ? window.UchroniaSat(off) : null;
          if (sat) { satCanvas = off; satShow = show; }
        } catch (e) { sat = null; }
      }
      if (!sat) sat = window.UchroniaSat ? window.UchroniaSat(satCanvas) : null;
      if (sat) {
        sat.onRestore = function () { detail.key = ""; detail.rect = null; scheduleRender(); };
        var urls = [{ src: "data/earth-2048.webp", size: 2048 }];
        if (W > 640) urls.push({ src: "data/earth-4096.webp", size: 4096 });
        sat.load(urls, function () { detail.key = ""; scheduleRender(); });
      }
    }
    if (on && !sat) { toast(T("The satellite view needs WebGL, which this browser does not offer")); on = false; }
    ui.satellite = on;
    detail.key = "";
    $("sat-btn").setAttribute("aria-pressed", String(on));
    try { localStorage.setItem(STORE_SAT, on ? "1" : "0"); } catch (e) { }
    scheduleRender();
  }
  $("sat-btn").addEventListener("click", function () { setSatellite(!ui.satellite); });

  var detail = { key: "", rect: null, cache: new Map(), gen: 0, ok: 0, failed: 0, off: false, shown: false, put: new Set(), source: 0 };
  function mercY(lat) { var p = lat * D2R; return (1 - Math.log(Math.tan(Math.PI / 4 + p / 2)) / Math.PI) / 2; }
  function detailWanted(r, maxZ) {
    if (!r.detailFits()) return null;
    var S = localScale() * dpr;
    var latC = Math.max(-75, Math.min(75, view.lat)) * D2R;
    var z = Math.floor(Math.log(TAU * S * Math.cos(latC) / 256 / 1.15) / Math.LN2);
    if (z < 5) return null;
    z = Math.min(maxZ, z);
    var lons = [], lats = [], ref = view.lon;
    for (var i = 0; i <= 8; i++) for (var j = 0; j <= 6; j++) {
      var ll = lonLatAt(W * i / 8, H * j / 6);
      if (!ll) continue;
      lons.push(ref + wrap180(ll[0] - ref)); lats.push(ll[1]);
    }
    if (lons.length < 6) return null;
    var lo0 = Math.min.apply(null, lons), lo1 = Math.max.apply(null, lons);
    var la0 = Math.max(-85, Math.min.apply(null, lats)), la1 = Math.min(85, Math.max.apply(null, lats));
    if (la0 >= la1) return null;
    for (; z >= 5; z--) {
      var n = 1 << z;
      var x0 = Math.floor((lo0 + 180) / 360 * n), x1 = Math.floor((lo1 + 180) / 360 * n);
      var y0 = Math.max(0, Math.floor(mercY(la1) * n)), y1 = Math.min(n - 1, Math.floor(mercY(la0) * n));
      var nx = Math.min(n, x1 - x0 + 1), ny = y1 - y0 + 1;
      if (nx <= r.slots && ny <= r.slots && nx * ny <= DETAIL_MAX_TILES) return { z: z, x0: ((x0 % n) + n) % n, y0: y0, nx: nx, ny: ny };
    }
    return null;
  }
  function maybeDetail() {
    if (detail.off || !sat || !ui.satellite || !sat.ready()) return;
    var key = [flat ? 1 : 0, view.lon.toFixed(3), view.lat.toFixed(3), view.zoom.toFixed(4), W, H].join();
    if (key === detail.key) return;
    detail.key = key;
    var want = detailWanted(sat, DETAIL_MAX_Z);
    if (!want) {
      if (detail.rect) { detail.rect = null; detail.shown = false; sat.endDetail(); scheduleRender(); }
      return;
    }
    var r = detail.rect;
    if (!r || r.z !== want.z || r.x0 !== want.x0 || r.y0 !== want.y0 || r.nx !== want.nx || r.ny !== want.ny) {
      if (!sat.beginDetail(want)) { detail.off = true; return; }
      detail.rect = want; detail.gen++; detail.put = new Set(); detail.shown = true;
    }
    requestTiles();
  }
  function requestTiles() {
    var r = detail.rect, n = 1 << r.z, changedAny = false;
    for (var j = 0; j < r.ny; j++) for (var i = 0; i < r.nx; i++) {
      var x = (r.x0 + i) % n, y = r.y0 + j, key = r.z + "/" + x + "/" + y;
      if (detail.put.has(key)) continue;
      var t = detail.cache.get(key);
      if (t && t.ok) {
        detail.cache.delete(key); detail.cache.set(key, t);
        if (sat.putTile(t.img, i, j)) { detail.put.add(key); changedAny = true; }
        continue;
      }
      if (t) continue;
      loadTile(r.z, x, y, key);
    }
    trimTiles();
    if (changedAny) scheduleRender();
  }
  function loadTile(z, x, y, key) {
    var t = { img: new Image(), ok: false };
    detail.cache.set(key, t);
    t.img.crossOrigin = "anonymous";
    t.img.decoding = "async";
    t.img.onload = function () {
      t.ok = true; detail.ok++;
      if (!detail.rect) return;
      var r = detail.rect, n = 1 << r.z;
      if (r.z !== z) return;
      var i = ((x - r.x0) % n + n) % n, j = y - r.y0;
      if (i < r.nx && j >= 0 && j < r.ny && !detail.put.has(key) && sat.putTile(t.img, i, j)) { detail.put.add(key); scheduleRender(); }
    };
    var source = detail.source;
    t.img.onerror = function () {
      t.failed = true;
      if (source !== detail.source) return;
      detail.failed++;
      if (detail.ok || detail.failed < 4 || detail.off) return;
      if (detail.source + 1 < DETAIL_URLS.length) {
        detail.source++; detail.failed = 0;
        detail.cache = new Map(); detail.put = new Set(); detail.key = "";
        if (detail.rect) { sat.beginDetail(detail.rect); detail.gen++; }
        scheduleRender();
        return;
      }
      detail.off = true; detail.shown = false;
      sat.endDetail();
      console.warn("satellite detail tiles are unavailable");
      scheduleRender();
    };
    t.img.src = DETAIL_URLS[source].replace("{z}", z).replace("{y}", y).replace("{x}", x);
  }
  function trimTiles() {
    if (detail.cache.size <= 160) return;
    var keep = new Set(detail.put);
    var it = detail.cache.keys();
    while (detail.cache.size > 140) {
      var nx = it.next();
      if (nx.done) break;
      var tv = detail.cache.get(nx.value);
      if (!keep.has(nx.value) && (tv.ok || tv.failed)) detail.cache.delete(nx.value);
    }
  }

  var statusTimer = 0;
  function toast(text, action, onAction, ms) {
    $("status-text").textContent = text;
    var btn = $("status-action");
    if (action) {
      btn.textContent = action; btn.hidden = false;
      btn.onclick = function () { hideToast(); onAction(); };
    } else { btn.hidden = true; btn.onclick = null; }
    $("status").hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(hideToast, ms || (action ? 7000 : 2200));
  }
  function hideToast() { $("status").hidden = true; toastStep = null; }

  function validName(s) { return typeof s === "string" ? s.slice(0, NAME_MAX) : null; }
  function validColor(c) {
    if (isInt(c) && c >= 0 && c < PALETTE) return c;
    if (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
    return null;
  }
  function validLonLat(lon, lat) { return typeof lon === "number" && typeof lat === "number" && isFinite(lon) && isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90; }
  function validCity(row) {
    if (!Array.isArray(row) || row.length < 5) return null;
    var name = validName(row[0]);
    if (name === null || !validLonLat(row[1], row[2])) return null;
    var tier = Math.max(1, Math.min(5, Math.round(+row[3] || 3)));
    return { name: name, lon: row[1], lat: row[2], tier: tier, cap: row[4] ? 1 : 0 };
  }
  function round4(x) { return Math.round(x * 1e4) / 1e4; }
  var MAP_KEYS = ["c", "o", "u", "x", "m", "a", "h", "l", "r", "n", "d", "t"];
  function encodePolys(polys) {
    return polys.map(function (poly) {
      return poly.map(function (ring) {
        var out = [], px = 0, py = 0;
        for (var i = 0; i + 1 < ring.length; i++) {
          var x = Math.round(ring[i][0] * 1e4), y = Math.round(ring[i][1] * 1e4);
          out.push(x - px, y - py); px = x; py = y;
        }
        return out;
      });
    });
  }
  function crossings(ring, limit) {
    var n = ring.length - 1, found = 0;
    for (var i = 0; i < n; i++) {
      var a = ring[i], b = ring[i + 1];
      var ax0 = Math.min(a[0], b[0]), ax1 = Math.max(a[0], b[0]), ay0 = Math.min(a[1], b[1]), ay1 = Math.max(a[1], b[1]);
      for (var j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        var c = ring[j], d = ring[j + 1];
        if (Math.max(c[0], d[0]) < ax0 || Math.min(c[0], d[0]) > ax1 || Math.max(c[1], d[1]) < ay0 || Math.min(c[1], d[1]) > ay1) continue;
        var d1 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]);
        var d2 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]);
        var d3v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        var d4 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        if (((d1 > 0) !== (d2 > 0)) && ((d3v > 0) !== (d4 > 0)) && d1 && d2 && d3v && d4 && ++found > limit) return found;
      }
    }
    return found;
  }
  function loadPolys(polys) {
    var bad = 0;
    for (var a = 0; a < polys.length; a++) for (var b = 0; b < polys[a].length; b++) {
      bad += crossings(polys[a][b], 6);
      if (bad > 6) return null;
    }
    if (bad) { try { return cleanPolys(polys); } catch (e) { return null; } }
    return polys.map(function (poly) {
      return poly.map(function (ring, i) { var A = ringSigned(ring); return (i === 0 ? A > 0 : A < 0) ? ring.slice().reverse() : ring; });
    });
  }
  function decodePolys(rows, left) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 400) return null;
    var polys = [], n = 0;
    for (var a = 0; a < rows.length; a++) {
      var poly = rows[a];
      if (!Array.isArray(poly) || !poly.length || poly.length > 200) return null;
      var rings = [];
      for (var b = 0; b < poly.length; b++) {
        var r = poly[b];
        if (!Array.isArray(r) || r.length < 6 || r.length % 2 || r.length > 5000) return null;
        n += r.length / 2;
        if (n > left) return null;
        var ring = [], x = 0, y = 0;
        for (var i = 0; i < r.length; i += 2) {
          if (!isInt(r[i]) || !isInt(r[i + 1])) return null;
          x += r[i]; y += r[i + 1];
          if (Math.abs(x) > 1800000 || Math.abs(y) > 900000) return null;
          ring.push([x / 1e4, y / 1e4]);
        }
        ring.push(ring[0].slice());
        rings.push(ring);
      }
      polys.push(rings);
    }
    return { polys: polys, n: n };
  }
  function isMapObject(d) {
    if (!d || typeof d !== "object" || Array.isArray(d)) return false;
    var keys = Object.keys(d);
    return keys.every(function (k) { return MAP_KEYS.indexOf(k) >= 0; });
  }
  function makeDiff() {
    var d = {};
    var cs = [];
    countries.forEach(function (c, i) {
      var b = base.countries[i];
      if (b) {
        if (c.name !== b.name || c.color !== b.color) cs.push([i, c.name !== b.name ? c.name : null, c.color !== b.color ? c.color : null]);
      } else if (c.alive) cs.push([i, c.name, c.color]);
    });
    if (cs.length) d.c = cs;
    var o = [], uu = [];
    for (var p = 0; p < nProv; p++) {
      var us = provUnits[p];
      if (!us.length) continue;
      var first = owner[us[0]], mixed = false;
      for (var i = 1; i < us.length; i++) if (owner[us[i]] !== first) { mixed = true; break; }
      if (!mixed) { if (first !== base.provOwner[p]) o.push(p, first); }
      else { var row = [p]; for (i = 0; i < us.length; i++) row.push(owner[us[i]]); uu.push(row); }
    }
    if (o.length) d.o = o;
    if (uu.length) d.u = uu;
    var x = [], m = [], a = [];
    base.cities.forEach(function (b, i) {
      var c = cityIndex.get("b" + i);
      if (!c) { x.push(i); return; }
      if (c.name !== b.name || c.lon !== b.lon || c.lat !== b.lat || c.tier !== b.tier || c.cap !== b.cap) m.push([i, c.name === b.name && b.en ? b.en : c.name, round4(c.lon), round4(c.lat), c.tier, c.cap]);
    });
    cities.forEach(function (c) { if (c.id.charAt(0) === "u") a.push([c.name, round4(c.lon), round4(c.lat), c.tier, c.cap, c.id]); });
    if (x.length) d.x = x;
    if (m.length) d.m = m;
    if (a.length) d.a = a;
    if (townHidden.size) d.t = Array.from(townHidden).sort(function (p, q) { return p - q; });
    if (pieces.length) d.h = pieces.map(function (p) { return [p.owner, encodePolys(p.shape.polys)]; });
    var ls = [];
    countries.forEach(function (c, i) { if (c.alive && c.lines) ls.push([i, c.lines]); });
    if (ls.length) d.l = ls;
    var ns = [];
    countries.forEach(function (c, i) { if (c.alive && isInt(c.spot) && c.spot > 0) ns.push([i, c.spot]); });
    if (ns.length) d.n = ns;
    var ds = [];
    countries.forEach(function (c, i) { if (c.alive && c.claims && c.claims.length && i >= base.countries.length) ds.push([i, c.claims.slice()]); });
    if (ds.length) d.d = ds;
    var rs = [];
    countries.forEach(function (c, i) {
      var r = isInt(c.ruler) ? c.ruler : -1, b = base.countries[i], br = b ? b.ruler : -1;
      if (c.alive && r !== br && (r < 0 || countries[r])) rs.push([i, r]);
    });
    if (rs.length) d.r = rs;
    return d;
  }
  function isEmpty(d) { return !d || Object.keys(d).length === 0; }
  function needsFine(d) { return !!(d && Array.isArray(d.u) && d.u.length); }
  function loadDiff(d, compact) {
    var old = countries;
    var nb = base.countries.length;
    for (var u = 0; u < nUnit; u++) owner[u] = base.provOwner[unitProv[u]];
    countries = base.countries.map(function (b, i) { return { code: b.code, name: b.name, en: b.en, color: b.color, ruler: b.ruler, claims: b.claims ? b.claims.slice() : undefined, alive: true, label: old[i] ? old[i].label : null }; });
    d = isMapObject(d) ? d : {};
    var remap = new Map();
    if (Array.isArray(d.c)) d.c.slice(0, nb + MAX_NEW).forEach(function (row) {
      if (!Array.isArray(row)) return;
      var i = row[0];
      if (!isInt(i) || i < 0) return;
      var name = validName(row[1]), color = validColor(row[2]);
      if (i < nb) { if (name !== null) countries[i].name = name; if (color !== null) countries[i].color = color; return; }
      if (remap.has(i)) return;
      var j;
      if (compact) { if (remap.size >= MAX_NEW) return; j = nb + remap.size; }
      else { if (i >= nb + 100000) return; j = i; }
      remap.set(i, j);
      ensureCountry(j);
      var prev = old[j];
      countries[j] = { code: "N" + j, name: name || T("New country"), color: color === null ? 0 : color, alive: true, label: !compact && prev && prev.alive ? prev.label : null };
    });
    ensureCountry(old.length - 1);
    function ownerOf(v) {
      if (!isInt(v)) return null;
      if (v === -1) return -1;
      if (v >= 0 && v < nb) return v;
      return remap.has(v) ? remap.get(v) : null;
    }
    if (Array.isArray(d.o)) {
      var lim = Math.min(d.o.length, 2 * nProv);
      for (var k = 0; k + 1 < lim; k += 2) {
        var p = d.o[k], v = ownerOf(d.o[k + 1]);
        if (!isInt(p) || p < 0 || p >= nProv || v === null) continue;
        var us = provUnits[p];
        for (var q = 0; q < us.length; q++) owner[us[q]] = v;
      }
    }
    if (Array.isArray(d.u) && fineData) d.u.slice(0, nProv).forEach(function (row) {
      if (!Array.isArray(row)) return;
      var p = row[0];
      if (!isInt(p) || p < 0 || p >= nProv) return;
      var us = provUnits[p];
      if (row.length !== us.length + 1) return;
      for (var i = 0; i < us.length; i++) { var v = ownerOf(row[i + 1]); if (v !== null) owner[us[i]] = v; }
    });
    if (Array.isArray(d.l)) d.l.slice(0, nb + MAX_NEW).forEach(function (row) {
      if (!Array.isArray(row) || !isInt(row[1]) || row[1] < 1 || row[1] > 3) return;
      var i = ownerOf(row[0]);
      if (i !== null && i >= 0 && countries[i]) countries[i].lines = row[1];
    });
    if (Array.isArray(d.d)) d.d.slice(0, MAX_NEW).forEach(function (row) {
      if (!Array.isArray(row) || !Array.isArray(row[1])) return;
      var i = ownerOf(row[0]);
      if (i === null || i < nb || !countries[i]) return;
      var cl = [];
      row[1].slice(0, 12).forEach(function (v) { var o = ownerOf(v); if (o !== null && o >= 0 && o !== i && cl.indexOf(o) < 0) cl.push(o); });
      if (cl.length) countries[i].claims = cl;
    });
    if (Array.isArray(d.n)) d.n.slice(0, nb + MAX_NEW).forEach(function (row) {
      if (!Array.isArray(row) || !isInt(row[1]) || row[1] < 1 || row[1] > 7) return;
      var i = ownerOf(row[0]);
      if (i !== null && i >= 0 && countries[i]) countries[i].spot = row[1];
    });
    if (Array.isArray(d.r)) d.r.slice(0, nb + MAX_NEW).forEach(function (row) {
      if (!Array.isArray(row)) return;
      var i = ownerOf(row[0]), r = ownerOf(row[1]);
      if (i === null || i < 0 || r === null || !countries[i] || r === i) return;
      countries[i].ruler = r;
    });
    cities = []; cityIndex = new Map();
    base.cities.forEach(function (b, i) { setCityState("b" + i, b); });
    var nbc = base.cities.length;
    if (Array.isArray(d.x)) d.x.slice(0, nbc).forEach(function (i) { if (isInt(i) && i >= 0 && i < nbc) setCityState("b" + i, null); });
    if (Array.isArray(d.m)) d.m.slice(0, nbc).forEach(function (row) {
      if (!Array.isArray(row) || !isInt(row[0]) || row[0] < 0 || row[0] >= nbc) return;
      var c = validCity(row.slice(1)), b = base.cities[row[0]];
      if (c && b && b.en && c.name === b.en) c.name = b.name;
      if (c) setCityState("b" + row[0], c);
    });
    if (Array.isArray(d.a)) {
      var rows = d.a.slice(0, MAX_ADDED_CITIES);
      rows.forEach(function (row) { var m = Array.isArray(row) && /^u(\d{1,7})$/.exec(row[5]); if (m) citySeq = Math.max(citySeq, +m[1]); });
      rows.forEach(function (row) {
        var c = validCity(row);
        if (!c) return;
        var id = typeof row[5] === "string" && /^u\d{1,7}$/.test(row[5]) && !cityIndex.has(row[5]) ? row[5] : "u" + (++citySeq);
        setCityState(id, c);
      });
    }
    sortCities();
    townHidden = new Set(Array.isArray(d.t) ? d.t.slice(0, MAX_ADDED_CITIES).filter(function (i) { return isInt(i) && i >= 0 && i < 1000000; }) : []);
    var list = [], left = MAX_PIECE_POINTS;
    if (Array.isArray(d.h)) d.h.slice(0, MAX_PIECES).forEach(function (row) {
      if (!Array.isArray(row)) return;
      var o = ownerOf(row[0]);
      if (o === null) return;
      var dec = decodePolys(row[1], left);
      if (!dec) return;
      left -= dec.n;
      var polys = loadPolys(dec.polys);
      if (polys && polys.length) list.push({ id: ++pieceSeq, owner: o, shape: makeShape(polys), edges: null });
    });
    pieces = list;
    piecesChanged();
    ownersChanged();
    countriesVersion++;
    labelQueue.clear();
    sortLabels();
    freshGroups();
    queueLabels(countries.map(function (c, i) { return i; }));
    if (ui.city && cityIndex.get(ui.city.id) !== ui.city) ui.city = null;
    if (ui.country >= 0 && !(countries[ui.country] && countries[ui.country].alive)) ui.country = -1;
  }
  function replaceMap(d, label) {
    cancelLasso();
    if (stroke) endStroke();
    cancelCityDrag();
    var before = makeDiff();
    loadDiff(d, true);
    var step = pushStep(label, [{ t: "replace", from: before, to: makeDiff() }]);
    ui.city = null; ui.region = -1; ui.piece = null;
    changed();
    return step;
  }
  function save() {
    saveTimer = 0;
    if (demo && demo.ops.length) return;
    try {
      var d = makeDiff();
      if (isEmpty(d)) localStorage.removeItem(STORE);
      else localStorage.setItem(STORE, JSON.stringify({ v: 2, map: d, shared: sharedOpen || undefined }));
    } catch (e) { }
  }
  function readStoredRaw(key) {
    try {
      var s = localStorage.getItem(key);
      if (!s) return null;
      var o = JSON.parse(s);
      return o && isMapObject(o.map) ? o : null;
    } catch (e) { return null; }
  }
  function readStored(key) { var o = readStoredRaw(key); return o ? o.map : null; }

  function bytesToB64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlToBytes(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function streamThrough(bytes, stream) {
    var w = stream.writable.getWriter();
    w.write(bytes).catch(function () { });
    w.close().catch(function () { });
    return new Response(stream.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function encodeMap(d) {
    var bytes = new TextEncoder().encode(JSON.stringify(d));
    if (window.CompressionStream) {
      try { return streamThrough(bytes, new CompressionStream("deflate-raw")).then(function (z) { return "z" + bytesToB64url(z); }); } catch (e) { }
    }
    return Promise.resolve("j" + bytesToB64url(bytes));
  }
  function decodeMap(s) {
    try {
      var kind = s.charAt(0), bytes = b64urlToBytes(s.slice(1));
      var json = kind === "z" ? (window.DecompressionStream ? streamThrough(bytes, new DecompressionStream("deflate-raw")) : Promise.reject(new Error("no DecompressionStream"))) : Promise.resolve(bytes);
      return json.then(function (b) {
        if (b.length > 4e6) throw new Error("too big");
        return JSON.parse(new TextDecoder().decode(b));
      });
    } catch (e) { return Promise.reject(e); }
  }
  $("share").addEventListener("click", function () {
    encodeMap(makeDiff()).then(function (code) {
      var url = location.origin + location.pathname + "#m=" + code;
      if (url.length > 60000) { toast(T("Too many changes for a link: save a file instead")); return; }
      var done = function () { toast(T("Link copied")); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt(T("Copy this link"), url); });
      else window.prompt(T("Copy this link"), url);
    }).catch(function () { toast(T("The link could not be made: save a file instead")); });
  });
  $("export").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ format: "uchronia", v: 2, saved: new Date().toISOString(), map: makeDiff() })], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "uchronia-map.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });
  $("import").addEventListener("click", function () { $("import-file").click(); });
  $("import-file").addEventListener("change", function () {
    var f = $("import-file").files[0];
    $("import-file").value = "";
    if (!f) return;
    if (f.size > 5e6) { toast(T("That file is too big to be a map")); return; }
    f.text().then(function (text) {
      var o = JSON.parse(text);
      var d = o && typeof o === "object" && o.format === "uchronia" ? o.map : o;
      if (!isMapObject(d)) throw new Error("not a map");
      return (needsFine(d) ? loadFine() : Promise.resolve(true)).then(function () {
        var step = replaceMap(d, T("Opening a file"));
        toast(T("Map opened"), T("Undo"), undoIfTop(step));
        toastStep = step;
      });
    }).catch(function () { toast(T("That file is not a map from this page")); });
  });
  $("reset").addEventListener("click", function () {
    if (isEmpty(makeDiff())) { toast(T("This is already the world as it is")); return; }
    var step = replaceMap({}, T("Starting over"));
    toast(T("Back to the world as it is"), T("Undo"), undoIfTop(step));
    toastStep = step;
  });

  function backToMine() {
    var prev = readStored(STORE_PREV);
    if (!prev) { toast(T("Your earlier map is no longer kept")); return; }
    (needsFine(prev) ? loadFine() : Promise.resolve(true)).then(function () { replaceMap(prev, T("Going back to your map")); toast(T("Your map is back")); });
  }
  function openSharedFromHash() {
    var m = /^#m=([A-Za-z0-9_-]{1,300000})$/.exec(location.hash);
    if (!m) return Promise.resolve(false);
    return decodeMap(m[1]).then(function (d) {
      if (!isMapObject(d)) throw new Error("not a map");
      return (needsFine(d) ? loadFine() : Promise.resolve(true)).then(function () {
        var mine = makeDiff();
        var kept = sharedOpen === 2;
        if (!sharedOpen && !isEmpty(mine)) {
          try { localStorage.setItem(STORE_PREV, JSON.stringify({ v: 2, map: mine })); kept = true; } catch (e) { }
        }
        replaceMap(d, T("Opening a shared map"));
        sharedOpen = kept ? 2 : 1;
        requestAnimationFrame(function () { setTimeout(save, 0); });
        history.replaceState(null, "", location.pathname + location.search);
        if (kept) toast(T("A shared map is open"), T("Back to mine"), backToMine, 12000);
        else toast(T("A shared map is open"));
        return true;
      });
    }).catch(function (e) {
      console.warn("shared map", e);
      history.replaceState(null, "", location.pathname + location.search);
      toast(T("That link's map could not be read"));
      return false;
    });
  }

  var tipBox = null, hintOn = null, hintTimer = 0, hintLeft = 0;
  function describeTip(el) {
    var t = el.dataset.tip || "";
    if (t && t !== el.getAttribute("aria-label") && t !== el.textContent.trim()) el.setAttribute("aria-description", t);
    else el.removeAttribute("aria-description");
  }
  function setTip(el, text) {
    if (el.dataset.tip === text) return;
    el.dataset.tip = text;
    describeTip(el);
    if (hintOn === el) fillHint(el);
  }
  function fillHint(el) {
    var t = el.dataset.tip || "", m = /^(.*?)\s*\(([^()]+)\)$/.exec(t);
    tipBox.textContent = m ? m[1] : t;
    if (m) {
      var k = document.createElement("span");
      k.className = "uc-hover-key";
      k.textContent = m[2];
      tipBox.appendChild(k);
    }
    placeHint(el);
  }
  function placeHint(el) {
    var r = el.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight, x, y, gap = 8;
    if (el.dataset.tipSide === "left") {
      x = r.left - gap - w;
      y = r.top + r.height / 2 - h / 2;
    } else {
      x = r.left + r.width / 2 - w / 2;
      y = r.bottom + gap;
      if (y + h > vh - 6) y = r.top - gap - h;
    }
    tipBox.style.left = Math.round(Math.max(6, Math.min(vw - w - 6, x))) + "px";
    tipBox.style.top = Math.round(Math.max(6, Math.min(vh - h - 6, y))) + "px";
  }
  function showHint(el) {
    if (!el.isConnected || !el.dataset.tip || el.closest("[hidden]")) return;
    hintOn = el;
    tipBox.hidden = false;
    fillHint(el);
    tipBox.classList.add("is-on");
  }
  function hideHint() {
    clearTimeout(hintTimer);
    if (hintOn) hintLeft = Date.now();
    hintOn = null;
    if (!tipBox || tipBox.hidden) return;
    tipBox.classList.remove("is-on");
    tipBox.hidden = true;
  }
  (function () {
    tipBox = document.createElement("div");
    tipBox.className = "uc-hover-tip";
    tipBox.setAttribute("role", "tooltip");
    tipBox.setAttribute("aria-hidden", "true");
    tipBox.hidden = true;
    document.body.appendChild(tipBox);
    Array.prototype.forEach.call(document.querySelectorAll("[data-tip]"), describeTip);
    function soon(el) {
      clearTimeout(hintTimer);
      if (hintOn && hintOn !== el) hideHint();
      hintTimer = setTimeout(showHint, Date.now() - hintLeft < 600 ? 40 : 420, el);
    }
    document.addEventListener("pointerover", function (e) {
      if (e.pointerType !== "mouse") return;
      var el = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (el === hintOn) return;
      if (!el) { hideHint(); return; }
      if (!e.buttons) soon(el);
    });
    document.addEventListener("pointerout", function (e) {
      var el = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (el && !el.contains(e.relatedTarget)) hideHint();
    });
    document.addEventListener("focusin", function (e) {
      var el = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (el && el.matches(":focus-visible")) soon(el);
    });
    document.addEventListener("focusout", function (e) { if (hintOn && hintOn.contains(e.target)) hideHint(); });
    document.addEventListener("pointerdown", hideHint, true);
    document.addEventListener("keydown", hideHint, true);
    document.addEventListener("wheel", hideHint, { capture: true, passive: true });
    window.addEventListener("resize", hideHint);
    window.addEventListener("blur", hideHint);
  })();

  (function () {
    var box = $("about"), btn = $("about-btn");
    function setOpen(open) {
      box.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    }
    btn.addEventListener("click", function () {
      var open = !box.classList.contains("is-open");
      setOpen(open);
      box.classList.toggle("is-shut", !open);
    });
    $("about-history").addEventListener("click", function (e) {
      e.preventDefault();
      setOpen(false);
      box.classList.add("is-shut");
      btn.setAttribute("aria-expanded", "false");
      if ($("history").hidden) showHistory(true);
    });
    box.addEventListener("mouseenter", function () {
      box.classList.remove("is-shut");
      if (canHover) btn.setAttribute("aria-expanded", "true");
    });
    box.addEventListener("mouseleave", function () {
      if (box.contains(document.activeElement)) return;
      box.classList.remove("is-shut");
      if (!box.classList.contains("is-open")) btn.setAttribute("aria-expanded", "false");
    });
    box.addEventListener("focusin", function () { if (!box.classList.contains("is-shut")) btn.setAttribute("aria-expanded", "true"); });
    box.addEventListener("focusout", function (e) {
      if (box.contains(e.relatedTarget)) return;
      if (!box.matches(":hover")) box.classList.remove("is-shut");
      if (!box.classList.contains("is-open")) btn.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("pointerdown", function (e) { if (box.classList.contains("is-open") && !box.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !(box.classList.contains("is-open") || box.contains(document.activeElement))) return;
      setOpen(false);
      if (box.contains(document.activeElement)) document.activeElement.blur();
    });
  })();

  var menus = [$("check-menu"), $("file-menu"), $("adv"), $("account-menu")];
  var baseCaps = new Map(), issues = [], checkTimer = 0;
  var DEFAULT_CITY = new RegExp("^(New city|Unnamed city|" + reEsc(T("New city")) + "|" + reEsc(T("Unnamed city")) + ")( \\d+)?$"), UNNAMED_COUNTRY = new RegExp("^(Unnamed country|" + reEsc(T("Unnamed country")) + ")( \\d+)?$");
  function capitalsBy() {
    var by = new Map();
    for (var i = 0; i < cities.length; i++) {
      var c = cities[i];
      if (!c.cap) continue;
      var o = cityOwner(c);
      if (o === null || o < 0) continue;
      if (!by.has(o)) by.set(o, []);
      by.get(o).push(c);
    }
    return by;
  }
  function cityMoved(c) {
    if (c.id.charAt(0) === "u") return true;
    var b = base.cities[+c.id.slice(1)];
    return !!b && (b.lon !== c.lon || b.lat !== c.lat);
  }
  function findIssues() {
    var out = [];
    if (!feats || !base) return out;
    freshGroups();
    var caps = capitalsBy(), names = new Map();
    if (freshCountry >= 0 && currentCountry() !== freshCountry) freshCountry = -1;
    countries.forEach(function (co, i) {
      if (!co.alive || co.claims || i === freshCountry) return;
      var founded = /^N\d+$/.test(co.code);
      if (DEFAULT_NAME.test(co.name) || UNNAMED_COUNTRY.test(co.name)) out.push({ country: i, name: co.name, note: T("Never renamed"), rename: true });
      if (!hasLand(i)) { if (founded) out.push({ country: i, name: co.name, note: T("Has no land") }); return; }
      var cs = caps.get(i) || [], had = baseCaps.get(i) || 0;
      if (!cs.length && (founded || had)) out.push({ country: i, name: co.name, note: T("Has no capital") });
      if (cs.length > 1 && cs.length > had) out.push({ country: i, name: co.name, note: T("Has {n} capitals: {names}", { n: cs.length, names: cs.map(function (c) { return c.name; }).join(T(", ")) }) });
      var key = co.name.trim().toLowerCase();
      if (names.has(key)) out.push({ country: i, name: co.name, note: T("Another country has this name") });
      else names.set(key, i);
    });
    var links = countryLinks(), clashes = new Map();
    countries.forEach(function (co, i) {
      if (!co.alive || !hasLand(i)) return;
      [[links.touch[i], 2], [links.near[i], 1]].forEach(function (pair) {
        pair[0].forEach(function (j) {
          if (!countries[j] || !countries[j].alive || !hasLand(j)) return;
          var a = hueOf(i), b = hueOf(j);
          if (a === b || colorOf(i) !== colorOf(j)) return;
          var lo = Math.min(a, b), hi = Math.max(a, b), key = lo + ":" + hi, was = clashes.get(key);
          if (!was || was.how < pair[1]) clashes.set(key, { a: lo, b: hi, how: pair[1] });
        });
      });
    });
    clashes.forEach(function (c) {
      out.push({ country: c.a, name: countries[c.a].name, note: T(c.how === 2 ? "Same colour as {name}, which borders it" : "Same colour as {name}, just across the water", { name: countries[c.b].name }) });
    });
    cities.forEach(function (c) {
      var unnamed = DEFAULT_CITY.test(c.name);
      if (!unnamed && !cityMoved(c)) return;
      var o = cityOwner(c);
      if (unnamed) out.push({ city: c, name: c.name, note: o === null ? T("Never renamed, at sea") : o < 0 || !countries[o] ? T("Never renamed, on unclaimed land") : T("Never renamed, in {name}", { name: countries[o].name }), rename: true });
      else if (o === null) out.push({ city: c, name: c.name, note: T("Stands in the sea") });
    });
    return out;
  }
  function scheduleChecks() { clearTimeout(checkTimer); checkTimer = setTimeout(runChecks, 300); }
  function runChecks() {
    issues = findIssues();
    var n = $("check-count"), shown = !n.hidden;
    n.hidden = !issues.length;
    if (shown !== !n.hidden) fitBar(true);
    n.textContent = issues.length > 99 ? "99+" : String(issues.length);
    $("check-menu").querySelector("summary").setAttribute("aria-label", issues.length ? T(issues.length === 1 ? "Check: {n} thing to look at" : "Check: {n} things to look at", { n: issues.length }) : T("Check: nothing to fix"));
    if ($("check-menu").open) renderChecks();
  }
  function renderChecks() {
    var box = $("check-list");
    box.textContent = "";
    if (!issues.length) {
      var p = document.createElement("p");
      p.className = "uc-check-empty"; p.textContent = T("Nothing to fix");
      box.appendChild(p);
      return;
    }
    issues.forEach(function (it) {
      var b = document.createElement("button"), t = document.createElement("span"), n = document.createElement("small");
      b.type = "button"; b.className = "uc-menu-item uc-issue";
      t.textContent = it.name; n.textContent = it.note;
      b.appendChild(t); b.appendChild(n);
      b.addEventListener("click", function () { goToIssue(it); });
      box.appendChild(b);
    });
  }
  function goToIssue(it) {
    closeMenus(null);
    if (it.city) {
      if (cityIndex.get(it.city.id) !== it.city) { runChecks(); return; }
      if (ui.tool !== "select" && ui.tool !== "city") setTool("select");
      selectCity(it.city);
      flyTo(it.city.lon, it.city.lat, Math.max(view.zoom, zoomForScale(1600)));
      if (it.rename && canHover) { var ci = $("city-name"); ci.focus(); ci.select(); }
      return;
    }
    var c = it.country;
    if (!countries[c] || !countries[c].alive) { runChecks(); return; }
    if (ui.tool !== "select") setTool("select");
    ui.country = c; ui.city = null; ui.region = -1; ui.piece = null; ui.erase = false; ui.dispute = false;
    renderPanel(); scheduleRender();
    flyToCountry(c);
    if (it.rename && canHover) { var ni = $("country-name"); ni.focus(); ni.select(); }
  }
  $("check-menu").addEventListener("toggle", function () { if ($("check-menu").open) { runChecks(); renderChecks(); } });
  function closeMenus(except) {
    menus.forEach(function (m) { if (m !== except && m.open && !(sheetMode && m.id === "file-menu")) m.open = false; });
  }
  menus.forEach(function (m) {
    m.addEventListener("toggle", function () {
      if (!m.open) return;
      if (!sheetMode) closeMenus(m);
      if (!$("history").hidden) showHistory(false);
    });
  });
  document.addEventListener("pointerdown", function (e) {
    if (sheetMode) return;
    menus.forEach(function (m) { if (m.open && !m.contains(e.target)) m.open = false; });
  }, true);
  window.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || sheetMode) return;
    var open = menus.filter(function (m) { return m.open; })[0];
    if (!open) return;
    e.preventDefault(); e.stopPropagation();
    open.open = false;
    open.querySelector("summary").focus();
  }, true);
  $("file-menu").querySelectorAll(".uc-menu-item").forEach(function (b) {
    b.addEventListener("click", function () {
      if (sheetMode) return;
      $("file-menu").open = false;
      $("file-menu").querySelector("summary").focus();
    });
  });
  var BAR_MODES = [["", "", ""], ["", "", "no-labels"], ["", "no-title", "no-labels"], ["bar-a", "", ""], ["bar-a", "", "no-labels"], ["bar-b", "", "no-labels"],
    ["bar-a", "no-title", "no-labels"], ["bar-b", "no-title", "no-labels"], ["bar-c", "no-title", "no-labels"]];
  var barWidth = -1;
  function itemsBox(el) {
    var l = Infinity, t = Infinity, r = -Infinity, btm = -Infinity;
    Array.prototype.forEach.call(el.children, function (k) {
      var q = k.getBoundingClientRect();
      if (!q.width) return;
      l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); btm = Math.max(btm, q.bottom);
    });
    return l === Infinity ? el.getBoundingClientRect() : { left: l, top: t, right: r, bottom: btm };
  }
  function barFits() {
    var panelBox = panel.getBoundingClientRect(), main = panel.querySelector(".uc-main"), boxes = [main.getBoundingClientRect(), itemsBox(panel.querySelector(".uc-new")), itemsBox(panel.querySelector(".uc-end"))];
    if (main.scrollWidth > main.clientWidth + 1) return false;
    for (var i = 0; i < boxes.length; i++) {
      var a = boxes[i];
      if (a.left < panelBox.left - 1 || a.right > panelBox.right + 1) return false;
      for (var j = i + 1; j < boxes.length; j++) {
        var b = boxes[j];
        if (a.top < b.bottom - 2 && b.top < a.bottom - 2 && a.left < b.right + 8 && b.left < a.right + 8) return false;
      }
    }
    return true;
  }
  function barBase() {
    var bottom = bar.offsetTop + bar.offsetHeight;
    if (bar.classList.contains("has-ctx")) bottom -= bar.querySelector(".uc-context").getBoundingClientRect().height + 6;
    return Math.ceil(bottom);
  }
  function fitBar(force) {
    if (!BAR_MODES || sheetMode || ui.bare) return;
    var w = Math.round(bar.getBoundingClientRect().width);
    if (w === barWidth && !force) return;
    barWidth = w;
    var all = ["bar-a", "bar-b", "bar-c", "no-title", "no-labels"];
    for (var m = 0; m < BAR_MODES.length; m++) {
      all.forEach(function (c) { bar.classList.remove(c); });
      BAR_MODES[m].forEach(function (c) { if (c) bar.classList.add(c); });
      if (barFits()) return;
    }
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitBar(true); });
  if (window.ResizeObserver) new ResizeObserver(function () {
    fitBar(false);
    placeMenus();
    if (sheetMode || ui.bare) return;
    document.documentElement.style.setProperty("--uc-bar-h", (bar.offsetTop + bar.offsetHeight) + "px");
    if (!$("history").hidden) placeDrops();
    var h = barBase();
    if (h !== freeT) { freeT = h; applyView(); scheduleRender(); }
  }).observe(bar);

  var SHEET_HIDDEN = 0, SHEET_PEEK = 1, SHEET_OPEN = 2;
  var sheetGestureAt = 0;
  function sheetState() {
    return panel.classList.contains("is-open") ? SHEET_OPEN : panel.classList.contains("is-hidden") ? SHEET_HIDDEN : SHEET_PEEK;
  }
  function setSheetState(st) {
    st = Math.max(SHEET_HIDDEN, Math.min(SHEET_OPEN, st));
    var open = st === SHEET_OPEN;
    panel.classList.toggle("is-open", open);
    panel.classList.toggle("is-hidden", st === SHEET_HIDDEN);
    document.body.classList.toggle("uc-sheet-open", open);
    var controls = document.querySelector(".uc-controls");
    controls.classList.toggle("is-lifted", open);
    controls.classList.toggle("is-low", st === SHEET_HIDDEN);
    $("sheet-handle").setAttribute("aria-expanded", String(open));
    $("sheet-handle").setAttribute("aria-label", T(open ? "Show less" : "Show more"));
    if (!open) panel.scrollTop = 0;
    setTimeout(function () { layout(); scheduleRender(); }, 300);
  }
  $("sheet-handle").addEventListener("click", function () {
    if (performance.now() - sheetGestureAt < 500) return;
    var st = sheetState();
    setSheetState(st === SHEET_OPEN ? SHEET_PEEK : st + 1);
  });
  [$("country-name"), $("city-name")].forEach(function (inp) {
    inp.addEventListener("focus", function () {
      if (sheetMode && !panel.classList.contains("is-open") && performance.now() - sheetGestureAt > 500) setSheetState(SHEET_OPEN);
    });
  });
  var sheetDrag = null;
  panel.addEventListener("pointerdown", function (e) {
    if (!sheetMode) return;
    var onHandle = !!(e.target.closest && e.target.closest(".uc-sheet-handle, .uc-head"));
    if (e.pointerType === "mouse") {
      if (e.button !== 0 || !onHandle || e.target.closest("input, select, textarea, a, .uc-about")) return;
      e.preventDefault();
    }
    sheetDrag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), engaged: false, onHandle: onHandle };
  });
  panel.addEventListener("pointermove", function (e) {
    var d = sheetDrag;
    if (!d || e.pointerId !== d.id) return;
    var dy = e.clientY - d.y0, dx = e.clientX - d.x0;
    if (!d.engaged) {
      if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
      if (sheetState() === SHEET_OPEN && !d.onHandle && !(panel.scrollTop <= 0 && dy > 0)) { sheetDrag = null; return; }
      d.engaged = true;
      try { panel.setPointerCapture(e.pointerId); } catch (err) { }
      panel.classList.add("is-dragging");
      if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
    }
    var y = Math.max(0, dy);
    panel.style.transform = y ? "translateY(" + y + "px)" : "";
  });
  function endSheetDrag(e) {
    var d = sheetDrag;
    if (!d || e.pointerId !== d.id) return;
    sheetDrag = null;
    if (!d.engaged) return;
    sheetGestureAt = performance.now();
    var dy = e.clientY - d.y0, v = dy / Math.max(1, performance.now() - d.t0);
    panel.classList.remove("is-dragging");
    panel.style.transform = "";
    var st = sheetState();
    if (dy > 40 || v > 0.4) setSheetState(st - 1);
    else if (dy < -40 || v < -0.4) setSheetState(st + 1);
  }
  panel.addEventListener("pointerup", endSheetDrag);
  panel.addEventListener("pointercancel", endSheetDrag);

  var BASE_COLORS = {
    ABW: 1, AFG: 6, AGO: 5, AIA: 3, ALB: 3, ALD: 2, AND: 3, ARE: 3, ARG: 6, ARM: 6, ASM: 6, ATA: "#ffffff", ATC: 0,
    ATF: 7, ATG: 9, AUS: 0, AUT: 2, AZE: 4, BDI: 6, BEL: 0, BEN: 5, BFA: 2, BGD: 5, BGR: 9, BHR: 6, BHS: 1, BIH: 7,
    BLM: 7, BLR: 5, BLZ: 0, BMU: 3, BOL: 5, BRA: 8, BRB: 9, BRN: 8, BTN: 6, BWA: 9, CAF: 8, CAN: 9, CHE: 3, CHL: 3,
    CHN: 3, CIV: 9, CLP: 7, CMR: 4, COD: 2, COG: 1, COK: 4, COL: 4, COM: 3, CPV: 7, CRI: 5, CSI: 0, CUB: 2, CUW: 1,
    CYM: 3, CYN: 7, CYP: 9, CZE: 0, DEU: 9, DJI: 3, DMA: 5, DNK: 3, DOM: 4, DZA: 1, ECU: 1, EGY: 0, ERI: 8, ESB: 3,
    ESP: 0, EST: 4, ETH: 5, FIN: 2, FJI: 5, FLK: 3, FRA: 7, FRO: 3, FSM: 7, GAB: 9, GBR: 3, GEO: 3, GGY: 3, GHA: 4,
    GIB: 3, GIN: 0, GMB: 1, GNB: 2, GNQ: 6, GRC: 6, GRD: 4, GRL: 3, GTM: 9, GUM: 6, GUY: 3, HKG: 3, HMD: 0, HND: 7,
    HRV: 5, HTI: 9, HUN: 1, IDN: 5, IMN: 3, IND: 1, IOA: 0, IOT: 3, IRL: 9, IRN: 9, IRQ: 5, ISL: 2, ISR: 6, ITA: 8,
    JAM: 3, JEY: 3, JOR: 3, JPN: 5, KAS: 7, KAZ: 7, KEN: 9, KGZ: 2, KHM: 4, KIR: 1, KNA: 8, KOR: 1, KOS: 8, KWT: 1,
    LAO: 7, LBN: 8, LBR: 3, LBY: 9, LCA: 1, LIE: 6, LKA: 4, LSO: 3, LTU: 1, LUX: 8, LVA: 9, MAC: 3, MAF: 7, MAR: 7,
    MCO: 2, MDA: 3, MDG: 6, MDV: 5, MEX: 4, MHL: 6, MKD: 0, MLI: 6, MLT: 4, MMR: 8, MNE: 4, MNG: 0, MNP: 6, MOZ: 8,
    MRT: 8, MSR: 3, MUS: 0, MWI: 7, MYS: 2, NAM: 2, NCL: 7, NER: 7, NFK: 0, NGA: 0, NIC: 1, NIU: 4, NLD: 1, NOR: 6,
    NPL: 0, NRU: 8, NZL: 4, OMN: 0, PAK: 8, PAN: 8, PCN: 3, PER: 9, PGA: 5, PHL: 9, PLW: 9, PNG: 1, POL: 4, PRI: 6,
    PRK: 7, PRT: 6, PRY: 0, PSX: 1, PYF: 7, QAT: 8, ROU: 0, RUS: 8, RWA: 9, SAH: 4, SAU: 7, SDN: 1, SDS: 0, SEN: 5,
    SGP: 8, SGS: 3, SHN: 3, SLB: 5, SLE: 7, SLV: 3, SMR: 3, SOL: 6, SOM: 4, SPM: 7, SRB: 2, STP: 2, SUR: 1, SVK: 7,
    SVN: 6, SWE: 7, SWZ: 1, SXM: 1, SYC: 1, SYR: 4, TCA: 3, TCD: 3, TGO: 8, THA: 0, TJK: 4, TKM: 3, TLS: 9, TON: 4,
    TTO: 6, TUN: 3, TUR: 1, TUV: 5, TWN: 6, TZA: 1, UGA: 7, UKR: 6, UMI: 6, URY: 7, USA: 6, USG: 6, UZB: 0, VAT: 4,
    VCT: 2, VEN: 0, VGB: 3, VIR: 6, VNM: 1, VUT: 0, WLF: 7, WSB: 3, WSM: 0, YEM: 2, ZAF: 6, ZMB: 0, ZWE: 4
  };
  function colorAll() {
    freshGroups();
    var links = countryLinks(unitCloseWide), hue = countries.map(function (c, i) { return hueOf(i); });
    var adj = countries.map(function () { return new Set(); }), closeAdj = countries.map(function () { return new Set(); });
    links.touch.forEach(function (set, i) { set.forEach(function (j) { var a = hue[i], b = hue[j]; if (a !== b) { adj[a].add(b); adj[b].add(a); } }); });
    links.near.forEach(function (set, i) { set.forEach(function (j) { var a = hue[i], b = hue[j]; if (a !== b && !adj[a].has(b)) { closeAdj[a].add(b); closeAdj[b].add(a); } }); });
    var order = countries.map(function (c, i) { return i; }).filter(function (i) { return hue[i] === i; });
    order.sort(function (x, y) { return (adj[y].size + closeAdj[y].size) - (adj[x].size + closeAdj[x].size) || x - y; });
    var used = new Array(PALETTE).fill(0), done = new Array(countries.length).fill(false);
    order.forEach(function (i) {
      // Our world's countries open in the colours Noah chose, as given, even where two neighbours share one.
      var k = BASE_COLORS[countries[i].code];
      if (!isInt(k) && typeof k !== "string") return;
      countries[i].color = k; if (isInt(k)) used[k]++; done[i] = true;
    });
    order.forEach(function (i) {
      if (done[i]) return;
      var near = [], close = [];
      adj[i].forEach(function (n) { if (done[n]) near.push(countries[n].color); });
      closeAdj[i].forEach(function (n) { if (done[n]) close.push(countries[n].color); });
      var code = countries[i].code, h = 0;
      for (var k = 0; k < code.length; k++) h = (h * 31 + code.charCodeAt(k)) >>> 0;
      var rot = used.map(function (n, k) { return n + ((k + h) % PALETTE) * 0.01; });
      var best = pickTone(near, rot, close);
      countries[i].color = best; used[best]++; done[i] = true;
    });
    countries.forEach(function (c, i) { if (hue[i] !== i) c.color = countries[hue[i]].color; });
  }

  function closeUnits(arcs) {
    var grid = new Map(), pts = [], STEP = 0.4;
    function add(lon, lat, u) {
      var gx = Math.floor((lon + 180) / 1) % 360, gy = Math.floor(lat + 90);
      var key = gy * 400 + gx, list = grid.get(key);
      if (!list) { list = []; grid.set(key, list); }
      list.push(pts.length);
      pts.push(lon, lat, u);
    }
    for (var a = 0; a < arcA.length; a++) {
      if (arcB[a] >= 0 || arcA[a] < 0 || arcSeam[a]) continue;
      var arc = arcs[a], u = arcA[a];
      if (!arc || !arc.length) continue;
      for (var k = 0; k < arc.length; k++) {
        add(arc[k][0], arc[k][1], u);
        if (k + 1 < arc.length) {
          var dx = arc[k + 1][0] - arc[k][0], dy = arc[k + 1][1] - arc[k][1];
          if (Math.abs(dx) > 180) continue;
          var n = Math.floor(Math.max(Math.abs(dx), Math.abs(dy)) / STEP);
          for (var j = 1; j <= n; j++) add(arc[k][0] + dx * j / (n + 1), arc[k][1] + dy * j / (n + 1), u);
        }
      }
    }
    var close = new Array(nUnit), wide = new Array(nUnit), seen = new Set(), seenWide = new Set(), KMD = 111.195, WIDE_KM = CLOSE_KM * 1.3, reach = WIDE_KM / KMD;
    for (var q = 0; q < nUnit; q++) { close[q] = []; wide[q] = []; }
    for (var i = 0; i < pts.length; i += 3) {
      var lon = pts[i], lat = pts[i + 1], pu = pts[i + 2];
      var cos = Math.max(0.05, Math.cos(lat * Math.PI / 180));
      var ry = Math.ceil(reach), rx = Math.min(180, Math.ceil(reach / cos));
      var cy = Math.floor(lat + 90), cx = Math.floor(lon + 180) % 360;
      for (var yy = cy - ry; yy <= cy + ry; yy++) {
        if (yy < 0 || yy >= 180) continue;
        for (var xx = cx - rx; xx <= cx + rx; xx++) {
          var list = grid.get(yy * 400 + ((xx % 360) + 360) % 360);
          if (!list) continue;
          for (var m = 0; m < list.length; m++) {
            var o = list[m];
            if (o <= i) continue;
            var uo = pts[o + 2];
            if (uo === pu) continue;
            var lo = pu < uo ? pu : uo, hi = pu < uo ? uo : pu, pair = lo * 1048576 + hi;
            if (seen.has(pair) && seenWide.has(pair)) continue;
            var ddx = pts[o] - lon;
            if (ddx > 180) ddx -= 360; else if (ddx < -180) ddx += 360;
            var ddy = pts[o + 1] - lat, mc = Math.cos((lat + pts[o + 1]) * Math.PI / 360);
            var km = Math.sqrt(ddx * ddx * mc * mc + ddy * ddy) * KMD;
            if (km > WIDE_KM) continue;
            if (!seenWide.has(pair)) { seenWide.add(pair); wide[lo].push(hi); wide[hi].push(lo); }
            if (km > CLOSE_KM || seen.has(pair)) continue;
            seen.add(pair);
            close[lo].push(hi); close[hi].push(lo);
          }
        }
      }
    }
    unitCloseWide = wide;
    return close;
  }
  function countryLinks(closeList) {
    var touch = countries.map(function () { return new Set(); }), near = countries.map(function () { return new Set(); });
    for (var a = 0; a < arcA.length; a++) {
      var b = arcB[a];
      if (b < 0 || arcA[a] < 0) continue;
      var oa = owner[arcA[a]], ob = owner[b];
      if (oa >= 0 && ob >= 0 && oa !== ob && !isDispute(oa) && !isDispute(ob)) { touch[oa].add(ob); touch[ob].add(oa); }
    }
    var cl = closeList || unitClose;
    if (cl) for (var u = 0; u < cl.length; u++) {
      var ou = owner[u];
      if (ou < 0 || isDispute(ou)) continue;
      cl[u].forEach(function (q) { var oq = owner[q]; if (oq >= 0 && !isDispute(oq) && oq !== ou && !touch[ou].has(oq)) { near[ou].add(oq); near[oq].add(ou); } });
    }
    return { touch: touch, near: near };
  }

  function setGeometry(topo, isFine) {
    objKey = isFine ? "units" : "provinces";
    baseObjects = topo.objects;
    detailGeo = null;
    hasDetail = !!topo.detail;
    var geoms = topo.objects[objKey].geometries;
    nUnit = geoms.length;
    unitProv = new Int32Array(nUnit);
    unitName = new Array(nUnit);
    unitNameL = new Array(nUnit);
    for (var u = 0; u < nUnit; u++) {
      var pr = geoms[u].properties || {};
      unitProv[u] = isFine ? pr.p : u;
      unitName[u] = pr.n || "";
      unitNameL[u] = unitName[u] && unitProv[u] >= 0 && unitProv[u] < nProv && base ? PN("u", unitCode(unitProv[u]) + "|" + unitName[u], unitName[u]) : unitName[u];
    }
    provUnits = [];
    for (var p = 0; p < nProv; p++) provUnits.push([]);
    for (u = 0; u < nUnit; u++) if (unitProv[u] >= 0 && unitProv[u] < nProv) provUnits[unitProv[u]].push(u);
    var pre = topojson.presimplify(topo, topojson.sphericalTriangleArea);
    var weights = [];
    pre.arcs.forEach(function (arc) { arc.forEach(function (pt) { if (isFinite(pt[2])) weights.push(pt[2]); }); });
    weights.sort(function (x, y) { return x - y; });
    var keep = function (fraction) { return weights[Math.max(0, Math.min(weights.length - 1, Math.floor((1 - fraction) * (weights.length - 1))))]; };
    levels = [topojson.simplify(pre, keep(0.11)), topojson.simplify(pre, keep(0.33)), pre];
    var gj = levels.map(function (t) { return topojson.feature(t, t.objects[objKey]).features; });
    geoFull = topojson.feature(topo, topo.objects[objKey]).features;
    feats = gj.map(prepare);
    arcLines = levels.map(function (t) { return t.arcs.map(prepareArc); });
    arcSeam = new Uint8Array(pre.arcs.length);
    pre.arcs.forEach(function (arc, a) {
      var seam = arc.length > 1;
      for (var k = 0; k < arc.length && seam; k++) if (!(Math.abs(arc[k][0]) > 179.9999 || arc[k][1] < -89.9999)) seam = false;
      arcSeam[a] = seam ? 1 : 0;
    });
    arcA = new Int32Array(topo.arcs.length).fill(-1);
    arcB = new Int32Array(topo.arcs.length).fill(-1);
    geoms.forEach(function (g, u) {
      var polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
      polys.forEach(function (rings) {
        rings.forEach(function (ring) {
          ring.forEach(function (k) {
            var a = k < 0 ? ~k : k;
            if (arcA[a] < 0) arcA[a] = u;
            else if (arcA[a] !== u) arcB[a] = u;
          });
        });
      });
    });
    unitNeighbors = new Array(nUnit);
    for (u = 0; u < nUnit; u++) unitNeighbors[u] = [];
    for (var a = 0; a < arcA.length; a++) {
      if (arcB[a] < 0 || arcA[a] < 0) continue;
      unitNeighbors[arcA[a]].push(arcB[a]);
      unitNeighbors[arcB[a]].push(arcA[a]);
    }
    unitClose = closeUnits(levels[1].arcs);
    unitArea = new Float64Array(nUnit);
    for (u = 0; u < nUnit; u++) {
      var ar = d3.geoArea(geoFull[u]);
      if (ar > TAU) ar = 2 * TAU - ar;
      unitArea[u] = ar * R_KM * R_KM;
    }
    buildUnitGrid();
    shapeCache.forEach(function (m) { m.clear(); });
    regionShapes.clear();
    selCache = { c: -2, v: -1, arcs: [] };
    cities.forEach(function (c) { c.u = -2; });
    groupsDirty = true; arcsDirty = true;
    ui.hover = -1;
    fineData = isFine;
  }

  var fineLoad = null;
  function loadFine() {
    if (fineData) return Promise.resolve(true);
    if (!fineLoad) {
      $("fine").disabled = true;
      fineLoad = Promise.all([fetchJSON("data/units.json"), LANG === "en" ? null : fetchJSON("lang/places-" + LANG + "-units.json").catch(function () { return null; })]).then(function (res) {
        var t = res[0];
        if (res[1] && res[1].u) PL.u = res[1].u;
        if (!t.objects || !t.objects.units || !Array.isArray(t.provinces) || t.provinces.length !== nProv) throw new Error("units do not match");
        switchToFine(t);
        $("fine").disabled = !ui.regionLines;
        return true;
      }).catch(function (e) {
        console.warn("finer regions", e);
        fineLoad = null;
        $("fine").disabled = !ui.regionLines;
        toast(T("The smaller subdivisions did not load"));
        return false;
      });
    }
    return fineLoad;
  }
  function switchToFine(t) {
    if (stroke) endStroke();
    cancelCityDrag();
    var provOwner = new Int32Array(nProv);
    for (var p = 0; p < nProv; p++) provOwner[p] = provUnits[p].length ? owner[provUnits[p][0]] : base.provOwner[p];
    var region = ui.region >= 0 ? unitProv[ui.region] : -1;
    setGeometry(t, true);
    geomGen++;
    owner = new Int32Array(nUnit);
    for (var u = 0; u < nUnit; u++) owner[u] = provOwner[unitProv[u]];
    ui.region = region >= 0 && provUnits[region].length ? provUnits[region][0] : -1;
    ownersChanged();
    queueLabels(countries.map(function (c, i) { return i; }));
    renderPanel();
    scheduleRender();
  }
  $("fine").addEventListener("change", function () {
    var on = $("fine").checked;
    try { localStorage.setItem(STORE_FINE, on ? "1" : "0"); } catch (e) { }
    if (!on) { ui.fine = false; arcsDirty = true; renderPanel(); scheduleRender(); return; }
    loadFine().then(function (ok) {
      ui.fine = !!ok;
      arcsDirty = true;
      if (!ok) try { localStorage.setItem(STORE_FINE, "0"); } catch (e) { }
      renderPanel(); scheduleRender();
    });
  });

  function setNames() {
    ui.countryNames = $("show-countries").checked;
    ui.cityNames = $("show-cities").checked;
    ui.towns = $("show-towns").checked;
    ui.scaleBar = $("show-scale").checked;
    ui.gridLabels = $("show-grid").checked;
    ui.rivers = $("show-rivers").checked;
    ui.terrain = $("show-terrain").checked;
    ui.lakes = $("show-lakes").checked;
    ui.midLakes = $("show-mid-lakes").checked;
    ui.waterNames = $("show-water-names").checked;
    if (ui.regionLines !== $("show-region-lines").checked) arcsDirty = true;
    ui.regionLines = $("show-region-lines").checked;
    if (!ui.regionLines && ui.fine) {
      ui.fine = false;
      $("fine").checked = false;
      try { localStorage.setItem(STORE_FINE, "0"); } catch (e) { }
    }
    try { localStorage.setItem(STORE_NAMES, [ui.countryNames, ui.cityNames, ui.scaleBar, ui.gridLabels, ui.rivers, ui.terrain, ui.towns, ui.lakes, ui.waterNames, ui.regionLines, ui.midLakes].map(function (on) { return on ? "1" : "0"; }).join("")); } catch (e) { }
    renderPanel();
    scheduleRender();
  }
  ["show-countries", "show-cities", "show-towns", "show-scale", "show-grid", "show-rivers", "show-terrain", "show-lakes", "show-mid-lakes", "show-water-names", "show-region-lines"].forEach(function (id) { $(id).addEventListener("change", setNames); });

  function init(topo, cityRows) {
    var geoms = topo.objects.provinces.geometries;
    nProv = geoms.length;
    var codeIndex = new Map();
    countries = topo.countries.map(function (c, i) { codeIndex.set(c.c, i); return { code: c.c, name: PN("c", c.c, c.n), en: c.n, color: 0, ruler: -1, alive: true, label: null }; });
    Object.keys(HELD_BY).forEach(function (k) { HELD_BY[k].split(" ").forEach(function (h) { if (codeIndex.has(k) && codeIndex.has(h)) countries[codeIndex.get(h)].ruler = codeIndex.get(k); }); });
    Object.keys(DISPUTED_BY).forEach(function (k) {
      if (!codeIndex.has(k)) return;
      var cl = DISPUTED_BY[k].split(" ").filter(function (h) { return codeIndex.has(h); }).map(function (h) { return codeIndex.get(h); });
      if (cl.length > 1) countries[codeIndex.get(k)].claims = cl;
    });
    provName = new Array(nProv);
    var provOwner = new Int32Array(nProv);
    groupName = (topo.groups || []).map(function (g) { return String(g.n); });
    groupNameL = (topo.groups || []).map(function (g) { return PN("g", g.c + "|" + g.n, String(g.n)); });
    provNameL = new Array(nProv);
    groupProvs = groupName.map(function () { return []; });
    provGroup = new Int32Array(nProv).fill(-1);
    for (var p = 0; p < nProv; p++) {
      provName[p] = geoms[p].properties.n;
      provNameL[p] = PN("p", geoms[p].properties.c + "|" + provName[p], provName[p]);
      provOwner[p] = codeIndex.has(geoms[p].properties.c) ? codeIndex.get(geoms[p].properties.c) : UNCLAIMED;
      var g = geoms[p].properties.g;
      if (g >= 0 && g < groupName.length) { provGroup[p] = g; groupProvs[g].push(p); }
    }
    setGeometry(topo, false);
    owner = new Int32Array(nUnit);
    for (var u = 0; u < nUnit; u++) owner[u] = provOwner[unitProv[u]];
    graticule = makeGraticule();
    graticuleIdx = graticule.map(function (g, i) { return i; });
    colorAll();
    cities = []; cityIndex = new Map();
    var baseCities = cityRows.map(function (r) { return { name: PN("city", r[0] + "|" + r[1] + "|" + r[2], r[0]), en: r[0], lon: r[1], lat: r[2], tier: r[3], cap: r[4] }; });
    base = {
      provOwner: provOwner,
      countries: countries.map(function (c) { return { code: c.code, name: c.name, en: c.en, color: c.color, ruler: c.ruler, claims: c.claims }; }),
      cities: baseCities
    };
    baseCities.forEach(function (b, i) { setCityState("b" + i, b); });
    sortCities();
    ownersChanged();
    baseCaps = new Map();
    capitalsBy().forEach(function (list, o) { baseCaps.set(o, list.length); });
    var stored = readStoredRaw(STORE);
    var finePref = null;
    try { finePref = localStorage.getItem(STORE_FINE); } catch (e) { }
    var flatPref = null;
    try { flatPref = localStorage.getItem(STORE_FLAT); } catch (e) { }
    var namesPref = null;
    try { namesPref = localStorage.getItem(STORE_NAMES); } catch (e) { }
    if (namesPref && namesPref.length >= 2) { ui.countryNames = namesPref[0] !== "0"; ui.cityNames = namesPref[1] !== "0"; ui.scaleBar = namesPref[2] !== "0"; ui.gridLabels = namesPref[3] !== "0"; ui.rivers = namesPref[4] !== "0"; ui.terrain = namesPref[5] !== "0"; ui.towns = namesPref[6] === "1"; ui.lakes = namesPref[7] !== "0"; ui.waterNames = namesPref[8] !== "0"; ui.regionLines = namesPref[9] !== "0"; ui.midLakes = namesPref[10] !== "0"; }
    if (flatPref === "1") { flat = true; view.zoom = window.innerWidth <= 640 ? 2 : 1; $("flat-btn").setAttribute("aria-pressed", "true"); $("flat-btn").setAttribute("aria-label", T("Globe")); setTip($("flat-btn"), T("Globe (M)")); }
    if (stored && !needsFine(stored.map)) { loadDiff(stored.map, true); sharedOpen = stored.shared === 2 ? 2 : stored.shared ? 1 : 0; }
    else queueLabels(countries.map(function (c, i) { return i; }));

    refreshPalette();
    layout();
    var satPref = null;
    try { satPref = localStorage.getItem(STORE_SAT); } catch (e) { }
    if (satPref === "1") setSatellite(true);
    renderPanel();
    scheduleRender();
    var ready = Promise.resolve(true), fineDone = false, shownAt = performance.now();
    if (finePref === "1" || (stored && needsFine(stored.map))) {
      ready = loadFine().then(function (ok) {
        if (ok && finePref === "1" && ui.regionLines) { ui.fine = true; arcsDirty = true; }
        if (ok && stored && needsFine(stored.map)) { loadDiff(stored.map, true); sharedOpen = stored.shared === 2 ? 2 : stored.shared ? 1 : 0; }
        renderPanel(); scheduleRender();
      });
    }
    ready.then(function () { fineDone = true; }, function () { fineDone = true; });
    ready.then(openSharedFromHash).then(scheduleChecks).then(function () { if (signedBack) { showHistory(true); takeDraft(); } });
    loadRivers();
    var settled = function () {
      return fineDone && labelQueue.size === 0 && (!ui.rivers || riversDone)
        && (!ui.terrain || ui.satellite || (reliefTried && (!relief || relief.ready())))
        && (!ui.satellite || !sat || sat.ready());
    };
    var reveal = function () {
      var l = $("load");
      if (!l) return;
      if (playIntro()) {
        l.remove();
        bar.classList.add("is-ruled", "is-ruled-still");
        firstTour(3300);
        return;
      }
      firstTour(900);
      l.classList.add("is-gone");
      bar.classList.add("is-ruled");
      setTimeout(function () { if (l.isConnected) l.remove(); }, 1000);
    };
    (function wait() {
      if (settled() || performance.now() - shownAt > 8000) requestAnimationFrame(function () { requestAnimationFrame(reveal); });
      else setTimeout(wait, 120);
    })();
  }

  var darkMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function currentStyle() {
    var r = document.documentElement;
    return r.getAttribute("data-uc-style") === "antique" ? "antique" : r.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }
  function applyStyle(st) {
    var r = document.documentElement;
    if (st === "antique") { r.setAttribute("data-uc-style", "antique"); r.setAttribute("data-theme", "light"); }
    else { r.removeAttribute("data-uc-style"); r.setAttribute("data-theme", st === "dark" ? "dark" : "light"); }
  }
  function setStyle(st) {
    applyStyle(st);
    try {
      if (st === "antique") localStorage.setItem(STORE_STYLE, "antique");
      else { localStorage.setItem(STORE_STYLE, "plain"); localStorage.setItem("ndl-theme", st); }
    } catch (e) { }
  }
  function syncStyle() {
    var t = null, st = null;
    try { t = localStorage.getItem("ndl-theme"); st = localStorage.getItem(STORE_STYLE); } catch (e) { }
    if (t === "white") t = "light";
    st = st !== "plain" ? "antique" : t === "dark" || t === "light" ? t : darkMedia && darkMedia.matches ? "dark" : "light";
    if (st !== currentStyle()) applyStyle(st);
  }
  function styleChanged() {
    var bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (bg) document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", bg); });
    var faces = ["400", "italic 400"].map(function (w) { return w + " 20px 'IM Fell English'"; });
    if (pal.antique && document.fonts && document.fonts.load && !faces.every(function (f) { return document.fonts.check(f); })) {
      Promise.all(faces.map(function (f) { return document.fonts.load(f); })).then(remeasure, function () { });
    }
  }
  document.querySelectorAll("#style-seg button").forEach(function (b) {
    b.addEventListener("click", function () { if (b.dataset.style !== currentStyle()) setStyle(b.dataset.style); });
  });
  window.addEventListener("storage", function (e) { if (e.key === "ndl-theme" || e.key === STORE_STYLE) syncStyle(); if (e.key === STORE_SAFE) applySafe(e.newValue === "1"); });
  // The colour-blind safe colours are a second set of the ten for each style in app.css, under data-uc-palette="safe".
  function applySafe(on) {
    if (on) document.documentElement.setAttribute("data-uc-palette", "safe");
    else document.documentElement.removeAttribute("data-uc-palette");
    $("safe-colours").checked = !!on;
  }
  try { applySafe(localStorage.getItem(STORE_SAFE) === "1"); } catch (e) { applySafe(false); }
  $("safe-colours").addEventListener("change", function () {
    var on = $("safe-colours").checked;
    applySafe(on);
    try { localStorage.setItem(STORE_SAFE, on ? "1" : "0"); } catch (e) { }
  });
  window.addEventListener("pageshow", syncStyle);
  if (darkMedia && darkMedia.addEventListener) darkMedia.addEventListener("change", syncStyle);

  function setBare(on) {
    ui.bare = !!on;
    closeMenus(null);
    document.body.classList.toggle("is-bare", ui.bare);
    var b = $("ui-btn");
    b.setAttribute("aria-pressed", String(ui.bare));
    b.setAttribute("aria-label", T(ui.bare ? "Show the interface" : "Hide the interface"));
    setTip(b, T(ui.bare ? "Show the interface (H)" : "Hide the interface (H)"));
    hideTip();
    layout();
    scheduleRender();
  }
  $("ui-btn").addEventListener("click", function () { setBare(!ui.bare); });
  window.addEventListener("resize", function () { layout(); scheduleRender(); });
  window.addEventListener("hashchange", openSharedFromHash);
  new MutationObserver(function () { refreshPalette(); styleChanged(); renderPanel(); scheduleRender(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-uc-style", "data-uc-palette"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    widthCache.clear(); glyphCache.clear(); if (paintWidths) paintWidths.clear();
    cities.forEach(function (c) { c.w = 0; });
    if (feats) queueLabels(countries.map(function (c, i) { return i; }));
    scheduleRender();
  });

  var HISTORIAN = "https://jvcmeuqlyygpwelmvxuv.supabase.co/functions/v1/historian", STORE_HISTORY = "uchronia-history";
  var places = new Map(), historyBusy = false, historyKey = "";
  var AUTH = "https://jvcmeuqlyygpwelmvxuv.supabase.co/auth/v1", STORE_AUTH = "chronia-auth", STORE_PREMIUM = "chronia-premium";
  var session = null, sessionRead = false, refreshing = null, historianLeft = null, historianCap = 5, historianPremium = null, signedBack = false;
  function readSession() {
    if (sessionRead) return session;
    sessionRead = true;
    try {
      var s = JSON.parse(localStorage.getItem(STORE_AUTH) || "null");
      session = s && typeof s.a === "string" && typeof s.r === "string" ? s : null;
      if (session && !session.email) session.email = claimsOf(session.a).email || "";
      localStorage.removeItem("uchronia-auth");
    } catch (e) { session = null; }
    return session;
  }
  function keepSession(s) {
    session = s; sessionRead = true;
    if (!s) { historianLeft = null; historianPremium = null; $("about-premium").hidden = false; }
    try { if (s) localStorage.setItem(STORE_AUTH, JSON.stringify(s)); else { localStorage.removeItem(STORE_AUTH); localStorage.removeItem(STORE_PREMIUM); } } catch (e) { }
  }
  function claimsOf(token) {
    try {
      var p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p), function (ch) { return ch.charCodeAt(0); }))) || {};
    } catch (e) { return {}; }
  }
  function sessionFrom(a, r, was) { var c = claimsOf(a); return { a: a, r: r, e: (+c.exp || 0) * 1000, email: typeof c.email === "string" ? c.email : was ? was.email : "" }; }
  (function takeSignIn() {
    var h = location.hash;
    if (!/^#(.*&)?(access_token|error_description)=/.test(h)) return;
    var q = new URLSearchParams(h.slice(1));
    signedBack = /(^|[?&])historian(=|&|$)/.test(location.search.slice(1));
    history.replaceState(null, "", location.pathname);
    if (q.get("access_token") && q.get("refresh_token")) keepSession(sessionFrom(q.get("access_token"), q.get("refresh_token")));
    else setTimeout(function () { toast(T("Signing in did not work: {why}", { why: q.get("error_description") || T("try again") })); }, 0);
  })();
  function signedIn() { return !!readSession(); }
  // Google's own sign-in button, on this page: Google shows the site's own name,
  // and the page never leaves, so whatever was typed stays. Google hands back
  // an ID token, which the server function trades with Supabase for a session.
  // Without a client ID, or if Google's script won't load, the page falls
  // back to Supabase's redirect, keeping the draft in the tab while it goes.
  var GOOGLE_CLIENT = "396377978550-hnmvoi4lkdovg00o0vat20ckslml6l1m.apps.googleusercontent.com", gsiState = 0, gsiNonce = "", pendingAsk = null;
  function randomHex(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join(""); }
  function sha256Hex(text) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.from(new Uint8Array(buf), function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    });
  }
  function startGoogle() {
    if (!GOOGLE_CLIENT || gsiState || !window.crypto || !crypto.subtle) return;
    gsiState = 1;
    var sc = document.createElement("script");
    sc.src = "https://accounts.google.com/gsi/client";
    sc.async = true;
    sc.onerror = function () { gsiState = -1; showAccount(); };
    sc.onload = function () {
      gsiNonce = randomHex(32);
      sha256Hex(gsiNonce).then(function (hashed) {
        try {
          google.accounts.id.initialize({ client_id: GOOGLE_CLIENT, callback: googleSignedIn, nonce: hashed, ux_mode: "popup", context: "signin", itp_support: true, use_fedcm_for_prompt: true });
          gsiState = 2;
          drawGoogleButton();
        } catch (e) { console.warn("google sign-in", e); gsiState = -1; }
        showAccount();
      });
    };
    document.head.appendChild(sc);
  }
  function drawGoogleButton() {
    if (gsiState !== 2) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark" && !pal.antique;
    ["history-gsi", "acct-gsi"].forEach(function (id) {
      var box = $(id);
      if (box && !box.childElementCount) google.accounts.id.renderButton(box, { type: "standard", theme: dark ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "rectangular", logo_alignment: "left", width: 260 });
    });
  }
  function googleSignedIn(resp) {
    if (!resp || !resp.credential) return;
    historyStatus(T("Signing in…"));
    fetch(HISTORIAN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "google", id_token: resp.credential, nonce: gsiNonce }) }).then(function (res) {
      if (!res.ok) throw new Error("google " + res.status);
      return res.json();
    }).then(function (d) {
      keepSession(sessionFrom(d.access_token, d.refresh_token));
      historyStatus("");
      syncAccount();
      var go = pendingAsk;
      pendingAsk = null;
      if (go) $(go).click();
    }).catch(function (e) {
      console.warn("google sign-in", e);
      historyStatus(T("Signing in did not work. Try again, or use the other sign-in below."));
      gsiState = -1; showAccount();
    });
  }
  var STORE_DRAFT = "uchronia-draft";
  function keepDraft() {
    var d = { mode: askMode, input: $("history-input").value, q: $("history-q").value, bold: turnBold, fine: $("turn-fine").checked };
    ["turn-when", "turn-year", "turn-focus", "turn-keep"].forEach(function (id) { d[id] = $(id).value; });
    try { sessionStorage.setItem(STORE_DRAFT, JSON.stringify(d)); } catch (e) { }
  }
  function takeDraft() {
    var d = null;
    try { d = JSON.parse(sessionStorage.getItem(STORE_DRAFT) || "null"); sessionStorage.removeItem(STORE_DRAFT); } catch (e) { }
    if (!d) return;
    if (d.mode === "turn" || d.mode === "map") setMode(d.mode);
    if (typeof d.input === "string") $("history-input").value = d.input;
    if (typeof d.q === "string") $("history-q").value = d.q;
    ["turn-when", "turn-year", "turn-focus", "turn-keep"].forEach(function (id) { if (typeof d[id] === "string") $(id).value = d[id]; });
    $("turn-fine").checked = !!d.fine;
    setBold(typeof d.bold === "string" ? d.bold : "");
  }
  function signIn() {
    keepDraft();
    flushSave();
    location.href = AUTH + "/authorize?provider=google&redirect_to=" + encodeURIComponent(location.origin + location.pathname + "?historian");
  }
  function freshToken() {
    if (!refreshing) sessionRead = false;
    var s = readSession();
    if (!s) return Promise.resolve(null);
    if (s.e - Date.now() > 60000) return Promise.resolve(s.a);
    if (refreshing) return refreshing;
    refreshing = fetch(HISTORIAN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "refresh", refresh_token: s.r }) }).then(function (res) {
      if (res.status === 401) { keepSession(null); return null; }
      if (!res.ok) throw new Error("refresh " + res.status);
      return res.json().then(function (d) { keepSession(sessionFrom(d.access_token, d.refresh_token, s)); return d.access_token; });
    });
    refreshing.then(function () { refreshing = null; }, function () { refreshing = null; });
    return refreshing;
  }
  function callHistorian(body) {
    return freshToken().then(function (t) {
      if (!t) return new Response("{\"error\":\"signin\"}", { status: 401 });
      return fetch(HISTORIAN, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify(LANG !== "en" ? Object.assign({ lang: LANG }, body) : body) });
    }).then(function (res) {
      if (res.status === 401) { keepSession(null); showAccount(); }
      return res;
    });
  }
  var SIGN_IN = T("Sign in to use the historian.");
  function limitText(res, full) {
    return res.json().catch(function () { return {}; }).then(function (d) {
      if (d && isInt(d.cap)) historianCap = d.cap;
      return d && d.error === "full" ? full : T(historianCap === 1 ? "You have asked the historian once today, as many as one account can. Try again tomorrow." : "You have asked the historian {n} times today, as many as one account can. Try again tomorrow.", { n: historianCap });
    });
  }
  function showAccount() {
    var s = signedIn() ? session : null;
    $("history-signin").hidden = !!s;
    $("history-account").hidden = !s;
    if (!s) {
      startGoogle();
      drawGoogleButton();
      $("history-gsi").hidden = gsiState !== 2;
      $("history-google").hidden = gsiState === 2;
    }
    if (s) $("history-who").textContent = (s.email || T("Signed in")) + (historianLeft === null ? "" : " | " + T("{n} of {cap} left today", { n: historianLeft, cap: historianCap }));
    showAccountMenu(s);
    if ($("history-ask-go")) syncAsk();
  }
  function showAccountMenu(s) {
    $("acct-out").hidden = !!s;
    $("acct-in").hidden = !s;
    $("acct-signout").hidden = !s;
    $("acct-gsi").hidden = !!s || gsiState !== 2;
    $("acct-google").hidden = !!s || gsiState === 2;
    if (s) $("acct-email").textContent = s.email || T("Signed in");
    var initial = s && s.email ? s.email.charAt(0).toLocaleUpperCase() : "";
    $("acct-initial").textContent = initial;
    $("acct-initial").hidden = !initial;
    $("account-menu").classList.toggle("is-signed", !!initial);
    $("account-menu").querySelector("summary").setAttribute("aria-label", s ? T("Account: {name}", { name: s.email || T("Signed in") }) : T("Account"));
    $("acct-left").hidden = !s || historianLeft === null;
    if (s && historianLeft !== null) $("acct-left").textContent = T("Historian") + " | " + T("{n} of {cap} left today", { n: historianLeft, cap: historianCap });
    var have = !!s && historianPremium === true;
    $("acct-premium").hidden = !!s && historianPremium === null;
    $("acct-premium").textContent = have ? T("You have CHRONIA Premium: 25 historian questions a day, no advertisements on CHRONIA, and more. Thank you for your support.") : T("CHRONIA Premium gives you 25 historian questions a day, no advertisements on CHRONIA, and more, for $10 once.");
    $("acct-get").hidden = have || (!!s && historianPremium === null);
  }
  function syncAccount() {
    showAccount();
    if (!signedIn()) return;
    callHistorian({ mode: "me" }).then(function (res) { return res.ok ? res.json() : null; }).then(function (d) {
      if (d && isInt(d.left)) { historianLeft = d.left; if (isInt(d.cap)) historianCap = d.cap; }
      if (d && typeof d.premium === "boolean") {
        historianPremium = d.premium;
        var c = claimsOf(session ? session.a : "");
        try { if (d.premium && c.sub) localStorage.setItem(STORE_PREMIUM, c.sub); else if (!d.premium) localStorage.removeItem(STORE_PREMIUM); } catch (e) { }
        $("about-premium").hidden = d.premium;
      }
      showAccount();
    }).catch(function (e) { console.warn("historian", e); });
  }
  function listOf(names, max) {
    var uniq = Array.from(new Set(names));
    if (uniq.length <= max) return uniq.join(", ");
    return uniq.slice(0, max).join(", ") + " and " + (uniq.length - max) + " more";
  }
  function addPlace(name, lon, lat, zoom) { if (name && !places.has(name) && isFinite(lon) && isFinite(lat)) places.set(name, { lon: lon, lat: lat, zoom: zoom }); }
  function plainName(t) {
    return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function partOf(bc, name) {
    var raw = String(name || ""), cut = raw.indexOf("/"), units = [];
    var add = function (p) { (provUnits[p] || []).forEach(function (u) { units.push(u); }); };
    if (cut < 0) {
      var whole = regionsNamed(bc, raw);
      if (!whole.length) whole = closeRegions(bc, raw);
      whole.forEach(add);
      return { units: units, fine: false };
    }
    var ps = regionsNamed(bc, raw.slice(0, cut)), part = plainName(raw.slice(cut + 1));
    if (!ps.length) ps = closeRegions(bc, raw.slice(0, cut));
    ps.forEach(function (p) { if (plainName(provName[p]) === part) add(p); });
    if (units.length) return { units: units, fine: false };
    var near = closest(ps, raw.slice(cut + 1), function (p) { return looseName(provName[p]); });
    if (near !== null && provName[near] !== undefined) { add(near); return { units: units, fine: false }; }
    if (!fineData || fineNo) return { units: units, fine: ps.length > 0 };
    ps.forEach(function (p) { provUnits[p].forEach(function (u) { if (plainName(unitName[u]) === part) units.push(u); }); });
    if (!units.length) {
      var pool = [];
      ps.forEach(function (p) { provUnits[p].forEach(function (u) { pool.push(u); }); });
      var name = closest(pool, raw.slice(cut + 1), function (u) { return looseName(unitName[u] || ""); });
      if (name !== null) pool.forEach(function (u) { if (unitName[u] === unitName[name]) units.push(u); });
    }
    return { units: units, fine: units.length > 0 };
  }
  function planWantsFine(plan) {
    if (ui.fine || fineNo || !plan) return false;
    return (plan.transfers || []).some(function (t) {
      if (!t || t.whole || !Array.isArray(t.regions)) return false;
      var n = plainName(t.from), from = -1;
      base.countries.forEach(function (b, i) { if (from < 0 && plainName(b.name) === n) from = i; });
      return from >= 0 && t.regions.some(function (name) { return partOf(from, name).fine; });
    });
  }
  var regionIndex = null;
  function regionsNamed(bc, name) {
    if (!regionIndex) {
      regionIndex = new Map();
      var add = function (k, p) { if (!regionIndex.has(k)) regionIndex.set(k, []); if (regionIndex.get(k).indexOf(p) < 0) regionIndex.get(k).push(p); };
      for (var p = 0; p < nProv; p++) {
        var o = base.provOwner[p];
        if (o < 0) continue;
        add(o + "|" + plainName(provName[p]), p);
        if (provGroup[p] >= 0) add(o + "|" + plainName(groupName[provGroup[p]]), p);
      }
    }
    return regionIndex.get(bc + "|" + plainName(name)) || [];
  }
  var LOOSE_WORDS = /\b(province|provincia|provinz|region|regione|oblast|krai|kray|governorate|department|departement|departamento|county|district|prefecture|municipality|voivodeship|canton|raion|rayon|okrug|the)\b/g;
  function looseName(t) {
    return plainName(t).replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").replace(LOOSE_WORDS, " ").replace(/\s+/g, " ").trim();
  }
  function editGap(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i], low = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        if (cur[j] < low) low = cur[j];
      }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function closest(list, name, keyOf, strict) {
    var l = looseName(name);
    if (!l) return null;
    var max = strict ? (l.length >= 8 ? 1 : 0) : l.length >= 5 ? Math.max(1, Math.floor(l.length / 6)) : 0, best = null, gap = Infinity, tie = false;
    list.forEach(function (x) {
      var k = keyOf(x), g = k === l ? 0 : max ? editGap(k, l, max) : 1;
      if (g > max) return;
      if (g < gap) { gap = g; best = x; tie = false; } else if (g === gap && x !== best) tie = true;
    });
    return best !== null && !tie ? best : null;
  }
  var looseIndex = null;
  function closeRegions(bc, name) {
    if (!looseIndex || looseIndex.of !== regionIndex) {
      regionsNamed(-1, "");
      looseIndex = { of: regionIndex, by: new Map() };
      var seen = new Map();
      regionIndex.forEach(function (ps, k) {
        var cut = k.indexOf("|"), o = +k.slice(0, cut), l = looseName(k.slice(cut + 1)), sk = o + "|" + l;
        if (!l) return;
        if (seen.has(sk)) { var had = seen.get(sk); ps.forEach(function (p) { if (had.ps.indexOf(p) < 0) had.ps.push(p); }); return; }
        var row = { l: l, ps: ps.slice() };
        seen.set(sk, row);
        if (!looseIndex.by.has(o)) looseIndex.by.set(o, []);
        looseIndex.by.get(o).push(row);
      });
    }
    var key = function (r) { return r.l; };
    var hit = closest(looseIndex.by.get(bc) || [], name, key);
    if (hit) return hit.ps;
    var l = looseName(name), found = null, many = false;
    looseIndex.by.forEach(function (list, o) {
      if (o === bc) return;
      list.forEach(function (r) { if (r.l === l) { if (found && found !== r) many = true; found = r; } });
    });
    if (found && !many) return found.ps;
    var c = -1, n = plainName(name);
    base.countries.forEach(function (b, i) { if (c < 0 && plainName(b.name) === n) c = i; });
    if (c < 0) return [];
    var all = [];
    for (var p = 0; p < nProv; p++) if (base.provOwner[p] === c) all.push(p);
    return all;
  }
  function applyPlan(plan) {
    freshGroups();
    var ops = [], caps = capOwners(), touched = new Set(), made = [], missed = 0, moved = 0, lost = [];
    var alias = new Map(), rulers = new Map();
    var findNow = function (name, exact) {
      var n = plainName(name), hit = -1;
      if (!n) return -1;
      if (/^(unclaimed|no one|nobody|none|terra nullius)$/.test(n)) return UNCLAIMED;
      if (alias.has(n)) return alias.get(n);
      countries.forEach(function (c, i) { if (hit < 0 && c.alive && !c.claims && plainName(c.name) === n) hit = i; });
      if (hit < 0) base.countries.forEach(function (b, i) { if (hit < 0 && (plainName(b.name) === n || (b.en && plainName(b.en) === n)) && countries[i] && countries[i].alive) hit = i; });
      if (hit < 0 && !exact) {
        var live = [];
        countries.forEach(function (c, i) { if (c.alive && !c.claims) live.push(i); });
        var near = closest(live, name, function (i) { return looseName(countries[i].name); }, true);
        if (near !== null) hit = near;
      }
      return hit < 0 ? null : hit;
    };
    var findBase = function (name) {
      var n = plainName(name), hit = -1;
      base.countries.forEach(function (b, i) { if (hit < 0 && (plainName(b.name) === n || (b.en && plainName(b.en) === n))) hit = i; });
      if (hit < 0) countries.forEach(function (c, i) { if (hit < 0 && i < base.countries.length && c.alive && plainName(c.name) === n) hit = i; });
      if (hit < 0) {
        var near = closest(base.countries.map(function (b, i) { return i; }), name, function (i) { return looseName(base.countries[i].name); }, true);
        if (near !== null) hit = near;
      }
      return hit;
    };
    (plan.new_countries || []).forEach(function (nc) {
      var name = String(nc && nc.name || "").trim().slice(0, 60);
      if (!name || findNow(name, true) !== null) return;
      var op = createCountry(uniqueName(name), 0);
      ops.push(op); made.push(op);
      alias.set(plainName(name), op.c);
      if (nc.ruler) rulers.set(op.c, String(nc.ruler));
    });
    (plan.renames || []).forEach(function (r) {
      var c = findNow(r && r.country), name = String(r && r.new_name || "").trim().slice(0, 60);
      if (c === null || c < 0 || !name) { missed++; return; }
      var co = countries[c], before = { name: co.name, color: co.color };
      co.name = uniqueName(name, c);
      ops.push({ t: "country", c: c, from: before, to: { name: co.name, color: co.color } });
      alias.set(plainName(name), c); alias.set(plainName(before.name), c);
      touched.add(c);
    });
    countriesVersion++;
    var next = new Map(), pieceTo = new Map();
    (plan.transfers || []).forEach(function (t) {
      var to = findNow(t && t.to), from = findBase(t && t.from);
      if (to === null || from < 0) {
        missed++;
        if (to === null) lost.push("A transfer gives land to " + String(t && t.to || "no one") + ", but no country of that name is on the map or among the new countries.");
        else lost.push("A transfer takes land from " + String(t && t.from || "no one") + ", which is not a country of our world in the catalogue.");
        return;
      }
      if (t.whole) {
        for (var p = 0; p < nProv; p++) if (base.provOwner[p] === from) (provUnits[p] || []).forEach(function (u) { next.set(u, to); });
        var now = findNow(base.countries[from].name);
        if (now !== null && now >= 0) pieces.forEach(function (pc) { if (pc.owner === now) pieceTo.set(pc.id, to); });
        moved++;
        return;
      }
      (t.regions || []).forEach(function (name) {
        var got = partOf(from, name), us = got.units;
        if (!us.length) {
          missed++;
          if (!got.fine) lost.push("A transfer from " + base.countries[from].name + " to " + String(t.to) + " names \u201c" + String(name).slice(0, 80) + "\u201d, which is not a region of " + base.countries[from].name + " in the catalogue.");
          return;
        }
        us.forEach(function (u) { next.set(u, to); });
        moved++;
      });
    });
    var ps = [], fr = [], tv = [];
    next.forEach(function (to, u) { if (owner[u] !== to) { ps.push(u); fr.push(owner[u]); tv.push(to); touched.add(owner[u]); touched.add(to); owner[u] = to; } });
    if (ps.length) ops.push({ t: "own", ps: ps, from: fr, to: tv, g: geomGen });
    if (pieceTo.size) {
      var before = pieces;
      pieces = pieces.map(function (pc) { if (!pieceTo.has(pc.id) || pieceTo.get(pc.id) === pc.owner) return pc; touched.add(pc.owner); touched.add(pieceTo.get(pc.id)); return withOwner(pc, pieceTo.get(pc.id)); });
      ops.push({ t: "pieces", from: before, to: pieces });
      piecesChanged();
    }
    touchShapes(Array.from(touched).concat([UNCLAIMED]));
    ownersChanged(Array.from(touched));
    freshGroups();
    made.forEach(function (op) {
      var co = countries[op.c];
      co.color = freeColor(neighbourCountries(unitsOf[op.c] || []), closeCountries(unitsOf[op.c] || []));
      op.to.color = co.color;
    });
    var subj = [];
    rulers.forEach(function (name, c) { subj.push([c, name]); });
    (plan.subjects || []).forEach(function (k) {
      var c = findNow(k && k.country);
      if (c === null || c < 0) { missed++; return; }
      subj.push([c, String(k.ruler || "")]);
    });
    subj.forEach(function (k) {
      var c = k[0], r = k[1].trim() ? findNow(k[1]) : -1, co = countries[c], was = isInt(co.ruler) ? co.ruler : -1;
      if (r === null) { missed++; return; }
      if (r === c || (r >= 0 && rules(c, r)) || r === was) return;
      co.ruler = r;
      ops.push({ t: "ruler", c: c, from: was, to: r });
      if (r < 0) { groupsDirty = true; recolorFreed(c, was, ops); }
      touched.add(c);
    });
    if (subj.length) { groupsDirty = true; freshGroups(); }
    demoteCaptured(caps, ops);
    var hide = new Set(townHidden), SIZES = { "great city": 1, "large city": 2, city: 3, town: 4, "small town": 5 };
    var sizeOf = function (v) { return SIZES[plainName(v)] || 0; };
    var vecOf = function (lon, lat) { return isFinite(lon) && isFinite(lat) && Math.abs(lat) <= 90 ? toVec(wrap180(lon), lat) : null; };
    var placeOf = function (k) {
      var n = plainName(k && k.city), at = k ? vecOf(k.lon, k.lat) : null;
      if (!n) return null;
      var km = function (x) { return at ? Math.acos(Math.max(-1, Math.min(1, x.x * at[0] + x.y * at[1] + x.z * at[2]))) * R_KM : 0; };
      var city = null, town = -1, best = RENAME_KM;
      cities.forEach(function (x) { if ((plainName(x.name) === n || plainName(cityEn(x)) === n) && km(x) <= best) { best = km(x); city = x; } });
      if (city) return { city: city };
      if (at && towns) towns.forEach(function (t, i) { if (!hide.has(i) && plainName(t.name) === n && km(t) <= best) { best = km(t); town = i; } });
      return town >= 0 ? { town: town } : null;
    };
    var fromTown = function (i, tier, lon, lat) {
      var t = towns[i], id = "u" + (++citySeq);
      var v = { name: t.name, lon: lon === undefined ? t.lam / D2R : lon, lat: lat === undefined ? t.phi / D2R : lat, tier: tier || 5, cap: 0 };
      setCityState(id, v);
      ops.push({ t: "city", id: id, from: null, to: v });
      hide.add(i);
      return cityById(id);
    };
    var editCity = function (city, fn) {
      var was = citySnapshot(city);
      fn(city); city.w = 0;
      ops.push({ t: "city", id: city.id, from: was, to: citySnapshot(city) });
    };
    (plan.city_removals || []).forEach(function (k) {
      var f = placeOf(k);
      if (!f) { missed++; return; }
      if (!f.city) { hide.add(f.town); return; }
      var was = citySnapshot(f.city);
      setCityState(f.city.id, null);
      ops.push({ t: "city", id: f.city.id, from: was, to: null });
    });
    (plan.city_moves || []).forEach(function (k) {
      var f = placeOf(k), to = k && vecOf(k.new_lon, k.new_lat);
      if (!f || !to) { missed++; return; }
      var lon = wrap180(k.new_lon), lat = k.new_lat;
      if (f.city) editCity(f.city, function (c) { placeCity(c, lon, lat); });
      else fromTown(f.town, 5, lon, lat);
    });
    (plan.city_sizes || []).forEach(function (k) {
      var f = placeOf(k), tier = sizeOf(k && k.size);
      if (!f || !tier) { missed++; return; }
      if (!f.city) { fromTown(f.town, tier); return; }
      if (f.city.tier !== tier) editCity(f.city, function (c) { c.tier = tier; });
    });
    var renamed = new Map();
    (plan.city_renames || []).forEach(function (k) {
      var n = plainName(k && k.city), name = String(k && k.new_name || "").trim().slice(0, NAME_MAX);
      if (!n || !name) { missed++; return; }
      var at = isFinite(k.lon) && isFinite(k.lat) && Math.abs(k.lat) <= 90 ? toVec(wrap180(k.lon), k.lat) : null;
      var km = function (x) { return at ? Math.acos(Math.max(-1, Math.min(1, x.x * at[0] + x.y * at[1] + x.z * at[2]))) * R_KM : 0; };
      var city = null, best = RENAME_KM;
      cities.forEach(function (x) { if ((plainName(x.name) === n || plainName(cityEn(x)) === n) && km(x) <= best) { best = km(x); city = x; } });
      if (!city && at && towns) {
        var town = null, ti = -1;
        towns.forEach(function (t, i) { if (!hide.has(i) && plainName(t.name) === n && km(t) <= best) { best = km(t); town = t; ti = i; } });
        if (town) {
          var id = "u" + (++citySeq), v = { name: name, lon: town.lam / D2R, lat: town.phi / D2R, tier: 5, cap: 0 };
          setCityState(id, v);
          ops.push({ t: "city", id: id, from: null, to: v });
          hide.add(ti);
          renamed.set(n, cityById(id));
          return;
        }
      }
      if (!city) { missed++; return; }
      if (city.name === name) return;
      var was = citySnapshot(city);
      city.name = name; city.w = 0;
      ops.push({ t: "city", id: city.id, from: was, to: citySnapshot(city) });
      renamed.set(n, city);
    });
    (plan.city_founds || []).forEach(function (k) {
      var name = String(k && k.city || "").trim().slice(0, NAME_MAX), tier = sizeOf(k && k.size) || 3, f = placeOf(k);
      if (!name) { missed++; return; }
      if (f && f.city) { if (f.city.tier !== tier && !f.city.cap) editCity(f.city, function (c) { c.tier = tier; }); return; }
      if (f) { fromTown(f.town, tier); return; }
      if (!vecOf(k.lon, k.lat)) { missed++; return; }
      var id = "u" + (++citySeq), v = { name: name, lon: wrap180(k.lon), lat: k.lat, tier: tier, cap: 0 };
      setCityState(id, v);
      ops.push({ t: "city", id: id, from: null, to: v });
    });
    (plan.capitals || []).forEach(function (k) {
      var c = findNow(k && k.country), name = String(k && k.city || "").trim().slice(0, 60);
      if (c === null || c < 0 || !name) { missed++; return; }
      var n = plainName(name), city = null;
      cities.forEach(function (x) { if ((plainName(x.name) === n || plainName(cityEn(x)) === n) && cityOwner(x) === c) city = x; });
      if (!city && renamed.has(n) && cityOwner(renamed.get(n)) === c) city = renamed.get(n);
      var at = isFinite(k.lon) && isFinite(k.lat) && Math.abs(k.lat) <= 90 ? unitOfPoint(wrap180(k.lon), k.lat, true) : -1;
      if (!city && (at < 0 || owner[at] !== c)) { missed++; return; }
      cities.forEach(function (x) {
        if (x === city || !x.cap || cityOwner(x) !== c) return;
        var was = citySnapshot(x);
        x.cap = 0; x.w = 0;
        ops.push({ t: "city", id: x.id, from: was, to: citySnapshot(x) });
      });
      if (city) {
        if (city.cap) return;
        var was = citySnapshot(city);
        city.cap = 1; city.tier = Math.min(city.tier, 2); city.w = 0;
        ops.push({ t: "city", id: city.id, from: was, to: citySnapshot(city) });
        return;
      }
      var id = "u" + (++citySeq), v = { name: name, lon: wrap180(k.lon), lat: k.lat, tier: 2, cap: 1 };
      setCityState(id, v);
      ops.push({ t: "city", id: id, from: null, to: v });
    });
    if (hide.size !== townHidden.size) { ops.push({ t: "towns", from: Array.from(townHidden), to: Array.from(hide) }); townHidden = hide; }
    sortCities();
    made.forEach(function (op) { var capOp = chooseCapital(op.c); if (capOp) ops.push(capOp); });
    if (!ops.length) return null;
    var step = pushStep(T("Redrawing the map"), ops);
    queueLabels(Array.from(touched).concat(made.map(function (op) { return op.c; })));
    ui.country = -1; ui.region = -1; ui.piece = null; ui.city = null;
    changed();
    var bare = made.filter(function (op) { return countries[op.c] && countries[op.c].alive && !hasLand(op.c); }).map(function (op) { return "The new country " + countries[op.c].name + " was founded but received no land."; });
    return { step: step, moved: moved, missed: missed, made: made.length, units: ps, lost: lost, bare: bare };
  }
  function cityEn(c) {
    var b = c && c.id && c.id.charAt(0) === "b" ? base.cities[+c.id.slice(1)] : null;
    return b && b.en && c.name === b.name ? b.en : c.name;
  }
  function inEnglish(fn) {
    if (LANG === "en" || !base) return fn();
    var saved = [];
    var swap = function (o, en) { if (o && en && o.name !== en) { saved.push([o, o.name]); o.name = en; } };
    countries.forEach(function (c, i) { var b = base.countries[i]; if (b && b.en && c.name === b.name) swap(c, b.en); });
    cities.forEach(function (c) { var en = cityEn(c); if (en !== c.name) swap(c, en); });
    base.countries.forEach(function (b) { swap(b, b.en); });
    base.cities.forEach(function (b) { swap(b, b.en); });
    if (towns) towns.forEach(function (t) { swap(t, t.en); });
    try { return fn(); } finally { for (var i = saved.length - 1; i >= 0; i--) saved[i][0].name = saved[i][1]; }
  }
  function describeChanges() { return inEnglish(describeChangesEn); }
  function describeChangesEn() {
    if (!feats || !base) return "";
    freshGroups();
    places = new Map();
    var lines = [], baseHas = new Set(base.provOwner), oldName = function (o) { return o >= 0 && base.countries[o] ? base.countries[o].name : "no country"; };
    var nowName = function (o) { return o >= 0 && countries[o] && countries[o].alive ? (countries[o].claims ? "land disputed between " + claimNames(claimantsOf(o)) : countries[o].name) : "unclaimed land"; };
    countries.forEach(function (co, i) {
      if (co.claims) return;
      var b = base.countries[i], alive = co.alive && hasLand(i);
      if (alive && co.label) addPlace(co.name, co.label.lon, co.label.lat, 0);
      if (!b) { if (alive) lines.push("A new country: " + co.name + "."); return; }
      if (!alive) { if (baseHas.has(i)) lines.push(b.name + " no longer exists."); return; }
      if (co.name !== b.name) lines.push(b.name + " is now called " + co.name + ".");
    });
    countries.forEach(function (co, i) {
      if (!co.alive || !hasLand(i)) return;
      var r = rulerOf(i), b = base.countries[i], br = b && isInt(b.ruler) ? b.ruler : -1;
      if (r === br) return;
      if (r >= 0) lines.push(co.name + " is a subject of " + countries[r].name + ".");
      else if (br >= 0) lines.push(co.name + " rules itself, no longer a subject of " + base.countries[br].name + ".");
    });
    var moves = new Map(), provCount = new Map();
    base.provOwner.forEach(function (o) { provCount.set(o, (provCount.get(o) || 0) + 1); });
    var move = function (from, to, name, p, whole) {
      var k = from + ">" + to;
      if (!moves.has(k)) moves.set(k, { from: from, to: to, names: [], whole: 0 });
      moves.get(k).names.push(name);
      if (whole) moves.get(k).whole++;
      if (!places.has(name)) { var cen = d3.geoCentroid(geoFull[provUnits[p][0]]); addPlace(name, cen[0], cen[1], 5); }
    };
    for (var p = 0; p < nProv; p++) {
      var us = provUnits[p], bo = base.provOwner[p];
      if (!us || !us.length) continue;
      var now = new Set(us.map(function (u) { return owner[u]; }));
      if (now.size === 1) { var o = owner[us[0]]; if (o !== bo) move(bo, o, provName[p], p, true); continue; }
      now.forEach(function (o) {
        if (o === bo) return;
        var bits = [];
        us.forEach(function (u) { if (owner[u] === o && unitName[u] && unitName[u] !== provName[p] && bits.indexOf(unitName[u]) < 0) bits.push(unitName[u]); });
        move(bo, o, "part of " + provName[p] + (bits.length && bits.length <= 12 ? " (" + bits.join(", ") + ")" : ""), p);
      });
    }
    var moveLines = function (k) {
      var out = [];
      moves.forEach(function (m) {
        var all = m.from >= 0 && m.whole === m.names.length && m.whole === provCount.get(m.from);
        var what = all ? "all of " + oldName(m.from) : k ? listOf(m.names, k) : m.names.length + (m.names.length === 1 ? " region" : " regions");
        var once = all ? "" : ", once " + (m.from < 0 ? "unclaimed" : oldName(m.from) + "'s");
        if (m.to < 0) out.push("Left unclaimed" + (all ? "" : ", once " + oldName(m.from)) + ": " + what + ".");
        else if (isDispute(m.to)) out.push("Disputed between " + claimNames(claimantsOf(m.to)) + once + ": " + what + ".");
        else out.push(nowName(m.to) + " holds" + (all ? " " : once + ": ") + what + ".");
      });
      return out;
    };
    var moveAt = lines.length, moved = moveLines(40), moveLen = moved.length;
    lines.push.apply(lines, moved);
    pieces.forEach(function (pc) {
      var cover = shapeCover(pc.shape).units, from = new Set(), names = [];
      cover.forEach(function (u) { var q = unitProv[u]; from.add(base.provOwner[q]); names.push(provName[q]); });
      if (from.size === 1 && from.has(pc.owner)) return;
      if (isDispute(pc.owner)) lines.push("A border drawn by hand makes land in " + listOf(names, 6) + " disputed between " + claimNames(claimantsOf(pc.owner)) + ", once " + listOf(Array.from(from).map(oldName), 4) + ".");
      else lines.push("A border drawn by hand gives " + nowName(pc.owner) + " land in " + listOf(names, 6) + ", once " + listOf(Array.from(from).map(oldName), 4) + ".");
    });
    var cityAt = lines.length, sorts = { gone: [], renamed: [], made: [], unmade: [], moved: [] };
    base.cities.forEach(function (b, i) {
      var c = cityIndex.get("b" + i);
      if (!c) { lines.push("The city of " + b.name + " is gone."); sorts.gone.push(b.name); return; }
      var bits = [];
      if (c.name !== b.name) { bits.push(b.name + " is now called " + c.name); sorts.renamed.push(b.name + " (now " + c.name + ")"); }
      if (c.cap && !b.cap) { bits.push(c.name + " became a capital"); sorts.made.push(c.name); }
      if (!c.cap && b.cap) { bits.push(c.name + " is no longer a capital"); sorts.unmade.push(c.name); }
      if (b.lon !== c.lon || b.lat !== c.lat) { bits.push(c.name + " stands somewhere else, in " + nowName(cityOwner(c))); sorts.moved.push(c.name); }
      if (bits.length) { lines.push(bits.join("; ") + "."); addPlace(c.name, c.lon, c.lat, 0); }
    });
    var cityCount = lines.length - cityAt;
    cities.forEach(function (c) {
      if (c.id.charAt(0) !== "u") return;
      var o = cityOwner(c);
      lines.push("A new " + (c.cap ? "capital" : isTown(c) ? "town" : "city") + ", " + c.name + ", in " + (o === null ? "the sea" : nowName(o)) + ".");
      addPlace(c.name, c.lon, c.lat, 0);
    });
    if (townHidden.size) {
      var kept = new Set(cities.filter(function (c) { return c.id.charAt(0) === "u"; }).map(function (c) { return plainName(c.name); }));
      var gone = towns ? Array.from(townHidden).filter(function (i) { return towns[i] && !kept.has(plainName(towns[i].name)); }).map(function (i) { return towns[i].name; }) : [];
      if (gone.length) lines.push("Small towns that are gone: " + listOf(gone, 40) + ".");
      else if (!towns) lines.push(townHidden.size + " small towns are gone or changed.");
    }
    if (!lines.length) return "";
    var caps = [];
    capitalsBy().forEach(function (list, o) {
      if (!countries[o] || !countries[o].alive || countries[o].claims) return;
      var named = lines.some(function (l) { return l.indexOf(countries[o].name) >= 0; });
      if (named && list.length) { caps.push(countries[o].name + ": " + list.map(function (c) { addPlace(c.name, c.lon, c.lat, 0); return c.name; }).join(", ")); }
    });
    if (caps.length) lines.push("Capitals today: " + caps.join("; ") + ".");
    var text = lines.join("\n");
    [12, 4, -1, 0].forEach(function (k) {
      if (text.length <= 13500) return;
      if (k < 0) {
        var grouped = [];
        [["gone", "Cities that are gone"], ["renamed", "Cities renamed"], ["made", "New capitals"], ["unmade", "No longer capitals"], ["moved", "Cities that stand somewhere else"]].forEach(function (g) {
          if (sorts[g[0]].length) grouped.push(g[1] + ": " + listOf(sorts[g[0]], 30) + ".");
        });
        lines.splice.apply(lines, [cityAt + moved.length - moveLen, cityCount].concat(grouped));
        cityCount = grouped.length;
      } else {
        var fewer = moveLines(k);
        lines.splice.apply(lines, [moveAt, moved.length].concat(fewer));
        moved = fewer;
      }
      text = lines.join("\n");
    });
    return text.length > 13500 ? text.slice(0, 13500) + "\n(and more)" : text;
  }
  function renderHistory(text) { renderProse($("history-text"), text); }
  function renderProse(box, text) {
    box.textContent = "";
    var para = null;
    text.split("\n").forEach(function (line) {
      var t = line.trim();
      if (!t) { para = null; return; }
      var el;
      if (/^#\s/.test(t)) { el = document.createElement("h3"); el.className = "uc-chron-name"; t = t.replace(/^#\s+/, ""); para = null; }
      else if (/^##\s/.test(t)) { el = document.createElement("h4"); t = t.replace(/^##\s+/, ""); para = null; }
      else if (para) { para.appendChild(document.createTextNode(" ")); el = null; }
      else { el = para = document.createElement("p"); }
      var target = el || para;
      t.split(/(\[\[[^\]]*\]\]?)/).forEach(function (bit) {
        var m = /^\[\[([^\]]*)\]?\]?$/.exec(bit);
        if (!m) {
          if (!bit) return;
          bit = bit.replace(/\*\*|__/g, "");
          if (target.tagName !== "H4") { target.appendChild(document.createTextNode(bit)); return; }
          bit.split(/(\d+)/).forEach(function (part, k) {
            if (!part) return;
            if (k % 2) { var n = document.createElement("span"); n.className = "uc-num"; n.textContent = part; target.appendChild(n); }
            else target.appendChild(document.createTextNode(part));
          });
          return;
        }
        var cut = m[1].indexOf("|"), name = cut >= 0 ? m[1].slice(0, cut).trim() : m[1], shown = cut >= 0 ? m[1].slice(cut + 1).trim() || name : name, place = places.get(name);
        if (!place) { target.appendChild(document.createTextNode(shown)); return; }
        var a = document.createElement("button");
        a.type = "button"; a.className = "uc-place"; a.textContent = shown;
        a.addEventListener("click", function () {
          var c = countries.findIndex(function (co) { return co.alive && (co.name === name || co.en === name); });
          if (c >= 0) flyToCountry(c);
          else flyTo(place.lon, place.lat, Math.max(view.zoom, place.zoom || zoomForScale(1600)));
          if (sheetMode) showHistory(false);
        });
        target.appendChild(a);
      });
      if (el) box.appendChild(el);
    });
  }
  function setStatus(el, msg) {
    el.textContent = msg || "";
    el.classList.toggle("is-limit", /Try again tomorrow\.$/.test(msg || ""));
  }
  function historyStatus(msg) { setStatus($("history-status"), msg); $("history-status").hidden = !msg; }
  // While the historian works, a list of its steps (done, now, to come), a
  // line saying what it is doing at that moment, and a bar that fills.
  var work = null;
  var STEPS_MAP = TA(["Reading your map", "Finding where history parted", "Writing the history"]);
  var STEPS_TURN = TA(["Reading your turning point", "Researching the period", "Drawing the new borders", "Placing them on the map", "Writing the history"]);
  var SAY = {
    readMap: TA(["Reading your map", "Listing what changed"]),
    research: TA(["Researching the history", "Finding the points of divergence", "Weighing causes and consequences", "Running the timeline forward", "Choosing where the story begins"]),
    readTurn: TA(["Reading your turning point", "Noting the details you gave"]),
    outline: TA(["Researching the period", "Running the simulation forward", "Tracing the butterfly effects", "Weighing wars, treaties, and marriages", "Deciding who holds what", "Sketching the new world"]),
    newMap: TA(["Reading the new map", "Consulting the sources", "Choosing where the story begins"])
  };
  function workStart(steps, at) {
    workEnd();
    work = { shown: 0, real: 0, a: 0, b: 0, tau: 1, t0: Date.now(), lines: [], said: "", saidAt: 0, own: 0, timer: 0, steps: steps || [], at: -1, notes: {} };
    $("history-work").hidden = false;
    workStep(at || 0);
    work.timer = setInterval(workTick, 250);
    workTick();
  }
  function workStep(i, lines) {
    if (!work) return;
    work.at = Math.max(work.at, i);
    if (lines) { work.lines = lines; work.own = 0; workSay(lines[0], true); }
    drawSteps();
  }
  function workNote(i, text) {
    if (!work) return;
    work.notes[i] = text;
    drawSteps();
  }
  function drawSteps() {
    var ol = $("history-steps");
    ol.hidden = !work.steps.length;
    ol.textContent = "";
    work.steps.forEach(function (label, i) {
      var li = document.createElement("li"), mark = document.createElement("span"), text = document.createElement("span");
      li.className = i < work.at ? "is-done" : i === work.at ? "is-now" : "";
      if (i === work.at) li.setAttribute("aria-current", "step");
      mark.className = "uc-step-mark"; mark.setAttribute("aria-hidden", "true");
      text.className = "uc-step-label"; text.textContent = label;
      if (work.notes[i]) { var n = document.createElement("span"); n.className = "uc-step-note"; n.textContent = work.notes[i]; text.appendChild(document.createTextNode(" ")); text.appendChild(n); }
      li.appendChild(mark); li.appendChild(text); ol.appendChild(li);
    });
  }
  function workPhase(a, b, tau, lines) {
    if (!work) return;
    work.a = Math.max(a, work.shown); work.b = Math.max(b, work.a); work.tau = tau; work.t0 = Date.now();
    if (lines) { work.lines = lines; work.own = 0; workSay(lines[0], true); }
  }
  function workReal(p) { if (work) work.real = Math.max(work.real, Math.min(0.99, p)); }
  function workSay(text, keepLines) {
    if (!work || !text) return;
    if (!keepLines) work.own = Date.now();
    work.saidAt = Date.now();
    if (text === work.said) return;
    work.said = text;
    var el = $("history-doing");
    el.textContent = text.replace(/[.…]+$/, "") + "…";
    el.classList.remove("is-fresh"); void el.offsetWidth; el.classList.add("is-fresh");
  }
  function workTick() {
    if (!work) return;
    var t = (Date.now() - work.t0) / 1000, creep = work.a + (work.b - work.a) * (1 - Math.exp(-t / work.tau));
    work.shown = Math.max(work.shown, creep, work.real);
    var pct = Math.round(work.shown * 100);
    $("history-meter-fill").style.width = (work.shown * 100).toFixed(1) + "%";
    $("history-meter").setAttribute("aria-valuenow", String(pct));
    if (work.lines.length > 1 && Date.now() - work.saidAt > 4200 && Date.now() - work.own > 6500) {
      var k = (work.lines.indexOf(work.said) + 1) % work.lines.length;
      workSay(work.lines[k], true);
    }
  }
  function workEnd(full) {
    if (!work) return;
    clearInterval(work.timer);
    work = null;
    if (full) { $("history-meter-fill").style.width = "100%"; }
    $("history-work").hidden = true;
    $("history-doing").textContent = "";
    $("history-steps").innerHTML = "";
    $("history-meter-fill").style.width = "0";
  }
  var fineAsk = null, fineNo = false;
  function fineReset() {
    fineAsk = null; fineNo = false;
    $("history-fine").hidden = true;
    $("history-fine-yes").onclick = $("history-fine-no").onclick = null;
  }
  function turnFineOn() {
    return loadFine().then(function (ok) {
      if (!ok) return false;
      if (!ui.regionLines) { $("show-region-lines").checked = true; setNames(); }
      ui.fine = true; $("fine").checked = true; arcsDirty = true;
      try { localStorage.setItem(STORE_FINE, "1"); } catch (e) { }
      renderPanel(); scheduleRender();
      return true;
    });
  }
  function askFine(near) {
    if (fineAsk) return fineAsk;
    fineAsk = new Promise(function (done) {
      var box = $("history-fine");
      if (near && box.nextSibling !== near) near.parentNode.insertBefore(box, near);
      box.hidden = false;
      if (work) workSay(T("Waiting for your answer about smaller subdivisions"));
      try { box.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }); } catch (e) { }
      var answer = function (yes) {
        $("history-fine-yes").onclick = $("history-fine-no").onclick = null;
        box.hidden = true;
        if (yes) turnFineOn().then(function () { done(true); }, function () { done(false); });
        else { fineNo = true; done(false); }
      };
      $("history-fine-yes").onclick = function () { answer(true); };
      $("history-fine-no").onclick = function () { answer(false); };
      $("history-fine-yes").focus({ preventScroll: true });
    });
    return fineAsk;
  }
  function fineFor(plan, near) {
    if (!planWantsFine(plan)) return Promise.resolve();
    return ui.fine ? loadFine() : askFine(near);
  }
  function peekWords(text) {
    var words = (text.match(/\S+/g) || []).length, heads = text.match(/^#{1,3} +(.+)$/gm);
    return { words: words, head: heads ? heads[heads.length - 1].replace(/^#+ +/, "").replace(/[*_\[\]]/g, "").trim() : "" };
  }
  var STORE_CONVS = "uchronia-histories", CONV_MAX = 30, conv = null, convRead = false;
  function readConvs() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE_CONVS) || "[]");
      return Array.isArray(a) ? a.filter(function (c) { return c && typeof c.id === "string" && typeof c.history === "string" && Array.isArray(c.turns); }) : [];
    } catch (e) { return []; }
  }
  function writeConvs(list) {
    while (true) {
      try { localStorage.setItem(STORE_CONVS, JSON.stringify(list)); return; } catch (e) { if (list.length <= 1) return; list = list.slice(0, -1); }
    }
  }
  function storeConv(c) {
    var list = readConvs().filter(function (x) { return x.id !== c.id; });
    list.unshift(c);
    writeConvs(list.slice(0, CONV_MAX));
    try { localStorage.setItem(STORE_HISTORY, c.id); } catch (e) { }
  }
  function titleOf(text) { var m = /^#\s+(.+)$/m.exec(text || ""); return m ? m[1].trim().slice(0, 120) : T("A history"); }
  function currentConv() {
    if (convRead) return conv;
    convRead = true;
    var raw = null;
    try { raw = localStorage.getItem(STORE_HISTORY); } catch (e) { }
    if (!raw) return null;
    var old = null;
    try { old = JSON.parse(raw); } catch (e) { }
    if (old && typeof old === "object" && typeof old.text === "string") {
      conv = { id: Date.now().toString(36), when: Date.now(), title: titleOf(old.text), premise: "", note: "", changes: old.key || "", history: old.text, turns: [], map: null };
      storeConv(conv);
      return conv;
    }
    conv = readConvs().filter(function (c) { return c.id === raw; })[0] || null;
    return conv;
  }
  function sameMap(c) { return !c.map || JSON.stringify(c.map) === JSON.stringify(makeDiff()); }
  function renderTurns(c) {
    var box = $("history-turns");
    box.textContent = "";
    c.turns.forEach(function (t) { addTurn(t.q, t.a); });
  }
  function addTurn(q, a) {
    var box = $("history-turns"), qe = document.createElement("p"), ae = document.createElement("div");
    qe.className = "uc-chron-q"; qe.textContent = q;
    ae.className = "uc-chron-text";
    box.appendChild(qe); box.appendChild(ae);
    if (a) renderProse(ae, a);
    syncLatest();
    return { q: qe, a: ae };
  }
  function syncLatest() {
    var shown = "", line = document.querySelector(".uc-chron-top").getBoundingClientRect().bottom + 1;
    if ($("history-chat").hidden === false) {
      var qs = $("history-turns").querySelectorAll(".uc-chron-q");
      for (var i = 0; i < qs.length && qs[i].getBoundingClientRect().top <= line; i++) shown = qs[i].textContent;
    }
    var l = $("history-latest"), m = $("history-latest-more"), a = $("history-asked"), text = shown || a.textContent, more = shown ? "" : $("history-asked-more").textContent;
    if (l.textContent !== text) { l.textContent = text; l.setAttribute("aria-expanded", "false"); m.classList.remove("is-open"); }
    if (m.textContent !== more) m.textContent = more;
    l.hidden = !text || savedOpen();
    m.hidden = l.hidden || !more;
    $("history").classList.toggle("is-asked-top", !!a.textContent);
  }
  var latestQueued = false;
  $("history").addEventListener("scroll", function () {
    if (latestQueued) return;
    latestQueued = true;
    requestAnimationFrame(function () { latestQueued = false; syncLatest(); });
  }, { passive: true });
  function askedOf(c) { return c.asked || (c.premise || "").split("\n")[0] || c.note || ""; }
  function savedOpen() { return !$("history-saved").hidden; }
  function showAsked(q) {
    var parts = splitPremise(q || ""), e = $("history-asked"), m = $("history-asked-more");
    e.textContent = parts.main; e.hidden = !parts.main || savedOpen();
    m.textContent = parts.details.join(" | "); m.hidden = !parts.details.length || e.hidden;
    syncLatest();
  }
  function showConv(c) {
    describeChanges();
    showAsked(askedOf(c));
    renderHistory(c.history);
    renderTurns(c);
    $("history-chat").hidden = false;
    syncLatest();
    setStatus($("history-chat-status"), "");
    var stale = c.map ? !sameMap(c) : c.changes !== describeChanges();
    historyStatus(stale ? T("The map has changed since this was written.") : "");
    showAsk(false);
  }
  function showSaved(open) {
    $("history-saved").hidden = !open;
    $("history-saved-btn").setAttribute("aria-expanded", String(open));
    $("history-saved-btn").textContent = T(open ? "Back" : "Saved");
    if (open) {
      ["history-ask", "history-new", "history-asked", "history-asked-more", "history-text", "history-chat", "history-status"].forEach(function (id) { $(id).hidden = true; });
      syncLatest();
      renderSaved();
      return;
    }
    $("history-text").hidden = false;
    $("history-status").hidden = false;
    $("history-asked").hidden = !$("history-asked").textContent;
    $("history-asked-more").hidden = $("history-asked").hidden || !$("history-asked-more").textContent;
    if (historyBusy) { showAsk(false); $("history-chat").hidden = busyKind !== "chat"; }
    syncLatest();
    showHistory(true);
  }
  function renderSaved() {
    var list = readConvs(), ul = $("history-list"), cur = currentConv();
    ul.textContent = "";
    $("history-none").hidden = list.length > 0;
    list.forEach(function (c) {
      var li = document.createElement("li"), b = document.createElement("button"), t = document.createElement("span"), m = document.createElement("span"), del = document.createElement("button");
      b.type = "button"; b.className = "uc-chron-item"; b.disabled = historyBusy;
      t.className = "uc-chron-item-t"; t.textContent = c.title || titleOf(c.history);
      var bits = [new Date(c.when || 0).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })];
      if (askedOf(c)) bits.push(askedOf(c));
      if (c.turns.length) bits.push(T(c.turns.length === 1 ? "{n} question" : "{n} questions", { n: c.turns.length }));
      if (cur && cur.id === c.id) { bits.push(T("open")); b.setAttribute("aria-current", "true"); }
      m.className = "uc-chron-item-m"; m.textContent = bits.join(" | ");
      b.appendChild(t); b.appendChild(m);
      b.addEventListener("click", function () {
        if (historyBusy) return;
        conv = c; convRead = true;
        try { localStorage.setItem(STORE_HISTORY, c.id); } catch (e) { }
        if (!c.map || sameMap(c)) { showSaved(false); return; }
        (needsFine(c.map) ? loadFine() : Promise.resolve(true)).then(function () {
          var step = replaceMap(c.map, T("Opening a history's map"));
          toast(T("Its map is back"), T("Undo"), undoIfTop(step));
          toastStep = step;
          showSaved(false);
        });
      });
      del.type = "button"; del.className = "uc-chron-del"; del.textContent = "Delete"; del.disabled = historyBusy;
      del.setAttribute("aria-label", c.title ? T("Delete {name}", { name: c.title }) : T("Delete this history"));
      del.addEventListener("click", function () {
        writeConvs(readConvs().filter(function (x) { return x.id !== c.id; }));
        if (conv && conv.id === c.id) { conv = null; try { localStorage.removeItem(STORE_HISTORY); } catch (e) { } }
        renderSaved();
      });
      li.appendChild(b); li.appendChild(del);
      ul.appendChild(li);
    });
  }
  function dropRoom() {
    var c = document.querySelector(".uc-controls"), r = c && c.getBoundingClientRect();
    return r && r.width ? Math.round(document.documentElement.clientWidth - r.left + 8) : 0;
  }
  function placeDrops() {
    if (sheetMode || ui.bare) return;
    var r = panel.querySelector(".uc-end").getBoundingClientRect(), root = document.documentElement.style;
    root.setProperty("--uc-drop-top", Math.round(r.bottom + 10) + "px");
    root.setProperty("--uc-drop-right", Math.max(Math.round(document.documentElement.clientWidth - r.right - 8), dropRoom()) + "px");
  }
  function placeMenus() {
    var root = document.documentElement.style, end = panel.querySelector(".uc-end");
    if (sheetMode || ui.bare || !end) { root.removeProperty("--uc-menu-shift"); return; }
    var over = end.getBoundingClientRect().right + 8 - (document.documentElement.clientWidth - dropRoom());
    root.setProperty("--uc-menu-shift", Math.max(0, Math.ceil(over)) + "px");
  }
  function showHistory(open) {
    if (open) placeDrops();
    $("history").hidden = !open;
    $("history-btn").setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("is-history", open);
    if (!open) return;
    closeMenus(null);
    if (!$("history-saved").hidden) return;
    var changes = describeChanges(), c = currentConv();
    syncAccount();
    if (!historyBusy) {
      if (c) showConv(c);
      else {
        $("history-text").textContent = ""; $("history-chat").hidden = true;
        showAsked("");
        historyStatus("");
        showAsk(true);
        setMode(changes ? "map" : "turn");
      }
    }
    syncAsk();
  }
  var askMode = "map", busyKind = "";
  var MODES = {
    map: { hint: T("The historian works out how your map came to be and writes its history, era by era."), hold: T("Add additional context about the map you've made"), go: T("Write its history"), label: T("A note") },
    turn: { hint: T("The historian redraws the world from a turning point, then writes its history."), hold: T("What if Rome never fell?"), go: T("Redraw the map"), label: T("The turning point") }
  };
  function setMode(m) {
    askMode = m;
    $("mode-map").setAttribute("aria-pressed", String(m === "map"));
    $("mode-turn").setAttribute("aria-pressed", String(m === "turn"));
    $("history-hint").textContent = m === "map" && !describeChanges() ? T("Your map is still our world: change it first, or give a turning point.") : MODES[m].hint;
    $("history-input").placeholder = MODES[m].hold;
    $("history-input-label").firstChild.nodeValue = MODES[m].label + " ";
    $("history-input-label").lastChild.hidden = m === "turn";
    $("history-required").hidden = m !== "turn";
    if (m === "turn") $("history-input").setAttribute("aria-required", "true"); else $("history-input").removeAttribute("aria-required");
    $("history-input").rows = m === "turn" ? 3 : 2;
    $("history-turn-fields").hidden = m !== "turn";
    $("history-go").textContent = MODES[m].go;
    syncAsk();
  }
  // A turning point and its optional details become one premise for the
  // historian: the question, then a labelled list it is told to follow.
  var DETAILS = "Details from the mapmaker:", turnBold = "";
  var DETAIL_SHORT = [
    [/^Point of divergence: /, T("Diverges in {v}").replace("{v}", "")],
    [/^Show the world in: /, T("Shows {v}").replace("{v}", "")],
    [/^Focus on: /, T("Focus: {v}").replace("{v}", "")],
    [/^Leave as in our world: /, T("Leaves alone: {v}").replace("{v}", "")],
    [/^How far it goes: close to history.*/, T("Close to history")],
    [/^How far it goes: wild.*/, T("Wild")],
    [/^Borders: .*/, T("Second-level changes")]
  ];
  function turnPremise() {
    var main = $("history-input").value.trim(), d = [], v;
    if (!main) return "";
    if ((v = $("turn-when").value.trim())) d.push("Point of divergence: " + v);
    if ((v = $("turn-year").value.trim())) d.push("Show the world in: " + v);
    if ((v = $("turn-focus").value.trim())) d.push("Focus on: " + v);
    if ((v = $("turn-keep").value.trim())) d.push("Leave as in our world: " + v);
    if (turnBold === "close") d.push("How far it goes: close to history, only the changes the turning point would most likely bring");
    else if (turnBold === "wild") d.push("How far it goes: wild, follow the butterfly effects as far as they can run");
    if ($("turn-fine").checked) d.push("Borders: territory may change hands at the second-level subdivision level, by county and district");
    return d.length ? main + "\n\n" + DETAILS + "\n" + d.map(function (x) { return "- " + x; }).join("\n") : main;
  }
  function splitPremise(q) {
    var at = q.indexOf("\n\n" + DETAILS + "\n");
    if (at < 0) return { main: q, details: [] };
    var details = q.slice(at + DETAILS.length + 3).split("\n").map(function (l) {
      l = l.replace(/^- /, "").trim();
      for (var i = 0; i < DETAIL_SHORT.length; i++) if (DETAIL_SHORT[i][0].test(l)) return l.replace(DETAIL_SHORT[i][0], DETAIL_SHORT[i][1]);
      return l;
    }).filter(Boolean);
    return { main: q.slice(0, at), details: details };
  }
  function setBold(v) {
    turnBold = v;
    document.querySelectorAll("[data-bold]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-bold") === v)); });
  }
  function clearTurnFields() {
    ["turn-when", "turn-year", "turn-focus", "turn-keep"].forEach(function (id) { $(id).value = ""; });
    $("turn-fine").checked = false;
    setBold("");
  }
  document.querySelectorAll("[data-bold]").forEach(function (b) { b.addEventListener("click", function () { setBold(b.getAttribute("data-bold")); }); });
  ["turn-when", "turn-year", "turn-focus", "turn-keep"].forEach(function (id) {
    $(id).addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("history-go").click(); } });
  });
  function syncAsk() {
    document.body.classList.toggle("uc-thinking", historyBusy);
    if (savedOpen()) renderSaved();
    $("history-go").disabled = historyBusy || (askMode === "map" && !describeChanges());
    $("history-ask-go").disabled = historyBusy;
  }
  function showAsk(open) {
    $("history-ask").hidden = !open || savedOpen();
    $("history-new").hidden = open || historyBusy || !currentConv() || savedOpen();
    $("history-cancel").hidden = !open || historyBusy || !currentConv();
  }
  function writeHistory(premise, asked, after) {
    var changes = describeChanges(), note = typeof premise === "string" ? premise : $("history-input").value.trim();
    asked = typeof asked === "string" ? asked : note;
    if (!changes || historyBusy) return;
    historyBusy = true; historyKey = changes; busyKind = "write";
    syncAsk();
    $("history-text").textContent = "";
    $("history-chat").hidden = true;
    showAsked(asked);
    showAsk(false);
    historyStatus("");
    if (after) { workStart(STEPS_TURN, 4); workStep(4, SAY.newMap); }
    else {
      workStart(STEPS_MAP, 0); workStep(0, SAY.readMap);
      setTimeout(function () { if (work && work.steps === STEPS_MAP && work.at === 0) workStep(1, SAY.research); }, 2500);
    }
    workPhase(0, 0.16, 18);
    var text = "", queued = false, done = false, head = null;
    var paint = function () {
      queued = false; renderHistory(text);
      var pk = peekWords(text);
      workReal(0.16 + 0.82 * Math.min(1, pk.words / 900));
      if (pk.head !== head) { head = pk.head; workSay(head ? T("Writing “{title}”", { title: head }) : T("Writing the history")); }
    };
    var finish = function (msg, keep) {
      workEnd(!msg);
      historyBusy = false; done = true;
      syncAccount();
      historyStatus(msg);
      renderHistory(text);
      if (!text) showAsked("");
      if (!text || (msg && !keep)) showAsk(true);
      if (text && (!msg || keep)) {
        conv = { id: Date.now().toString(36), when: Date.now(), title: titleOf(text), premise: typeof premise === "string" ? premise : "", note: note, asked: asked, changes: changes, history: text, turns: [], map: makeDiff() };
        convRead = true;
        storeConv(conv);
        $("history-input").value = "";
        if (after) clearTurnFields();
        if (savedOpen()) renderSaved();
        else { showConv(conv); if (msg) historyStatus(msg); }
      }
    };
    var body = { changes: changes, note: note };
    if (after) { body.ticket = after.ticket; body.premise = after.premise; body.outline = after.outline; }
    callHistorian(body).then(function (res) {
      if (res.status === 401) return finish(SIGN_IN);
      if (res.status === 429) return limitText(res, T("The historian has written all they can for today. Try again tomorrow.")).then(function (m) { finish(m); });
      if (res.status === 503) return finish(T("The historian is not taking requests yet."));
      if (!res.ok || !res.body) return finish(T("The historian could not be reached. Try again in a moment."));
      historyStatus("");
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
      var pump = function () {
        return reader.read().then(function (r) {
          if (r.value) buf += dec.decode(r.value, { stream: true });
          var nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            var line = buf.slice(0, nl); buf = buf.slice(nl + 1);
            if (!line) continue;
            var ev = null;
            try { ev = JSON.parse(line); } catch (e) { continue; }
            if (ev.t === "text") { if (!text) { workPhase(0.16, 0.2, 30, []); if (work) workStep(work.steps.length - 1); workSay("Writing the history"); } text += ev.v; if (!queued) { queued = true; requestAnimationFrame(paint); } }
            else if (ev.t === "end") finish(ev.reason === "refusal" ? T("The historian declined to write this one.") : ev.reason === "max_tokens" ? T("The history ran long and was cut short.") : "", ev.reason === "max_tokens");
            else if (ev.t === "error") { if (ev.status) console.warn("historian", ev.status, ev.kind); finish(text ? T("The history broke off. Try again.") : ev.status === 401 || ev.status === 403 ? T("The historian's key was refused.") : ev.credit ? T("The historian is out of credit.") : T("The historian could not write this. Try again in a moment.")); }
          }
          if (r.done) { if (!done) finish(text ? "" : T("The historian could not write this. Try again in a moment.")); return; }
          return pump();
        });
      };
      return pump();
    }).catch(function (e) {
      console.warn("historian", e);
      if (!done) finish(T("The historian could not be reached. Check your connection and try again."));
    });
  }
  $("history-btn").addEventListener("click", function () { showHistory($("history").hidden); });
  $("history-close").addEventListener("click", function () { showHistory(false); $("history-btn").focus(); });
  // Signed out, the buttons still work: they point to the sign-in instead.
  function needSignIn(go) {
    if (signedIn()) return false;
    pendingAsk = go || null;
    historyStatus(SIGN_IN + T(" Each account can ask five times a day, or 25 times with CHRONIA Premium."));
    var g = gsiState === 2 ? $("history-gsi") : $("history-google");
    g.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    g.focus({ preventScroll: true });
    g.classList.remove("is-nudged"); void g.offsetWidth; g.classList.add("is-nudged");
    return true;
  }
  $("history-go").addEventListener("click", function () { if (needSignIn("history-go")) return; if (askMode === "turn") redrawMap(); else writeHistory(); });
  $("mode-map").addEventListener("click", function () { setMode("map"); });
  $("mode-turn").addEventListener("click", function () { setMode("turn"); });
  $("history-new").addEventListener("click", function () {
    $("history-text").textContent = ""; $("history-chat").hidden = true;
    showAsked(""); historyStatus("");
    showAsk(true); setMode(describeChanges() ? "map" : "turn"); $("history-input").focus();
  });
  $("history-cancel").addEventListener("click", function () { var c = currentConv(); if (c) showConv(c); $("history-new").focus(); });
  $("history-input").addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $("history-go").click(); } });
  function readEvents(res, on) {
    var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
    var pump = function () {
      return reader.read().then(function (r) {
        if (r.value) buf += dec.decode(r.value, { stream: true });
        var nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          var line = buf.slice(0, nl); buf = buf.slice(nl + 1);
          if (!line) continue;
          var ev = null;
          try { ev = JSON.parse(line); } catch (e) { continue; }
          on(ev);
        }
        if (r.done) { on({ t: "closed" }); return; }
        return pump();
      });
    };
    return pump();
  }
  function centreOf(units) {
    var x = 0, y = 0, z = 0, step = Math.max(1, Math.floor(units.length / 400));
    for (var i = 0; i < units.length; i += step) {
      var k = units[i] * 4, v = toVec((unitBox[k] + unitBox[k + 2]) / 2, (unitBox[k + 1] + unitBox[k + 3]) / 2);
      x += v[0]; y += v[1]; z += v[2];
    }
    var n = Math.hypot(x, y, z);
    if (!n) return null;
    return [Math.atan2(y / n, x / n) / D2R, Math.asin(z / n) / D2R];
  }
  function redrawMap() {
    var premise = turnPremise();
    if (!premise || historyBusy) { if (!premise) $("history-input").focus(); return; }
    historyBusy = true; busyKind = "redraw";
    if (!townsLoad) loadTowns();
    syncAsk();
    $("history-chat").hidden = true;
    $("history-text").textContent = "";
    showAsked(premise);
    showAsk(false);
    historyStatus("");
    fineReset();
    workStart(STEPS_TURN, 0);
    workStep(0, SAY.readTurn);
    workPhase(0, 0.05, 3);
    setTimeout(function () { if (work && work.steps === STEPS_TURN && work.at === 0) { workStep(1, SAY.outline); workPhase(0.05, 0.2, 30); } }, 1800);
    var done = false;
    var finish = function (msg) {
      if (done) return;
      done = true; historyBusy = false;
      workEnd(!msg); fineReset();
      syncAccount();
      historyStatus(msg);
      if (msg) { showAsked(""); showAsk(true); }
    };
    var post = callHistorian, ticket = "";
    var KEYS = ["new_countries", "renames", "subjects", "transfers", "city_removals", "city_moves", "city_sizes", "city_renames", "city_founds", "capitals"];
    var outline = null, names = {}, plans = [], failed = [], total = 0, left = 0, before = null, step = null, last = null;
    var merged = function () {
      var m = { title: outline.title, year: outline.year };
      KEYS.forEach(function (k) { m[k] = Array.isArray(outline[k]) ? outline[k].slice() : []; });
      plans.forEach(function (p) { KEYS.forEach(function (k) { if (Array.isArray(p[k])) m[k] = m[k].concat(p[k]); }); });
      return m;
    };
    var draw = function () {
      var r = null;
      if (!before) before = makeDiff();
      cancelLasso();
      if (stroke) endStroke();
      cancelCityDrag();
      if (step && undoStack[undoStack.length - 1] === step) undoStack.pop();
      step = null;
      try { loadDiff({}, true); r = applyPlan(merged()); } catch (e) { console.warn("redraw", e); }
      if (r && !describeChanges()) { if (undoStack[undoStack.length - 1] === r.step) undoStack.pop(); r = null; }
      if (r) { r.step.ops = [{ t: "replace", from: before, to: makeDiff() }]; step = r.step; }
      else { loadDiff(before, true); changed(); }
      last = r;
    };
    var partDone = {}, partFrac = {};
    var progress = function () {
      if (done || !total) return;
      var sum = 0;
      Object.keys(partFrac).forEach(function (id) { sum += partDone[id] ? 1 : 0.9 * partFrac[id]; });
      Object.keys(partDone).forEach(function (id) { if (!(id in partFrac)) sum += 1; });
      workReal(0.2 + 0.74 * sum / total);
      workNote(2, T(total === 1 ? "{n} of {total} part" : "{n} of {total} parts", { n: total - left, total: total }));
    };
    var mended = false;
    var mend = function (problems) {
      mended = true;
      workSay(T(problems.length === 1 ? "Mending {n} place the mapmakers could not place" : "Mending {n} places the mapmakers could not place", { n: problems.length }));
      var over = false;
      var end = function (plan) {
        if (over) return;
        over = true;
        var go = function () {
          if (plan) {
            plans.push(plan);
            draw();
            if (!last) { plans.pop(); draw(); }
          }
          settle();
        };
        if (plan) fineFor(plan, $("history-text")).then(go, go); else go();
      };
      post({ mode: "fix", premise: premise, outline: outline, ticket: ticket, changes: describeChanges(), problems: problems.join("\n") }).then(function (res) {
        if (!res.ok || !res.body) { console.warn("historian fix", res.status); return end(null); }
        return readEvents(res, function (ev) {
          if (ev.t === "peek") { if (!over && typeof ev.v === "string" && ev.v) workSay(T("Mending the map: {text}", { text: ev.v.slice(0, 110) })); }
          else if (ev.t === "plan" && ev.plan && typeof ev.plan === "object") end(ev.plan);
          else if (ev.t === "error" || ev.t === "end" || ev.t === "closed") end(null);
        });
      }).catch(function (e) { console.warn("historian fix", e); end(null); });
    };
    var settle = function () {
      if (done || left > 0) return;
      if (total && !plans.length) return finish(T("The historian could not draw this map. Try again in a moment."));
      workStep(3, [T("Placing the new borders")]); workReal(0.97);
      draw();
      if (!last) return finish(T("The historian's map could not be drawn. Try putting it another way."));
      var problems = mended || !ticket ? [] : last.lost.concat(last.bare).slice(0, 60);
      if (problems.length) return mend(problems);
      if (last.missed) console.warn("redraw: " + last.missed + " names not found", last.lost);
      finish("");
      var title = typeof outline.title === "string" ? outline.title.slice(0, 80) : "";
      var lost = failed.length ? " " + T("{names} could not be drawn.", { names: listOf(failed.map(function (id) { return names[id] || id; }), 8) }) : "";
      toast((title ? T("The map is redrawn: {title}", { title: title }) : T("The map is redrawn")) + (lost ? "." + lost : ""), T("Undo"), undoIfTop(last.step), 9000);
      toastStep = last.step;
      var at = centreOf(last.units);
      if (at) flyTo(at[0], at[1]);
      var year = isInt(outline.year) ? outline.year : 0;
      writeHistory(year && year < new Date().getFullYear() ? premise + "\nThe map shows the world in " + (year < 0 ? -year + " BC" : year) + "." : premise, premise, ticket ? { ticket: ticket, premise: premise, outline: outline } : null);
    };
    var drawPart = function (id, ticket) {
      var over = false;
      var end = function (plan) {
        if (over) return;
        over = true;
        var go = function () {
          left--;
          partDone[id] = true;
          if (plan) plans.push(plan); else failed.push(id);
          progress();
          if (left > 0 && !done) workSay(T(plan ? "Finished {name}" : "Could not finish {name}", { name: names[id] || T("a part") }) + " | " + T("{n} of {total} parts drawn", { n: total - left, total: total }));
          if (left > 0 && plan && !done) draw();
          settle();
        };
        fineFor(plan, $("history-text")).then(go, go);
      };
      post({ mode: "part", premise: premise, outline: outline, part: id, ticket: ticket }).then(function (res) {
        if (!res.ok || !res.body) { console.warn("historian part", id, res.status); return end(null); }
        return readEvents(res, function (ev) {
          if (ev.t === "peek") {
            if (done || partDone[id]) return;
            if (isFinite(ev.n)) { partFrac[id] = 1 - Math.exp(-ev.n / 2500); progress(); }
            if (typeof ev.v === "string" && ev.v) workSay((names[id] ? names[id] + ": " : "") + ev.v.slice(0, 120));
          }
          else if (ev.t === "plan" && ev.plan && typeof ev.plan === "object") { if (ev.partial) console.warn("historian part " + id + " cut short"); end(ev.plan); }
          else if (ev.t === "error" || ev.t === "end" || ev.t === "closed") { if (ev.t !== "closed") console.warn("historian part", id, ev.status || ev.reason); end(null); }
        });
      }).catch(function (e) { console.warn("historian part", id, e); end(null); });
    };
    var world = null;
    var start = function (ev) {
      if (done || outline) return;
      if (!ev.outline || typeof ev.outline !== "object" || ev.outline.declined) return finish(T("The historian declines to draw that world."));
      outline = ev.outline; names = ev.names || names; ticket = typeof ev.ticket === "string" ? ev.ticket : "";
      var ids = (Array.isArray(outline.parts) ? outline.parts : []).map(function (b) { return b && b.part; }).filter(function (id, k, all) { return typeof id === "string" && all.indexOf(id) === k; });
      total = left = ids.length;
      if (!total) return settle();
      ids.forEach(function (id) { partFrac[id] = 0; });
      workStep(2);
      workPhase(0.2, 0.3, 45, ids.map(function (id) { return T("Drawing {name}", { name: names[id] || T("the map") }); }));
      if (typeof outline.title === "string" && outline.title) workSay(T(total === 1 ? "Drawing “{title}”, {n} part of the world" : "Drawing “{title}”, {n} parts of the world", { title: outline.title.slice(0, 80), n: total }));
      progress();
      ids.forEach(function (id) { drawPart(id, ticket); });
    };
    var couldNot = function () { finish(T("The historian could not redraw this. Try again in a moment.")); };
    var brief = function (ev) {
      names = ev.names || {};
      post({ mode: "briefs", premise: premise, outline: ev.outline, ticket: typeof ev.ticket === "string" ? ev.ticket : "" }).then(function (res) {
        if (!res.ok || !res.body) { console.warn("historian briefs", res.status); return couldNot(); }
        return readEvents(res, function (e2) {
          if (done || outline) return;
          if (e2.t === "peek") {
            if (isFinite(e2.n)) workReal(0.11 + 0.08 * (1 - Math.exp(-e2.n / 3000)));
            if (typeof e2.v === "string" && e2.v) workSay(e2.v.slice(0, 120));
          }
          else if (e2.t === "outline") start(e2);
          else if (e2.t === "error" || e2.t === "end" || e2.t === "closed") { if (e2.t !== "closed") console.warn("historian briefs", e2.status || e2.reason); couldNot(); }
        });
      }).catch(function (e) { console.warn("historian briefs", e); couldNot(); });
    };
    post({ mode: "outline", premise: premise }).then(function (res) {
      if (res.status === 401) return finish(SIGN_IN);
      if (res.status === 429) return limitText(res, T("The historian has done all they can for today. Try again tomorrow.")).then(finish);
      if (res.status === 503) return finish(T("The historian is not taking requests yet."));
      if (!res.ok || !res.body) return finish(T("The historian could not be reached. Try again in a moment."));
      return readEvents(res, function (ev) {
        if (done || outline || world) return;
        if (ev.t === "peek") {
          if (work && work.at < 1) workStep(1, SAY.outline);
          if (isFinite(ev.n)) workReal(0.02 + 0.09 * (1 - Math.exp(-ev.n / 2000)));
          if (typeof ev.v === "string" && ev.v) workSay(ev.v.slice(0, 120));
        }
        else if (ev.t === "world") {
          if (world) return;
          if (!ev.outline || typeof ev.outline !== "object" || ev.outline.declined) return finish(T("The historian declines to draw that world."));
          world = ev.outline;
          brief(ev);
        }
        else if (ev.t === "outline") start(ev);
        else if (ev.t === "end") finish(ev.reason === "refusal" ? T("The historian declined to redraw this one.") : T("The historian could not redraw this. Try again in a moment."));
        else if (ev.t === "error") { if (ev.status) console.warn("historian", ev.status, ev.kind); finish(ev.status === 401 || ev.status === 403 ? T("The historian's key was refused.") : ev.credit ? T("The historian is out of credit.") : T("The historian could not redraw this. Try again in a moment.")); }
        else if (ev.t === "closed") finish(T("The historian could not redraw this. Try again in a moment."));
      });
    }).catch(function (e) {
      console.warn("historian", e);
      finish(T("The historian could not be reached. Check your connection and try again."));
    });
  }

  function askHistorian() {
    var c = currentConv(), q = $("history-q").value.trim();
    if (!c || historyBusy) return;
    if (!q) { $("history-q").focus(); return; }
    historyBusy = true; busyKind = "chat";
    fineReset();
    if (!townsLoad) loadTowns();
    syncAsk();
    setStatus($("history-chat-status"), "");
    var turn = addTurn(q, ""), text = "", queued = false, done = false, edited = false;
    var doing = document.createElement("p"), sayAt = 0, said = -1, sayTimer = 0;
    var SAY_CHAT = TA(["Reading your question", "Looking back over the history", "Consulting the sources", "Weighing the evidence", "Thinking it through"]);
    doing.className = "uc-chron-doing";
    turn.q.parentNode.insertBefore(doing, turn.a);
    var say = function (t) {
      doing.textContent = t.replace(/[.…]+$/, "") + "…";
      doing.classList.remove("is-fresh"); void doing.offsetWidth; doing.classList.add("is-fresh");
      doing.hidden = false; sayAt = Date.now();
    };
    var stopSaying = function () { clearInterval(sayTimer); sayTimer = 0; if (doing.parentNode) doing.parentNode.removeChild(doing); };
    say(SAY_CHAT[(said = 0)]);
    sayTimer = setInterval(function () { if (!text && Date.now() - sayAt > 3800) say(SAY_CHAT[(said = (said + 1) % SAY_CHAT.length)]); }, 500);
    turn.q.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    $("history-q").value = "";
    var paint = function () { queued = false; renderProse(turn.a, text); };
    var edits = Promise.resolve(), pending = 0;
    var finish = function (msg) {
      if (done) return;
      if (pending) { edits.then(function () { finish(msg); }); return; }
      done = true; historyBusy = false;
      stopSaying();
      fineReset();
      syncAccount();
      setStatus($("history-chat-status"), msg);
      if (edited) { c.map = makeDiff(); c.changes = describeChanges(); }
      if (text && !msg) {
        renderProse(turn.a, text);
        c.turns.push({ q: q, a: text });
        c.when = Date.now();
        storeConv(c);
        return;
      }
      if (edited) storeConv(c);
      turn.q.remove(); turn.a.remove();
      syncLatest();
      if (!$("history-q").value) $("history-q").value = q;
    };
    var payload = { mode: "chat", changes: describeChanges() || c.changes, note: c.premise || c.note || "", history: c.history, turns: c.turns.slice(-24), question: q };
    callHistorian(payload).then(function (res) {
      if (res.status === 401) return finish(SIGN_IN);
      if (res.status === 429) return limitText(res, T("The historian has answered all they can for today. Try again tomorrow.")).then(finish);
      if (res.status === 413) return finish(T("This conversation has grown too long to continue. Write a new history to start another."));
      if (res.status === 503) return finish(T("The historian is not taking requests yet."));
      if (!res.ok || !res.body) return finish(T("The historian could not be reached. Try again in a moment."));
      setStatus($("history-chat-status"), "");
      return readEvents(res, function (ev) {
        if (ev.t === "text") { if (!text) doing.hidden = true; text += ev.v; if (!queued) { queued = true; requestAnimationFrame(paint); } }
        else if (ev.t === "plan") {
          say(T("Changing the map"));
          var edit = function () {
            var r = null;
            try { r = applyPlan(ev.plan || {}); } catch (e) { console.warn("historian edit", e); }
            if (!r) return;
            edited = true;
            r.step.label = T("The historian's changes");
            if (r.missed) console.warn("historian edit: " + r.missed + " names not found");
            toast(T("The historian changed the map"), T("Undo"), undoIfTop(r.step), 9000);
            toastStep = r.step;
            var at = centreOf(r.units);
            if (at) flyTo(at[0], at[1]);
          };
          pending++;
          edits = edits.then(function () { return fineFor(ev.plan, $("history-chat-status")); }).then(edit, edit).then(function () { pending--; });
        }
        else if (ev.t === "end") finish(ev.reason === "refusal" ? T("The historian declined to answer that.") : ev.reason === "max_tokens" ? "" : "");
        else if (ev.t === "error") { if (ev.status) console.warn("historian", ev.status, ev.kind); finish(ev.status === 401 || ev.status === 403 ? T("The historian's key was refused.") : ev.credit ? T("The historian is out of credit.") : T("The historian could not answer this. Try again in a moment.")); }
        else if (ev.t === "closed") finish(text ? "" : T("The historian could not answer this. Try again in a moment."));
      });
    }).catch(function (e) {
      console.warn("historian", e);
      finish(T("The historian could not be reached. Check your connection and try again."));
    });
  }
  $("history-ask-go").addEventListener("click", function () { if (!needSignIn("history-ask-go")) askHistorian(); });
  $("history-google").addEventListener("click", signIn);
  $("history-signout").addEventListener("click", function () { keepSession(null); showAccount(); });
  $("acct-signout").addEventListener("click", function () { keepSession(null); showAccount(); });
  $("acct-google").addEventListener("click", function () { signIn(); });
  $("account-menu").addEventListener("toggle", function () { if ($("account-menu").open) syncAccount(); });
  $("history-q").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("history-ask-go").click(); } });
  $("history-saved-btn").addEventListener("click", function () { showSaved($("history-saved").hidden); });
  $("history-latest").addEventListener("click", function () {
    var open = this.getAttribute("aria-expanded") !== "true";
    this.setAttribute("aria-expanded", String(open));
    $("history-latest-more").classList.toggle("is-open", open);
  });

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("history").hidden && $("history").contains(document.activeElement)) { showHistory(false); $("history-btn").focus(); } });

  var STORE_TOUR = "uchronia-tour";
  var TOUR = [
    { title: "Welcome to UCHRONIA", text: "Redraw the world as it might have been. Move borders, found countries, and put cities where you like. The tour takes about a minute, and you can reopen it from the File menu." },
    { target: ".uc-controls", demo: "look", title: "Moving the map", text: "Drag to turn the globe, and scroll or pinch to zoom. These buttons also zoom, switch to the flat map (M) or the satellite view (S), and hide the controls (H)." },
    { target: "[data-tool=\"select\"]", demo: "select", title: "Select", text: "Select (V). Click a country to rename it, recolour it, make it another country’s subject, or dissolve it. Click a city to rename it, resize it, or drag it somewhere new." },
    { target: "[data-tool=\"land\"]", demo: "land", title: "Give land", text: "Give land (B). Pick a country, then click or drag across states and provinces to hand them over. A whole country goes in one click. The lasso (D) takes in whatever you draw around, and Disputed stripes land between the countries that claim it." },
    { target: "#new-country", demo: "found", title: "New country", text: "Found a country with its own name and colour, then give it land." },
    { target: "[data-tool=\"city\"]", demo: "city", title: "New city", text: "New city (C). Click the map to found a city. To change one, click it, then drag it somewhere new or make it a capital, a city, or a town." },
    { target: "#undo", demo: "undo", title: "Undo", text: "Every change is one step back. Undo with Ctrl+Z (Cmd+Z on a Mac), and redo with Ctrl+Shift+Z." },
    { target: "#history-btn", title: "Historian", text: "Claude plays a historian of your world. It writes how your map came to be: where history split from ours and what followed, era by era, with each place it names linked on the map. You’ll need to sign in with Google, and each account can ask five times a day, or 25 times with CHRONIA Premium." },
    { target: "#history-turn-fields|#history", history: "turn", title: "Redraw from a turning point", text: "Or give it a what-if, like “What if Rome never fell?”, and it redraws the world for you. You can add details if you like: when history splits from ours, which year to show, where to focus, what to leave alone, and how far to go. It shows each step as it works." },
    { target: "#history-saved-btn|#history", history: "map", title: "Ask more, and keep it", text: "Under each history, ask a follow-up or ask it to change the map; its edits undo in one step. Every history is kept under Saved in this browser, with its map and your questions." },
    { target: "#check-menu", title: "Check", text: "Lists things worth a second look: countries without a name or a capital, and neighbours with the same colour. Click an item to jump to it." },
    { target: "#file-menu", title: "File", text: "Copy a link to your map, save it as a file or open one, post it to r/uchronia, or start over. Your map also saves in this browser as you work, and this tour lives here too." },
    { target: "#adv", title: "View", text: "Choose the Antique, Light, or Dark style, and what the map shows: names, settlements, borders, terrain, rivers, and more." },
    { title: "Over to you", text: "Try giving a province to a neighbour, or ask the historian what if a war had gone the other way." }
  ];
  var tourAt = -1, tourBack = null, tourRaf = 0, tourRect = "", tourSheet = -1;
  function tourSeen() { try { return localStorage.getItem(STORE_TOUR) === "done"; } catch (e) { return false; } }
  function tourDone() { try { localStorage.setItem(STORE_TOUR, "done"); } catch (e) { } }
  function tourTarget(step) {
    if (!step.target) return null;
    var tries = step.target.split("|"), el = null;
    for (var i = 0; i < tries.length && !el; i++) {
      var c = document.querySelector(tries[i]);
      if (c && !c.closest("[hidden]")) el = c;
    }
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
    if (el.closest("[hidden]")) return null;
    if (panel.contains(el)) {
      var p = panel.getBoundingClientRect();
      if (r.top < p.top - 1 || r.bottom > p.bottom + 1) return null;
    }
    return r;
  }
  function tourSheetFor(step) {
    if (!sheetMode || !step.target) return;
    var el = document.querySelector(step.target.split("|")[0]);
    if (!el || !panel.contains(el)) return;
    if (tourSheet < 0) tourSheet = sheetState();
    if (sheetState() !== SHEET_OPEN) setSheetState(SHEET_OPEN);
    setTimeout(function () {
      if (tourAt < 0 || TOUR[tourAt] !== step) return;
      var r = el.getBoundingClientRect(), c = $("tour-card").getBoundingClientRect(), p = panel.getBoundingClientRect();
      var top = Math.max(p.top, c.bottom) + 16, bottom = Math.min(p.bottom, window.innerHeight) - 16;
      if (r.top < top) panel.scrollTop -= top - r.top;
      else if (r.bottom > bottom) panel.scrollTop += r.bottom - bottom;
      tourRect = "";
    }, 320);
  }
  // The spotlight and the card glide from one step to the next: placeTour
  // works out where they belong, and each frame moves them part of the way
  // there. A step with nothing to point at rings the card itself.
  var tourGo = null, tourNow = null, tourT = 0;
  function placeTour() {
    if (tourAt < 0) return;
    var step = TOUR[tourAt], r = tourTarget(step), card = $("tour-card");
    var vw = window.innerWidth, vh = window.innerHeight, pad = 6;
    var cw = card.offsetWidth, ch = card.offsetHeight;
    var key = (r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : "none") + "|" + vw + "x" + vh + "|" + cw + "x" + ch;
    if (key === tourRect) return;
    tourRect = key;
    $("tour").classList.toggle("is-free", !r);
    var x = (vw - cw) / 2, y = (vh - ch) / 2, placed = false;
    if (r && !phoneQuery.matches) {
      var gap = 14;
      if (step.history && !$("history").hidden) {
        var hp = $("history").getBoundingClientRect();
        if (hp.left - cw - gap * 2 >= 12) {
          x = hp.left - cw - gap * 2;
          y = Math.max(12, Math.min(vh - ch - 12, r.top + r.height / 2 - ch / 2));
          placed = true;
        }
      }
      if (!placed) {
        x = Math.max(12, Math.min(vw - cw - 12, r.left + r.width / 2 - cw / 2));
        y = r.bottom + pad + gap;
        if (y + ch > vh - 12) y = r.top - pad - gap - ch;
        if (y < 12) {
          y = Math.max(12, Math.min(vh - ch - 12, r.top + r.height / 2 - ch / 2));
          x = r.left - pad - gap - cw >= 12 ? r.left - pad - gap - cw : Math.min(vw - cw - 12, r.right + pad + gap);
        }
      }
    }
    var ringAt;
    if (r) ringAt = [r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2];
    else if (phoneQuery.matches) { var c = card.getBoundingClientRect(); ringAt = [c.left, c.top, c.width, c.height]; }
    else ringAt = [x, y, cw, ch];
    tourGo = ringAt.concat([x, y]);
    if (!tourNow || reduceMotion) { tourNow = tourGo.slice(); drawTour(); }
  }
  function drawTour() {
    var ring = $("tour-ring"), card = $("tour-card"), n = tourNow;
    ring.hidden = false;
    ring.style.left = n[0].toFixed(1) + "px";
    ring.style.top = n[1].toFixed(1) + "px";
    ring.style.width = n[2].toFixed(1) + "px";
    ring.style.height = n[3].toFixed(1) + "px";
    card.style.left = n[4].toFixed(1) + "px";
    card.style.top = n[5].toFixed(1) + "px";
  }
  function tourFrame(now) {
    tourRaf = 0;
    if (tourAt < 0) return;
    placeTour();
    var dt = tourT ? Math.min(64, now - tourT) : 16;
    tourT = now;
    if (tourGo && tourNow) {
      var k = 1 - Math.exp(-dt / 95), moved = false;
      for (var i = 0; i < 6; i++) {
        var d = tourGo[i] - tourNow[i];
        if (Math.abs(d) > 0.25) { tourNow[i] += d * k; moved = true; } else tourNow[i] = tourGo[i];
      }
      if (moved || tourNow.moved) drawTour();
      tourNow.moved = moved;
    }
    tourRaf = requestAnimationFrame(tourFrame);
  }
  // Steps about the historian open its panel (and close it again after).
  var tourOpened = false;
  function tourHistory(mode) {
    if (mode) {
      if ($("history").hidden) { tourOpened = true; showHistory(true); }
      if (!historyBusy && !$("history-ask").hidden) setMode(mode);
    } else if (tourOpened) {
      tourOpened = false;
      showHistory(false);
    }
  }
  var demo = null;
  function demoPlan() {
    if (!feats || !unitNeighbors) return null;
    freshGroups();
    var caps = new Set(), held = new Set(), pool = [], rest = [];
    cities.forEach(function (x) { var u = cityUnit(x); if (u < 0) return; held.add(u); if (x.cap) caps.add(u); });
    countries.forEach(function (co, c) {
      if (!co.alive || co.claims || isDispute(c) || !co.label || !unitsOf[c] || unitsOf[c].length < 3) return;
      var a = countryArea(c);
      if (a < 60000) return;
      var plan = demoFor(c, a, caps, held);
      if (plan) (a >= 150000 && a <= 1500000 ? pool : rest).push(plan);
    });
    var list = pool.length ? pool : rest;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  function demoFor(c, area, caps, held) {
    var mine = unitsOf[c], byN = new Map(), edge = [];
    mine.forEach(function (u) {
      var out = false;
      (unitNeighbors[u] || []).forEach(function (q) {
        var o = owner[q];
        if (o === c) return;
        out = true;
        if (o < 0 || isDispute(o) || !countries[o] || !countries[o].alive || countries[o].claims) return;
        if (!byN.has(o)) byN.set(o, []);
        byN.get(o).push(q);
      });
      if (out) edge.push(u);
    });
    var give = null, best = 0;
    byN.forEach(function (qs, n) {
      var na = countryArea(n), seen = new Set(), regions = [], took = 0;
      for (var i = 0; i < qs.length && regions.length < 2; i++) {
        if (seen.has(qs[i])) continue;
        var list = regionUnits(qs[i]).filter(function (q) { return owner[q] === n; });
        list.forEach(function (q) { seen.add(q); });
        if (!list.length || list.some(function (q) { return caps.has(q); })) continue;
        var a = 0;
        list.forEach(function (q) { a += unitArea[q]; });
        if (took + a > na * 0.4 || a > area * 0.6) continue;
        regions.push(list); took += a;
      }
      if (regions.length && (!give || regions.length > give.length || (regions.length === give.length && na > best))) { give = regions; best = na; }
    });
    if (!give) return null;
    var found = null, foundKm2 = 0, tried = new Set();
    for (var i = 0; i < edge.length; i++) {
      if (tried.has(edge[i])) continue;
      var list = regionUnits(edge[i]).filter(function (q) { return owner[q] === c; }), a = 0;
      list.forEach(function (q) { a += unitArea[q]; tried.add(q); });
      if (list.length && a < area * 0.35 && a > foundKm2 && !list.some(function (q) { return caps.has(q); })) { found = list; foundKm2 = a; }
    }
    if (!found) return null;
    var big = mine.filter(function (u) { return !held.has(u) && found.indexOf(u) < 0; }).sort(function (a, b) { return unitArea[b] - unitArea[a]; });
    for (var j = 0; j < big.length && j < 12; j++) {
      var p = d3.geoCentroid(geoFull[big[j]]);
      if (unitOfPoint(p[0], p[1], true) === big[j]) return { c: c, give: give, found: found, spot: p };
    }
    return null;
  }
  function demoBegin() {
    demo = null;
    var plan = demoPlan();
    if (!plan) return;
    demo = { plan: plan, ops: [], timers: [], dirty: false, lastLand: lastLand,
      ui: { tool: ui.tool, country: ui.country, region: ui.region, piece: ui.piece, city: ui.city, erase: ui.erase, dispute: ui.dispute, whole: ui.whole } };
  }
  function demoShow() { mapGen++; renderPanel(); scheduleRender(); }
  function demoDo(op) { applyOp(op, false); demo.ops.push(op); demoShow(); }
  function demoOwn(list, to) {
    return { t: "own", ps: list.slice(), from: list.map(function (u) { return owner[u]; }), to: list.map(function () { return to; }), g: geomGen };
  }
  function demoLater(ms, fn) { demo.timers.push(setTimeout(function () { if (demo && tourAt >= 0) fn(); }, ms)); }
  function demoUndo() {
    for (var i = demo.ops.length - 1; i >= 0; i--) applyOp(demo.ops[i], true);
    demo.ops = [];
  }
  function demoUi(tool, c) {
    if (stroke) endStroke();
    cancelLasso();
    ui.tool = tool;
    if (tool === "paint" || tool === "draw") lastLand = tool;
    ui.country = c; ui.region = -1; ui.piece = null; ui.city = null;
    ui.erase = false; ui.dispute = false; ui.whole = false;
    demo.dirty = true;
  }
  function demoReset(keepUi) {
    if (!demo) return;
    demo.timers.forEach(clearTimeout);
    demo.timers = [];
    demoUndo();
    if (!keepUi) {
      var s = demo.ui;
      ui.tool = s.tool; ui.country = s.country; ui.region = s.region; ui.piece = s.piece; ui.city = s.city;
      ui.erase = s.erase; ui.dispute = s.dispute; ui.whole = s.whole;
      lastLand = demo.lastLand;
      demo.dirty = false;
    }
    if (ui.city && cityIndex.get(ui.city.id) !== ui.city) ui.city = null;
    if (ui.country >= 0 && !(countries[ui.country] && countries[ui.country].alive)) ui.country = -1;
    demoShow();
  }
  function demoStep(kind) {
    if (!demo) return;
    demoReset(!!kind);
    if (!kind) return;
    var p = demo.plan, c = p.c, wait = reduceMotion ? 400 : 1100;
    flyToCountry(c);
    if (kind === "look") { demo.dirty = true; return; }
    if (kind === "select") demoUi("select", c);
    else if (kind === "land") {
      demoUi("paint", c);
      p.give.forEach(function (list, i) { demoLater(wait + i * 700, function () { demoDo(demoOwn(list, c)); }); });
    } else if (kind === "found") {
      demoUi("select", c);
      demoLater(wait, function () {
        var i = countries.length;
        demoDo({ t: "country", c: i, from: null, to: { name: uniqueName(T("New country")), color: freeColor(neighbourCountries(p.found), closeCountries(p.found)) } });
        demoUi("paint", i);
        demoShow();
        demoLater(800, function () { demoDo(demoOwn(p.found, i)); });
      });
    } else if (kind === "city") {
      demoUi("city", -1);
      demoLater(wait, function () {
        var id = "u" + (++citySeq);
        demoDo({ t: "city", id: id, from: null, to: { name: T("New city"), lon: p.spot[0], lat: p.spot[1], tier: 3, cap: 0 } });
        ui.city = cityById(id);
        demoShow();
      });
    } else if (kind === "undo") {
      demoUi("paint", c);
      p.give.forEach(function (list) { demoDo(demoOwn(list, c)); });
      demoLater(wait + 500, function () { demoUndo(); demoShow(); toast(T("Undone: {what}", { what: lowerStep(T("Painting")) })); });
    }
    renderPanel();
  }
  function demoEnd() {
    if (!demo) return;
    demoReset(false);
    demo = null;
  }
  window.addEventListener("pointerdown", function (e) {
    if (demo && demo.dirty && tourAt >= 0 && !$("tour-card").contains(e.target)) demoReset(false);
  }, true);
  function showTourStep(i) {
    tourAt = Math.max(0, Math.min(TOUR.length - 1, i));
    var step = TOUR[tourAt], last = tourAt === TOUR.length - 1;
    tourHistory(step.history);
    demoStep(step.demo);
    $("tour-count").textContent = T("{n} of {total}", { n: tourAt + 1, total: TOUR.length });
    $("tour-title").textContent = T(step.title);
    $("tour-text").textContent = T(step.text);
    $("tour-back").hidden = tourAt === 0;
    $("tour-skip").hidden = last;
    $("tour-next").textContent = T(last ? "Start" : tourAt === 0 ? "Show me" : "Next");
    tourRect = "";
    var card = $("tour-card");
    card.classList.remove("is-turning");
    void card.offsetWidth;
    card.classList.add("is-turning");
    placeTour();
    tourSheetFor(step);
  }
  function openTour(i) {
    closeMenus();
    if (!$("history").hidden) showHistory(false);
    hideHint();
    tourBack = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    tourNow = null; tourT = 0;
    $("tour").hidden = false;
    demoEnd();
    demoBegin();
    showTourStep(i || 0);
    $("tour-next").focus({ preventScroll: true });
    if (!tourRaf) tourRaf = requestAnimationFrame(tourFrame);
  }
  function closeTour() {
    if (tourAt < 0) return;
    tourAt = -1;
    tourDone();
    demoEnd();
    tourHistory(null);
    $("tour").hidden = true;
    if (tourRaf) { cancelAnimationFrame(tourRaf); tourRaf = 0; }
    if (tourSheet >= 0 && sheetMode) setSheetState(tourSheet);
    tourSheet = -1;
    if (tourBack && tourBack.isConnected && tourBack.focus) tourBack.focus({ preventScroll: true });
    else canvas.focus({ preventScroll: true });
    tourBack = null;
  }
  function firstTour(delay) {
    if (tourSeen() || signedBack) return;
    setTimeout(function () {
      if (tourAt >= 0 || tourSeen() || !$("history").hidden) return;
      openTour(0);
    }, delay);
  }
  $("tour-next").addEventListener("click", function () { if (tourAt >= TOUR.length - 1) closeTour(); else showTourStep(tourAt + 1); });
  $("tour-back").addEventListener("click", function () { showTourStep(tourAt - 1); });
  $("tour-skip").addEventListener("click", closeTour);
  $("tutorial").addEventListener("click", function () { setTimeout(function () { openTour(0); }, 0); });
  window.addEventListener("keydown", function (e) {
    if (tourAt < 0) return;
    if (demo && demo.dirty && e.key !== "Escape" && !($("tour-card").contains(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey && /^(ArrowRight|ArrowLeft|Enter| |Tab|Shift)$/.test(e.key))) demoReset(false);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeTour(); return; }
    if (!$("tour-card").contains(e.target) || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); $("tour-next").click(); }
    else if (e.key === "ArrowLeft" && tourAt > 0) { e.preventDefault(); e.stopPropagation(); showTourStep(tourAt - 1); }
  }, true);

  window.__uchronia = {
    tour: function (i) { openTour(i || 0); },
    tourStep: function () { return tourAt; },
    tourDemo: function () { return demo ? { country: countries[demo.plan.c].name, ops: demo.ops.length, tool: ui.tool, selected: ui.country } : null; },
    tourBox: function () {
      var card = $("tour-card"), c = card.getBoundingClientRect(), g = tourGo, free = $("tour").classList.contains("is-free");
      if (!g || $("tour").hidden) return { card: [c.left, c.top, c.width, c.height], ring: null };
      return { card: phoneQuery.matches ? [c.left, c.top, c.width, c.height] : [g[4], g[5], card.offsetWidth, card.offsetHeight], ring: free ? null : g.slice(0, 4) };
    },
    ready: function () { var r = document.documentElement.classList; return !!feats && r.contains("uc-ready") && !r.contains("uc-intro"); },
    ui: ui, view: view,
    countries: function () { return countries; },
    names: function () { return Array.from(namesShown).concat(Array.from(besideShown.keys())); },
    owner: function () { return owner; },
    provinces: function () { return { n: nProv, name: provName, units: nUnit, unitName: unitName, unitProv: unitProv }; },
    cities: function () { return cities; },
    shownCities: function () { return cityScreen.length; },
    riverPicks: function () { var o = {}; riverPick.forEach(function (v, k) { o[k] = [v.li, Math.round(v.ckm)]; }); return o; },
    townsLoaded: function () { return !!townsLoad; },
    project: function (lon, lat) { setupFrame(); var p = projectLL(lon, lat); return p ? [p[0], p[1]] : null; },
    provinceAt: unitAt,
    lonLatAt: lonLatAt,
    applyPlan: function (plan) { var r = applyPlan(plan); return r ? { moved: r.moved, missed: r.missed, made: r.made, units: r.units.length, lost: r.lost, bare: r.bare } : null; },
    setView: function (lon, lat, zoom) { view.lon = lon; view.lat = lat; view.zoom = zoom; applyView(); render(); scheduleRender(); },
    setFlat: function (on) { setFlat(!!on); render(); },
    isFlat: function () { return flat; },
    scale: function () { return flat ? FB.k : projection.scale(); },
    localScale: localScale,
    fillOf: function (c) { return colorOf(c); },
    shownName: function (c) { return shownName(c); },
    tierOn: function (c, t) { return tierOn(c, t); },
    texture: function () { return { ready: mapTex.ready, fresh: mapTex.key === texKey(), failed: mapTex.failed }; },
    buildTexture: function () { var t0 = performance.now(); buildTexture(); return performance.now() - t0; },
    timeMoving: function () { var i = interacting; interacting = 1; var t0 = performance.now(); render(); var t = performance.now() - t0; interacting = i; return t; },
    lineArcs: function () { if (arcsDirty) { freshGroups(); rebuildArcs(); } return { prov: provArcs.length, unit: unitArcs.length }; },
    lakesDrawn: function () { return lakesDrawn; },
    timeRender: function () { var t0 = performance.now(); render(); return performance.now() - t0; },
    profile: function () {
      marks = []; render();
      var out = {}; for (var i = 1; i < marks.length; i++) out[marks[i][0]] = +(marks[i][1] - marks[i - 1][1]).toFixed(1);
      marks = null; return out;
    },
    counts: function () { return feats.map(function (F) { var n = 0; F.forEach(function (f) { f.rings.forEach(function (r) { n += r.n; }); }); return n; }); },
    makeDiff: function () { return makeDiff(); },
    labelsPending: function () { return labelQueue.size; },
    satReady: function () { return !!(sat && sat.ready()); },
    detail: function () { return { rect: detail.rect, ok: detail.ok, failed: detail.failed, off: detail.off, put: detail.put.size, cache: detail.cache.size, source: detail.source }; },
    fine: function () { return { data: fineData, on: ui.fine, units: nUnit }; },
    level: function () { setupFrame(); return levelFor(); },
    detailBorders: function () { return detailGeo ? { key: detailGeo.key, ready: detailGeo.ready, failed: detailGeo.failed } : null; },
    regionGroups: function () { return { name: groupName, provs: groupProvs }; },
    pieces: function () { return pieces.map(function (p) { var s = shapeCover(p.shape); return { id: p.id, owner: p.owner, area: s.area, units: s.units.length, points: p.shape.n }; }); },
    visibleOwner: function (lon, lat) { var u = unitOfPoint(lon, lat, true); if (u < 0) return null; var p = pieceAtLL(lon, lat); return p ? p.owner : owner[u]; },
    countryArea: function (c) { freshGroups(); return countryArea(c); },
    loadFine: loadFine,
    history: function () { return { undo: undoStack.length, redo: redoStack.length }; },
    gridLabels: function () { render(); return gridShown.slice(); },
    changesText: function () { return describeChanges(); },
    independent: function () { if (ui.piece) pieceIndependent(ui.piece); else makeIndependent(ui.region); },
    places: function () { return Array.from(places.keys()); },
    riversShown: function () { return !!rivers && ui.rivers && view.zoom > RIVERS_FROM; },
    riverDetail: function () { return !!riverDetail; },
    issues: function () { return findIssues().map(function (it) { return it.name + ": " + it.note; }); },
    riverCount: function () { return rivers ? rivers.byRank.reduce(function (n, l) { return n + (l ? l.length : 0); }, 0) : 0; },
    lineCounts: function () { freshGroups(); if (arcsDirty) rebuildArcs(); return { prov: provArcs.length, unit: unitArcs.length }; },
    validate: function (d) {
      var keep = makeDiff();
      loadDiff(d, true);
      var out = JSON.stringify(makeDiff().l || []);
      loadDiff(keep, true);
      return out;
    }
  };

  function playIntro() {
    var root = document.documentElement;
    if (root.classList.contains("uc-ready")) return false;
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var play = pal.antique && !still;
    if (play) {
      var veil = document.createElement("div");
      veil.className = "uc-veil";
      veil.setAttribute("aria-hidden", "true");
      veil.innerHTML = '<div class="uc-veil-paper"></div><div class="uc-roll"></div>';
      document.body.appendChild(veil);
      root.classList.add("uc-intro");
      setTimeout(function () { root.classList.remove("uc-intro"); veil.remove(); }, 3000);
    }
    root.classList.add("uc-ready");
    return play;
  }
  setTimeout(function () { document.documentElement.classList.add("uc-ready"); }, 20000);
  function fetchJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });
  }
  refreshPalette();
  layout();
  Promise.all([fetchJSON("data/provinces.json"), fetchJSON("data/cities.json"), LANG === "en" ? null : fetchJSON("lang/places-" + LANG + ".json").catch(function () { return null; })]).then(function (res) { PL = res[2] || {}; init(res[0], res[1]); }).catch(function (err) {
    document.documentElement.classList.add("uc-ready");
    $("load").textContent = T("The map did not load ({why}), reload to try again", { why: err.message });
    $("load").classList.add("is-failed");
    console.error(err);
  });
})();
