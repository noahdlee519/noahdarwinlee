# What CHRONIA shows at each scale

A registry of what appears on the map, and from which scale, as it stood on 20 December 2026. It was written after a reader's notes of 15 December 2026 (names crowd Europe when zoomed out, and words move as the map zooms and drags) and Noah's answer to them: "Make a comprehensive registry of what is appearing and not appearing at different scales."

The first table is read from `app.js`, and the second is counted from the page itself. When a threshold changes in `app.js`, change it here too.

## How the scale is counted

Everything on the map is decided by the **scale**, `S` in `app.js` (`localScale()`): the globe's radius on the screen in pixels, or the flat map's equal of it. It is the window's base radius times the zoom, and the zoom runs from 0.6 to 80.

- On a 1440 by 900 window the base radius is 345 px, so a zoom of 1 is a scale of 345, and a zoom of 4 a scale of 1,378.
- On a phone 390 px wide the base radius is about 170 px, so the same zoom number shows about half as much. The thresholds below are scales, not zooms.
- One pixel is 6,371 km ÷ `S`: 18.5 km at a scale of 345, 4.6 km at 1,378, and 0.23 km at the closest zoom on a laptop.

The "zoom" column below is for the 1440 by 900 window.

## What appears from which scale

| What | Shown | Scale `S` | Zoom | km a pixel | In `app.js` |
| --- | --- | --- | --- | --- | --- |
| States' names | where the name is at least 7.5 px tall in its state (it then stays down to 7% less); never larger than 26 px | any | any | any | `layoutPolities` |
| Peoples' names | where at least 8.5 px tall; never larger than 15 px | any | any | any | `layoutPolities` |
| A small state's name set in the sea beside it | the state under 64 px across and its name not fitting inside | from 600 | 1.7 | 10.6 | `layoutPolities` |
| Oceans' names | | 160 to 3,000 | to 8.7 | from 2.1 | `seaShown`, tier 1 |
| Seas' names | | 480 to 9,000 | 1.4 to 26 | 13.3 to 0.7 | `seaShown`, tier 2 |
| Gulfs', straits', and small seas' names | | 1,400 to 14,000 | 4.1 to 41 | 4.6 to 0.46 | `seaShown`, tier 3 |
| Capitals, with their names | every state's, all at once (on the dated maps and today's) | from 230 | 0.67 | 27.7 | `capitalList` |
| Large cities (the 68 largest of the date, and from 1998 the world cities ranked Beta− or above) | a solid dot, the name in capitals | from 330 | 0.96 | 19.3 | `cityTier` 1 |
| Towns, second rank (to the 294th largest) | an open ring | from 480 | 1.4 | 13.3 | `cityTier` 2 |
| Towns, third rank (to the 500th largest) | an open ring | from 800 | 2.3 | 8.0 | `cityTier` 3 |
| Towns, fourth rank (the rest of the dated cities, up to about 1,900, and about 2,860 smaller places loaded then) | an open ring | from 1,400 | 4.1 | 4.6 | `cityTier` 4, `loadMinorCities` |
| Marks 15% larger | | from 900 | 2.6 | 7.1 | `markSize` |
| Rivers | the largest four ranks, fading in to 960 | from 520 | 1.5 | 12.3 | `RIVERS_FROM`, `riverRank` |
| Rivers, fifth rank | | from 800 | 2.3 | 8.0 | `riverRank` |
| Rivers, sixth rank | | from 1,300 | 3.8 | 4.9 | `riverRank` |
| Rivers' names | the two largest ranks from 784, four from 1,100, all six from 2,000 | from 784 | 2.3 | 8.1 | `riverLabelRank` |
| Lakes | a lake at least 6 px across | any | any | any | `LAKE_PX` |
| Lakes' names | a lake at least 18 px across | from 650 | 1.9 | 9.8 | `LAKE_LABEL_S` |
| Marshes | a marsh at least 8 px across | any | any | any | `MARSH_PX` |
| First-level divisions' lines (from the year 1700) | | from 620 | 1.8 | 10.3 | `DIV_FROM` |
| First-level divisions' names | a division at least 7 px across | from 1,250 | 3.6 | 5.1 | `DIV_NAMES_FROM` |
| Fine borders and coasts in place of the rough ones | once the map has come to rest (from 2,600 while it moves too) | from 900 | 2.6 | 7.1 | `useLevel` |
| Ripples along the coasts | two lines below 250, three below 450, four from there; one while the map moves | any | any | any | `drawWaterLines` |
| Islands | those at least 1.6 px across | any | any | any | README, "Islands" |
| Borders' weight | grows from 1.15 px to 1.7 px | 700 to 4,000 | 2 to 11.6 | 9.1 to 1.6 | README, "Lines" |

A layer turned off in Settings is not drawn at any scale.

## What was counted on the page

Names and marks drawn in a 1440 by 900 window centred on 10° E, 48° N (Europe) and on 90° W, 40° N (North America), with every layer at its first setting. A name that would lie over another is not drawn, so these are what a reader sees, not what the data holds.

**Europe, July 1750**

| Zoom | Scale | km a pixel | States' names | Peoples' names | Capitals | Large cities | Towns |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.6 | 207 | 30.8 | 3 | 1 | 0 | 0 | 0 |
| 1 | 345 | 18.5 | 12 | 13 | 51 | 7 | 0 |
| 1.5 | 517 | 12.3 | 20 | 10 | 67 | 14 | 34 |
| 2 | 689 | 9.2 | 43 | 7 | 61 | 11 | 41 |
| 3 | 1,034 | 6.2 | 27 | 4 | 42 | 7 | 79 |
| 4 | 1,378 | 4.6 | 24 | 1 | 40 | 7 | 97 |
| 6 | 2,067 | 3.1 | 23 | 1 | 38 | 6 | 226 |
| 8 | 2,756 | 2.3 | 17 | 0 | 35 | 7 | 218 |
| 12 | 4,134 | 1.5 | 12 | 0 | 26 | 6 | 177 |
| 16 | 5,512 | 1.2 | 11 | 0 | 21 | 2 | 135 |
| 24 | 8,268 | 0.77 | 17 | 0 | 8 | 2 | 60 |
| 40 | 13,780 | 0.46 | 12 | 0 | 4 | 0 | 20 |
| 80 | 27,560 | 0.23 | 3 | 0 | 2 | 0 | 8 |

**Europe, July 2000**

| Zoom | Scale | States' names | Capitals | Large cities | Towns | Divisions' names |
| --- | --- | --- | --- | --- | --- | --- |
| 0.6 | 207 | 16 | 0 | 0 | 0 | 0 |
| 1 | 345 | 17 | 82 | 5 | 0 | 0 |
| 1.5 | 517 | 30 | 85 | 9 | 19 | 0 |
| 2 | 689 | 44 | 89 | 12 | 23 | 0 |
| 3 | 1,034 | 36 | 61 | 6 | 39 | 0 |
| 4 | 1,378 | 33 | 53 | 8 | 33 | 8 |
| 6 | 2,067 | 24 | 37 | 9 | 307 | 2 |
| 8 | 2,756 | 24 | 33 | 9 | 314 | 5 |
| 12 | 4,134 | 15 | 19 | 7 | 288 | 7 |
| 16 | 5,512 | 14 | 11 | 6 | 230 | 9 |
| 24 | 8,268 | 4 | 7 | 4 | 101 | 14 |
| 40 | 13,780 | 2 | 2 | 2 | 40 | 10 |
| 80 | 27,560 | 0 | 0 | 2 | 13 | 1 |

**North America, July 1750**

| Zoom | Scale | States' names | Peoples' names | Capitals | Large cities | Towns |
| --- | --- | --- | --- | --- | --- | --- |
| 0.6 | 207 | 2 | 2 | 0 | 0 | 0 |
| 1 | 345 | 6 | 9 | 25 | 1 | 0 |
| 1.5 | 517 | 8 | 13 | 28 | 3 | 8 |
| 2 | 689 | 27 | 22 | 22 | 1 | 8 |
| 3 | 1,034 | 16 | 45 | 19 | 0 | 3 |
| 4 | 1,378 | 16 | 60 | 19 | 0 | 0 |
| 6 | 2,067 | 13 | 59 | 15 | 0 | 30 |
| 8 | 2,756 | 9 | 45 | 12 | 0 | 25 |
| 12 | 4,134 | 3 | 27 | 0 | 0 | 9 |
| 16 | 5,512 | 0 | 19 | 0 | 0 | 4 |
| 24 | 8,268 | 0 | 9 | 0 | 0 | 3 |
| 40 | 13,780 | 0 | 3 | 0 | 0 | 1 |
| 80 | 27,560 | 0 | 2 | 0 | 0 | 0 |

## What the counts show

- **The crowding is the capitals.** At a zoom of 1 the map of 1750 names 12 states and 51 capitals, and the map of 2000 names 17 states and 82 capitals: every state's capital comes in at once at a scale of 230, whatever the state's size, while the cities and towns come in by rank. Over the Holy Roman Empire and Italy that is a capital's name every few pixels.
- **The towns arrive in one step.** Between a zoom of 4 and 6 the towns go from 97 to 226 in 1750, and from 33 to 307 in 2000, when the fourth rank and the smaller places come in together at a scale of 1,400.
- **Far in, little is left.** From a zoom of 24 a view holds a few capitals and towns, and at the closest zoom the map of 2000 shows no state's name at all.

## What moves and what holds as the map moves

- **States' and peoples' names are laid out on the ground**, in longitude and latitude, so a drag or a turn moves a name with its land. A name keeps its spot, form, and size while any letter of it is on the screen.
- **A zoom can change a name's form.** Each state has several forms (one line or more, straight or along a curve, at one of several spots), and the form with the largest size wins. While the map moves, the form shown is kept unless another would be more than 25% larger; once it stops, the forms are ranked again with the one shown counted 12% larger. This is most likely the movement the reader saw: a name jumping to a better spot when a zoom ends.
- **Names fade in and out** over 150 ms as they pass the size at which they show.
- **Cities' names are placed beside their marks** on whichever side is free, after the states' names. A city's name can change sides when a neighbour comes in.
- **During a zoom** (since 20 December 2026) the last layout is carried, scaled with the map, while the zoom stays within 30% of the one it was made at, and for 250 ms at most. Until then every frame of a zoom laid the names out afresh.

## Changes this registry suggests (none made yet)

1. **Rank the capitals.** Below a scale of 480, show a capital only if its state's name is showing or its city is one of the large ones; the rest come in with the towns of their rank.
2. **Bring the fourth rank of towns in by halves:** the larger half at 1,400 and the smaller places at about 2,000.
3. **Hold a name's form through a zoom's end** unless the new form is at least 25% larger, as while moving, so a name moves less often once the map rests.
4. **Something to read far in:** below a pixel of 1 km, show the first-level division's name, or the state's name along the screen's edge, so a close view is never without one.
