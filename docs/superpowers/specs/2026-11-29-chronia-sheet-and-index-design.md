# CHRONIA: the sheet below the map, and the Index

Design, 29 November 2026. Noah's decisions are marked (Noah); the rest are Claude's calls and his to change. The
visual direction is Fable's, in `2026-11-29-chronia-sheet/DESIGN-DIRECTION.md`, with mockups (`faq.html`,
`place.html`, `places.html`, `sheet.css`) and screenshots (`shots/`) beside it. Its place page and places index were
mocked before Noah dropped those pages; their parts that this design reuses are named below.

Two projects, built in this order: **1. the sheet pages**, then **2. the Index**, which is one more sheet page.

## Why

- The about note's links (Sources, Privacy, Terms, Team, FAQ, Get Premium) go to separate pages that look plain and
  feel like leaving the atlas (Noah). He wants them to feel like part of it: the map slides away and the page is
  "below" it, with a way straight back.
- Noah wants a way to browse everything on the map: an Index of its countries and settlements, reached from the
  search panel, each opening to its dates on the map, its other names, and its Wikipedia article (Noah). It also gives
  chroniaatlas.com a page of real, crawlable content (AdSense rejected the site for "low value content" on 27
  November).

## Goals

- Pressing one of those links slides the map up and off the window while the page rises from below, as if the atlas
  were one long sheet scrolled down; an up arrow brings the map back exactly as it was (Noah).
- The pages are redesigned in one shared style (Fable's direction, approved in outline by Noah).
- While a page covers the window, the map stops drawing and lets go of what it can, to keep the page fast (Noah).
- An Index lists every country (as a line of its forms, see below) and every settlement, alphabetically; pressing a
  name opens a section under it with a timeline scaled to its own existence that opens the map at a date, its other
  names in the atlas, and its Wikipedia link (Noah).

## Non-goals and anti-goals

- **No notes on any page.** The card notes stay on the cards only; no page per place and no places index (Noah, 29
  November; the place pages built on 28 November were removed). The Index shows no notes.
- No change to what the pages say, other than what the design needs (headings, the band, new interface text).
- Anti-goal: a page slower to arrive at from a search engine than today, or a map that comes back changed (another
  date, view, card, or play state).
- Anti-goal: the Index pulling empires into modern countries (the Roman Empire is not part of France).

## Constraints

- Each page keeps its own address (`/moreinfo/` for Sources, `/privacy/`, `/terms/`, `/team/`, `/faq/`,
  `/premium/`, and the new `/index/`), served as a static page that works and reads in full without the atlas:
  search engines, AdSense, and Stripe link to them, and Premium's checkout (`premium/premium.js`) runs on its own page.
- The site is static, built by `tools/build-chronia-site.mjs` on Vercel. The full data build (`build-eras.mjs`) takes
  hours and cannot run on Vercel or reliably in Claude's sandbox; anything the Index needs from the data is made by a
  separate, lighter tool from the built `data/` files, run by hand and committed.
- Pages load only same-origin scripts (each page's Content-Security-Policy); the atlas's policy allows same-origin
  fetches.
- The pages read in the atlas's 14 languages through `page-lang.js` and `lang/pages-<code>.js`; new interface text is
  translated into the 13 others. Legal pages stay English below their headings, as now.
- House style: serial comma; `|` instead of bullets or middle dots in interface text; light theme only; phones (375 px)
  to desktop; reduced motion respected.

## Approaches (chosen with Noah)

**How the pages slide (Noah chose A).**
- **A. The pages stay their own files and gain the new design (chosen).** Inside the atlas a link fetches its page and
  shows it in a sheet under the map, sliding; the address becomes the page's; the up arrow reverses. Arriving straight
  at a page's address shows the page with a band at its top standing for the map, whose arrow opens the atlas. One
  copy of each page, fast for search engines, Premium untouched. Trade-off: on a direct arrival the map above isn't
  live until the arrow is pressed.
- B. Every page is the whole atlas with its page below (rejected): seamless on direct arrival, but every page carries
  the atlas's setup, heavier for every visitor and riskier to build.

**What a country is in the Index (Noah chose 3).** In the data each state is one name over its years; "Kingdom of
Denmark" (700 to 1536), "Denmark-Norway" (1468 to 1813), and "Denmark" (1814 to today) are three. Noah pictures
Denmark as one entry, with Denmark-Norway shared by Denmark and Norway but the Kingdom of Denmark only Denmark's.
- 1. Hand-kept lines only: accurate but slow to cover the 4,397 states.
- 2. Automatic by territory: each country of today takes every earlier state that held most of its land; pulls
  empires in.
- **3. Automatic draft, kept honest by hand (chosen):** as 2, but a state joins only if the country was a real part of
  it (about 15% or more of its land), the 56 existing country tags always count, and a short add/drop list corrects
  the rest; the tool prints the borderline cases for Noah.

## Part 1: the sheet pages

### What the reader sees

- **In the atlas:** the about note's Sources, Privacy, Terms, Team, FAQ, and Get Premium (and the Index link, part 2)
  open their page in the sheet. The atlas and the page move as one sheet by one window height: 620 ms down, 480 ms up,
  `cubic-bezier(.62, .04, .2, 1)`, transform only, nothing fades (DESIGN-DIRECTION §6). Reduced motion: a 160 ms
  cross-fade. The page arrives scrolled to its top; going up starts from wherever the reader is.
- **The band** at the page's top (§2): the foot of the map (a strip of sea, the coast, the map's graduated border),
  then the walnut roller with brass end caps, which stays stuck at the top as the page scrolls. On it, CHRONIA at the
  left and the brass north-point button labelled "Back to the map" (Noah's up arrow). The sea and border scroll away.
- **Back to the map:** the north point, Escape, and the browser's Back. The atlas returns exactly as it was: date,
  view, open card, panels, and play state (paused while away, resumed if it was playing). The address returns to the
  atlas's.
- **Arriving directly** at a page's address: the same page and band, no entrance animation; the north point loads
  the atlas (`/`), with a cross-document view transition sliding the same way where the browser supports one.
- **Every link to these pages opens the sheet** in the atlas, not only the about note's: Premium and Privacy in the
  account panel, the save panel, and the sign-in note too (my call). `/comments/` and `/reports/` are left as they are.
- **Premium in the sheet** (my call): signed out, its button slides the sheet down and opens the account panel in place
  of loading `?signin=premium`; after sign-in the purchase goes on as now (Stripe's page is a full load, and its
  return to `/?premium=done` a fresh atlas).
- Links between pages (the footer, "Privacy" inside Premium's text) move within the sheet in the atlas, replacing the
  page without the map coming back; directly arrived, they are ordinary links.
- Modified clicks (a new tab, Ctrl or Cmd) and the noahdarwinlee.com copies behave as plain links.

### The design

Fable's direction applies as written for the band, the sheet, type, links, materials (brass only for what can be
pressed, ink for print, copper for dates), the transition, and the FAQ, Premium, Team, Sources, Privacy, and Terms
treatments (§2 to §7). Not used: the place page and the places index (§5), except the parts part 2 borrows: the
place's own scale (`.pl-scale`), the letters strip, and the "Find" field.

### How it works

- A sheet element in the atlas page, below the map in the stacking, filled by fetching the page's HTML and taking its
  `<main>` (the band is part of each page's markup). The page's own stylesheet and script come with it (Premium's
  `premium.css` and `premium.js`); a script is run again each time its page is shown, so its handlers bind to the new
  elements. Its title becomes the document's title while it is shown.
- Translation: the inserted page is translated as `page-lang.js` translates a page, through `lang/pages-<code>.js` in
  the reader's atlas language.
- `history.pushState` to the page's address when it opens, and back to the atlas's address when it closes; `popstate`
  slides whichever way the address says.
- **Letting the map rest (Noah):** once the sheet covers the window, the map stops drawing (no frames, no timers of
  its own), playing is paused, and the canvas and the maps the atlas can load again are let go, as the hidden-tab path
  already trims (see `visibilitychange` in `app.js`); the advertisements stay where they are. On the way back, what
  was let go is loaded again before or during the slide, so the map is drawn when it comes into view.
- The about note closes when a page opens, and is as it was on return.

## Part 2: the Index

### What the reader sees

- The search panel (top right) gets an **Index** link at its foot (Noah), which opens `/index/` in the sheet.
- The Index page: title, a lede, a "Find" field that filters as you type, and three lists, **Countries and states**,
  **Peoples and cultures** (Noah: a separate list), and **Cities and towns**, each with its letters strip (from the places index design) and its names A to Z.
- **A country's entry** is a line of forms (see "Lines" below), named by its latest form (Denmark). Every other form
  name in the line is also listed at its own letter as a reference ("Denmark-Norway, see Denmark | Norway"), so it can
  be found by any name. A state in no line is an entry of its own (the Mongol Empire).
- **A people's or culture's entry** (1,729 peoples and cultures and 27 bands in the data) is that one name, with its
  timeline, its dates, and its Wikipedia link. Peoples never join a country's line (Noah agreed).
- **A city's entry** is the city, named as the atlas names it now, with its earlier names as references
  ("Londinium, see London").
- **Pressing a name** opens a section right under it (one open at a time is my call; pressing again closes it), with:
  - **Its timeline**, scaled to its own existence (Noah), from a little before its first date to a little after its
    last, not from 3400 BC. Each form is a band on it, labelled, with gaps where it was not on the map; forms shared
    with other lines are drawn as such. Pressing anywhere on a band (or a date tick) opens the map at that date with
    that form's card open (`?y=<date>&card=<name>`, or `&city=<name>`), sliding the sheet up.
  - **Its other names in the atlas** (Noah), each with its dates: the forms of a country's line (Kingdom of Denmark,
    700 to 1536 | Denmark-Norway, 1468 to 1813 | Denmark, 1814 to today); a city's names over time.
  - **Its Wikipedia article** (Noah): for a country, the article of each form (a form whose title changes by period
    lists each, once); for a city, its English Wikipedia article through its Wikidata id
    (`https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/<Q id>`). Nothing where there is none.
- The names are in English, as the data names them (my call: the atlas's translated names could follow).
- **Edits** (my call): the map matches a link's name against the data's own name as well as the name an editor's edit
  gives it, so an Index link opens the card even after a rename.

### Lines (approach 3)

- A tool, `tools/build-index.mjs`, reads the built data (`data/eras.json`, the snapshot maps, the dated chunks, the
  modern rows, the cities) and writes the Index's data. It is run by hand after a data build and its output committed.
- **Which states of today are entries (Noah):** the modern map's 248 states, less its disputed and occupied areas
  (Crimea, the Donetsk, Luhansk, Kherson, and Zaporizhzhia oblasts, the Golan Heights, the West Bank, Gaza, Aksai Chin,
  Arunachal Pradesh, Kashmir's parts, the Siachen Glacier, the Shaksam Valley, Abyei, the Halaib and Ilemi triangles,
  Guayana Esequiba, the Southern Kurils, and any other the data marks as disputed). Their land counts toward the
  internationally recognised country (Crimea toward Ukraine) in the tests below. Breakaway states (Abkhazia, South
  Ossetia, Transnistria, Northern Cyprus, Somaliland) and dependencies (Greenland, Puerto Rico, Gibraltar, and the
  others) are ordinary entries, since the atlas draws them as states. The tool keeps the list of disputed areas and
  their recognised country in `tools/index-lines.mjs`.
- For each such country of today, a form (a state; never a people or band) joins its line when, at some date it was on the map,
  the form held at least half of the country's land (`HELD = 0.5`) **and** the country's land was at least 15% of the
  form's (`SHARE = 0.15`). Occupations and other forms shown in a ruler's colour do not count as holding. Measured on a
  grid (0.25°, as the builder's colour checks are).
- The 56 country tags (`tools/country-tags.mjs`) always count: each tag is a line, merged with the country of today
  it ends in. A tag that ends in no country of today (Rome, British India, Asante, Bornu, Bukhara, the Sikh Empire, and
  others) is an entry of its own, named by its best-known form (`NAME` in `tools/index-lines.mjs`, such as Roman Empire;
  otherwise its latest). A tag's forms may also join other lines by the rule (my call).
- `tools/index-lines.mjs` holds `ADD` (form, line) and `DROP` (form, line) pairs that override the automatic rule,
  and Noah's answers to the review go there.
- The tool prints the borderline cases (shares within a few points of either threshold) and every form joined to
  three or more lines, for Noah to check.
- A form can be in several lines (Denmark-Norway in Denmark's and Norway's); a line is never empty of its modern
  form.

### Dates on the map

- **Forms follow the data's names** (my call): a band is one name in the data. Where a name's Wikipedia title changes
  by period (571 do; Syria runs from the Roman province to the modern state), each title is listed with its years,
  and the line rule tests each such piece by its years.
- A form's existence is the set of dates it is drawn on the map, read from the built data at the data's own
  resolution: years before 1648, months to 1799, days from 1800 (the date keys' resolution), merged into spans.
- A city's existence is `since` to `until` from the city files (`until` null is "to today").

### Size and loading

- About 4,400 forms and 5,150 cities. The page's HTML carries every name and reference as plain links (crawlable);
  the details of all entries are one JSON file fetched when the first entry is opened (expected under 1.5 MB, about
  400 KB compressed). Letter blocks use `content-visibility: auto`.

## Decided after review (29 November)

Noah: disputed areas are not entries and count toward the recognised country; peoples and cultures are a separate
list. Claude's calls, marked "my call" above: forms follow the data's names, every link to these pages opens the sheet,
Premium's sign-in slides back to the account panel, tags with no country of today stand alone, and links match edited
names.

## Words on the page

- New interface text ("Back to the map", "Index", "Find", "Countries and states", "Peoples and cultures", "Cities and towns", "see", "Wikipedia",
  "Open the map in {date}", and the Index's lede) in all 14 languages.
- The privacy policy needs no change (no new data is collected).

## Tests

- `node tools/chronia-page-check.mjs` and `node tools/chronia-comments-check.mjs` still pass.
- A new Playwright check: each link opens its page in the sheet and the address changes; the up arrow, Escape, and
  Back return the map unchanged (date, view, card); a page arrived at directly reads in full and its north point opens
  the atlas; Premium's button works in the sheet and on its own page; no horizontal scroll at 375 px; reduced motion
  cross-fades; the map draws no frames while a page covers it.
- The Index: Denmark's entry has Kingdom of Denmark, Denmark-Norway, and Denmark; Norway's has Denmark-Norway but not
  the Kingdom of Denmark; France's has no Roman Empire; London's names include Londinium; a timeline press opens the
  map at that date with the card; the timeline starts near the entry's first date.

## Left to the builder

- Markup and class names, how the sheet is layered and scrolled in the atlas, and how the band's SVG is drawn.
- How the map's resources are let go and reloaded, within "draws nothing while covered, comes back as it was".
- The JSON shape of the Index's data, the tool's internals, and the grid method, within the thresholds above.
- Whether the Index's "Find" also matches a form's or city's other names (it should).
