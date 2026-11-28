# Map maker: a playground for Google-Maps-style worlds

Status: draft, 27 November 2026. Working name "Map maker" (the real name is Noah's to choose).

## Intent

Noah's projects page (noahdarwinlee.com/projects/) shows an imaginary world, drawn like Google Maps, in which each of his projects is a country. The worlds come from a generator in `tools/worlds/` and are drawn by the page's viewer (`projects/map.js`). Noah wants the generator on its own: a page where he can shape a world with controls and explore the result in the same viewer, "to play around with". It is a separate platform, not part of the portfolio.

Later, and not part of this design, he is interested in a converter that turns any map into this style. This design should not block that: the viewer should draw a world from in-memory data, whatever made it.

## Goals

- A page with a panel of controls down one side and the map filling the rest of the screen behind it.
- The controls set the world's settings (below). Pressing "Make it" builds the world in the browser and shows it in the viewer.
- The viewer behaves and looks as it does on the projects page: pan, zoom to 8x, the layer toggles, names, roads, close-up land, all in the Google Maps look.
- The whole state of a world (seed and every setting, including country names) lives in the page's address, so reloading or sharing the link rebuilds exactly the same world.
- It works on a computer and a phone.
- The generator is set up for ongoing tweaks and improvements (Noah, 27 November 2026): each setting is defined in one place (name, range, default, how it reaches the generator), so adding or retuning a control is a small, local change; generation runs the same in Node and in the worker, so a change can be tried and tested from the command line; a quick command makes a world from settings and writes a preview picture; and the version number in links is raised by a check that notices when the default world's data has changed.

## Non-goals (this version)

- Editing on the map: drawing coastlines, dragging borders, moving cities. (Noah did not ask for it; it can come later.)
- The map converter.
- Accounts, saving worlds on a server, or a gallery.
- Exporting files (pictures, GeoJSON). Possible later.
- Live updating while a slider moves (too slow; see Constraints).

## Anti-goals

- Changing how the projects page looks or behaves. The portfolio keeps its own copy of the generator and viewer and must stay exactly as it is.
- A different look from the projects page. The point is the Google Maps style the portfolio already has.
- A server that Noah pays for per use.

## Constraints

- Plain static site: HTML, CSS, and JavaScript files, no build step required (as with the portfolio). Hosted on Vercel like the portfolio. The domain is Noah's to pick.
- Generation time, measured on the development machine in Node for the world "Herbert" at 1600x800: the land (terrain, climate, rivers, land cover) about 8 seconds; the whole world about 29 seconds; turning it into drawable data about 5 seconds more. A browser on a laptop will likely be somewhat slower; a phone slower still.
- The generator must stay deterministic: the same settings always give the same world in the same browser engine (and in Node, which shares Chrome's). Across engines (Safari, Firefox) small differences are accepted: their math functions (`Math.sin`, `exp`, `pow`, and the like) may differ in the last digit, which can shift a coastline or border. Noah's decision, 27 November 2026: close is fine; tighten later only if it bothers him. The builder measures how different the default world is in Firefox and WebKit if those browsers are available, and reports it.
- Map size is a setting, part of the link: standard (1600x800, as the portfolio's worlds) or small (half of each side, or what the builder finds keeps a phone comfortably within time and memory). A phone starts on small; a computer on standard; a shared link always rebuilds at its own size. Noah's decision, 27 November 2026. A small world is a different world from the same seed, and that is accepted. The generator's distances scale with width already (`* width / 1600`); the builder checks that a small world still looks right (names, roads, rivers, towns not crowded or lost).
- Repository rules carried over from the portfolio: the serial comma in all copy; "|" rather than "·" or round bullets in UI text.

## Approaches considered

1. **Everything in the browser (chosen by Noah).** The generator runs in a Web Worker on the page; no server. Free to host, shareable links, works for anyone. Costs: speed depends on the visitor's device, and the few Node-specific parts of the generator need browser equivalents.
2. **A server makes the worlds.** The page sends settings to a function that runs the generator as it is. About the same speed, but a paid server held for over half a minute per world, and a cost every time anyone uses it.
3. **A local app on Noah's computer.** Quickest to build; only Noah can use it, nothing to share.

## Decisions

- Approach 1, in the browser.
- Its own GitHub repository and Vercel site, separate from `noahdlee519/noahdarwinlee`.
- The generator and viewer are copied into the new repository and adapted there. The portfolio's copies are not touched.
- Portfolio-specific features become off by default in the new repository (or are removed there): one country per project, the About island and its "you are here" dot, capitals named "[Project] City" and the real-city exceptions (New York, Chicago), the themed water and river names taken from each project, the twenty author-named worlds, the special shapes for particular projects (Braidable's braided delta, the portfolio's square island).

## The controls

Grouped in the panel, top to bottom. Each maps onto settings the generator already reads per world (`WORLDS` in `tools/worlds/world.mjs`).

- **Seed**: a word or phrase that sets the randomness, with a dice button for a new random one.
- **Layout**: one supercontinent (`pangaea`), two continents (`twins`), three (`trio`), four (`quad`), an archipelago, a crescent, a north and south pair (`northsouth`), a mountain spine (`spine`). Plus the number of large landmasses where the layout allows it (`masses`).
- **Land**: land against sea (`land`), mountains (`mountains`), coastline roughness (`roughness`), and small islands (`islands`).
- **Climate**: how far north and south the world reaches (`latTop`, `latBottom`, which decide where ice, deserts, and jungles fall), wetness (`wet`), warmth (`warm`), and polar ice (`ice`, `polar`).
- **Countries**: how many major countries and how many minor ones, and each country's name. This follows the generator's own two kinds (see `political.mjs`): major countries (today's `flagship` tier) come in order, the first largest, with weights from their rank; minor countries (today's `small` tier) get their sizes from the generator, within its band. No individual size is promised beyond that, and no country is promised an island of its own. The count of major countries is capped at what the generator's landmass-placement search handles today (it is exhaustive; the builder sets the cap from measured time, at least the seven the portfolio uses). A name left blank gets a made-up one from the generator's own name-making (`phonologyNamer` in `cultures.mjs`). Capitals, cities, towns, rivers, seas, and lakes are named by the same name-making, by each country's language.
- **Names do not shape the land.** Today the minor countries are seated by the length of their names. In the new repository the seating no longer depends on the name (it depends on the seed and the country's position in the list), so renaming a country only relabels it: the page swaps the names without rebuilding the world. (My call, 27 November 2026: renaming should be instant, and a world should not change because a word got longer.)
- **Map size**: standard or small (see Constraints). Phones start on small.
- **Make it**: builds the world with the current settings.

Slider ranges are the builder's to set, starting from the spread of values across the twenty existing worlds and widening only where the result still looks right.

## How it works

**Page.** Desktop: the controls panel on the left (about the width of the projects page's side panel), the map behind and to its right, the viewer's own buttons (zoom, layers, scale) as on the projects page. The panel can be collapsed to see the whole map. Phone: the controls in a bottom sheet like the projects page's, with the map above.

**Generating.** Pressing "Make it" sends the settings to a Web Worker that runs the generator. The worker reports progress by stage (land, rivers and climate, countries, towns and roads, names, drawing data), shown in the panel and over the map. The current world stays on screen until the new one is ready. Pressing "Make it" again while a world is building cancels that build and starts the new one.

**Node-specific parts.** File writing (`writeWorld`, `generate.mjs`, `contact.mjs`) is not used in the browser. PNG encoding (`png.mjs`, which uses Node's `zlib`) is replaced: the worker hands the land picture and tiles to the page as raw pixels (an `ImageData` or `ImageBitmap`), which the viewer's canvas already draws from.

**The viewer.** `map.js` today fetches five things by URL from `projects/worlds/`: the world file, the land picture, the finer detail, the detail chunks, and the close-up tiles. In the new repository it reads them from a world source instead: an object with methods for each (world data, picture, detail, chunk by key, tile by level, column, and row) that the worker fulfils. The projects page's `app.js` is not reused as is. The new page has its own small app script for the panel, the address, and the progress display, borrowing the viewer-facing parts (layers menu, zoom buttons, scale bar) from `app.js`.

**Close-up tiles.** The portfolio writes every close-up tile ahead of time (about 100 MB for twenty worlds). Here the worker keeps what it needs to draw tiles (the prepared land cover per tile level, `prepareCover`) and draws each tile only when the viewer asks for it (`renderCover` for that tile's area), so making a world does not include drawing tiles nobody looks at.

**The address.** Every setting is written to the page's query string as the user changes it, compactly; country names are included. Opening a link with settings builds that world on load. The link also carries a generator version number, raised whenever a change to the generator would change existing worlds. Links are guaranteed to rebuild the same world only within one generator version: old versions are not kept deployed. Opening a link from an older version builds the world with the current generator and says, in one line in the panel, that the world may look different from when the link was made. (My call, 27 November 2026: keeping every old generator deployed costs more than a playground's links are worth.) A link with no settings builds a default world (a fixed seed, not random, so the first visit is always the same pleasant world).

## Testing

- The generator's existing tests come across and keep passing.
- A determinism test: the same settings give byte-identical world data in Node and in the worker.
- Browser checks in the style of `tools/portfolio-map-check.mjs` (Playwright, Chromium): the page loads and builds the default world; changing a setting and pressing "Make it" builds a different world; the address round-trips; tiles appear when zoomed in; the phone layout's sheet works; no errors.
- Generation time in a real browser is measured and reported, on desktop and phone sizes.

## Left to the builder

- Slider ranges and steps, and the exact grouping and wording of the panel (in the site's plain style).
- The URL encoding format.
- How the copied generator is reorganised to make the portfolio-specific features optional, as long as the defaults are off and tests cover both.
- Visual details of the progress display.
