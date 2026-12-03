# CHRONIA: names in their own language (endonyms)

Asked for by Noah on 3 December 2026: "an option as a toggle button in the languages section of the view dropdown menu to use [endonyms] for every city and state and country." His decisions: native spelling where the language is written in the Latin alphabet, romanised where it is not; for a place with several languages, the most widely spoken; go deep with the scope, but do not overburden; give the bulk work to Haiku and Sonnet agents.

## What the reader gets

- In the View panel's Language section, under the language picker, a checkbox: **Names in their own language**. Off at first. The choice is remembered on the device (`localStorage`), as the language is.
- With it on, the names of states and countries, cities and capitals, and first-level divisions are shown in the place's own language wherever the map and its panels show a name: Deutschland, München, Bayern; Moskva; Nihon, Tōkyō; Misr, Al-Qahira.
- A name with no known own-language form falls back to the reader's language, then to English, exactly as now. Peoples and cultures ("Germanic peoples"), seas, lakes, and rivers are not changed.
- The card of a state or a city shows the own-language name as its title, with the name in the reader's language beside it in a quieter line, so that nobody is left wondering what Sakartvelo is.
- Search finds a place by its own-language name, its name in the reader's language, or its English name.
- Notes, comments, reports, and links keep using the English names underneath, as they do today for translated names.

## The rule for a name

1. **Which language.** A modern country, city, or division: the most widely spoken official language of the country it is in (German for Switzerland, Hindi for India, Dutch for Belgium). A historical state: the principal language of its court and administration (Latin for the Roman Empire, Greek for the Byzantine Empire, Ottoman Turkish written as modern Turkish for the Ottoman Empire, Persian for the Mughal Empire).
2. **Which form.** The name that language's own historians and atlases use for it today, in the same style as the English name it replaces: a short name for a short name (France | France; Germany | Deutschland), a formal one for a formal one (Kingdom of France | Royaume de France; German Empire | Deutsches Reich). For a city shown under a historical English name (Constantinople, Peking), the own-language name of that period where it differs (Konstantinoupolis), otherwise the city's own name.
3. **Which letters.** Latin-alphabet languages are written as they are, diacritics and all (Kraków, İstanbul, Hà Nội, Åbo). Every other language is romanised by the standard system for it, kept plain: pinyin without tone marks (Beijing, Zhongguo), Hepburn with macrons (Tōkyō), Revised Romanization for Korean (Seoul), BGN/PCGN for Cyrillic (Moskva, Kyiv), ELOT for Greek (Athina), and simplified transliteration without under-dots or special signs for Arabic, Persian, Hebrew, and the Indic and other scripts (Misr, Tehran, Yerushalayim, Bharat, Krung Thep).
4. **When in doubt, leave it.** A name is included only when the language is clear and the form is attested (a Wikidata label in that language, or common knowledge a careful historian would not dispute). Otherwise the place keeps its present name. No invented names.

## How it is built

- **Data:** one file, `chronia/lang/places-own.json`, in the same shape as the existing `places-xx.json` tables (`pol`, `q`, `city`, `div`), loaded only when the option is on. The page overlays it on the reader's-language table.
- **Where the names come from** (`tools/place-names/own/`): Wikidata labels in each place's language, fetched by item through the query service (cities carry their items; states resolve through their Wikipedia titles, as the existing pipeline does), then agents for what a lookup cannot do: choosing each historical state's language, romanising non-Latin labels by the rule above, and judging doubtful matches. A script checks every result (Latin letters only, no empty or over-long names, no name that is only the English again unless that is right) before it goes in.
- **Scope for the first version:** every modern country; every state in the atlas that has a clear language and an attested name; every city with a Wikidata item, and the historical city names that map to one; first-level divisions where the tables or Wikidata give a name. Coverage is reported by kind and by region when it is done.

## Not in this version

Peoples and cultures, seas, lakes, and rivers; native scripts (Москва, 日本) as a second option; per-period spellings beyond what the atlas's own name changes give.
