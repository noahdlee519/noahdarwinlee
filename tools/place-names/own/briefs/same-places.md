# Places whose own-language name IS the English name on the map: brief

CHRONIA (a historical atlas) has an option that shows every place under its name in its own language (München, Kraków, Milano). A first pass has already named the places whose own name differs from the English one. Your table holds the rows that pass LEFT OUT. Some were left out for doubt (a wrong Wikidata item, an unsure historical form). But most were left out because the English name on the map already IS the place's own-language name, and those need recording, so that a reader using the atlas in Japanese or German still sees "Toronto", "Santiago", or "Queensland" rather than a translation.

The table's columns: key | English name on the map | country (ISO code) | language of the country | Wikidata label in that language | native names | romanisations | the item's English label | how the item was found | historical ("historic name of X [years]") | another item nearby | Natural Earth local name.

Go through EVERY row and pick out the rows where the English name on the map is, letter for letter (diacritics and punctuation included), what the place is called in the row's language:
- places in English-speaking countries under their English names;
- places elsewhere whose own-language name is spelled exactly as the English name on the map (the label may be longer, such as "Santiago de Chile" for Santiago or "Provincia de Córdoba" for Córdoba: what counts is whether people writing in that language call the place by exactly the map's name).
- a historical row counts when the map's historical name is exactly what the place was called in its own language of that time (Batavia, Christiania, Léopoldville).

Do NOT pick: a row whose own-language name differs at all (Seville is Sevilla, Cologne is Köln; a missing or different diacritic counts as a difference), a row whose item is plainly a different place, an ancient Latin or Greek name of a place whose modern language is something else, or anything you are not sure of.

Write `/home/claude/work/own/done/<task>.json`: a JSON array of the keys (column 1, exactly) you picked. Check with a script that it parses and every key is in your input file. Run no git commands and write nothing else. Reply in two lines: how many you picked out of how many rows, and the file's path.
