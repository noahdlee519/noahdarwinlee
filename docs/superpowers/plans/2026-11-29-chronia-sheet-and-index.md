# CHRONIA sheet pages and Index Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The about note's pages slide up from under the map in a new shared design, and an Index of countries (as lines of their forms), peoples, and cities opens from the search panel.

**Architecture:** Each page stays a static file with its own address and gains a shared band and sheet style (`chronia/sheet.css`). In the atlas, `chronia/sheet.js` fetches a page, puts its `<main>` in a sheet under the map, slides, and keeps the address in step with `history`; it tells `app.js` when the map is covered so the map can rest. The Index's data is made by a Node tool from the built `data/` files and committed; its page renders the lists statically and loads details on demand.

**Tech Stack:** Plain JS (ES5 style, as `app.js`), CSS, Node 22 (ESM) with `topojson-client` and `d3-geo` (already in `package.json`), Playwright (installed) for checks.

**Spec:** `docs/superpowers/specs/2026-11-29-chronia-sheet-and-index-design.md`, with the visual direction in `docs/superpowers/specs/2026-11-29-chronia-sheet/DESIGN-DIRECTION.md` (mockups and `sheet.css` beside it).

## Global Constraints

- Every page keeps its address (`/moreinfo/`, `/privacy/`, `/terms/`, `/team/`, `/faq/`, `/premium/`, `/index/`) and reads in full with no script and without the atlas.
- Pages load only same-origin scripts; no CDN; light theme only.
- Serial comma everywhere; `|` instead of bullets or middle dots in interface text; British spelling in copy as now.
- New interface text is translated into all 13 other languages (`chronia/lang/<code>.js` for the atlas, `chronia/lang/pages-<code>.js` for pages). Legal pages stay English below their headings.
- Transition: transform only, 620 ms down and 480 ms up, `cubic-bezier(.62, .04, .2, 1)`; reduced motion: 160 ms cross-fade.
- Brass only for what can be pressed, ink for print, copper for dates (DESIGN-DIRECTION §1).
- Index lines: `HELD = 0.5`, `SHARE = 0.15`, 0.25° grid; disputed areas are not entries and count toward the recognised country; peoples and bands never join lines; the 56 tags always count.
- Fable (`model: "fable"`) may be asked for visual work; its direction doc is the reference.
- Commits end with the session's attribution lines; `git fetch` and rebase before every push; push after each task.
- Follow `chronia/README.md` conventions: document each change there.

## Review Focus

1. A reader opens a page, then uses the browser's Back twice: first back to the map, then back to wherever they were before the atlas, never a blank sheet or a stuck address. Pin in Task 3.
2. A page opened while the map is playing or mid-flight: playing pauses and resumes on return; a fly-to in progress finishes or is dropped cleanly, never leaving the map half-moved. Pin in Task 4.
3. A reader whose atlas language is not English opens FAQ in the sheet: it reads in their language, as the page does on its own. Pin in Task 3.
4. A page opened in the sheet twice: its script (Premium) binds once per showing; no doubled clicks or checkout requests. Pin in Task 5.
5. An Index name with characters outside A to Z (Ålborg, 'Abbasid Caliphate, Ōtomo): it files under a letter and is found by "Find" typed without accents. Pin in Task 8.

---

### Task 1: The shared sheet style and the FAQ in it

**Files:**
- Create: `chronia/sheet.css` (the band, roller, north point, sheet, type, margin layout, rules; adapted from the mockups' `sheet.css` to the tokens in `chronia/page.css`/`app.css`)
- Modify: `chronia/faq/index.html` (band markup at the top of `<body>`, FAQ in the margin layout; drop its inline `<style>`)
- Modify: `tools/build-chronia-site.mjs` (copy `sheet.css`, `sheet.js`)
- Create: `tools/chronia-sheet-check.mjs` (Playwright; takes a base URL, default `http://localhost:8123/chronia/`)

**Interfaces:**
- Produces: the band markup every page uses, exactly:
  `<header class="sh-band"><div class="sh-foot" aria-hidden="true">…svg…</div><div class="sh-roller"><a class="sh-mark" href="../">CHRONIA</a><a class="sh-up" href="../" data-sheet-up>Back to the map</a></div></header>`
  and `<main class="sh-sheet">` holding the page. `data-sheet-up` is what `sheet.js` binds.
- Produces: classes `.sh-margin` (sticky side column), `.sh-text` (reading column), `.sh-rule` (thick-over-thin), `.sh-hair`, `.sh-btn` (the brass button), `.sh-small`.

- [ ] **Step 1: Write the failing check** `faq direct` in `tools/chronia-sheet-check.mjs`: at 1280x900 and iPhone SE (375 px), `/faq/` has `.sh-band .sh-up` with `href` resolving to the atlas root, `.sh-roller` stays within 2 px of the top after scrolling 1500 px, `document.documentElement.scrollWidth <= innerWidth`, all 15 answers are in the HTML, and no console errors.
- [ ] **Step 2: Run** `node tools/chronia-sheet-check.mjs` (server: `python3 -m http.server 8123` from the repo root). Expected: FAIL, no `.sh-band`.
- [ ] **Step 3: Implement** `sheet.css` and the FAQ page per DESIGN-DIRECTION §2 to §5 (FAQ). Fable may be asked to review screenshots of the result against its mockup.
- [ ] **Step 4: Run** the check. Expected: PASS. Compare a screenshot with `docs/superpowers/specs/2026-11-29-chronia-sheet/shots/faq-desktop.jpg`.
- [ ] **Step 5: Commit and push.**

### Task 2: Team, Sources, Privacy, Terms, and Premium in the sheet style

**Files:**
- Modify: `chronia/team/index.html`, `chronia/moreinfo/index.html`, `chronia/privacy/index.html`, `chronia/terms/index.html`, `chronia/premium/index.html`, `chronia/premium/premium.css`
- Modify: `tools/chronia-sheet-check.mjs`

**Interfaces:**
- Consumes: Task 1's band and classes.
- Keeps: every id `premium/premium.js` uses (`pm-go`, `pm-note`) and every anchor id linked from elsewhere (`#premium` in terms, `#uchronia` in privacy and terms, numbered sections).

- [ ] **Step 1: Extend the check** `pages direct`: each of the five has the band, no horizontal scroll at 375 px, keeps the anchor ids above, and Premium's `#pm-go` exists with its signed-out text "Sign in on the atlas to buy".
- [ ] **Step 2: Run.** Expected: FAIL on the first page without a band.
- [ ] **Step 3: Implement** per DESIGN-DIRECTION §5 (Premium, Team, Sources, Privacy, Terms). Text unchanged.
- [ ] **Step 4: Run** the sheet check and `node tools/chronia-page-check.mjs`. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 3: The sheet in the atlas

**Files:**
- Create: `chronia/sheet.js`
- Modify: `chronia/index.html` (load `sheet.js` deferred after `app.js`; a `<div class="sh-host" id="sheet" hidden></div>` after the map)
- Modify: `chronia/page-lang.js` (expose the translation for a given root)
- Modify: `chronia/app.css` (the slide: the map layer and `#sheet` move together)
- Modify: `tools/chronia-sheet-check.mjs`

**Interfaces:**
- Produces: `window.CH_SHEET = { open(url: string, opts?: { push?: boolean }): Promise<void>, close(opts?: { push?: boolean }): Promise<void>, isOpen(): boolean }`.
- Produces: a `CustomEvent("ch-sheet", { detail: { covered: boolean } })` on `document` when the sheet finishes covering the window (`true`) and when it starts to uncover (`false`).
- Produces in `page-lang.js`: `window.CH_PAGE_TRANSLATE(root: Element, lang: string, done?: () => void)`: loads `lang/pages-<lang>.js` once if needed and translates `root` as the page's own `apply` does (units, `aria-label`, `alt`, the English-only note). The page's own load path calls it for `document.body`.
- Link capture: in the atlas, a click (no modifier keys, primary button) on any `a[href]` resolving to one of `moreinfo/ privacy/ terms/ team/ faq/ premium/ index/` under the atlas's root opens the sheet. Inside the sheet, the same links replace the page; `[data-sheet-up]` closes.
- History: `open` pushes the page's address (keeping the atlas's `?y=&v=` to restore in `history.state.atlas`); `close` goes `history.back()` when the sheet's entry was pushed by `open`, else replaces the address with the saved atlas one. `popstate` opens or closes by the address.

- [ ] **Step 1: Write the failing checks** `sheet in atlas`: from `/?y=1815&v=10,48,3`, clicking FAQ in the about note gives address `/faq/`, `#sheet` visible with the FAQ's `h1`, map layer translated by `-100%` after 700 ms; pressing `.sh-up` restores the address with `y=1815` and `v=10.00,48.00,3.00`; Escape and `page.goBack()` do the same; a second `goBack()` leaves the atlas (Review Focus 1); from `?lang=fr`, the FAQ's `h1` reads "Questions fréquentes" (Review Focus 3); with `reducedMotion: "reduce"` the change takes under 250 ms; Ctrl-click opens no sheet.
- [ ] **Step 2: Run.** Expected: FAIL, `CH_SHEET` undefined.
- [ ] **Step 3: Implement** `sheet.js` (fetch, `DOMParser`, take `main.sh-sheet` and its `.sh-band`, run the page's same-origin scripts by inserting new `<script>` elements, set `document.title`, slide) and the CSS. Close the about note on open; reopen it on close if it was open. On a page arrived at directly, the north point is a plain link to the atlas; add `@view-transition { navigation: auto; }` to `sheet.css` and `app.css` with keyframes that slide the same way, where the browser supports it.
- [ ] **Step 4: Run** the sheet check, the page check, and `node tools/chronia-comments-check.mjs http://localhost:8123/chronia/`. Expected: all PASS.
- [ ] **Step 5: Commit and push.**

### Task 4: The map rests while covered

**Files:**
- Modify: `chronia/app.js` (listen for `ch-sheet`; near `visibilitychange`, line ~1058)
- Modify: `tools/chronia-sheet-check.mjs`

**Interfaces:**
- Consumes: Task 3's `ch-sheet` event.
- Produces: `__chronia.frames(): number`, the count of frames drawn since load (for the check).
- Behaviour: on `covered: true`, stop play (remember it), cancel fly-to and inertia, stop drawing (`frame` returns early while covered), `trimData(true)` and `restBase()` as the hidden-tab path does, and stop the advertisements' refresh if any. On `covered: false`, redraw at once and resume play if it was playing.

- [ ] **Step 1: Write the failing check** `rest`: with the map playing, open FAQ; after 1 s `__chronia.frames()` does not change over the next 1 s and `__chronia.playing()` is false; close; within 1 s frames advance and `playing()` is truthy again. Start a search fly-to and open a page mid-flight; on return the view equals the fly-to's end or its start, never between (Review Focus 2).
- [ ] **Step 2: Run.** Expected: FAIL, frames keep counting.
- [ ] **Step 3: Implement** in `app.js`.
- [ ] **Step 4: Run** the sheet check and the page check. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 5: Premium in the sheet, and the other links to the pages

**Files:**
- Modify: `chronia/premium/premium.js` (when `window.CH_SHEET && CH_SHEET.isOpen()`, the signed-out button closes the sheet and opens the account panel instead of navigating to `../?signin=premium`)
- Modify: `chronia/app.js` (expose `window.CH_ACCOUNT_OPEN()` opening the account panel as `?signin=premium` does)
- Modify: `tools/chronia-sheet-check.mjs`

**Interfaces:**
- Consumes: `CH_SHEET` (Task 3).
- Produces: `window.CH_ACCOUNT_OPEN(): void`.

- [ ] **Step 1: Write the failing checks** `premium in sheet`: signed out, open Premium from the account panel's "See CHRONIA Premium" link (it opens the sheet, as do the save panel's and the sign-in note's links); press "Sign in on the atlas to buy"; the sheet closes and `#account` panel is open, with no page load (`performance.getEntriesByType("navigation").length` unchanged). Open Premium, close, open again, then click the button once: exactly one click handler runs (count `premium.js` listener calls via a counter on `window.__pmBinds`) (Review Focus 4).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `premium.js` binds to the elements of the page it is run on; on re-run it must not bind twice to the same element.
- [ ] **Step 4: Run** all checks. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 6: Words and docs for part 1

**Files:**
- Modify: `chronia/lang/<code>.js` and `chronia/lang/pages-<code>.js` (13 each): "Back to the map" and any other new text
- Modify: `chronia/README.md` (a "The sheet below the map" section; update the about note and Pages sections)

- [ ] **Step 1: Check** that every new English text in the band and pages has an entry in all 13 `pages-<code>.js` (a small node script listing missing keys; expected: none missing after the step).
- [ ] **Step 2: Add** the translations; document in the README.
- [ ] **Step 3: Run** all checks. Expected: PASS.
- [ ] **Step 4: Commit and push.** Then tell Noah part 1 is live after Vercel's deploy, with screenshots.

### Task 7: The Index's data

**Files:**
- Create: `tools/index-lines.mjs` (`DISPUTED: Record<modernName, recognisedName>`, `ADD: [form, line][]`, `DROP: [form, line][]`, `NAME: Record<tagName, entryName>`)
- Create: `tools/build-index.mjs` (writes `chronia/index/data.json` and `chronia/index/index.html`)
- Create: `tools/build-index.test.mjs` (`node --test`)

**Interfaces:**
- Consumes: `chronia/data/eras.json`, `chronia/data/eras/*.json`, `chronia/data/dated/*`, `chronia/data/modern.json`, `chronia/data/cities-dated*.json`, `chronia/tools/country-tags.mjs`, `tools/index-lines.mjs`. Formats: `chronia/README.md` ("Rows in the snapshot files", the dated and modern sections) and `app.js` (`buildSnap`, `prepCities`).
- Produces: `chronia/index/data.json` =
  `{ forms: [[name, kind /*0 state, 1 people, 2 band*/, spans /*[[from, to], …] as the atlas's ?y= strings*/, wiki /*[[fromYear, title], …]*/]], lines: [[entryName, [formIndex, …]]], cities: [[name, since, until|null, names /*[[fromYear, name], …]*/, qid|null]] }`
- Produces: exported pure functions for the test: `joinsLine({ held: number, share: number }): boolean` (`held >= 0.5 && share >= 0.15`), `mergeSpans(dates: string[], step: "year"|"month"|"day"): [string, string][]`, `letterOf(name: string): string` (first letter after folding accents and leading punctuation; non-Latin to `"#"`).
- `index.html`: the Index page in the sheet style with every entry and reference as a plain link (`<a href="#e-<id>">`), grouped by list and letter; references read "Denmark-Norway, see Denmark | Norway".
- The tool prints: borderline joins (held in 0.45–0.55 or share in 0.12–0.18) and forms in three or more lines.

- [ ] **Step 1: Write the failing tests** in `build-index.test.mjs`: `joinsLine` at (0.5, 0.15) true, (0.49, 0.9) false, (0.9, 0.14) false; `letterOf("Ålborg") === "A"`, `letterOf("'Abbasid Caliphate") === "A"`, `letterOf("Ōtomo") === "O"` (Review Focus 5); and, reading the built `data.json`: Denmark's line has "Kingdom of Denmark", "Denmark-Norway", and "Denmark"; Norway's has "Denmark-Norway" and not "Kingdom of Denmark"; France's has no "Roman Empire"; no entry is named "Crimea"; "Yamnaya culture" is a kind-1 form in no line; London's names include "Londinium"; Denmark's first span starts no earlier than AD 700.
- [ ] **Step 2: Run** `node --test tools/build-index.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `index-lines.mjs` (DISPUTED from the modern data's disputed areas and their claimants, checked by hand) and `build-index.mjs`. Run it: `node tools/build-index.mjs`.
- [ ] **Step 4: Run** the tests. Expected: PASS. Send Noah the borderline list.
- [ ] **Step 5: Commit and push** (data and page included).

### Task 8: The Index page

**Files:**
- Create: `chronia/index/index.js`, `chronia/index/index.css`
- Modify: `tools/build-index.mjs` (page template: Find field, three lists, letters strips per the places-index design, `content-visibility: auto` per letter block)
- Modify: `tools/chronia-sheet-check.mjs`

**Interfaces:**
- Consumes: `data.json` (Task 7), `CH_SHEET` (Task 3).
- Behaviour: pressing a name opens its section under it (one open at a time; pressing again closes): the timeline scaled to the entry (from 5% of its length before its first date to 5% after its last), one band per form with gaps, labelled; pressing a band at a point opens `/?y=<date>&card=<form>` (or `&city=<name>`) through `CH_SHEET.close` then navigation in the atlas, or a plain link when not in the atlas; the other names with dates; Wikipedia links (`https://en.wikipedia.org/wiki/<title>`; cities `https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/<qid>`). "Find" filters entries and references by name and other names, accent-folded.

- [ ] **Step 1: Write the failing checks** `index`: `/index/` lists Denmark, Yamnaya culture, and London under the right lists; pressing Denmark shows bands labelled Kingdom of Denmark, Denmark-Norway, Denmark and a timeline whose first label is ≥ 650; a Wikipedia link to "Denmark"; typing "alborg" in Find shows Aalborg or Ålborg if present, or typing "abbasid" shows the 'Abbasid entry; at 375 px no horizontal scroll.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Fable may be asked for the entry section's look (the place scale of DESIGN-DIRECTION §5).
- [ ] **Step 4: Run** all checks. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 9: The Index in the search panel, links after edits, words and docs

**Files:**
- Modify: `chronia/index.html` (an `<a class="ch-search-index" href="index/">Index</a>` at the foot of `#search`)
- Modify: `chronia/app.js` (`openLinked`: match `h.card` against `polityName(id)` or the data's own name `catalogue[id][0]`; `h.city` against shown, current, or data name)
- Modify: `chronia/lang/*.js`, `chronia/lang/pages-*.js`, `chronia/README.md`, `tools/build-chronia-site.mjs` (copy `index/`, add `/index/` to the sitemap)
- Modify: `tools/chronia-sheet-check.mjs`

- [ ] **Step 1: Write the failing checks**: the search panel's Index link opens the sheet at `/index/`; with a city-rename edit stubbed (`__chronia` test hook), `?y=1815&card=<data name>` still opens the card.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**; translations of "Index", "Find", "Countries and states", "Peoples and cultures", "Cities and towns", "see", "Wikipedia", "Open the map in {date}", and the lede; README section "The Index".
- [ ] **Step 4: Run** all checks and `node --test tools/build-index.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit and push**, then tell Noah, with screenshots.
