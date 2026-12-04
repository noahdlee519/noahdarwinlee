# CHRONIA: colonial North America, fleshed out

Noah, 4 December 2026: "North American colonial history could be fleshed out. When did cities rise and fall, making sure borders are complete and accurate when they can be, marking incremental growth, where and what the native american tribes were. And making sure that era's changes arent sudden or abrupt compared to before it and after it." He approved the four pieces and their order below ("yes, run this all").

## The aim

North America north of Mexico, from first contact to independence (1492 to 1783, with the joins watched from 1445 to 1830), reads as one continuous story: towns appear when they were founded and fade when they declined; colonies grow outward step by step; the Native nations are named and placed where they were, and move when they moved; and no year changes a large part of the continent at once unless history did.

## What the map did on 4 December 2026 (measured)

- **Towns:** 23 towns north of Mexico first appear between 1500 and 1783. Jamestown, St. Augustine, Santa Fe, Plymouth, Williamsburg, Savannah, and Louisbourg are missing; Newport, Providence, and Salem appear in 1780.
- **Colonies:** each British colony runs from the coast to the Appalachian divide from its founding year (Noah's convention of 29 October 2026). New France grows in steps.
- **Native nations:** about 60 in the frame, standing still (the Erie in 1763), with different names in different periods (Anishinabewaki, then "Obiwa"; Nʉmʉnʉʉ, then Comanche), and present-day confederations in 1496.
- **Joins:** from 1514 to 1515, 64% of a grid across the continent changes name or holder (the peoples' source map changes); from 1821 to 1822, 49% (Mexico's independence, which is real, and the North-Western Territory appearing over the peoples); Greenland is the Kalmar Union's from 1496 to 1563.

## The four pieces

1. **Joins and names.** One name for each nation throughout: the name English-language histories of the nation use today (Ojibwe, Navajo, Menominee, Comanche, Lenape, Wendat), not the spelling of whichever source map covers the year. No year from 1445 to 1830 changes more than a few per cent of the frame unless a dated event does it; a change of source is not an event. Greenland follows the same rule.
2. **Towns.** Founding years for the colonial towns the map has too late, the towns it lacks (with rough populations, so they rank as small towns and show when zoomed in), the towns that ended (Roanoke, Santa Elena, Jamestown, St. Mary's City, Louisbourg, Port-Royal), Native towns with dates where they are known (Hochelaga, Stadacona, Werowocomoco, Onondaga, Chota, the Pueblos), and names by date (Fort Orange, Beverwijck, Albany; Charles Town, Charleston; Ville-Marie, Montreal).
3. **Colony growth.** A colony holds the land its settlers had reached, by decade: today's counties stand in for the settled land, each with the year settlement reached it, inside the colony's bounds of the time. The divide and the Proclamation Line stay the outer limit; a colony reaches them only where and when its settlers did. This replaces "coast to divide from the founding" in the convention of 29 October; the rest of that convention stands.
4. **Native nations.** A dated table for the nations east of the Mississippi and in the Southwest and southern Plains: where each lived by period, its moves, dispersals, and arrivals (the Wendat's dispersal in 1649, the Erie's in 1656, the Tuscarora's move north from 1713, the Shawnee and Lenape in the Ohio country, the Seminole in Florida, the Comanche on the southern Plains from about 1706, the Lakota's move west). The table re-dates and renames the sources' shapes where they have one, and draws by hand only where they have none. Elsewhere the sources' peoples stay, under the one name.

## How it is made

- Towns: `tools/city-tables.mjs` and the cities' own builder (two seconds). Shipped first, on its own.
- Colony growth: `tools/na-colonies.mjs`, with the counties' years in a table beside it; Natural Earth's counties (public domain) are the building blocks.
- Nations and joins: a table beside the builder, read by the peoples' steps of `tools/build-eras.mjs`.
- Pieces 1, 3, and 4 need the full data build (about five hours with the peoples' carrying step), run once at the end from the pinned sources, after the tables are checked on previews limited to North America.
- Dates come from the histories as the agents writing the tables know them, and are marked medium confidence in the ledger, as the tables of 1445 to 1648 were. Lines drawn on counties or by hand are dotted (precision 1).

## Checks

- A year-by-year measure of how much of a grid across North America changes holder or name, 1445 to 1830: every year above 3% must name its event.
- The towns: a list of the towns shown in 1620, 1650, 1700, 1750, and 1775, read against the histories.
- Each colony's area by decade never shrinks except by a dated loss, and never passes its 1763 extent.
- The nations: each named nation's years and places read against the table; no nation after its end; one name per nation.
- The existing checks (`chronia-page-check`, the builder's tests) stay green.

## Not in this piece

Mexico and the Caribbean, the United States after 1784, and the peoples of the far north and the Pacific coast beyond the one-name rule.
