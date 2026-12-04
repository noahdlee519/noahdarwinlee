// Senegambia, the Upper Guinea coast, the Niger bend, the Volta basin, and the Gold and Slave Coasts from 1445 to 1885, for the dated
// maps (Noah, 4 December 2026: "yes, please keep going", the third phase of "improve african history from 1444 to berlin congress"
// of 2 December 2026; the Africa audit of 23 November 2026, "claude/chronia-africa-audit.md" in the project). Senegal, the Gambia,
// Guinea-Bissau, Guinea, Sierra Leone, Liberia, Mali, Burkina Faso, Ivory Coast, Ghana, Togo, and southern Mauritania, in 171 zones
// (tools/guinea-zones.json, made by tools/guinea-zones.py from UCHRONIA's units and geoBoundaries' second-level units). It replaces the
// sources' shapes there, which drew the Mali Empire over Saint-Louis and the Senegal in 1450 and 1550, one "Senegal" over every
// Senegambian kingdom from 1650, the Gambia's Bathurst in a "Cape Colony" from 1850, Ségou in the Massina Empire in 1850, Bamako
// French in 1880, Sikasso in Kaarta, Dagbon and Gonja in the "Mossi States", Lomé in the Oyo Empire and in a "Fante" state, and most
// of Guinea, Sierra Leone, and Liberia's interior as "West African cereal farmers" throughout.
//
// The main map shows the law (MAPMAKING.md): a tributary kingdom is a dependency (status 5) of its overlord, as Noah decided on 23
// November 2026 (the Senegambian kingdoms under the Jolof Empire to 1549, Kaabu and the Gambia's kingdoms under the Mali Empire to
// 1537, Diara under Mali and then Songhai, Kénédougou and Gwiriko under Kong, Gyaman, Gonja, Dagbon, and the Fante under Asante, the
// Pashalik of Timbuktu under Morocco to 1737). A protectorate is status 2 and a colony status 1, under the European state of the day
// (the regimes of build-eras.mjs's REGIMES). Peoples with no state of their own, as far as the sources know, are peoples (hatched),
// as Noah decided for Africa on 23 November 2026. The zones follow today's units, so every line here is dotted (b 1).

export const GU_FROM = 1445, GU_TO = 1885, GU_OFF_KM2 = 10000, GU_KEEP_KM2 = 5000, GU_KEEP_THICK_KM = 15;
const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

const D = {
  DANKI: "1549-01-01",            // the Battle of Danki: Cayor breaks from the Jolof Empire, and the empire's kingdoms go their own way
  SALOUM: "1494-01-01",           // Mbegan Ndour founds Saloum
  DENIANKE: "1495-01-01",         // Koli Tengella's Denianke in Futa Toro
  SONGHAI_DIARA: "1500-01-01",    // Askia Muhammad conquers Diara
  GAJAAGA_FREE: "1506-01-01",     // Songhai breaks Mali's hold on the upper Senegal
  KAABU_FREE: "1537-01-01",       // Kaabu and the Gambia's kingdoms independent of the Mali Empire
  MALI_END: "1610-01-01",         // after the defeat before Djenné (1599), Mali breaks into its kafus
  KANGABA: "1670-01-01",          // the last of the mansas' realm at Kangaba
  TIMBUKTU_SONGHAI: "1468-01-01", // Sunni Ali takes Timbuktu from the Tuareg
  DJENNE_SONGHAI: "1473-01-01",   // and Djenné
  TONDIBI: "1591-04-01",          // Songhai broken at Tondibi (13 March 1591); the Moroccans in Gao and Djenné
  TIMBUKTU_ARMA: "1591-05-30",    // the Moroccans enter Timbuktu
  ARMA_ALAOUITE: "1660-01-01",    // the Saadi dynasty gone, the pashas answer to the Alaouites
  ARMA_FREE: "1737-01-01",        // the Battle of Toya: the Tuareg's pre-eminence, Morocco's claim gone
  GAO_TUAREG: "1770-01-01",       // the Iwellemmedan take Gao
  CACHEU: "1588-01-01",           // the Portuguese captaincy of Cacheu
  ELMINA: "1482-01-01",           // São Jorge da Mina
  ELMINA_DUTCH: "1637-08-29",     // the Dutch take Elmina
  ZIGUINCHOR: "1645-01-01",       // the Portuguese post at Ziguinchor
  KAARTA_EARLY: "1650-01-01",
  KENEDOUGOU: "1650-01-01",       // the Traoré kingdom of Kénédougou, about 1650
  SAINT_LOUIS: "1659-01-01",
  SL_BRITISH1: "1758-05-01",      // Saint-Louis surrenders to the British (30 April 1758)
  SL_FRENCH2: "1779-01-30",       // and is retaken by the French
  SL_BRITISH2: "1809-07-13",
  SL_FRENCH3: "1817-01-25",
  CAPE_COAST: "1664-01-01",       // Cape Coast Castle English
  DENKYIRA: "1620-01-01",         // Denkyira's rise, about 1620
  AKWAMU: "1620-01-01",           // Akwamu's capital at Nyanaoase, the 1620s
  ASANTE: "1670-01-01",           // Osei Tutu's Asante, under Denkyira
  GONJA: "1675-01-01",            // Jakpa's Gonja
  AKWAMU_ADANGBE: "1679-01-01",   // Akwamu overruns Ladoku
  AKWAMU_ACCRA: "1681-01-01",     // and the Ga towns (1677–1681)
  KHASSO: "1681-01-01",
  GLIDJI: "1682-01-01",           // the Ga exiles' kingdom of Glidji at Little Popo
  BISSAU: "1687-01-01",           // the Portuguese post at Bissau
  BUNDU: "1690-01-01",            // Malik Sy's Bundu
  GYAMAN: "1690-01-01",           // the Abron's Gyaman at Bondoukou
  BOUNA: "1690-01-01",            // the kingdom of Bouna, late in the 17th century
  FEYIASE: "1701-01-01",          // Asante breaks Denkyira at Feyiase
  ANLO_AKWAMU: "1702-01-01",      // Akwamu across the Volta
  KONG: "1710-01-01",             // Seku Wattara's Kong
  BAMANA: "1712-01-01",           // Biton Coulibaly's Ségou
  GWIRIKO: "1714-01-01",          // Famagan Wattara's Gwiriko, under Kong
  BONO_ASANTE: "1723-01-01",      // Asante takes Bono Manso
  FUTA_JALLON: "1725-01-01",      // the imamate of the Futa Jallon
  AKYEM_AKWAMU: "1730-01-01",     // Akyem breaks Akwamu
  AKUAPEM: "1733-01-01",          // the Akuapem state; Akwamu east of the Volta hills
  BAMANA_WIDE: "1740-01-01",      // Ségou's reach over the Bambara lands and the Niger above Ségou
  GWIRIKO_FREE: "1740-01-01",     // Gwiriko free of Kong at Seku's death
  GYAMAN_ASANTE: "1740-01-01",    // Asante subdues Gyaman (1740–1741)
  SANWI: "1740-01-01",            // the Anyi kingdom of Sanwi at Krinjabo
  BAOULE: "1740-01-01",           // the Baoulé settle between the Bandama and the Comoé
  AKYEM_ASANTE: "1742-01-01",     // Asante subdues Akyem Abuakwa and Kotoku
  DAGBON_ASANTE: "1744-01-01",    // Dagbon Asante's tributary, to 1874
  DJENNE_BAMANA: "1750-01-01",    // Ségou over Djenné and Massina
  GONJA_ASANTE: "1751-01-01",     // Gonja Asante's tributary
  KAARTA: "1754-01-01",           // Sey Bamana Coulibaly's Kaarta takes Diara
  TORODBE: "1776-01-01",          // the Torodbe revolution: the imamate of Futa Toro
  DANISH_ADA: "1784-01-01",       // the Danes' forts at Ada and Keta and their protectorate east of Accra
  SIERRA_LEONE: "1792-03-11",     // Freetown founded by the Sierra Leone Company
  LEBOU: "1795-01-01",            // the Lebou of Cap-Vert break from Cayor
  FANTE_ASANTE: "1807-06-15",     // Asante conquers the Fante coast
  LIPTAKO: "1810-01-01",          // the Fulbe emirate of Liptako at Dori
  GAMBIA: "1816-04-23",           // St Mary's Island leased from the king of Kombo; Bathurst founded
  MASSINA: "1818-01-01",          // Seku Amadu's victory at Noukouma
  LIBERIA: "1822-04-25",          // the settlers at Cape Mesurado
  MACCARTHY: "1823-04-14",        // MacCarthy Island ceded to the British
  KENEDOUGOU_FREE: "1825-01-01",  // Kénédougou free of Kong
  TIMBUKTU_MASSINA: "1826-01-01", // Massina takes Timbuktu
  KATAMANSO: "1826-08-07",        // Asante defeated at Katamanso; the coast free of Asante
  MARYLAND: "1834-02-12",         // the Maryland colony at Cape Palmas
  BASSA: "1839-04-01",            // Grand Bassa in the Commonwealth of Liberia
  SINOE: "1842-01-01",            // the Mississippi colony admitted as Sinoe County
  SANWI_FRANCE: "1843-07-04",     // the treaty with the king and chiefs of Assinie
  BOND: "1844-03-06",             // the Bond of 1844
  LIBERIA_FREE: "1847-07-26",
  KABADOUGOU: "1848-01-01",       // Vakaba Touré's Kabadougou at Odienné
  DANISH_SOLD: "1850-03-30",      // the Danish forts sold to Britain
  DINGUIRAYE: "1852-01-01",       // Umar Tall takes Tamba; Dinguiraye his base
  KOMBO_STMARY: "1853-01-01",     // British Kombo
  WAALO_FRANCE: "1855-02-25",     // Faidherbe defeats Waalo at Dioubouldou
  KHASSO_FRANCE: "1855-09-01",    // the fort at Médine; Khasso France's ally and protégé
  NIORO: "1855-04-01",            // Umar Tall in Nioro
  CAPE_MOUNT: "1856-01-01",       // Robertsport; Cape Mount in Liberia
  DAKAR: "1857-05-25",            // Protet declares Dakar French
  MARYLAND_LIBERIA: "1857-03-18", // Maryland annexed by Liberia
  GAJAAGA_FRANCE: "1858-01-01",   // Gajaaga annexed, Bundu a protectorate
  PODOR: "1859-01-01",            // Toro and Dimar annexed to the colony
  SEGOU: "1861-03-10",            // the Toucouleur take Ségou
  SHERBRO: "1861-01-01",          // Sherbro and Turtle Islands ceded to Sierra Leone
  HAMDULLAHI: "1862-05-16",       // the Toucouleur take Hamdullahi; Massina's empire ends
  BANDIAGARA: "1864-01-01",       // Tidiani Tall's Toucouleur Massina at Bandiagara
  KANSALA: "1867-05-24",          // Kansala falls; Kaabu ends
  DUTCH_SOLD: "1872-04-06",       // the Dutch Gold Coast ceded to Britain
  KUMASI: "1874-02-04",           // Wolseley burns Kumasi; the north's tribute to Asante ends
  GOLD_COAST: "1874-07-24",       // the Gold Coast Colony
  GYAMAN_FREE: "1875-01-01",
  SAMORI: "1878-01-01",           // Samori Ture faama, at Bissandugu
  BAFOULABE: "1879-01-01",        // the French post at Bafoulabé
  KITA: "1881-02-01",             // and at Kita
  KANKAN: "1881-01-01",           // Samori takes Kankan
  KABADOUGOU_SAMORI: "1881-07-01", // Kabadougou's alliance with Samori
  WASSOULOU: "1882-01-01",        // Samori subdues the Wassoulou
  BAMAKO: "1883-02-01",           // the French at Bamako
  TOGO: "1884-07-05",             // Nachtigal's treaty with Mlapa III of Togo
};

// The European states of the day, as build-eras.mjs's REGIMES names them, by year.
const ERAS = {
  france: [[1791, "Kingdom of France"], [1795, "French First Republic"], [1799, "French Directory"], [1804, "French Consulate"], [1814, "First French Empire"],
    [1847, "Bourbon Kingdom of France"], [1852, "French Second Republic"], [1870, "Second French Empire"], [9999, "French Third Republic"]],
  britain: [[1648, "Kingdom of England"], [1659, "Commonwealth of England"], [1706, "Kingdom of England"], [1800, "Kingdom of Great Britain"], [9999, "United Kingdom"]],
  netherlands: [[1794, "Dutch Republic"], [1805, "Batavian Republic"], [1809, "Kingdom of Holland"], [1813, "First French Empire"], [1814, "Sovereign Principality of the United Netherlands"],
    [9999, "Netherlands"]],
  denmark: [[1813, "Denmark-Norway"], [9999, "Kingdom of Denmark"]],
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
  if (O[key]) throw new Error("guinea: owner " + key + " twice");
  O[key] = tl.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
};
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };
const colony = (name, wiki) => ({ name, wiki, status: 1, people: 0 });

// Senegambia.
own("JOLOF", [[START, state("Jolof Empire")], [D.DANKI, { name: "Kingdom of Jolof", wiki: "Kingdom of Jolof" }]]);
own("WAALO", [[START, state("Waalo", "Waalo", dep("Jolof Empire"))], [D.DANKI, indep]]);
own("CAYOR", [[START, state("Cayor", "Cayor", dep("Jolof Empire"))], [D.DANKI, indep]]);
own("BAOL", [[START, state("Baol", "Baol", dep("Jolof Empire"))], [D.DANKI, indep]]);
own("SINE", [[START, state("Kingdom of Sine", "Kingdom of Sine", dep("Jolof Empire"))], [D.DANKI, indep]]);
own("SALOUM", [[D.SALOUM, state("Kingdom of Saloum", "Saloum", dep("Jolof Empire"))], [D.DANKI, indep]]);
own("LEBOU", [[D.LEBOU, state("Lebou Republic", "Lebou Republic")]]);
own("GREATFULO", [[D.DENIANKE, state("Denianke Kingdom", "Empire of Great Fulo")]]);
own("FUTATORO", [[D.TORODBE, state("Imamate of Futa Toro")]]);
own("GAJAAGA", [[START, state("Gajaaga", "Gajaaga", dep("Mali Empire"))], [D.GAJAAGA_FREE, indep]]);
own("BUNDU", [[D.BUNDU, state("Bundu", "Bundu (state)")], ...under("france", D.GAJAAGA_FRANCE, "1886-01-01", { status: 2 })]);
own("KHASSO", [[D.KHASSO, state("Khasso")], ...under("france", D.KHASSO_FRANCE, "1886-01-01", { status: 2 })]);
own("KAABU", [[START, state("Kaabu", "Kaabu", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("FULADU", [[D.KANSALA, state("Fuladu")]]);
own("NIUMI", [[START, state("Niumi", "Niumi", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("BADIBU", [[START, state("Baddibu", "Baddibu", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("KOMBO", [[START, state("Kombo", "Kombo", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("NIANI", [[START, state("Niani", "Niani District", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("WULI", [[START, state("Wuli", "Wuli", dep("Mali Empire"))], [D.KAABU_FREE, indep]]);
own("TRARZA", [["1640-01-01", state("Emirate of Trarza")]]);
own("BRAKNA", [["1674-01-01", state("Emirate of Brakna")]]);

// The Mande lands, the Niger, and the Sahel.
own("MALI", [[START, state("Mali Empire")]]);
own("SONGHAI", [[START, state("Songhai Empire")]]);
own("DJENNE", [[START, state("Djenné", "Djenné")]]);
own("DIARA", [[START, state("Kingdom of Diarra", "Kingdom of Diarra", dep("Mali Empire"))], [D.SONGHAI_DIARA, dep("Songhai Empire")], [D.TONDIBI, indep]]);
own("MASSINA_S", [[START, state("Sultanate of Massina", "Sultanate of Massina", dep("Mali Empire"))], ["1494-01-01", dep("Songhai Empire")], [D.TONDIBI, indep],
  [D.DJENNE_BAMANA, dep("Bamana Empire")]]);
own("PASHALIK", [[D.TONDIBI, state("Pashalik of Timbuktu", "Pashalik of Timbuktu", dep("Saadi Sultanate"))], [D.ARMA_ALAOUITE, dep("Morocco")], [D.ARMA_FREE, indep]]);
own("KAARTA", [[D.KAARTA, state("Kaarta")]]);
own("BAMANA", [[D.BAMANA, state("Bamana Empire")]]);
own("MASSINA", [[D.MASSINA, state("Massina Empire", "Caliphate of Hamdullahi")]]);
own("TOUCOULEUR", [[D.DINGUIRAYE, state("Toucouleur Empire")]]);
own("KENEDOUGOU", [[D.KENEDOUGOU, state("Kénédougou Kingdom")], [D.KONG, dep("Kong Empire")], [D.KENEDOUGOU_FREE, indep]]);
own("KONG", [[D.KONG, state("Kong Empire")]]);
own("GWIRIKO", [[D.GWIRIKO, state("Gwiriko", "Gwiriko", dep("Kong Empire"))], [D.GWIRIKO_FREE, indep]]);
own("WASSOULOU", [[D.SAMORI, state("Wassoulou Empire")]]);
own("KABADOUGOU", [[D.KABADOUGOU, state("Kabadougou Kingdom")], [D.KABADOUGOU_SAMORI, dep("Wassoulou Empire")]]);
own("FUTAJALLON", [[D.FUTA_JALLON, state("Imamate of Futa Jallon")]]);
own("OUAGA", [[START, state("Kingdom of Ouagadougou", "Mossi Kingdoms")]]);
own("YATENGA", [[START, state("Kingdom of Yatenga", "Yatenga")]]);
own("TENKODOGO", [[START, state("Kingdom of Tenkodogo", "Tenkodogo")]]);
own("GURMA", [[START, state("Gurma kingdom", "Gurma people")]]);
own("LIPTAKO", [[D.LIPTAKO, state("Emirate of Liptako", "Liptako")]]);

// The Volta basin, the Gold Coast, and the Slave Coast.
own("DAGBON", [[START, state("Dagbon", "Kingdom of Dagbon")], [D.DAGBON_ASANTE, dep("Ashanti Empire")], [D.KUMASI, indep]]);
own("MAMPRUGU", [[START, state("Mamprugu", "Mamprusi people")]]);
own("NANUMBA", [[START, state("Nanun", "Nanumba people")]]);
own("GONJA", [[D.GONJA, state("Gonja", "Gonja Kingdom")], [D.GONJA_ASANTE, dep("Ashanti Empire")], [D.KUMASI, indep]]);
own("WA", [["1650-01-01", state("Wa", "Wa, Ghana")]]);
own("BONO", [[START, state("Bono", "Bono State")]]);
own("GYAMAN", [[D.GYAMAN, state("Gyaman", "Kingdom of Gyaman")], [D.GYAMAN_ASANTE, dep("Ashanti Empire")], [D.GYAMAN_FREE, indep]]);
own("BOUNA", [[D.BOUNA, state("Bouna", "Bouna")]]);
own("ASANTE", [[D.ASANTE, state("Ashanti Empire", "Asante Empire", dep("Denkyira"))], [D.FEYIASE, indep]]);
own("DENKYIRA", [[D.DENKYIRA, state("Denkyira", "Kingdom of Denkyira")], [D.FEYIASE, dep("Ashanti Empire")], [D.KATAMANSO, indep],
  [D.BOND, { ruler: "United Kingdom", status: 2 }]]);
own("AKWAMU", [[D.AKWAMU, state("Akwamu", "Akwamu Empire")]]);
own("AKYEM", [[START, state("Akyem")], [D.AKYEM_ASANTE, dep("Ashanti Empire")], [D.KATAMANSO, indep]]);
own("AKUAPEM", [[D.AKUAPEM, state("Akuapem")]]);
own("FANTE", [[START, state("Fante", "Fante Confederacy")], [D.FANTE_ASANTE, dep("Ashanti Empire")], [D.KATAMANSO, indep], [D.BOND, { ruler: "United Kingdom", status: 2 }]]);
own("GA", [[START, state("Ga", "Ga people")], [D.AKYEM_AKWAMU, dep("Akyem")], [D.AKYEM_ASANTE, dep("Ashanti Empire")], [D.KATAMANSO, indep]]);
own("ANLO", [["1474-01-01", state("Anlo", "Anlo Ewe")], [D.ANLO_AKWAMU, dep("Akwamu")], [D.AKYEM_AKWAMU, indep]]);
own("GLIDJI", [[D.GLIDJI, state("Glidji", "Aného")]]);
own("SANWI", [[D.SANWI, state("Sanwi", "Kingdom of Sanwi")], ...under("france", D.SANWI_FRANCE, "1886-01-01", { status: 2 })]);

// The colonies.
own("SENEGAL", [...under("france", D.SAINT_LOUIS, D.SL_BRITISH1, colony("French Senegal", "French conquest of Senegal")),
  ...under("britain", D.SL_BRITISH1, D.SL_FRENCH2, colony("British Senegal", "British capture of Senegal")),
  ...under("france", D.SL_FRENCH2, D.SL_BRITISH2, colony("French Senegal", "French conquest of Senegal")),
  ...under("britain", D.SL_BRITISH2, D.SL_FRENCH3, colony("British Senegal", "British capture of Senegal")),
  ...under("france", D.SL_FRENCH3, "1886-01-01", colony("French Senegal", "French conquest of Senegal"))]);
own("FRSUDAN", [[D.BAFOULABE, { ...colony("French Sudan", "French Sudan"), ruler: "French Third Republic" }]]);
own("GAMBIA", [[D.GAMBIA, { ...colony("Gambia", "Gambia Colony and Protectorate"), ruler: "United Kingdom" }]]);
own("SIERRALEONE", under("britain", D.SIERRA_LEONE, "1886-01-01", colony("Sierra Leone", "Sierra Leone Colony and Protectorate")));
own("LIBERIA", [[D.LIBERIA, state("Colony of Liberia", "Colony of Liberia")], [D.LIBERIA_FREE, { name: "Liberia", wiki: "Liberia" }]]);
own("MARYLAND", [[D.MARYLAND, state("Maryland in Africa", "Republic of Maryland")]]);
own("PORTGUINEA", [[D.CACHEU, { ...colony("Portuguese Guinea", "Portuguese Guinea"), ruler: "Kingdom of Portugal" }]]);
own("PORTGOLD", [[D.ELMINA, { ...colony("Portuguese Gold Coast", "Portuguese Gold Coast"), ruler: "Kingdom of Portugal" }]]);
own("DUTCHGOLD", under("netherlands", D.ELMINA_DUTCH, "1886-01-01", colony("Dutch Gold Coast", "Dutch Gold Coast")));
own("DANISHGOLD", under("denmark", D.DANISH_ADA, "1886-01-01", colony("Danish Gold Coast", "Danish Gold Coast")));
own("GOLDCOAST", under("britain", D.CAPE_COAST, "1886-01-01", colony("Gold Coast", "Gold Coast (British colony)")));
own("GCPROT", [[D.BOND, { name: "Gold Coast", wiki: "Gold Coast (British colony)", ruler: "United Kingdom", status: 2, people: 0 }]]);
own("TOGOLAND", [[D.TOGO, { name: "Togoland", wiki: "Togoland", ruler: "German Empire", status: 2, people: 0 }]]);

// The peoples.
for (const [k, name, wiki] of [
  ["FULA", "Fula", "Fula people"], ["MANDINKA", "Mandinka", "Mandinka people"], ["BAMBARA", "Bambara", "Bambara people"], ["JOLA", "Jola", "Jola people"],
  ["BASSARI", "Bassari", "Bassari people"], ["BALANTA", "Balanta", "Balanta people"], ["PAPEL", "Papel", "Papel people"], ["MANJACK", "Manjack", "Manjack people"],
  ["BIJAGO", "Bijago", "Bijago people"], ["BIAFADA", "Biafada", "Biafada people"], ["NALU", "Nalu", "Nalu people"], ["BAGA", "Baga", "Baga people"],
  ["SUSU", "Susu", "Susu people"], ["JALONKE", "Jalonke", "Jalonke people"], ["KISSI", "Kissi", "Kissi people"], ["KPELLE", "Kpelle", "Kpelle people"],
  ["LOMA", "Loma", "Loma people"], ["DAN", "Dan", "Dan people"], ["KURANKO", "Kuranko", "Kuranko people"], ["TEMNE", "Temne", "Temne people"],
  ["MENDE", "Mende", "Mende people"], ["SHERBRO", "Sherbro", "Sherbro people"], ["KONO", "Kono", "Kono people"], ["VAI", "Vai", "Vai people"],
  ["DEI", "Dei", "Dei people"], ["BASSA", "Bassa", "Bassa people (Liberia)"], ["KRU", "Kru", "Kru people"], ["GREBO", "Grebo", "Grebo people"],
  ["GOLA", "Gola", "Gola people"], ["KRAHN", "Krahn", "Krahn people"], ["BETE", "Bété", "Bété people"], ["GURO", "Guro", "Guro people"],
  ["BAOULE", "Baoulé", "Baoulé people"], ["ANYI", "Anyi", "Anyi people"], ["LAGOON", "Lagoon peoples", "Lagoon languages"], ["SENUFO", "Senufo", "Senufo people"],
  ["MINIANKA", "Minianka", "Minianka people"], ["BWA", "Bwa", "Bwa people"], ["BOBO", "Bobo", "Bobo people"], ["SAMO", "Samo", "Samo people"],
  ["LOBI", "Lobi", "Lobi people"], ["GURUNSI", "Gurunsi", "Gurunsi peoples"], ["DAGAABA", "Dagaaba", "Dagaaba people"], ["SISAALA", "Sisaala", "Sisaala people"],
  ["KUSASI", "Kusasi", "Kusasi people"], ["KONKOMBA", "Konkomba", "Konkomba people"], ["KABYE", "Kabye", "Kabye people"], ["TEM", "Tem", "Tem people"],
  ["MOBA", "Moba", "Moba people"], ["GURMA_P", "Gurma", "Gurma people"], ["EWE", "Ewe", "Ewe people"], ["GUAN", "Guan", "Guan people"],
  ["ADANGBE", "Adangbe", "Adangbe people"], ["AKAN", "Akan", "Akan people"], ["KULANGO", "Kulango", "Kulango people"], ["DOGON", "Dogon", "Dogon people"],
  ["TUAREG", "Tuareg", "Tuareg people"], ["HASSAN", "Beni Hassan", "Beni Hassan"],
]) own(k, [[START, people(name, wiki)]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
const Z = (c) => (z) => c + "/" + z;
const SEN = Z("SEN"), GMB = Z("GMB"), GNB = Z("GNB"), GIN = Z("GIN"), SLE = Z("SLE"), LBR = Z("LBR"), MLI = Z("MLI"), BFA = Z("BFA"), CIV = Z("CIV"),
  GHA = Z("GHA"), TGO = Z("TGO"), MRT = Z("MRT");

// Senegambia and the river.
add(SEN("STLOUIS"), tl("1445 WAALO", D.SAINT_LOUIS + " SENEGAL"));
add(SEN("WAALO"), tl("1445 WAALO", D.WAALO_FRANCE + " SENEGAL"));
add(SEN("PODOR"), tl("1445 FULA", D.DENIANKE + " GREATFULO", D.TORODBE + " FUTATORO", D.PODOR + " SENEGAL"));
add([SEN("FUTA_E"), MRT("GORGOL")], tl("1445 FULA", D.DENIANKE + " GREATFULO", D.TORODBE + " FUTATORO"));
add(SEN("FERLO"), tl("1445 FULA"));
add(MRT("TRARZA"), tl("1445 HASSAN", "1640 TRARZA"));
add(MRT("BRAKNA"), tl("1445 HASSAN", "1674 BRAKNA"));
add(SEN("JOLOF"), tl("1445 JOLOF"));
add(SEN("CAYOR"), tl("1445 CAYOR"));
add(SEN("DAKAR"), tl("1445 CAYOR", D.LEBOU + " LEBOU", D.DAKAR + " SENEGAL"));
add(SEN("BAOL"), tl("1445 BAOL"));
add(SEN("SINE"), tl("1445 SINE"));
add([SEN("SALOUM"), GMB("SALOUM")], tl("1445 SINE", D.SALOUM + " SALOUM"));
add([SEN("RIP"), GMB("BADIBU")], tl("1445 BADIBU"));
add([SEN("BAKEL"), MRT("GUIDIMAKA")], tl("1445 GAJAAGA", D.GAJAAGA_FRANCE + " SENEGAL"));
add(SEN("BUNDU"), tl("1445 GAJAAGA", D.BUNDU + " BUNDU"));
add([SEN("WULI"), GMB("WULI")], tl("1445 WULI"));
add([SEN("NIANI"), GMB("NIANI")], tl("1445 NIANI"));
add(GMB("JANJANBUREH"), tl("1445 NIANI", D.MACCARTHY + " GAMBIA"));
add(GMB("NIUMI"), tl("1445 NIUMI"));
add(GMB("KOMBO"), tl("1445 KOMBO"));
add(GMB("BANJUL"), tl("1445 KOMBO", D.GAMBIA + " GAMBIA"));
add(GMB("KSTMARY"), tl("1445 KOMBO", D.KOMBO_STMARY + " GAMBIA"));
add(GMB("KIANG"), tl("1445 MALI", D.KAABU_FREE + " MANDINKA"));
add([GMB("FONI"), SEN("CASAMANCE"), GNB("FELUPE")], tl("1445 JOLA"));
add(SEN("ZIGUINCHOR"), tl("1445 JOLA", D.ZIGUINCHOR + " PORTGUINEA"));
add([SEN("FIRDU"), GMB("KANTORA"), GNB("KAABU")], tl("1445 KAABU", D.KANSALA + " FULADU"));
add([SEN("PAKAO"), GNB("OIO_K")], tl("1445 KAABU", D.KANSALA + " MANDINKA"));
add([SEN("BASSARI"), GIN("KOUNDARA")], tl("1445 BASSARI"));
add(SEN("SARAYA"), tl("1445 MALI", D.MALI_END + " MANDINKA"));

// The Guinea coast, the Futa Jallon, and the forest.
add(GNB("BALANTA"), tl("1445 BALANTA"));
add(GNB("CACHEU"), tl("1445 MANJACK", D.CACHEU + " PORTGUINEA"));
add(GNB("MANJACK"), tl("1445 MANJACK"));
add(GNB("BISSAU"), tl("1445 PAPEL", D.BISSAU + " PORTGUINEA"));
add(GNB("PAPEL"), tl("1445 PAPEL"));
add(GNB("BIJAGO"), tl("1445 BIJAGO"));
add(GNB("BIAFADA"), tl("1445 BIAFADA"));
add([GNB("NALU"), GIN("NALU")], tl("1445 NALU"));
add(GIN("BAGA"), tl("1445 BAGA"));
add(GIN("SUSU"), tl("1445 SUSU"));
add(GIN("FUTA"), tl("1445 JALONKE", D.FUTA_JALLON + " FUTAJALLON"));
add(GIN("DINGUIRAYE"), tl("1445 JALONKE", D.DINGUIRAYE + " TOUCOULEUR"));
add(GIN("JALONKE"), tl("1445 JALONKE"));
add(GIN("MANDING"), tl("1445 MALI", D.MALI_END + " MANDINKA"));
add(GIN("KANKAN"), tl("1445 MALI", D.MALI_END + " MANDINKA", D.KANKAN + " WASSOULOU"));
add(GIN("KEROUANE"), tl("1445 MANDINKA", D.SAMORI + " WASSOULOU"));
add(GIN("BEYLA"), tl("1445 MANDINKA", D.KANKAN + " WASSOULOU"));
add(GIN("KISSI"), tl("1445 KISSI"));
add([GIN("TOMA"), LBR("LOMA")], tl("1445 LOMA"));
add([GIN("KPELLE"), LBR("KPELLE")], tl("1445 KPELLE"));
add(SLE("FREETOWN"), tl("1445 TEMNE", D.SIERRA_LEONE + " SIERRALEONE"));
add(SLE("SHERBRO"), tl("1445 SHERBRO", D.SHERBRO + " SIERRALEONE"));
add(SLE("TEMNE"), tl("1445 TEMNE"));
add(SLE("KURANKO"), tl("1445 KURANKO"));
add(SLE("KONO"), tl("1445 KONO"));
add(SLE("MENDE"), tl("1445 MENDE"));
add(LBR("MONROVIA"), tl("1445 DEI", D.LIBERIA + " LIBERIA"));
add(LBR("BASSA"), tl("1445 BASSA", D.BASSA + " LIBERIA"));
add(LBR("RIVERCESS"), tl("1445 BASSA"));
add(LBR("SINOE"), tl("1445 KRU", D.SINOE + " LIBERIA"));
add(LBR("MARYLAND"), tl("1445 GREBO", D.MARYLAND + " MARYLAND", D.MARYLAND_LIBERIA + " LIBERIA"));
add([LBR("KRU"), CIV("KRU")], tl("1445 KRU"));
add(LBR("CAPEMOUNT"), tl("1445 VAI", D.CAPE_MOUNT + " LIBERIA"));
add(LBR("GOLA"), tl("1445 GOLA"));
add([LBR("DAN"), CIV("DAN")], tl("1445 DAN"));
add(LBR("KRAHN"), tl("1445 KRAHN"));

// The upper Senegal and the Niger.
add(MLI("KANGABA"), tl("1445 MALI", D.KANGABA + " MANDINKA"));
add(MLI("BAMAKO"), tl("1445 MALI", D.MALI_END + " BAMBARA", D.BAMANA_WIDE + " BAMANA", D.SEGOU + " BAMBARA", D.BAMAKO + " FRSUDAN"));
add(MLI("KOULIKORO"), tl("1445 MALI", D.MALI_END + " BAMBARA", D.BAMANA_WIDE + " BAMANA", D.SEGOU + " TOUCOULEUR"));
add(MLI("KOLOKANI"), tl("1445 MALI", D.MALI_END + " BAMBARA"));
add(MLI("NIORO"), tl("1445 DIARA", D.KAARTA + " KAARTA", D.NIORO + " TOUCOULEUR"));
add(MLI("KHASSO"), tl("1445 MALI", D.MALI_END + " MANDINKA", D.KHASSO + " KHASSO"));
add(MLI("BAFOULABE"), tl("1445 MALI", D.MALI_END + " MANDINKA", D.BAFOULABE + " FRSUDAN"));
add(MLI("KITA"), tl("1445 MALI", D.MALI_END + " MANDINKA", D.KITA + " FRSUDAN"));
add(MLI("KENIEBA"), tl("1445 MALI", D.MALI_END + " MANDINKA"));
add(MLI("WASSOULOU"), tl("1445 MALI", D.MALI_END + " FULA", D.WASSOULOU + " WASSOULOU"));
add(MLI("SEGOU"), tl("1445 BAMBARA", D.BAMANA + " BAMANA", D.SEGOU + " TOUCOULEUR"));
add([MLI("SAN"), BFA("BWA")], tl("1445 BWA"));
add(MLI("MINIANKA"), tl("1445 MINIANKA"));
add([MLI("SIKASSO"), BFA("KENEDOUGOU")], tl("1445 SENUFO", D.KENEDOUGOU + " KENEDOUGOU"));
add(MLI("DJENNE"), tl("1445 DJENNE", D.DJENNE_SONGHAI + " SONGHAI", D.TONDIBI + " PASHALIK", D.DJENNE_BAMANA + " BAMANA", D.MASSINA + " MASSINA", D.HAMDULLAHI + " TOUCOULEUR"));
add(MLI("MASSINA"), tl("1445 MASSINA_S", D.MASSINA + " MASSINA", D.HAMDULLAHI + " TOUCOULEUR"));
add(MLI("BANDIAGARA"), tl("1445 DOGON", D.BANDIAGARA + " TOUCOULEUR"));
add(MLI("DOGON"), tl("1445 DOGON"));
add(MLI("TIMBUKTU"), tl("1445 TUAREG", D.TIMBUKTU_SONGHAI + " SONGHAI", D.TIMBUKTU_ARMA + " PASHALIK", D.TIMBUKTU_MASSINA + " MASSINA", D.HAMDULLAHI + " TUAREG"));
add(MLI("GAO"), tl("1445 SONGHAI", D.TONDIBI + " PASHALIK", D.GAO_TUAREG + " TUAREG"));
add([MLI("TUAREG"), BFA("OUDALAN")], tl("1445 TUAREG"));

// The Volta basin.
add(BFA("OUAGA"), tl("1445 OUAGA"));
add(BFA("YATENGA"), tl("1445 YATENGA"));
add(BFA("TENKODOGO"), tl("1445 TENKODOGO"));
add(BFA("GURMA"), tl("1445 GURMA"));
add(BFA("LIPTAKO"), tl("1445 GURMA", D.LIPTAKO + " LIPTAKO"));
add(BFA("SOUM"), tl("1445 FULA"));
add(BFA("GWIRIKO"), tl("1445 BOBO", D.GWIRIKO + " GWIRIKO"));
add([BFA("SENUFO"), CIV("SENUFO")], tl("1445 SENUFO"));
add(BFA("SAMO"), tl("1445 SAMO"));
add([BFA("GURUNSI"), GHA("GURUNSI")], tl("1445 GURUNSI"));
add(BFA("LOBI"), tl("1445 LOBI"));
add(GHA("DAGBON"), tl("1445 DAGBON"));
add(GHA("MAMPRUSI"), tl("1445 MAMPRUGU"));
add(GHA("NANUMBA"), tl("1445 NANUMBA"));
add([GHA("KONKOMBA"), TGO("KONKOMBA")], tl("1445 KONKOMBA"));
add(GHA("GONJA"), tl("1445 GUAN", D.GONJA + " GONJA"));
add(GHA("WA"), tl("1445 DAGAABA", "1650 WA"));
add(GHA("DAGAABA"), tl("1445 DAGAABA"));
add(GHA("SISAALA"), tl("1445 SISAALA"));
add(GHA("KUSASI"), tl("1445 KUSASI"));
add(TGO("KABYE"), tl("1445 KABYE"));
add(TGO("TEM"), tl("1445 TEM"));
add(TGO("MOBA"), tl("1445 MOBA"));
add(TGO("GURMA"), tl("1445 GURMA_P"));

// Ivory Coast.
add(CIV("KONG"), tl("1445 SENUFO", D.KONG + " KONG"));
add(CIV("KABADOUGOU"), tl("1445 MANDINKA", D.KABADOUGOU + " KABADOUGOU"));
add(CIV("MANDE"), tl("1445 MANDINKA"));
add(CIV("GURO"), tl("1445 GURO"));
add(CIV("BAOULE"), tl("1445 GURO", D.BAOULE + " BAOULE"));
add(CIV("BETE"), tl("1445 BETE"));
add(CIV("LAGOONS"), tl("1445 LAGOON"));
add(CIV("INDENIE"), tl("1445 ANYI"));
add(CIV("SANWI"), tl("1445 ANYI", D.SANWI + " SANWI"));
add([CIV("GYAMAN"), GHA("GYAMAN")], tl("1445 KULANGO", D.GYAMAN + " GYAMAN"));
add(CIV("BOUNA"), tl("1445 KULANGO", D.BOUNA + " BOUNA"));

// The Gold Coast.
add(GHA("ELMINA"), tl("1445 FANTE", D.ELMINA + " PORTGOLD", D.ELMINA_DUTCH + " DUTCHGOLD", D.DUTCH_SOLD + " GOLDCOAST"));
add(GHA("CAPECOAST"), tl("1445 FANTE", D.CAPE_COAST + " GOLDCOAST"));
add(GHA("FANTE"), tl("1445 FANTE", D.GOLD_COAST + " GOLDCOAST"));
add([GHA("ASSIN"), GHA("WASSA")], tl("1445 AKAN", D.BOND + " GCPROT", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("DENKYIRA"), tl("1445 AKAN", D.DENKYIRA + " DENKYIRA", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("AHANTA"), tl("1445 AKAN", D.DUTCH_SOLD + " GOLDCOAST"));
add([GHA("SEFWI"), GHA("KWAHU")], tl("1445 AKAN"));
add(GHA("GA"), tl("1445 GA", D.AKWAMU_ACCRA + " AKWAMU", D.AKYEM_AKWAMU + " GA", D.DANISH_SOLD + " GCPROT", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("DANGME"), tl("1445 ADANGBE", D.AKWAMU_ADANGBE + " AKWAMU", D.AKYEM_AKWAMU + " ADANGBE", D.DANISH_ADA + " DANISHGOLD", D.DANISH_SOLD + " GCPROT",
  D.GOLD_COAST + " GOLDCOAST"));
add(GHA("KROBO"), tl("1445 ADANGBE"));
add(GHA("AKWAMU"), tl("1445 GUAN", D.AKUAPEM + " AKWAMU"));
add(GHA("AKUAPEM"), tl("1445 GUAN", D.AKWAMU + " AKWAMU", D.AKUAPEM + " AKUAPEM", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("AKYEM"), tl("1445 AKYEM", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("ADANSI"), tl("1445 AKAN", "1650 DENKYIRA", D.FEYIASE + " ASANTE"));
add(GHA("ASANTE"), tl("1445 AKAN", D.ASANTE + " ASANTE"));
add(GHA("AHAFO"), tl("1445 AKAN", D.BONO_ASANTE + " ASANTE"));
add(GHA("BONO"), tl("1445 BONO", D.BONO_ASANTE + " ASANTE"));
add(GHA("ANLO"), tl("1445 EWE", "1474 ANLO", D.GOLD_COAST + " GOLDCOAST"));
add(GHA("GUAN"), tl("1445 GUAN"));
add([GHA("EWE"), TGO("EWE")], tl("1445 EWE"));
add(TGO("LOME"), tl("1445 EWE", D.TOGO + " TOGOLAND"));
add(TGO("LACS"), tl("1445 EWE", D.GLIDJI + " GLIDJI", D.TOGO + " TOGOLAND"));

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function guineaRows() {
  return LAND.map(([zones, t]) => {
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map((e) => { const [d, k] = e.split(/\s+/); return { a: toDay(dateOf(d)), k }; });
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("guinea: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("guinea: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("guinea: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("guinea: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const guineaOwners = () => O;

export function buildGuinea(env) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = guineaRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("guinea: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("guinea: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("guinea: zones in no row: " + missing.join(", "));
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
