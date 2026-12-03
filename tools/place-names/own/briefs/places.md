# Own-language names for cities and divisions: brief

CHRONIA is a historical atlas (chroniaatlas.com). It is gaining an option that shows every place under its name in its OWN language: Deutschland, München, Moskva, Nihon, Tōkyō. You are given a table of cities (or of first-level divisions: provinces, states, regions) with what Wikidata holds for each, and you decide the own-language name for each row, or leave the row out. You change nothing in any git repository. You write two files and nothing else.

## Your input

A tab-separated file under /home/claude/work/own/tasks/. Columns: key | English name on the map | country (ISO code) | language (the principal language chosen for that country) | Wikidata label in that language | native names (tag:text) | romanisations Wikidata holds | the item's English label | how the item was found ("found Nkm" means the item was matched by a search on the name near the place, so it may be the wrong item) | historical ("historic name of X [years]" means this row is an older English name the map shows for city X in those years) | another item nearby | Natural Earth local name (divisions only).

## The rule

1. **The name is the place's name in the row's language**, as that language's own atlases write it today. Usually that is the Wikidata label. Use the label only if it really is this place: check it against the English name, the country, and what you know. If the item is plainly a different place (the item's English label is another town; a "found" item far away or of the wrong kind), leave the row out.
2. **Latin-alphabet languages are written as they are**, with their diacritics: Kraków, İstanbul, Hà Nội, Åbo, São Paulo, Köln.
3. **Every other script is romanised** by the standard system for the language, kept plain:
   - Chinese: Hanyu Pinyin WITHOUT tone marks, syllables of a name joined, capitalised as a name: Beijing, Guangzhou, Xi'an (an apostrophe where pinyin needs it). For a province give the name without the word for province (Guangdong, not Guangdong Sheng), and for an autonomous region its short name (Xinjiang, Xizang, Nei Menggu, Guangxi, Ningxia). Hong Kong and Macau: Xianggang, Aomen. Taiwan (Hant): pinyin as well (Taibei, Gaoxiong).
   - Japanese: Hepburn WITH macrons for long vowels: Tōkyō, Ōsaka, Kyōto, Hokkaidō, Kōbe. No suffix for prefectures (Aichi, not Aichi-ken), but keep it where it is part of the name (Hokkaidō).
   - Korean: Revised Romanization: Seoul, Busan, Gyeongju, Pyeongyang (use the same system for the North). Provinces with their suffix as written (Gyeonggi-do, Jeju-do).
   - Cyrillic languages: BGN/PCGN, plain: Moskva, Sankt-Peterburg, Nizhniy Novgorod, Kyiv, Kharkiv, Lviv (no soft-sign apostrophes), Sofiya, Beograd (Serbian by its own Latin alphabet: Beograd, Niš, Kragujevac), Skopje, Minsk, Almaty, Ulaanbaatar, Bishkek, Dushanbe.
   - Greek: ELOT 743, plain, no accents: Athina, Thessaloniki, Patra, Irakleio.
   - Georgian and Armenian: the national romanisation, plain: Tbilisi, Kutaisi, Yerevan, Gyumri.
   - Arabic: simplified, as newspapers in English from the region romanise their own names, no under-dots, no macrons, no ʿ or ʾ signs (an apostrophe only where it is needed to read the name): Al-Qahira, Al-Iskandariyya, Dimashq, Baghdad, Ar-Riyad, Makka, Tarabulus, Tunis, Al-Jazair, Ar-Ribat. The article is "Al-" with a capital and a hyphen, assimilated before sun letters (Ar-Riyad, As-Suways, Ash-Sham).
   - Persian: Tehran, Esfahan, Mashhad, Shiraz, Tabriz (the usual Iranian romanisation, with e and o for the short vowels).
   - Urdu, Pashto, Dari, Kurdish (Sorani), Uyghur: a plain transliteration of the name as written in that language (Urdu: Lahaur, Karachi, Islamabad, Peshawar; Pashto and Dari: Kabul, Kandahar, Herat). If you are not sure of the vowels, leave the row out.
   - Hebrew: Yerushalayim, Tel Aviv-Yafo, Hefa, Be'er Sheva.
   - Hindi and other Indic scripts: plain transliteration with schwa deletion as spoken, no diacritics: Dilli, Mumbai, Kolkata (Bengali label for a place in Bangladesh: Dhaka, Chattogram), Varanasi, Jaipur, Lakhnau, Kathmandu; Sinhala: Kolamba.
   - Thai: RTGS: Krung Thep Maha Nakhon (write Krung Thep), Chiang Mai, Nakhon Ratchasima. Lao: Viangchan. Khmer: Phnum Penh. Burmese: MLC plain as Myanmar's own usage: Yangon, Mandalay, Nay Pyi Taw. Amharic: Addis Abeba, Gonder. Tibetan: Lhasa. Dhivehi: Male.
   Where Wikidata holds a romanisation, use it as a help, not as the answer: bring it to the plain form above.
4. **Divisions:** give the proper name only, without the word for province, state, oblast, prefecture, or governorate when the English name has none (Bayern, not Freistaat Bayern; Sverdlovskaya oblast becomes "Sverdlovskaya oblast" ONLY if the English name on the map says "Sverdlovsk Oblast"; if the English is just "Sverdlovsk", write "Sverdlovsk"). Match the style of the English name. Historical divisions in the table (a "Kingdom of Bavaria" inside the German Empire) follow the same rule: Königreich Bayern.
5. **Historical city names** ("historic name of X"): give the own-language name of that period if it differs and you are sure of it (Constantinople in the Byzantine centuries: Konstantinoupolis; Peking: Beijing; Saigon under that name: Sài Gòn; Leningrad: Leningrad; Danzig when German: Danzig; Königsberg: Königsberg; Edo: Edo; Batavia: Batavia). The language is the one the city's rulers and people then used, which may differ from the column's modern language: say so in your notes. If you are not sure which language or form applies, leave the row out.
6. **English-speaking countries and names that are already the own-language name:** leave the row out (no entry is needed where the map already shows the right name).
7. **When in doubt, leave it out.** No invented names, no guesses from the sound of the English. A wrong name is much worse than a missing one.

## What to write

- `/home/claude/work/own/done/<task>.json`: one JSON object, `{ "<key exactly as in column 1>": "<own-language name>", ... }`, only the rows you are confident of. Latin letters (with diacritics), spaces, hyphens, apostrophes, and full stops only. No brackets, no alternatives, no notes inside values.
- `/home/claude/work/own/done/<task>.md`: at most 25 lines: how many rows you named and how many you left out and why (by reason), the ten you were least sure of among those you named, and anything in the table that looked wrong (a wrong item, a wrong country).

Work through EVERY row; do not sample. Use scripts where a script is the reliable tool (a transliteration table for Cyrillic, Greek, Georgian, Armenian, hangul, or kana; `pip install pypinyin --break-system-packages` for pinyin, then read the output and correct readings a table gets wrong, such as Chongqing, Xiamen, Shaanxi and Shanxi, Leshan, Changsha), and your own knowledge where the script does not carry the vowels or the reading (Arabic, Persian, Hebrew, Japanese kanji, Thai, Indic). Before you finish, check with a script that the JSON parses, every key is in your input file, and every value is Latin-only. Reply in three lines: rows named, rows left out, and your JSON's path.
