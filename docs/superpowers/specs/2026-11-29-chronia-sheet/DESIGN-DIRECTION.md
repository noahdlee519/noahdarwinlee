# CHRONIA | the sheet below the map

Design direction for the secondary pages (FAQ, Sources, Team, Privacy, Terms, Places, a place, Premium).
Mockups: `faq.html`, `place.html`, `places.html`, all on `sheet.css` (in this folder). Class names below are the mockups'.

## 1. Concept

The atlas is a wall map, and a wall map hangs from a roller. The pages are what is printed on the same sheet below it.

So the top of every page is the foot of the map: a strip of its sea with the southern coast, the map's graduated border, and the walnut roller it hangs from, capped in brass. The way back is the one brass thing on the roller, a north point, because the map is north of here. Below the roller there is no card and no frame: the page is the paper itself, full width, printed in ink like a gazetteer.

One rule of material runs through all of it: **brass is what you can press, ink is what is printed, copper marks a date.** The current pages spend brass on rules, tags, and tabs; here it is kept for the north point, the buttons, and the two field wells, so those are found at once.

What changes from today: the boxed `.cp-sheet` card, the copper pipe, the brass tab under the title, the brass section rules, and the round brass number tags all go. What stays: every colour, both typefaces, the grain, the metals, the focus and selection treatments, the copy.

## 2. The band (`.sh-band`)

Three pieces, top to bottom. The first two scroll away; the roller stays.

| Piece | Size (desktop / phone ≤640) | Made of |
|---|---|---|
| Sea strip `.sh-sea` | 56 / 36 px | `--ch-ocean-deep` to `--ch-ocean`, `--ch-grain`, meridians every 128 px and one parallel in `--ch-grat`, an inline SVG coast in `--ch-people-fill` (#ece0c4) stroked `--ch-border`, and a 30% ink shade falling from the top (the map above casts it) |
| Graduated border `.sh-neat` | 10 px | ink and paper in 64 px steps, 1 px ink above and below, a 3 px paper line and 1 px ink line over it (box-shadow) |
| Roller `.sh-roller` | 52 / 48 px, `position: sticky; top: 0; z-index: 20` | `--ch-walnut` with grain and a turned highlight (light at 16%, dark at the foot), a 16 px brass ferrule at each end, 1 px `--ch-enamel` edges, shadow `0 6px 14px -6px rgba(42,28,18,.55)` on the paper |

On the roller:

- **CHRONIA** at the left: IM Fell English, 22 px (19 on phones), letter-spacing .2em, #fff6d4, the nameplate's lettering. It is a link to the atlas, and tells a reader arriving from a search engine where they are.
- **The up arrow** `.sh-up`: a 40 px brass disc (`--ch-metal`, `--ch-raised`, 1 px `--ch-brass-deep`; 36 px on phones) with the north point drawn in `--ch-on-brass`: a slim spearhead, its east half filled and its west half in outline, as on a compass rose. Beside it "Back to the map" in IM Fell English SC, 18 px. Centred on the roller on desktop; at the right end on phones, label first. The whole link is the target (44 px high). Hover `--ch-metal-lit`; pressed `--ch-metal-down` with `--ch-sunk`.
- Nothing else. No menu, no page links (they are in the foot).

The same north point, small (12 by 15 px, ink), goes before every link that opens the map ("See Denmark on the map in 1864"), and on the brass "Back to the map" button in the foot. One sign, one meaning.

`.sh-band` is `display: contents`, so the roller sticks for the whole page and not only inside its header. `theme-color` becomes `#4a3322` on these pages so a phone's status bar joins the roller. Under `forced-colors` the sea and border are dropped and the roller takes system colours.

Inside the atlas the band is the same element: it is the top edge of the page that rises, so it arrives directly under the timeline.

## 3. The sheet (`.sh-sheet`)

- Ground: `--bg` with `--ch-grain` over `radial-gradient(120% 60rem at 50% 0, #f5ecd5, var(--bg) 55%, #eadcba)`. No border, no shadow, no card.
- Width `min(66rem, 100%)`, side gutters `clamp(20px, 5vw, 56px)`, 56 px above the title (34 on phones), 40 px at the foot.
- A margin column of 13.5rem and a text column, 3.5rem apart (`.sh-cols`, and each note on a place page). The margin holds what you scan: the questions, the dates, the section names. Under 860 px the margin folds above the text.
- Running text never wider than 36rem (about 68 characters at 19 px).
- **The engraver's rule** `.sh-rule`: 3 px ink over 1 px ink, 2 px apart. It opens the body under a page's head; turned over (1 over 3) it closes the body above the foot. Nothing else gets a heavy rule. Groups are parted by 1 px ink, items by 1 px `--hair`.
- Foot: page links in small caps parted by `|` (Places | Sources | FAQ | Team | Premium | Privacy | Terms, the current page muted), a brass "Back to the map" button at the right, and an italic line: "CHRONIA, an atlas of the world's borders from 3400 BC to today." FAQ's link keeps .35em after it for the Q's tail.

## 4. Type

IM Fell English for everything read; IM Fell English SC for labels (true small capitals, never `text-transform: uppercase`); Old Standard TT for figures that are data (dates in the margin, counts, the price, scale labels). Fell has one weight, so the steps are in size, italic, and small capitals, and `<b>` in running text is set in small caps (names of the atlas's controls).

| Role | Face | Desktop | Phone |
|---|---|---|---|
| Page title `.sh-title` | Fell | `clamp(46px, 8.4vw, 84px)`, line-height .98, `text-wrap: balance` | 46 px |
| Lede `.sh-lede` | Fell | 23 / 1.45, max 32em | 20 |
| Group heading (index) | Fell | 38 / 1.1 | 30 |
| Question, section heading `.sh-h2` | Fell | 28 / 1.2 | 24 |
| Date in the margin `.pl-when` | Old Standard | 30 / 1.15, "from" and "to" in Fell italic 17 | 26, on one line |
| Body | Fell | 19 / 1.6 | 18 |
| Label `.sh-label`, crumb, foot links | Fell SC | 17 to 18, letter-spacing .03 to .04em, `--muted` | same |
| Margin index, small print `.sh-small` | Fell | 16 / 1.35 to 1.5, `--muted` | 17 in the index (tap rows 44 px) |
| Scale labels, counts | Old Standard | 14 to 15 | same |

Old Standard's figures are lining; Fell's own are oldstyle, so years inside running text stay oldstyle and years standing alone as data are lining. That difference is deliberate: it is how the date window on the atlas already reads.

Links: ink, 1 px underline in `--faint`, offset 3 px; `--red` on hover. In long lists (the index, the margin of questions) links carry no underline until hovered. Focus: 2 px ink outline, offset 2 px (white on the roller); fields ring in `--ch-verdigris`. Selection `--ch-brass-lt` on ink.

## 5. Page by page

**FAQ.** Title "FAQ" (Fell's Q, at 84 px, is the ornament). Margin: the fifteen questions under their three group names, sticky under the roller, scrolling on its own if the window is short. Text column: the answers, all open (they are short, and are read by search engines), a 1 px ink rule and 28 px between groups, hairlines between questions. On phones the questions come first as a plain list with 44 px rows, then the answers with the group name printed over each group's first question.

**A place.** Crumb in small caps (Places | States and peoples), the name as the title, then one italic line: "A state on the map | 14 notes, from 950 to 1999". Then **the place's own scale** `.pl-scale`, the page's one characteristic thing: the atlas's timeline cut to this place's years, an ivory well (`--ch-ivory`, `--ch-well`, 1 px `--ch-brass-deep`, 17 px high) with century ticks and labels below it, and a copper mark (the timeline cursor's copper) at every period that has a note, as wide as the period. Each mark is a link to its note; it replaces today's row of period links and shows at a glance where the notes cluster. Phones label every second century. Then the notes: date in the margin, text beside it, and under each the north point and "See Denmark on the map in 1864". Hairlines between notes. Then the small print about how notes are written, and the neighbours: "Before | Delhi Sultanate" at the left and "After | Dendi Kingdom" at the right, with drawn chevrons. A place with one note has no scale. A province's link reads "Open the atlas in 1864", as now.

**Places (the index).** Title, lede, then the three lists as one ruled row of three links, each a count in Old Standard 40 px over its name (stacked rows on phones, count at the right). Then "Find a place", an ivory well that filters the lists as you type (same-origin script; without it the field is left out). Each list: its name at 38 px with its count, then **the letters**, a strip that sticks under the roller while its list is on the page: paper ground, 1 px ink above and below, bleeding to the window's edges, the list's name in small caps at its left on desktop, 44 px high. A letter with no places is `--faint` and not a link. On phones the strip scrolls sideways (38 px per letter) and fades at its right edge to show there is more. Under it, one block per letter: the letter at 68 px in the margin with "26 places" under it (44 px beside its count on phones), and the names in columns (`columns: 4 12.5em`, column rule `--hair`; two columns on phones, 16 px). After each name, small in Old Standard `--muted`: the number of periods, or the one period it has ("Comanche the 1830s"); a line of small print at the foot says which is which. Rows are 4 px padded, about 30 px a line: 1,412 states come to roughly 12 screens on desktop and 35 on a phone, which the letters and the field make passable. Each letter block gets `content-visibility: auto; contain-intrinsic-size: auto 400px` so 2,460 links do not all lay out at once.

**Premium.** Not mocked; same sheet. Title, lede, then the purchase across the full width between an engraver's rule and a 1 px rule: "$10" in Old Standard at 72 px (56 on phones) with "paid once | for your Google account | for good" in italics beside it, and at the right the one brass button of the page (`.sh-btn`, 20 px lettering, min-height 48 px) with its status note under it. No ivory box round it: the rules carry it. The four things it gives become four ruled rows in the margin layout (name in the margin at 24 px with its line drawing, what it does in the text column), not a grid of cards. The two video frames sit side by side, each in a 1 px ink line with its caption in small caps. "Good to know" is a plain list in the text column.

**Team.** Title, lede, then the names as a ruled list in the margin layout: role in small caps in the margin, name at 30 px and the address under it at 17 px. Three rows; the page is short and should look it.

**Sources, Privacy, Terms.** Margin layout throughout: section titles, numbered as now, listed in the sticky margin (as the FAQ's questions are); in the text, each section's number hangs in Old Standard `--muted` before its 28 px heading, with hairlines between sections. The brass number tags go (brass is for pressing). "Last updated" sits under the lede in italics. The `page-lang.js` note keeps its ivory ground and loses its brass left border for a 1 px `--hair` box.

## 6. The transition

The atlas and the page are one sheet twice the window's height; the transition moves the sheet. Nothing fades, nothing scales, and nothing moves at a different speed from anything else.

- **Down (map to page):** the atlas and the page translate up together by one window height (`100dvh`), 620 ms, `cubic-bezier(.62, .04, .2, 1)`: a short gathering, a long settle, no overshoot. The band is the page's top edge, so the sea strip, the border, and the roller pass up the window directly under the timeline and the roller comes to rest at the top. The page arrives already laid out and scrolled to its top.
- **Up (page to map):** the reverse, 480 ms, same curve; going back should feel quicker than leaving. It starts from wherever the reader has scrolled to: the visible part of the page drops away and the map comes down from above. Do not scroll the page to its top first.
- **Triggers:** the north point, the foot's button, Escape, and the browser's back. Overscrolling at the top of the page does nothing (too easy to do by accident on a phone).
- **The north point** answers the press as every brass button does (pressed face, sunk shadow, no delay) before the sheet moves.
- **Arriving directly** at a page's address: no entrance animation at all. Pressing the north point there loads the atlas; if it can be shown under a cross-document view transition, use the same upward-origin slide, otherwise an ordinary load.
- **Reduced motion:** a 160 ms cross-fade in place of the slide.
- Only `transform` is animated; the map stops drawing while it is off the window.

## 7. For the builder: tokens and decisions

Reuse from `page.css` / `app.css` unchanged: `--bg`, `--paper`, `--ink`, `--muted`, `--faint`, `--hair`, `--red`, `--grain`, all `--brass-*`, `--on-brass`, `--copper*`, `--walnut`, `--enamel`, `--ivory`, `--verdigris`, `--metal`, `--metal-lit`, `--metal-down`, `--raised`, `--sunk`, `--well`, the serif and numeral stacks. From `app.css` these pages now also need `--ch-ocean`, `--ch-ocean-deep`, `--ch-grat`, `--ch-border`, `--ch-people-fill`, and the small-caps stack `--ch-sc` (and the IM Fell English SC font file, already in `/fonts/`).

New, and only these:

```css
--sh-roller: 52px;   /* 48px at max-width 640px; also the top offset of everything sticky */
--sh-sea: 56px;      /* 36px at max-width 640px */
--sh-gutter: clamp(20px, 5vw, 56px);
--sh-wide: 66rem;
--sh-margin: 13.5rem;
--sh-measure: 36rem;
```

- Breakpoints: 860 px (margin folds above text) and 640 px (phone sizes). Checked at 1280, 390 (iPhone 14), and 375: no sideways scroll.
- `html { scroll-padding-top: calc(var(--sh-roller) + 20px) }` so anchors clear the roller; on the index, `.px-letter` needs `scroll-margin-top` of the roller plus the 46 px strip.
- Sticky stack: roller `top: 0; z-index: 20`; letters `top: var(--sh-roller); z-index: 10`; the FAQ margin `top: calc(var(--sh-roller) + 24px)`.
- Spacing steps in use: 4, 8, 12, 18, 22 to 28 (inside a part), 34 (head to rule), 56 (between parts).
- No `border-radius` above 4 px anywhere; the north point is the only circle.
- Contrast: ink on paper 11.6 to 1; `--muted` on paper about 6 to 1; #fff6d4 on the roller's lightest band 6.5 to 1; `--on-brass` on brass 4.6 to 1 or better (as in `app.css`). The placeholder in the find field is `rgba(58,42,27,.62)` on ivory, 4.6 to 1.
- The mockups' SVGs (north point, small north point, chevrons, coast) are inline and drawn at one stroke weight; copy them from `build.mjs`.
- House rules kept: serial comma, `|` between items of UI text, light theme only, no outside files.
