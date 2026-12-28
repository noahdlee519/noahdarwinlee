# Election wikibox editor

Makes a Wikipedia-style infobox for a United States presidential election, for alternate history. Fill in the candidates, click states on the map to assign them, and download the result as a PNG. Lives at https://noahdarwinlee.com/wikibox/ and is linked from the miscellaneous page. Plain HTML, CSS, and JavaScript; no build step to run it.

    python3 -m http.server 8741   # from the top of this repo

then open http://localhost:8741/wikibox/

It is not affiliated with Wikipedia, and what it makes is fiction.

## What is counted for you

Electoral votes, states carried, the bold on the leading figure in each row, the "Elected President" line, and the map caption all come from the map. Maine and Nebraska can split by district, and faithless electors can be added by state.

## Where things come from

| What | Source |
| --- | --- |
| Infobox layout | The computed styles of the infobox on [2024 United States presidential election](https://en.wikipedia.org/wiki/2024_United_States_presidential_election), read in a browser in December 2026 (Vector 2022 skin, standard text size) |
| Map layout | Wikipedia's `ElectoralCollege2024.svg`: its size (1020 by 593), the spot where each state's number sits, the leader lines, the inset frames, the legend, and the colors `#F07763` and `#698DC5` |
| State shapes | [us-atlas](https://github.com/topojson/us-atlas) `states-albers-10m.json`, fitted to that layout by `build-states.mjs`. The outlines are not Wikipedia's, so borders differ slightly. Alaska differs most, so its number sits in the middle of this outline and not at Wikipedia's spot |
| Map lettering | Noto Sans Bold, which is what Wikipedia's rendered map images use. Kept in `mapfont.js` as a data URI so the exported PNG carries it. SIL Open Font License 1.1 (`vendor/OFL-noto-sans.txt`) |
| Electoral votes, 2010s and 2020s | The 2010 and 2020 census apportionments |
| Electoral votes, 2030s | Estimates. Default: the American Redistricting Project forecast of 17 December 2026. Also the median of three January 2026 forecasts as reported by Decision Desk HQ, and Jonathan Cervas's January 2026 forecast. Any state can be edited by hand |
| PNG export | Drawn in the browser by `renderPng` in `app.js`: the box's own markup and the `wbCss` style block in `index.html`, placed in an SVG and painted to a canvas at twice Wikipedia's size. Any style the box needs has to live in that block, or the picture will not have it |

## Saved work

The box in progress is kept in the browser's localStorage under `wikibox-editor-v1`, photos included. Nothing is sent anywhere. "Save project" downloads the same data as a `.json` file, and "Open project" reads one back.

## Footnote markers

With the box in the Election section ticked, turnout gets `[1]` and each popular vote and percentage gets `[2]`, as on Wikipedia. They are only markers: the infobox has no notes for them to point to. Typing a marker in brackets after a value, such as `312[a]`, sets one by hand.

## Rebuilding the map shapes

    node wikibox/build-states.mjs path/to/us-atlas/states-albers-10m.json

writes `map-states.json`. The positions it copies from Wikipedia's map are at the top of the script.
