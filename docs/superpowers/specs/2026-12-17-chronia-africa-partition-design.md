# CHRONIA: the partition of Africa, 1880 to 1914

Noah, 16 December 2026: "the transition between 1885 and 1886 in africa needs to be smoother and more accurate. do you see what I'm getting at?" On 17 December he approved the reading and the plan below ("yes, you have great ideas that I would like you to build out"), and settled the one open question: "a colony claimed but did not yet control should show the claim as well (for example hatched)".

## What is wrong now (measured 16 December 2026)

On a one-degree grid over Africa (2,521 points that some polity holds at some date; `/home/claude/work/seam/seam.mjs`):

| Between | Points that change holder |
| --- | --- |
| 1 January 1885 and 1 July 1885 | 1,255 |
| 1 July 1885 and 31 December 1885 | 0 |
| 31 December 1885 and 1 January 1886 | 72 (most in Arabia, at the grid's edge) |
| 1 January 1886 and 1 July 1887 | 12 |

Half the continent changes on one day, 26 February 1885, the day of the Berlin Conference's General Act. Before it the map is the regional tables (West Africa, the Guinea coast, East and Central Africa, Southern Africa and Madagascar, the Horn: zones of today's units with a dated owner each). From it the map is the rows of 1 January 1886 (CShapes' colonies at their full extent on paper), which `africa1885` lays over 1885, with Africa's own states and peoples kept only on the land those rows leave blank.

So:

- Colonies arrive whole. The Congo Free State holds the Luba, the Kuba, the Mongo, the Tetela, and Msiri's Yeke Kingdom from 1885 (Msiri ruled to 1891). German East Africa, Kamerun, and South West Africa hold their interiors at once. Mozambique holds the Gaza Empire (which fell in 1895), and Angola the Ovimbundu kingdoms (Bailundo fell in 1902).
- African states change for no reason. Bornu and Agadez become Sokoto's (Bornu was independent until Rabih took it in 1893). The Lozi Kingdom becomes "Lozi" and "Barotse", the Bemba Kingdom "Yeke", Portuguese Angola "Angola".
- The Sudan jumps: 161 grid points pass from Egypt to the Mahdist State in one step, though the Mahdists advanced from 1881 to 1885.
- The Orange Free State is missing from 26 February to 31 December 1885.

## What the map should do

1. **A state lasts to its real end.** Each zone of the regional tables keeps its African state or people until the date a colonial power took control of it: conquest, occupation, a post or a garrison that governed, or a protectorate that was enforced. The tables' timelines run on past 1885 to those dates, to 1920 at the latest (Darfur 1916, the Dervish state 1920).
2. **A claim is drawn as a claim.** From the date a power claimed a zone (a protectorate proclaimed, a treaty with the ruler, a charter, a recognition by the other powers, a boundary agreement that put it in the power's sphere) until the date it took control, the zone is still the African state's or people's, drawn in its own colour and name, with hatching in the claimant colony's colour, and its card says who claims it and since when. A zone with a claim and no state of its own in the sources is the people's, hatched the same way.
3. **A colony grows zone by zone.** A colony's plain land on any date is the land it controlled: its shape in CShapes less the zones it had only claimed. No day changes more of Africa than the events of that day explain. There is no change on 26 February 1885 or on 1 January 1886 that is not an event of that day.
4. **One name for one polity** on both sides of 1886 (the Lozi Kingdom, the Bemba, Bornu, Angola), by the mechanism the README calls "The same states on both sides of 1886".
5. **The Mahdist State grows by its campaigns** (Aba Island 1881, El Obeid January 1883, Darfur and Bahr al-Ghazal 1884, Berber May 1884, Khartoum 26 January 1885, Kassala and the rest in 1885), and Egypt's Sudan shrinks with it. Equatoria stays Egypt's under Emin to 1889.
6. **The Orange Free State** is on the map through 1885.

## Decisions

- **Claim and control are two dates per zone and power.** Control ends the claim. Where a claim passed from one power to another by agreement (Heligoland–Zanzibar 1890, the Anglo-Portuguese treaty of 1891), the hatching changes colour on that day.
- **Protectorates that left the ruler in place** (Buganda 1894, Barotseland, Zanzibar 1890, Swaziland, Basutoland, the Tswana chiefdoms, the Sokoto emirates after 1903) follow what the map already does for them from 1886: where CShapes draws a named protectorate, it stays; where CShapes draws the colony over it, the zone becomes the colony's plain land on the day the protectorate was enforced. No new status for indirect rule.
- **Ethiopia under the Treaty of Wuchale** (Italy's claim of a protectorate, 1889 to 1896) is a claim of the kind the rule describes, and would hatch the whole empire in Italy's colour for seven years. This is left out unless Noah asks for it: the hatching is for land a colony went on to take, and a hatched Ethiopia would read as a partition that did not happen. The same holds for Morocco and Liberia.
- **Dates come from the agents' knowledge**, not looked up one by one, as in the earlier packs (medium confidence in the ledger). After the tables are drafted, the coordinator checks the thirty or so dates that move the most land against the web and corrects them.
- **Scope:** the five regional tables' land. The Sahara north of the tables (Algeria's south, the Fezzan, Mauritania north of the river) and the land the tables do not reach (South Sudan, the Central African Republic, southern Cameroon, Equatorial Guinea) keep what the map has now, unless the mechanism makes it cheap to give them claims by whole colony. Named as a known gap.
- **Before 1880 nothing changes**, and from the last control date (1920 at most) the map is CShapes' as now.

## Pieces of work

1. **The mechanism** (builder): timelines past 1885; a claim on a row; the tables laid over the rows from 1886 until a zone's control date, after which the zone is the colony's own shape with no inner line; `africa1885` and the carry of 6 December reduced to the land the tables do not reach; a fast build of a box across 1880 to 1914 to test with; the data contract for claims (dated rows and rows from 1886); a measure and a test of the share of the grid that changes each day.
2. **The dates**, one agent per table (West Africa, the Guinea coast, East and Central Africa, Southern Africa and Madagascar, the Horn with Egypt's Sudan): claim and control dates per zone, with the event named in a comment, and the table's own test extended.
3. **The page**: hatching in the claimant's colour, the card's line, the key, and the 13 language tables. Checked in a browser before it is pushed.
4. **The build and the checks**: the full data build, the measure from 1880 to 1914 (every day that changes more than 2% of the grid named with its event), the existing regional tests, a world comparison of old against new outside Africa, and the docs (README, LEDGER, MAPMAKING, the project doc).

## Not doing

- New shapes for the colonies' final borders (CShapes' stand).
- First-level divisions of the colonies.
- The towns of colonial Africa.
