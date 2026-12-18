// The Nile from 1881 to 1920, for the dated maps and the partition of Africa (Noah, 16 and 17 December 2026: "the transition between
// 1885 and 1886 in africa needs to be smoother and more accurate", and "a colony claimed but did not yet control should show the claim
// as well (for example hatched)"; docs/superpowers/specs/2026-12-17-chronia-africa-partition-design.md). Egypt's Sudan, the Mahdist
// State, Darfur, and the south, in 33 zones (tools/nile-zones.json, made by tools/nile-zones.py from UCHRONIA's units of the Sudan
// and South Sudan).
//
// It replaces two jumps: the whole of Egypt's Sudan became the Mahdist State's on one day in 1885 (the Berlin step laid its shape of
// 1886, which BACKDATE carries back), and the Mahdist State held that shape whole until the Anglo-Egyptian Sudan took it in 1898 and
// 1899. Here the Mahdist State grows by its campaigns, from Jebel Qadir in 1881 to Sennar in 1885, and shrinks by the reconquest,
// from Tokar in 1891 to Umm Diwaykarat in 1899; Egypt keeps Suakin and Wadi Halfa throughout, Emin keeps Equatoria to 1889, and the
// Anglo-Egyptian Sudan claims Darfur and the south from the Condominium agreement until it holds them.
//
// The table begins in 1881, not 1445: the sources draw the Funj, Darfur, and Egypt's conquests of 1821 and 1874 soundly enough, and
// in 1880 they give the whole land to Egypt, as the table's first entry does, so nothing changes on its first day.
//
// From 1886 the Mahdist State, Egypt, and Italy's Eritrea are states the rows of 1886 draw themselves (BACKDATE's Mahdist State and
// CShapes' Egypt and Eritrea), whose shapes there are wrong for these years; so their owners carry `lay`, and addPartition
// (build-eras.mjs) lays their runs over the spans from 1886 as it lays Africa's own states, with no label where CShapes names the
// state itself. The zones follow today's units, so every line here is dotted (b 1).
import { entryOf, isPartitioned, PARTITION_TO, tableSpans, toDay, isoOf } from "./africa-partition.mjs";

// The table's years before 1886, and maskOut's settings (as the Horn's), but for NILE_KEEP_KM2: a piece of another span left touching the
// table's land is kept from 2,000 km² (the Horn keeps it from 5,000), since east-central's Madi zone in Uganda, Emin's Equatoria
// there from 1881, is about 3,000 km² and was dropped as a sliver, leaving it blank from 1881 to 1885.
export const NILE_FROM = 1881, NILE_TO = 1885, NILE_OFF_KM2 = 10000, NILE_KEEP_KM2 = 2000, NILE_KEEP_THICK_KM = 15;
export const NILE_START = "1881-01-01";
const START = NILE_START, END = "1885-12-31";

// The days. Sure to the day unless the comment says otherwise; /home/claude/work/partition/notes-nile.md lists the least sure.
const D = {
  // The rising. Muhammad Ahmad declared himself the Mahdi on Aba Island and beat off the government's company there on 12 August
  // 1881, then withdrew to Jebel Qadir in the Nuba hills, where he destroyed Rashid Bey's column from Fashoda on 9 December 1881:
  // the first land he held.
  QADIR: "1881-12-09",
  EL_OBEID: "1883-01-19",       // El Obeid surrenders after a siege of four months; Bara had fallen on 6 January
  SHAYKAN: "1883-11-05",        // Hicks's army destroyed at Shaykan; the White Nile's tribes go over (the day of the river is uncertain)
  SLATIN: "1883-12-23",         // Slatin surrenders Darfur (December 1883; the day uncertain)
  SINKAT: "1884-02-08",         // Osman Digna's Beja take Sinkat (Tokar surrenders on 24 February; Suakin holds)
  LUPTON: "1884-04-28",         // Lupton surrenders the Bahr al-Ghazal to Karam Allah (April 1884; the day uncertain)
  BERBER: "1884-05-26",         // Berber falls (the day uncertain: some histories give 19 May)
  KHARTOUM: "1885-01-26",       // Khartoum stormed and Gordon killed
  DONGOLA_LEFT: "1885-07-01",   // the British and the mudir leave Dongola in June and July 1885 (the first of July taken; uncertain)
  KASSALA: "1885-07-30",        // Kassala's garrison surrenders after a siege of a year
  SENNAR: "1885-08-19",         // Sennar's garrison surrenders (August 1885; the day uncertain)
  BEG_LAPSE: "1887-01-01",      // Karam Allah's Mahdists leave the Bahr al-Ghazal for Darfur in 1886 (by about 1887; uncertain)
  EMIN: "1889-04-10",           // Emin Pasha leaves Equatoria with Stanley's column from Kavalli; the Mahdists at Rejaf since 1888
  TOKAR: "1891-02-19",          // Osman Digna beaten at Afafit and Tokar retaken; he withdraws to the Atbara
  LADO_CLAIM: "1894-05-12",     // the Anglo-Congolese agreement leases the Lado Enclave to the Congo Free State
  KASSALA_ITALY: "1894-07-17",  // Baratieri takes Kassala
  DONGOLA: "1896-09-23",        // Kitchener's army enters Dongola
  REJAF: "1897-02-17",          // Chaltin's Congolese column takes Rejaf from the Mahdists
  ABU_HAMED: "1897-08-07",      // Hunter takes Abu Hamed
  BERBER_RETAKEN: "1897-08-31", // the Mahdists leave Berber, and Hunter's men enter it (the last days of August 1897; uncertain)
  KASSALA_EGYPT: "1897-12-25",  // Italy hands Kassala to Egypt
  ATBARA: "1898-04-08",         // Mahmud's army destroyed on the Atbara
  OMDURMAN: "1898-09-02",       // the battle of Omdurman (Karari); Khartoum, the Gezira, Shendi, and Sennar are Egypt's again
  FASHODA: "1898-09-19",        // Kitchener raises the Egyptian flag at Fashoda beside Marchand's (France's five months there are left out)
  GEDAREF: "1898-09-22",        // Parsons's column from Kassala takes Gedaref, and the Atbara's valley with it
  ROSEIRES: "1898-12-26",       // the Mahdists beaten at Roseires on the Blue Nile
  ALI_DINAR: "1899-01-01",      // Ali Dinar, gone from Omdurman after the battle, takes El Fasher late in 1898 (by about 1899; uncertain)
  CONDOMINIUM: "1899-01-19",    // the Anglo-Egyptian Condominium agreement: the Sudan of Britain and Egypt, claiming the whole
  UMM_DIWAYKARAT: "1899-11-24", // the Khalifa killed at Umm Diwaykarat: the end of the Mahdist State in Kordofan and on the White Nile
  WAU: "1901-01-01",            // the Bahr al-Ghazal occupied, from Wau, in 1900 and 1901 (by about 1901; uncertain)
  DINKA: "1905-01-01",          // posts among the Dinka of the Bahr al-Ghazal, Rumbek among them, by about 1905 (uncertain)
  YAMBIO: "1905-01-01",         // the column against Yambio of the Zande, who died of his wounds in February 1905 (the year only)
  LADO_SUDAN: "1910-06-16",     // the Lado Enclave handed to the Sudan, six months after Leopold II's death
  NUBA: "1914-01-01",           // the Nuba Mountains made a province of their own, after the campaigns of 1906 to 1912 (by about 1914; uncertain)
  EL_FASHER: "1916-05-23",      // El Fasher taken after the battle of Beringia
  ALI_DINAR_KILLED: "1916-11-06", // Ali Dinar killed at Giuba, west of Jebel Marra
};

const O = {};
const own = (key, tl) => { if (O[key]) throw new Error("nile: owner " + key + " twice"); O[key] = tl; };
const state = (name, wiki = name, extra = {}) => ({ name, wiki, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki) => ({ name, wiki, ruler: "", status: 0, people: 1 });

// Egypt's Sudan, under the Ottoman sultan as Egypt was (status 5), and the United Kingdom's from Tel el-Kebir (13 September 1882), as
// Egypt is (build-eras.mjs, NAME_FIX); from 1886 as the rows of 1886 have Egypt, a colony. It has no label of its own where Egypt has
// one (host).
own("EGYPT", [[START, state("Khedivate of Egypt", "Khedivate of Egypt", { ruler: "Ottoman Empire", status: 5, host: true, lay: 1 })],
  ["1882-09-13", { ruler: "United Kingdom" }], ["1886-01-01", { status: 1 }]]);
own("MAHDI", [[D.QADIR, state("Mahdist State", "Mahdist State", { lay: 1 })]]);
own("ERITREA", [[D.KASSALA_ITALY, state("Eritrea", "Italian Eritrea", { ruler: "Kingdom of Italy", status: 1, host: true, lay: 1 })]]);
own("CFS", [[D.LADO_CLAIM, state("Congo Free State", "Congo Free State", { ruler: "Kingdom of Belgium", status: 5 })]]);   // as east-central.mjs has it
own("AES", [[D.CONDOMINIUM, state("Anglo-Egyptian Sudan", "Anglo-Egyptian Sudan", { ruler: "United Kingdom", status: 1 })]]);
own("DARFUR", [[START, state("Sultanate of Darfur")]]);
own("MASALIT", [[START, state("Masalit Sultanate")]]);
own("SHILLUK", [[START, state("Shilluk Kingdom")]]);
own("ZANDE", [[START, people("Zande", "Zande people")]]);
own("NUER", [[START, people("Nuer", "Nuer people")]]);
own("DINKA", [[START, people("Dinka", "Dinka people")]]);
own("FERTIT", [[START, people("Fertit", "Fertit")]]);
own("NUBA", [[START, people("Nuba", "Nuba peoples")]]);
own("LOTUKO", [[START, people("Lotuko", "Lotuko people")]]);

const LAND = [];
const add = (zones, tl) => LAND.push([[].concat(zones), tl]);
const tl = (...parts) => parts.join("; ");
const S = (z) => "SDN/" + z, U = (z) => "SSD/" + z;

// The north: Egypt's frontier and its ports, and the Nile's towns, lost from 1884 and taken back from 1896. Every zone Egypt holds
// on the day of the Condominium agreement is the Anglo-Egyptian Sudan's from it.
add(S("HALFA"), tl("1881 EGYPT", D.CONDOMINIUM + " AES"));     // Wadi Halfa, the frontier from 1885 (Ginnis, 30 December 1885)
add(S("SUAKIN"), tl("1881 EGYPT", D.CONDOMINIUM + " AES"));    // Suakin, held by Egypt and Britain through the war
add(S("HILLS"), tl("1881 EGYPT", D.SINKAT + " MAHDI", D.TOKAR + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("DONGOLA"), tl("1881 EGYPT", D.DONGOLA_LEFT + " MAHDI", D.DONGOLA + " EGYPT", D.CONDOMINIUM + " AES"));
add([S("ABU_HAMED")], tl("1881 EGYPT", D.BERBER + " MAHDI", D.ABU_HAMED + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("BERBER"), tl("1881 EGYPT", D.BERBER + " MAHDI", D.BERBER_RETAKEN + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("DAMER"), tl("1881 EGYPT", D.BERBER + " MAHDI", D.ATBARA + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("SHENDI"), tl("1881 EGYPT", D.BERBER + " MAHDI", D.OMDURMAN + " EGYPT", D.CONDOMINIUM + " AES"));
// Khartoum, and the Gezira, whose villages went over to the Mahdi through 1884 (the date of Khartoum's fall is taken for them).
add([S("KHARTOUM"), S("JAZIRA")], tl("1881 EGYPT", D.KHARTOUM + " MAHDI", D.OMDURMAN + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("SENNAR"), tl("1881 EGYPT", D.SENNAR + " MAHDI", D.OMDURMAN + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("BLUE_NILE"), tl("1881 EGYPT", D.SENNAR + " MAHDI", D.ROSEIRES + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("GEDAREF"), tl("1881 EGYPT", D.SENNAR + " MAHDI", D.GEDAREF + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("KASSALA"), tl("1881 EGYPT", D.KASSALA + " MAHDI", D.KASSALA_ITALY + " ERITREA", D.KASSALA_EGYPT + " EGYPT", D.CONDOMINIUM + " AES"));
add(S("ATBARA"), tl("1881 EGYPT", D.KASSALA + " MAHDI", D.GEDAREF + " EGYPT", D.CONDOMINIUM + " AES"));
// The White Nile, the Mahdi's from Shaykan, and the Khalifa's last ground. The Condominium's claim over the Mahdist State's land is a
// war, not a partition, and is not drawn.
add(S("WHITE_NILE"), tl("1881 EGYPT", D.SHAYKAN + " MAHDI", D.UMM_DIWAYKARAT + " AES"));

// Kordofan: Jebel Qadir, then El Obeid; the Nuba hills a people again, claimed by the Sudan, after the Khalifa's death.
add(S("QADIR"), tl("1881 EGYPT", D.QADIR + " MAHDI", D.UMM_DIWAYKARAT + " NUBA claim:AES", D.NUBA + " AES"));
add([S("KORDOFAN"), S("MISSERIYA")], tl("1881 EGYPT", D.EL_OBEID + " MAHDI", D.UMM_DIWAYKARAT + " AES"));
add(S("NUBA"), tl("1881 EGYPT", D.EL_OBEID + " MAHDI", D.UMM_DIWAYKARAT + " NUBA claim:AES", D.NUBA + " AES"));

// Darfur: Egypt's from 1874, the Mahdists' from Slatin's surrender, Ali Dinar's restored sultanate, claimed by the Sudan, to 1916. Dar
// Masalit in the west kept its own sultan; it joined the Sudan only by the Anglo-French convention of 1919 and the boundary of the
// early 1920s, so it passes to the Sudan by the table's cap (1 January 1921).
add(S("DARFUR_N"), tl("1881 EGYPT", D.SLATIN + " MAHDI", D.ALI_DINAR + " DARFUR", D.CONDOMINIUM + " DARFUR claim:AES", D.EL_FASHER + " AES"));
add([S("DARFUR_C"), S("DARFUR_S")], tl("1881 EGYPT", D.SLATIN + " MAHDI", D.ALI_DINAR + " DARFUR", D.CONDOMINIUM + " DARFUR claim:AES", D.ALI_DINAR_KILLED + " AES"));
add(S("DARFUR_W"), tl("1881 EGYPT", D.SLATIN + " MAHDI", D.ALI_DINAR + " MASALIT", D.CONDOMINIUM + " MASALIT claim:AES"));

// The south. Egypt's provinces of the Bahr al-Ghazal and Equatoria were a string of river stations; when they fell the land was its
// peoples', claimed by the Sudan from the Condominium agreement and brought under its posts from 1898 to the 1920s. Zones not under
// administration by the end of 1920 (the Nuer, the Lotuko and their neighbours, and Dar Masalit) pass to the Sudan by the cap.
add(U("UPPER_NILE"), tl("1881 EGYPT", D.KHARTOUM + " SHILLUK", D.FASHODA + " EGYPT", D.CONDOMINIUM + " AES"));   // Fashoda's garrison gone with Khartoum (uncertain)
add(U("UNITY"), tl("1881 EGYPT", D.KHARTOUM + " NUER", D.CONDOMINIUM + " NUER claim:AES"));
add(U("JONGLEI"), tl("1881 EGYPT", D.EMIN + " NUER", D.CONDOMINIUM + " NUER claim:AES"));                         // Bor, Emin's station
add(U("WBG"), tl("1881 EGYPT", D.LUPTON + " MAHDI", D.BEG_LAPSE + " FERTIT", D.CONDOMINIUM + " FERTIT claim:AES", D.WAU + " AES"));
add([U("NBG"), U("LAKES")], tl("1881 EGYPT", D.LUPTON + " MAHDI", D.BEG_LAPSE + " DINKA", D.CONDOMINIUM + " DINKA claim:AES", D.DINKA + " AES"));
add(U("WEQ"), tl("1881 EGYPT", D.LUPTON + " ZANDE", D.CONDOMINIUM + " ZANDE claim:AES", D.YAMBIO + " AES"));
// Equatoria and the Lado Enclave: Emin's to 1889, the Mahdists' from Rejaf, leased to the Congo Free State in 1894 and its own from
// Rejaf's capture (1897) to the handover of 1910.
add(U("CEQ"), tl("1881 EGYPT", D.EMIN + " MAHDI", D.LADO_CLAIM + " MAHDI claim:CFS", D.REJAF + " CFS", D.LADO_SUDAN + " AES"));
add(U("EEQ"), tl("1881 EGYPT", D.EMIN + " LOTUKO", D.CONDOMINIUM + " LOTUKO claim:AES"));

export function nileRows() {
  return LAND.map(([zones, t]) => {
    // Entries are read by tools/africa-partition.mjs, which keeps a claim.
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("nile: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("nile: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("nile: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      // A row of the partition runs on past 1885.
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : isPartitioned(per) ? toDay(PARTITION_TO) : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("nile: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
}

export const nileOwners = () => O;

// The table's spans to 1885 and its partition, by the machinery the tables of Africa share.
export const buildNile = (env) => tableSpans(env, { rows: nileRows(), owners: O, label: "nile", start: START });
