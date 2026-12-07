// The Caribbean from 1445 to 1885, for the dated maps: who held each island and foothold, by date (Noah, 6 December 2026: "please
// cover the colonization of the caribbean as the next historical pack"; the design in docs/superpowers/specs/2026-12-06-chronia-
// caribbean-colonisation-design.md). The Greater Antilles, the Bahamas and the Turks and Caicos, the Caymans, the Virgin Islands, the
// Lesser Antilles to Grenada, Barbados, and Trinidad and Tobago, the Dutch islands, Margarita, Bermuda, Providence Island and San
// Andrés, the Bay Islands, Belize, the Mosquito Coast, and the three Guianas, in 99 zones (tools/caribbean-zones.json, made by
// tools/caribbean-zones.py from Natural Earth's first-level divisions, Puerto Rico's municipios, and a few lines drawn by hand). It
// replaces the sources' shapes there: the French islands as "New France" and in 1790 as the "Province of Quebec", the Dutch islands
// and Guiana as "New Netherland", Puerto Rico as the Danish West Indies in 1750, St Thomas and St Croix as British from 1750, St Kitts,
// Grand Cayman, Providence Island, and Tortuga held by nobody, the large islands Spain's whole from the first town, and the Kalinago
// gone from Dominica and St Vincent by 1500.
//
// A colony is drawn under its own name with its empire's state of the day as ruler (status 1), as the builder names Jamaica,
// Barbados, and Saint-Domingue; a wartime occupation that lasted a year or more is the colony's name under the occupier (status 4),
// and a shorter one that gave the land back to the same holder is left out (Havana under the British from August 1762 to July 1763,
// eleven months, which on the map's 1 July would show for 1763 alone, six days before the handover). Neutral islands by treaty are
// claimed land (status 6) where nobody else lived, and the Kalinago's where they did. On the large islands a colony holds what its
// settlers held: Spain's towns and their districts in the conquest years, western Hispaniola empty after the devastaciones of 1605
// and 1606 until the French, and the Maroons' mountains in Jamaica until the treaties of 1739. Peoples with no state of their own are
// peoples (hatched). The zones follow today's units and a few hand lines, so every line is dotted. A year is the state of things on
// 1 July, as everywhere in the builder; dates given as the first of January are known only to the year, and are so marked.

export const CAR_FROM = 1445, CAR_TO = 1885, CAR_OFF_KM2 = 10000, CAR_KEEP_KM2 = 5000, CAR_KEEP_THICK_KM = 15;
const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

// Treaties and other dates shared by many rows.
const D = {
  RYSWICK: "1697-09-20",          // Spain recognises the French in western Hispaniola
  UTRECHT: "1713-04-11",          // St Kitts wholly British; France keeps Cayenne to the Oyapock
  AIX: "1748-10-18",              // Aix-la-Chapelle: St Lucia, Dominica, St Vincent, and Tobago neutral
  PARIS1763: "1763-02-10",        // Grenada, St Vincent, Dominica, and Tobago to Britain; Guadeloupe, Martinique, and St Lucia to France
  RETURN1763: "1763-07-04",       // Guadeloupe handed back (worldstatesmen); Martinique in the same month, the day not known here
  VERSAILLES: "1783-09-03",
  RETURN1784: "1784-01-01",       // the islands taken in the American war handed back, in the first days of 1784 (St Vincent on the 1st)
  BASEL: "1795-07-22",            // Spain cedes Santo Domingo to France
  AMIENS: "1802-03-25",
  PARIS1814: "1814-05-30",
  RETURN1814: "1814-12-07",       // Guadeloupe handed back to France (worldstatesmen); Martinique in the same weeks
  LONDON1814: "1814-08-13",       // the Convention of London: Demerara, Essequibo, and Berbice British
  HAITI: "1804-01-01",            // Dessalines declares Haiti's independence
  HAITI_SPLIT: "1806-10-17",      // Dessalines killed: Christophe's State of Haiti in the north, Pétion's republic in the south
  HAITI_KINGDOM: "1811-03-28",
  HAITI_ONE: "1820-10-26",        // Boyer takes Cap-Haïtien after Christophe's death
  SPANISH_HAITI: "1821-12-01",
  HAITI_EAST: "1822-02-09",       // Boyer enters Santo Domingo
  DOMINICAN: "1844-02-27",
  HAITI_EMPIRE: "1849-08-26",     // Soulouque emperor
  HAITI_REPUBLIC: "1859-01-15",
  SPAIN_SD: "1861-03-18",         // Santana's annexation to Spain
  RESTORATION: "1865-07-11",      // the Spanish leave Santo Domingo
  CURACAO_DEP: "1845-07-16",      // the six Dutch islands one colony, Curaçao and Dependencies
  KNIGHTS: "1651-05-24",          // the Compagnie des Îles d'Amérique sells St Croix, St Barthélemy, and French St Kitts and Saint-Martin to the Order
  KNIGHTS_END: "1666-01-04",      // the Order's islands to the Compagnie des Indes Occidentales (sold in 1665; French rule from this day on St Croix)
};

const ERAS = {
  spain: [[1515, "Crown of Castile"], [1872, "Kingdom of Spain"], [1874, "First Spanish Republic"], [9999, "Kingdom of Spain"]],
  britain: [[1648, "Kingdom of England"], [1659, "Commonwealth of England"], [1706, "Kingdom of England"], [1800, "Kingdom of Great Britain"], [9999, "United Kingdom"]],
  france: [[1791, "Kingdom of France"], [1795, "French First Republic"], [1799, "French Directory"], [1804, "French Consulate"], [1814, "First French Empire"],
    [1847, "Bourbon Kingdom of France"], [1852, "French Second Republic"], [1870, "Second French Empire"], [9999, "French Third Republic"]],
  netherlands: [[1794, "Dutch Republic"], [1805, "Batavian Republic"], [1809, "Kingdom of Holland"], [1813, "First French Empire"],
    [1814, "Sovereign Principality of the United Netherlands"], [9999, "Netherlands"]],
  denmark: [[1813, "Denmark-Norway"], [9999, "Kingdom of Denmark"]],
  sweden: [[1720, "Swedish Empire"], [1814, "Kingdom of Sweden"], [9999, "United Kingdoms of Sweden and Norway"]],
  portugal: [[9999, "Kingdom of Portugal"]],
};
// An owner under an empire: its name and status, with the empire's state of the day as ruler, changing on 1 January after each era's
// last year (as REGIMES in build-eras.mjs does). Claims follow the same eras.
const under = (g, extra, claimsOf) => {
  const eras = ERAS[g], at = (y) => eras.find(([last]) => y <= last)[1];
  const out = [[START, { ...extra, ruler: at(CAR_FROM), ...(claimsOf ? { claims: claimsOf(CAR_FROM) } : {}) }]];
  for (const [last] of eras) if (last >= CAR_FROM && last < CAR_TO) out.push([`${last + 1}-01-01`, { ruler: at(last + 1), ...(claimsOf ? { claims: claimsOf(last + 1) } : {}) }]);
  return out;
};
const rulerOf = (g, y) => ERAS[g].find(([last]) => y <= last)[1];

const O = {};
const own = (key, tl) => {
  if (O[key]) throw new Error("caribbean: owner " + key + " twice");
  O[key] = tl.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
};
const colony = (g, name, wiki, status = 1) => under(g, { name, wiki, status, people: 0 });
const occupied = (g, name, wiki) => under(g, { name, wiki, status: 4, people: 0 });
const state = (name, wiki = name, extra = {}) => [[START, { name, wiki, ruler: "", status: 0, people: 0, ...extra }]];
const people = (name, wiki) => [[START, { name, wiki, ruler: "", status: 0, people: 1 }]];
const empty = (reason) => [[START, { empty: reason }]];

// The peoples, under the names English-language histories use today. The Taíno are one name on every island (the Classic Taíno of
// Hispaniola and Puerto Rico and the Western Taíno of Cuba and Jamaica are archaeologists' divisions of one people, and the map's
// sources call them all Taíno).
own("TAINO", people("Taíno", "Taíno"));
own("LUCAYAN", people("Lucayan", "Lucayan people"));
own("GUANA", people("Guanahatabey", "Guanahatabey"));
own("KALINAGO", people("Kalinago", "Kalinago"));
own("GARIFUNA", people("Garifuna", "Garifuna"));
own("MAROONS", people("Jamaican Maroons", "Jamaican Maroons"));
own("CAQUETIO", people("Caquetío", "Caquetío people"));
own("GUAIQUERI", people("Guaiquerí", "Guaiquerí people"));
own("PECH", people("Pech", "Pech people"));
own("MISKITO", people("Miskito", "Miskito people"));
own("MAYA", people("Maya", "Maya peoples"));
own("LOKONO", people("Lokono", "Lokono"));
own("KALINA", people("Kalina", "Kalina people"));
own("PALIKUR", people("Palikur", "Palikur people"));
own("WARAO", people("Warao", "Warao people"));
own("AKAWAIO", people("Akawaio", "Akawaio people"));
own("PATAMONA", people("Patamona", "Patamona"));
own("WAPISHANA", people("Wapishana", "Wapishana people"));
own("TIRIYO", people("Tiriyó", "Tiriyó people"));
own("WAYANA", people("Wayana", "Wayana people"));

// Land held by nobody, with the reason.
own("NOBODY_NEVER", empty("no people lived on these islands before the Europeans came, as far as the histories know"));
own("NOBODY_BERMUDA", empty("Bermuda had no people before the English, and from 11 July 1612 the small territories' table of build-eras.mjs draws it, over any table's span"));
own("NOBODY_LUCAYANS", empty("the Lucayans were carried off to Hispaniola's mines and pearl beds by about 1520, and the islands were empty until the English came in the 1640s"));
own("NOBODY_DEVASTATION", empty("Osorio's devastaciones of 1605 and 1606 moved the people of the north and west coasts inland, and only hunters lived here until the French"));
own("NOBODY_VIRGINS", empty("the Virgin Islands were emptied of their people by Spanish slavers and Charles V's expedition of 1555, and lay empty until the Europeans' settlements of the seventeenth century"));
own("NOBODY_BARBADOS", empty("Barbados was emptied of its people by Spanish slavers in the early sixteenth century (the year here is approximate) and was empty when the English landed in 1625"));
own("NOBODY_ABANDONED", empty("the settlement was abandoned or destroyed, and nobody held the land until the next one"));
own("NOBODY_BAYISLANDS", empty("the Spanish destroyed the English settlement on Roatán in 1650 and carried off the islanders, and the islands lay empty for nearly a century"));

// Spain's colonies. The Spanish Empire is the builder's name for Spain's mainland span (New Spain and Central America), which Belize,
// the Bay Islands, and the western islands join while they are Spain's.
own("SD", colony("spain", "Santo Domingo", "Captaincy General of Santo Domingo"));
own("CUBA", colony("spain", "Cuba", "Captaincy General of Cuba"));
own("PR", colony("spain", "Puerto Rico", "Captaincy General of Puerto Rico"));
own("JM_ES", colony("spain", "Spanish Jamaica", "Colony of Santiago"));
own("TRINIDAD_ES", colony("spain", "Trinidad", "History of Trinidad and Tobago"));
own("MARGARITA", colony("spain", "Margarita", "Margarita Island"));
own("CUW_ES", colony("spain", "Curaçao", "History of Curaçao"));
own("ABW_ES", colony("spain", "Aruba", "History of Aruba"));
own("BON_ES", colony("spain", "Bonaire", "History of Bonaire"));
own("STMARTIN_ES", colony("spain", "Saint Martin", "Saint Martin (island)"));
// These, like the Spanish Empire and the mainland republics below, are pieces of larger states the sources draw (host), so they are not
// labelled apart.
const hosted = (tl) => tl.map(([d, a], i) => [d, i ? a : { ...a, host: true }]);
own("SPAIN_MAIN", hosted(colony("spain", "Spanish Empire", "Spanish Empire", 5)));
own("SPAIN_MAIN_OCC", hosted(occupied("spain", "Spanish Empire", "Spanish Empire")));
own("TORTUGA_ES", occupied("spain", "Tortuga", "Tortuga (Haiti)"));
own("NEWGRANADA", hosted(colony("spain", "Viceroyalty of New Granada", "Viceroyalty of New Granada", 5)));

// France's colonies.
own("SDG", colony("france", "Saint-Domingue", "Saint-Domingue"));
own("SD_FR", colony("france", "Santo Domingo", "Captaincy General of Santo Domingo"));
own("TORTUGA_FR", colony("france", "Tortuga", "Tortuga (Haiti)"));
own("GLP", colony("france", "Guadeloupe", "History of Guadeloupe"));
own("MTQ", colony("france", "Martinique", "History of Martinique"));
own("LCA_FR", colony("france", "Saint Lucia", "History of Saint Lucia"));
own("GRD_FR", colony("france", "Grenada", "History of Grenada"));
own("TOBAGO_FR", colony("france", "Tobago", "History of Tobago"));
own("SC_FR", colony("france", "Saint-Christophe", "Saint Kitts"));
own("MAF_FR", colony("france", "Saint-Martin", "Collectivity of Saint Martin"));
own("BLM_FR", colony("france", "Saint Barthelemy", "Saint Barthélemy"));
own("STCROIX_FR", colony("france", "Sainte-Croix", "Saint Croix"));
own("GUF", colony("france", "French Guiana", "French Guiana"));
// French occupations.
own("SK_FROCC", occupied("france", "Saint Kitts", "Saint Kitts"));
own("NEVIS_FROCC", occupied("france", "Nevis", "Nevis"));
own("MSR_FROCC", occupied("france", "Montserrat", "Montserrat"));
own("DMA_FROCC", occupied("france", "Dominica", "Dominica"));
own("VCT_FROCC", occupied("france", "Saint Vincent", "Saint Vincent (island)"));
own("GRD_FROCC", occupied("france", "Grenada", "History of Grenada"));
own("TOBAGO_FROCC", occupied("france", "Tobago", "History of Tobago"));
own("TCA_FROCC", occupied("france", "Turks and Caicos Islands", "History of the Turks and Caicos Islands"));
own("STATIA_FROCC", occupied("france", "Sint Eustatius", "Sint Eustatius"));
own("SABA_FROCC", occupied("france", "Saba", "Saba (island)"));
own("SXM_FROCC", occupied("france", "Sint Maarten", "Sint Maarten"));
own("ESSEQUIBO_FROCC", occupied("france", "Essequibo", "Essequibo (colony)"));
own("DEMERARA_FROCC", occupied("france", "Demerara", "Demerara"));
own("BERBICE_FROCC", occupied("france", "Berbice", "Berbice"));
// The Order of Saint John (the builder's Hospitaller Malta) held the French islands from 1651 to 1665.
own("SC_HM", [[START, { name: "Saint-Christophe", wiki: "Saint Kitts", ruler: "Hospitaller Malta", status: 1, people: 0 }]]);
own("MAF_HM", [[START, { name: "Saint-Martin", wiki: "Collectivity of Saint Martin", ruler: "Hospitaller Malta", status: 1, people: 0 }]]);
own("BLM_HM", [[START, { name: "Saint Barthelemy", wiki: "Saint Barthélemy", ruler: "Hospitaller Malta", status: 1, people: 0 }]]);
own("STCROIX_HM", [[START, { name: "Sainte-Croix", wiki: "Saint Croix", ruler: "Hospitaller Malta", status: 1, people: 0 }]]);

// England's and Britain's colonies.
own("JM", colony("britain", "Jamaica", "Colony of Jamaica"));
own("BRB", colony("britain", "Barbados", "History of Barbados"));
own("SK", colony("britain", "Saint Kitts", "Saint Kitts"));
own("SKN", colony("britain", "Saint Kitts and Nevis", "Saint Kitts and Nevis"));
own("NEVIS", colony("britain", "Nevis", "Nevis"));
own("ANTIGUA", colony("britain", "Antigua", "Antigua"));
own("BARBUDA", colony("britain", "Barbuda", "Barbuda", 5));
own("ATB", colony("britain", "Antigua and Barbuda", "Antigua and Barbuda"));
own("MSR", colony("britain", "Montserrat", "Montserrat"));
own("AIA", colony("britain", "Anguilla", "Anguilla"));
own("VGB", colony("britain", "British Virgin Islands", "British Virgin Islands"));
own("STCROIX_EN", colony("britain", "Saint Croix", "Saint Croix"));
own("DMA", colony("britain", "Dominica", "Dominica"));
own("VCT", colony("britain", "Saint Vincent", "Saint Vincent (island)"));
own("GRD", colony("britain", "Grenada", "History of Grenada"));
own("TOBAGO_EN", colony("britain", "Tobago", "History of Tobago"));
own("TRINIDAD", colony("britain", "Trinidad", "History of Trinidad and Tobago"));
own("LCA", colony("britain", "Saint Lucia", "History of Saint Lucia"));
own("BAHAMAS", colony("britain", "Bahamas", "Colony of the Bahamas"));
own("ELEUTHERA", colony("britain", "Eleuthera", "Eleutheran Adventurers"));
own("TCA", colony("britain", "Turks and Caicos Islands", "History of the Turks and Caicos Islands", 5));
own("TCA_COLONY", colony("britain", "Turks and Caicos Islands", "History of the Turks and Caicos Islands"));
own("CAYMAN", colony("britain", "Cayman Islands", "History of the Cayman Islands", 5));
own("PROVIDENCE", colony("britain", "Providence Island", "Providence Island colony"));
own("TORTUGA_EN", colony("britain", "Tortuga", "Tortuga (Haiti)"));
own("BAYISLANDS", colony("britain", "Bay Islands", "Colony of the Bay Islands"));
own("BELIZE", colony("britain", "Belize", "History of Belize (1506–1862)", 5));
own("BRHONDURAS", colony("britain", "British Honduras", "British Honduras"));
own("WILLOUGHBY", colony("britain", "Willoughbyland", "Willoughbyland"));
own("BRGUIANA", colony("britain", "British Guiana", "British Guiana"));
own("ESSEQUIBO_BR", colony("britain", "Essequibo", "Essequibo (colony)"));
own("DEMERARA_BR", colony("britain", "Demerara", "Demerara"));
own("BERBICE_BR", colony("britain", "Berbice", "Berbice"));
// British and English occupations.
own("SDG_BROCC", occupied("britain", "Saint-Domingue", "British occupation of Saint-Domingue"));
own("GLP_BROCC", occupied("britain", "Guadeloupe", "History of Guadeloupe"));
own("MTQ_BROCC", occupied("britain", "Martinique", "History of Martinique"));
own("LCA_BROCC", occupied("britain", "Saint Lucia", "History of Saint Lucia"));
own("DMA_BROCC", occupied("britain", "Dominica", "Dominica"));
own("VCT_BROCC", occupied("britain", "Saint Vincent", "Saint Vincent (island)"));
own("GRD_BROCC", occupied("britain", "Grenada", "History of Grenada"));
own("TOBAGO_BROCC", occupied("britain", "Tobago", "History of Tobago"));
own("TRINIDAD_BROCC", occupied("britain", "Trinidad", "History of Trinidad and Tobago"));
own("SC_ENOCC", occupied("britain", "Saint-Christophe", "Saint Kitts"));
own("DWI_BROCC", occupied("britain", "Danish West Indies", "Danish West Indies"));
own("CUW_BROCC", occupied("britain", "Curaçao", "History of Curaçao"));
own("ABW_BROCC", occupied("britain", "Aruba", "History of Aruba"));
own("BON_BROCC", occupied("britain", "Bonaire", "History of Bonaire"));
own("STATIA_BROCC", occupied("britain", "Sint Eustatius", "Sint Eustatius"));
own("SABA_BROCC", occupied("britain", "Saba", "Saba (island)"));
own("SXM_BROCC", occupied("britain", "Sint Maarten", "Sint Maarten"));
own("MAF_BROCC", occupied("britain", "Saint-Martin", "Collectivity of Saint Martin"));
own("SUR_BROCC", occupied("britain", "Surinam", "Surinam (Dutch colony)"));
own("ESSEQUIBO_BROCC", occupied("britain", "Essequibo", "Essequibo (colony)"));
own("DEMERARA_BROCC", occupied("britain", "Demerara", "Demerara"));
own("BERBICE_BROCC", occupied("britain", "Berbice", "Berbice"));
own("PROVIDENCE_OCC", occupied("britain", "Providence Island", "Providence Island colony"));

// The Netherlands' colonies.
own("CUW", colony("netherlands", "Curaçao", "History of Curaçao"));
own("ABW", colony("netherlands", "Aruba", "History of Aruba"));
own("BON", colony("netherlands", "Bonaire", "History of Bonaire"));
own("CURDEP", colony("netherlands", "Curaçao and Dependencies", "Curaçao and Dependencies"));
own("STATIA", colony("netherlands", "Sint Eustatius", "Sint Eustatius"));
own("SABA", colony("netherlands", "Saba", "Saba (island)"));
own("SXM", colony("netherlands", "Sint Maarten", "Sint Maarten"));
own("DVI", colony("netherlands", "Dutch Virgin Islands", "Dutch Virgin Islands"));
own("NEWWALCHEREN", colony("netherlands", "New Walcheren", "History of Tobago"));
own("SUR", colony("netherlands", "Surinam", "Surinam (Dutch colony)"));
own("ESSEQUIBO", colony("netherlands", "Essequibo", "Essequibo (colony)"));
own("DEMERARA", colony("netherlands", "Demerara", "Demerara"));
own("BERBICE", colony("netherlands", "Berbice", "Berbice"));
own("CAYENNE_NL", colony("netherlands", "Cayenne", "Cayenne"));
// Dutch occupations of English islands.
own("STATIA_ENOCC", occupied("britain", "Sint Eustatius", "Sint Eustatius"));
own("SABA_ENOCC", occupied("britain", "Saba", "Saba (island)"));

// The other empires.
own("DWI", colony("denmark", "Danish West Indies", "Danish West Indies"));
own("BLM_SE", colony("sweden", "Saint Barthelemy", "Saint Barthélemy"));
own("GUF_PT", occupied("portugal", "French Guiana", "Portuguese conquest of French Guiana"));
own("NEWCOURLAND", [[START, { name: "New Courland", wiki: "Curonian colonization of the Americas", ruler: "Duchy of Courland", status: 1, people: 0 }]]);

// Neutral islands by treaty, where nobody else lived: claimed by France and England (Great Britain from 1707), held by neither.
const NEUTRAL = (y) => ["Kingdom of France", rulerOf("britain", y)];
own("TOBAGO_NEUTRAL", under("britain", { name: "Tobago", wiki: "History of Tobago", status: 6, people: 0 }, NEUTRAL).map(([d, a]) => [d, { ...a, ruler: "" }]));
own("LCA_NEUTRAL", under("britain", { name: "Saint Lucia", wiki: "History of Saint Lucia", status: 6, people: 0 }, NEUTRAL).map(([d, a]) => [d, { ...a, ruler: "" }]));

// The states of Hispaniola, the Mosquito Coast, and the mainland.
own("HAITI_EMPIRE1", state("Empire of Haiti", "First Empire of Haiti"));
own("HAITI_STATE", state("State of Haiti"));
own("HAITI_KINGDOM", state("Kingdom of Haiti"));
own("HAITI_REP", state("Republic of Haiti", "Republic of Haiti (1820–1849)"));
own("HAITI_EMPIRE2", state("Empire of Haiti", "Second Empire of Haiti"));
own("HAITI_REP2", state("Republic of Haiti", "History of Haiti"));
own("SPANISH_HAITI", state("Republic of Spanish Haiti"));
own("DOMREP", state("Dominican Republic", "First Dominican Republic"));
own("DOMREP2", state("Dominican Republic", "Second Dominican Republic"));
// The Miskito kings were crowned under the protection of Jamaica's governors from Jeremy I (1687); Britain gave up the Mosquito Shore
// by the Convention of London (1786) and left in 1787, and declared a protectorate again in the 1840s.
own("MOSQUITO", [[START, { name: "Mosquito Kingdom", wiki: "Mosquito Coast", ruler: rulerOf("britain", 1687), status: 2, people: 0 }], ["1707-01-01", { ruler: "Kingdom of Great Britain" }],
  ["1787-06-01", { ruler: "", status: 0 }], ["1844-01-01", { ruler: "United Kingdom", status: 2 }]]);
own("MOSQUITO_RESERVE", state("Mosquito Reserve", "Mosquito Coast", { ruler: "Nicaragua", status: 5 }));
own("HONDURAS", hosted(state("Honduras")));
own("NICARAGUA", hosted(state("Nicaragua")));
own("GRANCOL", hosted(state("Gran Colombia")));
own("VENEZUELA", hosted(state("Venezuela")));
own("NEWGRANADA_REP", hosted(state("Republic of New Granada")));
own("GRANADINE", hosted(state("Granadine Confederation")));
own("USCOLOMBIA", hosted(state("United States of Colombia")));

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");

// ---------------------------------------------------------------------------------------------------------------------------------
// Cuba. Velázquez landed at Baracoa in 1511 (the town founded on 15 August); Hatuey was burned in 1512; Bayamo was founded on 5
// November 1513, Trinidad, Sancti Spíritus, and Puerto Príncipe in 1514, and Havana, on the south coast, on 25 July 1515, which closed
// the conquest. The Guanahatabey of the far west and the Isle of Pines are not recorded after it (their end is the conquest's year).
// The British held Havana from August 1762 to July 1763, eleven months, left out.
const CUBA_DONE = "1515-07-25";
add("CUB/BARACOA", tl("1445 TAINO", "1511-08-15 CUBA"));
add("CUB/ORIENTE", tl("1445 TAINO", "1513-11-05 CUBA"));
add("CUB/CENTRO", tl("1445 TAINO", "1514-01-01 CUBA"));
add("CUB/HAVANA", tl("1445 TAINO", CUBA_DONE + " CUBA"));
add(["CUB/PINAR", "CUB/PINOS"], tl("1445 GUANA", CUBA_DONE + " CUBA"));

// ---------------------------------------------------------------------------------------------------------------------------------
// Hispaniola. Columbus's La Isabela (6 January 1494) and the forts of the Cibao, which the battle of the Vega Real (27 March 1495)
// opened; Santo Domingo (4 August 1496); the Ciguayos' north-east after Mayobanex's capture in 1498 (the year only); the west after
// Ovando's massacre at Xaraguá (1503) and the villas of 1503 and 1504, Yaguana (Léogâne), Salvatierra, Puerto Real, and Lares de
// Guahaba, and the east after the war of Higüey (1503 and 1504): the year 1504 for both. Enriquillo held the Bahoruco from 1519 to
// the peace of 1533. Osorio's devastaciones (1605 and 1606) emptied the north and west coasts and the whole west; the Spanish came
// back to Hinche in 1704 and to the north coast at Puerto Plata and Monte Cristi about 1750 (the year is approximate).
const CONQUEST_WEST = "1504-01-01", DEVASTATION = "1606-01-01";
const SPANISH_PART = (from) => [from + " SD", D.BASEL + " SD_FR", "1809-07-11 SD", D.SPANISH_HAITI + " SPANISH_HAITI", D.HAITI_EAST + " HAITI_REP",
  D.DOMINICAN + " DOMREP", D.SPAIN_SD + " SD", D.RESTORATION + " DOMREP2"];
add("DOM/ISABELA", tl("1445 TAINO", "1494-01-06 SD", DEVASTATION + " NOBODY_DEVASTATION", ...SPANISH_PART("1750-01-01")));
add("DOM/CIBAO", tl("1445 TAINO", ...SPANISH_PART("1495-03-27")));
add("DOM/SANTODOMINGO", tl("1445 TAINO", ...SPANISH_PART("1496-08-04")));
add("DOM/CIGUAYO", tl("1445 TAINO", ...SPANISH_PART("1498-01-01")));
add(["DOM/HIGUEY", "DOM/AZUA"], tl("1445 TAINO", ...SPANISH_PART(CONQUEST_WEST)));
add("DOM/BAHORUCO", tl("1445 TAINO", CONQUEST_WEST + " SD", "1519-01-01 TAINO", ...SPANISH_PART("1533-08-01")));
add("DOM/MONTECRISTI", tl("1445 TAINO", CONQUEST_WEST + " SD", DEVASTATION + " NOBODY_DEVASTATION", ...SPANISH_PART("1750-01-01")));
// Saint-Domingue. Tortuga: the Providence Island Company's English (1631, driven out by the Spanish raid of January 1635), Levasseur's
// French (August 1640), the Spanish garrison (January 1654, withdrawn in 1655), and the French for good from du Rausset (1659); the
// coast from d'Ogeron, governor from 1665, at Port-de-Paix and Léogâne; Cap-Français (1670); the rest of the west from Spain's cession
// at Ryswick (1697). The British held the Grand'Anse and the Môle from September 1793, Saint-Marc from December 1793, and
// Port-au-Prince from June 1794, until Maitland's withdrawal in 1798 (May in the west, October in the north and the Grand'Anse); the
// departments stand for the coasts they held. Haiti from 1 January 1804: Dessalines's empire, then from his death (17 October 1806)
// Christophe's State of Haiti (a kingdom from 1811) in the north and Pétion's republic in the south, one republic again from Boyer's
// entry into Cap-Haïtien (26 October 1820), the whole island from 1822 to 1844, and Soulouque's empire from 1849 to 1859.
const HAITI_NORTH = [D.HAITI + " HAITI_EMPIRE1", D.HAITI_SPLIT + " HAITI_STATE", D.HAITI_KINGDOM + " HAITI_KINGDOM", D.HAITI_ONE + " HAITI_REP",
  D.HAITI_EMPIRE + " HAITI_EMPIRE2", D.HAITI_REPUBLIC + " HAITI_REP2"];
const HAITI_SOUTH = [D.HAITI + " HAITI_EMPIRE1", D.HAITI_SPLIT + " HAITI_REP", D.HAITI_EMPIRE + " HAITI_EMPIRE2", D.HAITI_REPUBLIC + " HAITI_REP2"];
const WEST = (fr) => ["1445 TAINO", CONQUEST_WEST + " SD", DEVASTATION + " NOBODY_DEVASTATION", fr + " SDG"];
add("HTI/TORTUGA", tl("1445 TAINO", CONQUEST_WEST + " SD", DEVASTATION + " NOBODY_DEVASTATION", "1631-01-01 TORTUGA_EN", "1635-01-01 NOBODY_ABANDONED",
  "1640-08-31 TORTUGA_FR", "1654-01-10 TORTUGA_ES", "1655-08-01 NOBODY_ABANDONED", "1659-01-01 TORTUGA_FR", "1665-01-01 SDG", ...HAITI_NORTH));
add("HTI/NORDOUEST", tl(...WEST("1665-01-01"), "1793-09-22 SDG_BROCC", "1798-10-02 SDG", ...HAITI_NORTH));
add("HTI/OUEST", tl(...WEST("1665-01-01"), "1794-06-04 SDG_BROCC", "1798-05-08 SDG", ...HAITI_SOUTH));
add("HTI/NORD", tl(...WEST("1670-01-01"), ...HAITI_NORTH));
add("HTI/ARTIBONITE", tl(...WEST(D.RYSWICK), "1793-12-01 SDG_BROCC", "1798-05-08 SDG", ...HAITI_NORTH));
add("HTI/NORDEST", tl(...WEST(D.RYSWICK), ...HAITI_NORTH));
add("HTI/GRANDANSE", tl(...WEST(D.RYSWICK), "1793-09-20 SDG_BROCC", "1798-10-02 SDG", ...HAITI_SOUTH));
add(["HTI/NIPPES", "HTI/SUDEST", "HTI/SUD"], tl(...WEST(D.RYSWICK), ...HAITI_SOUTH));
// The central plateau (Hinche): Spanish again from 1704, French by the cession of Basel (1795), and Haiti's from 1804, which kept it
// when Spain took back the east in 1809 and when the Dominican Republic broke away in 1844.
add("HTI/CENTRE", tl("1445 TAINO", CONQUEST_WEST + " SD", DEVASTATION + " NOBODY_DEVASTATION", "1704-01-01 SD", D.BASEL + " SD_FR", ...HAITI_NORTH));

// ---------------------------------------------------------------------------------------------------------------------------------
// Jamaica. Esquivel's Sevilla la Nueva, founded at the end of 1509, on St Ann's Bay; the north coast by about 1515 and the island by
// about 1520 (both years approximate). Penn and Venables landed on 10 May 1655. The slaves the Spanish freed went to the mountains,
// the Leeward Maroons in the Cockpit Country and the Windward Maroons in the Blue Mountains, until Cudjoe's treaty (1 March 1739) and
// Quao's (23 June 1739); their towns then lay inside the colony.
add("JAM/STANN", tl("1445 TAINO", "1510-01-01 JM_ES", "1655-05-10 JM"));
add("JAM/NORTH", tl("1445 TAINO", "1515-01-01 JM_ES", "1655-05-10 JM"));
add("JAM/SOUTH", tl("1445 TAINO", "1520-01-01 JM_ES", "1655-05-10 JM"));
add("JAM/COCKPIT", tl("1445 TAINO", "1520-01-01 JM_ES", "1655-05-10 MAROONS", "1739-03-01 JM"));
add("JAM/BLUEMTNS", tl("1445 TAINO", "1520-01-01 JM_ES", "1655-05-10 MAROONS", "1739-06-23 JM"));

// ---------------------------------------------------------------------------------------------------------------------------------
// Puerto Rico. Ponce de León founded Caparra in August 1508; the Taíno rising of early 1511 was put down that year (by mid-1511, the
// day approximate), and the island was Spain's whole, with Vieques and Culebra.
add("PRI/CAPARRA", tl("1445 TAINO", "1508-08-12 PR"));
add("PRI/REST", tl("1445 TAINO", "1511-06-01 PR"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Bahamas and the Turks and Caicos. The Eleutheran Adventurers came in 1648 (the year only), the Bermudians to New Providence in
// 1666 (the year only), and the islands were a proprietary colony from 1 November 1670 (the patent of the Lords Proprietors of
// Carolina), a crown colony from 1718. The Spanish raids of 1684 and 1703 and the pirates' years are left out (the colony stood
// throughout), as is the Spanish occupation of 8 May 1782 to 19 April 1783 (eleven months). The Turks Islands: Bermudian salt-rakers
// on Grand Turk from 1678; the French occupation of 31 May 1764 to 1766; the Bahamas' from 2 December 1799; a colony of its own from
// 25 December 1848, and Jamaica's dependency from 1 January 1874.
const LUCAYANS_GONE = "1520-01-01";
add("BHS/ELEUTHERA", tl("1445 LUCAYAN", LUCAYANS_GONE + " NOBODY_LUCAYANS", "1648-01-01 ELEUTHERA", "1670-11-01 BAHAMAS"));
add("BHS/NEWPROVIDENCE", tl("1445 LUCAYAN", LUCAYANS_GONE + " NOBODY_LUCAYANS", "1666-01-01 BAHAMAS"));
add("BHS/OUT", tl("1445 LUCAYAN", LUCAYANS_GONE + " NOBODY_LUCAYANS", "1670-11-01 BAHAMAS"));
add("TCA/TCA", tl("1445 LUCAYAN", LUCAYANS_GONE + " NOBODY_LUCAYANS", "1678-01-01 TCA", "1764-05-31 TCA_FROCC", "1766-01-01 TCA", "1799-12-02 BAHAMAS",
  "1848-12-25 TCA_COLONY", "1874-01-01 TCA"));
// The Caymans: no people before the Europeans; England's by the Treaty of Madrid (18 July 1670), a dependency of Jamaica.
add("CYM/CYM", tl("1445 NOBODY_NEVER", "1670-07-18 CAYMAN"));
add("BMU/BMU", tl("1445 NOBODY_BERMUDA"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Virgin Islands. St Thomas Danish from the West India Company's settlement of 25 May 1672, St John from 25 March 1718, St Croix
// bought from France on 13 June 1733; the British occupied them from 22 December 1807 (St Croix from the 25th) to 15 April 1815 (the
// occupation of 1801 to 1802, under eleven months, is left out). St Croix before: English 1642 (with the Dutch on its west end to
// 1645), French from August 1650, the Order of Saint John's from 1651, French again from 1666, and empty from its abandonment in 1696.
// Tortola: the Dutch from 1648, the English from June 1672.
const DWI_OCC = ["1807-12-22 DWI_BROCC", "1815-04-15 DWI"];
add("VIR/STTHOMAS", tl("1445 TAINO", "1555-01-01 NOBODY_VIRGINS", "1672-05-25 DWI", ...DWI_OCC));
add("VIR/STJOHN", tl("1445 TAINO", "1555-01-01 NOBODY_VIRGINS", "1718-03-25 DWI", ...DWI_OCC));
add("VIR/STCROIX", tl("1445 KALINAGO", "1555-01-01 NOBODY_VIRGINS", "1642-01-01 STCROIX_EN", "1650-08-15 STCROIX_FR", D.KNIGHTS + " STCROIX_HM",
  D.KNIGHTS_END + " STCROIX_FR", "1696-01-01 NOBODY_ABANDONED", "1733-06-13 DWI", "1807-12-25 DWI_BROCC", "1815-04-15 DWI"));
add("VGB/VGB", tl("1445 TAINO", "1555-01-01 NOBODY_VIRGINS", "1648-01-01 DVI", "1672-06-01 VGB"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Leeward Islands. The Kalinago hold each island until it was taken.
// St Kitts: Warner's English (28 January 1624), d'Esnambuc's French (1625), the Kalinago driven out in 1626, and the partition of 13
// May 1627: the English the middle, the French both ends. The French held the whole island from April 1666 to 1671 (restored under
// Breda), the English from June 1690 until the French part was handed back in 1699 (under Ryswick), and again from July 1702, which
// Utrecht confirmed (1713); the French from 13 February 1782 to the handover of January 1784. The French occupation of 1689 to 1690
// (under a year) and the Spanish raid of 1629 are left out. Nevis English from 1628, French from January 1782 to January 1784;
// Saint Kitts and Nevis one presidency from 7 June 1882.
const SKN_UNION = "1882-06-07";
add("KNA/ENGLISH", tl("1445 KALINAGO", "1624-01-28 SK", "1666-04-22 SK_FROCC", "1671-01-01 SK", "1782-02-13 SK_FROCC", D.RETURN1784 + " SK", SKN_UNION + " SKN"));
add(["KNA/CAPESTERRE", "KNA/BASSETERRE"], tl("1445 KALINAGO", "1626-01-01 SC_FR", D.KNIGHTS + " SC_HM", D.KNIGHTS_END + " SC_FR", "1690-06-01 SC_ENOCC",
  "1699-01-01 SC_FR", "1702-07-01 SC_ENOCC", D.UTRECHT + " SK", "1782-02-13 SK_FROCC", D.RETURN1784 + " SK", SKN_UNION + " SKN"));
add("KNA/NEVIS", tl("1445 KALINAGO", "1628-01-01 NEVIS", "1782-01-14 NEVIS_FROCC", D.RETURN1784 + " NEVIS", SKN_UNION + " SKN"));
// Antigua English from 1632 (the French occupation of November 1666 to May 1667 is left out); Barbuda English from 1628, Antigua's
// dependency, leased to the Codringtons from 1685, united with Antigua on 1 August 1860. Montserrat English from 1632, French from 22
// February 1782 to January 1784 (the French months of 1667 are left out). Anguilla English from 1650.
add("ATG/ANTIGUA", tl("1445 KALINAGO", "1632-01-01 ANTIGUA", "1860-08-01 ATB"));
add("ATG/BARBUDA", tl("1445 KALINAGO", "1628-01-01 BARBUDA", "1860-08-01 ATB"));
add("MSR/MSR", tl("1445 KALINAGO", "1632-01-01 MSR", "1782-02-22 MSR_FROCC", D.RETURN1784 + " MSR"));
add("AIA/AIA", tl("1445 KALINAGO", "1650-01-01 AIA"));
// Saint Martin: the Dutch at the south end (August 1631), the Spanish (24 June 1633 to 1648), and the Treaty of Concordia (23 March
// 1648): the French north, the Dutch south. The French held the whole island from April 1672 to January 1690 (the Dutch fortnight of
// 1676 is left out), nobody governed it from 1690 to 1699, the French held it again from 1699 to 1702, it lay abandoned for a year,
// and the Dutch held the whole from 10 April 1703 to August 1715. The French held the Dutch part from 24 February 1779 to 11 February
// 1784 (the British months of 1781 are left out) and the whole from 5 April 1795; the British the whole from 24 March 1801 to 1
// December 1802 and from 14 February 1810, to 12 February 1816 on the Dutch part and 22 November 1816 on the French (the French months
// of 1815 are left out).
const ISLAND_1690 = ["1690-01-27 NOBODY_ABANDONED", "1699-01-01 MAF_FR", "1702-01-01 NOBODY_ABANDONED", "1703-04-10 SXM"];
add("MAF/MAF", tl("1445 KALINAGO", "1633-06-24 STMARTIN_ES", "1648-03-23 MAF_FR", D.KNIGHTS + " MAF_HM", D.KNIGHTS_END + " MAF_FR", ...ISLAND_1690,
  "1715-08-01 MAF_FR", "1801-03-24 MAF_BROCC", "1802-12-01 MAF_FR", "1810-02-14 MAF_BROCC", "1816-11-22 MAF_FR"));
add("SXM/SXM", tl("1445 KALINAGO", "1631-08-01 SXM", "1633-06-24 STMARTIN_ES", "1648-03-23 SXM", "1672-04-01 MAF_FR", ...ISLAND_1690,
  "1779-02-24 SXM_FROCC", "1784-02-11 SXM", "1795-04-05 SXM_FROCC", "1801-03-24 SXM_BROCC", "1802-12-01 SXM", "1810-02-14 SXM_BROCC", "1816-02-12 SXM",
  D.CURACAO_DEP + " CURDEP"));
// Saint-Barthélemy: French from 1648, the Order's from 1651, French from 1666, Sweden's from the handover of 7 March 1784 to 16 March
// 1878 (the British months of 1801 are left out).
add("BLM/BLM", tl("1445 KALINAGO", "1648-01-01 BLM_FR", D.KNIGHTS + " BLM_HM", D.KNIGHTS_END + " BLM_FR", "1784-03-07 BLM_SE", "1878-03-16 BLM_FR"));
// Sint Eustatius and Saba (worldstatesmen.org's dates): Dutch from 1636 and April 1640 (Saba had nobody when shipwrecked Englishmen
// landed in 1632), with the English and French years of the Dutch wars, the British of 1781, the French of 1781 to 1784 and 1795 to
// 1801, and the British of 1801 to 1802 and 1810 to 1816. The ten Dutch days of June 1673 are left out.
add("NLD/STATIA", tl("1445 KALINAGO", "1636-01-01 STATIA", "1665-07-23 STATIA_ENOCC", "1666-11-17 STATIA_FROCC", "1667-08-16 STATIA", "1672-06-01 STATIA_ENOCC",
  "1682-04-01 STATIA", "1689-04-06 STATIA_FROCC", "1690-07-28 STATIA_ENOCC", "1696-04-01 STATIA", "1781-02-03 STATIA_BROCC", "1781-11-25 STATIA_FROCC",
  "1784-02-07 STATIA", "1795-04-14 STATIA_FROCC", "1801-04-21 STATIA_BROCC", "1802-11-21 STATIA", "1810-02-21 STATIA_BROCC", "1816-02-01 STATIA",
  D.CURACAO_DEP + " CURDEP"));
add("NLD/SABA", tl("1445 NOBODY_NEVER", "1640-04-01 SABA", "1665-08-05 SABA_ENOCC", "1667-10-07 SABA", "1672-07-04 SABA_ENOCC", "1682-04-01 SABA",
  "1781-02-03 SABA_BROCC", "1781-11-25 SABA_FROCC", "1784-02-07 SABA", "1795-04-15 SABA_FROCC", "1801-04-21 SABA_BROCC", "1803-01-17 SABA",
  "1810-02-22 SABA_BROCC", "1816-02-21 SABA", D.CURACAO_DEP + " CURDEP"));
// Guadeloupe French from 28 June 1635 (Marie-Galante from 1648), British from 1 May 1759 (Marie-Galante from 26 May) to the handover
// of 4 July 1763 and from 6 February 1810 to 7 December 1814. The British weeks of 1794 and the British year from 10 August 1815 to
// 26 July 1816 (under a year, after the island declared for Napoleon) are left out, as is the Swedish cession of 1813, never taken up.
add("FRA/GUADELOUPE", tl("1445 KALINAGO", "1635-06-28 GLP", "1759-05-01 GLP_BROCC", D.RETURN1763 + " GLP", "1810-02-06 GLP_BROCC", D.RETURN1814 + " GLP"));
add("FRA/MARIEGALANTE", tl("1445 KALINAGO", "1648-01-01 GLP", "1759-05-26 GLP_BROCC", D.RETURN1763 + " GLP", "1810-02-06 GLP_BROCC", D.RETURN1814 + " GLP"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Windward Islands. Dominica was left to the Kalinago by the agreement of 31 March 1660 and again in 1686, and was neutral from
// Aix-la-Chapelle; the British took it on 6 June 1761 (ceded by the Treaty of Paris), the French held it from 8 September 1778 to 10
// January 1784. The French commandants of 1727 to 1761 governed only the settlers, and are left out.
add("DMA/DMA", tl("1445 KALINAGO", "1761-06-06 DMA_BROCC", D.PARIS1763 + " DMA", "1778-09-08 DMA_FROCC", "1784-01-10 DMA"));
// Martinique French from d'Esnambuc's landing (15 September 1635); British from 16 February 1762 to July 1763, from 22 March 1794 to
// the Peace of Amiens (1802), and from 24 February 1809 to December 1814 (the days of the returns of 1763 and 1814 are Guadeloupe's).
add("FRA/MARTINIQUE", tl("1445 KALINAGO", "1635-09-15 MTQ", "1762-02-16 MTQ_BROCC", D.RETURN1763 + " MTQ", "1794-03-22 MTQ_BROCC", D.AMIENS + " MTQ",
  "1809-02-24 MTQ_BROCC", D.RETURN1814 + " MTQ"));
// St Lucia (worldstatesmen.org's dates): French from 1643, English from 1664 to October 1667, neutral by agreement from 1723 to 1744
// and from Aix-la-Chapelle to 1756 (French settlers stayed), British from February 1762 to February 1763, from 13 December 1778 to
// January 1784, from 4 April 1794 to 19 June 1795, from 25 May 1796 to September 1802, and from 22 June 1803, ceded in 1814.
add("LCA/LCA", tl("1445 KALINAGO", "1643-01-01 LCA_FR", "1664-06-01 LCA_BROCC", "1667-10-01 LCA_FR", "1723-01-01 LCA_NEUTRAL", "1744-01-01 LCA_FR",
  D.AIX + " LCA_NEUTRAL", "1756-01-01 LCA_FR", "1762-02-25 LCA_BROCC", D.PARIS1763 + " LCA_FR", "1778-12-13 LCA_BROCC", D.RETURN1784 + " LCA_FR",
  "1794-04-04 LCA_BROCC", "1795-06-19 LCA_FR", "1796-05-25 LCA_BROCC", "1802-09-01 LCA_FR", "1803-06-22 LCA_BROCC", D.PARIS1814 + " LCA"));
// St Vincent: the Kalinago's by the agreement of 1660 and neutral from Aix-la-Chapelle; the windward side the Garifuna's (the Black
// Caribs) from about 1700 (the year approximate), when they had pushed the Kalinago to the leeward coast. British from 26 February
// 1762 on the leeward side, French from 16 June 1779 to 1 January 1784; the Carib grant of the windward side (the treaty of 17
// February 1773) until the Second Carib War, after which the Garifuna were carried to Baliceaux (23 October 1796) and to Roatán.
add("VCT/LEEWARD", tl("1445 KALINAGO", "1762-02-26 VCT_BROCC", D.PARIS1763 + " VCT", "1779-06-16 VCT_FROCC", D.RETURN1784 + " VCT"));
add("VCT/WINDWARD", tl("1445 KALINAGO", "1700-01-01 GARIFUNA", "1796-10-23 VCT"));
// Grenada: du Parquet's French at St George's (20 June 1650), the Kalinago's last resistance broken by 1654 (the year only); British
// from 4 March 1762, French from 6 July 1779 to 6 January 1784. Fédon's rising (1795 and 1796) is left out. The Grenadines and
// Carriacou go with the islands they belonged to.
add("GRD/STGEORGE", tl("1445 KALINAGO", "1650-06-20 GRD_FR", "1762-03-04 GRD_BROCC", D.PARIS1763 + " GRD", "1779-07-06 GRD_FROCC", "1784-01-06 GRD"));
add("GRD/REST", tl("1445 KALINAGO", "1654-01-01 GRD_FR", "1762-03-04 GRD_BROCC", D.PARIS1763 + " GRD", "1779-07-06 GRD_FROCC", "1784-01-06 GRD"));
// Barbados: empty when the English came (see NOBODY_BARBADOS), settled at Holetown on 17 February 1627.
add("BRB/BRB", tl("1445 KALINAGO", "1520-01-01 NOBODY_BARBADOS", "1627-02-17 BRB"));
// Tobago (worldstatesmen.org's dates, by the year): the Dutch Nieuw Walcheren (1628 to its destruction by the Spanish in 1637), the
// English (1639 to 1643), the Courlanders at Great Courland Bay (1654) beside the Lampsins' Dutch (1654), the Dutch the whole island
// from 11 December 1659, the French from d'Estrées's capture (12 December 1677) and by the Treaty of Nijmegen, then neutral land
// claimed by France and England, settled by neither, from the Treaty of American Neutrality (16 November 1686, the island's
// neutrality reaffirmed at Aix-la-Chapelle) to the Treaty of Paris. British from 1763, French from 2 June 1781 (ceded at Versailles),
// British from 15 April 1793, French by the Peace of Amiens, British from 30 June 1803, ceded in 1814. The changes of 1666 and 1667 are
// left out. Between the settlements the Kalinago used the island.
const TOBAGO_LATER = ["1677-12-12 TOBAGO_FR", "1686-11-16 TOBAGO_NEUTRAL", D.PARIS1763 + " TOBAGO_EN", "1781-06-02 TOBAGO_FROCC", D.VERSAILLES + " TOBAGO_FR",
  "1793-04-15 TOBAGO_BROCC", D.AMIENS + " TOBAGO_FR", "1803-06-30 TOBAGO_BROCC", D.PARIS1814 + " TOBAGO_EN"];
add("TTO/TOBAGOW", tl("1445 KALINAGO", "1628-01-01 NEWWALCHEREN", "1637-01-01 KALINAGO", "1639-01-01 TOBAGO_EN", "1643-01-01 KALINAGO", "1654-05-20 NEWCOURLAND",
  "1659-12-11 NEWWALCHEREN", ...TOBAGO_LATER));
add("TTO/TOBAGOE", tl("1445 KALINAGO", "1628-01-01 NEWWALCHEREN", "1637-01-01 KALINAGO", "1639-01-01 TOBAGO_EN", "1643-01-01 KALINAGO", "1654-09-01 NEWWALCHEREN",
  ...TOBAGO_LATER));
// Trinidad: Berrío's San José de Oruña (1592), British from the capitulation of 18 February 1797, ceded at Amiens.
add("TTO/TRINIDAD", tl("1445 LOKONO", "1592-01-01 TRINIDAD_ES", "1797-02-18 TRINIDAD_BROCC", D.AMIENS + " TRINIDAD"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Dutch islands off Venezuela: Spanish from Ampíes's settlement (1527); Curaçao Dutch from Van Walbeeck's capture (July 1634),
// Bonaire from 1636 and Aruba from 10 May 1636; British from 13 September 1800 to 13 January 1803 and from 1 January 1807 to 4 March
// 1816 (Curaçao's dates, which Aruba and Bonaire, its dependencies, are given too); Curaçao and Dependencies from 16 July 1845.
// Margarita: Spanish from 1525 (the year of the island's grant), Gran Colombia's from Angostura (17 December 1819; the patriots held
// the island from 1816), Venezuela's from 1830.
const ABC = (key, occ) => ["1800-09-13 " + occ, "1803-01-13 " + key, "1807-01-01 " + occ, "1816-03-04 " + key, D.CURACAO_DEP + " CURDEP"];
add("CUW/CUW", tl("1445 CAQUETIO", "1527-01-01 CUW_ES", "1634-07-29 CUW", ...ABC("CUW", "CUW_BROCC")));
add("ABW/ABW", tl("1445 CAQUETIO", "1527-01-01 ABW_ES", "1636-05-10 ABW", ...ABC("ABW", "ABW_BROCC")));
add("NLD/BONAIRE", tl("1445 CAQUETIO", "1527-01-01 BON_ES", "1636-03-01 BON", ...ABC("BON", "BON_BROCC")));
add("VEN/MARGARITA", tl("1445 GUAIQUERI", "1525-01-01 MARGARITA", "1819-12-17 GRANCOL", "1830-01-13 VENEZUELA"));

// ---------------------------------------------------------------------------------------------------------------------------------
// The western Caribbean. Providence Island: the Providence Island Company's Puritans (1631, the year only) until the Spanish took it
// (May 1641); Mansvelt's buccaneers from May 1666 to August 1667; Spain's (with San Andrés, which nobody settled before) until the
// islands went to New Granada (20 November 1803) and joined Gran Colombia (23 June 1822), then New Granada, the Granadine
// Confederation, and the United States of Colombia.
const COLOMBIA = ["1803-11-20 NEWGRANADA", "1822-06-23 GRANCOL", "1831-11-21 NEWGRANADA_REP", "1858-05-22 GRANADINE", "1863-05-08 USCOLOMBIA"];
add("COL/PROVIDENCE", tl("1445 NOBODY_NEVER", "1631-01-01 PROVIDENCE", "1641-05-25 SPAIN_MAIN", "1666-05-27 PROVIDENCE_OCC", "1667-08-15 SPAIN_MAIN", ...COLOMBIA));
add("COL/SANANDRES", tl("1445 NOBODY_NEVER", "1641-05-25 SPAIN_MAIN", ...COLOMBIA));
// The Bay Islands (britishempire.co.uk's dates): the Pech; the Providence Company's settlement on Roatán (1638) until the Spanish
// destroyed it (1650); the British fort from 1742; Spain's from 1782; the Garifuna, left at Port Royal on 12 April 1797, the islands'
// people from then on; the Colony of the Bay Islands (1852, the year only) to the handover to Honduras (14 July 1860).
add("HND/BAYISLANDS", tl("1445 PECH", "1638-01-01 BAYISLANDS", "1650-01-01 NOBODY_BAYISLANDS", "1742-01-01 BAYISLANDS", "1782-01-01 SPAIN_MAIN",
  "1797-04-12 GARIFUNA", "1852-01-01 BAYISLANDS", "1860-07-14 HONDURAS"));
// The Mosquito Coast: the Miskito, their kingdom under English protection from Jeremy I's coronation (1687), on its own from the
// British withdrawal of June 1787, under British protection from 1844 (the year approximate); north of the Coco Honduras's by the
// Wyke–Cruz treaty (28 November 1859), and the rest Nicaragua's by the Treaty of Managua (28 January 1860), the south as the Mosquito
// Reserve. The Reserve's northern line was the Hueso River; the zones' line between the two autonomous regions stands for it.
add("HND/MOSQUITIA", tl("1445 MISKITO", "1687-01-01 MOSQUITO", "1859-11-28 HONDURAS"));
add("NIC/NORTH", tl("1445 MISKITO", "1687-01-01 MOSQUITO", "1860-01-28 NICARAGUA"));
add("NIC/SOUTH", tl("1445 MISKITO", "1687-01-01 MOSQUITO", "1860-01-28 MOSQUITO_RESERVE"));
// Belize: the Maya; northern Belize (Chetumal) Spain's from the Pachecos' conquest (1544) until the Maya rising of 1638 at Tipu; the
// Baymen's logwood camps on the Belize River from the mid-1660s (the year approximate), the settlement Spain's from its capture of St
// George's Caye (15 September 1779) to the settlers' return in 1784; between the Hondo and the Belize from Versailles; the south and
// west from the Anglo-Guatemalan convention (30 April 1859); the colony of British Honduras from 12 May 1862.
const BH = "1862-05-12 BRHONDURAS";
add("BLZ/BELIZE", tl("1445 MAYA", "1665-01-01 BELIZE", "1779-09-15 SPAIN_MAIN_OCC", D.RETURN1784 + " BELIZE", BH));
add("BLZ/NORTH", tl("1445 MAYA", "1544-01-01 SPAIN_MAIN", "1638-01-01 MAYA", D.VERSAILLES + " BELIZE", BH));
add(["BLZ/CAYO", "BLZ/SOUTH"], tl("1445 MAYA", "1859-04-30 BELIZE", BH));

// ---------------------------------------------------------------------------------------------------------------------------------
// The Guianas (worldstatesmen.org's dates). Essequibo Dutch from 1616 (with Pomeroon), Berbice from Van Pere's settlement (1627),
// Demerara from its opening to settlers (1746); British from February and March 1781, French from February 1782, Dutch again in
// 1784, British from 22 April 1796, Batavian from 27 March 1802, British from September 1803, British colonies by the Convention of
// London (13 August 1814), and British Guiana from 21 July 1831. The interior is its peoples' throughout.
const GUIANA = (key, br, fr, back, br2) => [br + " " + key + "_BROCC", fr + " " + key + "_FROCC", back + " " + key, "1796-04-22 " + key + "_BROCC",
  "1802-03-27 " + key, br2 + " " + key + "_BROCC", D.LONDON1814 + " " + key + "_BR", "1831-07-21 BRGUIANA"];
add("GUY/ESSEQUIBO", tl("1445 LOKONO", "1616-01-01 ESSEQUIBO", ...GUIANA("ESSEQUIBO", "1781-03-03", "1782-02-09", "1784-03-06", "1803-09-20")));
add("GUY/DEMERARA", tl("1445 LOKONO", "1746-01-01 DEMERARA", ...GUIANA("DEMERARA", "1781-02-27", "1782-02-09", "1784-03-06", "1803-09-20")));
add("GUY/BERBICE", tl("1445 LOKONO", "1627-01-01 BERBICE", ...GUIANA("BERBICE", "1781-02-27", "1782-02-15", "1784-02-20", "1803-09-23")));
add("GUY/UPPER", tl("1445 LOKONO"));
add("GUY/BARIMA", tl("1445 WARAO"));
add("GUY/CUYUNI", tl("1445 AKAWAIO"));
add("GUY/POTARO", tl("1445 PATAMONA"));
add("GUY/RUPUNUNI", tl("1445 WAPISHANA"));
// Suriname: Willoughby's colony from 1650 (Willoughbyland), Dutch from Crijnssen's conquest (6 March 1667; the English months from
// October 1667 to April 1668 are left out), British from 20 August 1799 to 4 December 1802 and from 9 May 1804 to 27 February 1816.
const SURINAM = ["1650-01-01 WILLOUGHBY", "1667-03-06 SUR", "1799-08-20 SUR_BROCC", "1802-12-04 SUR", "1804-05-09 SUR_BROCC", "1816-02-27 SUR"];
add(["SUR/WEST", "SUR/CORE"], tl("1445 LOKONO", ...SURINAM));
add("SUR/EAST", tl("1445 KALINA", ...SURINAM));
add("SUR/BROKOPONDO", tl("1445 LOKONO"));
add("SUR/INTERIOR", tl("1445 TIRIYO"));
// French Guiana: the French at Cayenne (27 November 1643), the settlement abandoned from June 1645 to 21 March 1652, the Dutch from 27
// December 1653, the French for good from 15 May 1664 (the English fortnight of 1667 and the Dutch months of 1676 are left out); the
// western coast from 1664 and the coast to the Oyapock from Utrecht; Portuguese from 14 January 1809 to 8 November 1817.
const GUF_PT = ["1809-01-14 GUF_PT", "1817-11-08 GUF"];
add("FRA/CAYENNE", tl("1445 KALINA", "1643-11-27 GUF", "1645-06-14 NOBODY_ABANDONED", "1652-03-21 GUF", "1653-12-27 CAYENNE_NL", "1664-05-15 GUF", ...GUF_PT));
add("FRA/GUFWEST", tl("1445 KALINA", "1664-05-15 GUF", ...GUF_PT));
add("FRA/GUFEAST", tl("1445 PALIKUR", D.UTRECHT + " GUF", ...GUF_PT));
add("FRA/GUFINTERIOR", tl("1445 WAYANA"));

// Names the builder has no polity of yet (the notes ask for them in its naming tables): the colonies' own names and the peoples'.
export const CAR_NEW_NAMES = ["Santo Domingo", "Spanish Jamaica", "Margarita", "Curaçao", "Aruba", "Bonaire", "Tortuga", "Saint-Christophe", "Saint-Martin",
  "Sainte-Croix", "Saint Kitts", "Nevis", "Antigua", "Barbuda", "Saint Croix", "Saint Vincent", "Tobago", "Eleuthera", "Providence Island", "Bay Islands",
  "Willoughbyland", "Demerara", "Berbice", "Sint Eustatius", "Saba", "Sint Maarten", "Dutch Virgin Islands", "New Walcheren", "New Courland",
  "State of Haiti", "Kingdom of Haiti", "Republic of Spanish Haiti", "Mosquito Reserve", "Lucayan", "Garifuna", "Jamaican Maroons", "Caquetío",
  "Guaiquerí", "Lokono", "Kalina", "Palikur", "Akawaio", "Patamona", "Wapishana", "Tiriyó"];

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function carRows() {
  return LAND.map(([zones, t]) => {
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map((e) => { const [d, k] = e.split(/\s+/); return { a: toDay(dateOf(d)), k }; });
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("caribbean: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("caribbean: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("caribbean: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      if (i && p.k === per[i - 1].k) throw new Error("caribbean: " + zones[0] + " gives " + p.k + " twice in a row at " + isoOf(p.a));
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("caribbean: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const carOwners = () => O;

// The holder of a zone on 1 July of a year (or on another day of it): { key, empty } and the owner's attributes then.
export function carAt(zone, y, monthDay = "07-01") {
  const row = carRows().find((r) => r.zones.includes(zone));
  if (!row) throw new Error("caribbean: no row for " + zone);
  const d = toDay(y + "-" + monthDay), p = row.per.find((q) => q.a <= d && d <= q.b);
  const a = attrAt(p.k, d);
  return { key: p.k, ...a, empty: a.empty !== undefined };
}

export function buildCaribbean(env) {
  const { topo, client, rewind, polysOf, log = () => {}, withZones = false } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = carRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("caribbean: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("caribbean: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("caribbean: zones in no row: " + missing.join(", "));
  const days = new Set([toDay(START), toDay(END) + 1]);
  for (const b of blocks) for (const p of b.per) days.add(p.a);
  for (const key of Object.keys(O)) for (const [from] of O[key]) { const d = toDay(from); if (d > toDay(START) && d <= toDay(END)) days.add(d); }
  const cuts = [...days].sort((x, y) => x - y);
  const open = new Map(), raw = [], blank = [];
  for (let n = 0; n + 1 < cuts.length; n++) {
    const a = cuts[n], b = cuts[n + 1] - 1, byOwner = new Map();
    for (const blk of blocks) {
      const p = blk.per.find((q) => q.a <= a && a <= q.b);
      if (!p) continue;
      if (!byOwner.has(p.k)) byOwner.set(p.k, []);
      byOwner.get(p.k).push(...blk.items);
    }
    for (const [k, items] of byOwner) {
      const at = attrAt(k, a);
      if (at.empty !== undefined) { blank.push({ a, b, items }); continue; }
      const sig = JSON.stringify(at) + "|" + items.slice().sort((x, y) => x - y).join(",");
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
      ...(at.claims ? { claims: at.claims.slice() } : {}),
      first, last, dayFrom: r.a > toDay(START) && r.a >= BY_DAY ? [first, r.a - DAY_1886] : null, dayTo: r.b < end && r.b >= BY_DAY ? [last, r.b - DAY_1886] : null,
      from: isoOf(r.a), to: isoOf(r.b), polys, ...(withZones ? { zoneIds: r.items.map((i) => ids[i]) } : {}) });
  }
  // The land the table leaves to nobody, by the years it takes in (on 1 July), so the builder's later steps (the islands' adoption by
  // their nearest span, `adoptIslands`) leave it blank too.
  const empties = [];
  for (const e of blank) {
    const [first, last] = yearsOf(e.a, e.b);
    if (first > last) continue;
    const prev = empties.find((x) => x.last === first - 1 && x.key === e.items.join(","));
    if (prev) prev.last = last;
    else empties.push({ first, last, key: e.items.join(","), polys: shapeOf(e.items) });
  }
  return { spans, empties: empties.map(({ key, ...x }) => x), mask: shapeOf(ids.map((z, i) => i)), zones: ids.length, rows: rows.length };
}
