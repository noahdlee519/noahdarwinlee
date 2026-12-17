// Southern Africa and Madagascar from 1445 to 1885, for the dated maps (Noah, 6 December 2026: "work on Southern Africa for the
// build too", the fifth phase of "improve african history from 1444 to berlin congress" of 2 December 2026; the Africa audit of
// 23 November 2026, "claude/chronia-africa-audit.md" in the project). South Africa, Lesotho, Eswatini, Namibia, Botswana, Zimbabwe,
// Mozambique, and Madagascar, in 120 zones (tools/southern-zones.json, made by tools/southern-zones.py: South Africa's from
// geoBoundaries' local municipalities, the rest from UCHRONIA's units). It replaces the sources' shapes there: the Cape drawn whole
// from 1652, the Boer republics and the Zulu kingdom by the sources' coarse years, "Bantu peoples" and "Khoisan" over the interior,
// and Mutapa, the Rozvi, the Gaza empire, and Madagascar's kingdoms missing or out of place.
//
// The main map shows the law (MAPMAKING.md): a vassal kingdom is a dependency (status 5) of its overlord, as Noah decided on 23
// November 2026 (Mutapa under Portugal from 1629, Menabe under the Merina from 1822, Lundu under the Maravi from 1622 to 1720, the
// South African Republic under British suzerainty from the Pretoria Convention to the London Convention, Wolseley's Zulu chiefdoms
// under Britain from 1879). A protectorate is status 2 and a colony status 1, under the European state of the day. Peoples with no
// state of their own, as far as the sources know, are peoples (hatched). The zones follow today's units, so every line is dotted.
// Names shared with tools/east-central.mjs (Kwanyama, the Lozi and the Kololo, Undi, Lundu, Kilwa, the Makua, the Makonde, the Yao)
// are the same polities, and keep the same names, wikis, and overlords there and here.

import { entryOf, isPartitioned, PARTITION_TO } from "./africa-partition.mjs";

export const SAF_FROM = 1445, SAF_TO = 1885, SAF_OFF_KM2 = 10000, SAF_KEEP_KM2 = 5000, SAF_KEEP_THICK_KM = 15;
const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

const D = {
  // The Cape and its frontier.
  VOC: "1652-04-06",              // Van Riebeeck at Table Bay
  BOLAND: "1679-01-01",           // Stellenbosch, then Drakenstein (1688)
  OVERBERG: "1745-01-01",         // the district of Swellendam
  KOUGA: "1770-01-01",            // the boundary at the Gamtoos
  ZUURVELD: "1780-11-01",         // Van Plettenberg declares the whole Fish River the boundary
  KAROO: "1786-01-01",            // the district of Graaff-Reinet
  BATAVIAN_1795: "1795-01-01",    // the Batavian Republic at home
  BRITISH1: "1795-09-16",         // the Cape surrenders to Britain after Muizenberg
  UK: "1801-01-01",
  BATAVIAN: "1803-02-21",         // handed back under the Peace of Amiens
  BRITISH2: "1806-01-08",         // Blaauwberg
  NAMAQUA: "1798-01-01",          // the boundary at the Buffels and the Hantam
  CEDED: "1819-01-01",            // the land between the Fish and the Keiskamma, after the war of 1818–19
  QA: "1835-05-10",               // d'Urban's Queen Adelaide Province
  QA_END: "1835-12-05",           // disallowed
  ORANGE: "1847-12-17",           // Smith's proclamation of the Orange River boundary
  KAFFRARIA: "1847-12-23",        // British Kaffraria, the land between the Keiskamma and the Kei
  KAFF_CAPE: "1866-04-17",        // and into the Cape
  FINGO: "1879-09-01",            // Fingoland and the Idutywa Reserve
  EGRIQUA_CAPE: "1879-01-01",     // Griqualand East
  GCALEKA: "1885-01-01",          // Gcalekaland and Thembuland
  // The Griqua.
  WATERBOER: "1813-01-01",        // Waterboer's Land at Griquatown
  KOK: "1826-01-01",              // Adam Kok II at Philippolis
  KOK_SOLD: "1861-01-01",         // Adam Kok III sells to the Free State and treks east
  KOK_EAST: "1862-01-01",         // Griqualand East
  GW_BRITISH: "1871-10-27",       // Griqualand West under British rule
  GW_CAPE: "1880-10-18",          // annexed to the Cape
  // Natal, the Zulu, and the Boer republics.
  NDWANDWE: "1805-01-01",         // Zwide's Ndwandwe
  MTHETHWA: "1808-01-01",         // Dingiswayo's Mthethwa paramountcy
  ZULU: "1816-01-01",             // Shaka
  ZULU_MTHETHWA: "1818-01-01",    // Dingiswayo killed; the Mthethwa under Shaka
  ZULU_NDWANDWE: "1819-01-01",    // Zwide beaten at the Mhlatuze
  ZULU_WIDE: "1820-01-01",        // Shaka's kingdom south to the Mzimkhulu
  BASOTHO: "1824-01-01",          // Moshoeshoe at Thaba Bosiu
  BASOTHO_W: "1830-01-01",        // the Caledon valley
  NDEBELE_T: "1827-01-01",        // Mzilikazi on the Apies and in the Magaliesberg
  NDEBELE_OUT: "1837-11-01",      // the trekkers drive him from Mosega and Kapain
  POTCH: "1838-01-01",            // the trekkers' Potchefstroom
  NATALIA: "1839-10-12",
  NATAL: "1843-05-12",            // Natal annexed by Britain
  LYDENBURG: "1845-01-01",        // Ohrigstad, then Lydenburg
  SOVEREIGNTY: "1848-02-03",      // the Orange River Sovereignty
  SAR: "1852-01-17",              // the Sand River Convention
  OFS: "1854-02-23",              // the Bloemfontein Convention
  UTRECHT: "1854-01-01",
  SAR_ALL: "1860-01-01",          // Lydenburg and Utrecht in the South African Republic; the Zoutpansberg
  THABA_BOSIU: "1866-04-03",      // the Conquered Territory to the Free State
  BASUTO_BR: "1868-03-12",        // Basutoland British
  BASUTO_CAPE: "1871-11-03",      // annexed to the Cape
  BR_TRANSVAAL: "1877-04-12",     // Shepstone annexes the Transvaal
  ZULU_SETTLE: "1879-09-01",      // Wolseley's settlement of Zululand
  PEDI_FALL: "1879-12-02",        // Sekhukhune's capital taken
  RETRO: "1881-08-03",            // the Pretoria Convention
  STELLALAND: "1882-07-26",
  GOSHEN: "1882-10-01",
  BASUTO_CROWN: "1884-02-02",     // Basutoland a crown colony again
  LONDON: "1884-02-27",           // the London Convention
  NEWREP: "1884-08-16",           // the Nieuwe Republiek
  BECH_PROT: "1885-03-31",        // the Bechuanaland Protectorate
  BR_BECH: "1885-09-30",          // British Bechuanaland
  PEDI: "1650-01-01",             // the Maroteng's Pedi kingdom
  SWAZI: "1745-01-01",            // Ngwane III
  SWAZI_E: "1840-01-01",          // Sobhuza's and Mswati's land in the lowveld
  // Namibia and Botswana.
  TSWANA: "1700-01-01",           // the Ngwato, Kwena, and Ngwaketse chiefdoms
  TAWANA: "1795-01-01",
  KGATLA: "1871-01-01",           // the Kgatla at Mochudi
  ORLAM: "1840-01-01",            // Jonker Afrikaner at Windhoek
  KWANYAMA: "1800-01-01",
  LOZI_S: "1700-01-01",
  KOLOLO_S: "1838-01-01",
  LOZI_BACK: "1864-08-01",
  GSWA: "1884-04-24",             // Lüderitz's coast under German protection
  REHOBOTH: "1885-09-15",         // the Rehoboth Basters' treaty
  HERERO: "1885-10-21",           // Maharero's treaty of protection
  // Zimbabwe.
  MUTAPA: "1450-01-01",           // Mutota's Mutapa; Great Zimbabwe abandoned
  MANYIKA: "1500-01-01",
  MUTAPA_PT: "1629-01-01",        // the treaty that made Mutapa Portugal's vassal
  ROZVI: "1684-01-01",            // Changamire Dombo
  ROZVI_N: "1700-01-01",
  MUTAPA_SPLIT: "1760-01-01",     // Mutapa's civil war; the kingdom withdraws to Chidima
  ROZVI_FALL: "1834-01-01",       // the Nguni invasions
  NDEBELE: "1838-01-01",          // Mzilikazi north of the Limpopo
  NDEBELE_MID: "1850-01-01",
  // The partition (sample of 17 December 2026).
  BSAC: "1889-10-29",             // the British South Africa Company's royal charter
  NDEBELE_FALL: "1893-11-04",     // the Company's columns in Bulawayo, which Lobengula had burnt and left
  // Mozambique.
  ANGOCHE: "1485-01-01",
  KITEVE: "1500-01-01",
  BARWE: "1500-01-01",
  SOFALA: "1505-07-01",           // the fort at Sofala
  MOZISLAND: "1507-07-01",
  SENA: "1531-07-01",             // the garrisons at Sena and Tete
  QUELIMANE: "1544-07-01",
  INHAMBANE: "1560-07-01",
  PRAZOS: "1630-01-01",           // the crown's prazos on the lower Zambezi
  DUTCH_DB: "1721-01-01",         // the Dutch Fort Lagoa at Delagoa Bay
  DUTCH_DB_END: "1730-12-31",
  LMARQUES: "1781-01-01",         // the Portuguese presidio at Lourenço Marques
  IBO: "1791-01-01",
  GAZA: "1824-01-01",             // Soshangane's Gaza
  GAZA_N: "1835-01-01",           // Gaza north to the Save and the Pungwe
  // The partition (sample of 17 December 2026, tools/africa-partition.mjs).
  GAZA_CLAIM: "1891-06-11",       // the Anglo-Portuguese treaty puts Gaza in Portugal's sphere
  GAZA_FALL: "1895-12-29",        // the day after Gungunhana was taken at Chaimite (28 December 1895)
  UNDI: "1500-01-01",
  MUZURA: "1622-01-01",
  MARAVI_END: "1720-01-01",
  // Madagascar.
  MERINA: "1540-01-01",
  MENABE: "1600-01-01",
  FORTDAUPHIN: "1643-01-01",
  FORTDAUPHIN_END: "1674-01-01",
  BOINA: "1690-01-01",
  ANTAKARANA: "1700-01-01",
  BETSIMI: "1712-01-01",          // Ratsimilaho's confederation
  STEMARIE: "1750-07-30",         // Île Sainte-Marie ceded to France
  BETSIMI_END: "1791-01-01",
  IMERINA: "1797-01-01",          // Andrianampoinimerina reunites Imerina
  BEZANOZANO: "1800-01-01",
  VAKIN: "1810-01-01",
  RADAMA_EAST: "1817-01-01",      // Radama at Tamatave
  BETSILEO: "1820-01-01",
  MENABE_SUBMIT: "1822-01-01",
  NORTH: "1823-01-01",            // the Sihanaka, the Antakarana, and the north-east
  BOINA_M: "1824-01-01",          // Majunga taken
  SOUTH: "1825-01-01",            // Fort-Dauphin and the south-east coast
  BONGOLAVA: "1830-01-01",
  NOSYBE: "1841-01-01",
  FR_PROT: "1885-12-17",          // the Franco-Merina treaty
};

const ERAS = {
  france: [[1791, "Kingdom of France"], [1795, "French First Republic"], [1799, "French Directory"], [1804, "French Consulate"], [1814, "First French Empire"],
    [1847, "Bourbon Kingdom of France"], [1852, "French Second Republic"], [1870, "Second French Empire"], [9999, "French Third Republic"]],
};
const under = (g, from, to, extra) => {
  const y0 = +from.slice(0, 4), y1 = +to.slice(0, 4), eras = ERAS[g];
  const at = (y) => eras.find(([last]) => y <= last)[1];
  const out = [[from, { ...extra, ruler: at(y0) }]];
  for (const [last] of eras) if (last >= y0 && last + 1 <= y1 && `${last + 1}-01-01` < to) out.push([`${last + 1}-01-01`, { ruler: at(last + 1) }]);
  return out;
};

const O = {};
const own = (key, tl) => {
  if (O[key]) throw new Error("southern: owner " + key + " twice");
  O[key] = tl.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
};
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };
const colony = (name, wiki, ruler) => ({ name, wiki, ruler, status: 1, people: 0 });
const prot = (ruler) => ({ ruler, status: 2 });
const PT = "Kingdom of Portugal", UK = "United Kingdom";

// The Cape and the British colonies.
own("CAPE", [[D.VOC, colony("Dutch Cape Colony", "Dutch Cape Colony", "Dutch Republic")], [D.BATAVIAN_1795, { ruler: "Batavian Republic" }],
  [D.BRITISH1, { name: "Cape Colony", wiki: "Cape Colony", ruler: "Kingdom of Great Britain" }], [D.UK, { ruler: UK }],
  [D.BATAVIAN, { name: "Dutch Cape Colony", wiki: "Dutch Cape Colony", ruler: "Batavian Republic" }], [D.BRITISH2, { name: "Cape Colony", wiki: "Cape Colony", ruler: UK }]]);
own("BRKAFF", [[D.KAFFRARIA, colony("British Kaffraria", "British Kaffraria", UK)]]);
own("NATAL", [[D.NATAL, colony("Colony of Natal", "Colony of Natal", UK)]]);
own("SOVEREIGNTY", [[D.SOVEREIGNTY, colony("Orange River Sovereignty", "Orange River Sovereignty", UK)]]);
own("GRIQWEST", [[D.GW_BRITISH, colony("Griqualand West", "Griqualand West", UK)]]);
own("BRTRANSVAAL", [[D.BR_TRANSVAAL, colony("British Transvaal", "First Boer War", UK)]]);
own("BRBECH", [[D.BR_BECH, colony("British Bechuanaland", "British Bechuanaland", UK)]]);
own("BECHPROT", [[D.BECH_PROT, { name: "Bechuanaland Protectorate", wiki: "Bechuanaland Protectorate", ruler: UK, status: 2, people: 0 }]]);
// The British South Africa Company's land, as the rows of 1886 on name it from 1889 (CShapes' "Southern Rhodesia"; sample of 17
// December 2026).
own("BSAC", [[D.BSAC, colony("Southern Rhodesia", "Company rule in Rhodesia", UK)]]);
own("GSWA", [[D.GSWA, { name: "German South West Africa", wiki: "German South West Africa", ruler: "German Empire", status: 2, people: 0 }]]);

// The African kingdoms of South Africa, Lesotho, and Eswatini.
own("XHOSA", [[START, state("Xhosa Kingdom")]]);
own("MPONDO", [[START, state("Mpondo Kingdom", "Pondoland")]]);
own("MTHETHWA", [[D.MTHETHWA, state("Mthethwa Paramountcy")]]);
own("NDWANDWE", [[D.NDWANDWE, state("Ndwandwe")]]);
own("ZULU", [[D.ZULU, state("Zulu Kingdom")]]);
own("ZULUCH", [[D.ZULU_SETTLE, state("Zulu chiefdoms", "Zulu Kingdom", dep(UK))]]);
own("PEDI", [[D.PEDI, state("Pedi Kingdom", "Pedi people")]]);
own("NDEBELE", [[D.NDEBELE_T, state("Ndebele Kingdom", "Mthwakazi")]]);
own("BASOTHO", [[D.BASOTHO, state("Basotho Kingdom", "Moshoeshoe I")], [D.BASUTO_BR, { name: "Basutoland", wiki: "Basutoland", ruler: UK, status: 2 }],
  [D.BASUTO_CAPE, { status: 1 }]]);
own("SWAZI", [[D.SWAZI, state("Swazi Kingdom", "History of Eswatini")]]);
own("WATERBOER", [[D.WATERBOER, state("Waterboer's Land", "Griqualand West")]]);
own("KOKLAND", [[D.KOK, state("Adam Kok's Land", "Philippolis")]]);
own("GRIQEAST", [[D.KOK_EAST, state("Griqualand East")]]);

// The Boer republics.
own("NATALIA", [[D.NATALIA, state("Natalia Republic")]]);
own("POTCH", [[D.POTCH, state("Potchefstroom Republic", "Potchefstroom")]]);
own("LYDENBURG", [[D.LYDENBURG, state("Lydenburg Republic")]]);
own("UTRECHT", [[D.UTRECHT, state("Utrecht Republic", "Utrecht, KwaZulu-Natal")]]);
own("SAR", [[D.SAR, state("South African Republic")], [D.RETRO, dep(UK)], [D.LONDON, indep]]);
own("OFS", [[D.OFS, state("Orange Free State")]]);
own("STELLALAND", [[D.STELLALAND, state("Stellaland")]]);
own("GOSHEN", [[D.GOSHEN, state("Goshen", "Stellaland")]]);
own("NEWREP", [[D.NEWREP, state("Nieuwe Republiek")]]);

// Namibia and Botswana.
own("ORLAM", [[D.ORLAM, state("Oorlam Afrikaners", "Orlam Afrikaners")]]);
own("KWANYAMA", [[D.KWANYAMA, state("Kwanyama Kingdom", "Oukwanyama")]]);
own("LOZI", [[D.LOZI_S, state("Lozi Kingdom")]]);
own("KOLOLO", [[D.KOLOLO_S, state("Kololo Kingdom", "Kololo people")]]);
const BECH = (key, name, wiki, from) => own(key, [[from, state(name, wiki)], [D.BECH_PROT, prot(UK)]]);
BECH("NGWATO", "Bangwato", "Bamangwato", D.TSWANA);
BECH("KWENA", "Bakwena", "Bakwena", D.TSWANA);
BECH("NGWAKETSE", "Bangwaketse", "Bangwaketse", D.TSWANA);
BECH("KGATLA", "Bakgatla", "Bakgatla ba Kgafela", D.KGATLA);
own("TAWANA", [[D.TAWANA, state("Batawana")]]);

// Zimbabwe.
own("ZIMBABWE", [[START, state("Kingdom of Zimbabwe")]]);
own("MUTAPA", [[D.MUTAPA, state("Kingdom of Mutapa")], [D.MUTAPA_PT, dep(PT)]]);
own("BUTUA", [[D.MUTAPA, state("Kingdom of Butua", "Butua Kingdom")]]);
own("ROZVI", [[D.ROZVI, state("Rozvi Empire")]]);
own("MANYIKA", [[D.MANYIKA, state("Manyika Kingdom", "Manyika people")]]);

// Mozambique.
own("PTMOZ", [[D.SOFALA, colony("Portuguese Mozambique", "Portuguese Mozambique", PT)]]);
own("DUTCHDB", [[D.DUTCH_DB, colony("Dutch Delagoa Bay", "Delagoa Bay", "Dutch Republic")]]);
own("KILWA", [[START, state("Kilwa Sultanate")]]);
own("ANGOCHE", [[D.ANGOCHE, state("Angoche Sultanate")]]);
own("GAZA", [[D.GAZA, state("Gaza Empire")]]);
own("KITEVE", [[D.KITEVE, state("Kingdom of Kiteve", "Ndau people")]]);
own("BARWE", [[D.BARWE, state("Kingdom of Barwe", "Barue District")]]);
own("UNDI", [[D.UNDI, state("Kingdom of Undi", "Maravi")]]);
own("LUNDU", [[START, state("Lundu", "Maravi")], [D.MUZURA, dep("Maravi")], [D.MARAVI_END, indep]]);

// Madagascar.
own("MERINA", [[D.MERINA, state("Merina Kingdom")], [D.FR_PROT, prot("French Third Republic")]]);
own("MENABE", [[D.MENABE, state("Kingdom of Menabe", "Menabe")], [D.MENABE_SUBMIT, dep("Merina Kingdom")]]);
own("BOINA", [[D.BOINA, state("Kingdom of Boina", "Sakalava empire")]]);
own("BETSIMI", [[D.BETSIMI, state("Betsimisaraka Kingdom", "Ratsimilaho")]]);
own("ANTAKARANA", [[D.ANTAKARANA, state("Antakarana Kingdom", "Antakarana people")]]);
own("FRFD", under("france", D.FORTDAUPHIN, D.FORTDAUPHIN_END, colony("Fort-Dauphin", "Tôlanaro")));
own("FRSTEMARIE", under("france", D.STEMARIE, "1886-01-01", colony("Île Sainte-Marie", "Île Sainte-Marie")));
own("FRNOSYBE", under("france", D.NOSYBE, "1886-01-01", colony("Nosy Be", "Nosy Be")));

// The peoples.
for (const [k, name, wiki] of [
  ["KHOIKHOI", "Khoikhoi", "Khoikhoi"], ["SAN", "San", "San people"], ["NAMA", "Nama", "Nama people"], ["KORANA", "Korana", "Korana people"],
  ["THEMBU", "Thembu", "Thembu people"], ["NGUNI", "Nguni", "Nguni people"], ["ZULU_P", "Zulu", "Zulu people"], ["SOTHO", "Sotho", "Sotho people"],
  ["TSWANA_P", "Tswana", "Tswana people"], ["ROLONG", "Barolong", "Barolong"], ["TLHAPING", "Batlhaping", "Batlhaping"], ["VENDA", "Venda", "Venda people"],
  ["TSONGA", "Tsonga", "Tsonga people"], ["SNDEBELE", "Southern Ndebele", "Southern Ndebele people"], ["NSOTHO", "Northern Sotho", "Northern Sotho people"],
  ["KALANGA", "Kalanga", "Kalanga people"], ["SHONA", "Shona", "Shona people"], ["NDAU", "Ndau", "Ndau people"], ["CHOPI", "Chopi", "Chopi people"],
  ["LOMWE", "Lomwe", "Lomwe people"], ["SENA_P", "Sena", "Sena people"], ["MERINA_P", "Merina", "Merina people"], ["BETSILEO", "Betsileo", "Betsileo people"],
  ["BEZANOZANO", "Bezanozano", "Bezanozano people"], ["SIHANAKA", "Sihanaka", "Sihanaka people"], ["BETSIMI_P", "Betsimisaraka", "Betsimisaraka people"],
  ["TSIMIHETY", "Tsimihety", "Tsimihety people"], ["SAKALAVA", "Sakalava", "Sakalava people"], ["MAHAFALY", "Mahafaly", "Mahafaly people"],
  ["ANTANDROY", "Antandroy", "Antandroy people"], ["ANTANOSY", "Antanosy", "Antanosy people"], ["BARA", "Bara", "Bara people"],
  ["ANTEMORO", "Antemoro", "Antemoro people"], ["ANTAISAKA", "Antaisaka", "Antaisaka people"], ["HERERO", "Herero", "Herero people"],
  ["OVAMBO", "Ovambo", "Ovambo people"], ["KAVANGO", "Kavango", "Kavango people"], ["LUYI", "Luyana", "Lozi people"], ["MAKUA", "Makua", "Makua people"],
  ["MAKONDE", "Makonde", "Makonde people"], ["YAO", "Yao", "Yao people (East Africa)"], ["SWAHILI", "Swahili", "Swahili people"], ["CHEWA", "Chewa", "Chewa people"],
]) own(k, [[START, people(name, wiki)]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
const Z = (c) => (z) => c + "/" + z;
const ZAF = Z("ZAF"), LSO = Z("LSO"), SWZ = Z("SWZ"), NAM = Z("NAM"), BWA = Z("BWA"), ZWE = Z("ZWE"), MOZ = Z("MOZ"), MDG = Z("MDG");
// The Transvaal's land after the South African Republic takes it: British from 1877 and the republic's again from 1881.
const SARS = (from) => [from + " SAR", D.BR_TRANSVAAL + " BRTRANSVAAL", D.RETRO + " SAR"];

// The Cape and its frontier.
add(ZAF("CAPETOWN"), tl("1445 KHOIKHOI", D.VOC + " CAPE"));
add(ZAF("BOLAND"), tl("1445 KHOIKHOI", D.BOLAND + " CAPE"));
add([ZAF("OVERBERG"), ZAF("GARDEN")], tl("1445 KHOIKHOI", D.OVERBERG + " CAPE"));
add(ZAF("KOUGA"), tl("1445 KHOIKHOI", D.KOUGA + " CAPE"));
add(ZAF("KAROO"), tl("1445 SAN", D.KAROO + " CAPE"));
add(ZAF("NAMAQUA"), tl("1445 NAMA", D.NAMAQUA + " CAPE"));
add(ZAF("UPPERKAROO"), tl("1445 SAN", D.ORANGE + " CAPE"));
add(ZAF("ZUURVELD"), tl("1445 XHOSA", D.ZUURVELD + " CAPE"));
add(ZAF("CEDED"), tl("1445 XHOSA", D.CEDED + " CAPE"));
add(ZAF("KAFFRARIA"), tl("1445 XHOSA", D.QA + " CAPE", D.QA_END + " XHOSA", D.KAFFRARIA + " BRKAFF", D.KAFF_CAPE + " CAPE"));
add(ZAF("STORMBERG"), tl("1445 THEMBU", D.ORANGE + " CAPE"));
add(ZAF("FINGO"), tl("1445 XHOSA", D.FINGO + " CAPE"));
add(ZAF("GCALEKA"), tl("1445 XHOSA", D.GCALEKA + " CAPE"));
add(ZAF("THEMBU"), tl("1445 THEMBU", D.GCALEKA + " CAPE"));
add(ZAF("PONDO"), tl("1445 MPONDO"));
add(ZAF("EGRIQUA"), tl("1445 NGUNI", D.KOK_EAST + " GRIQEAST", D.EGRIQUA_CAPE + " CAPE"));

// The Griqua and the Tswana west.
add(ZAF("GWEST"), tl("1445 KORANA", D.WATERBOER + " WATERBOER", D.GW_BRITISH + " GRIQWEST", D.GW_CAPE + " CAPE"));
add(ZAF("PHILIPPOLIS"), tl("1445 SAN", D.KOK + " KOKLAND", D.KOK_SOLD + " OFS"));
add(ZAF("TLHAPING"), tl("1445 TLHAPING", D.BR_BECH + " BRBECH"));
add(ZAF("KORANA"), tl("1445 KORANA"));
add(ZAF("STELLALAND"), tl("1445 TLHAPING", D.STELLALAND + " STELLALAND", D.BR_BECH + " BRBECH"));
add(ZAF("GOSHEN"), tl("1445 ROLONG", D.GOSHEN + " GOSHEN", D.BR_BECH + " BRBECH"));

// Natal and the Zulu.
add(ZAF("NATAL"), tl("1445 NGUNI", D.ZULU_WIDE + " ZULU", D.NATALIA + " NATALIA", D.NATAL + " NATAL"));
add(ZAF("ZULU"), tl("1445 ZULU_P", D.ZULU + " ZULU", D.ZULU_SETTLE + " ZULUCH"));
add(ZAF("MTHETHWA"), tl("1445 NGUNI", D.MTHETHWA + " MTHETHWA", D.ZULU_MTHETHWA + " ZULU", D.ZULU_SETTLE + " ZULUCH"));
add(ZAF("NDWANDWE"), tl("1445 NGUNI", D.NDWANDWE + " NDWANDWE", D.ZULU_NDWANDWE + " ZULU", D.ZULU_SETTLE + " ZULUCH"));
add(ZAF("NEWREP"), tl("1445 NGUNI", D.NDWANDWE + " NDWANDWE", D.ZULU_NDWANDWE + " ZULU", D.ZULU_SETTLE + " ZULUCH", D.NEWREP + " NEWREP"));
add(ZAF("TEMBE"), tl("1445 TSONGA"));
add(ZAF("UTRECHT"), tl("1445 NGUNI", D.ZULU_WIDE + " ZULU", D.UTRECHT + " UTRECHT", ...SARS(D.SAR_ALL)));

// The Free State, Lesotho, and Eswatini.
add(ZAF("OFS"), tl("1445 SOTHO", D.SOVEREIGNTY + " SOVEREIGNTY", D.OFS + " OFS"));
add(ZAF("CALEDON"), tl("1445 SOTHO", D.BASOTHO_W + " BASOTHO", D.THABA_BOSIU + " OFS"));
add(LSO("LESOTHO"), tl("1445 SOTHO", D.BASOTHO + " BASOTHO"));
add(SWZ("ESWATINI"), tl("1445 NGUNI", D.SWAZI + " SWAZI"));
add(ZAF("NKOMAZI"), tl("1445 NGUNI", D.SWAZI_E + " SWAZI"));

// The Transvaal.
add([ZAF("MARICO"), ZAF("POTCH")], tl("1445 TSWANA_P", D.NDEBELE_T + " NDEBELE", D.NDEBELE_OUT + " TSWANA_P", D.POTCH + " POTCH", ...SARS(D.SAR)));
add(ZAF("HIGHVELD"), tl("1445 SNDEBELE", ...SARS(D.SAR)));
add(ZAF("LYDENBURG"), tl("1445 NSOTHO", D.PEDI + " PEDI", D.LYDENBURG + " LYDENBURG", ...SARS(D.SAR_ALL)));
add(ZAF("LOWVELD"), tl("1445 TSONGA", ...SARS(D.SAR_ALL)));
add(ZAF("PEDI"), tl("1445 NSOTHO", D.PEDI + " PEDI", D.PEDI_FALL + " BRTRANSVAAL", D.RETRO + " SAR"));
add(ZAF("VENDA"), tl("1445 VENDA", ...SARS(D.SAR_ALL)));
add(ZAF("LOVEDU"), tl("1445 TSONGA", ...SARS(D.SAR_ALL)));
add(ZAF("NORTHERN"), tl("1445 NSOTHO", ...SARS(D.SAR_ALL)));

// Namibia.
add(NAM("OVAMBO"), tl("1445 OVAMBO"));
add(NAM("OHANGWENA"), tl("1445 OVAMBO", D.KWANYAMA + " KWANYAMA"));
add(NAM("KAVANGO"), tl("1445 KAVANGO"));
add(NAM("ZAMBEZI"), tl("1445 LUYI", D.LOZI_S + " LOZI", D.KOLOLO_S + " KOLOLO", D.LOZI_BACK + " LOZI"));
add(NAM("KUNENE"), tl("1445 HERERO"));
add(NAM("HERERO"), tl("1445 HERERO", D.HERERO + " GSWA"));
add(NAM("KHOMAS"), tl("1445 HERERO", D.ORLAM + " ORLAM", D.HERERO + " GSWA"));
add(NAM("HARDAP"), tl("1445 NAMA", D.REHOBOTH + " GSWA"));
add(NAM("KARAS"), tl("1445 NAMA", D.GSWA + " GSWA"));

// Botswana.
add(BWA("NGWATO"), tl("1445 TSWANA_P", D.TSWANA + " NGWATO"));
add(BWA("KWENA"), tl("1445 TSWANA_P", D.TSWANA + " KWENA"));
add(BWA("NGWAKETSE"), tl("1445 TSWANA_P", D.TSWANA + " NGWAKETSE"));
add(BWA("KGATLA"), tl("1445 TSWANA_P", D.KGATLA + " KGATLA"));
add([BWA("SOUTHEAST"), BWA("KGALAGADI")], tl("1445 TSWANA_P", D.BECH_PROT + " BECHPROT"));
add(BWA("TAWANA"), tl("1445 TSWANA_P", D.TAWANA + " TAWANA"));
add(BWA("KALANGA"), tl("1445 KALANGA"));
add(BWA("GHANZI"), tl("1445 SAN"));

// Zimbabwe.
add(ZWE("DANDE"), tl("1445 SHONA", D.MUTAPA + " MUTAPA", D.MUTAPA_SPLIT + " SHONA"));
add(ZWE("MASHONA"), tl("1445 SHONA", D.MUTAPA + " MUTAPA", D.ROZVI_N + " ROZVI", D.ROZVI_FALL + " SHONA"));
add(ZWE("MANICA"), tl("1445 SHONA", D.MANYIKA + " MANYIKA"));
add(ZWE("MASVINGO"), tl("1445 ZIMBABWE", D.MUTAPA + " SHONA", D.ROZVI + " ROZVI", D.ROZVI_FALL + " SHONA"));
// The Ndebele Kingdom (sample of 17 December 2026): Lobengula's own, under the Company's claim from its charter (29 October 1889),
// until its columns took Bulawayo on 4 November 1893.
add(ZWE("MIDLANDS"), tl("1445 SHONA", D.MUTAPA + " BUTUA", D.ROZVI + " ROZVI", D.ROZVI_FALL + " SHONA", D.NDEBELE_MID + " NDEBELE", D.BSAC + " NDEBELE claim:BSAC", D.NDEBELE_FALL + " BSAC"));
add(ZWE("MATABELE"), tl("1445 KALANGA", D.MUTAPA + " BUTUA", D.ROZVI + " ROZVI", D.ROZVI_FALL + " KALANGA", D.NDEBELE + " NDEBELE", D.BSAC + " NDEBELE claim:BSAC", D.NDEBELE_FALL + " BSAC"));

// Mozambique.
add(MOZ("LMARQUES"), tl("1445 TSONGA", D.DUTCH_DB + " DUTCHDB", D.DUTCH_DB_END + " TSONGA", D.LMARQUES + " PTMOZ"));
add([MOZ("TEMBE"), MOZ("CHOPI")], tl("1445 " + "TSONGA"));
// The Gaza Empire (sample of 17 December 2026): Gungunhana's own, under Portugal's claim from the Anglo-Portuguese treaty of 11 June
// 1891, until he was taken at Chaimite on 28 December 1895.
add([MOZ("RONGA"), MOZ("GAZA")], tl("1445 TSONGA", D.GAZA + " GAZA", D.GAZA_CLAIM + " GAZA claim:PTMOZ", D.GAZA_FALL + " PTMOZ"));
add(MOZ("INHAMBANE"), tl("1445 TSONGA", D.INHAMBANE + " PTMOZ"));
add([MOZ("INHAMB_N"), MOZ("NDAU")], tl("1445 NDAU", D.GAZA_N + " GAZA", D.GAZA_CLAIM + " GAZA claim:PTMOZ", D.GAZA_FALL + " PTMOZ"));
add(MOZ("SOFALA"), tl("1445 KILWA", D.SOFALA + " PTMOZ"));
add(MOZ("KITEVE"), tl("1445 NDAU", D.KITEVE + " KITEVE", D.GAZA_N + " GAZA", D.GAZA_CLAIM + " GAZA claim:PTMOZ", D.GAZA_FALL + " PTMOZ"));
add([MOZ("GORONGOSA"), MOZ("BARWE")], tl("1445 SHONA", D.BARWE + " BARWE"));
add(MOZ("MANYIKA"), tl("1445 SHONA", D.MANYIKA + " MANYIKA"));
add([MOZ("SENA"), MOZ("TETE")], tl("1445 SENA_P", D.SENA + " PTMOZ"));
add(MOZ("CHIDIMA"), tl("1445 SHONA", D.MUTAPA + " MUTAPA"));
add(MOZ("UNDI"), tl("1445 CHEWA", D.UNDI + " UNDI"));
add(MOZ("QUELIMANE"), tl("1445 SWAHILI", D.QUELIMANE + " PTMOZ"));
add(MOZ("PRAZOS"), tl("1445 SENA_P", D.PRAZOS + " PTMOZ"));
add(MOZ("MORRUMBALA"), tl("1445 LUNDU"));
add(MOZ("LOMWE"), tl("1445 LOMWE"));
add(MOZ("MOZISLAND"), tl("1445 SWAHILI", D.MOZISLAND + " PTMOZ"));
add(MOZ("ANGOCHE"), tl("1445 SWAHILI", D.ANGOCHE + " ANGOCHE"));
add(MOZ("MAKUA"), tl("1445 MAKUA"));
add(MOZ("MAKONDE"), tl("1445 MAKONDE"));
add(MOZ("IBO"), tl("1445 SWAHILI", D.IBO + " PTMOZ"));
add(MOZ("KERIMBA"), tl("1445 SWAHILI"));
add(MOZ("YAO"), tl("1445 YAO"));

// Madagascar.
add(MDG("IMERINA"), tl("1445 MERINA_P", D.MERINA + " MERINA"));
add(MDG("IMAMO"), tl("1445 MERINA_P", D.IMERINA + " MERINA"));
add(MDG("BEZANOZANO"), tl("1445 BEZANOZANO", D.BEZANOZANO + " MERINA"));
add(MDG("VAKINANKARATRA"), tl("1445 MERINA_P", D.VAKIN + " MERINA"));
add(MDG("BETSILEO"), tl("1445 BETSILEO", D.BETSILEO + " MERINA"));
add(MDG("BONGOLAVA"), tl("1445 SAKALAVA", D.BONGOLAVA + " MERINA"));
add(MDG("BETSIMISARAKA"), tl("1445 BETSIMI_P", D.BETSIMI + " BETSIMI", D.BETSIMI_END + " BETSIMI_P", D.RADAMA_EAST + " MERINA"));
add(MDG("SAINTEMARIE"), tl("1445 BETSIMI_P", D.BETSIMI + " BETSIMI", D.STEMARIE + " FRSTEMARIE"));
add([MDG("SAVA"), MDG("SIHANAKA")], tl("1445 BETSIMI_P", D.NORTH + " MERINA"));
add(MDG("ANTAKARANA"), tl("1445 SAKALAVA", D.ANTAKARANA + " ANTAKARANA", D.NORTH + " MERINA"));
add(MDG("NOSYBE"), tl("1445 SAKALAVA", D.NOSYBE + " FRNOSYBE"));
add(MDG("TSIMIHETY"), tl("1445 TSIMIHETY", D.NORTH + " MERINA"));
add(MDG("BOINA"), tl("1445 SAKALAVA", D.BOINA + " BOINA", D.BOINA_M + " MERINA"));
add(MDG("AMBONGO"), tl("1445 SAKALAVA"));
add(MDG("MENABE"), tl("1445 SAKALAVA", D.MENABE + " MENABE"));
add(MDG("MAHAFALY"), tl("1445 MAHAFALY"));
add(MDG("FIHERENANA"), tl("1445 SAKALAVA"));
add(MDG("ANDROY"), tl("1445 ANTANDROY"));
add(MDG("FORTDAUPHIN"), tl("1445 ANTANOSY", D.FORTDAUPHIN + " FRFD", D.FORTDAUPHIN_END + " ANTANOSY", D.SOUTH + " MERINA"));
add(MDG("ANOSY"), tl("1445 ANTANOSY"));
add(MDG("BARA"), tl("1445 BARA"));
add(MDG("ANTEMORO"), tl("1445 ANTEMORO", D.SOUTH + " MERINA"));
add(MDG("ANTAISAKA"), tl("1445 ANTAISAKA"));

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function saRows() {
  return LAND.map(([zones, t]) => {
    // Entries are read by tools/africa-partition.mjs, which keeps a claim (sample of 17 December 2026).
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("southern: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("southern: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("southern: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885 (sample of 17 December 2026).
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : isPartitioned(per) ? toDay(PARTITION_TO) : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("southern: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const saOwners = () => O;

export function buildSouthern(env) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = saRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("southern: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("southern: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("southern: zones in no row: " + missing.join(", "));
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
