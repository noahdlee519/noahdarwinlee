// The Central Sudan and the Bight of Benin from 1445 to 1885, for the dated maps (Noah, 2 December 2026: "improve african history from
// 1444 to berlin congress"; the second phase of the Africa audit of 23 November 2026, "claude/chronia-africa-audit.md" in the
// project). Nigeria, Benin, Niger, Chad's west (Kanem, the lake, Bagirmi, and Mayo-Kebbi), and Cameroon's north, in 90 zones
// (tools/west-africa-zones.json, made by tools/west-africa-zones.py from UCHRONIA's units and geoBoundaries' local government areas,
// communes, and departments). It replaces the sources' shapes there, which drew the Sokoto Caliphate over Bornu's Kukawa and over
// Old Oyo before the town fell, Benin City in the Oyo Empire's shape and then in no state's for a century, Abomey in Oyo's, Bagirmi's
// capital inside Bornu, one "Hausa States" for seven kingdoms, and Bornu unchanged from 1650 to 1800.
//
// The main map shows the law (MAPMAKING.md): a tributary kingdom is a dependency (status 5) of its overlord, as Noah decided on 23
// November 2026 (Dahomey under Oyo, Bagirmi under Bornu and then Wadai, Damagaram and the Kotoko towns under Bornu, Aïr and Katsina
// under Songhai, Lagos under Benin). The Sokoto Caliphate's emirates are its own land. Peoples with no state of their own, as far
// as the sources know, are peoples (hatched), as Noah decided for Africa on 23 November 2026. The zones follow today's units, so
// every line here is dotted (b 1).

import { entryOf, isPartitioned, PARTITION_TO } from "./africa-partition.mjs";

export const WA_FROM = 1445, WA_TO = 1885, WA_OFF_KM2 = 10000, WA_KEEP_KM2 = 5000, WA_KEEP_THICK_KM = 15;
const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

const D = {
  KANEM_BORNU: "1507-01-01",      // Idris Katakarmabe retakes Njimi and Kanem from the Bulala, early in the sixteenth century
  SONGHAI_AIR: "1500-01-01",      // Askia Muhammad's colony at Agadez
  SONGHAI_KATSINA: "1513-01-01",  // Askia Muhammad's campaign in Hausaland
  KEBBI: "1516-01-01",            // Kanta Kotal's revolt against Songhai
  BAGIRMI: "1522-01-01",          // the sultanate founded
  NUPE: "1531-01-01",             // Tsoede's kingdom (the Etsu list)
  KATSINA_FREE: "1554-01-01",     // Karfata, against Askia Daud
  BORNU_OVER: "1580-01-01",       // Idris Alooma's suzerainty over Bagirmi and the Kotoko towns
  TONDIBI: "1591-04-01",          // Songhai broken at Tondibi (13 March 1591); Askia Nuh holds Dendi
  DAHOMEY: "1600-01-01",          // the Abomey plateau, about 1600
  LAGOS: "1600-01-01",            // Lagos (Eko) under Benin
  OYO_WIDE: "1650-01-01",         // Oyo's reach over the Egba, Egbado, and Ibadan lands, after the return from Igboho
  CALABAR: "1650-01-01",          // the Efik towns of Old Calabar
  WHYDAH_FREE: "1680-01-01",      // Whydah independent of Allada by the 1680s
  PORTO_NOVO: "1688-01-01",       // Hogbonu (Porto-Novo)
  ALLADA_DAHOMEY: "1724-01-01",   // Agaja takes Allada
  WHYDAH_DAHOMEY: "1727-01-01",   // and Whydah
  DAHOMEY_OYO: "1730-01-01",      // Dahomey Oyo's tributary, 1730 to 1823
  DAMAGARAM: "1731-01-01",        // Zinder's sultanate, Bornu's vassal
  GOBIR_ZAMFARA: "1762-01-01",    // Gobir sacks Birnin Zamfara
  GOMBE: "1804-01-01",            // the jihad's flag at Gombe
  BAUCHI: "1805-01-01",           // and Bauchi
  KEBBI_SOKOTO: "1805-01-01",     // the jihadists take Kebbi
  DAURA: "1805-01-01",
  ZAMFARA_SOKOTO: "1805-01-01",
  WADAI_BAGIRMI: "1805-01-01",    // Wadai conquers Bagirmi
  KANO: "1807-03-01",             // the jihadists take Kano (March 1807)
  KATSINA: "1807-01-01",
  KATAGUM: "1807-01-01",          // Bornu's western marches become the Katagum and Hadejia emirates
  HADEJIA: "1808-01-01",
  ZAZZAU: "1808-01-01",
  ALKALAWA: "1808-10-03",         // Gobir's capital falls
  ADAMAWA: "1809-01-01",          // Modibbo Adama's emirate
  ILORIN: "1817-01-01",           // Afonja breaks with Oyo
  MURI: "1817-01-01",
  MARADI: "1819-01-01",           // Katsina's dynasty rises again at Maradi
  DAHOMEY_FREE: "1823-01-01",
  ILORIN_SOKOTO: "1824-01-01",    // the emirate of Ilorin
  ABUJA: "1828-01-01",            // Zazzau's dynasty at Abuja (Suleja)
  BENOUE: "1830-01-01",           // Adamawa's lamidates in the Bénoué valley
  IBADAN: "1830-01-01",           // Ibadan settled by Oyo's commanders
  EGBA_TOWNS: "1817-01-01",       // the Egba towns out of Oyo's reach in the civil wars
  ABEOKUTA: "1830-01-01",
  KEBBI_ARGUNGU: "1831-01-01",    // Kebbi's rising, from Argungu
  NUPE_SOKOTO: "1835-01-01",      // Nupe an emirate of the caliphate
  NGAOUNDERE: "1835-01-01",
  NEW_OYO: "1836-01-01",          // Old Oyo abandoned (1835); the Alaafin at Ago d'Oyo
  EGBADO_EGBA: "1836-01-01",
  GOBIR_TSIBIRI: "1836-01-01",    // Gobir's capital at Tsibiri
  NASARAWA: "1838-01-01",
  OSOGBO: "1840-01-01",           // Ibadan's victory at Osogbo
  LAGOS_FREE: "1851-01-01",       // Benin's hold long gone; the British consulate from 1851
  LAGOS_COLONY: "1861-08-06",     // the treaty of cession
  PORTO_NOVO_FR1: "1863-02-23",   // Porto-Novo under French protection
  PORTO_NOVO_FREE: "1865-01-01",
  KONTAGORA: "1864-01-01",
  OPOBO: "1870-01-01",            // Jaja's Opobo, after the war of 1869
  PORTO_NOVO_FR2: "1882-01-01",   // protection again, after Dahomey's attack of 1882

  // The partition (17 December 2026: Noah, "the transition between 1885 and 1886 in africa needs to be smoother and more accurate"). Dates
  // are as the session knew them, none looked up; a bare year is 1 January of it, and says in its comment that the day is not known.
  // The coast and the Niger delta (Britain).
  ORIV: "1885-06-05",             // the Oil Rivers Protectorate proclaimed over the delta and its hinterland, notified under the Berlin Act
  OPOBO_FALL: "1887-01-01",       // Jaja of Opobo arrested and deported (1887; the day is not known)
  DELTA_CONTROL: "1891-01-01",    // the Protectorate's vice-consuls and courts at Bonny, Brass, and Old Calabar, by about 1891 (date uncertain)
  BENIN_TREATY: "1892-03-26",     // Gallwey's treaty with the Oba of Benin
  BENIN_FALL: "1897-02-18",       // Benin City taken
  WARRI_FALL: "1894-01-01",       // Nana Olomu's Itsekiri and the Urhobo under the Benin River expedition of 1894 (the day is not known)
  BRASS_FALL: "1895-01-01",       // Nembe (Brass) put down after the Akassa raid, 1895 (the day is not known)
  OGONI_CONTROL: "1901-01-01",    // the Ogoni, by about 1901 (date uncertain)
  ARO_FALL: "1902-01-01",         // the Aro expedition (November 1901 to March 1902): the Igbo and Ibibio under administration, by 1902
  CROSS_CONTROL: "1903-01-01",    // the Cross River peoples, by about 1903 (date uncertain)
  SNIG_CLAIM: "1900-01-01",       // the Niger Coast Protectorate becomes the Protectorate of Southern Nigeria
  // Lagos and Yorubaland.
  IJEBU_FALL: "1892-05-01",       // Ijebu Ode taken by Lagos's expedition, May 1892 (the day is not known)
  EGBADO_LAGOS: "1891-01-01",     // Ilaro and the Egbado, annexed to Lagos by about 1891 (date uncertain)
  IBADAN_TREATY: "1893-08-01",    // Ibadan's treaty with Lagos, August 1893 (the day is not known), and the Osogbo country with it
  EAST_YORUBA: "1894-01-01",      // the treaties with Ife, Ijesha, and Ekiti of 1893 to 1894 (date uncertain)
  OYO_FALL: "1895-11-01",         // Oyo bombarded, November 1895 (the day is not known)
  ONDO_CONTROL: "1895-01-01",     // Ondo and the Ilaje, by about 1895 (date uncertain)
  OWO_CONTROL: "1896-01-01",      // Owo, by about 1896 (date uncertain)
  NIGERIA: "1914-01-01",          // the amalgamation: the Egba's independence ended, and CShapes' Nigeria begins
  // The Niger and the caliphate (the Royal Niger Company, then Northern Nigeria).
  CHARTER: "1886-07-10",          // the Royal Niger Company's charter, on the National African Company's treaties of 1885 with Sokoto and Gwandu
  SAY_BARRUWA: "1890-08-05",      // the Anglo-French declaration: the caliphate and Bornu in Britain's sphere, the land north of the line France's
  CONV_1898: "1898-06-14",        // the Anglo-French convention: Borgu divided, the line to Lake Chad
  NNIG_SHAPE: "1899-01-01",       // CShapes' Northern Nigeria begins; Igala and Okun, whose day of control the table does not know, from then
  BIDA: "1897-01-27",             // Bida taken by the Royal Niger Company (integration of 17 December 2026: the real day, not CShapes')
  ILORIN_FALL: "1897-02-16",      // Ilorin taken by the Company
  NNIG_CLAIM: "1900-01-01",       // the charter surrendered: the Protectorate of Northern Nigeria
  BORGU_CONTROL: "1900-01-01",    // Borgu, by about 1900 (date uncertain)
  NNIG_1901: "1901-01-01",        // Kontagora and Bida's settlement, Muri, Wukari, Yauri, and Argungu, by 1901 (date uncertain)
  YOLA: "1901-09-01",             // Yola taken, September 1901 (the day is not known)
  NNIG_1902: "1902-01-01",        // Bauchi, Zaria, Gombe, Abuja, Keffi, and Bornu, 1902 (the days are not known)
  NNIG_1903: "1903-01-01",        // Katsina, Daura, Katagum, Gumel, Gwari, and Idoma, by 1903 (date uncertain)
  KANO_FALL: "1903-02-03",        // Kano taken
  SOKOTO_FALL: "1903-03-15",      // Sokoto taken (Burmi, 27 July 1903, ended the resistance)
  PLATEAU_CONTROL: "1904-01-01",  // the Jos plateau, by about 1904 (date uncertain)
  TIV_CONTROL: "1906-01-01",      // the Tiv, by about 1906 (date uncertain)
  HADEJIA_FALL: "1906-01-01",     // Hadejia occupied, 1906 (the day is not known)
  // Bornu, Kanem, and the lake.
  RABIH: "1893-01-01",            // Rabih az-Zubayr takes Kukawa, 1893 (the day is not known)
  CHAD_DAY: "1900-09-05",         // the military territory of Chad (CShapes' Chad begins); Rabih was killed at Kousseri on 22 April 1900
  BAGIRMI_TREATY: "1897-01-01",   // Gentil's protectorate treaty with Bagirmi, 1897 (the day is not known)
  KANEM_FALL: "1902-01-01",       // Kanem taken, 1900 to 1902
  MAYO_KEBBI: "1904-01-01",       // Mundang and Massa of the Mayo-Kebbi, by about 1904 (date uncertain)
  // Dahomey, Niger, Chad's neighbours, and Kamerun (France and Germany).
  ABOMEY: "1892-11-17",           // Abomey entered; Behanzin surrendered on 25 January 1894
  DAHOMEY_SHAPE: "1895-01-01",    // CShapes' Dahomey begins: Porto-Novo, the Mahi, Ketu, and the Aja, whose day of control the table does not know, from then
  BEHANZIN: "1894-01-25",         // Behanzin surrenders: the kingdom France's (Abomey entered 17 November 1892; the king France installed is not drawn)
  FWA_SHAPE: "1895-06-16",        // French West Africa
  KAMERUN_CLAIM: "1893-11-15",    // the Anglo-German agreement: the sphere to Lake Chad, confirmed by the Franco-German agreement of 15 March 1894
  FRANCO_GERMAN: "1894-03-15",    // the Franco-German agreement
  SAY: "1897-01-01",              // Say occupied, 1897 (the day is not known)
  MARADI_FALL: "1899-01-01",      // Maradi and Gobir's Tsibiri, by 1899 (date uncertain)
  ZINDER: "1899-07-30",           // Zinder (Damagaram) taken
  NIGER_1900: "1900-01-01",       // the Zarma, Dendi, and Adar country, by about 1900 (date uncertain)
  NIGER_1901: "1901-01-01",       // the Mawri, by about 1901 (date uncertain)
  NIGER_SHAPE: "1905-01-01",      // CShapes' Niger begins: the Tuareg of the Azawagh from then (date uncertain)
  AGADEZ: "1904-01-01",           // Agadez occupied by the French, 1904 (the day is not known)
  KAMERUN_1901: "1901-01-01",     // Ngaoundere and Garoua, 1901 (the days are not known)
  KAMERUN_1902: "1902-01-01",     // Maroua, Mora, and Dikwa, 1902 (the days are not known)
  KAMERUN_1903: "1903-01-01",     // the Kotoko towns, by about 1903 (date uncertain)
  KAMERUN_1904: "1904-01-01",     // the Massa of the Logone, by about 1904 (date uncertain)
};

const O = {};
const own = (key, tl) => { if (O[key]) throw new Error("westafrica: owner " + key + " twice"); O[key] = tl; };
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };
const colony = (name, wiki, ruler, status = 1) => ({ name, wiki, ruler, status, people: 0 });

// The empires and kingdoms.
own("BORNU", [[START, state("Bornu Empire")]]);
own("BULALA", [[START, state("Bulala")]]);
own("SOKOTO", [[START, state("Sokoto Caliphate")]]);
own("SONGHAI", [[START, state("Songhai Empire", "Songhai Empire", { host: true })]]);   // its heart is in Mali, outside the table
own("DENDI", [[D.TONDIBI, state("Dendi Kingdom", "Dendi (province)")]]);
own("AIR", [[START, state("Sultanate of Agadez", "Sultanate of Agadez")], [D.SONGHAI_AIR, dep("Songhai Empire")], [D.TONDIBI, indep]]);
own("DAMAGARAM", [[D.DAMAGARAM, state("Sultanate of Damagaram", "Sultanate of Damagaram", dep("Bornu Empire"))]]);
own("GOBIR", [[START, state("Gobir")]]);
own("KATSINA", [[START, state("Katsina", "History of Katsina")], [D.SONGHAI_KATSINA, dep("Songhai Empire")], [D.KATSINA_FREE, indep], [D.MARADI, { wiki: "Maradi" }]]);
own("KANO", [[START, state("Sultanate of Kano")]]);
own("ZAZZAU", [[START, state("Zazzau")]]);
own("ABUJA", [[D.ABUJA, state("Abuja", "Suleja Emirate")]]);
own("DAURA", [[START, state("Daura", "Daura Emirate")]]);
own("KEBBI", [[D.KEBBI, state("Kebbi", "Kebbi Emirate")]]);
own("ZAMFARA", [[START, state("Zamfara", "Zamfara State")]]);
own("YAURI", [[START, state("Yauri", "Yauri Emirate")]]);
own("KWARARAFA", [[START, state("Kwararafa")]]);
own("NUPE", [[D.NUPE, state("Nupe Kingdom")]]);
own("BORGU", [[START, state("Borgu States", "Borgu")]]);
own("OYO", [[START, state("Oyo Empire")], [D.NEW_OYO, { name: "Oyo", wiki: "Oyo, Oyo" }]]);
own("ILORIN", [[D.ILORIN, state("Ilorin", "Ilorin Emirate")]]);
own("IBADAN", [[D.IBADAN, state("Ibadan")]]);
own("IFE", [[START, state("Ife", "Ile-Ife")]]);
own("IJESHA", [[START, state("Ijesha", "Ilesa")]]);
own("ONDO", [[START, state("Ondo Kingdom")]]);
own("OWO", [[START, state("Owo", "Owo Kingdom")]]);
own("IJEBU", [[START, state("Ijebu Kingdom")]]);
own("EGBA", [[D.ABEOKUTA, state("Egba", "Abeokuta")]]);
own("LAGOS", [[D.LAGOS, state("Lagos", "Kingdom of Lagos", dep("Kingdom of Benin"))], [D.LAGOS_FREE, indep]]);
own("LAGOSCOL", [[D.LAGOS_COLONY, state("Lagos Colony", "Lagos Colony", { ruler: "United Kingdom", status: 1 })]]);
own("BENIN", [[START, state("Kingdom of Benin")]]);
own("WARRI", [["1480-01-01", state("Warri Kingdom")]]);
own("IGALA", [[START, state("Igala Kingdom")]]);
own("CALABAR", [[D.CALABAR, state("Calabar", "Calabar")]]);
own("BONNY", [[START, state("Bonny Kingdom")]]);
own("KALABARI", [[START, state("Kalabari Kingdom")]]);
own("NEMBE", [[START, state("Nembe Kingdom")]]);
own("OPOBO", [[D.OPOBO, state("Opobo")]]);
own("ALLADA", [[START, state("Allada", "Kingdom of Ardra")]]);
own("WHYDAH", [[START, state("Kingdom of Whydah", "Kingdom of Whydah", dep("Allada"))], [D.WHYDAH_FREE, indep]]);
own("DAHOMEY", [[D.DAHOMEY, state("Dahomey", "Kingdom of Dahomey")], [D.DAHOMEY_OYO, dep("Oyo Empire")], [D.DAHOMEY_FREE, indep]]);
own("PORTONOVO", [[D.PORTO_NOVO, state("Porto-Novo", "Kingdom of Porto-Novo")], [D.PORTO_NOVO_FR1, { ruler: "Second French Empire", status: 2 }],
  [D.PORTO_NOVO_FREE, indep], [D.PORTO_NOVO_FR2, { ruler: "French Third Republic", status: 2 }]]);
own("KETU", [[START, state("Ketu", "Ketu (kingdom)")]]);
own("BAGIRMI", [[D.BAGIRMI, state("Bagirmi", "Sultanate of Bagirmi")], [D.BORNU_OVER, dep("Bornu Empire")], [D.WADAI_BAGIRMI, dep("Wadai Empire")]]);
own("KOTOKO", [[START, state("Kotoko", "Kotoko kingdom")], [D.BORNU_OVER, dep("Bornu Empire")]]);
own("MANDARA", [[START, state("Mandara", "Mandara Kingdom")]]);

// Rabih az-Zubayr's state, from his taking of Kukawa to the French and British conquests (the name is the polity's in the sources).
own("RABIH", [[D.RABIH, state("Rabih az-Zubayr", "Rabih az-Zubayr")]]);

// The colonies that claim and then hold the land, named as the rows from 1886 name them (tools/africa-partition.mjs; the guide's section 3).
// A claim is drawn hatched in the claimant's colour, and control is the colony's own shape, so each name is CShapes' (Lagos Colony is its
// "Lagos"). The Royal Niger Company's land has no name there: it is "Royal Niger Company Territories", a claimant only, as the chartered
// company's land is in the brief, and the build warns that CShapes does not draw it; control of that land is Northern Nigeria's.
const UK = "United Kingdom", FR = "French Third Republic";
own("ORIV", [[D.ORIV, colony("Oil Rivers Protectorate", "Oil Rivers Protectorate", UK, 2)]]);
own("SNIG", [["1899-01-01", colony("Southern Nigeria", "Southern Nigeria Protectorate", UK, 2)]]);
own("NNIG", [["1899-01-01", colony("Northern Nigeria", "Northern Nigeria Protectorate", UK, 2)]]);
own("RNC", [[D.CHARTER, colony("Royal Niger Company Territories", "Royal Niger Company", UK, 2)]]);
own("NIGERIA", [[D.NIGERIA, colony("Nigeria", "Colony and Protectorate of Nigeria", UK)]]);
own("FWA", [[D.SAY_BARRUWA, colony("French West Africa", "French West Africa", FR)]]);
own("FCHAD", [[D.SAY_BARRUWA, colony("Chad", "Military Territory of Chad", FR)]]);
own("NIGER", [[D.AGADEZ, colony("Niger", "Military Territory of Niger", FR)]]);
own("DAHOMEYC", [[D.BEHANZIN, colony("Dahomey", "French Dahomey", FR)]]);
own("KAMERUN", [["1884-07-14", colony("Kamerun", "Kamerun", "German Empire")]]);

// The peoples.
own("HAUSA", [[START, people("Hausa", "Hausa people")]]);
own("TUAREG", [[START, people("Tuareg", "Tuareg people")]]);
own("ZARMA", [[D.TONDIBI, people("Zarma", "Zarma people")]]);
own("MAWRI", [[START, people("Mawri", "Mawri people")]]);
own("MIDBELT", [[START, people("Middle Belt peoples", "Middle Belt")]]);
own("GBAGYI", [[START, people("Gbagyi", "Gbagyi people")]]);
own("BATA", [[START, people("Bata", "Bata people")]]);
own("NUPEP", [[START, people("Nupe", "Nupe people")]]);
own("YORUBA", [[START, people("Yoruba", "Yoruba people")]]);
own("EGBAP", [[D.EGBA_TOWNS, people("Egba", "Egba people")]]);
own("EKITI", [[START, people("Ekiti", "Ekiti people")]]);
own("ILAJE", [[START, people("Ilaje", "Ilaje")]]);
own("AWORI", [[START, people("Awori", "Awori people")]]);
own("ITSEKIRI", [[START, people("Itsekiri", "Itsekiri people")]]);
own("URHOBO", [[START, people("Urhobo", "Urhobo people")]]);
own("OKUN", [[START, people("Okun", "Okun people")]]);
own("IDOMA", [[START, people("Idoma", "Idoma people")]]);
own("TIV", [[START, people("Tiv", "Tiv people")]]);
own("EFIK", [[START, people("Efik", "Efik people")]]);
own("EJAGHAM", [[START, people("Ejagham", "Ejagham people")]]);
own("IBIBIO", [[START, people("Ibibio", "Ibibio people")]]);
own("OGONI", [[START, people("Ogoni", "Ogoni people")]]);
own("IJAW", [[START, people("Ijaw", "Ijaw people")]]);
own("IGBO", [[START, people("Igbo", "Igbo people")]]);
own("FON", [[START, people("Fon", "Fon people")]]);
own("MAHI", [[START, people("Mahi", "Mahi people")]]);
own("AJA", [[START, people("Aja", "Aja people")]]);
own("GUR", [[START, people("Gur peoples", "Gur languages")]]);
own("SAO", [[START, people("Sao", "Sao civilisation")]]);
own("MASSA", [[START, people("Massa", "Massa people")]]);
own("MUNDANG", [[START, people("Mundang", "Mundang people")]]);
own("GIZIGA", [[START, people("Giziga", "Giziga people")]]);
own("FALI", [[START, people("Fali", "Fali people")]]);
own("MBUM", [[START, people("Mbum", "Mbum people")]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
const N = (z) => "NGA/" + z, B = (z) => "BEN/" + z, C = (z) => "CMR/" + z, R = (z) => "NER/" + z, T = (z) => "TCD/" + z;

// The partition, 1886 to 1920 (17 December 2026). An entry "DATE OWNER with a claim" keeps the zone its owner's and names the colony that
// claims it; an entry "DATE COLONY" is control, and ends the claim. The caliphate's land is claimed by the Royal Niger Company from its
// charter (10 July 1886) and by Northern Nigeria from 1 January 1900 (the charter's end), unless it was taken before; the delta and the
// hinterland of the Oil Rivers are claimed by that protectorate from 5 June 1885 and by Southern Nigeria from 1 January 1900.

// Bornu, Kanem, and the lake. Rabih az-Zubayr took Kukawa in 1893 and held Bornu and the lake to his death at Kousseri (22 April 1900) and
// his son's to 1901; Britain's claim on Bornu is the Say to Barruwa line of 1890, France's on the lake and Kanem the same line's other side.
add(N("BORNU"), tl("1445 BORNU", D.SAY_BARRUWA + " BORNU claim:RNC", D.RABIH + " RABIH claim:RNC", D.NNIG_CLAIM + " RABIH claim:NNIG", D.NNIG_1902 + " NNIG"));
// Gumel is the Kano emirate's and not Bornu's after 1807 in fact; the table keeps its Bornu to 1885 (noted), and it falls with Kano's neighbours.
add(N("GUMEL"), tl("1445 BORNU", D.SAY_BARRUWA + " BORNU claim:RNC", D.NNIG_CLAIM + " BORNU claim:NNIG", D.NNIG_1903 + " NNIG"));
add(R("BORNU_NE"), tl("1445 BORNU", D.SAY_BARRUWA + " BORNU claim:RNC", D.RABIH + " RABIH claim:RNC", D.CONV_1898 + " RABIH claim:FCHAD", D.CHAD_DAY + " FCHAD"));
add(T("LAC"), tl("1445 BORNU", D.SAY_BARRUWA + " BORNU claim:FCHAD", D.RABIH + " RABIH claim:FCHAD", D.CHAD_DAY + " FCHAD"));
add(T("KANEM"), tl("1445 BULALA", D.KANEM_BORNU + " BORNU", D.SAY_BARRUWA + " BORNU claim:FCHAD", D.KANEM_FALL + " FCHAD"));
add(R("DAMAGARAM"), tl("1445 BORNU", D.DAMAGARAM + " DAMAGARAM", D.SAY_BARRUWA + " DAMAGARAM claim:FWA", D.ZINDER + " FWA"));
add(N("HADEJIA"), tl("1445 BORNU", D.HADEJIA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.HADEJIA_FALL + " NNIG"));
add(N("KATAGUM"), tl("1445 BORNU", D.KATAGUM + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1903 + " NNIG"));
add(T("BAGIRMI"), tl("1445 SAO", D.BAGIRMI + " BAGIRMI", D.BAGIRMI_TREATY + " BAGIRMI claim:FCHAD", D.CHAD_DAY + " FCHAD"));
add(C("KOTOKO"), tl("1445 KOTOKO", D.KAMERUN_CLAIM + " KOTOKO claim:KAMERUN", D.KAMERUN_1903 + " KAMERUN"));
add(C("MANDARA"), tl("1445 MANDARA", D.KAMERUN_CLAIM + " MANDARA claim:KAMERUN", D.KAMERUN_1902 + " KAMERUN"));
add(C("MASSA"), tl("1445 MASSA", D.KAMERUN_CLAIM + " MASSA claim:KAMERUN", D.KAMERUN_1904 + " KAMERUN"));
add(T("MASSA"), tl("1445 MASSA", D.FRANCO_GERMAN + " MASSA claim:FCHAD", D.MAYO_KEBBI + " FCHAD"));
add(T("MUNDANG"), tl("1445 MUNDANG", D.FRANCO_GERMAN + " MUNDANG claim:FCHAD", D.MAYO_KEBBI + " FCHAD"));
add(C("DIAMARE"), tl("1445 GIZIGA", D.ADAMAWA + " SOKOTO", D.KAMERUN_CLAIM + " SOKOTO claim:KAMERUN", D.KAMERUN_1902 + " KAMERUN"));
add(C("BENOUE"), tl("1445 FALI", D.BENOUE + " SOKOTO", D.KAMERUN_CLAIM + " SOKOTO claim:KAMERUN", D.KAMERUN_1901 + " KAMERUN"));
add(C("NGAOUNDERE"), tl("1445 MBUM", D.NGAOUNDERE + " SOKOTO", D.KAMERUN_CLAIM + " SOKOTO claim:KAMERUN", D.KAMERUN_1901 + " KAMERUN"));
add(N("ADAMAWA"), tl("1445 BATA", D.ADAMAWA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.YOLA + " NNIG"));

// The Niger above the bend, Aïr, and the Tuareg: France's by the Say to Barruwa line of 1890, taken from 1897 to 1905.
add(R("DENDI"), tl("1445 SONGHAI", D.TONDIBI + " DENDI", D.SAY_BARRUWA + " DENDI claim:FWA", D.NIGER_1900 + " FWA"));
add(R("TIL_W"), tl("1445 SONGHAI", D.TONDIBI + " DENDI", D.SAY_BARRUWA + " DENDI claim:FWA", D.SAY + " FWA"));
add(R("ZARMA"), tl("1445 SONGHAI", D.TONDIBI + " ZARMA", D.SAY_BARRUWA + " ZARMA claim:FWA", D.NIGER_1900 + " FWA"));
add(R("AREWA"), tl("1445 MAWRI", D.SAY_BARRUWA + " MAWRI claim:FWA", D.NIGER_1901 + " FWA"));
add(R("TUAREG"), tl("1445 TUAREG", D.SAY_BARRUWA + " TUAREG claim:FWA", D.NIGER_SHAPE + " NIGER"));
add(R("ADAR"), tl("1445 HAUSA", D.SAY_BARRUWA + " HAUSA claim:FWA", D.NIGER_1900 + " FWA"));
add(R("AIR"), tl("1445 AIR", D.SAY_BARRUWA + " AIR claim:FWA", D.AGADEZ + " NIGER"));

// Hausaland and the caliphate: the Royal Niger Company's, then Northern Nigeria's (Kano 1903, Sokoto 1903, Burmi 1903).
add([N("SOK_E")], tl("1445 GOBIR", D.ALKALAWA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.SOKOTO_FALL + " NNIG"));
add(R("GOBIR_N"), tl("1445 GOBIR", D.ALKALAWA + " SOKOTO", D.GOBIR_TSIBIRI + " GOBIR", D.SAY_BARRUWA + " GOBIR claim:FWA", D.MARADI_FALL + " FWA"));
add([N("SOK_W"), N("KEBBI")], tl("1445 HAUSA", D.KEBBI + " KEBBI", D.KEBBI_SOKOTO + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.SOKOTO_FALL + " NNIG"));
add(N("ARGUNGU"), tl("1445 HAUSA", D.KEBBI + " KEBBI", D.KEBBI_SOKOTO + " SOKOTO", D.KEBBI_ARGUNGU + " KEBBI", D.CHARTER + " KEBBI claim:RNC", D.NNIG_CLAIM + " KEBBI claim:NNIG", D.NNIG_1901 + " NNIG"));
add(N("YAURI"), tl("1445 YAURI", D.CHARTER + " YAURI claim:RNC", D.NNIG_CLAIM + " YAURI claim:NNIG", D.NNIG_1901 + " NNIG"));
add(N("ZAMFARA"), tl("1445 ZAMFARA", D.GOBIR_ZAMFARA + " GOBIR", D.ZAMFARA_SOKOTO + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.SOKOTO_FALL + " NNIG"));
add(N("KATSINA"), tl("1445 KATSINA", D.KATSINA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1903 + " NNIG"));
add(R("MARADI"), tl("1445 KATSINA", D.KATSINA + " SOKOTO", D.MARADI + " KATSINA", D.SAY_BARRUWA + " KATSINA claim:FWA", D.MARADI_FALL + " FWA"));
add(N("DAURA"), tl("1445 DAURA", D.DAURA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1903 + " NNIG"));
add(N("KANO"), tl("1445 KANO", D.KANO + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.KANO_FALL + " NNIG"));
add(N("ZAZZAU"), tl("1445 ZAZZAU", D.ZAZZAU + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1902 + " NNIG"));
add(N("ABUJA"), tl("1445 GBAGYI", D.ABUJA + " ABUJA", D.CHARTER + " ABUJA claim:RNC", D.NNIG_CLAIM + " ABUJA claim:NNIG", D.NNIG_1902 + " NNIG"));
add(N("GWARI"), tl("1445 GBAGYI", D.CHARTER + " GBAGYI claim:RNC", D.NNIG_CLAIM + " GBAGYI claim:NNIG", D.NNIG_1903 + " NNIG"));
add([N("ZAZZAU_S")], tl("1445 MIDBELT", D.CHARTER + " MIDBELT claim:RNC", D.NNIG_CLAIM + " MIDBELT claim:NNIG", D.NNIG_1902 + " NNIG"));
add([N("PLATEAU")], tl("1445 MIDBELT", D.CHARTER + " MIDBELT claim:RNC", D.NNIG_CLAIM + " MIDBELT claim:NNIG", D.PLATEAU_CONTROL + " NNIG"));
add(N("BAUCHI"), tl("1445 MIDBELT", D.BAUCHI + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1902 + " NNIG"));
add(N("GOMBE"), tl("1445 MIDBELT", D.GOMBE + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1902 + " NNIG"));
add(N("NASARAWA"), tl("1445 MIDBELT", D.NASARAWA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1902 + " NNIG"));
add(N("KONTAGORA"), tl("1445 MIDBELT", D.KONTAGORA + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1901 + " NNIG"));
add(N("MURI"), tl("1445 KWARARAFA", D.MURI + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.NNIG_CLAIM + " SOKOTO claim:NNIG", D.NNIG_1901 + " NNIG"));
add(N("WUKARI"), tl("1445 KWARARAFA", D.CHARTER + " KWARARAFA claim:RNC", D.NNIG_CLAIM + " KWARARAFA claim:NNIG", D.NNIG_1901 + " NNIG"));
add(N("NUPE"), tl("1445 NUPEP", D.NUPE + " NUPE", D.NUPE_SOKOTO + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.BIDA + " RNC", D.NNIG_CLAIM + " NNIG"));
add(N("BORGU"), tl("1445 BORGU", D.CONV_1898 + " BORGU claim:RNC", D.BORGU_CONTROL + " NNIG"));
add(B("BORGU"), tl("1445 BORGU", D.CONV_1898 + " BORGU claim:FWA", D.BORGU_CONTROL + " DAHOMEYC"));

// Yorubaland: Lagos's protectorate from 1891 to 1895, the Egba apart to 1914.
add(N("OYO_N"), tl("1445 OYO", D.OYO_FALL + " LAGOSCOL"));
add(N("ILORIN"), tl("1445 OYO", D.ILORIN + " ILORIN", D.ILORIN_SOKOTO + " SOKOTO", D.CHARTER + " SOKOTO claim:RNC", D.ILORIN_FALL + " RNC", D.NNIG_CLAIM + " NNIG"));
add(N("IBADAN"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.IBADAN + " IBADAN", D.IBADAN_TREATY + " LAGOSCOL"));
add(N("OSUN_N"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.OSOGBO + " IBADAN", D.IBADAN_TREATY + " LAGOSCOL"));
add(N("EGBA"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.EGBA_TOWNS + " EGBAP", D.ABEOKUTA + " EGBA", D.NIGERIA + " NIGERIA"));
add(N("EGBADO"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.EGBADO_EGBA + " EGBA", D.EGBADO_LAGOS + " LAGOSCOL"));
add(N("IFE"), tl("1445 IFE", D.EAST_YORUBA + " LAGOSCOL"));
add(N("IJESHA"), tl("1445 IJESHA", D.EAST_YORUBA + " LAGOSCOL"));
add(N("EKITI"), tl("1445 EKITI", D.EAST_YORUBA + " LAGOSCOL"));
add(N("ONDO"), tl("1445 ONDO", D.ONDO_CONTROL + " LAGOSCOL"));
add(N("OWO"), tl("1445 OWO", D.OWO_CONTROL + " LAGOSCOL"));
add(N("ILAJE"), tl("1445 ILAJE", D.ONDO_CONTROL + " LAGOSCOL"));
add(N("IJEBU"), tl("1445 IJEBU", D.IJEBU_FALL + " LAGOSCOL"));
add(N("LAGOS"), tl("1445 AWORI", D.LAGOS + " LAGOS", D.LAGOS_COLONY + " LAGOSCOL"));

// Benin, the Niger and its delta, and the Cross River: the Oil Rivers Protectorate's from 5 June 1885 (the Niger Coast Protectorate
// from 1893, Southern Nigeria from 1900).
add([N("BENIN"), N("ANIOMA")], tl("1445 BENIN", D.BENIN_TREATY + " BENIN claim:ORIV", D.BENIN_FALL + " ORIV"));
add(N("WARRI"), tl("1445 ITSEKIRI", "1480 WARRI", D.ORIV + " WARRI claim:ORIV", D.WARRI_FALL + " ORIV"));
add(N("URHOBO"), tl("1445 URHOBO", D.ORIV + " URHOBO claim:ORIV", D.WARRI_FALL + " ORIV"));
add(N("IGALA"), tl("1445 IGALA", D.CHARTER + " IGALA claim:RNC", D.NNIG_SHAPE + " NNIG"));
add(N("OKUN"), tl("1445 OKUN", D.CHARTER + " OKUN claim:RNC", D.NNIG_SHAPE + " NNIG"));
add(N("IDOMA"), tl("1445 IDOMA", D.CHARTER + " IDOMA claim:RNC", D.NNIG_CLAIM + " IDOMA claim:NNIG", D.NNIG_1903 + " NNIG"));
add(N("TIV"), tl("1445 TIV", D.CHARTER + " TIV claim:RNC", D.NNIG_CLAIM + " TIV claim:NNIG", D.TIV_CONTROL + " NNIG"));
add(N("CALABAR"), tl("1445 EFIK", D.CALABAR + " CALABAR", D.ORIV + " CALABAR claim:ORIV", D.DELTA_CONTROL + " ORIV"));
add(N("CROSS"), tl("1445 EJAGHAM", D.ORIV + " EJAGHAM claim:ORIV", D.SNIG_CLAIM + " EJAGHAM claim:SNIG", D.CROSS_CONTROL + " SNIG"));
add(N("IBIBIO"), tl("1445 IBIBIO", D.ORIV + " IBIBIO claim:ORIV", D.SNIG_CLAIM + " IBIBIO claim:SNIG", D.ARO_FALL + " SNIG"));
add(N("OPOBO"), tl("1445 BONNY", D.OPOBO + " OPOBO", D.ORIV + " OPOBO claim:ORIV", D.OPOBO_FALL + " ORIV"));
add(N("BONNY"), tl("1445 BONNY", D.ORIV + " BONNY claim:ORIV", D.DELTA_CONTROL + " ORIV"));
add(N("KALABARI"), tl("1445 KALABARI", D.ORIV + " KALABARI claim:ORIV", D.DELTA_CONTROL + " ORIV"));
add(N("OGONI"), tl("1445 OGONI", D.ORIV + " OGONI claim:ORIV", D.SNIG_CLAIM + " OGONI claim:SNIG", D.OGONI_CONTROL + " SNIG"));
add(N("NEMBE"), tl("1445 NEMBE", D.ORIV + " NEMBE claim:ORIV", D.BRASS_FALL + " ORIV"));
add(N("IJAW"), tl("1445 IJAW", D.ORIV + " IJAW claim:ORIV", D.DELTA_CONTROL + " ORIV"));
add(N("IGBO"), tl("1445 IGBO", D.ORIV + " IGBO claim:ORIV", D.SNIG_CLAIM + " IGBO claim:SNIG", D.ARO_FALL + " SNIG"));

// The Slave Coast: France's from Abomey's entry (17 November 1892), the colony of Dahomey's shape from 1895.
add(B("ALLADA"), tl("1445 ALLADA", D.ALLADA_DAHOMEY + " DAHOMEY", D.ABOMEY + " DAHOMEY claim:FWA", D.BEHANZIN + " DAHOMEYC"));
add(B("OUIDAH"), tl("1445 WHYDAH", D.WHYDAH_DAHOMEY + " DAHOMEY", D.ABOMEY + " DAHOMEY claim:FWA", D.BEHANZIN + " DAHOMEYC"));
add(B("PORTONOVO"), tl("1445 ALLADA", D.PORTO_NOVO + " PORTONOVO", D.DAHOMEY_SHAPE + " DAHOMEYC"));
add(B("DAHOMEY"), tl("1445 FON", D.DAHOMEY + " DAHOMEY", D.ABOMEY + " DAHOMEY claim:FWA", D.BEHANZIN + " DAHOMEYC"));
add(B("MAHI"), tl("1445 MAHI", D.DAHOMEY_SHAPE + " DAHOMEYC"));
add(B("KETU"), tl("1445 KETU", D.DAHOMEY_SHAPE + " DAHOMEYC"));
add(B("AJA"), tl("1445 AJA", D.DAHOMEY_SHAPE + " DAHOMEYC"));
add(B("ATAKORA"), tl("1445 GUR", D.BORGU_CONTROL + " DAHOMEYC"));

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function westAfricaRows() {
  return LAND.map(([zones, t]) => {
    // Entries are read by tools/africa-partition.mjs, which keeps a claim.
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("westafrica: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("westafrica: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("westafrica: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885.
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : isPartitioned(per) ? toDay(PARTITION_TO) : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("westafrica: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const westAfricaOwners = () => O;

export function buildWestAfrica(env) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = westAfricaRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("westafrica: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("westafrica: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("westafrica: zones in no row: " + missing.join(", "));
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
