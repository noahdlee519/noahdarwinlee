# Task 7: the Index's lines for Noah to check

## Controller rulings already applied (30 November 2026)

1. A form of a tag that ends in no country of today (Rome, British India, Asante, Korea, Bukhara, and six more) joins no modern country's line by the rule; the tag is its own entry. (This replaced the Roman Empire/France DROP.)
2. The Mongol Empire is dropped from every line (`DROP ["Mongol Empire", "*"]`), following the design's example.
3. The Korea tag splits into two countries of today, so its forms (with Goryeo) are added to both South Korea's and North Korea's lines (`ADD`).
4. The Western Roman Empire is dropped from every line (`DROP ["Western Roman Empire", "*"]`).
5. A form whose Wikipedia title changes by period and that passes only in some periods joins for those years alone (`[form, first year, last year]` in data.json): Syria is in Lebanon's line as the Roman province, 27 BC to AD 193.

## A question for Noah: Ashanti and Bukhara

Ruling 1 also keeps the Ashanti Empire out of Ghana's line, and the Khanate and Emirate of Bukhara out of Tajikistan's, Turkmenistan's, and Uzbekistan's lines, where the rule had joined them. Each stays an entry of its own (Ashanti Empire, Emirate of Bukhara). Should they also be in those countries' lines? If so, they go into `ADD` in `tools/index-lines.mjs`.

## How to read the lists

From `node tools/build-index.mjs`. The rule: a state joins a country's line when, at some date, it held at least 50% of the country's land and the country's land was at least 15% of the state's (0.25° grid). Each row is the pair at its best date (the date nearest to passing both). Answers go into `ADD` and `DROP` in `tools/index-lines.mjs`; then rerun the tool.

## Countries of today in another country of today's line (16)

Line | country of today in it | held | share | best date | how it joined | years, where it joins for some years only.

- Abkhazia | Georgia | held 88.5% | share 26.6% | 875 | rule | 567 to 961
- American Samoa | Samoa | held 100.0% | share 100.0% | 1900-03-01 | rule
- Bangladesh | Pakistan | held 100.0% | share 18.6% | 1947-08-15 | rule
- Belgium | Netherlands | held 81.1% | share 40.5% | 1815-03-16 | rule | 1815 to 1885
- Bosnia-Herzegovina | Hungary | held 100.0% | share 15.7% | 1918-11-03 | rule
- Croatia | Hungary | held 73.1% | share 15.8% | 1919-09-10 | rule
- Greenland | Denmark | held 92.9% | share 96.6% | 1814-01-14 | rule
- Ireland | United Kingdom | held 100.0% | share 21.8% | 1886-01-01 | rule
- Lebanon | Syria | held 98.4% | share 19.9% | 161 | rule | -27 to 193
- Mongolia | China | held 100.0% | share 17.3% | 1914-04-17 | rule | 1912 to 1948
- Northern Cyprus | Cyprus | held 100.0% | share 37.6% | 476 | rule | -27 to 2026
- Paraguay | Bolivia | held 59.1% | share 15.9% | 1884-01-01 | rule
- Poland | Germany | held 62.8% | share 28.7% | 1939-10-26 | rule
- Somaliland | Somalia | held 99.6% | share 26.3% | 1960-07-01 | rule
- South Sudan | Sudan | held 100.0% | share 25.1% | 1963-12-12 | rule
- Western Sahara | Morocco | held 63.1% | share 30.6% | 1975-11-14 | rule | 1625 to 2026

## Borderline joins and misses (254)

Held within 45 to 55%, or share within 12 to 18%, with the other measure near passing too. Outcome: "rule" joined by the rule; "tag", "modern", or "ADD" in the line anyway; "its tag is an entry of its own" kept out by ruling 1; a DROP shows as "not in the line".

| Line | Form | Held | Share | Date | Outcome |
|---|---|---|---|---|---|
| Abkhazia | Kingdom of Georgia | 95.1% | 12.9% | 1465 | not in the line |
| Afghanistan | Achaemenid Empire | 98.5% | 16.0% | -331 | in the line (rule) |
| Afghanistan | Ilkhanate | 80.0% | 15.3% | 1338 | in the line (rule) |
| Afghanistan | Khwarazmian Empire | 60.6% | 15.6% | 1220 | in the line (rule) |
| Afghanistan | Macedonian Empire | 94.4% | 14.6% | -329 | not in the line |
| Afghanistan | Mughal Empire | 53.3% | 21.9% | 1529 | in the line (rule) |
| Afghanistan | Safavid Iran | 54.8% | 16.0% | 1590 | in the line (rule) |
| Afghanistan | Sasanian Empire | 55.1% | 13.7% | 641 | not in the line |
| Afghanistan | Turk Shahis | 45.2% | 95.5% | 850 | not in the line |
| Albania | Antigonid dynasty | 80.3% | 15.7% | -291 | in the line (rule) |
| Albania | Antigonid Macedonia | 49.9% | 13.2% | -203 | not in the line |
| Albania | First Bulgarian Empire | 62.1% | 15.2% | 1003 | in the line (rule) |
| Albania | Greek city-states | 68.4% | 17.0% | -366 | in the line (rule) |
| Albania | Polyperchon | 53.9% | 22.7% | -318 | in the line (rule) |
| Albania | Serbian Empire | 93.9% | 17.7% | 1346 | in the line (rule) |
| Armenia | Chobanids | 51.9% | 15.9% | 1338 | in the line (rule) |
| Armenia | Kingdom of Urartu | 88.6% | 12.7% | -800 | not in the line |
| Austria | Austria-Hungary | 100.0% | 13.4% | 1886-01-01 | in the line (tag Austria) |
| Austria | Austrian Empire | 99.4% | 13.5% | 1816-04-14 | in the line (tag Austria) |
| Austria | Germany | 100.0% | 15.0% | 1938-03-14 | not in the line |
| Austria | Holy Roman Empire | 77.4% | 14.2% | 1806-07-12 | not in the line |
| Austria | Kingdom of Germany | 70.5% | 16.4% | 919 | in the line (rule) |
| Austria | Ostrogothic Kingdom | 63.6% | 13.8% | 536 | not in the line |
| Azerbaijan | Kingdom of Urartu | 54.9% | 17.3% | -615 | in the line (rule) |
| Azerbaijan | minor states | 52.3% | 70.7% | -110 | in the line (rule) |
| Bangladesh | Gauda Kingdom | 47.6% | 70.1% | 602 | not in the line |
| Bangladesh | Gupta Empire | 85.5% | 15.5% | 320 | in the line (rule) |
| Bangladesh | Khadga dynasty | 47.6% | 70.1% | 700 | not in the line |
| Belgium | Austrasia | 70.4% | 14.2% | 650 | not in the line |
| Belgium | Gallia Belgica | 100.0% | 14.5% | 51 | not in the line |
| Belgium | Kingdom of the Franks | 52.8% | 31.8% | 481 | in the line (rule) |
| Belgium | Lotharingia | 67.3% | 13.5% | 856 | not in the line |
| Belgium | Middle Francia | 67.3% | 13.5% | 855 | not in the line |
| Belize | Itza Mayans | 53.0% | 36.1% | 1550 | in the line (rule) |
| Belize | Later Mayan City-States | 90.6% | 13.8% | 1400 | not in the line |
| Bhutan | Kamarupa Kingdom | 81.8% | 16.0% | 602 | in the line (rule) |
| Bolivia | Inca Empire | 49.2% | 26.1% | 1497 | not in the line |
| Bosnia-Herzegovina | Banate of Bosnia | 45.1% | 95.3% | 1358 | not in the line |
| Bosnia-Herzegovina | Duchy of Croatia | 46.0% | 53.2% | 879 | not in the line |
| Bosnia-Herzegovina | Hungary | 100.0% | 15.7% | 1918-11-03 | in the line (rule) |
| Bosnia-Herzegovina | Kingdom of Bosnia | 45.2% | 95.3% | 1400 | not in the line |
| Bosnia-Herzegovina | Kingdom of Croatia | 46.0% | 49.5% | 1091 | not in the line |
| Bosnia-Herzegovina | Kingdom of Odoacer | 59.4% | 14.5% | 490 | not in the line |
| Burkina Faso | Mali Empire | 84.4% | 13.0% | 1300 | not in the line |
| Chile | Inca Empire | 54.8% | 19.6% | 1497 | in the line (rule) |
| China | Han dynasty | 48.2% | 93.3% | 100 | in the line (tag China) |
| China | Western Jin | 46.8% | 93.1% | 283 | in the line (tag China) |
| China | Xin dynasty | 47.9% | 93.1% | 6 | not in the line |
| Colombia | United Provinces of New Granada | 53.0% | 98.1% | 1815-01-01 | in the line (rule) |
| Croatia | Avar Khaganate | 55.4% | 14.4% | 658 | not in the line |
| Croatia | Hungary | 73.1% | 15.8% | 1919-09-10 | in the line (rule) |
| Croatia | Pannonia Superior | 47.6% | 38.4% | 103 | not in the line |
| Croatia | Savia | 45.7% | 68.1% | 293 | not in the line |
| Czech Republic | Austria-Hungary | 100.0% | 12.6% | 1886-01-01 | not in the line |
| Czech Republic | Austrian Empire | 98.1% | 14.7% | 1810-09-12 | not in the line |
| Czech Republic | Holy Roman Empire | 100.0% | 17.2% | 1806-07-12 | in the line (rule) |
| Djibouti | Adal Sultanate | 100.0% | 15.0% | 1415 | in the line (rule) |
| Djibouti | Ifat Sultanate | 70.1% | 13.2% | 1333 | not in the line |
| Djibouti | Sultanate of Aussa | 76.6% | 13.9% | 1769-01 | not in the line |
| Ecuador | Guayaquil Junta | 53.8% | 97.2% | 1812-07-25 | in the line (rule) |
| Egypt | Assyrian Egypt | 47.4% | 34.2% | -650 | not in the line |
| Egypt | Middle Kingdom of Egypt | 45.8% | 91.1% | -1800 | in the line (tag Egypt) |
| Egypt | Neo-Assyrian Empire | 46.5% | 56.4% | -675 | not in the line |
| Egypt | New Kingdom of Egypt | 53.2% | 80.4% | -1500 | in the line (tag Egypt) |
| Egypt | Palmyrene Empire | 48.1% | 51.2% | 261 | not in the line |
| Egypt | Rashidun Caliphate | 59.7% | 13.8% | 641 | not in the line |
| Egypt | Sasanian Empire | 59.7% | 13.3% | 628 | not in the line |
| Egypt | Seleucid Empire | 51.6% | 23.1% | -170 | in the line (rule) |
| Egypt | Twenty-first Dynasty of Egypt | 53.2% | 80.4% | -1069 | in the line (tag Egypt) |
| Eritrea | Ethiopian Empire | 65.3% | 15.3% | 1529 | in the line (rule) |
| Eritrea | Ifat | 97.6% | 14.5% | 1150 | not in the line |
| Eswatini | Zulu Kingdom | 45.9% | 15.7% | 1840-02-14 | not in the line |
| Ethiopia | Ifat | 50.0% | 68.8% | 1150 | in the line (rule) |
| Ethiopia | Sultanate of Showa | 50.0% | 68.9% | 1200 | in the line (rule) |
| France | Neustria | 49.3% | 88.3% | 623 | not in the line |
| France | Roman Republic | 99.9% | 17.6% | -48 | not in the line (its tag is an entry of its own) |
| France | Visigothic Kingdom | 45.3% | 34.5% | 500 | not in the line |
| French Guiana | French Second Republic | 99.1% | 13.3% | 1848-02-24 | not in the line |
| French Guiana | Second French Empire | 99.1% | 13.3% | 1856-01-01 | not in the line |
| Georgia | Caucasian Iberia | 51.0% | 80.4% | -63 | in the line (rule) |
| Georgia | Kingdom of Abkhazia | 47.6% | 63.2% | 1000 | not in the line |
| Georgia | Kingdom of Kartli-Kakheti | 48.0% | 65.6% | 1762-01 | not in the line |
| Germany | Kingdom of Prussia | 47.9% | 49.1% | 1866-09-20 | in the line (tag Germany) |
| Greece | Achaia | 54.8% | 84.5% | 43 | in the line (rule) |
| Greece | Despotate of Epirus | 50.6% | 76.7% | 1225 | in the line (rule) |
| Greece | Kingdom of Kassander | 49.4% | 52.5% | -307 | not in the line |
| Greece | Macedonian Empire | 53.1% | 17.9% | -334 | in the line (rule) |
| Greece | Ottoman Empire | 87.3% | 14.1% | 1460 | not in the line |
| Guinea | First Samori Empire | 49.5% | 78.4% | 1890-01-01 | not in the line |
| Guinea-Bissau | Senegal | 88.9% | 12.8% | 1564 | not in the line |
| Hungary | Austria-Hungary | 100.0% | 14.5% | 1867-03-30 | not in the line |
| Hungary | Austrian Empire | 100.0% | 17.1% | 1810-09-12 | in the line (rule) |
| Hungary | First Bulgarian Empire | 59.1% | 16.2% | 805 | in the line (rule) |
| Hungary | Habsburg Monarchy | 100.0% | 17.9% | 1743-01 | in the line (rule) |
| Iceland | Kalmar Union | 97.2% | 13.9% | 1450 | not in the line |
| India | Khalji dynasty | 45.4% | 75.5% | 1314 | not in the line |
| India | Nanda Empire | 50.4% | 82.6% | -333 | in the line (rule) |
| Iran | Buyid dynasty | 53.6% | 59.3% | 990 | in the line (rule) |
| Iran | Ghurid dynasty | 48.8% | 30.9% | 1200 | not in the line |
| Iraq | Abbasid Caliphate/Buyid dynasty | 48.8% | 29.0% | 947 | not in the line |
| Iraq | Great Seljuk Empire | 81.7% | 17.1% | 1136 | in the line (rule) |
| Iraq | Macedonian Empire | 78.3% | 17.4% | -331 | in the line (rule) |
| Iraq | Neo-Assyrian Empire | 50.9% | 46.2% | -800 | in the line (rule) |
| Iraq | Parthian Empire | 77.5% | 16.0% | -126 | in the line (rule) |
| Iraq | Roman Empire | 100.0% | 12.2% | 117 | not in the line (its tag is an entry of its own) |
| Iraq | Sasanian Empire | 67.5% | 13.4% | 490 | not in the line |
| Isle of Man | Kingdom of Scotland | 79.0% | 15.9% | 1297 | in the line (rule) |
| Isle of Man | Kingdom of the Isles | 79.0% | 15.9% | 900 | in the line (rule) |
| Israel | Arabia Petraea | 53.5% | 12.1% | 283 | not in the line |
| Israel | Fifteenth Dynasty of Egypt | 65.3% | 15.9% | -1650 | in the line (rule) |
| Israel | Ikhshidid dynasty | 100.0% | 13.5% | 962 | not in the line |
| Italy | Carolingian Empire | 100.0% | 16.9% | 885 | in the line (rule) |
| Italy | Holy Roman Empire | 50.9% | 17.6% | 1033 | in the line (rule) |
| Italy | Kingdom of the Franks | 90.9% | 15.4% | 776 | in the line (rule) |
| Jordan | Burid dynasty | 45.9% | 54.2% | 1149 | not in the line |
| Jordan | Emirate of Damascus | 46.6% | 32.9% | 1095 | not in the line |
| Jordan | Ilkhanate | 45.9% | 12.6% | 1260 | not in the line |
| Jordan | Kingdom of Jerusalem | 49.7% | 74.0% | 1115 | not in the line |
| Jordan | Nabataean Kingdom | 47.3% | 20.6% | -164 | not in the line |
| Kazakhstan | Mongol Empire | 92.2% | 16.6% | 1227 | not in the line |
| Kazakhstan | Russian Empire | 100.0% | 12.6% | 1905-09-05 | not in the line |
| Kazakhstan | Soviet Russia | 100.0% | 12.7% | 1918-11-11 | not in the line |
| Kazakhstan | Soviet Union | 100.0% | 13.8% | 1991-12-01 | not in the line |
| Kosovo | Grand Principality of Serbia | 98.7% | 15.8% | 1208 | in the line (rule) |
| Kosovo | Kingdom of Serbia | 98.7% | 15.8% | 1217 | in the line (rule) |
| Kosovo | Moesia | 96.1% | 14.0% | 6 | not in the line |
| Kosovo | Moesia Superior | 96.1% | 16.5% | 270 | in the line (rule) |
| Kosovo | Moravian Serbia | 97.4% | 14.9% | 1386 | not in the line |
| Kosovo | Republic of Serbia | 98.7% | 12.1% | 2006-06-03 | not in the line |
| Kosovo | Serbia | 98.7% | 12.1% | 2006-06-06 | not in the line |
| Kyrgyzstan | Dzungar Khanate | 59.6% | 14.4% | 1677-01 | not in the line |
| Kyrgyzstan | Kidarites | 77.6% | 16.3% | 402 | in the line (rule) |
| Kyrgyzstan | Oirat Confederation | 59.6% | 14.4% | 1636 | not in the line |
| Kyrgyzstan | Qarlugs | 47.7% | 23.9% | 793 | not in the line |
| Kyrgyzstan | Western Göktürks | 100.0% | 15.5% | 647 | in the line (rule) |
| Kyrgyzstan | Western Moghulistan | 54.2% | 38.6% | 1519 | in the line (rule) |
| Laos | Khmer Empire | 54.4% | 19.1% | 850 | in the line (rule) |
| Lebanon | Fourteenth Dynasty of Egypt | 98.4% | 17.5% | -1800 | in the line (rule) |
| Lebanon | Seleucid Empire | 93.5% | 12.0% | -66 | not in the line |
| Liechtenstein | County of Vaduz | 54.3% | 93.2% | 1648-01 | in the line (rule) |
| Moldova | Kingdom of Romania | 100.0% | 12.7% | 1941-07-16 | not in the line |
| Mongolia | China | 100.0% | 17.3% | 1914-04-17 | in the line (rule) |
| Mongolia | Cuman-Kipchak confederation | 52.6% | 37.3% | 1139 | in the line (rule) |
| Mongolia | Yuan dynasty | 100.0% | 12.8% | 1363 | not in the line |
| Montenegro | Dalmatia | 100.0% | 15.2% | 100 | in the line (rule) |
| Montenegro | Duklja | 45.5% | 37.3% | 1100 | not in the line |
| Montenegro | Praevalitana | 53.5% | 61.8% | 293 | in the line (rule) |
| Montenegro | Principality of Serbia | 54.5% | 21.0% | 962 | in the line (rule) |
| Myanmar | Shan States | 52.6% | 79.8% | 1550 | in the line (rule) |
| Nepal | Maukhari dynasty | 100.0% | 17.6% | 602 | in the line (rule) |
| Nepal | Mughal Empire | 49.9% | 12.2% | 1547 | not in the line |
| Nepal | Pratiharas | 51.3% | 34.0% | 950 | in the line (rule) |
| Netherlands | Kingdom of the Franks | 47.5% | 28.5% | 481 | not in the line |
| North Macedonia | Antigonid dynasty | 100.0% | 16.4% | -291 | in the line (rule) |
| North Macedonia | Bulgaria | 81.0% | 14.3% | 1941-04-19 | not in the line |
| North Macedonia | Second Bulgarian Empire | 97.6% | 16.6% | 1203 | in the line (rule) |
| North Macedonia | Serbian Empire | 95.2% | 17.6% | 1359 | in the line (rule) |
| Oman | Hadramaut | 54.0% | 77.6% | 1475 | in the line (rule) |
| Oman | Rashidun Caliphate | 99.8% | 12.0% | 633 | not in the line |
| Oman | Sultanate of Oman | 52.1% | 90.0% | 1830-01-01 | in the line (rule) |
| Pakistan | Abbasid Caliphate | 70.8% | 17.1% | 750 | in the line (rule) |
| Pakistan | Ghurid dynasty | 45.8% | 20.3% | 1202 | not in the line |
| Pakistan | Gupta Empire | 52.5% | 17.5% | 410 | in the line (rule) |
| Pakistan | Ilkhanate | 48.9% | 12.8% | 1338 | not in the line |
| Pakistan | Indo-Parthians | 48.5% | 86.5% | 1 | not in the line |
| Pakistan | Khwarazmian Empire | 64.1% | 14.3% | 1210 | not in the line |
| Pakistan | Macedonian Empire | 91.3% | 15.9% | -323 | in the line (rule) |
| Pakistan | Saffarid dynasty | 52.7% | 21.4% | 875 | in the line (rule) |
| Palestine | Philistia | 45.5% | 22.5% | -1150 | not in the line |
| Paraguay | Bolivia | 59.1% | 15.9% | 1884-01-01 | in the line (rule) |
| Peru | Inca Empire | 48.6% | 29.0% | 1500 | not in the line |
| Poland | German Empire | 48.3% | 27.5% | 1886-01-01 | not in the line |
| Poland | North German Confederation | 48.0% | 36.0% | 1867-07-01 | not in the line |
| Portugal | Al-Andalus | 59.9% | 14.0% | 752 | not in the line |
| Portugal | Emirate of Córdoba | 59.2% | 17.8% | 884 | in the line (rule) |
| Portugal | Kingdom of León | 46.9% | 30.6% | 1093 | not in the line |
| Qatar | Bahrani dynasty | 98.5% | 16.2% | 1440 | in the line (rule) |
| Qatar | Kingdom of Portugal | 98.5% | 14.4% | 1581 | not in the line |
| Qatar | Uyunid Emirate | 98.5% | 15.4% | 1206 | in the line (rule) |
| Romania | Austria-Hungary | 46.5% | 17.7% | 1886-01-01 | not in the line |
| Romania | Austrian Empire | 46.5% | 17.8% | 1830-01-01 | not in the line |
| Romania | Dacia | 49.4% | 100.0% | -50 | not in the line |
| Romania | Habsburg Monarchy | 53.9% | 21.7% | 1719-01 | in the line (rule) |
| Romania | Hungary | 46.5% | 34.4% | 1918-11-03 | not in the line |
| Romania | Principality of Romania | 52.5% | 98.3% | 1878-07-13 | in the line (tag Romania) |
| Rwanda | Rift Valley States | 87.9% | 13.2% | 1749-01 | not in the line |
| Samoa | Tuʻi Tonga Empire | 88.9% | 12.5% | 950 | not in the line |
| Saudi Arabia | Ottoman Empire | 47.3% | 32.5% | 1820-01-08 | not in the line |
| Senegal | Takrur | 47.9% | 76.9% | 1100 | not in the line |
| Serbia | First Bulgarian Empire | 45.0% | 27.2% | 976 | not in the line |
| Singapore | Kingdom of Singapura | 64.9% | 17.2% | 1400 | in the line (rule) |
| Slovakia | Boihaenum | 46.1% | 35.0% | -50 | not in the line |
| Slovakia | Habsburg Monarchy | 99.0% | 14.3% | 1650-01 | not in the line |
| Slovakia | Kingdom of Hungary | 97.0% | 17.4% | 1043 | in the line (rule) |
| Slovakia | Kingdom of Maroboduus | 46.1% | 35.0% | -14 | not in the line |
| Slovakia | Principality of Hungary | 98.0% | 17.0% | 1000 | in the line (rule) |
| Slovenia | Duchy of Bavaria | 71.8% | 13.1% | 911 | not in the line |
| Slovenia | Venetia et Histria | 46.2% | 17.3% | -7 | not in the line |
| Somaliland | Emirate of Harar | 50.6% | 73.8% | 1847-01-01 | in the line (rule) |
| South Korea | Baekje | 45.8% | 89.7% | 347 | not in the line |
| South Korea | Mahan | 45.8% | 92.1% | -91 | not in the line |
| South Ossetia | Caucasian Iberia | 100.0% | 13.2% | 200 | not in the line |
| South Ossetia | Kingdom of Kartli | 88.2% | 14.6% | 1490 | not in the line |
| South Sudan | Khedivate of Egypt | 76.7% | 14.7% | 1882-01-01 | not in the line |
| Spain | Carthage | 54.4% | 60.3% | -218 | in the line (rule) |
| Sri Lanka | Chola Empire | 100.0% | 17.4% | 1034 | in the line (rule) |
| Svalbard | Kingdom of Norway | 86.6% | 16.3% | 1240 | in the line (rule) |
| Switzerland | Duchy of Swabia | 45.8% | 25.8% | 1000 | not in the line |
| Switzerland | Kingdom of Burgundy | 46.0% | 17.7% | 933 | not in the line |
| Switzerland | Kingdom of the Burgundians | 50.1% | 16.0% | 455 | in the line (rule) |
| Switzerland | Upper Burgundy | 46.0% | 38.6% | 888 | not in the line |
| Syria | Assyria | 54.8% | 19.7% | -1150 | in the line (rule) |
| Syria | Macedonian Empire | 97.6% | 12.1% | -332 | not in the line |
| Syria | Palmyrene Empire | 77.9% | 13.9% | 263 | not in the line |
| Syria | Tulunids | 67.5% | 15.3% | 905 | in the line (rule) |
| Tajikistan | Greco-Bactrian Kingdom | 94.8% | 12.8% | -247 | not in the line |
| Tajikistan | Indo-Sasanian Empire | 82.0% | 15.5% | 300 | in the line (rule) |
| Tajikistan | Kara-Khanids | 87.9% | 13.6% | 1000 | not in the line |
| Tajikistan | Lohara dynasty | 47.5% | 30.0% | 1177 | not in the line |
| Tajikistan | Western Kushans | 82.0% | 17.0% | 238 | in the line (rule) |
| Tajikistan | White Huns | 97.8% | 12.6% | 451 | not in the line |
| Thailand | Sukhothai Kingdom | 47.0% | 60.5% | 1294 | not in the line |
| Tunisia | Almohad Caliphate | 68.8% | 13.6% | 1228 | not in the line |
| Tunisia | Carthage | 70.5% | 17.9% | -600 | in the line (rule) |
| Tunisia | Kusaila | 50.7% | 62.7% | 683 | in the line (rule) |
| Turkey | Achaemenid Empire | 92.5% | 14.2% | -540 | not in the line |
| Turkey | Roman Empire | 83.3% | 15.8% | 270 | not in the line (its tag is an entry of its own) |
| Turkey | Roman Republic | 48.0% | 22.3% | -66 | not in the line (its tag is an entry of its own) |
| Turkey | Seleucid Empire | 51.2% | 18.7% | -197 | in the line (rule) |
| Turkmenistan | Afsharid Iran | 64.9% | 12.3% | 1738-01 | not in the line |
| Turkmenistan | Safavid Iran | 64.9% | 16.3% | 1718-01 | in the line (rule) |
| Turkmenistan | Sasanian Empire | 90.1% | 17.4% | 287 | in the line (rule) |
| Turkmenistan | White Huns | 92.3% | 14.0% | 500 | not in the line |
| Ukraine | Golden Horde | 46.3% | 17.8% | 1402 | not in the line |
| Ukraine | Grand Duchy of Lithuania | 54.5% | 43.1% | 1415 | in the line (rule) |
| Ukraine | Khazaria | 46.2% | 23.2% | 800 | not in the line |
| Ukraine | Kievan Rus' | 51.1% | 24.3% | 993 | in the line (rule) |
| Ukraine | Old Great Bulgaria | 45.9% | 60.8% | 632 | not in the line |
| Ukraine | Polish-Lithuanian Commonwealth | 47.9% | 32.4% | 1619 | not in the line |
| Ukraine | Western Turkic Khaganate | 46.1% | 33.2% | 600 | not in the line |
| United Kingdom | Kingdom of the Anglo-Saxons | 45.1% | 98.3% | 927 | not in the line |
| United Kingdom | North Sea Empire | 50.4% | 63.3% | 1019 | in the line (rule) |
| Uzbekistan | Achaemenid Empire | 60.2% | 13.0% | -330 | not in the line |
| Uzbekistan | Chagatai Khanate | 67.8% | 12.3% | 1344 | not in the line |
| Uzbekistan | Kidarites | 51.8% | 23.9% | 402 | in the line (rule) |
| Vietnam | Đại Việt | 53.9% | 92.6% | 1529 | in the line (rule) |
| Vietnam | Khmer Empire | 54.1% | 24.1% | 1206 | in the line (rule) |
| Vietnam | Lê dynasty | 53.9% | 92.6% | 1500 | in the line (rule) |
| Vietnam | South Vietnam | 53.3% | 100.0% | 1954-05-01 | in the line (rule) |
| Yemen | Ayyubid Sultanate | 53.9% | 13.9% | 1202 | not in the line |
| Yemen | Nabhani dynasty | 48.9% | 88.3% | 1169 | not in the line |
| Yemen | Najahid dynasty | 49.4% | 88.2% | 1066 | not in the line |
| Yemen | Rashidun Caliphate | 98.8% | 17.7% | 633 | in the line (rule) |
| Yemen | Ziyadid dynasty | 49.6% | 88.2% | 960 | not in the line |

## Forms in three or more lines (55)

- Abbasid Caliphate: Egypt | Iran | Pakistan | Saudi Arabia
- Achaemenid Empire: Afghanistan | Iran | Pakistan
- Almoravid dynasty: Mauritania | Morocco | Western Sahara
- Antigonid dynasty: Albania | Greece | North Macedonia
- Antigonid Macedonia: Bulgaria | Greece | North Macedonia
- Ayyubid Sultanate: Egypt | Israel | Jordan | Syria
- Carolingian Empire: France | Germany | Italy
- Denmark-Norway: Denmark | Greenland | Iceland | Norway | Svalbard
- Duchy of Lotharingia: Belgium | Luxembourg | Netherlands
- Federal Republic of Central America: Guatemala | Honduras | Nicaragua
- First Bulgarian Empire: Albania | Bulgaria | Hungary | North Macedonia | Romania
- First Spanish Republic: Cuba | Philippines | Spain
- First Toungoo Empire: Laos | Myanmar | Thailand
- Ghaznavid Empire: Afghanistan | Iran | Turkmenistan
- Gran Colombia: Bolivia | Colombia | Venezuela
- Grand Duchy of Lithuania: Belarus | Lithuania | Ukraine
- Great Seljuk Empire: Iran | Iraq | Turkmenistan
- Greek city-states: Albania | Bulgaria | Greece
- Gupta Empire: Bangladesh | India | Pakistan
- Habsburg Monarchy: Austria | Czech Republic | Hungary | Romania
- Holy Roman Empire: Czech Republic | Germany | Italy | Liechtenstein
- Hungary: Bosnia-Herzegovina | Croatia | Hungary
- Ilkhanate: Afghanistan | Iran | Syria
- Joseon: Korea | North Korea | South Korea
- Kalmar Union: Greenland | Norway | Sweden
- Khmer Empire: Cambodia | Laos | Thailand | Vietnam
- Khwarazmian Empire: Afghanistan | Iran | Turkmenistan
- Kidarites: Kyrgyzstan | Tajikistan | Uzbekistan
- Kingdom of Macedonia: Albania | Bulgaria | Greece | North Macedonia
- Kingdom of Norway: Iceland | Norway | Svalbard
- Kingdom of Odoacer: Austria | Croatia | Italy
- Kingdom of Serbia: Albania | Kosovo | Montenegro | North Macedonia | Serbia
- Kingdom of the Franks: Belgium | France | Germany | Italy
- Korea: Korea | North Korea | South Korea
- Korean Empire: Korea | North Korea | South Korea
- Kushan Empire: Afghanistan | Pakistan | Tajikistan
- Macedonian Empire: Bulgaria | Cyprus | Egypt | Greece | Iran | Iraq | Northern Cyprus | Pakistan | Turkey
- Mali Empire: Guinea | Mali | Senegal
- Mughal Empire: Afghanistan | India | Pakistan
- North Sea Empire: Denmark | Norway | United Kingdom
- Ottoman Empire: Bulgaria | Egypt | Iraq | Libya | Turkey
- Parthian Empire: Iran | Iraq | Turkmenistan
- Polish-Lithuanian Commonwealth: Belarus | Lithuania | Poland
- Principality of Serbia: Bosnia-Herzegovina | Montenegro | Serbia
- Rashidun Caliphate: Iran | Saudi Arabia | Yemen
- Safavid Iran: Afghanistan | Armenia | Iran | Iraq | Turkmenistan
- Saffarid dynasty: Afghanistan | Iran | Pakistan
- Samanid Empire: Afghanistan | Iran | Pakistan | Tajikistan | Turkmenistan | Uzbekistan
- Seleucid Empire: Afghanistan | Egypt | Iran | Iraq | Syria | Turkey
- Serbian Empire: Albania | North Macedonia | Serbia
- Timurid Empire: Afghanistan | Iran | Pakistan | Turkmenistan | Uzbekistan
- Umayyad Caliphate: Egypt | Iran | Jordan | Saudi Arabia | Syria
- Western Göktürks: Kazakhstan | Kyrgyzstan | Uzbekistan
- White Huns: Afghanistan | Kyrgyzstan | Pakistan | Uzbekistan
- Yugoslavia: Bosnia-Herzegovina | Croatia | Montenegro | North Macedonia | Serbia

## Joins for some years only (45)

A form whose Wikipedia title changes by period, joined by the rule only in some periods, belongs to the line for these years alone. Line | form | years | the titles that passed (of all its titles).

- Abkhazia | Georgia | 567 to 961 | Georgia (of Georgia, Georgia (country))
- Albania | Kingdom of Serbia | 1217 to 1345 | Kingdom of Serbia (medieval) (of Kingdom of Serbia (medieval), Kingdom of Serbia)
- Albania | Macedonia | -27 to 476 | Macedonia (Roman province) (of Macedonia (Roman province), North Macedonia)
- Armenia | Shirvan | 825 to 961 | Shirvan (of Shirvan, Shirvanshah)
- Austria | Kingdom of Bavaria | 817 to 1805 | Duchy of Bavaria (of Duchy of Bavaria, Kingdom of Bavaria)
- Azerbaijan | Shirvan | 825 to 961 | Shirvan (of Shirvan, Shirvanshah)
- Bangladesh | Magadha | -600 to 259 | Haryanka dynasty, Magadha (of Magadha, Haryanka dynasty, Shaishunaga dynasty)
- Belgium | Kingdom of the Franks | 481 to 876 | Kingdom of the Franks (of Francia, Kingdom of the Franks)
- Belgium | Netherlands | 1815 to 1885 | United Kingdom of the Netherlands (of United Kingdom of the Netherlands, Netherlands)
- Bosnia-Herzegovina | Principality of Serbia | 780 to 1817 | Principality of Serbia (early medieval) (of Principality of Serbia (early medieval), Principality of Serbia)
- Cyprus | Macedonian Empire | -336 to -292 | Macedonia (ancient kingdom) (of Macedonia (ancient kingdom), Macedonian Empire)
- Egypt | Macedonian Empire | -334 to -324 | Macedonian Empire (of Macedonia (ancient kingdom), Macedonian Empire)
- Finland | Kingdom of Sweden | 1523 to 1814 | History of Sweden (1523–1611), Kingdom of Sweden (of Sweden in the Viking Age, Sweden, History of Sweden (1523–1611), Kingdom of Sweden)
- France | Kingdom of the Franks | 481 to 876 | Kingdom of the Franks (of Francia, Kingdom of the Franks)
- Germany | Kingdom of the Franks | 481 to 876 | Kingdom of the Franks (of Francia, Kingdom of the Franks)
- Greece | Macedonian Empire | -334 to -324 | Macedonian Empire (of Macedonia (ancient kingdom), Macedonian Empire)
- Greenland | Denmark-Norway | 1468 to 1814 | Denmark-Norway (of Denmark-Norway, Denmark–Norway)
- Iran | Hotaki dynasty | 1718 to 1737 | Hotak dynasty (of Hotaki dynasty, Hotak dynasty)
- Iraq | Macedonian Empire | -334 to -324 | Macedonian Empire (of Macedonia (ancient kingdom), Macedonian Empire)
- Israel | Ayyubid Sultanate | 1174 to 1262 | Ayyubid Sultanate (of Ayyubid Sultanate, Ayyubid dynasty)
- Italy | Kingdom of the Franks | 481 to 876 | Kingdom of the Franks (of Francia, Kingdom of the Franks)
- Jordan | Ayyubid Sultanate | 1174 to 1262 | Ayyubid Sultanate (of Ayyubid Sultanate, Ayyubid dynasty)
- Kazakhstan | Western Göktürks | 587 to 660 | Göktürks (of Göktürks, Western Göktürks)
- Kosovo | Dardania | 293 to 476 | Dardania (Roman province) (of Dardania, Dardania (Roman province))
- Kosovo | Kingdom of Serbia | 1217 to 1345 | Kingdom of Serbia (medieval) (of Kingdom of Serbia (medieval), Kingdom of Serbia)
- Kyrgyzstan | Western Göktürks | 587 to 660 | Göktürks (of Göktürks, Western Göktürks)
- Laos | Đại Việt | 1400 to 1833 | Đại Việt (of Đại Việt, Mạc dynasty)
- Lebanon | Syria | -27 to 193 | Syria (Roman province) (of Syria (Roman province), Mandate for Syria and the Lebanon, Syria)
- Mongolia | China | 1912 to 1948 | Republic of China (1912–1949) (of Republic of China (1912–1949), China)
- Montenegro | Kingdom of Serbia | 1217 to 1345 | Kingdom of Serbia (medieval) (of Kingdom of Serbia (medieval), Kingdom of Serbia)
- Montenegro | Principality of Serbia | 780 to 1817 | Principality of Serbia (early medieval) (of Principality of Serbia (early medieval), Principality of Serbia)
- Nepal | Nepal Mandala | 1200 to 1496 | Malla dynasty (Nepal) (of Malla dynasty (Nepal), Malla (Nepal))
- New Caledonia and Dependencies | New Caledonia | 1856 to 1859 | New Caledonia (of New Caledonia (Canada), New Caledonia)
- Northern Cyprus | Cyprus | -27 to 2026 | Cyprus (Roman province), Cyprus (of Cyprus (Roman province), Arab–Byzantine condominium in Cyprus, Cyprus)
- Northern Cyprus | Macedonian Empire | -336 to -292 | Macedonia (ancient kingdom) (of Macedonia (ancient kingdom), Macedonian Empire)
- Pakistan | Macedonian Empire | -336 to -292 | Macedonia (ancient kingdom) (of Macedonia (ancient kingdom), Macedonian Empire)
- Philippines | Kingdom of Spain | 1648 to 1931 | Kingdom of Spain (of Habsburg Spain, Kingdom of Spain, Spain)
- Svalbard | Kingdom of Denmark | 1385 to 1522 | Danish Realm (of Denmark in the Viking Age, Danish Realm)
- Svalbard | Kingdom of Norway | 1003 to 1396 | Norway (of Kingdom of Norway (872–1397), Norway)
- Syria | Ayyubid Sultanate | 1174 to 1262 | Ayyubid Sultanate (of Ayyubid Sultanate, Ayyubid dynasty)
- Turkey | Macedonian Empire | -334 to -324 | Macedonian Empire (of Macedonia (ancient kingdom), Macedonian Empire)
- Turkmenistan | Great Seljuk Empire | 1040 to 1199 | Seljuk Empire (of Seljuk Empire, Great Seljuk Empire)
- Ukraine | Scythia | -650 to -224 | Scythians (of Scythians, Scythia Minor)
- Vietnam | Đại Việt | 1529 to 1682 | Mạc dynasty (of Đại Việt, Mạc dynasty)
- Western Sahara | Morocco | 1625 to 2026 | Morocco (of Morocco, French protectorate in Morocco)

Windows that also span a period that did not pass (the window runs from the first passing period to the last; most are titles that alternate, such as Denmark-Norway and Denmark–Norway):

- Ayyubid Sultanate in Syria also spans a period that did not pass
- Ayyubid Sultanate in Jordan also spans a period that did not pass
- Ayyubid Sultanate in Israel also spans a period that did not pass
- Cyprus in Northern Cyprus also spans a period that did not pass
- Đại Việt in Laos also spans a period that did not pass
- Denmark-Norway in Greenland also spans a period that did not pass
- Great Seljuk Empire in Turkmenistan also spans a period that did not pass
- Kingdom of Denmark in Svalbard also spans a period that did not pass
- Kingdom of Norway in Svalbard also spans a period that did not pass
- Kingdom of Spain in Philippines also spans a period that did not pass
- Macedonian Empire in Cyprus also spans a period that did not pass
- Macedonian Empire in Northern Cyprus also spans a period that did not pass
- Macedonian Empire in Pakistan also spans a period that did not pass
- Magadha in Bangladesh also spans a period that did not pass
- Morocco in Western Sahara also spans a period that did not pass
