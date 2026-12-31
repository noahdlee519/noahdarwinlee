# World Heritage map

Every UNESCO World Heritage site on one map, with photos, descriptions, filters, and sorting. Lives at https://noahdarwinlee.com/worldheritage/ and is linked from the miscellaneous page. The old address, /world-heritage/, forwards here. Plain HTML, CSS, and JavaScript; no build step to run it.

    python3 -m http.server 8741   # from the top of this repo

then open http://localhost:8741/worldheritage/

## Where things come from

| What | Source |
| --- | --- |
| Names, descriptions, coordinates, criteria, danger list | [UNESCO open data, whc001](https://data.unesco.org/explore/dataset/whc001/), CC BY-SA 4.0 |
| Photos | Wikimedia Commons, matched by World Heritage ID through Wikidata, plus photos in each site's Wikipedia article. Loaded from Wikimedia; credit and licence under each photo |
| Year built | Read from UNESCO's text. `build/source/dates-with-quotes.tsv` has the words each date rests on |
| Continents | By country, with overseas territories, Asian Russia, and Istanbul placed by location |
| Locations | UNESCO's list of each site's component parts. A site with several is drawn at every one, joined by the shortest set of lines; the lines don't trace real routes |
| Numbered bubbles | Drawn in the browser wherever marks crowd at the current zoom. The number is how many sites have a location there, so a site with several locations can count in more than one bubble. The rim shows the share of cultural and natural sites. The timeline (the clock button) draws every mark on its own |
| Borders | Natural Earth 1:50m |
| Satellite photo | [EOxCloudless](https://cloudless.eox.at) 2016 by EOX, CC BY 4.0, loaded from EOX's tile server only when Satellite is on. No key needed. Its detail is 10 m, so zooming stops at about street-block size. The later years are for non-commercial use only |

UNESCO's own photos aren't used: its server refuses them to other websites. Each site links to its gallery there.

## My list

"Been here" and "Want to go" are stored in the browser's localStorage under `wh-list`. Nothing is sent anywhere. "Closest to me" uses the browser's location prompt; the position is never stored or put in the address.

## Fonts

Akkurat is a commercial font. The page uses the copy installed on the visitor's computer and falls back to Sora. To show Akkurat to everyone, buy a web licence from Lineto and add the files to the `@font-face` rules in `style.css`.

## Refreshing the data

`build/photos.mjs` collects photos (slow: Wikimedia allows about 10 requests a minute) and `build/build-data.py` writes `data/sites.json`. Both read a folder of downloaded source files; see the top of each script.
