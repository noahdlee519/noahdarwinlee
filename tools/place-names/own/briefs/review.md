# Own-language names: the review pass

CHRONIA is a historical atlas (chroniaatlas.com) with an option that shows every state, city, and first-level division under its name in its OWN language instead of in English: Deutsches Reich, München, Moskva, Tōkyō. A first pass proposed the names in your sheet. You are the second reader. You change nothing in any git repository and write two files only.

## Your sheet

Tab-separated, sorted by language: key | language | English name on the map | years shown (for states, first..last year on the map; for cities, the years the map shows the place under that English name; negative = BC; blank for divisions) | proposed own-language name | confidence (states only). The key's first part tells the kind: `pol` a state, `q` or `city` a city, `div` a first-level division.

## The rules the names should follow

1. A state is named in the principal language of its court and administration in its time, in the form that language's historians use today, in the same style as the English name (short for short, formal for formal). A colony takes the ruling power's language.
2. A city or division is named in the most widely spoken language of the country it lies in today. A row that is an older name of a city (Constantinople, Peking, Saigon) takes the name used by those who held the city in those years.
3. Latin-alphabet languages are written as they are, diacritics and all. Other scripts are romanised plainly: pinyin without tone marks (Tang Chao, Beijing); Hepburn with macrons (Tōkyō); Korean Revised Romanization; BGN/PCGN for Cyrillic without soft-sign apostrophes (Moskva, Nizhniy Novgorod; Ukrainian by the 2010 national system: Kyiv, Lviv); ELOT 743 for Greek without accents (Athina); Arabic simplified with no special signs, the article written "Al-" at the start of a name and "al-" inside it, assimilated before sun letters (Ar-Riyad, Ad-Dar al-Bayda, Al-Khilafa al-Abbasiyya), ta marbuta as -a, nisba as -iyya; Persian as Iranians romanise it (Esfahan, Tehran); Indic plain with no diacritics.
4. Only attested names. When in doubt, the name is left out: a wrong name is much worse than a missing one.

## What to look for

- **Anachronism.** A name in a language the place did not have in the years shown: an Arabic name for a city the map shows only in Punic, Roman, or Hellenistic centuries (Carthage as Qartaj at 300 BC; Seleucia as Salukiyya), a Turkish name for a Byzantine-era city, a Spanish name for a pre-Columbian one, a modern national language for a Roman town that the map shows only in antiquity (an ancient town shown to AD 500 should not carry a modern Greek, Italian, or Arabic name unless that is simply the continuing name). For such rows: give the period's own name if you are sure of it (Latin for Roman towns: but if that is identical to the English name, drop the row instead), otherwise drop the row.
- **Inconsistency across the sheet.** The same word written two ways (Chao against no suffix for Chinese dynasties: use "Chao" where the English says "dynasty", the bare name where it does not, and "Da" forms only where the English says "Great" or "Empire"; "Al-Kuwait" against "Al-Kuwayt": use the plain system in rule 3 throughout; "Signoria di" against "Signoria de"), capitalisation of articles, hyphens.
- **Plain errors.** A wrong reading, a misspelling, a name that belongs to a different place or state, a word-for-word translation that the language's historians do not use, a name that is not in the stated language.
- **Style.** A formal name where the English is short, or the reverse; a division given with "Province of" when the English has none.
- **Surprise.** A name so far from what a reader would recognise that it needs to be the standard form to be kept (the Mughal Empire as "Gurkaniyan" is defensible; keep such a name only if it is what that language's historians mostly write, otherwise prefer the more usual form or drop).

Leave alone everything that is fine. Most rows should be fine. Do not polish for taste.

## What to write

- `/home/claude/work/own/review/<sheet>.json`: one JSON object holding ONLY the rows you change: `{ "<key exactly as in column 1>": "<the corrected name>" }` to change a name, or `{ "<key>": null }` to drop it. Corrected names use Latin letters (with diacritics), spaces, hyphens, apostrophes, and full stops only.
- `/home/claude/work/own/review/<sheet>.md`: at most 30 lines: how many rows you changed and dropped, by reason; the conventions you enforced; and up to ten names you left in place but would want a specialist to look at.

Read EVERY row. Before you finish, check with a script that the JSON parses and every key is in your sheet. Reply in three lines: rows changed, rows dropped, and the JSON's path.
