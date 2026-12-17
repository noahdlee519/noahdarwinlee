// The Horn of Africa from 1445 to 1885, for the dated maps (Noah, 2 December 2026: "improve african history from 1444 to berlin
// congress"; the third phase of the Africa audit of 23 November 2026, "claude/chronia-africa-audit.md" in the project). Ethiopia,
// Eritrea, Djibouti, and Somalia with Somaliland, in 47 zones (tools/horn-zones.json, made by tools/horn-zones.py from geoBoundaries'
// zones, subzones, and districts). It replaces the sources' shapes there, which left Shewa blank from 1815 to 1884, drew Harar in
// the Imamate of Aussa in 1600, in the Ethiopian Empire from 1650 to 1774, and in no state's from 1775 to 1849, gave Ethiopia the
// Oromo lands to 1700 and took them away whole by 1780, and drew no Somali state before the Majeerteen in the 1850s.
//
// The main map shows the law (MAPMAKING.md): Shewa, self-governing within the empire from the 1680s and a kingdom of its own from
// Sahle Selassie, and the Bahr Negash's Medri Bahri are dependencies (status 5) of the Ethiopian Empire, and Harar of Egypt from
// 1875 to 1885. Peoples with no state of their own, as far as the sources know, are peoples (hatched), as Noah decided for Africa
// on 23 November 2026: the Oromo across the south from their migrations of the sixteenth century, the Afar, the Somalis, and the
// peoples of the south-west. The zones follow today's units, so every line here is dotted (b 1).
//
// The partition (Noah, 16 and 17 December 2026: "the transition between 1885 and 1886 in africa needs to be smoother and more
// accurate", and "a colony claimed but did not yet control should show the claim as well (for example hatched)"): every row runs on
// past 1885 to the day a colony took control of its land (or Ethiopia, the African state that grew, conquered it), and carries the
// claim that came before, as tools/africa-partition.mjs reads it. Dates are as the session knew them, none looked up (medium
// confidence); a date known only to the year is that year's 1 January, and the comment says so. Ethiopia's conquests are not claims:
// land Menelik took is Ethiopia's from the day he took it (the Kingdom of Shewa's, a dependency of the empire, to his accession on
// 10 March 1889), and nothing hatches Ethiopia for the Treaty of Wuchale. The Majeerteen and Hobyo sultanates ruled themselves to
// 1927 and 1925: they are claimed by Italian Somaliland from 1889, and the table (which runs to 31 December 1920 at most) leaves
// them claimed to that day, after which CShapes' Italian Somaliland holds the land.

export const HORN_FROM = 1445, HORN_TO = 1885, HORN_OFF_KM2 = 10000, HORN_KEEP_KM2 = 5000, HORN_KEEP_THICK_KM = 15;
import { entryOf, isPartitioned, PARTITION_TO } from "./africa-partition.mjs";

const START = "1445-01-01", END = "1885-12-31";
const BY_DAY_FROM = "1648-01-01";

const D = {
  MASSAWA_OTTOMAN: "1557-01-01",  // Özdemir Pasha takes Massawa: the Habesh eyalet
  OROMO: "1560-01-01",            // the Oromo migrations, from the 1540s
  ADAL_END: "1577-01-01",         // Imam Muhammad Jasa leaves Harar for Aussa
  SHEWA: "1682-01-01",            // Negasi Krestos's Shewa, self-governing within the empire
  GELEDI: "1695-01-01",
  HIRAAB: "1700-01-01",           // the Ajuran's fall; the Hiraab imamate
  ENNAREA_END: "1710-01-01",      // Ennarea overrun by the Oromo
  AUSSA_SULTANATE: "1734-01-01",  // the Mudaito sultans
  ISAAQ: "1750-01-01",
  MAJEERTEEN: "1750-01-01",
  JIMMA: "1790-01-01",
  SHEWA_TULAMA: "1825-01-01",     // Sahle Selassie's wars with the Tulama Oromo, early 1820s
  TEWODROS_SHEWA: "1855-11-09",   // Tewodros in Shewa, October and November 1855
  TEWODROS_WOLLO: "1855-01-01",
  OBOCK: "1862-03-11",            // the treaty of purchase
  MASSAWA_EGYPT: "1865-01-01",    // Massawa to Egypt
  MENELIK_SHEWA: "1865-08-01",    // Menelik back in Shewa after escaping Magdala at the end of June 1865
  BOGOS_EGYPT: "1872-01-01",
  ZEILA_EGYPT: "1875-01-01",
  HARAR_EGYPT: "1875-10-11",
  HOBYO: "1878-01-01",
  SHEWA_SOUTH: "1880-01-01",      // Menelik's conquests south and west of Shewa, from the 1870s
  EGYPT_BRITISH: "1882-09-13",
  ASSAB: "1882-07-05",            // the Italian colony of Assab
  MASSAWA_ITALY: "1885-02-05",
  HARAR_FREE: "1885-05-01",       // the Egyptian garrison leaves
  // The partition, 1884 to 1920.
  BRIT_COAST: "1884-01-01",       // Egypt leaves Zeila and Berbera and Britain takes them over, 1884 (the day is uncertain: this is the year)
  JIMMA_TRIBUTE: "1884-01-01",    // Abba Jifar's Jimma pays tribute to Menelik from 1884 (the brief's year)
  HEWETT: "1884-06-03",           // the Hewett treaty: Egypt leaves the Bogos, which pass to Yohannes IV's governor in Hamasien
  FR_TADJOURA: "1884-01-01",      // France's treaties with the sultans of Tadjoura and the coast, 1884 (the day is uncertain)
  GADABUURSI: "1884-12-11",       // Britain's treaty with the Gadabuursi
  HABR_AWAL: "1884-12-14",        // Britain's treaty with the Habr Awal, the first Isaaq clan to sign (the day is uncertain)
  WARSANGALI: "1886-01-01",       // Britain's treaty with the Warsangali, early 1886 (the day is uncertain: this is the year)
  ARSI: "1886-01-01",             // Menelik's conquest of the Arsi Oromo, 1886 (Azule; the day is uncertain)
  WELLEGA: "1886-01-01",          // the Leqa states of Wellega, from Embabo (1882) to 1886, taken as 1886 for the whole zone
  CHELENQO: "1887-01-06",         // Menelik's victory at Chelenqo: Harar and its Oromo hinterland
  BRIT_PROT: "1887-07-20",        // the protectorate of British Somaliland proclaimed over the clans that had signed
  GURAGE: "1888-01-01",           // the Gurage after Jabdu, 1888 (the day is uncertain)
  FR_ISSA: "1888-02-09",          // the Anglo-French exchange of notes (2 and 9 February 1888) that put the Issa coast to France
  IT_HOBYO: "1889-02-08",         // Italy's protectorate over the Sultanate of Hobyo
  IT_MAJEERTEEN: "1889-04-07",    // Italy's protectorate over the Majeerteen Sultanate
  METEMMA: "1889-03-10",          // Yohannes IV killed at Metemma: Menelik is emperor
  WUCHALE: "1889-05-02",          // the Treaty of Wuchale: Italy's line takes in the highlands of Hamasien
  KEREN: "1889-06-02",            // Italy takes Keren
  ASMARA: "1889-08-03",           // Italy takes Asmara
  ERITREA: "1890-01-01",          // the colony of Eritrea proclaimed
  HADIYA: "1890-01-01",           // the Hadiya, by about 1890 (uncertain)
  ILUBABOR: "1890-01-01",         // Ilubabor, by about 1890 (uncertain)
  SOMALI_N: "1891-01-01",         // Ethiopian garrisons round Jijiga and the north Somali country, by about 1891 (uncertain)
  IT_SPHERE: "1891-04-15",        // the Anglo-Italian protocol that put the south of the Horn in Italy's sphere (the month is uncertain)
  BENADIR_LEASE: "1892-08-12",    // the Benadir ports leased to Italy by the Sultan of Zanzibar
  SIDAMA: "1893-01-01",           // Sidama, by about 1893 (uncertain)
  AFRO_ITALIAN: "1894-05-05",     // the Anglo-Italian protocol of 5 May 1894: the Dhulbahante country in Britain's sphere
  WELAYTA: "1894-01-01",          // Welayta, 1894
  KASSALA: "1894-07-17",          // Italy takes Kassala: the Gash and Barka lowlands, by about this day (uncertain)
  OGADEN: "1895-01-01",           // the Ogaden, by about 1895 (uncertain; the Anglo-Ethiopian treaty of 14 May 1897 confirmed it)
  AUSSA_TRIBUTE: "1896-01-01",    // Aussa a tributary of Menelik from 1896
  FR_COAST: "1896-05-20",         // the Côte française des Somalis constituted
  KAFFA: "1897-01-01",            // Kaffa's fall, 1897 (the day is uncertain)
  SOUTH_ETH: "1897-01-01",        // Borana and the south, 1897 (uncertain)
  BENISHANGUL: "1898-01-01",      // Benishangul submits to Menelik, 1898
  DERVISH: "1899-01-01",          // Muhammad Abdullah Hassan's rising, 1899 (the day is uncertain)
  GAMBELA: "1902-05-15",          // the Anglo-Ethiopian treaty that put the Gambela country to Ethiopia
  BENADIR_STATE: "1905-01-01",    // Italy buys the Benadir ports and takes over the Geledi's country, 1905 (uncertain)
  IT_COLONY: "1908-01-01",        // Somalia Italiana: the interior of the south under Italian administration, by about 1908 (uncertain)
  TALEH: "1920-02-09",            // Taleh falls: the Dervish state ends
};

const O = {};
const own = (key, tl) => { if (O[key]) throw new Error("horn: owner " + key + " twice"); O[key] = tl; };
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };

own("ETHIOPIA", [[START, state("Ethiopian Empire")]]);
own("ADAL", [[START, state("Adal Sultanate")]]);
own("AUSSA", [[D.ADAL_END, state("Imamate of Aussa")], [D.AUSSA_SULTANATE, { name: "Sultanate of Aussa", wiki: "Sultanate of Aussa" }], [D.AUSSA_TRIBUTE, dep("Ethiopian Empire")]]);
own("HARAR", [[D.ADAL_END, state("Imamate of Aussa")], ["1647-01-01", { name: "Emirate of Harar", wiki: "Emirate of Harar" }],
  [D.HARAR_EGYPT, dep("Khedivate of Egypt")], [D.HARAR_FREE, indep]]);
own("SHEWA", [[D.SHEWA, state("Kingdom of Shewa", "Shewa", dep("Ethiopian Empire"))]]);
own("MEDRI", [[START, state("Medri Bahri", "Medri Bahri", dep("Ethiopian Empire"))]]);
own("ENNAREA", [[START, state("Ennarea", "Kingdom of Ennarea")]]);
own("JIMMA", [[D.JIMMA, state("Kingdom of Jimma")], [D.JIMMA_TRIBUTE, dep("Ethiopian Empire")]]);
own("KAFFA", [[START, state("Kingdom of Kaffa")]]);
own("WOLAITA", [[START, state("Kingdom of Wolaita", "Wolaita")]]);
own("OTTOMAN", [[START, state("Ottoman Empire", "Ottoman Empire", { host: true })]]);   // ports of states drawn elsewhere: no label of their own
own("EGYPT", [[START, state("Khedivate of Egypt", "Khedivate of Egypt", { ...dep("Ottoman Empire"), host: true })], [D.EGYPT_BRITISH, indep]]);
own("ASSAB", [[D.ASSAB, state("Assab", "Assab", { ruler: "Kingdom of Italy", status: 1 })]]);
own("ERITREA", [[D.MASSAWA_ITALY, state("Eritrea", "Italian Eritrea", { ruler: "Kingdom of Italy", status: 1 })]]);
own("OBOCK", [[D.OBOCK, state("Obock", "Obock", { ruler: "French Third Republic", status: 1 })]]);
// The colonies that claim and then hold land past 1885, named as the rows from 1886 name them (tools/africa-partition.mjs). Each is
// first named on the day of its earliest claim, so that a claim may name it.
own("BRSOM", [[D.BRIT_COAST, state("British Somaliland", "British Somaliland", { ruler: "United Kingdom", status: 1 })]]);
own("FRSOM", [[D.FR_TADJOURA, state("French Somaliland", "French Somaliland", { ruler: "French Third Republic", status: 1 })]]);
own("ITSOM", [[D.IT_HOBYO, state("Italian Somaliland", "Italian Somaliland", { ruler: "Kingdom of Italy", status: 1 })]]);
// The Dervish state of Muhammad Abdullah Hassan, 1899 to 1920: an African state of its own on the Dhulbahante country (the Nugaal
// lies in the Majeerteen zone, which stays the Majeerteen's). A new name for the data (no polity of it yet).
own("DERVISH", [[D.DERVISH, state("Dervish State", "Dervish movement (Somali)")]]);
own("ISAAQ", [[D.ISAAQ, state("Isaaq Sultanate")]]);
own("WARSANGALI", [[START, state("Warsangali Sultanate")]]);
own("MAJEERTEEN", [[D.MAJEERTEEN, state("Majeerteen Sultanate")]]);
own("HOBYO", [[D.HOBYO, state("Sultanate of Hobyo")]]);
own("GELEDI", [[D.GELEDI, state("Sultanate of the Geledi")]]);
own("HIRAAB", [[D.HIRAAB, state("Hiraab Imamate")]]);
own("AJURAN", [[START, state("Ajuran Sultanate")]]);
own("MOGADISHU", [[START, state("Sultanate of Mogadishu")]]);
own("OROMO", [[START, people("Oromo", "Oromo people")]]);
own("AFAR", [[START, people("Afar", "Afar people")]]);
own("SOMALIS", [[START, people("Somalis", "Somalis")]]);
own("TIGRE", [[START, people("Tigre", "Tigre people")]]);
own("BEJA", [[START, people("Beja", "Beja people")]]);
own("BILEN", [[START, people("Bilen", "Bilen people")]]);
own("GURAGE", [[START, people("Gurage", "Gurage people")]]);
own("HADIYA", [[START, people("Hadiya", "Hadiya people")]]);
own("SIDAMA", [[START, people("Sidama", "Sidama people")]]);
own("OMOTIC", [[START, people("Omotic peoples", "Omotic languages")]]);
own("GUMUZ", [[START, people("Gumuz", "Gumuz people")]]);
own("ANUAK", [[START, people("Anuak", "Anuak people")]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
const E = (z) => "ETH/" + z, R = (z) => "ERI/" + z, J = (z) => "DJI/" + z, S = (z) => "SOM/" + z;

// Ethiopia's heartland, Shewa, and the Oromo.
// Ethiopia's own land: the entry of 1 January 1886 only marks the row as the partition's (it is the Ethiopian Empire's before and
// after, and CShapes draws the empire there from that day); the Mareb frontier and Italy's occupation of Adigrat and Adwa in 1895 to
// 1896 are left to CShapes.
add(E("TIGRAY"), tl("1445 ETHIOPIA", "1886-01-01 ETHIOPIA"));
add(E("AMHARA"), tl("1445 ETHIOPIA", "1886-01-01 ETHIOPIA"));
add(E("WOLLO"), tl("1445 ETHIOPIA", D.OROMO + " OROMO", D.TEWODROS_WOLLO + " ETHIOPIA", "1886-01-01 ETHIOPIA"));
// Shewa's three zones pass from the kingdom, a dependency, to the empire on the day Menelik became emperor.
add(E("SHEWA_N"), tl("1445 ETHIOPIA", D.SHEWA + " SHEWA", D.TEWODROS_SHEWA + " ETHIOPIA", D.MENELIK_SHEWA + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("SHEWA_C"), tl("1445 ETHIOPIA", D.OROMO + " OROMO", D.SHEWA_TULAMA + " SHEWA", D.TEWODROS_SHEWA + " ETHIOPIA", D.MENELIK_SHEWA + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("SHEWA_S"), tl("1445 ETHIOPIA", D.OROMO + " OROMO", D.SHEWA_SOUTH + " SHEWA", D.METEMMA + " ETHIOPIA"));
// Menelik's conquests of the 1880s are the Kingdom of Shewa's (the dependency) until he is emperor, then the empire's.
add(E("ARSI"), tl("1445 ETHIOPIA", D.OROMO + " OROMO", D.ARSI + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("WELLEGA"), tl("1445 ETHIOPIA", D.OROMO + " OROMO", D.WELLEGA + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("BORANA"), tl("1445 OROMO", D.SOUTH_ETH + " ETHIOPIA"));
// Jimma pays tribute to Menelik from 1884 (the owner's ruler changes that day) and keeps its own king to 1932, past this work: the
// entry of 1 January 1886 only marks the row as the partition's.
add(E("JIMMA"), tl("1445 ENNAREA", D.ENNAREA_END + " OROMO", D.JIMMA + " JIMMA", "1886-01-01 JIMMA"));
add(E("ILUBABOR"), tl("1445 ENNAREA", D.ENNAREA_END + " OROMO", D.ILUBABOR + " ETHIOPIA"));
add(E("KAFFA"), tl("1445 KAFFA", D.KAFFA + " ETHIOPIA"));
add(E("WOLAITA"), tl("1445 WOLAITA", D.WELAYTA + " ETHIOPIA"));
add(E("GURAGE"), tl("1445 GURAGE", D.GURAGE + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("HADIYA"), tl("1445 HADIYA", D.HADIYA + " ETHIOPIA"));
add(E("SIDAMA"), tl("1445 SIDAMA", D.SIDAMA + " ETHIOPIA"));
add(E("OMO"), tl("1445 OMOTIC", D.SOUTH_ETH + " ETHIOPIA"));
add(E("BENISHANGUL"), tl("1445 GUMUZ", D.BENISHANGUL + " ETHIOPIA"));
add(E("GAMBELA"), tl("1445 ANUAK", D.GAMBELA + " ETHIOPIA"));

// Adal and its heirs.
add(E("HARAR"), tl("1445 ADAL", D.ADAL_END + " HARAR", D.CHELENQO + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("HARERGE"), tl("1445 ADAL", D.ADAL_END + " OROMO", D.CHELENQO + " SHEWA", D.METEMMA + " ETHIOPIA"));
add(E("AUSSA"), tl("1445 ADAL", D.ADAL_END + " AUSSA", D.AUSSA_TRIBUTE + " AUSSA"));
// The Afar lowlands of Ethiopia: tribute to Menelik left the sultans and chiefs their land, so the row stays the Afar's to 1920 (the
// entry of 1896, the year Aussa's tribute began, only marks the row as the partition's).
add(E("AFAR"), tl("1445 AFAR", D.AUSSA_TRIBUTE + " AFAR"));
add(R("DANAKIL"), tl("1445 AFAR", D.ERITREA + " ERITREA"));
add(J("TADJOURA"), tl("1445 AFAR", D.FR_TADJOURA + " AFAR claim:FRSOM", D.FR_COAST + " FRSOM"));
add(E("SOMALI_N"), tl("1445 ADAL", D.ADAL_END + " SOMALIS", D.SOMALI_N + " ETHIOPIA"));
add(J("ISSA"), tl("1445 ADAL", D.ADAL_END + " SOMALIS", D.FR_ISSA + " SOMALIS claim:FRSOM", D.FR_COAST + " FRSOM"));
add(E("OGADEN"), tl("1445 SOMALIS", D.OGADEN + " ETHIOPIA"));

// The Red Sea coast and Eritrea.
add(R("HIGH"), tl("1445 MEDRI", D.WUCHALE + " MEDRI claim:ERITREA", D.ASMARA + " ERITREA"));
add(R("MASSAWA"), tl("1445 MEDRI", D.MASSAWA_OTTOMAN + " OTTOMAN", D.MASSAWA_EGYPT + " EGYPT", D.MASSAWA_ITALY + " ERITREA", D.ERITREA + " ERITREA"));
add(R("ASSAB"), tl("1445 AFAR", D.ASSAB + " ASSAB", D.ERITREA + " ERITREA"));
add(R("BOGOS"), tl("1445 BILEN", D.BOGOS_EGYPT + " EGYPT", D.HEWETT + " MEDRI", D.KEREN + " ERITREA"));
add(R("TIGRE"), tl("1445 TIGRE", D.ERITREA + " ERITREA"));
add(R("GASH"), tl("1445 BEJA", D.KASSALA + " ERITREA"));
add(J("OBOCK"), tl("1445 AFAR", D.OBOCK + " OBOCK", D.FR_COAST + " FRSOM"));

// Somaliland and Somalia.
add([S("ZEILA"), S("BERBERA")], tl("1445 ADAL", D.ADAL_END + " SOMALIS", D.ZEILA_EGYPT + " EGYPT", D.BRIT_COAST + " BRSOM", D.BRIT_PROT + " BRSOM"));
add(S("ISAAQ"), tl("1445 SOMALIS", D.ISAAQ + " ISAAQ", D.HABR_AWAL + " ISAAQ claim:BRSOM", D.BRIT_PROT + " BRSOM"));
add(S("GADABUURSI"), tl("1445 SOMALIS", D.GADABUURSI + " SOMALIS claim:BRSOM", D.BRIT_PROT + " BRSOM"));
add(S("DHULBAHANTE"), tl("1445 SOMALIS", D.AFRO_ITALIAN + " SOMALIS claim:BRSOM", D.DERVISH + " DERVISH claim:BRSOM", D.TALEH + " BRSOM"));
add(S("WARSANGALI"), tl("1445 WARSANGALI", D.WARSANGALI + " WARSANGALI claim:BRSOM", D.BRIT_PROT + " BRSOM"));
add(S("MAJEERTEEN"), tl("1445 SOMALIS", D.MAJEERTEEN + " MAJEERTEEN", D.IT_MAJEERTEEN + " MAJEERTEEN claim:ITSOM"));
add(S("HOBYO"), tl("1445 SOMALIS", D.MAJEERTEEN + " MAJEERTEEN", D.HOBYO + " HOBYO", D.IT_HOBYO + " HOBYO claim:ITSOM"));
add(S("BENADIR"), tl("1445 MOGADISHU", D.HIRAAB + " HIRAAB", D.BENADIR_LEASE + " ITSOM"));
add(S("GELEDI"), tl("1445 AJURAN", D.GELEDI + " GELEDI", D.IT_SPHERE + " GELEDI claim:ITSOM", D.BENADIR_STATE + " ITSOM"));
add(S("HIRAAB"), tl("1445 AJURAN", D.HIRAAB + " HIRAAB", D.IT_SPHERE + " HIRAAB claim:ITSOM", D.IT_COLONY + " ITSOM"));
add(S("SOUTH"), tl("1445 AJURAN", D.HIRAAB + " SOMALIS", D.IT_SPHERE + " SOMALIS claim:ITSOM", D.IT_COLONY + " ITSOM"));

const DAY_MS = 86400000, DAY_1886 = Date.UTC(1886, 0, 1) / DAY_MS;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const july = (y) => toDay(y + "-07-01");
const yearsOf = (a, b) => { const ya = +isoOf(a).slice(0, 4), yb = +isoOf(b).slice(0, 4); return [a <= july(ya) ? ya : ya + 1, b >= july(yb) ? yb : yb - 1]; };
const dateOf = (s) => (/^\d{4}$/.test(s) ? s + "-01-01" : s);
const BY_DAY = toDay(BY_DAY_FROM);
const attrAt = (key, d) => { const out = {}; for (const [from, a] of O[key]) { if (toDay(from) > d) break; Object.assign(out, a); } return out; };

export function hornRows() {
  return LAND.map(([zones, t]) => {
    // Entries are read by tools/africa-partition.mjs, which keeps a claim.
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("horn: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("horn: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("horn: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885.
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : isPartitioned(per) ? toDay(PARTITION_TO) : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("horn: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const hornOwners = () => O;

export function buildHorn(env) {
  const { topo, client, rewind, polysOf, log = () => {} } = env;
  const geoms = topo.objects.zones.geometries;
  const ids = geoms.map((g) => g.properties.z);
  const used = new Map();
  const rows = hornRows();
  const blocks = rows.map(({ zones, per }) => {
    const items = [];
    for (const sel of zones) {
      const hit = ids.map((z, i) => (z === sel ? i : -1)).filter((i) => i >= 0);
      if (!hit.length) throw new Error("horn: no zone " + sel);
      for (const i of hit) {
        if (used.has(i)) throw new Error("horn: zone " + ids[i] + " is in two rows");
        used.set(i, sel);
        items.push(i);
      }
    }
    return { items, per };
  });
  const missing = ids.filter((z, i) => !used.has(i));
  if (missing.length) throw new Error("horn: zones in no row: " + missing.join(", "));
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
