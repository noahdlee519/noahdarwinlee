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
  CFS: "1885-07-01",              // the Congo Free State proclaimed at Banana and Boma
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
  MSIRI: "1891-12-21",            // the day after Msiri was killed at Bunkeya (sample of 17 December 2026)
  LUBA_CFS: "1906-01-01",         // the Luba under the Free State: a placeholder (sample of 17 December 2026)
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
own("CFS", [[D.CFS, state("Congo Free State")]]);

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
// The Congo's land is the Congo Free State's from its proclamation.
const cod = (zones, ...parts) => add(zones, tl(...parts, D.CFS + " CFS"));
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
add(TZA("ZIGUA"), tl("1445 ZIGUA", D.GEA + " GEA"));
add(TZA("USAGARA"), tl("1445 LUGURU", D.GEA + " GEA"));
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
add(COG("TIO"), tl("1445 TIO"));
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
// The partition (sample of 17 December 2026, tools/africa-partition.mjs): the Luba's own, under the Congo Free State's claim from its
// proclamation, to the end of 1905; the Free State's from 1906 (a placeholder: the date of control is still to be settled).
add(COD("LUBA"), tl("1445 LUBA_P", D.LUBA + " LUBA", D.CFS + " LUBA claim:CFS", D.LUBA_CFS + " CFS"));
add(COD("LUBA_N"), tl("1445 HEMBA", D.LUBA_N + " LUBA", D.CFS + " LUBA claim:CFS", D.LUBA_CFS + " CFS"));
add(COD("LUBA_E"), tl("1445 TABWA", D.LUBA_E + " LUBA", D.CFS + " LUBA claim:CFS", D.LUBA_CFS + " CFS"));
cod(COD("LUNDA"), "1445 LUNDA_P", D.LUNDA + " LUNDA");
cod(COD("LUNDA_E"), "1445 LUNDA_P", D.LUNDA_W + " LUNDA");
cod(COD("KAZEMBE"), "1445 SHILA", D.KAZEMBE + " KAZEMBE");
// The partition (sample of 17 December 2026): Msiri's own, under the Congo Free State's claim from its proclamation, until he was
// killed at Bunkeya by Stairs's expedition on 20 December 1891; the Free State's from the next day.
add(COD("YEKE"), tl("1445 SANGA", D.YEKE + " YEKE", D.CFS + " YEKE claim:CFS", D.MSIRI + " CFS"));

// The Republic of the Congo and Gabon.
add(COG("LOANGO"), tl("1445 VILI", D.LOANGO + " LOANGO"));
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
    // Entries are read by tools/africa-partition.mjs, which keeps a claim (sample of 17 December 2026).
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("east-central: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("east-central: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("east-central: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885 (sample of 17 December 2026).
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
