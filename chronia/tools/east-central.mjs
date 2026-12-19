// East and Central Africa from 1445 to 1885, for the dated maps (Noah, 5 December 2026: "also, can you keep going with east africa
// and central africa now", the fourth phase of "improve african history from 1444 to berlin congress" of 2 December 2026; the Africa
// audit of 23 November 2026, "claude/chronia-africa-audit.md" in the project). Kenya, Tanzania with Zanzibar and Pemba, Uganda, Rwanda,
// Burundi, the Congo, the Republic of the Congo, Gabon, Angola, Zambia, and Malawi, in 216 zones (tools/east-central-zones.json, made
// by tools/east-central-zones.py from UCHRONIA's units). It replaces the sources' shapes there, which drew one "Bantu peoples" over
// most of the region, "Disputed land" at Hoima, Nyanza, and Lilongwe in 1850, nothing at the Lunda capital in 1850, Malanje in
// "Mbailundu", the Luba heartland in "Lunda", Nkhotakota in "Kazembe", Ujiji in "Rwanda", Lilongwe in the "Shona" in 1880, "Rift
// Valley States" in 1800, and Zanzibar in the "Spanish Empire" in 1600.
//
// The main map shows the law (MAPMAKING.md): a tributary or vassal kingdom is a dependency (status 5) of its overlord, as Noah decided
// on 23 November 2026 (Ndongo and Matamba under Kongo in the 16th century, Ngola Hari's Ndongo under Portugal from 1626, Matamba
// under Portugal from the treaty of 1744, Bailundo from 1770 and Viye from 1778, Lundu under the Maravi from 1622 to 1720, Kongo under
// Portugal from 1857). A protectorate is status 2 and a colony status 1, under the European state of the day (the regimes of
// build-eras.mjs's REGIMES); Oman's East African possessions are status 1 under Oman's rulers of the day, as build-eras.mjs's `omani`
// names them, until the Sultanate of Zanzibar of 19 October 1856. Peoples with no state of their own, as far as the sources know, are
// peoples (hatched), as Noah decided for Africa on 23 November 2026. The zones follow today's units, so every line here is dotted (b 1).
// Mozambique, South Sudan, the Central African Republic, Cameroon, and Equatorial Guinea keep their sources for now.

import { entryOf, isPartitioned, PARTITION_TO } from "./africa-partition.mjs";

export const EC_FROM = 1445, EC_TO = 1885, EC_OFF_KM2 = 10000, EC_KEEP_KM2 = 5000, EC_KEEP_THICK_KM = 15;
const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

const D = {
  // The Swahili coast.
  UNGUJA_PT: "1503-01-01",        // Rui Lourenço Ravasco makes Zanzibar pay tribute to Portugal
  KILWA_PT: "1505-07-24",         // Almeida takes Kilwa; the fort of Santiago
  KILWA_FREE: "1512-01-01",       // the Portuguese leave Kilwa
  MOMBASA_PT: "1593-04-11",       // the Fortaleza de Jesus founded; Malindi's ruling house put over Mombasa
  MOMBASA_REVOLT: "1631-08-15",   // Dom Jerónimo Chingulia kills the governor and takes the fort
  MOMBASA_PT2: "1632-08-05",      // the Portuguese back in the abandoned fort
  OMAN: "1698-12-13",             // Fort Jesus falls to Oman's Yarubids; the Portuguese driven from Zanzibar and Pemba
  PT_1728: "1728-03-16",          // the fort handed back to the Portuguese
  OMAN_1729: "1729-11-26",        // and surrendered by them
  MAZRUI: "1741-01-01",           // the Mazrui governors of Mombasa rule for themselves
  SHELA: "1813-01-01",            // Lamu beats Pate and Mombasa at Shela and takes Oman's protection; the fort at Lamu
  PEMBA_OMAN: "1822-01-01",       // Said bin Sultan takes Pemba from the Mazrui
  OWEN: "1824-02-09",             // Owen's protectorate over Mombasa
  OWEN_END: "1826-07-25",
  MOMBASA_OMAN: "1837-06-24",     // Mombasa annexed by Said bin Sultan
  KILWA_OMAN: "1785-01-01",       // Kilwa the southernmost Arab post
  SAID_COAST: "1840-01-01",       // Said bin Sultan's court at Zanzibar and his hold on the mainland coast
  ZANZIBAR: "1856-10-19",         // the Sultanate of Zanzibar, on Said's death
  GEA: "1885-02-27",              // the imperial charter for Peters's treaties in Usagara, Nguru, Useguha, and Ukami
  // The Great Lakes.
  KARAGWE: "1450-01-01",
  BUNYORO: "1500-01-01",          // Bunyoro-Kitara, at the end of the 15th century
  BUGESERA: "1500-01-01",
  GOMBA: "1625-01-01",            // Kateregga takes Gomba and Butambala from Bunyoro
  MPORORO: "1650-01-01",
  BURUNDI: "1680-01-01",          // Ntare I
  SINGO: "1725-01-01",            // Mawanda's Singo
  MPORORO_END: "1750-01-01",
  BUDDU: "1790-01-01",            // Jjunju (1780–1797) takes Buddu and Kooki from Bunyoro
  BUGESERA_END: "1799-01-01",     // Bugesera divided between Rwanda and Burundi
  NTARE2: "1800-01-01",           // Ntare II Rugamba's Burundi
  BWERA: "1820-01-01",            // Sekamanya (1814–1831) takes Bwera and Buwekula
  TORO: "1830-01-01",             // Kaboyo's Toro breaks from Bunyoro
  GISAKA: "1852-01-01",           // Rwanda takes Gisaka
  RWANDA_WEST: "1867-01-01",      // Rwabugiri's Rwanda reaches Kinyaga and Bugoyi
  EQUATORIA: "1874-01-01",        // Gordon's posts at Dufile; Egypt's Equatoria
  TORO_END: "1876-01-01",         // Toro back in Bunyoro
  // Tanzania's interior.
  SHAMBAA: "1730-01-01",          // Mbegha's Kilindi in the Usambara mountains
  KIMWERI: "1815-01-01",          // Kimweri ye Nyumbai's reign over the Bondei and the plains
  HEHE: "1855-01-01",             // Muyigumba unites the Hehe chiefdoms
  URAMBO: "1860-01-01",           // Mirambo's Urambo
  SONGEA: "1860-01-01",           // the Ngoni kingdoms at Songea
  KIMWERI_END: "1862-01-01",      // Kimweri dies; the kingdom divided
  URAMBO_END: "1884-12-02",       // Mirambo dies, and his state with him
  // The Kongo, Angola, and the Loango coast.
  NDONGO: "1500-01-01",           // the Ngola's Ndongo, Kongo's vassal
  LOANGO: "1550-01-01",
  MATAMBA_FREE: "1550-01-01",     // Matamba out of Kongo's orbit
  NDONGO_FREE: "1556-01-01",      // Ndongo's war with Kongo
  LUANDA: "1576-01-25",           // Paulo Dias de Novais founds Luanda
  MASSANGANO: "1583-01-01",       // the Portuguese fort at Massangano
  AMBACA: "1617-01-01",           // the presidio at Ambaca
  BENGUELA: "1617-01-01",         // Cerveira Pereira's Benguela
  KASANJE: "1620-01-01",          // the Imbangala's Kasanje on the Kwango
  NGOLA_HARI: "1626-01-01",       // the Portuguese put Ngola Hari over Ndongo
  NZINGA: "1631-01-01",           // Nzinga joins Matamba to Ndongo
  SOYO: "1641-01-01",             // Soyo its own state
  DUTCH: "1641-08-26",            // the Dutch take Luanda
  DUTCH_END: "1648-08-24",        // Salvador Correia de Sá retakes it
  NDONGO_END: "1671-01-01",       // Pungo Andongo falls; Ndongo in the colony
  BAILUNDO: "1700-01-01",
  VIYE: "1700-01-01",
  MATAMBA_PT: "1744-01-01",       // the treaty after the Portuguese invasion of 1744
  WAMBU: "1750-01-01",
  BAILUNDO_PT: "1770-01-01",
  VIYE_PT: "1778-01-01",          // the end of the first Portuguese–Ovimbundu war
  KWANYAMA: "1800-01-01",
  MOCAMEDES: "1840-01-01",
  AMBRIZ: "1855-01-01",
  KONGO_PT: "1857-01-01",         // Pedro V Portugal's vassal
  KAKONGO_PT: "1883-09-29",       // the treaty of Chinfuma at Landana
  NGOYO_PT: "1885-02-01",         // the treaty of Simulambuco
  // The Ogooué and the Congo.
  ORUNGU: "1790-01-01",
  GABON: "1843-06-11",            // Fort d'Aumale
  CAP_LOPEZ: "1862-01-01",        // the treaty of French sovereignty over Cap Lopez
  MAKOKO: "1880-09-10",           // the Makoko treaty
  BRAZZAVILLE: "1880-10-03",      // Brazza takes possession at Ncouna
  LOANGO_FR: "1883-03-12",        // the treaty with the Ma Loango
  CFS: "1885-07-01",              // the Congo Free State proclaimed at Vivi (the ceremonies at Banana followed on 18 and 19 July)
  // The savanna.
  LUBA: "1585-01-01",
  KUBA: "1625-01-01",
  LUNDA: "1665-01-01",
  LUBA_N: "1700-01-01",
  LUNDA_W: "1700-01-01",          // the Lunda empire's western chiefs (Kapenda ka Mulemba)
  YAKA: "1700-01-01",             // Kasongo Lunda
  KAZEMBE: "1740-01-01",
  LUBA_E: "1800-01-01",           // Kumwimba Ngombe's Luba on Lake Tanganyika
  YEKE: "1856-01-01",             // Msiri at Bunkeya
  MSIRI: "1891-12-21",            // the day after Msiri was killed at Bunkeya (20 December 1891)
  // Zambia and Malawi.
  MARAVI: "1480-01-01",
  UNDI: "1500-01-01",
  NGONDE: "1600-01-01",
  MUZURA: "1622-01-01",           // Kalonga Muzura conquers Lundu
  LOZI: "1650-01-01",
  BEMBA: "1700-01-01",
  LOZI_S: "1700-01-01",           // the Litungas over the whole floodplain
  MARAVI_END: "1720-01-01",       // the Maravi's chiefs go their own way
  BEMBA_W: "1800-01-01",          // Mukuka wa Malekano and Chilyamafwa push west and east
  KOLOLO_S: "1838-01-01",         // Sebetwane crosses the Zambezi
  KOLOLO: "1840-01-01",           // and takes the Lozi kingdom
  MBELWA: "1855-01-01",           // Mbelwa's Ngoni in Mzimba
  YAO: "1860-01-01",              // the Yao in the Shire highlands
  JUMBE: "1860-01-01",            // the Jumbe at Nkhotakota
  LOZI_BACK: "1864-08-01",        // the Lozi rising
  MAKOLOLO: "1864-01-01",         // Livingstone's Makololo chiefs on the lower Shire
  SOSOLA: "1868-01-01",           // the last Kalonga dies in battle with the Yao
  MPEZENI: "1870-01-01",          // Mpezeni's Ngoni at Chipata
  MASEKO: "1870-01-01",           // the Maseko Ngoni at Domwe
};

// The European states of the day, as build-eras.mjs's REGIMES names them, by year.
const ERAS = {
  france: [[1791, "Kingdom of France"], [1795, "French First Republic"], [1799, "French Directory"], [1804, "French Consulate"], [1814, "First French Empire"],
    [1847, "Bourbon Kingdom of France"], [1852, "French Second Republic"], [1870, "Second French Empire"], [9999, "French Third Republic"]],
};
// One owner's entries under regime g from one day up to (not including) another: the first entry carries `extra`, the later ones only
// the ruler, on 1 January of each year the regime's name changes.
const under = (g, from, to, extra) => {
  const y0 = +from.slice(0, 4), y1 = +to.slice(0, 4), eras = ERAS[g];
  const at = (y) => eras.find(([last]) => y <= last)[1];
  const out = [[from, { ...extra, ruler: at(y0) }]];
  for (const [last] of eras) if (last >= y0 && last + 1 <= y1 && `${last + 1}-01-01` < to) out.push([`${last + 1}-01-01`, { ruler: at(last + 1) }]);
  return out;
};

const O = {};
const own = (key, tl) => {
  if (O[key]) throw new Error("east-central: owner " + key + " twice");
  O[key] = tl.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
};
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };
const colony = (name, wiki, ruler) => ({ name, wiki, ruler, status: 1, people: 0 });
const prot = (ruler) => ({ ruler, status: 2 });
const PT = "Kingdom of Portugal";

// The Swahili coast.
own("PATE", [[START, state("Pate Sultanate", "Pate sultanate")]]);
own("MALINDI", [[START, state("Malindi", "Malindi")]]);
own("MOMBASA", [[START, state("Sultanate of Mombasa", "Mombasa")]]);
own("KILWA", [[START, state("Kilwa Sultanate")]]);
own("UNGUJA", [[START, state("Unguja", "Unguja")], [D.UNGUJA_PT, dep(PT)]]);
own("PTMOMBASA", [[D.MOMBASA_PT, colony("Portuguese Mombasa", "Fort Jesus", PT)]]);
own("PTKILWA", [[D.KILWA_PT, colony("Portuguese Kilwa", "Kilwa Sultanate", PT)]]);
own("MAZRUI", [[D.MAZRUI, state("Mombasa", "Mazrui")], [D.OWEN, prot("United Kingdom")], [D.OWEN_END, indep]]);
own("OMANI", [[D.OMAN, colony("Zanzibar", "Omani Empire", "Yarubid dynasty")], ["1744-01-01", { ruler: "Oman" }], ["1792-01-01", { ruler: "Sultanate of Muscat and Oman" }],
  [D.ZANZIBAR, { name: "Sultanate of Zanzibar", wiki: "Sultanate of Zanzibar", ruler: "", status: 0 }]]);
own("GEA", [[D.GEA, { name: "German East Africa", wiki: "German East Africa", ruler: "German Empire", status: 2, people: 0 }]]);

// The Great Lakes.
own("BUGANDA", [[START, state("Kingdom of Buganda", "Buganda")]]);
own("BUNYORO", [[D.BUNYORO, state("Bunyoro-Kitara", "Bunyoro")]]);
own("TORO", [[D.TORO, state("Tooro Kingdom")]]);
own("NKORE", [[START, state("Nkore", "Ankole")]]);
own("MPORORO", [[D.MPORORO, state("Mpororo")]]);
own("KARAGWE", [[D.KARAGWE, state("Kingdom of Karagwe", "Karagwe Kingdom")]]);
own("RWANDA", [[START, state("Kingdom of Rwanda")]]);
own("GISAKA", [[START, state("Gisaka", "Gisaka")]]);
own("BURUNDI", [[D.BURUNDI, state("Kingdom of Burundi")]]);
own("BUGESERA", [[D.BUGESERA, state("Kingdom of Bugesera")]]);
own("EQUATORIA", [[D.EQUATORIA, colony("Equatoria", "Equatoria", "Khedivate of Egypt")]]);

// Tanzania's interior.
own("SHAMBAA", [[D.SHAMBAA, state("Shambaa Kingdom", "Kilindi dynasty")]]);
own("HEHE", [[D.HEHE, state("Hehe Kingdom", "Hehe people")]]);
own("URAMBO", [[D.URAMBO, state("Urambo", "Mirambo")]]);
own("GWANGWARA", [[D.SONGEA, state("Gwangwara", "Ngoni people")]]);

// The Kongo, Angola, the Loango coast, the Ogooué, and the Pool.
own("KONGO", [[START, state("Kingdom of Kongo")], [D.KONGO_PT, dep(PT)]]);
own("SOYO", [[D.SOYO, state("County of Soyo", "Soyo")]]);
own("NGOYO", [[START, state("Kingdom of Ngoyo", "Ngoyo")], [D.NGOYO_PT, prot(PT)]]);
own("KAKONGO", [[START, state("Kingdom of Kakongo", "Kakongo")], [D.KAKONGO_PT, prot(PT)]]);
own("LOANGO", [[D.LOANGO, state("Kingdom of Loango")], [D.LOANGO_FR, prot("French Third Republic")]]);
own("TIO", [[START, state("Teke Kingdom", "Anziku Kingdom")], [D.MAKOKO, prot("French Third Republic")]]);
own("NDONGO", [[D.NDONGO, state("Kingdom of Ndongo", "Kingdom of Ndongo", dep("Kingdom of Kongo"))], [D.NDONGO_FREE, indep], [D.NGOLA_HARI, dep(PT)]]);
own("MATAMBA", [[START, state("Kingdom of Matamba", "Kingdom of Matamba", dep("Kingdom of Kongo"))], [D.MATAMBA_FREE, indep], [D.MATAMBA_PT, dep(PT)]]);
own("KASANJE", [[D.KASANJE, state("Kasanje Kingdom")]]);
own("ANGOLA", [[D.LUANDA, colony("Portuguese Angola", "Portuguese Angola", PT)]]);
own("DUTCHANGOLA", [[D.DUTCH, colony("Dutch Loango-Angola", "Dutch Loango-Angola", "Dutch Republic")]]);
own("BAILUNDO", [[D.BAILUNDO, state("Kingdom of Bailundo", "Bailundo (kingdom)")], [D.BAILUNDO_PT, dep(PT)]]);
own("VIYE", [[D.VIYE, state("Viye")], [D.VIYE_PT, dep(PT)]]);
own("WAMBU", [[D.WAMBU, state("Wambu", "Ovimbundu")]]);
own("KWANYAMA", [[D.KWANYAMA, state("Kwanyama Kingdom", "Oukwanyama")]]);
own("FRGABON", under("france", D.GABON, "1886-01-01", colony("French Gabon", "History of Gabon")));
own("ORUNGU", [[D.ORUNGU, state("Orungu", "Orungu people")]]);
own("FRCONGO", [[D.BRAZZAVILLE, colony("French Congo", "French Congo", "French Third Republic")]]);
// The Free State was Leopold II's, in personal union with Belgium: a dependency of the Kingdom of Belgium, as BACKDATE drew it and the rows
// from 1886 have it ("Belgium"), so its land does not change ruler on 1 January 1886 (integration of 17 December 2026).
own("CFS", [[D.CFS, state("Congo Free State", "Congo Free State", { ruler: "Kingdom of Belgium", status: 5 })]]);

// The colonies of the partition, named as CShapes names them from 1886 (the guide, section 3), each from the day the table first needs it.
const UK = "United Kingdom";
const pcol = (name, wiki, ruler, status = 2) => ({ name, wiki, ruler, status, people: 0 });
own("BEA", [["1886-11-01", pcol("British East Africa", "East Africa Protectorate", UK)]]);   // the Anglo-German agreement of 1 November 1886 gives Britain its sphere
own("UGA", [["1894-06-18", pcol("Uganda", "Uganda Protectorate", UK)]]);                   // the protectorate over Buganda, 18 June 1894
own("ZNZ", [["1890-07-01", pcol("Zanzibar", "Zanzibar Protectorate", UK)]]);              // the Heligoland–Zanzibar treaty, 1 July 1890
own("NYASA", [["1889-09-21", pcol("Nyasaland", "British Central Africa Protectorate", UK)]]); // the Shire Highlands protectorate; the whole protectorate from 14 May 1891
own("BSAC", [["1889-10-29", colony("Southern Rhodesia", "Company rule in Rhodesia", UK)]]);   // the Company's charter, as southern.mjs has it
// Northwestern and Northeastern Rhodesia: the Company's land north of the Zambezi, named as the rows from 1886 name it from 29 January
// 1900; from the charter, so that control before that day is written under that name (integration of 17 December 2026).
own("NWR", [["1889-10-29", pcol("Northwestern Rhodesia", "North-Western Rhodesia", UK)]]);
own("NER", [["1889-10-29", pcol("Northeastern Rhodesia", "North-Eastern Rhodesia", UK)]]);
own("NRH", [["1911-08-18", pcol("Northern Rhodesia", "Northern Rhodesia", UK, 1)]]);
own("BELCONGO", [["1908-11-15", colony("Belgian Congo", "Belgian Congo", "Belgium")]]);     // Belgium annexes the Free State, 15 November 1908

// The savanna.
own("KUBA", [[D.KUBA, state("Kuba Kingdom")]]);
own("LUBA", [[D.LUBA, state("Luba Empire")]]);
own("LUNDA", [[D.LUNDA, state("Lunda Empire")]]);
own("KAZEMBE", [[D.KAZEMBE, state("Kingdom of Kazembe", "Kazembe")]]);
own("YEKE", [[D.YEKE, state("Yeke Kingdom", "Msiri")]]);
own("YAKA", [[D.YAKA, state("Yaka kingdom", "Yaka people")]]);
own("KABARE", [[START, state("Kabare", "Shi people")]]);
own("LOZI", [[D.LOZI, state("Lozi Kingdom")]]);
own("KOLOLO", [[D.KOLOLO_S, state("Kololo Kingdom", "Kololo people")]]);
own("BEMBA", [[D.BEMBA, state("Bemba Kingdom", "Chitimukulu")]]);

// Zambia's east and Malawi.
own("UNDI", [[D.UNDI, state("Kingdom of Undi", "Maravi")]]);
own("MPEZENI", [[D.MPEZENI, state("Mpezeni's Ngoni", "Mpezeni")]]);
own("NGONDE", [[D.NGONDE, state("Ngonde Kingdom", "Kyungu")]]);
own("MARAVI", [[D.MARAVI, state("Maravi")]]);
own("LUNDU", [[START, state("Lundu", "Maravi")], [D.MUZURA, dep("Maravi")], [D.MARAVI_END, indep]]);
own("MBELWA", [[D.MBELWA, state("Ngoni Kingdom")]]);
own("MASEKO", [[D.MASEKO, state("Maseko Ngoni", "Ngoni people")]]);
own("JUMBE", [[D.JUMBE, state("Jumbe of Nkhotakota", "Nkhotakota")]]);
own("MAKOLOLO", [[D.MAKOLOLO, state("Makololo chiefs", "Makololo Chiefs (Malawi)")]]);

// The peoples.
for (const [k, name, wiki] of [
  ["SWAHILI", "Swahili", "Swahili people"], ["MIJIKENDA", "Mijikenda", "Mijikenda peoples"], ["TAITA", "Taita", "Taita people"], ["POKOMO", "Pokomo", "Pokomo people"],
  ["SOMALI", "Somali", "Somali people"], ["BORANA", "Borana", "Borana Oromo people"], ["MERU", "Meru", "Meru people"], ["KAMBA", "Kamba", "Kamba people"],
  ["KIKUYU", "Kikuyu", "Kikuyu people"], ["TURKANA", "Turkana", "Turkana people"], ["SAMBURU", "Samburu", "Samburu people"], ["MAASAI", "Maasai", "Maasai people"],
  ["KALENJIN", "Kalenjin", "Kalenjin people"], ["LUO", "Luo", "Luo people of Kenya and Tanzania"], ["GUSII", "Gusii", "Gusii people"], ["LUHYA", "Luhya", "Luhya people"],
  ["ZIGUA", "Zigua", "Zigua people"], ["SHAMBAA_P", "Shambaa", "Shambaa people"], ["ZARAMO", "Zaramo", "Zaramo people"], ["MWERA", "Mwera", "Mwera people"],
  ["MAKONDE", "Makonde", "Makonde people"], ["MAKUA", "Makua", "Makua people"], ["YAO", "Yao", "Yao people (East Africa)"], ["NDENDEULE", "Ndendeule", "Ndendeule people"],
  ["LUGURU", "Luguru", "Luguru people"], ["POGORO", "Pogoro", "Pogoro people"], ["CHAGGA", "Chaga", "Chaga people"], ["PARE", "Pare", "Pare people"],
  ["ARUSHA", "Arusha", "Arusha people"], ["IRAQW", "Iraqw", "Iraqw people"], ["GOGO", "Gogo", "Gogo people"], ["RANGI", "Rangi", "Rangi people"],
  ["TURU", "Nyaturu", "Nyaturu people"], ["HEHE_P", "Hehe", "Hehe people"], ["BENA", "Bena", "Bena people"], ["NYAKYUSA", "Nyakyusa", "Nyakyusa people"],
  ["SANGU", "Sangu", "Sangu people (Tanzania)"], ["FIPA", "Fipa", "Fipa people"], ["NYAMWEZI", "Nyamwezi", "Nyamwezi people"], ["HA", "Ha", "Ha people"],
  ["HAYA", "Haya", "Haya people"], ["ZINZA", "Zinza", "Zinza people"], ["SUKUMA", "Sukuma", "Sukuma people"], ["KURIA", "Kuria", "Kuria people"],
  ["NYORO", "Nyoro", "Nyoro people"], ["NYANKOLE", "Banyankole", "Banyankole"], ["HORORO", "Hororo", "Mpororo"], ["KIGA", "Kiga", "Kiga people"],
  ["SOGA", "Soga", "Soga people"], ["PADHOLA", "Jopadhola", "Jopadhola people"], ["GISU", "Gisu", "Gisu people"], ["ITESO", "Iteso", "Iteso people"],
  ["KARAMOJONG", "Karamojong", "Karamojong people"], ["LANGO", "Lango", "Lango people"], ["ACHOLI", "Acholi", "Acholi people"], ["MADI", "Madi", "Madi people"],
  ["LUGBARA", "Lugbara", "Lugbara people"], ["ALUR", "Alur", "Alur people"], ["BANYARWANDA", "Banyarwanda", "Banyarwanda"], ["BARUNDI", "Barundi", "Burundians"],
  ["YOMBE", "Yombe", "Yombe people"], ["TEKE", "Teke", "Teke people"], ["YAKA_P", "Yaka", "Yaka people"], ["PENDE", "Pende", "Pende people"],
  ["YANSI", "Yansi", "Yansi people"], ["SAKATA", "Sakata", "Sakata people"], ["KUBA_P", "Kuba", "Kuba people"], ["CHOKWE", "Chokwe", "Chokwe people"],
  ["LULUA", "Lulua", "Lulua people"], ["SONGYE", "Songye", "Songye people"], ["TETELA", "Tetela", "Tetela people"], ["LUBA_KP", "Luba-Kasai", "Luba-Kasai people"],
  ["LUBA_P", "Luba", "Luba people"], ["HEMBA", "Hemba", "Hemba people"], ["TABWA", "Tabwa", "Tabwa people"], ["LUNDA_P", "Lunda", "Lunda people"],
  ["SANGA", "Sanga", "Sanga people"], ["SHILA", "Shila", "Shila people"], ["KUSU", "Kusu", "Kusu people"], ["LEGA", "Lega", "Lega people"],
  ["NANDE", "Nande", "Nande people"], ["NYANGA", "Nyanga", "Nyanga people"], ["HUNDE", "Hunde", "Hunde people"], ["SHI", "Shi", "Shi people"],
  ["BEMBE", "Bembe", "Bembe people"], ["LOKELE", "Lokele", "Lokele people"], ["KOMO", "Komo", "Komo people"], ["MANGBETU", "Mangbetu", "Mangbetu people"],
  ["ZANDE", "Zande", "Zande people"], ["BOA", "Boa", "Boa people"], ["LENDU", "Lendu", "Lendu people"], ["MBUTI", "Mbuti", "Mbuti people"],
  ["NGBAKA", "Ngbaka", "Ngbaka people"], ["NGBANDI", "Ngbandi", "Ngbandi people"], ["NGOMBE", "Ngombe", "Ngombe people"], ["MONGO", "Mongo", "Mongo people"],
  ["VILI", "Vili", "Vili people"], ["KONGO_P", "Kongo", "Kongo people"], ["MBOCHI", "Mbochi", "Mbochi people"], ["KOTA", "Kota", "Kota people"],
  ["AKA", "Aka", "Aka people"], ["MPONGWE", "Mpongwe", "Mpongwe people"], ["MYENE", "Myene", "Myene people"], ["PUNU", "Punu", "Punu people"],
  ["NZEBI", "Nzebi", "Nzebi people"], ["FANG", "Fang", "Fang people"], ["MBUNDU", "Mbundu", "Mbundu people"], ["DEMBOS", "Dembos", "Dembos"],
  ["KISAMA", "Kisama", "Quiçama"], ["LIBOLO", "Libolo", "Libolo"], ["OVIMBUNDU", "Ovimbundu", "Ovimbundu"], ["NYANEKA", "Nyaneka", "Nyaneka-Nkhumbi"],
  ["HERERO", "Herero", "Herero people"], ["OVAMBO", "Ovambo", "Ovambo people"], ["KAVANGO", "Kavango", "Kavango people"], ["NGANGELA", "Ngangela", "Ngangela people"],
  ["LUVALE", "Luvale", "Luvale people"], ["MBUNDA", "Mbunda", "Mbunda people"], ["BISA", "Bisa", "Bisa people"], ["BEMBA_P", "Bemba", "Bemba people"],
  ["LUNGU", "Lungu", "Lungu people"], ["NAMWANGA", "Namwanga", "Namwanga people"], ["TUMBUKA", "Tumbuka", "Tumbuka people"], ["CHEWA", "Chewa", "Chewa people"],
  ["KUNDA", "Kunda", "Kunda people"], ["NSENGA", "Nsenga", "Nsenga people"], ["LAMBA", "Lamba", "Lamba people"], ["LALA", "Lala", "Lala people"],
  ["LENJE", "Lenje", "Lenje people"], ["SOLI", "Soli", "Soli people"], ["ILA", "Ila", "Ila people"], ["TONGA_Z", "Zambezi Tonga", "Tonga people (Zambia and Zimbabwe)"],
  ["LUYI", "Luyana", "Lozi people"], ["NKOYA", "Nkoya", "Nkoya people"], ["KAONDE", "Kaonde", "Kaonde people"], ["NGONDE_P", "Ngonde", "Ngonde people"],
  ["TONGA_M", "Nyasa Tonga", "Tonga people (Malawi)"], ["MANGANJA", "Mang'anja", "Nyanja people"],
]) own(k, [[START, people(name, wiki)]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
// The Congo's zones start as the table has always had them; the partition section at the end of the rows gives each its claim and its control.
const cod = (zones, ...parts) => add(zones, tl(...parts));
const Z = (c) => (z) => c + "/" + z;
const KEN = Z("KEN"), TZA = Z("TZA"), UGA = Z("UGA"), RWA = Z("RWA"), BDI = Z("BDI"), COD = Z("COD"), COG = Z("COG"), GAB = Z("GAB"), AGO = Z("AGO"),
  ZMB = Z("ZMB"), MWI = Z("MWI");

// Kenya.
add(KEN("MOMBASA"), tl("1445 MOMBASA", D.MOMBASA_PT + " PTMOMBASA", D.MOMBASA_REVOLT + " MOMBASA", D.MOMBASA_PT2 + " PTMOMBASA", D.OMAN + " OMANI",
  D.PT_1728 + " PTMOMBASA", D.OMAN_1729 + " OMANI", D.MAZRUI + " MAZRUI", D.MOMBASA_OMAN + " OMANI"));
add(KEN("LAMU"), tl("1445 PATE", D.SHELA + " OMANI"));
add(KEN("MALINDI"), tl("1445 MALINDI", D.MOMBASA_PT + " MIJIKENDA"));
add(KEN("MIJIKENDA"), tl("1445 MIJIKENDA"));
add(KEN("TAITA"), tl("1445 TAITA"));
add(KEN("POKOMO"), tl("1445 POKOMO"));
add(KEN("SOMALI"), tl("1445 SOMALI"));
add(KEN("BORANA"), tl("1445 BORANA"));
add(KEN("MERU"), tl("1445 MERU"));
add(KEN("KAMBA"), tl("1445 KAMBA"));
add(KEN("KIKUYU"), tl("1445 KIKUYU"));
add(KEN("TURKANA"), tl("1445 TURKANA"));
add(KEN("SAMBURU"), tl("1445 SAMBURU"));
add(KEN("MAASAI"), tl("1445 MAASAI"));
add([KEN("KALENJIN"), UGA("SEBEI")], tl("1445 KALENJIN"));
add([KEN("LUO"), TZA("LUO")], tl("1445 LUO"));
add(KEN("GUSII"), tl("1445 GUSII"));
add([KEN("LUHYA"), UGA("LUHYA")], tl("1445 LUHYA"));

// Tanzania's coast and islands.
add(TZA("ZANZIBAR"), tl("1445 UNGUJA", D.OMAN + " OMANI"));
add(TZA("PEMBA"), tl("1445 SWAHILI", D.OMAN + " OMANI", D.MAZRUI + " MAZRUI", D.PEMBA_OMAN + " OMANI"));
add([TZA("TANGA_C"), TZA("PWANI_C")], tl("1445 SWAHILI", D.SAID_COAST + " OMANI"));
add([TZA("KILWA")], tl("1445 KILWA", D.KILWA_PT + " PTKILWA", D.KILWA_FREE + " KILWA", D.KILWA_OMAN + " OMANI"));
add([TZA("MAFIA"), TZA("LINDI_C")], tl("1445 KILWA", D.KILWA_OMAN + " OMANI"));
add(TZA("USAMBARA"), tl("1445 SHAMBAA_P", D.SHAMBAA + " SHAMBAA"));
add(TZA("BONDEI"), tl("1445 SHAMBAA_P", D.KIMWERI + " SHAMBAA", D.KIMWERI_END + " SHAMBAA_P"));
// Peters's charter covered Usagara, Nguru, Useguha, and Ukami: a claim from 27 February 1885, control when the Reich took over (partition section).
add(TZA("ZIGUA"), tl("1445 ZIGUA", D.GEA + " ZIGUA claim:GEA"));
add(TZA("USAGARA"), tl("1445 LUGURU", D.GEA + " LUGURU claim:GEA"));
add(TZA("ZARAMO"), tl("1445 ZARAMO"));
add(TZA("POGORO"), tl("1445 POGORO"));
add(TZA("MWERA"), tl("1445 MWERA"));
add(TZA("MAKONDE"), tl("1445 MAKONDE"));
add(TZA("MAKUA"), tl("1445 MAKUA"));
add(TZA("YAO"), tl("1445 YAO"));
add(TZA("SONGEA"), tl("1445 NDENDEULE", D.SONGEA + " GWANGWARA"));

// Tanzania's interior.
add(TZA("CHAGGA"), tl("1445 CHAGGA"));
add(TZA("PARE"), tl("1445 PARE"));
add(TZA("ARUSHA"), tl("1445 ARUSHA"));
add(TZA("IRAQW"), tl("1445 IRAQW"));
add(TZA("MAASAI"), tl("1445 MAASAI"));
add(TZA("GOGO"), tl("1445 GOGO"));
add(TZA("RANGI"), tl("1445 RANGI"));
add(TZA("TURU"), tl("1445 TURU"));
add(TZA("HEHE"), tl("1445 HEHE_P", D.HEHE + " HEHE"));
add(TZA("BENA"), tl("1445 BENA"));
add(TZA("NYAKYUSA"), tl("1445 NYAKYUSA"));
add(TZA("SANGU"), tl("1445 SANGU"));
add(TZA("FIPA"), tl("1445 FIPA"));
add(TZA("URAMBO"), tl("1445 NYAMWEZI", D.URAMBO + " URAMBO", D.URAMBO_END + " NYAMWEZI"));
add(TZA("NYAMWEZI"), tl("1445 NYAMWEZI"));
add(TZA("HA"), tl("1445 HA"));
add(TZA("KARAGWE"), tl("1445 HAYA", D.KARAGWE + " KARAGWE"));
add(TZA("HAYA"), tl("1445 HAYA"));
add(TZA("ZINZA"), tl("1445 ZINZA"));
add(TZA("SUKUMA"), tl("1445 SUKUMA"));
add(TZA("KURIA"), tl("1445 KURIA"));

// Uganda.
add(UGA("BUGANDA"), tl("1445 BUGANDA"));
add(UGA("GOMBA"), tl("1445 NYORO", D.BUNYORO + " BUNYORO", D.GOMBA + " BUGANDA"));
add(UGA("SINGO"), tl("1445 NYORO", D.BUNYORO + " BUNYORO", D.SINGO + " BUGANDA"));
add(UGA("BUDDU"), tl("1445 NYORO", D.BUNYORO + " BUNYORO", D.BUDDU + " BUGANDA"));
add(UGA("BWERA"), tl("1445 NYORO", D.BUNYORO + " BUNYORO", D.BWERA + " BUGANDA"));
add(UGA("BUNYORO"), tl("1445 NYORO", D.BUNYORO + " BUNYORO"));
add(UGA("TORO"), tl("1445 NYORO", D.BUNYORO + " BUNYORO", D.TORO + " TORO", D.TORO_END + " BUNYORO"));
add(UGA("NKORE"), tl("1445 NKORE"));
add(UGA("MPORORO"), tl("1445 NYANKOLE", D.MPORORO + " MPORORO", D.MPORORO_END + " HORORO"));
add(UGA("KIGA"), tl("1445 KIGA"));
add(UGA("SOGA"), tl("1445 SOGA"));
add(UGA("PADHOLA"), tl("1445 PADHOLA"));
add(UGA("GISU"), tl("1445 GISU"));
add(UGA("ITESO"), tl("1445 ITESO"));
add(UGA("KARAMOJA"), tl("1445 KARAMOJONG"));
add(UGA("LANGO"), tl("1445 LANGO"));
add(UGA("ACHOLI"), tl("1445 ACHOLI"));
add(UGA("MADI"), tl("1445 MADI", D.EQUATORIA + " EQUATORIA"));
add(UGA("LUGBARA"), tl("1445 LUGBARA"));
add([UGA("ALUR"), COD("ALUR")], tl("1445 ALUR"));

// Rwanda and Burundi.
add(RWA("RWANDA"), tl("1445 RWANDA"));
add(RWA("GISAKA"), tl("1445 GISAKA", D.GISAKA + " RWANDA"));
add(RWA("WEST"), tl("1445 BANYARWANDA", D.RWANDA_WEST + " RWANDA"));
add(RWA("NORTH"), tl("1445 BANYARWANDA"));
add(BDI("NKOMA"), tl("1445 BARUNDI", D.BURUNDI + " BURUNDI"));
add(BDI("BUGESERA"), tl("1445 BARUNDI", D.BUGESERA + " BUGESERA", D.BUGESERA_END + " BURUNDI"));
add([BDI("EAST"), BDI("IMBO")], tl("1445 BARUNDI", D.NTARE2 + " BURUNDI"));

// The Kongo and the Pool.
cod(COD("KONGO"), "1445 KONGO");
cod(COD("NGOYO"), "1445 NGOYO");
cod(COD("YOMBE"), "1445 YOMBE");
add(AGO("YOMBE"), tl("1445 YOMBE"));
cod(COD("KINSHASA"), "1445 TIO");
// The Makoko's treaty of 10 September 1880 was ratified on 30 November 1882: from then France governed the Teke as its own (the table drew a protectorate to then).
add(COG("TIO"), tl("1445 TIO", "1882-11-30 FRCONGO"));
add(COG("BRAZZAVILLE"), tl("1445 TIO", D.BRAZZAVILLE + " FRCONGO"));
cod(COD("TEKE"), "1445 TEKE");
add([COG("TEKE_W"), GAB("TEKE")], tl("1445 TEKE"));

// The Congo basin.
cod(COD("YAKA"), "1445 YAKA_P", D.YAKA + " YAKA");
cod(COD("PENDE"), "1445 PENDE");
cod(COD("YANSI"), "1445 YANSI");
cod(COD("SAKATA"), "1445 SAKATA");
cod(COD("KUBA"), "1445 KUBA_P", D.KUBA + " KUBA");
cod(COD("CHOKWE_N"), "1445 PENDE");
cod(COD("LULUA"), "1445 LULUA");
cod(COD("SONGYE"), "1445 SONGYE");
cod(COD("TETELA"), "1445 TETELA");
cod(COD("LUBA_K"), "1445 LUBA_KP");
cod(COD("KUSU"), "1445 KUSU");
cod([COD("LEGA_M"), COD("LEGA")], "1445 LEGA");
cod(COD("NANDE"), "1445 NANDE");
cod(COD("NYANGA"), "1445 NYANGA");
cod(COD("HUNDE"), "1445 HUNDE");
cod(COD("KABARE"), "1445 KABARE");
cod(COD("SHI"), "1445 SHI");
cod(COD("BEMBE"), "1445 BEMBE");
cod(COD("LOKELE"), "1445 LOKELE");
cod(COD("KOMO"), "1445 KOMO");
cod(COD("MANGBETU"), "1445 MANGBETU");
cod(COD("ZANDE"), "1445 ZANDE");
cod(COD("BOA"), "1445 BOA");
cod(COD("LUGBARA"), "1445 LUGBARA");
cod(COD("LENDU"), "1445 LENDU");
cod(COD("MBUTI"), "1445 MBUTI");
cod(COD("NGBAKA"), "1445 NGBAKA");
cod(COD("NGBANDI"), "1445 NGBANDI");
cod(COD("NGOMBE"), "1445 NGOMBE");
cod(COD("MONGO"), "1445 MONGO");

// Katanga.
// The Luba's three zones: claim and control in the partition section below (tools/africa-partition.mjs).
add(COD("LUBA"), tl("1445 LUBA_P", D.LUBA + " LUBA"));
add(COD("LUBA_N"), tl("1445 HEMBA", D.LUBA_N + " LUBA"));
add(COD("LUBA_E"), tl("1445 TABWA", D.LUBA_E + " LUBA"));
cod(COD("LUNDA"), "1445 LUNDA_P", D.LUNDA + " LUNDA");
cod(COD("LUNDA_E"), "1445 LUNDA_P", D.LUNDA_W + " LUNDA");
cod(COD("KAZEMBE"), "1445 SHILA", D.KAZEMBE + " KAZEMBE");
// The partition: Msiri's own, under the Congo Free State's claim from its proclamation, until he was
// killed at Bunkeya by Stairs's expedition on 20 December 1891; the Free State's from the next day.
add(COD("YEKE"), tl("1445 SANGA", D.YEKE + " YEKE", D.CFS + " YEKE claim:CFS", D.MSIRI + " CFS"));

// The Republic of the Congo and Gabon.
add(COG("LOANGO"), tl("1445 VILI", D.LOANGO + " LOANGO", D.LOANGO_FR + " FRCONGO"));  // the treaty with the Ma Loango, 12 March 1883
add(COG("KONGO_P"), tl("1445 KONGO_P"));
add(COG("MBOCHI"), tl("1445 MBOCHI"));
add(COG("KOTA"), tl("1445 KOTA"));
add(COG("AKA"), tl("1445 AKA"));
add(GAB("ESTUAIRE"), tl("1445 MPONGWE", D.GABON + " FRGABON"));
add(GAB("ORUNGU"), tl("1445 MYENE", D.ORUNGU + " ORUNGU", D.CAP_LOPEZ + " FRGABON"));
add(GAB("MYENE"), tl("1445 MYENE"));
add(GAB("PUNU"), tl("1445 PUNU"));
add(GAB("NZEBI"), tl("1445 NZEBI"));
add(GAB("FANG"), tl("1445 FANG"));

// Angola.
add(AGO("NGOYO"), tl("1445 NGOYO"));
add(AGO("KAKONGO"), tl("1445 KAKONGO"));
add(AGO("SOYO"), tl("1445 KONGO", D.SOYO + " SOYO"));
add(AGO("KONGO"), tl("1445 KONGO"));
add(AGO("AMBRIZ"), tl("1445 KONGO", D.AMBRIZ + " ANGOLA"));
add(AGO("DEMBOS"), tl("1445 DEMBOS"));
add(AGO("KISAMA"), tl("1445 KISAMA"));
add(AGO("BENGO"), tl("1445 MBUNDU", D.NDONGO + " NDONGO", D.MASSANGANO + " ANGOLA"));
add(AGO("LUANDA"), tl("1445 KONGO", D.LUANDA + " ANGOLA", D.DUTCH + " DUTCHANGOLA", D.DUTCH_END + " ANGOLA"));
add(AGO("MASSANGANO"), tl("1445 MBUNDU", D.NDONGO + " NDONGO", D.MASSANGANO + " ANGOLA"));
add(AGO("AMBACA"), tl("1445 MBUNDU", D.NDONGO + " NDONGO", D.AMBACA + " ANGOLA"));
add(AGO("PUNGO"), tl("1445 MBUNDU", D.NDONGO + " NDONGO", D.NDONGO_END + " ANGOLA"));
add(AGO("MATAMBA"), tl("1445 MATAMBA"));
add(AGO("KASANJE"), tl("1445 MBUNDU", D.KASANJE + " KASANJE"));
add(AGO("SONGO"), tl("1445 MBUNDU"));
add(AGO("LIBOLO"), tl("1445 LIBOLO"));
add([AGO("SELES"), AGO("OVIMBUNDU")], tl("1445 OVIMBUNDU"));
add(AGO("BENGUELA"), tl("1445 OVIMBUNDU", D.BENGUELA + " ANGOLA"));
add(AGO("BAILUNDO"), tl("1445 OVIMBUNDU", D.BAILUNDO + " BAILUNDO"));
add(AGO("WAMBU"), tl("1445 OVIMBUNDU", D.WAMBU + " WAMBU"));
add(AGO("VIYE"), tl("1445 OVIMBUNDU", D.VIYE + " VIYE"));
add(AGO("NYANEKA"), tl("1445 NYANEKA"));
add(AGO("MOCAMEDES"), tl("1445 HERERO", D.MOCAMEDES + " ANGOLA"));
add(AGO("HERERO"), tl("1445 HERERO"));
add(AGO("KWANYAMA"), tl("1445 OVAMBO", D.KWANYAMA + " KWANYAMA"));
add(AGO("OVAMBO"), tl("1445 OVAMBO"));
add(AGO("KAVANGO"), tl("1445 KAVANGO"));
add(AGO("NGANGELA"), tl("1445 NGANGELA"));
add([AGO("LUVALE"), ZMB("LUVALE")], tl("1445 LUVALE"));
add(AGO("MBUNDA"), tl("1445 MBUNDA"));
add(AGO("CHOKWE"), tl("1445 CHOKWE"));
add(AGO("LUNDA_W"), tl("1445 LUNDA_P", D.LUNDA_W + " LUNDA"));

// Zambia.
add(ZMB("KAZEMBE"), tl("1445 SHILA", D.KAZEMBE + " KAZEMBE"));
add(ZMB("BISA"), tl("1445 BISA"));
add(ZMB("BEMBA"), tl("1445 BEMBA_P", D.BEMBA + " BEMBA"));
add(ZMB("BEMBA_W"), tl("1445 BEMBA_P", D.BEMBA_W + " BEMBA"));
add(ZMB("TABWA"), tl("1445 TABWA"));
add(ZMB("LUNGU"), tl("1445 LUNGU"));
add(ZMB("NAMWANGA"), tl("1445 NAMWANGA"));
add([ZMB("TUMBUKA"), MWI("RUMPHI")], tl("1445 TUMBUKA"));
add(ZMB("UNDI"), tl("1445 CHEWA", D.UNDI + " UNDI"));
add(ZMB("CHIPATA"), tl("1445 CHEWA", D.UNDI + " UNDI", D.MPEZENI + " MPEZENI"));
add(ZMB("KUNDA"), tl("1445 KUNDA"));
add(ZMB("NSENGA"), tl("1445 NSENGA"));
add(ZMB("LAMBA"), tl("1445 LAMBA"));
add(ZMB("LALA"), tl("1445 LALA"));
add(ZMB("LENJE"), tl("1445 LENJE"));
add(ZMB("SOLI"), tl("1445 SOLI"));
add(ZMB("ILA"), tl("1445 ILA"));
add(ZMB("TONGA"), tl("1445 TONGA_Z"));
add(ZMB("BULOZI"), tl("1445 LUYI", D.LOZI + " LOZI", D.KOLOLO + " KOLOLO", D.LOZI_BACK + " LOZI"));
add(ZMB("SESHEKE"), tl("1445 LUYI", D.LOZI_S + " LOZI", D.KOLOLO_S + " KOLOLO", D.LOZI_BACK + " LOZI"));
add(ZMB("NKOYA"), tl("1445 NKOYA"));
add(ZMB("LUNDA_S"), tl("1445 LUNDA_P", D.LUNDA_W + " LUNDA"));
add(ZMB("KAONDE"), tl("1445 KAONDE"));

// Malawi.
add(MWI("NGONDE"), tl("1445 NGONDE_P", D.NGONDE + " NGONDE"));
add(MWI("MZIMBA"), tl("1445 TUMBUKA", D.MBELWA + " MBELWA"));
add(MWI("TONGA"), tl("1445 TONGA_M"));
add(MWI("NKHOTAKOTA"), tl("1445 CHEWA", D.MARAVI + " MARAVI", D.MARAVI_END + " CHEWA", D.JUMBE + " JUMBE"));
add(MWI("KASUNGU"), tl("1445 CHEWA", D.MARAVI + " MARAVI", D.MARAVI_END + " CHEWA"));
add(MWI("MANKHAMBA"), tl("1445 CHEWA", D.MARAVI + " MARAVI", D.SOSOLA + " CHEWA"));
add(MWI("NTCHEU"), tl("1445 CHEWA", D.MARAVI + " MARAVI", D.MARAVI_END + " CHEWA", D.MASEKO + " MASEKO"));
add(MWI("LUNDU"), tl("1445 LUNDU", D.MAKOLOLO + " MAKOLOLO"));
add(MWI("MANGOCHI"), tl("1445 CHEWA", D.MARAVI + " MARAVI", D.MARAVI_END + " MANGANJA", D.YAO + " YAO"));
add(MWI("SHIRE"), tl("1445 MANGANJA", D.YAO + " YAO"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The partition of Africa (Noah, 16 and 17 December 2026; tools/africa-partition.mjs, docs/superpowers/specs/2026-12-17-chronia-africa-
// partition-design.md). Each zone's timeline runs on from 1885: the African state or people keeps the land, with the claimant colony named,
// from the day a power claimed it (a charter, a treaty with the ruler, an agreement between powers) to the day the power took control (its
// post, troops, or administrator governed there, or its protectorate was enforced); from that day the land is the colony's own. Dates are
// from the agents' memory, not looked up (the ledger says so); where a book gives only a year the day is 1 January of it, and where a
// zone could not be dated it has its district's general date with the words "date uncertain". The notes file lists the weakest.
const rowOf = (zone) => { const r = LAND.find(([zs]) => zs.includes(zone)); if (!r) throw new Error("east-central: no row for " + zone); return r; };
// A zone that shares its row with others in the early timeline gets a row of its own, so that it may part from them.
const alone = (zone) => {
  const r = rowOf(zone);
  if (r[0].length === 1) return r;
  r[0].splice(r[0].indexOf(zone), 1);
  const n = [[zone], r[1]];
  LAND.push(n);
  return n;
};
// The entries that carry a zone's timeline on past 1885: a claim (the owner with the claimant named, as the guide writes it), then control (`DATE COLONY`). Written out one
// zone at a time, with the event behind the day; the Congo Free State's claim is its proclamation, 1 July 1885, and Belgium's from
// 15 November 1908 takes over the claim on land still uncontrolled then.
const later = (zone, ...entries) => { const r = alone(zone); r[1] += "; " + entries.join("; "); };
// Kenya. The Company's claim on the Sultan's coast is the concession of 24 May 1888, on the rest the British sphere of the agreement of
// 1 November 1886; control is the Company's administration (CShapes begins British East Africa on 15 October 1888) or a post.
later("KEN/MOMBASA", "1888-05-24 OMANI claim:BEA", "1888-10-15 BEA");   // the Company took over the strip, October 1888
later("KEN/LAMU", "1888-05-24 OMANI claim:BEA", "1888-10-15 BEA");   // the Company took over the strip, October 1888
later("KEN/MALINDI", "1888-05-24 MIJIKENDA claim:BEA", "1888-10-15 BEA");   // the Company took over the strip, October 1888
later("KEN/MIJIKENDA", "1886-11-01 MIJIKENDA claim:BEA", "1895-07-01 BEA");   // the protectorate, 1 July 1895; date uncertain for the posts before it
later("KEN/TAITA", "1886-11-01 TAITA claim:BEA", "1895-07-01 BEA");   // the protectorate, 1 July 1895; date uncertain for the posts before it
later("KEN/POKOMO", "1886-11-01 POKOMO claim:BEA", "1895-07-01 BEA");   // the protectorate, 1 July 1895; date uncertain for the posts before it
later("KEN/MAASAI", "1886-11-01 MAASAI claim:BEA", "1895-07-01 BEA");   // the protectorate, 1 July 1895; date uncertain for the posts before it
later("KEN/KAMBA", "1886-11-01 KAMBA claim:BEA", "1889-01-01 BEA");   // Machakos, 1889 (date uncertain)
later("KEN/KIKUYU", "1886-11-01 KIKUYU claim:BEA", "1890-01-01 BEA");   // Dagoretti and the Kikuyu posts, from 1890
later("KEN/MERU", "1886-11-01 MERU claim:BEA", "1908-01-01 BEA");   // the Meru district, 1908 (date uncertain)
later("KEN/KALENJIN", "1886-11-01 KALENJIN claim:BEA", "1905-10-19 BEA");   // the Nandi: Koitalel killed, 19 October 1905
later("KEN/LUO", "1886-11-01 LUO claim:BEA", "1901-01-01 BEA");   // Kisumu and the railway, 1901 (date uncertain)
later("KEN/GUSII", "1886-11-01 GUSII claim:BEA", "1908-01-01 BEA");   // the Gusii, 1905 to 1908; control at the end (date uncertain)
later("KEN/LUHYA", "1886-11-01 LUHYA claim:BEA", "1894-01-01 BEA");   // Mumias, 1894 (date uncertain)
later("KEN/BORANA", "1886-11-01 BORANA claim:BEA", "1910-01-01 BEA");   // Marsabit, 1910 (date uncertain)
later("KEN/SAMBURU", "1886-11-01 SAMBURU claim:BEA", "1910-01-01 BEA");   // the northern frontier posts, 1910 (date uncertain)
later("KEN/SOMALI", "1886-11-01 SOMALI claim:BEA", "1912-01-01 BEA");   // Wajir and the north-east, 1912 (date uncertain)
later("KEN/TURKANA", "1886-11-01 TURKANA claim:BEA", "1918-01-01 BEA");   // Turkana not until after 1910; Lodwar, 1918 (date uncertain)

// Uganda. The claim is the British sphere of the agreement of 1 July 1890 (and Lugard's treaty at Mengo, 26 December 1890); the protectorate
// of 18 June 1894 is control where the ruler stayed in place, as CShapes draws Uganda from then.
later("UGA/BUGANDA", "1890-07-01 BUGANDA claim:BEA", "1894-06-18 UGA");   // the protectorate over Buganda
later("UGA/GOMBA", "1890-07-01 BUGANDA claim:BEA", "1894-06-18 UGA");   // the protectorate over Buganda
later("UGA/SINGO", "1890-07-01 BUGANDA claim:BEA", "1894-06-18 UGA");   // the protectorate over Buganda
later("UGA/BUDDU", "1890-07-01 BUGANDA claim:BEA", "1894-06-18 UGA");   // the protectorate over Buganda
later("UGA/BWERA", "1890-07-01 BUGANDA claim:BEA", "1894-06-18 UGA");   // the protectorate over Buganda
later("UGA/TORO", "1890-07-01 BUNYORO claim:BEA", "1894-06-18 UGA");   // Toro restored under Britain in 1891; the protectorate of 1894 covers it
later("UGA/BUNYORO", "1890-07-01 BUNYORO claim:BEA", "1899-04-09 UGA");   // Bunyoro invaded 1894; Kabarega taken, 9 April 1899
later("UGA/NKORE", "1890-07-01 NKORE claim:BEA", "1901-01-01 UGA");   // Ankole's agreement, 1901
later("UGA/MPORORO", "1890-07-01 HORORO claim:BEA", "1901-01-01 UGA");   // Mpororo with Ankole, 1901 (date uncertain)
later("UGA/KIGA", "1890-07-01 KIGA claim:BEA", "1908-01-01 UGA");   // Kigezi, 1908 (date uncertain)
later("UGA/SOGA", "1890-07-01 SOGA claim:BEA", "1895-01-01 UGA");   // Busoga, 1895
later("UGA/LUHYA", "1890-07-01 LUHYA claim:BEA", "1900-01-01 UGA");   // Bukedi, 1900 (date uncertain)
later("UGA/PADHOLA", "1890-07-01 PADHOLA claim:BEA", "1900-01-01 UGA");   // date uncertain
later("UGA/GISU", "1890-07-01 GISU claim:BEA", "1900-01-01 UGA");   // Bugisu, Kakungulu at Mbale, 1900 (date uncertain)
later("UGA/ITESO", "1890-07-01 ITESO claim:BEA", "1900-01-01 UGA");   // Teso, 1900 (date uncertain)
later("UGA/LANGO", "1890-07-01 LANGO claim:BEA", "1902-01-01 UGA");   // date uncertain
later("UGA/SEBEI", "1890-07-01 KALENJIN claim:BEA", "1910-01-01 UGA");   // date uncertain
later("UGA/ACHOLI", "1890-07-01 ACHOLI claim:BEA", "1910-01-01 UGA");   // the north from 1910
later("UGA/KARAMOJA", "1890-07-01 KARAMOJONG claim:BEA", "1912-01-01 UGA");   // the north from 1910 (date uncertain)
// The West Nile: Egypt's Equatoria ended when Emin Pasha left with Stanley, 10 April 1889; the Congo Free State leased the Lado Enclave
// from 12 May 1894 to 1910; the land then went to Uganda (1914, date uncertain).
later("UGA/MADI", "1889-04-10 MADI", "1890-07-01 MADI claim:BEA", "1894-05-12 MADI claim:CFS", "1910-01-01 MADI claim:BEA", "1914-01-01 UGA");
later("UGA/LUGBARA", "1890-07-01 LUGBARA claim:BEA", "1894-05-12 LUGBARA claim:CFS", "1910-01-01 LUGBARA claim:BEA", "1914-01-01 UGA");
later("UGA/ALUR", "1890-07-01 ALUR claim:BEA", "1894-05-12 ALUR claim:CFS", "1910-01-01 ALUR claim:BEA", "1914-01-01 UGA");

// Zanzibar. The Sultan's islands are the British protectorate's from 1 July 1890 (CShapes draws Zanzibar from that day).
later("TZA/ZANZIBAR", "1890-07-01 ZNZ");
later("TZA/PEMBA", "1890-07-01 ZNZ");

// German East Africa. The charter of 27 February 1885 (Usagara, Nguru, Useguha, Ukami); the sphere of 1 November 1886 for the east, the
// agreement of 1 July 1890 for the west; the lease of the Sultan's coast from 28 April 1888 and its purchase, 20 October 1890.
later("TZA/ZIGUA", "1891-01-01 GEA");   // the Reich takes over from the Company, 1 January 1891 (after Abushiri's rising, 1888 to 1890)
later("TZA/USAGARA", "1891-01-01 GEA");   // the same
later("TZA/TANGA_C", "1888-04-28 OMANI claim:GEA", "1890-10-20 GEA");   // the strip bought, 20 October 1890 (day uncertain)
later("TZA/PWANI_C", "1888-04-28 OMANI claim:GEA", "1890-10-20 GEA");   // the strip bought, 20 October 1890 (day uncertain)
later("TZA/KILWA", "1888-04-28 OMANI claim:GEA", "1890-10-20 GEA");   // the strip bought, 20 October 1890 (day uncertain)
later("TZA/MAFIA", "1888-04-28 OMANI claim:GEA", "1890-10-20 GEA");   // the strip bought, 20 October 1890 (day uncertain)
later("TZA/LINDI_C", "1888-04-28 OMANI claim:GEA", "1890-10-20 GEA");   // the strip bought, 20 October 1890 (day uncertain)
later("TZA/USAMBARA", "1886-11-01 SHAMBAA claim:GEA", "1893-01-01 GEA");   // date uncertain
later("TZA/BONDEI", "1886-11-01 SHAMBAA_P claim:GEA", "1890-10-20 GEA");   // with the coast it was held from (date uncertain)
later("TZA/ZARAMO", "1886-11-01 ZARAMO claim:GEA", "1891-01-01 GEA");   // behind Dar es Salaam (date uncertain)
later("TZA/POGORO", "1886-11-01 POGORO claim:GEA", "1898-01-01 GEA");   // Mahenge (date uncertain)
later("TZA/MWERA", "1886-11-01 MWERA claim:GEA", "1895-01-01 GEA");   // date uncertain
later("TZA/MAKONDE", "1886-11-01 MAKONDE claim:GEA", "1899-01-01 GEA");   // date uncertain
later("TZA/MAKUA", "1886-11-01 MAKUA claim:GEA", "1899-01-01 GEA");   // date uncertain
later("TZA/YAO", "1886-11-01 YAO claim:GEA", "1895-01-01 GEA");   // date uncertain
later("TZA/SONGEA", "1886-11-01 GWANGWARA claim:GEA", "1897-01-01 GEA");   // the Ngoni of Songea, 1897
later("TZA/CHAGGA", "1886-11-01 CHAGGA claim:GEA", "1893-01-01 GEA");   // Meli and the Chagga, 1893
later("TZA/PARE", "1886-11-01 PARE claim:GEA", "1895-01-01 GEA");   // date uncertain
later("TZA/ARUSHA", "1886-11-01 ARUSHA claim:GEA", "1900-01-01 GEA");   // date uncertain
later("TZA/IRAQW", "1886-11-01 IRAQW claim:GEA", "1906-01-01 GEA");   // date uncertain
later("TZA/MAASAI", "1886-11-01 MAASAI claim:GEA", "1900-01-01 GEA");   // date uncertain
later("TZA/GOGO", "1886-11-01 GOGO claim:GEA", "1891-01-01 GEA");   // Mpwapwa (date uncertain)
later("TZA/RANGI", "1886-11-01 RANGI claim:GEA", "1900-01-01 GEA");   // Kondoa (date uncertain)
later("TZA/HEHE", "1886-11-01 HEHE claim:GEA", "1894-10-30 GEA");   // Kalenga stormed, 30 October 1894 (Mkwawa killed himself 19 July 1898)
later("TZA/TURU", "1890-07-01 TURU claim:GEA", "1898-01-01 GEA");   // date uncertain
later("TZA/BENA", "1890-07-01 BENA claim:GEA", "1897-01-01 GEA");   // date uncertain
later("TZA/NYAKYUSA", "1890-07-01 NYAKYUSA claim:GEA", "1893-01-01 GEA");   // date uncertain
later("TZA/SANGU", "1890-07-01 SANGU claim:GEA", "1894-01-01 GEA");   // date uncertain
later("TZA/FIPA", "1890-07-01 FIPA claim:GEA", "1895-01-01 GEA");   // date uncertain
later("TZA/URAMBO", "1890-07-01 NYAMWEZI claim:GEA", "1893-01-01 GEA");   // Tabora and Isike's defeat, January 1893
later("TZA/NYAMWEZI", "1890-07-01 NYAMWEZI claim:GEA", "1893-01-01 GEA");   // the same
later("TZA/HA", "1890-07-01 HA claim:GEA", "1892-01-01 GEA");   // Ujiji (date uncertain)
later("TZA/KARAGWE", "1890-07-01 KARAGWE claim:GEA", "1891-01-01 GEA");   // Bukoba, 1890; set to 1 January 1891 so that the claim of 1 July 1890 comes first
later("TZA/HAYA", "1890-07-01 HAYA claim:GEA", "1891-01-01 GEA");   // the same
later("TZA/ZINZA", "1890-07-01 ZINZA claim:GEA", "1891-01-01 GEA");   // Biharamulo (date uncertain)
later("TZA/SUKUMA", "1890-07-01 SUKUMA claim:GEA", "1891-01-01 GEA");   // Mwanza, 1890; set as for Bukoba
later("TZA/KURIA", "1890-07-01 KURIA claim:GEA", "1905-01-01 GEA");   // date uncertain
later("TZA/LUO", "1890-07-01 LUO claim:GEA", "1905-01-01 GEA");   // the Mara (date uncertain)
later("BDI/NKOMA", "1890-07-01 BURUNDI claim:GEA", "1903-01-01 GEA");   // Mwezi Gisabo at the treaty of Kiganda, 1903
later("BDI/BUGESERA", "1890-07-01 BURUNDI claim:GEA", "1903-01-01 GEA");   // Mwezi Gisabo at the treaty of Kiganda, 1903
later("BDI/EAST", "1890-07-01 BURUNDI claim:GEA", "1903-01-01 GEA");   // Mwezi Gisabo at the treaty of Kiganda, 1903
later("BDI/IMBO", "1890-07-01 BURUNDI claim:GEA", "1896-01-01 GEA");   // Usumbura, 1896
later("RWA/RWANDA", "1890-07-01 RWANDA claim:GEA", "1907-01-01 GEA");   // the Residency of Kigali, 1907
later("RWA/GISAKA", "1890-07-01 RWANDA claim:GEA", "1907-01-01 GEA");   // the Residency of Kigali, 1907
later("RWA/WEST", "1890-07-01 RWANDA claim:GEA", "1907-01-01 GEA");   // the Residency of Kigali, 1907
later("RWA/NORTH", "1890-07-01 BANYARWANDA claim:GEA", "1907-01-01 GEA");   // the Residency of Kigali, 1907

// The Congo Free State. The claim is its proclamation on 1 July 1885 (the treaties of 1884 and 1885 with the powers come before it, but
// the table's owner of that name begins that day); control is the day a station or the Force Publique held the district.
later("COD/KONGO", "1885-07-01 CFS");   // Vivi, Boma, Banana, and Léopoldville (1881): held before the proclamation
later("COD/NGOYO", "1885-07-01 CFS");   // Vivi, Boma, Banana, and Léopoldville (1881): held before the proclamation
later("COD/YOMBE", "1885-07-01 CFS");   // Vivi, Boma, Banana, and Léopoldville (1881): held before the proclamation
later("COD/KINSHASA", "1885-07-01 CFS");   // Vivi, Boma, Banana, and Léopoldville (1881): held before the proclamation
later("COD/TEKE", "1885-07-01 CFS");   // Bolobo and Kwamouth; Luluabourg, 1884 (dates uncertain)
later("COD/LULUA", "1885-07-01 CFS");   // Bolobo and Kwamouth; Luluabourg, 1884 (dates uncertain)
later("COD/YANSI", "1885-07-01 YANSI claim:CFS", "1890-01-01 CFS");   // dates uncertain
later("COD/SAKATA", "1885-07-01 SAKATA claim:CFS", "1890-01-01 CFS");   // dates uncertain
later("COD/MONGO", "1885-07-01 MONGO claim:CFS", "1890-01-01 CFS");   // dates uncertain
later("COD/NGBANDI", "1885-07-01 NGBANDI claim:CFS", "1890-01-01 CFS");   // dates uncertain
later("COD/YAKA", "1885-07-01 YAKA claim:CFS", "1895-01-01 CFS");   // date uncertain
later("COD/PENDE", "1885-07-01 PENDE claim:CFS", "1895-01-01 CFS");   // date uncertain
later("COD/CHOKWE_N", "1885-07-01 PENDE claim:CFS", "1895-01-01 CFS");   // date uncertain
later("COD/KUBA", "1885-07-01 KUBA claim:CFS", "1900-01-01 CFS");   // the Kuba raided, 1899 to 1900
later("COD/TETELA", "1885-07-01 TETELA claim:CFS", "1892-01-01 CFS");   // Lusambo and the Sankuru (date uncertain)
later("COD/LUBA_K", "1885-07-01 LUBA_KP claim:CFS", "1892-01-01 CFS");   // Lusambo and the Sankuru (date uncertain)
later("COD/SONGYE", "1885-07-01 SONGYE claim:CFS", "1893-01-01 CFS");   // date uncertain
later("COD/BEMBE", "1885-07-01 BEMBE claim:CFS", "1893-01-01 CFS");   // date uncertain
later("COD/NGOMBE", "1885-07-01 NGOMBE claim:CFS", "1893-01-01 CFS");   // date uncertain
later("COD/KUSU", "1885-07-01 KUSU claim:CFS", "1893-04-22 CFS");   // Kasongo, 22 April 1893, the end of the war with the Swahili-Arabs (1892 to 1894)
later("COD/LEGA_M", "1885-07-01 LEGA claim:CFS", "1894-01-01 CFS");   // Kasongo, 22 April 1893, the end of the war with the Swahili-Arabs (1892 to 1894)
later("COD/LEGA", "1885-07-01 LEGA claim:CFS", "1894-01-01 CFS");   // Kasongo, 22 April 1893, the end of the war with the Swahili-Arabs (1892 to 1894)
later("COD/LOKELE", "1885-07-01 LOKELE claim:CFS", "1894-01-01 CFS");   // Stanley Falls retaken (date uncertain)
later("COD/KOMO", "1885-07-01 KOMO claim:CFS", "1894-01-01 CFS");   // Stanley Falls retaken (date uncertain)
later("COD/MANGBETU", "1885-07-01 MANGBETU claim:CFS", "1891-01-01 CFS");   // the Mangbetu from 1891
later("COD/ZANDE", "1885-07-01 ZANDE claim:CFS", "1895-01-01 CFS");   // the Zande sultans submitted between the 1890s and 1912 (date uncertain)
later("COD/BOA", "1885-07-01 BOA claim:CFS", "1895-01-01 CFS");   // the Zande sultans submitted between the 1890s and 1912 (date uncertain)
later("COD/NGBAKA", "1885-07-01 NGBAKA claim:CFS", "1895-01-01 CFS");   // the Zande sultans submitted between the 1890s and 1912 (date uncertain)
later("COD/NANDE", "1885-07-01 NANDE claim:CFS", "1900-01-01 CFS");   // Kivu (date uncertain)
later("COD/NYANGA", "1885-07-01 NYANGA claim:CFS", "1900-01-01 CFS");   // Kivu (date uncertain)
later("COD/HUNDE", "1885-07-01 HUNDE claim:CFS", "1900-01-01 CFS");   // Kivu (date uncertain)
later("COD/KABARE", "1885-07-01 KABARE claim:CFS", "1900-01-01 CFS");   // Kivu (date uncertain)
later("COD/SHI", "1885-07-01 SHI claim:CFS", "1900-01-01 CFS");   // Kivu (date uncertain)
later("COD/LUGBARA", "1885-07-01 LUGBARA claim:CFS", "1900-01-01 CFS");   // Ituri and the Uele's east (date uncertain)
later("COD/ALUR", "1885-07-01 ALUR claim:CFS", "1900-01-01 CFS");   // Ituri and the Uele's east (date uncertain)
later("COD/LENDU", "1885-07-01 LENDU claim:CFS", "1900-01-01 CFS");   // Ituri and the Uele's east (date uncertain)
later("COD/MBUTI", "1885-07-01 MBUTI claim:CFS", "1908-11-15 MBUTI claim:BELCONGO", "1912-01-01 BELCONGO");   // the Ituri forest (date uncertain)
later("COD/LUBA", "1885-07-01 LUBA claim:CFS", "1900-01-01 CFS");   // the Luba heartland (Kasongo Nyembo went on resisting to 1917: date uncertain)
later("COD/LUBA_N", "1885-07-01 LUBA claim:CFS", "1893-01-01 CFS");   // Kongolo and the lake shore (date uncertain)
later("COD/LUBA_E", "1885-07-01 LUBA claim:CFS", "1893-01-01 CFS");   // Kongolo and the lake shore (date uncertain)
later("COD/LUNDA", "1885-07-01 LUNDA claim:CFS", "1900-01-01 CFS");   // the Lunda and Kazembe (date uncertain)
later("COD/LUNDA_E", "1885-07-01 LUNDA claim:CFS", "1898-01-01 CFS");   // the Lunda and Kazembe (date uncertain)
later("COD/KAZEMBE", "1885-07-01 KAZEMBE claim:CFS", "1899-01-01 CFS");   // the Lunda and Kazembe (date uncertain)


// The French Congo and Gabon. The claim is the convention with the Association of 5 February 1885 (Brazza's treaties; the Makoko's of
// 10 September 1880 was ratified on 30 November 1882, which is control of the Teke above).
later("COG/KONGO_P", "1885-02-05 KONGO_P claim:FRCONGO", "1890-01-01 FRCONGO");   // date uncertain
later("COG/TEKE_W", "1885-02-05 TEKE claim:FRCONGO", "1890-01-01 FRCONGO");   // date uncertain
later("COG/MBOCHI", "1885-02-05 MBOCHI claim:FRCONGO", "1890-01-01 FRCONGO");   // the Alima and Mossaka posts (date uncertain)
later("COG/KOTA", "1885-02-05 KOTA claim:FRCONGO", "1895-01-01 FRCONGO");   // date uncertain
later("COG/AKA", "1885-02-05 AKA claim:FRCONGO", "1899-01-01 FRCONGO");   // the concessions of 1899 (date uncertain)
later("GAB/MYENE", "1885-02-05 MYENE claim:FRGABON", "1890-01-01 FRGABON");   // the Ogooué (date uncertain)
later("GAB/PUNU", "1885-02-05 PUNU claim:FRGABON", "1895-01-01 FRGABON");   // date uncertain
later("GAB/NZEBI", "1885-02-05 NZEBI claim:FRGABON", "1895-01-01 FRGABON");   // date uncertain
later("GAB/TEKE", "1885-02-05 TEKE claim:FRGABON", "1890-01-01 FRGABON");   // Franceville (date uncertain)
later("GAB/FANG", "1885-02-05 FANG claim:FRGABON", "1905-01-01 FRGABON");   // the north (date uncertain)

// Angola. The coast was long Portuguese. The claims are the treaty with France of 12 May 1886 (north and centre), the treaty with Germany
// of 30 December 1886 (south), the Anglo-Portuguese treaty of 11 June 1891 and the Luso-Congolese one of 25 May 1891 (east).
later("AGO/KAKONGO", "1883-09-29 ANGOLA");   // the treaty of Chinfuma, Landana
later("AGO/NGOYO", "1885-02-01 ANGOLA");   // the treaty of Simulambuco, 1 February 1885
later("AGO/YOMBE", "1885-02-01 ANGOLA");   // the same (Cabinda)
later("AGO/SOYO", "1886-05-12 SOYO claim:ANGOLA", "1890-01-01 ANGOLA");   // date uncertain
later("AGO/KONGO", "1886-05-12 KONGO claim:ANGOLA", "1914-01-01 ANGOLA");   // Kongo a vassal from 1888; the king's rule ended after the rising of 1913 to 1914 (date uncertain)
later("AGO/DEMBOS", "1886-05-12 DEMBOS claim:ANGOLA", "1910-01-01 ANGOLA");   // the Dembos, 1907 to 1910
later("AGO/KISAMA", "1886-05-12 KISAMA claim:ANGOLA", "1910-01-01 ANGOLA");   // date uncertain
later("AGO/MATAMBA", "1886-05-12 MATAMBA claim:ANGOLA", "1890-01-01 ANGOLA");   // date uncertain
later("AGO/KASANJE", "1886-05-12 KASANJE claim:ANGOLA", "1910-01-01 ANGOLA");   // the kingdom ended in 1910 (date uncertain)
later("AGO/SONGO", "1886-05-12 MBUNDU claim:ANGOLA", "1898-01-01 ANGOLA");   // date uncertain
later("AGO/LIBOLO", "1886-05-12 LIBOLO claim:ANGOLA", "1907-01-01 ANGOLA");   // date uncertain
later("AGO/SELES", "1886-05-12 OVIMBUNDU claim:ANGOLA", "1903-01-01 ANGOLA");   // the Bailundo war, 1902 to 1903
later("AGO/OVIMBUNDU", "1886-05-12 OVIMBUNDU claim:ANGOLA", "1903-01-01 ANGOLA");   // the Bailundo war, 1902 to 1903
later("AGO/WAMBU", "1886-05-12 WAMBU claim:ANGOLA", "1903-01-01 ANGOLA");   // the Bailundo war, 1902 to 1903
later("AGO/BAILUNDO", "1886-05-12 BAILUNDO claim:ANGOLA", "1903-01-01 ANGOLA");   // the Bailundo war, 1902 to 1903
later("AGO/VIYE", "1886-05-12 VIYE claim:ANGOLA", "1890-01-01 ANGOLA");   // Bié, 1890
later("AGO/NYANEKA", "1886-12-30 NYANEKA claim:ANGOLA", "1898-01-01 ANGOLA");   // date uncertain
later("AGO/HERERO", "1886-12-30 HERERO claim:ANGOLA", "1910-01-01 ANGOLA");   // date uncertain
later("AGO/OVAMBO", "1886-12-30 OVAMBO claim:ANGOLA", "1907-01-01 ANGOLA");   // the Cuamato, 1907
later("AGO/KWANYAMA", "1886-12-30 KWANYAMA claim:ANGOLA", "1917-02-06 ANGOLA");   // Mandume killed, 6 February 1917
later("AGO/KAVANGO", "1886-12-30 KAVANGO claim:ANGOLA", "1910-01-01 ANGOLA");   // date uncertain
later("AGO/NGANGELA", "1891-06-11 NGANGELA claim:ANGOLA", "1900-01-01 ANGOLA");   // date uncertain
later("AGO/MBUNDA", "1891-06-11 MBUNDA claim:ANGOLA", "1905-01-01 ANGOLA");   // after the arbitration of 1905 (date uncertain)
later("AGO/LUVALE", "1891-06-11 LUVALE claim:ANGOLA", "1900-01-01 ANGOLA");   // date uncertain
later("AGO/CHOKWE", "1891-05-25 CHOKWE claim:ANGOLA", "1900-01-01 ANGOLA");   // Moxico and the Lunda (date uncertain)
later("AGO/LUNDA_W", "1891-05-25 LUNDA claim:ANGOLA", "1900-01-01 ANGOLA");   // date uncertain

// Zambia. The Company's claim is its charter of 29 October 1889 (the Lochner concession with Lewanika, 27 June 1890, is a claim of the
// same land); CShapes draws no colony there before 29 January 1900, so control before then is written as the Company's own.
later("ZMB/KAZEMBE", "1889-10-29 KAZEMBE claim:BSAC", "1899-01-01 NER");   // Kazembe, 1899
later("ZMB/BEMBA", "1889-10-29 BEMBA claim:BSAC", "1899-01-01 NER");   // the Bemba, 1896 to 1899
later("ZMB/BEMBA_W", "1889-10-29 BEMBA claim:BSAC", "1899-01-01 NER");   // the Bemba, 1896 to 1899
later("ZMB/BISA", "1889-10-29 BISA claim:BSAC", "1900-01-29 NER");   // date uncertain
later("ZMB/TABWA", "1889-10-29 TABWA claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/LUNGU", "1889-10-29 LUNGU claim:BSAC", "1893-01-01 NER");   // Abercorn (date uncertain)
later("ZMB/NAMWANGA", "1889-10-29 NAMWANGA claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/TUMBUKA", "1889-10-29 TUMBUKA claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/UNDI", "1889-10-29 UNDI claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/CHIPATA", "1889-10-29 MPEZENI claim:BSAC", "1898-01-01 NER");   // Mpezeni's Ngoni, January 1898
later("ZMB/KUNDA", "1889-10-29 KUNDA claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/NSENGA", "1889-10-29 NSENGA claim:BSAC", "1899-01-01 NER");   // date uncertain
later("ZMB/LALA", "1889-10-29 LALA claim:BSAC", "1900-01-29 NER");   // date uncertain
later("ZMB/LAMBA", "1889-10-29 LAMBA claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/LENJE", "1889-10-29 LENJE claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/SOLI", "1889-10-29 SOLI claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/ILA", "1889-10-29 ILA claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/TONGA", "1889-10-29 TONGA_Z claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/NKOYA", "1889-10-29 NKOYA claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/LUNDA_S", "1889-10-29 LUNDA claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/LUVALE", "1889-10-29 LUVALE claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/KAONDE", "1889-10-29 KAONDE claim:BSAC", "1900-01-29 NWR");   // date uncertain; the Company's posts came in 1897 to 1899
later("ZMB/BULOZI", "1889-10-29 LOZI claim:BSAC", "1900-01-29 NWR");   // the Company's resident, 1897; the order of 1899 to 1900
later("ZMB/SESHEKE", "1889-10-29 LOZI claim:BSAC", "1900-01-29 NWR");   // the Company's resident, 1897; the order of 1899 to 1900

// Malawi. The Shire Highlands protectorate of 21 September 1889; the British Central Africa Protectorate of 14 May 1891 for the rest.
later("MWI/SHIRE", "1889-09-21 YAO claim:NYASA", "1891-06-10 NYASA");   // the Yao wars, 1891 to 1895: Zomba held from 1891
later("MWI/LUNDU", "1889-09-21 MAKOLOLO claim:NYASA", "1891-06-10 NYASA");   // the lower Shire (date uncertain)
later("MWI/MANGOCHI", "1889-09-21 YAO claim:NYASA", "1893-01-01 NYASA");   // Fort Johnston and the Yao chiefs (date uncertain)
later("MWI/NTCHEU", "1889-09-21 MASEKO claim:NYASA", "1896-01-01 NYASA");   // Gomani's Ngoni, 1896
later("MWI/MANKHAMBA", "1889-09-21 CHEWA claim:NYASA", "1896-01-01 NYASA");   // date uncertain
later("MWI/NKHOTAKOTA", "1891-05-14 JUMBE claim:NYASA", "1895-01-01 NYASA");   // the Jumbe (date uncertain)
later("MWI/KASUNGU", "1891-05-14 CHEWA claim:NYASA", "1898-01-01 NYASA");   // date uncertain
later("MWI/NGONDE", "1891-05-14 NGONDE claim:NYASA", "1895-12-03 NYASA");   // Mlozi hanged, 3 December 1895
later("MWI/RUMPHI", "1891-05-14 TUMBUKA claim:NYASA", "1895-12-03 NYASA");   // Mlozi hanged, 3 December 1895
later("MWI/MZIMBA", "1891-05-14 MBELWA claim:NYASA", "1904-01-01 NYASA");   // Mbelwa's Ngoni (date uncertain)
later("MWI/TONGA", "1891-05-14 TONGA_M claim:NYASA", "1896-01-01 NYASA");   // date uncertain

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function ecRows() {
  return LAND.map(([zones, t]) => {
    // Entries are read by tools/africa-partition.mjs, which keeps a claim.
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("east-central: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("east-central: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("east-central: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885.
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : isPartitioned(per) ? toDay(PARTITION_TO) : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("east-central: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const ecOwners = () => O;

export function buildEastCentral(env) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = ecRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("east-central: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("east-central: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("east-central: zones in no row: " + missing.join(", "));
  const days = new Set([toDay(START), toDay(END) + 1]);
  for (const b of blocks) for (const p of b.per) days.add(p.a);
  for (const key of Object.keys(O)) for (const [from] of O[key]) { const d = toDay(from); if (d > toDay(START) && d <= toDay(END)) days.add(d); }
  const cuts = [...days].sort((x, y) => x - y);
  const open = new Map(), raw = [];
  for (let n = 0; n + 1 < cuts.length; n++) {
    const a = cuts[n], b = cuts[n + 1] - 1, byOwner = new Map();
    for (const blk of blocks) {
      const p = blk.per.find((q) => q.a <= a && a <= q.b);
      if (!p) continue;
      if (!byOwner.has(p.k)) byOwner.set(p.k, []);
      byOwner.get(p.k).push(...blk.items);
    }
    for (const [k, items] of byOwner) {
      const at = attrAt(k, a), sig = JSON.stringify(at) + "|" + items.slice().sort((x, y) => x - y).join(",");
      const r = open.get(k);
      if (r && r.sig === sig && r.b === a - 1) { r.b = b; continue; }
      const row = { k, at, items, a, b, sig };
      raw.push(row);
      open.set(k, row);
    }
  }
  const shapes = new Map();
  const shapeOf = (items) => {
    const key = items.slice().sort((x, y) => x - y).join(",");
    if (!shapes.has(key)) shapes.set(key, rewind(polysOf(client.merge(topo, items.map((i) => geoms[i])))));
    return shapes.get(key);
  };
  const end = toDay(END), spans = [];
  for (const r of raw) {
    let [first, last] = yearsOf(r.a, r.b);
    if (first > last && r.a >= BY_DAY && r.b - r.a >= 6) last = first;
    if (first > last) { log(r.at.name + " " + isoOf(r.a) + " to " + isoOf(r.b) + " takes in no 1 July, so it is left out"); continue; }
    const polys = shapeOf(r.items);
    if (!polys.length) continue;
    const at = r.at;
    spans.push({ name: at.name, wiki: at.wiki || at.name, ruler: at.ruler || "", status: at.status || 0, part: "", people: at.people || 0, b: 1, host: !!at.host,
      first, last, dayFrom: r.a > toDay(START) && r.a >= BY_DAY ? [first, r.a - DAY_1886] : null, dayTo: r.b < end && r.b >= BY_DAY ? [last, r.b - DAY_1886] : null,
      from: isoOf(r.a), to: isoOf(r.b), polys });
  }
  return { spans, mask: shapeOf(ids.map((z, i) => i)), zones: ids.length, rows: rows.length };
}
