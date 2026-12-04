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
};

const O = {};
const own = (key, tl) => { if (O[key]) throw new Error("westafrica: owner " + key + " twice"); O[key] = tl; };
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const dep = (ruler) => ({ ruler, status: 5 }), indep = { ruler: "", status: 0 };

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

// Bornu, Kanem, and the lake.
add([N("BORNU"), N("GUMEL"), R("BORNU_NE"), T("LAC")], tl("1445 BORNU"));
add(T("KANEM"), tl("1445 BULALA", D.KANEM_BORNU + " BORNU"));
add(R("DAMAGARAM"), tl("1445 BORNU", D.DAMAGARAM + " DAMAGARAM"));
add(N("HADEJIA"), tl("1445 BORNU", D.HADEJIA + " SOKOTO"));
add(N("KATAGUM"), tl("1445 BORNU", D.KATAGUM + " SOKOTO"));
add(T("BAGIRMI"), tl("1445 SAO", D.BAGIRMI + " BAGIRMI"));
add(C("KOTOKO"), tl("1445 KOTOKO"));
add(C("MANDARA"), tl("1445 MANDARA"));
add([C("MASSA"), T("MASSA")], tl("1445 MASSA"));
add(T("MUNDANG"), tl("1445 MUNDANG"));
add(C("DIAMARE"), tl("1445 GIZIGA", D.ADAMAWA + " SOKOTO"));
add(C("BENOUE"), tl("1445 FALI", D.BENOUE + " SOKOTO"));
add(C("NGAOUNDERE"), tl("1445 MBUM", D.NGAOUNDERE + " SOKOTO"));
add(N("ADAMAWA"), tl("1445 BATA", D.ADAMAWA + " SOKOTO"));

// The Niger above the bend, Aïr, and the Tuareg.
add([R("DENDI"), R("TIL_W")], tl("1445 SONGHAI", D.TONDIBI + " DENDI"));
add(R("ZARMA"), tl("1445 SONGHAI", D.TONDIBI + " ZARMA"));
add(R("AREWA"), tl("1445 MAWRI"));
add(R("TUAREG"), tl("1445 TUAREG"));
add(R("ADAR"), tl("1445 HAUSA"));
add(R("AIR"), tl("1445 AIR"));

// Hausaland and the caliphate.
add([N("SOK_E")], tl("1445 GOBIR", D.ALKALAWA + " SOKOTO"));
add(R("GOBIR_N"), tl("1445 GOBIR", D.ALKALAWA + " SOKOTO", D.GOBIR_TSIBIRI + " GOBIR"));
add([N("SOK_W"), N("KEBBI")], tl("1445 HAUSA", D.KEBBI + " KEBBI", D.KEBBI_SOKOTO + " SOKOTO"));
add(N("ARGUNGU"), tl("1445 HAUSA", D.KEBBI + " KEBBI", D.KEBBI_SOKOTO + " SOKOTO", D.KEBBI_ARGUNGU + " KEBBI"));
add(N("YAURI"), tl("1445 YAURI"));
add(N("ZAMFARA"), tl("1445 ZAMFARA", D.GOBIR_ZAMFARA + " GOBIR", D.ZAMFARA_SOKOTO + " SOKOTO"));
add(N("KATSINA"), tl("1445 KATSINA", D.KATSINA + " SOKOTO"));
add(R("MARADI"), tl("1445 KATSINA", D.KATSINA + " SOKOTO", D.MARADI + " KATSINA"));
add(N("DAURA"), tl("1445 DAURA", D.DAURA + " SOKOTO"));
add(N("KANO"), tl("1445 KANO", D.KANO + " SOKOTO"));
add(N("ZAZZAU"), tl("1445 ZAZZAU", D.ZAZZAU + " SOKOTO"));
add(N("ABUJA"), tl("1445 GBAGYI", D.ABUJA + " ABUJA"));
add(N("GWARI"), tl("1445 GBAGYI"));
add([N("ZAZZAU_S"), N("PLATEAU")], tl("1445 MIDBELT"));
add(N("BAUCHI"), tl("1445 MIDBELT", D.BAUCHI + " SOKOTO"));
add(N("GOMBE"), tl("1445 MIDBELT", D.GOMBE + " SOKOTO"));
add(N("NASARAWA"), tl("1445 MIDBELT", D.NASARAWA + " SOKOTO"));
add(N("KONTAGORA"), tl("1445 MIDBELT", D.KONTAGORA + " SOKOTO"));
add(N("MURI"), tl("1445 KWARARAFA", D.MURI + " SOKOTO"));
add(N("WUKARI"), tl("1445 KWARARAFA"));
add(N("NUPE"), tl("1445 NUPEP", D.NUPE + " NUPE", D.NUPE_SOKOTO + " SOKOTO"));
add([N("BORGU"), B("BORGU")], tl("1445 BORGU"));

// Yorubaland.
add(N("OYO_N"), tl("1445 OYO"));
add(N("ILORIN"), tl("1445 OYO", D.ILORIN + " ILORIN", D.ILORIN_SOKOTO + " SOKOTO"));
add(N("IBADAN"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.IBADAN + " IBADAN"));
add(N("OSUN_N"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.OSOGBO + " IBADAN"));
add(N("EGBA"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.EGBA_TOWNS + " EGBAP", D.ABEOKUTA + " EGBA"));
add(N("EGBADO"), tl("1445 YORUBA", D.OYO_WIDE + " OYO", D.EGBADO_EGBA + " EGBA"));
add(N("IFE"), tl("1445 IFE"));
add(N("IJESHA"), tl("1445 IJESHA"));
add(N("EKITI"), tl("1445 EKITI"));
add(N("ONDO"), tl("1445 ONDO"));
add(N("OWO"), tl("1445 OWO"));
add(N("ILAJE"), tl("1445 ILAJE"));
add(N("IJEBU"), tl("1445 IJEBU"));
add(N("LAGOS"), tl("1445 AWORI", D.LAGOS + " LAGOS", D.LAGOS_COLONY + " LAGOSCOL"));

// Benin, the Niger and its delta, and the Cross River.
add([N("BENIN"), N("ANIOMA")], tl("1445 BENIN"));
add(N("WARRI"), tl("1445 ITSEKIRI", "1480 WARRI"));
add(N("URHOBO"), tl("1445 URHOBO"));
add(N("IGALA"), tl("1445 IGALA"));
add(N("OKUN"), tl("1445 OKUN"));
add(N("IDOMA"), tl("1445 IDOMA"));
add(N("TIV"), tl("1445 TIV"));
add(N("CALABAR"), tl("1445 EFIK", D.CALABAR + " CALABAR"));
add(N("CROSS"), tl("1445 EJAGHAM"));
add(N("IBIBIO"), tl("1445 IBIBIO"));
add(N("OPOBO"), tl("1445 BONNY", D.OPOBO + " OPOBO"));
add(N("BONNY"), tl("1445 BONNY"));
add(N("KALABARI"), tl("1445 KALABARI"));
add(N("OGONI"), tl("1445 OGONI"));
add(N("NEMBE"), tl("1445 NEMBE"));
add(N("IJAW"), tl("1445 IJAW"));
add(N("IGBO"), tl("1445 IGBO"));

// The Slave Coast.
add(B("ALLADA"), tl("1445 ALLADA", D.ALLADA_DAHOMEY + " DAHOMEY"));
add(B("OUIDAH"), tl("1445 WHYDAH", D.WHYDAH_DAHOMEY + " DAHOMEY"));
add(B("PORTONOVO"), tl("1445 ALLADA", D.PORTO_NOVO + " PORTONOVO"));
add(B("DAHOMEY"), tl("1445 FON", D.DAHOMEY + " DAHOMEY"));
add(B("MAHI"), tl("1445 MAHI"));
add(B("KETU"), tl("1445 KETU"));
add(B("AJA"), tl("1445 AJA"));
add(B("ATAKORA"), tl("1445 GUR"));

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
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map((e) => { const [d, k] = e.split(/\s+/); return { a: toDay(dateOf(d)), k }; });
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("westafrica: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("westafrica: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("westafrica: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : toDay(END);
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
