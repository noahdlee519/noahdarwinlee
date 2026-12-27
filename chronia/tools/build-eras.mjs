import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { adoptLand, adoptIslands, regionAt } from "./adopt-land.mjs";
import { cutFringe, shareFringe } from "./dispute-fringe.mjs";
import { dateChanges, DAYS_FROM } from "./dated-days.mjs";
import { applyWW2 } from "./ww2-borders.mjs";
import { buildColonies, NATIVE_KEEP, BRITISH_AMERICA, COLONIES_TO } from "./na-colonies.mjs";
import * as NA_TABLE from "./na-nations.mjs";
import { readCessions, layNation, joinAtoms, CLAIMS_FROM, CLAIMS_TO, HELD_LATER } from "./na-cessions.mjs";
import { readTreaties, robinsonPolys, CA_CLAIMS, CA_CLAIMANTS, CAN_FROM, CAN_TO } from "./ca-treaties.mjs";
import { buildNapoleonic, NAPOLEONIC_FROM, NAPOLEONIC_TO } from "./napoleonic.mjs";
import { europeFromCShapes, statesOfDay, CSE_HOLDER } from "./cshapes-europe.mjs";
import { healNodes } from "./heal-nodes.mjs";
import { tidyLines } from "./tidy-lines.mjs";
import { checkLineBorders } from "./line-borders.mjs";
import { buildMedieval, MEDIEVAL_FROM, MEDIEVAL_TO, EXT_FROM, BRIDGE_TO } from "./medieval.mjs";
import { makeSoften } from "./soften.mjs";
import { TAGS, tagsJSON } from "./country-tags.mjs";
import { buildCaucasus, CAUCASUS_FROM, CAUCASUS_TO } from "./caucasus.mjs";
import { buildCentralAsia, CA_FROM, CA_TO, CA_OFF_KM2, CA_KEEP_KM2, CA_KEEP_THICK_KM } from "./central-asia.mjs";
import { westAfricaRows, westAfricaOwners, WA_FROM, WA_TO, WA_OFF_KM2, WA_KEEP_KM2, WA_KEEP_THICK_KM } from "./west-africa.mjs";
import { guineaRows, guineaOwners, GU_FROM, GU_TO, GU_OFF_KM2, GU_KEEP_KM2, GU_KEEP_THICK_KM } from "./guinea.mjs";
import { ecRows, ecOwners, EC_FROM, EC_TO, EC_OFF_KM2, EC_KEEP_KM2, EC_KEEP_THICK_KM } from "./east-central.mjs";
import { saRows, saOwners, SAF_FROM, SAF_TO, SAF_OFF_KM2, SAF_KEEP_KM2, SAF_KEEP_THICK_KM } from "./southern.mjs";
import { hornRows, hornOwners, HORN_FROM, HORN_TO, HORN_OFF_KM2, HORN_KEEP_KM2, HORN_KEEP_THICK_KM } from "./horn.mjs";
import { nileRows, nileOwners, NILE_FROM, NILE_TO, NILE_START, NILE_OFF_KM2, NILE_KEEP_KM2, NILE_KEEP_THICK_KM } from "./nile.mjs";
import { tableSpans, lateRuns, checkRows, PARTITION_TO } from "./africa-partition.mjs";
import { scRows, scOwners, SC_FROM, SC_TO, SC_START, SC_OFF_KM2, SC_KEEP_KM2, SC_KEEP_THICK_KM } from "./southern-cone.mjs";
import { readSouthAmerica, earlyAtoms, lateAtoms, mergeRuns, inSouthAmerica, SAM_FROM, SAM_SEAM, SAM_TO, SAM_BOX, TORDESILLAS, OUTPOST_OWNER, OUTPOST_KM2, OUTPOST_NEAR, SAM_PIECE_KM2, SAM_PIECE_WIDTH_KM, SAM_OVERLAP_KM2, BRAZIL_STATES, SAM_SWITCH, SAM_TRANSFER_KM2, transferYears, nearestShape, ringCentre } from "./south-america.mjs";
import { buildCaribbean, CAR_FROM, CAR_TO, CAR_OFF_KM2, CAR_KEEP_KM2, CAR_KEEP_THICK_KM } from "./caribbean.mjs";
import { buildAustralia, readFrontier, frontierAtoms, COLONIES as AUS_COLONIES, AUSTRALIA_FROM, AUSTRALIA_TO, AUSTRALIA_BOX, AUSTRALIA_OLD } from "./australia.mjs";
import { buildItaly, ITALY_FROM, ITALY_TO, LATIN_LEAGUE, LEAGUE_FROM, LEAGUE_TO } from "./italy-early.mjs";
import { buildSouthAsia, SA_FROM, SA_TO, SA_OFF_KM2, MARATHA, MARATHA_FROM, MARATHA_TO } from "./south-asia.mjs";
import { fillLand } from "./land-fill.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// The sources behind each span, for the card's Sources section (see the README's "Sources on the card"): tools/sources.json
// names every source and gives a phrase for each origin tag (a span's `src`). Each row is written with a code for a key
// "borders|name|dates", listed in eras.json's srcKeys. A span with no tag, or a tag the registry lacks, stops the build.
const SOURCES = JSON.parse(readFileSync(resolve(here, "sources.json"), "utf8"));
const SRC_KEYS = [], srcKeyIx = new Map();
const NAME_OWN = new Set(["clio", "hb", "member", "carry", "cs"]), DATES_MAP = new Set(["hb", "member"]);
// modern: a span from 1886, where only CShapes' own spans keep the source's dates.
const srcOf = (s, hasDay, modern) => {
  const b = s.cs ? "cs" : s.bsrc || s.src;
  if (!b || !SOURCES.borders[b]) throw new Error("sources: " + (b ? "the tag " + b + " is not in tools/sources.json" : "no src") + " on the span " + s.name + " (" + s.first + " to " + s.last + ")");
  const n = s.nameSrc || (NAME_OWN.has(b) ? "source" : "editors");
  const d = b === "cs" || (b === "clio" && !modern) ? (s.dateSplit ? "split" : hasDay ? "days" : "source") : DATES_MAP.has(b) && !modern ? "map" : "editors";
  const key = b + "|" + n + "|" + d;
  if (!SOURCES.name[n] || !SOURCES.dates[d]) throw new Error("sources: the key " + key + " is not in tools/sources.json");
  if (!srcKeyIx.has(key)) { srcKeyIx.set(key, SRC_KEYS.length); SRC_KEYS.push(key); }
  return srcKeyIx.get(key);
};
// Run over a finished list before the long steps that follow, so a missing tag stops the build early, naming every such span.
const checkSrc = (list, where) => {
  const bad = list.filter((s) => !(s.cs ? "cs" : s.bsrc || s.src) || !SOURCES.borders[s.cs ? "cs" : s.bsrc || s.src]);
  if (bad.length) throw new Error("sources: " + bad.length + " spans " + where + " with no src, or one not in tools/sources.json: " + [...new Set(bad.map((s) => s.name + " [" + (s.src || "none") + "]"))].slice(0, 40).join("; "));
};
// A fast build of North America alone (CHRONIA_NA="1445-1830" and CHRONIA_OUT=<a folder of its own>), to see the colonies and the Native
// nations in minutes rather than the five hours of a full build: only the sources' shapes whose box meets NA_BOX (North America and
// Greenland), only the maps and Cliopatria's rows from 1400 (NA_DATED_FROM, the last map before the years watched), none of the tables
// of other regions, and nothing from 1886; it writes the dated files, a short eras.json (the files and the polities' names), and
// land.json to its own folder (never to data/), and stops. tools/na-frame.mjs measures what it writes. Unset, as in a full build,
// nothing below reads NA_ONLY but to test it, so the full build's output is the same.
const NA_ONLY = (() => {
  const v = process.env.CHRONIA_NA;
  if (!v) return null;
  const m = /^(\d{4})-(\d{4})$/.exec(v);
  if (!m) throw new Error("CHRONIA_NA must be two years, such as 1445-1830");
  if (!process.env.CHRONIA_OUT) throw new Error("CHRONIA_NA needs CHRONIA_OUT, a folder of its own to write to");
  const dir = resolve(process.env.CHRONIA_OUT);
  if (dir === resolve(here, "../data")) throw new Error("CHRONIA_NA writes to a folder of its own, not to data/");
  return { from: +m[1], to: +m[2], out: dir };
})();
// The box reaches south to 1° N so that a fast build covers the Caribbean table's frame too (tools/caribbean.mjs: Trinidad, the Dutch
// islands, the Mosquito Coast, and the Guianas, which reach 1.2° N); North America's own measure (tools/na-frame.mjs) reads only its
// frame north of 24° N, so it is the same.
const NA_DATED_FROM = 1400;
// CHRONIA_BOX="-180,1,-10,85" (west, south, east, north) points a fast build at another region, here the Orenburg line (CHRONIA_BOX=45,44,82,60;
// see tools/orenburg-line.test.mjs), and CHRONIA_STEPS="centralAsia" keeps on the tables of other regions it names (naStep, below). A full build
// reads neither.
const NA_BOX = NA_ONLY && process.env.CHRONIA_BOX ? process.env.CHRONIA_BOX.split(",").map(Number) : [-180, 1, -10, 85];
const FAST_STEPS = new Set(NA_ONLY && process.env.CHRONIA_STEPS ? process.env.CHRONIA_STEPS.split(",") : []);
const naKeep = (g) => {
  if (!NA_ONLY || !g) return true;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const walk = (c) => { if (typeof c[0] === "number") { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; } else c.forEach(walk); };
  walk(g.coordinates);
  return x1 >= NA_BOX[0] && x0 <= NA_BOX[2] && y1 >= NA_BOX[1] && y0 <= NA_BOX[3];
};
const naStep = (f) => (NA_ONLY && !FAST_STEPS.has(f.name) ? (list) => list : f);
const modules = resolve(process.argv[2] || "node_modules");
const source = resolve(process.argv[3] || "historical-basemaps/geojson");
const provincesPath = resolve(process.argv[4] || resolve(here, "../../uchronia/data/provinces.json"));
const cshapesPath = resolve(process.argv[5] || "cshapes_2_gw.topojson");
const clioPath = resolve(process.argv[6] || "cliopatria.geojson");
const nePath = resolve(process.argv[7] || "ne_10m_admin_1_states_provinces.geojson");
const out = NA_ONLY ? NA_ONLY.out : resolve(here, "../data");
// A fast build that goes on past 1885 (CHRONIA_MODERN=1 with CHRONIA_NA and CHRONIA_BOX; the partition of Africa, 17 December 2026)
// writes modern.json for its box too, and reads what a build reads from the build before it (the shapes of 1 January 1886 for
// BACKDATE, africa1885, and the pieces of umbrellas) from data/, since its own folder has none. A full build reads them from data/,
// which is `out`, as before.
// CHRONIA_MODERN=page goes on to the end, as a full build does (the colours, the full eras.json, the land, and the tidying of the lines), so
// that a copy of the page can be pointed at it.
const FAST_MODERN = !!NA_ONLY && (process.env.CHRONIA_MODERN === "1" || process.env.CHRONIA_MODERN === "page");
const FAST_EXIT = FAST_MODERN && process.env.CHRONIA_MODERN === "1";
const prevOut = FAST_MODERN ? resolve(here, "../data") : out;
const require = createRequire(resolve(modules, "x.js"));
const server = require("topojson-server");
const client = require("topojson-client");
const simplify = require("topojson-simplify");
const d3 = require("d3-geo");
const clip = require("polygon-clipping");
const turfBuf = (() => { const m = require("@turf/buffer"); return m.default || m.buffer || m; })();

const FIRST = -3400;
const DATED_FROM = NA_ONLY ? NA_DATED_FROM : -3400, DATED_TO = 1885, CHUNK = 100;
// The dated files are a century each to 1500, where the map changes little, and shorter after it, where the spans crowd (half a
// century to 1800, thirty years after), so a date's first map downloads less (CHUNK_FROM). Each file's detailed lines are in a
// file beside it ("1800-hi.json"), which the page fetches after its first map, drawn from the simplified lines.
const CHUNK_STARTS = (() => {
  const out = [];
  for (let c = DATED_FROM; c < 1500; c += CHUNK) out.push(c);
  for (let c = 1500; c < 1800; c += 50) out.push(c);
  for (let c = 1800; c <= DATED_TO; c += 30) out.push(c);
  return out;
})();
const hiFile = (file) => file.replace(/\.json$/, "-hi.json");
const CS_FROM = "1886-01-01", CS_DATA_TO = "2019-12-31", CS_TO = "2026-11-30";
const DAY0 = Date.UTC(1886, 0, 1);
const dayOf = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - DAY0) / 86400000); };
const yearOfDay = (day) => new Date(DAY0 + day * 86400000).getUTCFullYear();
const R_KM = 6371.0088;
const HI_KM = 1.6, LO_KM = 12;
const GEN_SRC = new Set(["medieval", "early", "stage", "italy", "southasia"]);
const HI_Q = 2e5, LO_Q = 2e4;
const CS_HI_KM = 0.5, CS_HI_Q = 5e5, FINE_KM = 0.15, FINE_Q = 1e6;
const weightFor = (km) => (km / R_KM) ** 2;

// Country tags (TAGS, in country-tags.mjs): a country keeps its tag, and its colours, under all its names.
const LINEAGE = TAGS.map((t) => t[2]);
const RULER_ALIAS = {
  "United Kingdom": "United Kingdom of Great Britain and Ireland",
  "Russia": "Russian Empire",
  "Italy": "Kingdom of Italy",
  "Netherlands": "Netherlands",
  "Spanish Habsburg": "Spain",
  "England": "England",
  "United Kingdom of Netherlands": "United Kingdom of Netherlands"
};
const RENAME = [
  [1801, 1922, "United Kingdom", "United Kingdom of Great Britain and Ireland"],
  [-9999, 1200, "Rome (Constantinus)", "Roman Empire"],
  [-9999, 1200, "Rome (Maximian)", "Roman Empire"],
  [-9999, 1200, "Rome (Diocletianus)", "Roman Empire"],
  [-9999, 1200, "Rome (Galerius)", "Roman Empire"],
  [-9999, 1200, "Rome", "Roman Republic"],
  [450, 901, "Axum", "Aksum"],
  [-9999, 700, "Makkura", "Makuria"],
  [1815, 1816, "Nejd", "Najd"],
  [-9999, 1200, "Thai", "Tai-Kadai peoples"],
  [-9999, 1200, "Thai Kingdoms", "Tai-Kadai peoples"],
  [-9999, 1200, "Mauryan Empire", "Maurya Empire"],
  [-9999, 1200, "Parthia", "Parthian Empire"],
  [-9999, 1200, "Saba", "Sabaeans"],
  [-9999, 1200, "Carthaginian Empire", "Carthage"],
  [-9999, 1200, "Nabatean Kingdom", "Nabataean Kingdom"],
  [-9999, 1200, "Bosporian Kingdom", "Bosporan Kingdom"],
  [-9999, 1200, "Sabini", "Sabines"],
  [-9999, 1200, "Kadambas", "Kadamba Empire"],
  [-9999, 1200, "Chalukyas", "Chalukya dynasty"],
  [-9999, 1200, "Avars", "Avar Khaganate"],
  [-9999, 1200, "Frankish Kingdom", "Kingdom of the Franks"],
  [-9999, 1200, "Western Gokturk Khaganate", "Western Göktürks"],
  [-9999, 1200, "Volga Bulgars", "Volga Bulgaria"],
  [-9999, 1200, "Palas", "Pala Empire"],
  [-9999, 1200, "Ghana", "Ghana Empire"],
  [-9999, 1200, "Empire of Ghana", "Ghana Empire"],
  [-9999, 1200, "Khazars", "Khazaria"],
  [-9999, 1200, "Idrisid Caliphate", "Idrisids"],
  [-9999, 1200, "Cholas", "Chola Empire"],
  [-9999, 1200, "Chola", "Early Cholas"],
  [-9999, 1200, "Olmec", "Olmec Civilization"],
  [-9999, 1200, "Indus valley civilization", "Indus Valley Civilization"],
  [-9999, 1200, "Zhoa", "Zhou dynasty"],
  [-9999, 1200, "Andronovo", "Andronovo culture"],
  [-9999, 1200, "Afanasevo", "Afanasievo culture"],
  [-9999, 1200, "Sintashta", "Sintashta culture"],
  [-9999, 1200, "Beaker", "Bell Beaker culture"],
  [-9999, 1200, "Únětice", "Únětice culture"],
  [-9999, 1200, "Oxus", "Oxus civilisation"],
  [-9999, 1200, "Namazga", "Namazga culture"],
  [-9999, 1200, "Valdivia", "Valdivia culture"],
  [-9999, 1200, "Chorrera", "Chorrera culture"],
  [-9999, 1200, "Jōmon", "Jōmon culture"],
  [-9999, 1200, "Yayoi", "Yayoi culture"],
  [-9999, 1200, "Chavin", "Chavín culture"],
  [-9999, 1200, "Chinchoros", "Chinchorro culture"],
  [-9999, 1200, "Burmese", "Tibeto-Burman peoples"],
  [-9999, 1200, "Tibeto-Burmanese", "Tibeto-Burman peoples"],
  [-9999, 1200, "Koreans", "Korean peoples"],
  [-9999, 1200, "Paleo-Koreans", "Korean peoples"],
  [-9999, 1200, "Malays", "Malay peoples"],
  [-9999, 1200, "Malay", "Malay peoples"],
  [-9999, 1200, "Mon-Khmer", "Mon-Khmer peoples"],
  [-9999, 1200, "Papuan", "Papuan peoples"],
  [-9999, 1200, "city-states", "Syrian city-states"],
  [-9999, 1200, "Nan-Yue", "Nanyue"],
  [-9999, 1200, "Min-Yue", "Minyue"],
  [-9999, 1200, "Hadramaut", "Hadhramaut"],
  [-9999, 1200, "Meroe", "Kingdom of Kush"],
  [-256, -119, "Bactria", "Greco-Bactrian Kingdom"],
  [918, 1200, "Korea", "Goryeo"],
  [850, 1200, "Tibetan Empire", "Tibetans"],
  [1878, 1879, "M?ori", "Maori"]
];
const RULER_FIX = [
  ["Philippines", 1565, 1898, "Spain"],
  ["Philippines", 1898, 1946, "United States"],
  ["Puerto Rico", 1508, 1898, "Spain"],
  ["Puerto Rico", 1898, 9999, "United States"],
  ["Ceylon", 1796, 1948, "United Kingdom"],
  ["Cape Colony", 1806, 1910, "United Kingdom"],
  ["Canada", 1763, 1867, "United Kingdom"],
  ["Goa", 1510, 1961, "Portugal"],
  ["Angola", 1575, 1975, "Portugal"],
  ["Portuguese East Africa", 1505, 1975, "Portugal"],
  ["Portuguese Guinea", 1630, 1974, "Portugal"],
  ["Mozambique", 1505, 1975, "Portugal"],
  ["Dutch East Indies", 1800, 1949, "Netherlands"],
  ["Netherlands Indies", 1800, 1949, "Netherlands"],
  ["Suriname", 1667, 1975, "Netherlands"],
  ["Guiana", 1667, 1975, "Netherlands"],
  ["Netherlands Antilles", 1634, 2010, "Netherlands"],
  ["Kamerun", 1884, 1916, "German Empire"],
  ["Togoland", 1884, 1916, "German Empire"],
  ["German South-West Africa", 1884, 1915, "German Empire"],
  ["Guadeloupe", 1635, 9999, "France"],
  ["Martinique", 1635, 9999, "France"],
  ["French Guiana", 1667, 9999, "France"],
  ["Saint Martin", 1648, 9999, "France"],
  ["Wallis and Futuna Islands", 1887, 9999, "France"],
  ["Tunisia", 1881, 1956, "France"],
  ["Morocco", 1912, 1956, "France"],
  ["Malaya", 1874, 1957, "United Kingdom"],
  ["Belize", 1862, 1981, "United Kingdom"],
  ["Guyana", 1814, 1966, "United Kingdom"],
  ["Gambia, The", 1821, 1965, "United Kingdom"],
  ["Sierra Leone", 1808, 1961, "United Kingdom"],
  ["Malta", 1814, 1964, "United Kingdom"],
  ["Fiji", 1874, 1970, "United Kingdom"],
  ["Uganda", 1894, 1962, "United Kingdom"],
  ["Swaziland", 1903, 1968, "United Kingdom"],
  ["Lesotho", 1868, 1966, "United Kingdom"],
  ["Anguilla", 1650, 9999, "United Kingdom"],
  ["Montserrat", 1632, 9999, "United Kingdom"],
  ["Antigua and Barbuda", 1632, 1981, "United Kingdom"],
  ["Barbados", 1627, 1966, "United Kingdom"],
  ["Dominica", 1763, 1978, "United Kingdom"],
  ["Grenada", 1763, 1974, "United Kingdom"],
  ["Saint Kitts and Nevis", 1713, 1983, "United Kingdom"],
  ["Saint Lucia", 1814, 1979, "United Kingdom"],
  ["Saint Vincent and the Grenadines", 1763, 1979, "United Kingdom"],
  ["Trinidad", 1797, 1962, "United Kingdom"],
  ["Hong Kong", 1841, 1997, "United Kingdom"],
  ["Equatorial Guinea", 1778, 1968, "Spain"],
  ["Rio De Oro", 1884, 1975, "Spain"],
  ["Spanish Morocco", 1912, 1956, "Spain"],
  ["Niue", 1901, 1974, "New Zealand"],
  // Territories historical-basemaps draws under their own names with no owner, which so stood as independent states: Saint-Barthélemy
  // (Sweden's from 1784, France's again from 16 March 1878) and the Turks and Caicos Islands. The Netherlands Antilles were dissolved
  // on 10 October 2010, and their islands stayed in the Kingdom.
  ["Saint Barthelemy", 1878, 9999, "France"], ["Turks and Caicos Islands", 1799, 9999, "United Kingdom"],
  ["Netherlands Antilles", 2010, 9999, "Netherlands"]
];
const PEOPLES = /^norte chico$|^el paraiso$|complex$|^point peninsula$|^oxus civilisation$|^celtiberians$|^arameans$|^norsemen$|^northmen$|^celts$|^illyrians$|^dacians$|^phrygians$|^scythians$|^sarmates$|^saces$|^tupis$|^mandes$|^bedouins$|^azandes$|^anasazi$|^mogollon$|^samoyèdes$|^permians$|^cushites$|^kushites$|^samis?$|^malagasy$|^vazimba$|^finns$|^balts$|^bashkirs$|^kryvichs$|^karelians$|^veps$|^mordvinians$|^innu$|^taino$|^ciboney$|^beja people$|^danes$|^peshemegs$|^karluks$|^khitans$|^bulgars$|^frisians$|hunter|gatherer|farmer|pastoral|nomad|forager|fisher|fichers|cultures?\b|peoples\b|tribes\b|^proto-|archaeolog|archeolog|neolithic|bronze age|^bantu|^khoisan|^berbers?$|^semites$|^dravidians$|^austronesians$|^papuans$|^saami$|^sámi$|^ainu$|^thule$|^dorset$|^arabs$|^thai$|^sinic$|^tungus$|^siberians$|^cree$|^athabas|^inupiaq$|^chukchi$|^touareg|^tuareg|^polynesians$|^aboriginal|^vedic aryans$|^cimerians$|^iranian pastoralists$|^tibetans$|^mongols$|^oromo$|^xhosa$|^zulu$|^paleo-inuit$|^beothuk$|^boethuk$|^arawaks$|^guanahatabeyes$|^mixtecs$|^veracruz civilization$|^porter$|^goodall focus$|^copena$|^wankarani$|^paracas$|^nazca$|^moche$|^chavin culture$|^mayas$|^mapuche$|^shuar$|^quechua$|^aymara$|^wari$|^abnaki$|^acaxea$|^algonquin$|^apache$|^apalachee$|^arapaho$|^arikara$|^assiniboin$|^atakapa$|^biloxi$|^blackfoot$|^cahitas$|^cahulia$|^calusa$|^caxcane$|^cayuse$|^chatot$|^cherokee$|^cheyenne$|^chickasaw$|^chiricahua$|^chisos$|^choctaw$|^chtimacha$|^chumash$|^coahuiltec$|^cochim[ií]$|^conoy$|^costanoan$|^cusabo$|^erie$|^eyaq$|^flathead$|^gros ventre$|^guachichiles$|^guachimis$|^guamar|^havasupai$|^hitchiti$|^hopi$|^hopie$|^houma$|^huron$|^irritilas$|^janabres$|^jicarilla$|^kalapuya$|^kalispel$|^kamia$|^kansa$|^karankawa$|^kawahsu$|^kijkitat$|^kiowa$|^knucati$|^kwakwaka|^lagunero$|^lipan$|^luiseno$|^mahican$|^maiou$|^mandan$|^maratines$|^massachusett$|^menomini$|^mescalero$|^mi.kma.ki$|^miwok$|^modoc$|^montagnais innu$|^muskogee$|^naniaho$|^naskapi innu$|^natchez$|^navaho$|^navajo$|^nez perce$|^ninticoy$|^northern paiute$|^obiwa$|^omaha$|^oto$|^otomies$|^papago$|^patwin$|^pawnee$|^pennacook$|^pewa$|^pima$|^pisones$|^pocumtuk$|^pomo$|^ponca$|^potawatomi$|^quapaw$|^sahtu$|^santee$|^saunan$|^serano$|^shawnee$|^shoshoni$|^southern paiute$|^spokane$|^suspiaq$|^susquehanna$|^t.atsaot.ine$|^tamalipueca$|^tancalba$|^tano$|^tecuexe$|^tenimo$|^tepehuane$|^teton$|^timucua$|^tlinoit$|^toboso$|^tonkawa$|^tunica$|^tutelo$|^umatilla$|^ute$|^walapai$|^wappynger$|^wichita$|^winebago$|^xecora$|^yakima$|^yankontai$|^yankton$|^yavapai$|^yokuts$|^yuchi$|^yuma$|^yup.ik & cup.ik$|^zacatecs$|^zuni$/i;
const AUSTRALIA = [112, -45, 155, -9], HISPANIOLA_W = [-75, 17.5, -71.6, 20.2], NORTH_AMERICA = [-170, 24, -50, 75];
const NA_STATES = /^(iroquois|haudenosaunee|comanche|south carolina|louisiana|luisiana|acadian peninsula.*|rupert's land|bahamas|united states.*|canada|russian empire|confederate states.*|republic of texas|texas|vermont.*|mexico.*|new france|quebec|florida.*|nova scotia|newfoundland.*|british.*|spanish.*|french.*|new spain|cuba.*|virginia|massachusetts.*|new netherland|new sweden)$/i;
const NATIVE_LAND_STATES = /^(inca empire|aztec triple alliance|purépecha empire|chimú empire|chimu empire|chimú|chimu|later mayan city-states|mayan city-states|mixtec empire|zapotec empire|haudenosaunee|iroquois|muisca|muisca confederation|itza mayans|michoacán|tenochtitlan|texcoco|tlaxcala|mexihcah \(triple alliance\)|p.urhépecha)$/i;
const BANDS = /hunter|gatherer|forager|foraging|fisher|fichers/i;
// The Americas' peoples are carried forward from the maps of these years (see the block that uses it); the map of 1500 is a sketch there.
// BLANKETS are the names that stand for whoever lived there, which a named people of any map replaces.
// NATIVE_MAPS leaves out the maps whose peoples the next map repeats (1530 by 1600, 1650 by 1700) or that name none to carry (1783, 1815).
const NATIVE_CARRY = [1492, 1815], NATIVE_MAPS = [1492, 1600, 1700, 1715, 1800], SKETCH_YEAR = 1500, SKETCH_STATES = /^(iroquois|haudenosaunee|comanche)$/i;
const BLANKETS = /hunter|gatherer|forager|foraging|fisher|fichers|^pampas cultures$|^athabas[ck]an$/i;
// The map of 1492 draws Native Land's present-day nations, and these among them began after contact: the nations removed to Oklahoma in the
// 1830s and after, the reservations and rancherias, and the Métis. They are left out, and the nations whose land they lie on show instead.
const NOT_YET = /\(Oklahoma\)|Reservation\)|Rancheria|^Michif Piyii|^Mountain Métis$|^NWT Métis Nation$|Metis Settlement|^Mount Tabor Indian Community$/i;
// A carried people more than this share of whose land later maps' peoples hold is left out for those years: what is left of it is an edge.
const DISPLACED = 0.5;
let nativeSnaps = []; // the maps nativeCarry and africaCarry read, kept when the rest are let go
// Africa's peoples carried forward (Noah, 23 November 2026): historical-basemaps names Africa's peoples on its map of 1500 ("Bantu
// peoples", "Khoisan", "West African cereal farmers") and a few on later maps (the Oromo, Zulu, and Xhosa), and none on the land in
// between, so from 1515 two thirds of the continent was blank. They are carried as the Americas' are, to 1885, on land no state, colony,
// or claim holds. AFRICA_RECAST gives the map of 1500's Khoisan east of 26° E (Natal, the Highveld, Sofala, where Bantu speakers lived
// by then) to the Bantu peoples, and keeps its West African cereal farmers west of 16° E.
const AFRICA_BOX = [-20, -36, 55, 38], AFRICA_MAPS = [1500, 1530, 1715, 1783, 1815], AFRICA_FROM = 1500;
const AFRICA_RECAST = { 1500: [["Khoisan", [26, -36, 42, -10], "Bantu peoples"], ["West African cereal farmers", [16, -40, 60, 40], null]] };
const inAfrica = (polys) => {
  let big = null, most = -1;
  for (const p of polys) { const a = polyKm2(p); if (a > most) { most = a; big = p; } }
  if (!big) return false;
  const b = boxOf([big]), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
  return x > AFRICA_BOX[0] && x < AFRICA_BOX[2] && y > AFRICA_BOX[1] && y < AFRICA_BOX[3] && !(x > 34 && y > 29) && !(x > 42.5 && y > 11.5);
};
const inAmericas = (polys) => {
  let big = null, most = -1;
  for (const p of polys) { const a = polyKm2(p); if (a > most) { most = a; big = p; } }
  if (!big) return false;
  const b = boxOf([big]), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
  return x > AMERICAS[0] && x < AMERICAS[2] && y > AMERICAS[1] && y < AMERICAS[3];
};
const APPROX = new Set(["Mongol Empire", "Golden Horde", "Blue Horde", "White Horde", "Great Horde", "Chagatai Khanate", "Moghulistan", "Western Moghulistan", "Northern Yuan", "Oirat Confederation", "Kazakh Khanate", "Small Horde", "Nogai Horde", "Tyumen Khanate", "Khanate of Sibir", "Kalmyk Khanate", "Dzungar Khanate", "Khoshut Khanate", "Qara Khitai", "Cumania", "Kimek-Kipchak confederation", "Yenisei Kyrgyz", "Mali", "Mali Empire", "Songhai Empire", "Empire of Kanem", "Bornu Empire", "Sosso Empire", "Ghana Empire", "Kingdom of Mutapa", "Kingdom of Zimbabwe", "Kingdom of Kongo", "Sultanate of Mogadishu", "Sultanate of Showa", "Ifat Sultanate", "Adal Sultanate", "Funj", "Funj Sultanate", "Aztec Triple Alliance", "Inca Empire", "Kingdom of Cusco", "Purépecha Empire", "Chimú Empire", "Mesoamerican city-states and chiefdoms", "Andean states and chiefdoms", "Aymara kingdoms", "Zapotec city-states", "Mixtec city-states", "Later Mayan City-States", "Tuʻi Tonga Empire", "Māori", "Haudenosaunee", "Comanche", "Iroquois", "Tibet", "Phagmodrupa dynasty", "Dharmasraya", "Rupert's Land", "Louisiana", "Spanish Louisiana", "Sokoto Caliphate", "Sultanate of Darfur", "Wadai Empire", "Emirate of Diriyah", "Emirate of Nejd", "Emirate of Jabal Shammar", "Xiongnu", "Xianbei", "Rouran Khaganate", "Göktürk Khaganate", "Eastern Göktürks", "Western Göktürks", "Second Turkic Khaganate", "Uyghur Khaganate", "White Huns", "Kidarites", "Xionites", "Oghuz Turks", "Qarlugs", "Wusun", "Yuezhi", "Southern Xiongnu", "Kara-Khitans", "Tibetan Empire", "Goguryeo", "Balhae", "Tarim Basin oasis states"]);
const APPROX_EARLY = new Map([
  "Sumerian City-States", "Syrian city-states", "Elam", "Canaanite city-states", "Anatolian city-states", "Hurrian Kingdoms", "Kerma", "Xia", "Shang dynasty", "Zhou dynasty",
  "Mycenaean Greece", "Hittites", "Mitanni", "Neo-Hittite states", "Kingdom of Urartu", "Phrygia", "Median Kingdom", "Scythia", "Etruscans",
  "Samnites", "Sabines", "Kingdom of Saba", "Hadhramaut", "Qataban", "Minaeans", "Kush", "Kingdom of Kush", "Dʿmt", "Proto-Aksumite kingdoms", "Garamantes",
  "Maya chiefdoms and states", "Mayan City-States", "Zapotec Civilization", "Monte Albán", "Teotihuacan", "Gojoseon", "Jinhan", "Byeonhan", "Mahan", "Dongye", "Buyeo",
  "Dacia", "Odrysian Kingdom", "Thracian Kingdom", "Illyrian Kingdom", "Dardania", "Kingdom of Tylis", "Mauretania", "Kingdom of Numidia", "Kingdom of Syphax",
  "Kingdom of Gala", "Nabataean Kingdom", "Zhangzhung Kingdom", "Arakan", "Indo-Scythians", "Dayuan", "Maurya Empire", "Indian kingdoms and republics",
  "Kushan Empire", "Eastern Kushans", "Western Kushans", "Kushan Principalities", "Western Satraps", "Indo-Parthians", "Saka Kingdom", "Kingdom of Aksum", "Himyarite Kingdom",
  "Sabaeans", "Funan", "Champa", "Pyu City-States", "Tarumanagara", "Baekje", "Silla", "Gaya", "Yamato", "Huns", "Tuyuhun", "Protectorate of the Western Regions",
  "Gupta Empire", "Vakataka Kingdom", "Kalabhra dynasty", "Kamarupa Kingdom", "Late Pallava Empire", "Satavahanihara", "Kadamba Empire", "Lakhmid Kingdom", "Kingdom of Maroboduus",
  "Alemanni", "Kingdom of the Thuringii", "Rugiland", "Visigothic Kingdom", "Kingdom of the Burgundians", "Kingdom of the Suebi", "Vandal Kingdom", "Kingdom of the Franks", "Armorica", "Nobatia", "Kidarites", "Xionites", "White Huns", "Yueban", "Southern Xiongnu", "Xianbei", "Ruanruan",
  "Magadha", "Mahajanapadas", "Kalinga", "Satavahana dynasty", "Early Cheras", "Early Cholas", "Early Pandyas", "Simhala", "Colchis"].map((n) => [n, n === "Xia" || n === "Dacia" ? 0 : 600]));
const PRECISE_EARLY = new Set(["Roman Empire", "Western Roman Empire", "Eastern Roman Empire", "Parthian Empire", "Sasanian Empire", "Han dynasty", "Xin dynasty", "Cao Wei", "Shu Han",
  "Eastern Wu", "Western Jin", "Eastern Jin", "Liu Song dynasty", "Northern Wei", "Kingdom of Armenia", "Caucasian Iberia", "Lazica", "Caucasian Albania", "Kingdom of Osroene",
  "Bosporan Kingdom", "Judea", "Kingdom of Commagene", "Kingdom of Pontus", "Kingdom of Cappadocia"]);
// A border is drawn solid only where a line had been agreed at the time and the map's drawing follows it. Before
// 1886 that is so between two spans drawn exactly (precision 3: the lines drawn by hand from treaties and surveys, Europe's
// table where its units follow the line, and states redrawn from CShapes' lines of 1886), and along the treaty borders
// in FIRM; every other border before 1886 is dotted. From 1886 CShapes' borders are solid, except the ones in VAGUE,
// which stayed unsettled, the claims, and the lines drawn by hand (precision 1). A span's precision on the map:
// 1 approximate, 2 drawn from a source's general outline, 3 drawn exactly.
const PRECISE_SRC = new Set(["napoleonic", "caucasus", "centralasia", "westafrica", "guinea", "eastcentral", "southern", "horn", "nile", "caribbean", "colony", "australia", "acq", "nrcan", "small", "dispute", "redraw"]);
const precisionOf = (s) => {
  if (APPROX.has(s.name) || s.first <= (APPROX_EARLY.get(s.name) ?? -Infinity)) return Math.min(1, s.b ?? 2);
  // The frontiers of antiquity held by garrisons and walls or fixed by treaty (PRECISE_EARLY): solid between two such states.
  if (PRECISE_EARLY.has(s.name) && s.first <= 476) return 3;
  if ((s.b ?? 2) <= 1) return 1;
  return PRECISE_SRC.has(s.src) || s.redrawn ? 3 : 2;
};
// Borders before 1886 agreed by treaty, and solid where both sides are drawn at least from a source's outline (precision
// 2), through the treaties that later moved them: [one side's names, the other's, first year, last year].
const RUSSIA = ["Tsardom of Russia", "Russian Empire", "Congress Poland"], QING = ["Qing dynasty"], OTTOMAN = ["Ottoman Empire"];
const HABSBURG = ["Habsburg Monarchy", "Austrian Empire", "Austria-Hungary"], PRUSSIA = ["Brandenburg-Prussia", "Kingdom of Prussia"];
const SWEDEN = ["Swedish Empire", "Kingdom of Sweden", "United Kingdoms of Sweden and Norway"], SPAIN = ["Kingdom of Spain", "Spain", "First Spanish Republic"];
const FRANCE = ["Kingdom of France", "French First Republic", "French Directory", "French Consulate", "First French Empire", "Bourbon Kingdom of France", "Kingdom of the French", "French Second Republic", "Second French Empire", "French Third Republic"];
const MEXICO = ["First Mexican Empire", "Federated Republic of Mexico", "Centralist Mexico", "Second Mexican Empire", "Mexican Monarchists", "Mexico"];
const BRITISH_INDIA = ["British India", "British Raj"];
const FIRM = [
  [["Hong Kong"], ["Qing dynasty"], 1842, 1885], // Nanking (1842), and the Convention of Peking (1860) for Kowloon
  [RUSSIA, QING, 1727, 1885], // Kyakhta (1727), then Aigun (1858), Peking (1860), and Saint Petersburg (1881)
  [["Joseon"], QING, 1712, 1885], // the Yalu and the Tumen, marked by the stele on Mount Paektu (1712)
  [HABSBURG, OTTOMAN, 1699, 1885], // Karlowitz (1699), Passarowitz (1718), Belgrade (1739), Sistova (1791), Berlin (1878)
  [RUSSIA, OTTOMAN, 1792, 1885], // Jassy (1792), Bucharest (1812), Adrianople (1829), Paris (1856), Berlin (1878)
  [RUSSIA, SWEDEN, 1721, 1885], // Nystad (1721), Åbo (1743), Värälä (1790), Fredrikshamn (1809)
  [RUSSIA, ["Qajar Iran"], 1828, 1885], // Turkmenchay (1828), Akhal-Khorasan (1881)
  [RUSSIA, PRUSSIA, 1795, 1885], [RUSSIA, HABSBURG, 1795, 1885], [PRUSSIA, HABSBURG, 1742, 1866], // the partitions of Poland; Breslau (1742)
  [["Polish-Lithuanian Commonwealth"], RUSSIA.concat(PRUSSIA, HABSBURG), 1772, 1795], // the first and second partitions (1772, 1793)
  [SPAIN, ["Kingdom of Portugal"], 1297, 1885], // Alcañices (1297)
  [SPAIN, FRANCE, 1660, 1885], // the Pyrenees (1659), fixed in Llívia (1660)
  [["United States"], ["Spanish Empire", "Spanish Florida", "Spanish Louisiana", "Spanish Texas"], 1796, 1821], // San Lorenzo (1795), Adams–Onís (1819)
  [["United States"], MEXICO, 1821, 1885], // Adams–Onís (in force 1821), Guadalupe Hidalgo (1848), Gadsden (1854)
  [MEXICO, ["Guatemala"], 1882, 1885], // the treaty of 27 September 1882
  [["Chile"], ["Argentina"], 1881, 1885], // the treaty of 23 July 1881
  [["Empire of Brazil"], ["Uruguay"], 1851, 1885], // the treaty of 12 October 1851
  [["Empire of Brazil"], ["Peru"], 1851, 1885], // the convention of 23 October 1851
  [["Empire of Brazil"], ["Venezuela"], 1859, 1885], // the treaty of 5 May 1859
  [["Empire of Brazil"], ["Bolivia"], 1867, 1885], // Ayacucho (1867)
  [["Empire of Brazil"], ["Paraguay"], 1872, 1885], // Loizaga–Cotegipe (1872)
  [["Paraguay"], ["Argentina"], 1876, 1885], // Machaín–Irigoyen (1876)
  [BRITISH_INDIA, ["Kingdom of Nepal"], 1816, 1885], // Sugauli (1816)
  [BRITISH_INDIA, ["Burma"], 1826, 1885], // Yandabo (1826)
  [BRITISH_INDIA, ["Siam"], 1868, 1885] // the treaty of 1868 with Burma's Tenasserim
];
// Borders from 1886 that no treaty or award had yet settled, dotted until it did: [one side's names, the other's, from, to].
const NEJD = ["Emirate of Nejd", "Emirate of Jabal Shammar", "Sultanate of Nejd", "Kingdom of Hejaz and Nejd", "Saudi Arabia"];
const VAGUE = [
  [NEJD, ["North Yemen", "Yemen", "Aden Protectorate", "South Yemen"], "1886-01-01", "2000-06-11"], // Jeddah (12 June 2000)
  [NEJD, ["Sultanate of Muscat and Oman", "Oman"], "1886-01-01", "1990-03-20"], // the agreement of 21 March 1990
  [NEJD, ["Trucial States", "United Arab Emirates"], "1886-01-01", "1974-08-20"], // Jeddah (21 August 1974)
  [NEJD, ["Qatar"], "1886-01-01", "1965-12-03"], // the agreement of 4 December 1965
  [["Ethiopian Empire", "Ethiopia"], ["Italian Somaliland", "Somalia"], "1886-01-01", CS_TO], // never settled
  [["Bolivia"], ["Paraguay"], "1886-01-01", "1938-07-20"], // the Chaco peace treaty (21 July 1938)
  [["Peru"], ["Ecuador"], "1886-01-01", "1942-01-28"], // the Rio Protocol (29 January 1942)
  [["Venezuela"], ["British Guiana"], "1886-01-01", "1899-10-02"], // the Paris award (3 October 1899)
  [["Empire of Brazil", "Brazil"], ["British Guiana"], "1886-01-01", "1904-06-05"], // the Italian king's award (6 June 1904)
  [["Empire of Brazil", "Brazil"], ["French Guiana"], "1886-01-01", "1900-11-30"], // the Swiss award (1 December 1900)
  [["Empire of Brazil", "Brazil"], ["Bolivia"], "1886-01-01", "1903-11-16"], // Petrópolis (17 November 1903), for Acre
  [["Emirate of Afghanistan"], ["British Raj"], "1886-01-01", "1893-11-11"], // the Durand Line (12 November 1893)
  [["Emirate of Afghanistan"], ["Russian Empire", "Bukhara"], "1886-01-01", "1895-03-10"], // the Pamir agreement (11 March 1895)
  [["Qing dynasty", "China"], ["British Raj", "India", "Bhutan"], "1886-01-01", CS_TO], // never settled
  [["Tibet"], ["British Raj", "India", "China"], "1912-01-01", "1951-05-22"], // Tibet's lines while it ruled itself
  [["China"], ["Burma"], "1937-04-01", "1960-09-30"], // the treaty of 1 October 1960
  [["China"], ["Pakistan"], "1947-08-15", "1963-03-01"], // the agreement of 2 March 1963
  [["Qajar Iran"], OTTOMAN, "1886-01-01", "1913-11-16"] // the Constantinople Protocol (17 November 1913)
];
const kindOf = (name) => (BANDS.test(name) ? 2 : 1);
const WIKI = {
  // North America's peoples in historical-basemaps whose names are also a state, a city, a river, or a word, so that their own articles open.
  "Delaware": "Lenape", "Illinois": "Illinois Confederation", "Iowa": "Iowa people", "Alabama": "Alabama people", "Missouri": "Missouria", "Omaha": "Omaha people",
  "Biloxi": "Biloxi people", "Erie": "Erie people", "Huron": "Wyandot people", "Crow": "Crow people", "Fox": "Meskwaki", "Chesapeake": "Chesepian",
  "Natchez": "Natchez people", "Houma": "Houma people", "Miami": "Miami people", "Pawnee": "Pawnee people", "Kansa": "Kaw people", "Ute": "Ute people",
  "Osage": "Osage Nation", "Oto": "Otoe", "Teton": "Lakota people", "Santee": "Santee Dakota", "Yankton": "Yankton Sioux Tribe", "Wichita": "Wichita people",
  "Tunica": "Tunica people", "Zuni": "Zuni people", "Susquehanna": "Susquehannock", "Catawba": "Catawba people", "Modoc": "Modoc people",
  "Spokane": "Spokane people", "Cayuse": "Cayuse people", "Umatilla": "Umatilla people", "Yuma": "Quechan", "Peoria": "Peoria people", "Conoy": "Piscataway people",
  "Blackfoot": "Blackfoot Confederacy", "Flathead": "Bitterroot Salish", "Kaskaskia": "Illinois Confederation", "Pima": "Akimel O'odham", "Yakima": "Yakama",
  "Navaho": "Navajo", "Shoshoni": "Shoshone", "Lipan": "Lipan Apache", "Mescalero": "Mescalero Apache", "Jicarilla": "Jicarilla Apache", "Wappynger": "Wappinger",
  "Han": "Han dynasty", "Han Empire": "Han dynasty", "Jin": "Jin dynasty (266–420)", "Sui Empire": "Sui dynasty",
  "Tang Empire": "Tang dynasty", "Song Empire": "Song dynasty", "Ming Empire": "Ming dynasty", "Ming Chinese Empire": "Ming dynasty",
  "Manchu Empire": "Qing dynasty", "Qing Empire": "Qing dynasty", "Great Khanate": "Yuan dynasty", "Zhou states": "Zhou dynasty",
  "Sicily": "Kingdom of Sicily", "Persia": "History of Iran", "Rattanakosin Kingdom": "Rattanakosin Kingdom (1782–1932)",
  "Empire of Alexander": "Macedonian Empire", "Eastern Roman Empire": "Byzantine Empire", "USSR": "Soviet Union",
  "Imperial Japan (Fujiwara)": "Heian period", "Austro-Hungarian Empire": "Austria-Hungary", "British Raj": "British Raj",
  "Mamluke Sultanate": "Mamluk Sultanate", "Sultanate of Delhi": "Delhi Sultanate", "Khanate of the Golden Horde": "Golden Horde",
  "Tsardom of Muscovy": "Tsardom of Russia", "Zaire": "Zaire", "Abyssinia": "Ethiopian Empire",
  "United Kingdom of Netherlands": "United Kingdom of the Netherlands", "Gambia, The": "The Gambia",
  "Sweden–Norway": "Union between Sweden and Norway", "Denmark-Norway": "Denmark–Norway", "Poland-Lithuania": "Polish–Lithuanian Commonwealth",
  "Manchuria": "Manchukuo", "Kingdom of Italy": "Kingdom of Italy", "Korea": "History of Korea", "Japan": "History of Japan",
  "Egypt": "History of Egypt", "Ethiopia": "History of Ethiopia", "Tibet": "History of Tibet"
};
const WIKI_BY_YEAR = [
  ["Egypt", -9999, -30, "Ancient Egypt"],
  ["France", 843, 1792, "Kingdom of France"],
  ["Japan", 1600, 1868, "Tokugawa shogunate"],
  ["Japan", 1868, 1947, "Empire of Japan"],
  ["Korea", 1392, 1897, "Joseon"],
  ["Persia", 1501, 1736, "Safavid Iran"],
  ["Persia", 1789, 1925, "Qajar Iran"],
  ["Ethiopia", 1270, 1974, "Ethiopian Empire"],
  ["Russia", 1990, 9999, "Russia"]
];

const yearOf = (file) => {
  const m = /^world_(bc)?(\d+)\.geojson$/.exec(file);
  return m ? (m[1] ? -+m[2] : +m[2]) : null;
};
const files = readdirSync(source).map((f) => ({ f, y: yearOf(f) })).filter((x) => x.y !== null && x.y >= (NA_ONLY ? DATED_FROM : FIRST) && x.y < +CS_FROM.slice(0, 4)).sort((a, b) => a.y - b.y);
if (!files.length) throw new Error("no world_*.geojson files in " + source);

const lineageOf = new Map();
LINEAGE.forEach((names, i) => names.forEach((n) => lineageOf.set(n, i)));
const renamed = (name, y) => {
  for (const [a, b, from, to] of RENAME) if (name === from && y >= a && y < b) return to;
  return name;
};
const rulerFix = (name, y) => {
  for (const [n, a, b, r] of RULER_FIX) if (n === name && y >= a && y < b) return r;
  return null;
};
const wikiFor = (name, y) => {
  for (const [n, a, b, t] of WIKI_BY_YEAR) if (n === name && y >= a && y < b) return t;
  return WIKI[name] || name;
};

const planar = (ring) => {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return s / 2;
};
function polylabel(rings, precision) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of rings[0]) { if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; }
  const w = maxX - minX, h = maxY - minY, size = Math.min(w, h);
  const dist = (x, y) => {
    let inside = false, d = Infinity;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      let px = b[0], py = b[1], dx = a[0] - px, dy = a[1] - py;
      if (dx || dy) {
        const t = ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy);
        if (t > 1) { px = a[0]; py = a[1]; } else if (t > 0) { px += dx * t; py += dy * t; }
      }
      dx = x - px; dy = y - py;
      d = Math.min(d, dx * dx + dy * dy);
    }
    return (inside ? 1 : -1) * Math.sqrt(d);
  };
  if (!(size > 0)) return [minX, minY, 0];
  const cell = (x, y, half) => { const d = dist(x, y); return { x, y, half, d, max: d + half * Math.SQRT2 }; };
  const queue = [];
  let h0 = size / 2;
  for (let x = minX; x < maxX; x += size) for (let y = minY; y < maxY; y += size) queue.push(cell(x + h0, y + h0, h0));
  let best = cell(minX + w / 2, minY + h / 2, 0);
  let n = 0;
  while (queue.length && n++ < 20000) {
    let bi = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].max > queue[bi].max) bi = i;
    const c = queue.splice(bi, 1)[0];
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    const hh = c.half / 2;
    queue.push(cell(c.x - hh, c.y - hh, hh), cell(c.x + hh, c.y - hh, hh), cell(c.x - hh, c.y + hh, hh), cell(c.x + hh, c.y + hh, hh));
  }
  return [best.x, best.y, best.d];
}
function labelOf(geometry, flatOnly) {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
  let big = null, bigA = 0, total = 0;
  for (const poly of polys) {
    const lat0 = poly[0].reduce((t, p) => t + p[1], 0) / poly[0].length;
    const k = Math.cos((lat0 * Math.PI) / 180);
    const a = Math.abs(planar(poly[0])) * k * (111.195 ** 2);
    total += a;
    if (a > bigA) { bigA = a; big = poly; }
  }
  if (!big) return null;
  const lon0 = big[0][0][0];
  const lat0 = big[0].reduce((t, p) => t + p[1], 0) / big[0].length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const proj = big.map((ring) => ring.map((p) => [((((p[0] - lon0 + 540) % 360) - 180) * k) * 111.195, p[1] * 111.195]));
  const [x, y, r] = polylabel(proj, 2);
  let sxx = 0, syy = 0, sxy = 0, mx = 0, my = 0;
  const outer = proj[0];
  for (const p of outer) { mx += p[0]; my += p[1]; }
  mx /= outer.length; my /= outer.length;
  for (const p of outer) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  let ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  const raw = Math.abs((ang * 180) / Math.PI);
  if (flatOnly || raw < 12 || raw > 40) ang = 0;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let lo = Infinity, hi = -Infinity;
  for (const p of outer) {
    const dx = p[0] - x, dy = p[1] - y;
    if (Math.abs(-dx * sa + dy * ca) > r * 1.2) continue;
    const u = dx * ca + dy * sa;
    if (u < lo) lo = u; if (u > hi) hi = u;
  }
  const reach = Math.min(Math.abs(lo), Math.abs(hi)) * 2;
  const span = Math.max(2 * r, Number.isFinite(reach) ? reach : 0);
  const lon = ((x / 111.195 / k + lon0 + 540) % 360) - 180, lat = y / 111.195;
  const deg = (ang * 180) / Math.PI;
  return [+lon.toFixed(3), +lat.toFixed(3), Math.round(r), Math.round(span), Math.round(deg), Math.round(total)];
}

const BIG_KM2 = 1.5e6, SLICE = 30;
function reachAlong(geometry, lon, lat, r) {
  const feature = { type: "Feature", geometry };
  const k = Math.max(0.05, Math.cos((lat * Math.PI) / 180)) * 111.195;
  const side = (dir) => {
    let d = 0;
    while (d < 4000) {
      const x = lon + (dir * (d + 25)) / k;
      if (!d3.geoContains(feature, [x, lat]) || !d3.geoContains(feature, [x, lat + (r * 0.45) / 111.195]) || !d3.geoContains(feature, [x, lat - (r * 0.45) / 111.195])) break;
      d += 25;
    }
    return d;
  };
  return 2 * Math.min(side(-1), side(1));
}
function labelSpots(geometry, total) {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const out = [];
  for (let x = -180; x < 180; x += SLICE) {
    const box = [[[x, -90], [x + SLICE, -90], [x + SLICE, 90], [x, 90], [x, -90]]];
    let parts;
    try { parts = clip.intersection(polys, box); } catch (e) { continue; }
    for (const part of parts) {
      const l = labelOf({ type: "Polygon", coordinates: part }, true);
      if (l && l[5] > Math.max(250000, total * 0.12)) {
        l[3] = Math.max(l[3], reachAlong(geometry, l[0], l[1], l[2]));
        out.push(l.slice(0, 5));
      }
    }
  }
  return out;
}

const catalogue = [], idOf = new Map();
const catId = (name) => {
  let i = idOf.get(name);
  if (i === undefined) { i = catalogue.length; idOf.set(name, i); catalogue.push({ n: name, years: [], wiki: new Map(), kind: 0 }); }
  return i;
};
const snapshots = [];

const readHb = (f, y) => {
  const geo = JSON.parse(readFileSync(resolve(source, f), "utf8"));
  const groups = new Map();
  const unnamed = [];
  for (const feat of geo.features) {
    const p = feat.properties || {};
    if (!feat.geometry || !naKeep(feat.geometry)) continue;
    let name = (p.NAME || "").trim();
    if (!name) { unnamed.push(feat.geometry); continue; }
    name = renamed(name, y);
    let ruler = (p.SUBJECTO || "").trim();
    ruler = ruler ? renamed(ruler, y) : "";
    if (ruler === name) ruler = "";
    const fixed = rulerFix(name, y);
    if (fixed) ruler = renamed(RULER_ALIAS[fixed] && y >= 1801 && y < 1922 && fixed === "United Kingdom" ? RULER_ALIAS[fixed] : fixed, y);
    if (!groups.has(name)) groups.set(name, { name, ruler, part: renamed((p.PARTOF || "").trim(), y), prec: [], geoms: [] });
    const g = groups.get(name);
    if (ruler && !g.ruler) g.ruler = ruler;
    g.prec.push(+p.BORDERPRECISION || 1);
    g.geoms.push(feat.geometry);
  }
  const names = new Set(groups.keys());
  const feats = [];
  for (const g of groups.values()) {
    const polys = [];
    for (const geom of g.geoms) {
      if (geom.type === "Polygon") polys.push(geom.coordinates);
      else if (geom.type === "MultiPolygon") polys.push(...geom.coordinates);
    }
    let ruler = g.ruler;
    if (ruler && !names.has(ruler) && RULER_ALIAS[ruler] && names.has(RULER_ALIAS[ruler])) ruler = RULER_ALIAS[ruler];
    if (ruler && !names.has(ruler) && lineageOf.has(ruler)) {
      const alt = LINEAGE[lineageOf.get(ruler)].find((n) => names.has(n));
      if (alt) ruler = alt;
    }
    if (ruler === g.name || ruler.startsWith("(")) ruler = "";
    feats.push({ type: "Feature", properties: { name: g.name, ruler, part: g.part && g.part !== g.name ? g.part : "", b: Math.min(...g.prec) }, geometry: { type: "MultiPolygon", coordinates: polys } });
  }
  for (const geom of unnamed) feats.push({ type: "Feature", properties: { name: "" }, geometry: geom });
  return { y, feats };
};
for (const { f, y } of files) snapshots.push(readHb(f, y));

const isPeople = (name, ruler, y, label) => {
  if (PEOPLES.test(name)) return true;
  if (!ruler && y >= 1500 && y <= 1885 && label && label[0] > NORTH_AMERICA[0] && label[0] < NORTH_AMERICA[2] && label[1] > NORTH_AMERICA[1] && label[1] < NORTH_AMERICA[3] && !NA_STATES.test(name)) return true;
  if (!ruler && y >= 1446 && y <= 1499 && label && label[0] > AMERICAS[0] && label[0] < AMERICAS[2] && label[1] > AMERICAS[1] && label[1] < AMERICAS[3] && !NATIVE_LAND_STATES.test(name)) return true;
  if (!ruler && label && y < 1900 && label[0] > AUSTRALIA[0] && label[0] < AUSTRALIA[2] && label[1] > AUSTRALIA[1] && label[1] < AUSTRALIA[3] && !/wales|australia|queensland|territory|victoria|tasmania/i.test(name)) return true;
  return false;
};

const STAIR_SEG = 0.5, STAIR_SHARE = 0.3, STAIR_PASSES = 2;
let stairArcs = 0;
function smoothArc(arc) {
  const n = arc.length;
  if (n < 4) return arc;
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let ax = 0, tot = 0;
  for (let i = 1; i < n; i++) {
    const dx = Math.abs(arc[i][0] - arc[i - 1][0]), dy = Math.abs(arc[i][1] - arc[i - 1][1]), L = Math.hypot(dx, dy);
    tot += L;
    if (L && Math.min(dx, dy) < 0.05 * L) ax += L;
  }
  if (!tot || ax < STAIR_SHARE * tot) return arc;
  stairArcs++;
  let P = [], F = [];
  const put = (p, f) => {
    const q = P[P.length - 1];
    if (q && q[0] === p[0] && q[1] === p[1]) { if (f) F[F.length - 1] = true; return; }
    P.push([p[0], p[1]]); F.push(f);
  };
  put(arc[0], true);
  for (let k = 0; k < n - 1; k++) {
    const a = arc[k], b = arc[k + 1];
    if (len(a, b) < STAIR_SEG) put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], false);
    else { put(a, true); put(b, true); }
  }
  put(arc[n - 1], true);
  for (let it = 0; it < STAIR_PASSES; it++) {
    const Q = [P[0]], G = [true];
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1];
      if (!(F[i] && F[i + 1])) {
        Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]); G.push(false);
        Q.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); G.push(false);
      }
      if (F[i + 1]) { Q.push(b); G.push(true); }
    }
    P = Q; F = G;
  }
  return P;
}
function smoothTopo(topo, leave) {
  if (topo.transform) {
    const t = client.transform(topo.transform);
    topo.arcs = topo.arcs.map((arc) => arc.map((p, i) => { const o = t(p, i); return [o[0], o[1]]; }));
    delete topo.transform;
  }
  topo.arcs = topo.arcs.map((arc, i) => (leave && leave[i] ? arc : smoothArc(arc)));
  return topo;
}
const WORLD_BOX = [-180, -90, 180, 90];
const NODES = new Map();
let nodesReady = false;
let nodesAdded = 0;
function nodeFeats(feats, q) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const copy = feats.map((f) => {
    const g = f.geometry;
    if (!g || (g.type !== "Polygon" && g.type !== "MultiPolygon")) return f;
    const polys = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((poly) => poly.map((ring) => ring.slice()));
    for (const poly of polys) for (const ring of poly) for (const p of ring) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    return { ...f, geometry: { type: "MultiPolygon", coordinates: polys } };
  });
  if (x0 === Infinity) return feats;
  [x0, y0, x1, y1] = WORLD_BOX;
  const kx = x1 - x0 ? (x1 - x0) / (q - 1) : 1, ky = y1 - y0 ? (y1 - y0) / (q - 1) : 1;
  const rings = [];
  for (const f of copy) if (f.geometry && f.geometry.type === "MultiPolygon") for (const poly of f.geometry.coordinates) for (const ring of poly) rings.push(ring);
  const grid = rings.map((ring) => ring.map((p) => [Math.round((p[0] - x0) / kx), Math.round((p[1] - y0) / ky)]));
  const hash = new Map();
  for (const r of grid) for (const p of r) {
    const k = (p[0] >> 6) * 1e6 + (p[1] >> 6);
    let b = hash.get(k);
    if (!b) hash.set(k, (b = new Map()));
    b.set(p[0] * 4194304 + p[1], p);
  }
  if (nodesReady && NODES.has(q)) for (const key of NODES.get(q)) {
    const p = [Math.floor(key / 4194304), key % 4194304], k = (p[0] >> 6) * 1e6 + (p[1] >> 6);
    let b = hash.get(k);
    if (!b) hash.set(k, (b = new Map()));
    if (!b.has(key)) b.set(key, p);
  }
  rings.forEach((ring, ri) => {
    const r = grid[ri], out = [ring[0]];
    let changed = false;
    for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], b = r[i + 1];
      const lx = Math.min(a[0], b[0]), hx = Math.max(a[0], b[0]), ly = Math.min(a[1], b[1]), hy = Math.max(a[1], b[1]);
      const cx0 = lx >> 6, cx1 = hx >> 6, cy0 = ly >> 6, cy1 = hy >> 6;
      let mids = null;
      if ((a[0] !== b[0] || a[1] !== b[1]) && (cx1 - cx0 + 1) * (cy1 - cy0 + 1) <= 4096) {
        const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
        for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
          const cell = hash.get(cx * 1e6 + cy);
          if (cell) for (const v of cell.values()) {
            if (v[0] < lx || v[0] > hx || v[1] < ly || v[1] > hy) continue;
            const cross = (v[0] - a[0]) * dy - (v[1] - a[1]) * dx;
            if (cross * cross > 0.25 * L) continue;
            const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L;
            if (t > 0 && t < 1) (mids = mids || []).push([t, v]);
          }
        }
      }
      if (mids) {
        mids.sort((m, n) => m[0] - n[0]);
        for (const [, v] of mids) out.push([x0 + v[0] * kx, y0 + v[1] * ky]);
        nodesAdded += mids.length;
        changed = true;
      }
      out.push(ring[i + 1]);
    }
    if (changed) { ring.length = 0; for (const p of out) ring.push(p); }
  });
  return copy;
}
// Borders built from today's units (the medieval table, the early cultures, and the stages of conquest) follow the lines of
// today's provinces and districts, which the borders of the time did not. Where a span with gen set meets another span, the line
// between them is generalized: Douglas-Peucker at GEN_DEG (at most GEN_SHARE of the line's own extent, so small units keep a
// shape), then rounded by GEN_PASSES of Chaikin's corner cutting, its ends kept so that the topology still closes. Coasts and
// small territories (keep) are left as they are.
const GEN_DEG = 0.12, GEN_SHARE = 0.15, GEN_PASSES = 3;
let genArcs = 0;
function generalizeArc(arc) {
  const n = arc.length;
  if (n < 3) return arc;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of arc) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const kx = Math.cos(((y0 + y1) / 2) * Math.PI / 180), tol = Math.min(GEN_DEG, GEN_SHARE * Math.hypot((x1 - x0) * kx, y1 - y0));
  const closed = arc[0][0] === arc[n - 1][0] && arc[0][1] === arc[n - 1][1];
  let P = arc;
  if (!closed && tol > 0) {
    const keep = new Uint8Array(n);
    keep[0] = keep[n - 1] = 1;
    const stack = [[0, n - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const ax = arc[a][0] * kx, ay = arc[a][1], dx = arc[b][0] * kx - ax, dy = arc[b][1] - ay, L = Math.hypot(dx, dy);
      let far = -1, fd = 0;
      for (let i = a + 1; i < b; i++) {
        const px = arc[i][0] * kx - ax, py = arc[i][1] - ay, d = L ? Math.abs(px * dy - py * dx) / L : Math.hypot(px, py);
        if (d > fd) { fd = d; far = i; }
      }
      if (far >= 0 && fd > tol) { keep[far] = 1; stack.push([a, far], [far, b]); }
    }
    P = arc.filter((p, i) => keep[i]);
  }
  for (let it = 0; it < GEN_PASSES && P.length > 2; it++) {
    const Q = [P[0]];
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1];
      Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    Q.push(P[P.length - 1]);
    P = Q;
  }
  genArcs++;
  return P;
}
function generalizeTopo(topo, leave) {
  const gen = new Set(), fixed = new Set(), pos = new Set(), neg = new Set();
  const walk = (a, f) => { if (typeof a === "number") f(a); else if (a) a.forEach((x) => walk(x, f)); };
  for (const g of topo.objects.p.geometries) {
    const pr = g.properties || {};
    walk(g.arcs, (a) => {
      const j = a < 0 ? ~a : a;
      (a < 0 ? neg : pos).add(j);
      if (pr.gen) gen.add(j);
      if (pr.keep) fixed.add(j);
    });
  }
  for (const j of gen) if (pos.has(j) && neg.has(j) && !fixed.has(j) && !(leave && leave[j])) topo.arcs[j] = generalizeArc(topo.arcs[j]);
  return topo;
}
// The meeting points a file's lines are cut at: every file's (healNodes joins the cuts again where nothing meets in this file).
const useNodes = () => {
  if (NODES.size) return;
  for (const [q, l] of NODES_BY_FILE) {
    const set = new Set();
    for (const f of l) if (f) for (const k of f) set.add(k);
    NODES.set(q, set);
  }
};
function rawTopo(feats, q) {
  const raw = server.topology({ p: { type: "FeatureCollection", features: nodeFeats(feats, q) }, b: { type: "MultiPoint", coordinates: [[WORLD_BOX[0], WORLD_BOX[1]], [WORLD_BOX[2], WORLD_BOX[3]]] } }, q);
  delete raw.objects.b;
  return raw;
}
const NODES_BY_FILE = new Map();
function noteNodes(feats, q, n) {
  if (!NODES_BY_FILE.has(q)) NODES_BY_FILE.set(q, []);
  const set = (NODES_BY_FILE.get(q)[n] = new Set());
  for (const arc of rawTopo(feats, q).arcs) {
    let x = 0, y = 0;
    arc.forEach((p, i) => { x += p[0]; y += p[1]; if (i === 0 || i === arc.length - 1) set.add(x * 4194304 + y); });
  }
}
function splitAtNodes(topo, q) {
  const set = NODES.get(q);
  if (!set || !set.size) return topo;
  const parts = new Map(), arcs = topo.arcs.slice();
  let made = 0;
  topo.arcs.forEach((arc, k) => {
    let x = 0, y = 0;
    const abs = arc.map((p) => { x += p[0]; y += p[1]; return [x, y]; }), cuts = [];
    for (let i = 1; i + 1 < abs.length; i++) if (set.has(abs[i][0] * 4194304 + abs[i][1])) cuts.push(i);
    if (!cuts.length) return;
    const ids = [];
    let from = 0;
    for (const c of cuts.concat([abs.length - 1])) {
      const piece = abs.slice(from, c + 1).map((pt, i, l) => (i ? [pt[0] - l[i - 1][0], pt[1] - l[i - 1][1]] : pt));
      if (!ids.length) { arcs[k] = piece; ids.push(k); } else { arcs.push(piece); ids.push(arcs.length - 1); made++; }
      from = c;
    }
    parts.set(k, ids);
  });
  if (!parts.size) return topo;
  const ring = (r) => r.flatMap((a) => { const k = a < 0 ? ~a : a, ids = parts.get(k); return !ids ? [a] : a < 0 ? ids.slice().reverse().map((i) => ~i) : ids; });
  for (const g of topo.objects.p.geometries) {
    if (g.type === "Polygon") g.arcs = g.arcs.map(ring);
    else if (g.type === "MultiPolygon") g.arcs = g.arcs.map((poly) => poly.map(ring));
  }
  topo.arcs = arcs;
  arcsSplit += made;
  return topo;
}
let arcsSplit = 0, twinsMerged = 0, arcsHealed = 0, pointsDropped = 0;
function mergeTwinArcs(topo) {
  const seen = new Map(), to = new Map();
  topo.arcs.forEach((arc, k) => {
    let x = 0, y = 0;
    const pts = arc.map((p) => { x += p[0]; y += p[1]; return x + "," + y; });
    if (pts.length > 3) return;
    const f = pts.join(";"), r = pts.slice().reverse().join(";");
    if (seen.has(f)) to.set(k, seen.get(f));
    else if (seen.has(r)) to.set(k, ~seen.get(r));
    else seen.set(f, k);
  });
  if (!to.size) return topo;
  const ref = (a) => { const k = a < 0 ? ~a : a; if (!to.has(k)) return a; const t = to.get(k); return a < 0 ? ~t : t; };
  for (const g of topo.objects.p.geometries) {
    if (g.type === "Polygon") g.arcs = g.arcs.map((r) => r.map(ref));
    else if (g.type === "MultiPolygon") g.arcs = g.arcs.map((poly) => poly.map((r) => r.map(ref)));
  }
  twinsMerged += to.size;
  return topo;
}
// Needles: closed loops of arcs with land on one side only that enclose next to nothing (under NEEDLE_KM2, and thin), where two
// borders that should be one line run a hair apart (a unit cut along a river against its neighbour's own bank). The page draws a
// state's edge against ownerless land as a border with its band, so each would show as a stray stroke: they are listed in the
// topology (needles) and the page leaves them undrawn.
const NEEDLE_KM2 = 5, NEEDLE_ROUND = 0.05, NEEDLE_ARCS = 60;
let needlesMarked = 0;
function markNeedles(topo) {
  const n = topo.arcs.length, pos = new Uint8Array(n), neg = new Uint8Array(n);
  const walk = (a) => { if (typeof a === "number") { if (a < 0) neg[~a] = 1; else pos[a] = 1; } else if (a) a.forEach(walk); };
  for (const g of topo.objects.p.geometries) walk(g.arcs);
  const t = topo.transform, pts = new Map(), ends = new Map(), parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  for (let k = 0; k < n; k++) {
    if (pos[k] + neg[k] !== 1) continue;
    let x = 0, y = 0;
    const abs = topo.arcs[k].map((p) => { x += p[0]; y += p[1]; return [x, y]; });
    pts.set(k, abs);
    parent.set(k, k);
    for (const e of [abs[0], abs[abs.length - 1]]) { const key = e[0] * 4194304 + e[1]; if (!ends.has(key)) ends.set(key, []); ends.get(key).push(k); }
  }
  for (const l of ends.values()) for (let i = 1; i < l.length; i++) parent.set(find(l[i]), find(l[0]));
  const comps = new Map();
  for (const k of pts.keys()) { const r = find(k); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(k); }
  const out = [];
  for (const arcs of comps.values()) {
    if (arcs.length < 2 || arcs.length > NEEDLE_ARCS) continue;
    const key = (p) => p[0] * 4194304 + p[1], set = new Set(arcs);
    if (arcs.some((k) => { const a = pts.get(k); return [a[0], a[a.length - 1]].some((e) => ends.get(key(e)).filter((j) => set.has(j)).length !== 2) || key(a[0]) === key(a[a.length - 1]); })) continue;
    const ring = [], left = new Set(arcs);
    let cur = arcs[0], line = pts.get(cur);
    left.delete(cur);
    ring.push(...line);
    while (left.size) {
      const end = ring[ring.length - 1], next = [...left].find((j) => { const a = pts.get(j); return key(a[0]) === key(end) || key(a[a.length - 1]) === key(end); });
      if (next === undefined) break;
      const a = pts.get(next);
      ring.push(...(key(a[0]) === key(end) ? a : a.slice().reverse()).slice(1));
      left.delete(next);
    }
    if (left.size || key(ring[0]) !== key(ring[ring.length - 1])) continue;
    const ll = ring.map((p) => [p[0] * t.scale[0] + t.translate[0], p[1] * t.scale[1] + t.translate[1]]), kx = 111.32 * Math.cos((ll[0][1] * Math.PI) / 180);
    let area = 0, per = 0;
    for (let i = 0; i + 1 < ll.length; i++) {
      const ax = ll[i][0] * kx, ay = ll[i][1] * 110.57, bx = ll[i + 1][0] * kx, by = ll[i + 1][1] * 110.57;
      area += ax * by - bx * ay; per += Math.hypot(bx - ax, by - ay);
    }
    area = Math.abs(area) / 2;
    if (area < NEEDLE_KM2 && per > 0 && (4 * Math.PI * area) / (per * per) < NEEDLE_ROUND) out.push(...arcs);
  }
  if (out.length) { topo.needles = out.sort((a, b) => a - b); needlesMarked += out.length; }
  return topo;
}
// pin: the points of this grid that are kept whatever the simplifying would do (a Set of x * 4194304 + y), for the borders of 1
// January 1886 in the files to 1885 (seamPins): a border the two sides of the seam share then has the same points on both, to the
// grid's own step. An arc most of whose points are pinned is not smoothed or generalised either.
let pinsKept = 0;
function topoFor(feats, km, q, smooth = true, pin = null) {
  const raw = splitAtNodes(rawTopo(feats, q), q);
  let leave = null;
  const kx = (WORLD_BOX[2] - WORLD_BOX[0]) / (q - 1), ky = (WORLD_BOX[3] - WORLD_BOX[1]) / (q - 1);
  const pinned = (lon, lat) => pin.has(Math.round((lon - WORLD_BOX[0]) / kx) * 4194304 + Math.round((lat - WORLD_BOX[1]) / ky));
  if (pin && pin.size && smooth) {
    leave = new Uint8Array(raw.arcs.length);
    raw.arcs.forEach((arc, i) => {
      let x = 0, y = 0, n = 0;
      for (const p of arc) { x += p[0]; y += p[1]; if (pin.has(x * 4194304 + y)) n++; }
      if (n >= 2 && 2 * n >= arc.length) leave[i] = 1;
    });
  }
  const topo = smooth ? generalizeTopo(smoothTopo(raw, leave), leave) : raw;
  const pre = simplify.presimplify(topo, simplify.sphericalTriangleArea);
  const kept = new Set();
  const walk = (a) => { if (typeof a === "number") kept.add(a < 0 ? ~a : a); else if (a) a.forEach(walk); };
  pre.objects.p.geometries.forEach((g) => { if (g.properties && g.properties.keep) walk(g.arcs); });
  kept.forEach((i) => pre.arcs[i].forEach((p) => { p[2] = Infinity; }));
  if (leave) for (const arc of pre.arcs) for (const p of arc) if (p[2] !== Infinity && pinned(p[0], p[1])) { p[2] = Infinity; pinsKept++; }
  const done = stripZ(simplify.simplify(pre, weightFor(km)));
  if (!done.transform) done.bbox = WORLD_BOX.slice();
  const quantized = mergeTwinArcs(done.transform ? done : client.quantize(done, q));
  if (nodesReady && NODES.has(q)) { const h = healNodes(quantized, km * km, leave ? (k) => pin.has(k) : null); arcsHealed += h.joined; pointsDropped += h.dropped; }
  return outward(markNeedles(quantized));
}
function outward(topo) {
  const flip = (poly) => {
    if (d3.geoArea(client.feature(topo, { type: "Polygon", arcs: poly })) <= 2 * Math.PI) return poly;
    return poly.map((ring) => ring.slice().reverse().map((i) => ~i));
  };
  for (const g of topo.objects.p.geometries) {
    if (g.type === "Polygon") g.arcs = flip(g.arcs);
    else if (g.type === "MultiPolygon") g.arcs = g.arcs.map(flip);
  }
  return topo;
}
function stripZ(topo) {
  topo.arcs = topo.arcs.map((arc) => {
    const outArc = [];
    for (const p of arc) outArc.push([p[0], p[1]]);
    return outArc;
  });
  return topo;
}

mkdirSync(resolve(out, "eras"), { recursive: true });
const index = [];
for (const s of snapshots) {
  if (s.y >= DATED_FROM) continue;
  const props = [];
  const clean = s.feats.map((f, i) => {
    props.push(f.properties);
    return { type: "Feature", properties: { i }, geometry: f.geometry };
  });
  const hi = topoFor(clean, HI_KM, HI_Q);
  const lo = topoFor(clean, LO_KM, LO_Q);
  const hiFeats = hi.objects.p.geometries;
  const loFeats = lo.objects.p.geometries;
  const rows = props.map((p, i) => {
    if (!p.name) return [-1];
    const geom = client.feature(hi, hiFeats[i]).geometry;
    const label = geom ? labelOf(geom) : null;
    if (label && label[5] > BIG_KM2) {
      const spots = labelSpots(geom, label[5]);
      if (spots.length > 1) label.push(spots);
    }
    const id = catId(p.name);
    const entry = catalogue[id];
    if (!entry.years.includes(s.y)) entry.years.push(s.y);
    entry.wiki.set(s.y, wikiFor(p.name, s.y));
    const people = isPeople(p.name, p.ruler, s.y, label);
    if (people) entry.kind = kindOf(p.name);
    return [id, p.ruler && !people ? catId(p.ruler) : -1, p.part ? catId(p.part) : -1, p.b, people ? kindOf(p.name) : 0, label];
  });
  hiFeats.forEach((g) => { delete g.properties; });
  loFeats.forEach((g) => { delete g.properties; });
  const file = "eras/" + (s.y < 0 ? "bc" + -s.y : s.y) + ".json";
  writeFileSync(resolve(out, file), JSON.stringify({ year: s.y, rows, hi, lo }));
  index.push([s.y, file]);
}

const prov = JSON.parse(readFileSync(provincesPath, "utf8"));
const polysOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const boxOf = (polys) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys) for (const p of poly[0]) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }
  return b;
};
const boxHit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const ringKm2 = (ring) => {
  const lat0 = ring.reduce((t, p) => t + p[1], 0) / ring.length;
  return Math.abs(planar(ring)) * Math.cos((lat0 * Math.PI) / 180) * 111.195 ** 2;
};
const polyKm2 = (poly) => Math.max(0, ringKm2(poly[0]) - poly.slice(1).reduce((t, r) => t + ringKm2(r), 0));
const km2Of = (polys) => polys.reduce((t, p) => t + polyKm2(p), 0);
const ringKm = (ring) => {
  let s = 0;
  for (let i = 1; i < ring.length; i++) {
    const k = Math.cos((((ring[i][1] + ring[i - 1][1]) / 2) * Math.PI) / 180);
    s += Math.hypot((ring[i][0] - ring[i - 1][0]) * k, ring[i][1] - ring[i - 1][1]) * 111.195;
  }
  return s;
};
const rewind = (polys) => polys.map((poly) => poly.map((ring, k) => ((planar(ring) > 0) === (k === 0) ? ring.slice().reverse() : ring)));
const snapAt = (polys, k) => polys.map((poly) => poly.map((ring) => {
  const out = [];
  for (const pt of ring) { const q = [Math.round(pt[0] * k) / k, Math.round(pt[1] * k) / k], l = out[out.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) out.push(q); }
  return out;
})).map((poly) => (poly[0].length >= 4 ? poly.filter((ring) => ring.length >= 4) : [])).filter((poly) => poly.length);
const tryClip = (op, a, ...bs) => {
  for (const k of [0, 1e6, 1e5, 1e4]) {
    try { return k ? op(snapAt(a, k), ...bs.map((b) => snapAt(b, k))) : op(a, ...bs); } catch (e) {}
  }
  return null;
};
const subtract = (polys, clips) => {
  if (!clips.length || !polys.length) return polys;
  try { return rewind(clip.difference(polys, ...clips)); } catch (e) {
    let rest = polys;
    for (const c of clips) { const d = tryClip(clip.difference, rest, c); if (d) rest = d; }
    return rewind(rest);
  }
};
const snapPolys = (polys) => polys.map((poly) => poly.map((ring) => ring.map((q) => [Math.round(q[0] * 1e6) / 1e6, Math.round(q[1] * 1e6) / 1e6])));
let unionDropped = 0, dissolved = 0;
const unionSafe = (polys, adds) => {
  try { return rewind(clip.union(polys, ...adds)); } catch (e) {}
  let acc = polys;
  for (const add of adds) for (const piece of add) {
    try { acc = rewind(clip.union(acc, [piece])); continue; } catch (e) {}
    try { acc = rewind(clip.union(snapPolys(acc), snapPolys([piece]))); continue; } catch (e) {}
    try { acc = acc.concat(rewind(clip.difference([piece], acc))); } catch (e) { unionDropped++; }
  }
  return acc;
};
const overlapsItself = (polys) => {
  if (polys.length < 2) return false;
  const boxes = polys.map((p) => boxOf([p]));
  for (let a = 0; a < polys.length; a++) for (let b = a + 1; b < polys.length; b++) {
    const A = boxes[a], B = boxes[b];
    if (A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1]) continue;
    // Only the box both pieces share can hold their overlap, so each is cut to it first: a mainland's box takes in hundreds of islands.
    const box = [Math.max(A[0], B[0]), Math.max(A[1], B[1]), Math.min(A[2], B[2]), Math.min(A[3], B[3])];
    const pa = clipRect([polys[a]], box), pb = clipRect([polys[b]], box);
    if (!pa.length || !pb.length) continue;
    let inter;
    try { inter = clip.intersection(pa, pb); } catch (e) { return true; }
    if (inter.some((p) => polyKm2(p) > 1)) return true;
  }
  return false;
};
const dissolveMemo = new WeakMap();
const dissolveFeat = (ft) => {
  if (dissolveMemo.has(ft)) return dissolveMemo.get(ft);
  let out = ft;
  const g = ft.geometry;
  if (g && g.type === "MultiPolygon" && overlapsItself(g.coordinates)) {
    const polys = unionSafe([g.coordinates[0]], [g.coordinates.slice(1)]);
    out = { ...ft, geometry: { type: "MultiPolygon", coordinates: polys } };
    dissolved++;
  }
  dissolveMemo.set(ft, out);
  return out;
};
const DISPUTE_KM2 = 10000, DISPUTE_SHARE = 0.1, NEST_SHARE = 0.8, OVERLAP_KM2 = 50, SMALL_OVERLAP_KM2 = 0.01, NEAR_CELLS = 40;
// Two spans that share a year but not a day (Alsace-Lorraine under the Third Republic to 9 May 1871, and under the German
// Empire from 10 May) are not over each other: the map shows them on different days.
const daysApart = (A, B) => {
  if (!A.dayFrom && !A.dayTo && !B.dayFrom && !B.dayTo) return false;
  const from = (s) => (s.dayFrom ? s.dayFrom[1] : dayOf(s.first + "-01-01")), to = (s) => (s.dayTo ? s.dayTo[1] : dayOf(s.last + "-12-31"));
  return to(A) < from(B) || to(B) < from(A);
};
function resolveOverlaps(list, label, onlySmall = false) {
  const order = list.map((s, i) => i).sort((a, b) => list[a].box[0] - list[b].box[0]);
  const edits = [], disputes = [], count = { same: 0, people: 0, ruler: 0, nested: 0, vague: 0, sliver: 0, disputed: 0 };
  const area = new Map(), areaOf = (s) => { if (!area.has(s)) area.set(s, km2Of(s.polys)); return area.get(s); };
  for (let x = 0; x < order.length; x++) {
    const A = list[order[x]];
    if (A.claims) continue;
    for (let y = x + 1; y < order.length; y++) {
      const B = list[order[y]];
      if (B.box[0] > A.box[2]) break;
      if (B.claims || B.last < A.first || A.last < B.first || !boxHit(A.box, B.box) || daysApart(A, B)) continue;
      {
        if (!A.cells) A.cells = cellsOf(A.polys);
        if (!B.cells) B.cells = cellsOf(B.polys);
        const [sm, bg] = A.cells.size <= B.cells.size ? [A, B] : [B, A];
        let shared = 0, near = false;
        for (const i of sm.cells) if (bg.cells.has(i)) { if (++shared > 2) break; }
        if (!shared && sm.cells.size <= NEAR_CELLS) for (const i of sm.cells) if (bg.cells.has(i - 1) || bg.cells.has(i + 1) || bg.cells.has(i - RG) || bg.cells.has(i + RG)) { near = true; break; }
        if (!shared && !near) continue;
        A.near = shared;
      }
      let inter = null;
      try { inter = clip.intersection(A.polys, B.polys); } catch (e) {}
      if (inter && !inter.length && A.near > 2) { try { const again = clip.intersection(snapAt(A.polys, 1e6), snapAt(B.polys, 1e6)); if (again.length) { inter = again; count.retried = (count.retried || 0) + 1; } } catch (e) {} }
      if (!inter && onlySmall) continue;
      if (!inter) {
        const aA0 = areaOf(A), aB0 = areaOf(B), first = Math.max(A.first, B.first), last = Math.min(A.last, B.last);
        const lose = A.name === B.name ? (aA0 <= aB0 ? A : B) : A.people !== B.people ? (A.people ? A : B) : aA0 >= aB0 ? A : B;
        edits.push({ base: lose, first, last, polys: (lose === A ? B : A).polys, add: false });
        count.failed = (count.failed || 0) + 1;
        continue;
      }
      const ia = km2Of(inter);
      if (ia < OVERLAP_KM2) {
        if (ia < SMALL_OVERLAP_KM2) continue;
        const aA = areaOf(A), aB = areaOf(B);
        const lose = A.people !== B.people ? (A.people ? A : B) : aA >= aB ? A : B;
        edits.push({ base: lose, first: Math.max(A.first, B.first), last: Math.min(A.last, B.last), polys: inter, add: false });
        count.small = (count.small || 0) + 1;
        continue;
      }
      if (onlySmall) continue;
      const first = Math.max(A.first, B.first), last = Math.min(A.last, B.last), aA = areaOf(A), aB = areaOf(B);
      let lose = null, kind;
      if (A.name === B.name) { lose = aA <= aB ? A : B; kind = "same"; }
      else if (A.people || B.people) { lose = A.people && B.people ? (aA <= aB ? A : B) : A.people ? A : B; kind = "people"; }
      else if (A.ruler === B.name || B.ruler === A.name) { lose = A.ruler === B.name ? B : A; kind = "ruler"; }
      else if (A.ruler && A.ruler === B.ruler) { lose = aA >= aB ? A : B; kind = "ruler"; }
      else if (ia >= NEST_SHARE * Math.min(aA, aB)) { lose = aA >= aB ? A : B; kind = "nested"; }
      else if ((A.b ?? 3) <= 1 || (B.b ?? 3) <= 1) { lose = (A.b ?? 3) < (B.b ?? 3) ? A : (B.b ?? 3) < (A.b ?? 3) ? B : aA >= aB ? A : B; kind = "vague"; }
      else if (ia >= DISPUTE_KM2 && ia >= DISPUTE_SHARE * Math.min(aA, aB)) kind = "disputed";
      else { lose = aA >= aB ? A : B; kind = "sliver"; }
      count[kind]++;
      if (lose) { edits.push({ base: lose, first, last, polys: inter, add: false }); continue; }
      edits.push({ base: A, first, last, polys: inter, add: false }, { base: B, first, last, polys: inter, add: false });
      disputes.push(withBox({ name: "Disputed land", ruler: "", part: "", people: 0, b: 2, status: 6, claims: [A.name, B.name].sort(), first, last, polys: inter, wiki: "", src: "overlap", noLabel: true }));
    }
  }
  const out = reshape(list, edits, false).concat(disputes);
  console.log(label + ": overlaps between spans resolved, " + Object.entries(count).map(([k, v]) => v + " " + k).join(", ") + "; " + list.length + " spans to " + out.length);
  return out;
}
const RG = 1440, RGK = 4;
const pack = (set) => {
  const a = Int32Array.from(set).sort();
  const has = (i) => { let lo = 0, hi = a.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m] === i) return true; if (a[m] < i) lo = m + 1; else hi = m - 1; } return false; };
  return { a, size: a.length, has, [Symbol.iterator]: () => a[Symbol.iterator]() };
};
const cellsOf = (polys) => {
  const set = new Set();
  for (const poly of polys) {
    const b = boxOf([poly]);
    for (let r = Math.max(0, Math.floor((90 - b[3]) * RGK)); r <= Math.min(RG / 2 - 1, Math.ceil((90 - b[1]) * RGK)); r++) {
      const lat = 90 - (r + 0.5) / RGK, xs = [];
      for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i], c = ring[j];
        if ((a[1] > lat) !== (c[1] > lat)) xs.push(a[0] + ((lat - a[1]) * (c[0] - a[0])) / (c[1] - a[1]));
      }
      xs.sort((x, y) => x - y);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let q = Math.max(0, Math.ceil((xs[k] + 180) * RGK - 0.5)); q <= Math.min(RG - 1, Math.floor((xs[k + 1] + 180) * RGK - 0.5)); q++) set.add(r * RG + q);
      }
    }
  }
  return pack(set);
};
const cellW = (i) => Math.cos(((90 - (Math.floor(i / RG) + 0.5) / RGK) * Math.PI) / 180);
const cellSum = (s) => { let t = 0; for (const i of s) t += cellW(i); return t; };
const dilate = (set) => {
  const out = new Set(set);
  for (const i of set) { const r = Math.floor(i / RG), c = i % RG; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr; if (rr >= 0 && rr < RG / 2) out.add(rr * RG + ((c + dc + RG) % RG)); } }
  return pack(out);
};
const meets = (a, b) => { const [x, y] = a.size < b.size ? [a, b] : [b, a]; for (const i of x) if (y.has(i)) return true; return false; };
function cutOver(polys, box, first, last, cands, opt = {}) {
  const near = opt.cells && opt.cells.size ? dilate(opt.cells) : null;
  const rel = cands.filter((c) => c.last >= first && c.first <= last && boxHit(c.box, box) && (!near || !c.cells || !c.cells.size || meets(near, c.cells)));
  const cuts = new Set([first]);
  rel.forEach((c) => { if (c.first > first) cuts.add(c.first); if (c.last + 1 <= last) cuts.add(c.last + 1); });
  (opt.cuts || []).forEach((y) => { if (y > first && y <= last) cuts.add(y); });
  const bounds = [...cuts].sort((a, b) => a - b);
  const memo = new Map(), res = [];
  bounds.forEach((s, k) => {
    const e = k + 1 < bounds.length ? bounds[k + 1] - 1 : last;
    const act = rel.filter((c) => c.first <= s && s <= c.last);
    const key = act.map((c) => c.uid).join(",") + "|" + (opt.bucket ? opt.bucket(s) : "");
    let r = memo.get(key);
    if (r === undefined) {
      let covered = 0, owner = null, share = null;
      if (opt.cells && opt.cells.size && act.length) {
        share = new Map();
        for (const i of opt.cells) {
          let hit = false;
          for (const c of act) if (c.cells && c.cells.has(i)) { hit = true; share.set(c, (share.get(c) || 0) + cellW(i)); }
          if (hit) covered += cellW(i);
        }
        covered /= opt.cellsW;
        for (const [c, w] of share) if ((opt.anyOwner || w >= 0.5 * opt.cellsW) && (!owner || w > share.get(owner))) owner = c;
        if (opt.same) for (const c of act) if (opt.same(c.name) && (!owner || !opt.same(owner.name) || (share.get(c) || 0) > (share.get(owner) || 0))) owner = c;
      }
      let member = null;
      if (opt.member && act.length) {
        let top = null, best = 0;
        for (const c of act) { const w = share && share.get(c) || 0; if (w > best) { best = w; top = c; } }
        if (top && opt.member(top, best / opt.cellsW, s)) { member = top; owner = null; }
      }
      const d = member ? subtract(polys, act.filter((c) => c !== member).map((c) => c.polys)) : opt.drop && covered >= opt.drop ? (opt.whole && (1 - covered) * opt.whole >= BIG_REST_KM2 ? subtract(polys, act.map((c) => c.polys)).filter(bigPiece) : []) : subtract(polys, act.map((c) => c.polys));
      r = { polys: d, owner, member, text: JSON.stringify(d) + "|" + (owner ? owner.uid : "") + "|" + (member ? member.uid : "") };
      memo.set(key, r);
    }
    const prev = res[res.length - 1];
    if (prev && prev.text === r.text) prev.last = e; else res.push({ first: s, last: e, polys: r.polys, owner: r.owner, member: r.member, text: r.text });
  });
  res.forEach((r) => { delete r.text; });
  return res;
}
const MIN_KM2 = 1500, MIN_WIDTH_KM = 25, OWN_KM2 = 20, OWN_WIDTH_KM = 4, SLIVER_KM2 = 300, SLIVER_WIDTH_KM = 8;
const BIG_REST_KM2 = 20000, PIECE_KM2 = 5000, PIECE_WIDTH_KM = 40;
const bigPiece = (p) => { const a = polyKm2(p); return a >= PIECE_KM2 && (2 * a) / ringKm(p[0]) >= PIECE_WIDTH_KM; };
const ownPiece = (p) => { const a = polyKm2(p); return a >= OWN_KM2 && (2 * a) / ringKm(p[0]) >= OWN_WIDTH_KM; };
const keepRemnant = (polys, whole, maxCovered, wholeWidth = Infinity) => {
  const total = km2Of(polys);
  if (!(whole > 0) || total < whole * (1 - maxCovered)) return [];
  const minA = Math.min(MIN_KM2, 0.3 * whole), minW = Math.min(MIN_WIDTH_KM, 0.6 * wholeWidth);
  return polys.filter((p) => {
    const a = polyKm2(p);
    return a >= whole * 0.6 || (a >= minA && (2 * a) / ringKm(p[0]) >= minW);
  });
};
const widthOf = (polys) => { let a = 0, l = 0; for (const p of polys) { a += polyKm2(p); l += ringKm(p[0]); } return l > 0 ? (2 * a) / l : 0; };
// With `fringe` (a list to fill), the small pieces the cut parts from the rest of a span are kept out of it and pushed
// there as { first, last, polys, from }, for the caller to give to `sm` (a disputed region: see dispute-fringe.mjs).
const fringeOps = { intersect: (a, b) => tryClip(clip.intersection, a, b), subtract: (a, b) => subtract(a, [b]) };
function carve(list, sm, fringe, maxKm2) {
  const next = [];
  for (const r of list) {
    if (r.last < sm.first || r.first > sm.last || !boxHit(r.box, sm.box)) { next.push(r); continue; }
    let hit = [];
    try { hit = clip.intersection(r.polys, sm.polys); } catch (e) {}
    if (!hit.length) { next.push(r); continue; }
    const s = Math.max(r.first, sm.first), e = Math.min(r.last, sm.last);
    if (r.first < s) next.push({ ...r, last: s - 1 });
    let polys;
    if (fringe && !r.people) {
      const cut = cutFringe(r.polys, sm.polys, fringeOps, maxKm2);
      polys = cut.rest;
      if (cut.fringe.length) fringe.push({ first: s, last: e, polys: rewind(cut.fringe), from: r.name });
    } else polys = subtract(r.polys, [sm.polys]);
    if (polys.length) next.push({ ...r, first: s, last: e, polys });
    if (r.last > e) next.push({ ...r, first: e + 1 });
  }
  return next;
}
let uidNext = 0;
const withBox = (s) => ({ ...s, uid: uidNext++, box: boxOf(s.polys), cells: cellsOf(s.polys) });
const cellOpt = (polys, drop) => { const cells = cellsOf(polys); return { cells, cellsW: cellSum(cells), drop }; };

const CLIO_NAME = {
  "Klachuris": "Kalachuris of Ratanpur",
  "Karkhanids": "Kara-Khanids",
  "Nabataeans": "Nabataean Kingdom",
  "Cimmerian Bosporus": "Bosporan Kingdom",
  "Chámpa": "Champa",
  "West Franks": "West Francia",
  "East Franks": "East Francia",
  "Middle Franks": "Middle Francia",
  "Greek City-States": "Greek city-states",
  "Greek Colonies": "Greek colonies",
  "Magadha - Haryanka dynasty": "Magadha",
  "Magadha - Shaishunaga dynasty": "Magadha",
  "Holy Roman Empire Minor States": "Holy Roman Empire",
  "Old Kingdom of Norway": "Kingdom of Norway",
  "Kingdom of Hawaï'i": "Kingdom of Hawaii",
  "Free Orange State": "Orange Free State",
  "Principality of Regensberg": "Principality of Regensburg",
  "People's Republic of Zanzibar": "Sultanate of Zanzibar",
  "Hashemite Arab Federation": "Arab Iraq",
  "Napoleonic Batavia Republic": "Dutch Cape Colony",
  "Livonian Conference": "Livonian Confederation",
  "Kingdom of Monaco": "Principality of Monaco",
  "United States of America": "United States"
};
const CLIO_RENAME = [[1801, 9999, "Kingdom of Great Britain", "United Kingdom"]];
const CLIO_WIKI = {
  "United Kingdom": "United Kingdom of Great Britain and Ireland", "Livonian Confederation": "Livonian Confederation",
  "Sultanate of Zanzibar": "Sultanate of Zanzibar", "Dutch Cape Colony": "Dutch Cape Colony", "Arab Iraq": "Arab Iraq",
  "Kingdom of Pajana": "", "Sultanate of Sambaliung": "", "Holy Roman Empire": "Holy Roman Empire", "Kingdom of Hawaii": "Hawaiian Kingdom",
  "Kalachuris of Ratanpur": "Kalachuris of Ratnapura", "Kara-Khanids": "Kara-Khanid Khanate"
};
const CLIO_DROP = new Set(["Principality of Monaco", "Kingdom of Monaco", "Principality of Liechtenstein", "Republic of San Marino", "Principality of Andorra", "Isle of Man"]);
const CLIO_HEAD = { "(Spanish Empire)": "Kingdom of Spain", "(Portuguese Empire)": "Kingdom of Portugal", "(British Empire)": "Kingdom of Great Britain" };
const CLIO_PART = new Set(["(Holy Roman Empire)", "(Kalmar Union)", "(Delhi Sultanate)", "(Polish-Lithuania Kingdom)"]);
const clioName = (raw, y) => {
  let n = (CLIO_NAME[raw] || raw).replace(/\s*\([^)]*\)/g, "").trim().replace(/ Dynasty$/, " dynasty");
  for (const [a, b, from, to] of CLIO_RENAME) if (n === from && y >= a && y < b) n = to;
  return n;
};
const clioWiki = (name, raw) => {
  if (name in CLIO_WIKI) return CLIO_WIKI[name] || name;
  return raw && !/^[a-z]+\.wikipedia/.test(raw) ? raw : name;
};

const clioRaw = existsSync(clioPath) ? JSON.parse(readFileSync(clioPath, "utf8")).features.filter((f) => f.geometry && f.properties.ToYear >= DATED_FROM && naKeep(f.geometry)) : null;
if (!clioRaw) throw new Error("Cliopatria not found: " + clioPath);
const CLIO_REDATE = [
  ["Roman Empire", 117, 126, [[117, 117]]], ["Roman Empire", 127, 153, [[118, 153]]], ["Parthian Empire", 117, 126, [[117, 117]]], ["Parthian Empire", 127, 153, [[118, 153]]], ["Kingdom of Osroene", 127, 160, [[118, 160]]],
  ["Goryeo", 1227, 1259, [[1227, 1362]]],
  ["Yuan Dynasty", 1363, 1374, [[1363, 1367]]], ["Ming Dynasty", 1375, 1384, [[1368, 1384]]], ["Northern Yuan", 1375, 1401, [[1368, 1401]]],
  ["Warring States Japan", 1588, 1594, [[1588, 1599]]], ["Warring States Japan", 1595, 1599, []], ["Joseon", 1572, 1594, [[1572, 1599]]], ["Joseon", 1595, 1599, []],
  ["Kingdom of Scotland", 1602, 1608, [[1602, 1652], [1660, 1706]]],
  ["Republic of Peru", 1825, 1827, [[1825, 1825]]], ["Republic of Peru", 1828, 1833, [[1826, 1833]]],
  // The Kazakh Khanate is the central-asia table's to the three jüzes of 1718 (tools/central-asia.mjs); Cliopatria keeps drawing it to
  // 1847, and outside that table's land its records left strips along the Ural, the Tobol, and the Irtysh in Russia, such as in 1815
  // (Noah, 5 December 2026: "the kazakh khanate shows up in remnants in 1815"). Its records from 1718 are dropped.
  ["Kazakh Khanate", 1718, 1720, []], ["Kazakh Khanate", 1721, 1737, []], ["Kazakh Khanate", 1738, 1743, []], ["Kazakh Khanate", 1744, 1747, []], ["Kazakh Khanate", 1748, 1751, []], ["Kazakh Khanate", 1752, 1756, []], ["Kazakh Khanate", 1757, 1761, []], ["Kazakh Khanate", 1762, 1762, []], ["Kazakh Khanate", 1763, 1768, []], ["Kazakh Khanate", 1769, 1771, []], ["Kazakh Khanate", 1772, 1782, []], ["Kazakh Khanate", 1783, 1787, []], ["Kazakh Khanate", 1788, 1790, []], ["Kazakh Khanate", 1791, 1795, []], ["Kazakh Khanate", 1796, 1802, []], ["Kazakh Khanate", 1803, 1804, []], ["Kazakh Khanate", 1805, 1808, []], ["Kazakh Khanate", 1809, 1821, []], ["Kazakh Khanate", 1822, 1845, []], ["Kazakh Khanate", 1846, 1847, []]
];
const CLIO_CUT = [["Spanish Empire", 1824, 1852, [-78, -13, -76, -11], 1826]];
const clioRedated = clioRaw.flatMap((f) => {
  const p = f.properties, r = CLIO_REDATE.find(([n, a, b]) => n === p.Name && a === p.FromYear && b === p.ToYear);
  let out = r ? r[3].map(([a, b]) => ({ ...f, properties: { ...p, FromYear: a, ToYear: b } })) : [f];
  for (const [n, a, b, box, from] of CLIO_CUT) {
    if (n !== p.Name || a !== p.FromYear || b !== p.ToYear) continue;
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const kept = polys.filter((poly) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const c of poly[0]) { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return !(cx >= box[0] && cx <= box[2] && cy >= box[1] && cy <= box[3]); });
    if (kept.length === polys.length) { console.log("CLIO_CUT: nothing of " + n + " " + a + " in the box"); continue; }
    out = out.flatMap((g) => g.properties.ToYear < from || g.properties.FromYear >= from
      ? [g.properties.FromYear >= from ? { ...g, geometry: { type: "MultiPolygon", coordinates: kept } } : g]
      : [{ ...g, properties: { ...g.properties, ToYear: from - 1 } }, { ...g, properties: { ...g.properties, FromYear: from }, geometry: { type: "MultiPolygon", coordinates: kept } }]);
  }
  return out;
});
for (const [n, a, b] of CLIO_REDATE) if (!clioRaw.some((f) => f.properties.Name === n && f.properties.FromYear === a && f.properties.ToYear === b)) console.log("CLIO_REDATE: no " + n + " " + a + " to " + b);
const clioRows = clioRedated.map((f) => ({ ...f.properties, geometry: f.geometry }));
clioRaw.length = 0;
const clioHeadAt = (group, y) => {
  if (CLIO_PART.has(group)) return null;
  if (CLIO_HEAD[group]) return CLIO_HEAD[group];
  const n = group.slice(1, -1);
  return clioRows.some((r) => r.Name === n && r.FromYear <= y && y <= r.ToYear) ? n : null;
};
const vassalOf = new Map();
for (const r of clioRows) {
  const m = /^\(Vassalage of (.+) to (.+)\)$/.exec(r.Name);
  if (m) { if (!vassalOf.has(m[1])) vassalOf.set(m[1], []); vassalOf.get(m[1]).push([r.FromYear, r.ToYear, m[2]]); }
}
const clioSpans = [];
{
  const byKey = new Map();
  for (const r of clioRows) {
    if (r.Name.startsWith("(") || CLIO_DROP.has(r.Name)) continue;
    const mid = Math.floor((Math.max(r.FromYear, DATED_FROM) + r.ToYear) / 2);
    let ruler = "", part = "";
    for (const g of String(r.MemberOf || "").split(/[;,]/).map((x) => x.trim()).filter(Boolean)) {
      const head = clioHeadAt(g, mid);
      if (head && head !== r.Name) { if (!ruler) ruler = head; }
      else if (CLIO_PART.has(g) && g.slice(1, -1) !== r.Name && !part) part = clioName(g.slice(1, -1), mid);
    }
    for (const [a, b, y] of vassalOf.get(r.Name) || []) if (a <= mid && mid <= b) ruler = y;
    const geoKey = JSON.stringify(r.geometry.coordinates);
    const bounds = [r.FromYear, ...CLIO_RENAME.filter(([a, , from]) => from === r.Name && a > r.FromYear && a <= r.ToYear).map(([a]) => a)];
    bounds.forEach((a, k) => {
      const b = k + 1 < bounds.length ? bounds[k + 1] - 1 : r.ToYear;
      const name = clioName(r.Name, a);
      const span = { name, ruler: ruler ? clioName(ruler, a) : "", part: part && part !== name ? part : "", people: 0, b: 2, status: ruler ? 5 : 0, first: a, last: b, polys: rewind(polysOf(r.geometry)), wiki: clioWiki(name, r.Wikipedia), src: "clio", nameSrc: name !== r.Name.replace(/\s*\([^)]*\)/g, "").trim().replace(/ Dynasty$/, " dynasty") ? "editors" : undefined, geoKey };
      const key = name + "|" + span.ruler + "|" + span.part;
      const prev = byKey.get(key);
      if (prev && prev.last + 1 === a && prev.geoKey === geoKey) { prev.last = b; return; }
      byKey.set(key, span);
      clioSpans.push(span);
    });
  }
  clioSpans.forEach((s) => { delete s.geoKey; });
}
clioRows.length = 0;

const WELLINGTON = [174.78, -41.29], BUENOS_AIRES = [-58.38, -34.6], WASHINGTON = [-77.04, 38.9];
const LONDON = [-0.12, 51.5], LISBON = [-9.14, 38.72], COPENHAGEN = [12.57, 55.68], BERGEN = [5.32, 60.39], OSLO = [10.75, 59.91];
const TOKYO = [139.7, 35.7], BERLIN = [13.4, 52.52], TURIN = [7.68, 45.07], PARIS = [2.35, 48.86], ISTANBUL = [28.98, 41.01];
const UMBRELLA = /confederation|holy roman empire|\bunion\b|confederacy|\bleague\b|haudenosaunee/i, UMBRELLA_YEARS = 15, TWIN_YEARS = 60;
const HB_STALE = { "Hanover": 1866, "Electoral Hesse": 1866, "Nassau": 1866, "Holstein": 1864, "Schleswig": 1864, "Sui Empire": 618, "Tang Empire": 907, "Nanyue": -111, "Minyue": -111, "Maurya Empire": -232, "Koguryo": 668, "Huari Empire": 1000, "Tiahuanaco Empire": 1100, "Seleucid Kingdom": -141, "Sasanian Empire": 651, "Sasanian dependencies": 628, "Kingdom of Lysimachus": -281, "Khazaria": 979, "Armenia": 1064, "Avar Khaganate": 805, "New Amsterdam": 1664, "Dutch Brazil": 1654, "Dutch Formosa": 1662, "Post-Ming Warlords": 1681, "Guanches": 1496, "Greece": 1831 };
const SICILY = ["Trapani", "Palermo", "Messina", "Agrigento", "Caltanissetta", "Enna", "Catania", "Ragusa", "Siracusa"];
const SARDINIA = ["Sassari", "Nuoro", "Olbia-Tempio", "Oristrano", "Medio Campidano", "Cagliari", "Ogliastra", "Carbonia-Iglesias"];
const PO_VALLEY = { c: "ITA", box: [[6.6, 44.1, 13.9, 46.7]], not: SICILY.concat(SARDINIA) };
const PENINSULA = { c: "ITA", box: [[9.6, 37.9, 18.6, 44.1]], not: SICILY.concat(SARDINIA) };
const MAINLAND_GREECE = { c: "GRC", n: ["Attiki", "Peloponnisos", "Stereá Elláda", "Dytiki Ellada", "Thessalia", "Ipeiros", "Kentriki Makedonia", "Dytiki Makedonia", "Anatoliki Makedonia kai Thraki", "Ionioi Nisoi"] };
const HONGSHAN = [{ c: "CHN", n: ["Liaoning"], box: [[118, 40, 122.3, 43.5]] }, { c: "CHN", n: ["Inner Mongol"], box: [[116.5, 41, 121, 44.5]] }, { c: "CHN", n: ["Hebei"], box: [[116, 40.3, 119.5, 42.6]] }];
const GANSU_QINGHAI = [{ c: "CHN", n: ["Gansu"], box: [[100, 33, 108, 38]] }, { c: "CHN", n: ["Qinghai"], box: [[100, 35, 103.2, 37.5]] }, { c: "CHN", n: ["Ningxia"] }];
const CHENGDU = [{ c: "CHN", n: ["Sichuan"], box: [[102.8, 29.5, 105, 31.6]] }];
const MIDDLE_YANGTZE = [{ c: "CHN", n: ["Hubei"] }, { c: "CHN", n: ["Hunan"], box: [[108.5, 27.8, 114.3, 30.2]] }];
const LOWER_YANGTZE = [{ c: "CHN", n: ["Zhejiang"], box: [[118, 29.2, 123, 31.5]] }, { c: "CHN", n: ["Shanghai"] }, { c: "CHN", n: ["Jiangsu"], box: [[118, 30.5, 122, 32.4]] }];
const CONGO_FOREST = [{ c: "COD", n: ["Équateur", "Bandundu", "Kinshasa City", "Bas-Congo", "Orientale", "Kasaï-Occidental", "Kasaï-Oriental", "Maniema", "Nord-Kivu", "Sud-Kivu"] }, { c: "COG" }, { c: "GAB" }, { c: "GNQ" },
  { c: "CAF", n: ["Lobaye", "Sangha-Mbaéré", "Mambéré-Kadéï", "Ombella-M'Poko", "Bangui", "Basse-Kotto", "Mbomou", "Haut-Mbomou"] }, { c: "CMR", n: ["Sud", "Est", "Centre", "Littoral", "Sud-Ouest"] }];
const GREAT_LAKES = [{ c: "UGA" }, { c: "RWA" }, { c: "BDI" }];
const UMM_AN_NAR = [{ c: "ARE" }, { c: "OMN", n: ["Al Batnah North", "Al Batnah South", "Al Buraymi", "Al Dhahira", "Ad Dakhliyah", "Muscat", "Ash Sharqiyah North", "Ash Sharqiyah South", "Musandam"] }];
const SCOTLAND = [{ c: "GBR", box: [[-8, 55.4, -0.5, 61]] }];
const IRELAND = [{ c: "IRL" }, { c: "GBR", box: [[-8.2, 54, -5.4, 55.4]] }];
const JAPAN = [{ c: "JPN", not: ["Hokkaidō", "Aomori", "Iwate", "Akita", "Okinawa"] }];
const EARLY = [
  ["Los Millares culture", -3200, -2301, "Los Millares", [{ c: "ESP", n: ["Almería", "Granada", "Murcia"] }]],
  ["El Argar culture", -2200, -1551, "El Argar", [{ c: "ESP", n: ["Almería", "Murcia", "Granada", "Jaén", "Alicante"] }], { over: 1 }],
  ["Funnelbeaker culture", -3400, -2801, "Funnelbeaker culture", [{ c: "DNK" }, { c: "DEU", n: ["Schleswig-Holstein", "Mecklenburg-Vorpommern", "Niedersachsen", "Hamburg", "Bremen", "Brandenburg", "Sachsen-Anhalt", "Berlin"] },
    { c: "NLD", n: ["Groningen", "Drenthe", "Friesland", "Overijssel"] }, { c: "POL", n: ["West Pomeranian", "Pomeranian", "Kuyavian-Pomeranian", "Greater Poland", "Lubusz"] },
    { c: "SWE", n: ["Skåne", "Blekinge", "Halland", "Kalmar", "Kronoberg", "Västra Götaland", "Östergötland", "Jönköping"] }]],
  ["Baden culture", -3400, -2801, "Baden culture", [{ c: "HUN" }, { c: "SVK" }, { c: "CZE", n: ["Jihomoravský", "Zlínský", "Olomoucký", "Moravskoslezský"] }, { c: "AUT", n: ["Niederösterreich", "Burgenland", "Wien"] },
    { c: "SRB", n: ["Severno-Backi", "Zapadno-Backi", "Južno-Backi", "Srednje-Banatski", "Severno-Banatski", "Južno-Banatski", "Sremski", "Grad Beograd"] }, { c: "HRV", n: ["Osjecko-Baranjska", "Vukovarsko-Srijemska"] }]],
  ["Cucuteni–Trypillia culture", -3400, -3001, "Cucuteni–Trypillia culture", [{ c: "MDA" }, { c: "ROU", n: ["Botosani", "Iasi", "Vaslui", "Suceava", "Neamt", "Bacau", "Galati", "Vrancea"] },
    { c: "UKR", n: ["Chernivtsi", "Vinnytsya", "Cherkasy", "Kirovohrad", "Kiev", "Kiev City", "Khmel'nyts'kyy", "Ternopil'", "Ivano-Frankivs'k"] }]],
  ["Ezero culture", -3300, -2701, "Ezero culture", [{ c: "BGR" }]],
  ["Vučedol culture", -3000, -2201, "Vučedol culture", [{ c: "HRV", n: ["Osjecko-Baranjska", "Vukovarsko-Srijemska", "Brodsko-Posavska", "Viroviticko-Podravska"] },
    { c: "SRB", n: ["Severno-Backi", "Zapadno-Backi", "Južno-Backi", "Sremski"] }, { c: "BIH", n: ["Posavina", "Bijeljina", "Brčko Distrikt"] }, { c: "HUN", n: ["Baranya", "Somogy", "Tolna", "Zala", "Vas"] }]],
  ["Corded Ware culture", -2800, -2301, "Corded Ware culture", [{ c: "DEU" }, { c: "POL" }, { c: "CZE" }, { c: "DNK" }, { c: "NLD", box: [[3, 50.7, 7.3, 53.7]] }, { c: "CHE" }, { c: "LTU" }, { c: "LVA" }, { c: "EST" }, { c: "BLR" },
    { c: "UKR", n: ["Volyn", "Rivne", "L'viv", "Ternopil'", "Ivano-Frankivs'k", "Zhytomyr", "Kiev", "Kiev City", "Khmel'nyts'kyy"] }, { c: "AUT", n: ["Niederösterreich", "Oberösterreich"] },
    { c: "SWE", n: ["Skåne", "Blekinge", "Halland", "Kalmar", "Kronoberg", "Västra Götaland", "Östergötland", "Jönköping", "Södermanland", "Stockholm", "Uppsala", "Västmanland", "Orebro"] },
    { c: "NOR", n: ["Østfold", "Vestfold", "Akershus", "Oslo"] }]],
  ["Bell Beaker culture", -2800, -1801, "Bell Beaker culture", [{ c: "FRA", box: [[-5.5, 41, 10, 51.5]] }, { c: "GBR" }, { c: "IRL" }, { c: "PRT", box: [[-10, 36.8, -6, 42.2]] }, { c: "ESP", box: [[-10, 35.9, 4.5, 43.9]] }, { c: "NLD", box: [[3, 50.7, 7.3, 53.7]] }, { c: "BEL" }]],
  ["Únětice culture", -2300, -1601, "Únětice culture", [{ c: "CZE" }, { c: "DEU", n: ["Sachsen", "Sachsen-Anhalt", "Thüringen"] }, { c: "POL", n: ["Lower Silesian", "Opole", "Silesian", "Greater Poland"] },
    { c: "AUT", n: ["Niederösterreich"] }, { c: "SVK", n: ["Bratislavský", "Trnavský", "Nitriansky"] }], { over: 1 }],
  ["Early Helladic Greece", -3200, -2001, "Helladic chronology", [MAINLAND_GREECE]],
  ["Cycladic culture", -3200, -2001, "Cycladic culture", [{ c: "GRC", n: ["Notio Aigaio"] }]],
  ["Middle Helladic Greece", -2000, -1751, "Helladic chronology", [MAINLAND_GREECE]],
  ["Remedello culture", -3400, -2401, "Remedello culture", [PO_VALLEY]],
  ["Polada culture", -2200, -1701, "Polada culture", [PO_VALLEY]],
  ["Terramare culture", -1700, -1151, "Terramare culture", [PO_VALLEY], { over: 1 }],
  ["Apennine culture", -1700, -1151, "Apennine culture", [PENINSULA], { over: 1 }],
  ["Castelluccio culture", -2200, -1451, "Castelluccio culture", [{ c: "ITA", n: SICILY }]],
  ["Nuragic civilization", -1800, -239, "Nuragic civilization", [{ c: "ITA", n: SARDINIA }]],
  ["Villanovan culture", -900, -701, "Villanovan culture", [{ c: "ITA", n: ["Firenze", "Siena", "Arezzo", "Pisa", "Livorno", "Grosseto", "Lucca", "Pistoia", "Prato", "Massa-Carrara", "Viterbo", "Roma", "Bologna", "Perugia", "Terni"] }], { over: 1 }],
  ["Italic peoples", -1150, -401, "Italic peoples", [PENINSULA], { over: 1 }],
  ["Sicels", -1270, -401, "Sicels", [{ c: "ITA", n: SICILY }]],
  ["Wessex culture", -2000, -1401, "Wessex culture", [{ c: "GBR", box: [[-5.8, 50, 1.8, 51.9]] }], { over: 1 }],
  ["British and Irish Bronze Age", -1800, -1301, "Bronze Age Britain", [{ c: "GBR" }, { c: "IRL" }], { over: 1 }],
  ["Atlantic Bronze Age", -1300, -701, "Atlantic Bronze Age", [{ c: "GBR" }, { c: "IRL" }, { c: "FRA", n: ["Finistère", "Côtes-d'Armor", "Morbihan", "Ille-et-Vilaine", "Manche", "Loire-Atlantique"] }, { c: "PRT", box: [[-10, 36.8, -6, 42.2]] }], { over: 1 }],
  ["Celtic Britons", -700, 83, "Celtic Britons", [{ c: "GBR", box: [[-6, 49.8, 1.8, 55.9]] }], { over: 1 }],
  ["Maykop culture", -3400, -3001, "Maykop culture", [{ c: "RUS", n: ["Adygey", "Karachay-Cherkess", "Kabardin-Balkar"] }, { c: "RUS", n: ["Krasnodar"], box: [[38, 43.5, 41.5, 45.5]] }, { c: "RUS", n: ["Stavropol'"], box: [[41, 43.5, 45, 45.5]] }]],
  ["Kura–Araxes culture", -3400, -2001, "Kura–Araxes culture", [{ c: "ARM" }, { c: "GEO" }, { c: "AZE" }, { c: "TUR", n: ["Ardahan", "Artvin", "Kars", "Iğdir", "Agri", "Erzurum", "Van", "Bayburt", "Erzincan", "Gümüshane"] },
    { c: "IRN", n: ["West Azarbaijan", "East Azarbaijan", "Ardebil", "Zanjan"] }, { c: "RUS", n: ["Dagestan", "Chechnya", "Ingush", "North Ossetia"] }]],
  ["Trialeti culture", -2000, -1501, "Trialeti culture", [{ c: "GEO", n: ["Kvemo Kartli", "Shida Kartli", "Samtskhe-Javakheti", "Tbilisi", "Mtskheta-Mtianeti", "Kakheti"] }, { c: "ARM", n: ["Lori", "Shirak", "Tavush"] }]],
  ["Colchian culture", -1700, -601, "Colchian culture", [{ c: "GEO", n: ["Abkhazia", "Samegrelo-Zemo Svaneti", "Imereti", "Guria", "Ajaria", "Racha-Lechkhumi-Kvemo Svaneti"] }]],
  ["Jiroft culture", -3000, -2201, "Jiroft culture", [{ c: "IRN", n: ["Kerman"] }]],
  ["Helmand culture", -3200, -1801, "Helmand culture", [{ c: "AFG", n: ["Nimroz", "Hilmand", "Kandahar", "Farah"] }, { c: "IRN", n: ["Sistan and Baluchestan"], box: [[59.5, 29.5, 62, 32]] }]],
  ["Umm an-Nar culture", -2600, -2001, "Umm an-Nar culture", UMM_AN_NAR, { over: 1 }],
  ["Wadi Suq culture", -2000, -1601, "Wadi Suq culture", UMM_AN_NAR, { over: 1 }],
  ["Dawenkou culture", -3400, -2601, "Dawenkou culture", [{ c: "CHN", n: ["Shandong"] }, { c: "CHN", n: ["Jiangsu"], box: [[116, 32.4, 121, 35.2]] }]],
  ["Yangshao culture", -3400, -3001, "Yangshao culture", [{ c: "CHN", n: ["Henan"] }, { c: "CHN", n: ["Shaanxi"], box: [[105.5, 33.5, 111.3, 36.5]] }, { c: "CHN", n: ["Shanxi"], box: [[110, 34.5, 114.5, 38]] }]],
  ["Longshan culture", -3000, -1901, "Longshan culture", [{ c: "CHN", n: ["Henan", "Shandong", "Hebei", "Beijing", "Tianjin"] }, { c: "CHN", n: ["Shanxi"], box: [[110, 34.5, 114.5, 39]] }, { c: "CHN", n: ["Shaanxi"], box: [[105.5, 33.5, 111.3, 38]] }], { over: 1 }],
  ["Hongshan culture", -3400, -2901, "Hongshan culture", HONGSHAN],
  ["Lower Xiajiadian culture", -2200, -1601, "Lower Xiajiadian culture", HONGSHAN, { over: 1 }],
  ["Upper Xiajiadian culture", -1000, -601, "Upper Xiajiadian culture", HONGSHAN, { over: 1 }],
  ["Songze culture", -3400, -3301, "Songze culture", LOWER_YANGTZE],
  ["Liangzhu culture", -3300, -2301, "Liangzhu culture", LOWER_YANGTZE],
  ["Qujialing culture", -3400, -2501, "Qujialing culture", MIDDLE_YANGTZE],
  ["Shijiahe culture", -2500, -2001, "Shijiahe culture", MIDDLE_YANGTZE, { over: 1 }],
  ["Majiayao culture", -3300, -2001, "Majiayao culture", GANSU_QINGHAI, { over: 1 }],
  ["Qijia culture", -2000, -1601, "Qijia culture", GANSU_QINGHAI, { over: 1 }],
  ["Baodun culture", -2700, -1701, "Baodun culture", CHENGDU, { over: 1 }],
  ["Sanxingdui culture", -1700, -1151, "Sanxingdui", CHENGDU, { over: 1 }],
  ["Jeulmun pottery culture", -3400, -1501, "Jeulmun pottery period", [{ c: "KOR" }, { c: "PRK" }]],
  ["Hoabinhian hunter-gatherers", -3400, -1501, "Hoabinhian", [{ c: "VNM" }, { c: "LAO" }, { c: "THA" }, { c: "KHM" }, { c: "MMR" }, { c: "MYS", box: [[99.5, 1, 104.5, 6.8]] }]],
  ["Island Southeast Asian hunter-gatherers", -3400, -1501, "Prehistory of Indonesia", [{ c: "IDN", box: [[94, -11, 125, 6]] }, { c: "MYS", box: [[109, 0.8, 119.5, 7.5]] }, { c: "BRN" }, { c: "PHL" }]],
  ["Ochre Coloured Pottery culture", -2000, -1501, "Ochre Coloured Pottery culture", [{ c: "IND", n: ["Haryana", "Delhi", "Uttarakhand"] }, { c: "IND", n: ["Uttar Pradesh"], box: [[77, 25, 80.5, 30.5]] }]],
  ["Central African forest foragers", -3400, -1001, "African Pygmies", CONGO_FOREST, { over: 1 }],
  ["Great Lakes hunter-gatherers", -3400, -501, "Great Lakes region (Africa)", GREAT_LAKES, { over: 1 }],
  ["Bantu-speaking farmers", -1000, 476, "Bantu expansion", CONGO_FOREST, { over: 1 }],
  ["Urewe culture", -500, 476, "Urewe", GREAT_LAKES.concat([{ c: "TZA", n: ["Kagera", "Mwanza", "Geita", "Mara", "Kigoma"] }, { c: "KEN", n: ["Nyanza", "Western"] }]), { over: 1 }],
  ["Savanna Pastoral Neolithic", -3000, 476, "Savanna Pastoral Neolithic", [{ c: "KEN", n: ["Rift Valley", "Central", "Nairobi"] }, { c: "TZA", n: ["Arusha", "Manyara", "Kilimanjaro"] }], { over: 1 }],
  ["Cushitic-speaking pastoralists", -1750, 476, "Cushitic peoples", [{ c: "SOM" }, { c: "DJI" }, { c: "KEN", n: ["North-Eastern"] }, { c: "ETH", n: ["Somali"] }], { over: 1 }],
  ["Kintampo complex", -2500, -1401, "Kintampo complex", [{ c: "GHA", n: ["Brong Ahafo", "Ashanti", "Northern", "Eastern", "Volta"] }], { over: 1 }],
  ["West African hunter-gatherers", -3400, -1751, "Prehistoric West Africa", [{ c: "GIN" }, { c: "SLE" }, { c: "LBR" }, { c: "CIV" }, { c: "GHA" }, { c: "TGO" }, { c: "BEN" }, { c: "NGA", box: [[2.5, 4, 15, 11]] }, { c: "SEN" }, { c: "GMB" }, { c: "GNB" },
    { c: "CMR", n: ["Nord-Ouest", "Ouest", "Adamaoua"] }], { over: 1 }],
  ["Nok culture", -1000, 49, "Nok culture", [{ c: "NGA", n: ["Kaduna", "Plateau", "Nassarawa", "Federal Capital Territory", "Niger", "Kogi"] }], { over: 1 }],
  ["Dʿmt", -980, -401, "Dʿmt", [{ c: "ERI", n: ["Debub", "Maekel", "Anseba", "Semenawi Keyih Bahri"] }, { c: "ETH", n: ["Tigray"] }], { over: 1, state: 1 }],
  ["Caledonians", 84, 299, "Caledonians", SCOTLAND, { over: 1 }],
  ["Picts", 300, 475, "Picts", SCOTLAND, { over: 1 }],
  ["Iron Age Ireland", -700, -1, "Prehistoric Ireland", IRELAND, { over: 1 }],
  ["Gaelic Ireland", 1, 475, "Gaelic Ireland", IRELAND, { over: 1 }],
  ["Wielbark culture", 1, 375, "Wielbark culture", [{ c: "POL", n: ["Pomeranian", "Kuyavian-Pomeranian", "Warmian-Masurian", "Podlachian"] }]],
  ["Przeworsk culture", 1, 450, "Przeworsk culture", [{ c: "POL", n: ["Greater Poland", "Lower Silesian", "Opole", "Silesian", "Lesser Poland", "Świętokrzyskie", "Łódź", "Masovian", "Lublin", "Subcarpathian"] }]],
  ["Zarubintsy culture", 1, 199, "Zarubintsy culture", [{ c: "UKR", n: ["Kiev", "Kiev City", "Chernihiv", "Zhytomyr", "Cherkasy"] }, { c: "BLR", n: ["Gomel", "Brest"] }]],
  ["Chernyakhov culture", 200, 375, "Chernyakhov culture", [{ c: "UKR", n: ["Vinnytsya", "Khmel'nyts'kyy", "Ternopil'", "Chernivtsi", "Ivano-Frankivs'k", "Kirovohrad", "Cherkasy", "Mykolayiv", "Odessa", "Kiev", "Kiev City", "Poltava", "Dnipropetrovs'k"] },
    { c: "MDA" }, { c: "ROU", n: ["Botosani", "Iasi", "Vaslui", "Suceava", "Neamt", "Bacau", "Galati", "Vrancea", "Buzau", "Braila"] }]],
  ["Germanic peoples", 1, 475, "Germanic peoples", [{ c: "DEU" }, { c: "NLD", box: [[4.5, 52.2, 7.3, 53.7]] }, { c: "DNK" }, { c: "POL", n: ["West Pomeranian", "Lubusz"] }, { c: "CZE" }, { c: "AUT", n: ["Niederösterreich"] }, { c: "SVK", n: ["Bratislavský", "Trnavský", "Nitriansky"] }]],
  ["Balts", 150, 475, "Balts", [{ c: "LTU" }, { c: "LVA" }, { c: "RUS", n: ["Kaliningrad"] }, { c: "BLR", n: ["Vitebsk", "Grodno", "Minsk", "City of Minsk"] }]],
  ["Huns", 454, 475, "Huns", [{ c: "UKR", n: ["Odessa", "Mykolayiv", "Kherson", "Zaporizhzhya", "Donets'k", "Luhans'k", "Dnipropetrovs'k"] }, { c: "RUS", n: ["Rostov", "Volgograd", "Kalmyk", "Astrakhan'", "Stavropol'"] }]],
  ["Kiev culture", 200, 475, "Kiev culture", [{ c: "UKR", n: ["Chernihiv", "Sumy"] }, { c: "BLR", n: ["Gomel", "Mogilev"] }, { c: "RUS", n: ["Bryansk", "Kursk"] }]],
  ["Kofun culture", 250, 449, "Kofun period", JAPAN],
  ["Bantu-speaking farmers", 200, 476, "Bantu expansion", [{ c: "ZMB" }, { c: "MWI" }, { c: "MOZ" }, { c: "ZWE" }, { c: "TZA" }, { c: "AGO", box: [[11, -13, 24.2, -4]] }, { c: "KEN", n: ["Coast"] }], { over: 1 }],
  ["Garamantes", -500, 475, "Garamantes", [{ c: "LBY", n: ["Murzuq", "Wadi al Hayaa", "Sabha", "Ghat", "Ash Shati'"] }], { over: 1, state: 1 }]
];
const PEOPLE_CARRY = [
  ["Saharan pastoral nomads", -3400, -2501], ["Papuan neolithic farmers", -3400, -1751], ["Papuan neolithic farmers", -361, 476], ["Austronesians", -361, 476],
  ["Austro-Asiatic rice cultures", -361, 476], ["Tai-Kadai peoples", -150, 476], ["Yayoi culture", -361, 249], ["Germanic tribes", -361, 475], ["Proto-Tibetan cultures", -361, 476],
  ["Donghu tribes", -361, -207], ["Iron Age megalith cultures", -450, -292], ["Arabian pastoral nomads", -600, 476], ["Berbers", -600, 476], ["Ethiopian highland farmers", -311, 49],
  ["Celts", -50, 49], ["Iranian pastoralists", -600, -451], ["Korean peoples", -600, -451], ["Hallstatt culture", -361, -51], ["Proto-Thai cultures", -361, -251], ["Sarmates", 50, 375]
];
const EXTEND = [["Kingdom of Judah", -700, -640, "Neo-Assyrian Empire"], ["Kingdom of Judah", -639, -587, ""], ["Gepids", 426, 453, "Huns"], ["Gepids", 454, 475, "", "Kingdom of the Gepids"]];
const REGIMES = {
  france: { from: 1200, names: ["France", "Kingdom of France", "French First Republic", "French Directory", "French Consulate", "First French Empire", "Bourbon Kingdom of France", "French Second Republic", "Second French Empire", "French Third Republic", "French Republic", "French Empire"], rulers: ["New France", "First French colonial empire"], eras: [[1791, "Kingdom of France"], [1795, "French First Republic"], [1799, "French Directory"], [1804, "French Consulate"], [1814, "First French Empire"], [1847, "Bourbon Kingdom of France"], [1852, "French Second Republic"], [1870, "Second French Empire"], [9999, "French Third Republic"]] },
  britain: { from: 1200, names: ["England", "Kingdom of England", "Commonwealth of England", "Great Britain", "Kingdom of Great Britain", "United Kingdom", "United Kingdom of Great Britain and Ireland"], rulers: ["UK", "GB", "British Colonial Empire", "British Empire", "British Cape Colony", "English Colonial Empire"], eras: [[1648, "Kingdom of England"], [1659, "Commonwealth of England"], [1706, "Kingdom of England"], [1800, "Kingdom of Great Britain"], [9999, "United Kingdom"]] },
  netherlands: { from: 1581, names: ["Dutch Republic", "United Provinces", "Batavian Republic", "Kingdom of Holland", "Sovereign Principality of the United Netherlands", "United Kingdom of Netherlands", "United Kingdom of the Netherlands", "Netherlands"], rulers: ["Netherlands Antilles", "Dutch Cape Colony"], eras: [[1794, "Dutch Republic"], [1805, "Batavian Republic"], [1809, "Kingdom of Holland"], [1813, "First French Empire"], [1814, "Sovereign Principality of the United Netherlands"], [9999, "Netherlands"]] },
  spain: { from: 1516, names: ["Spain", "Kingdom of Spain", "First Spanish Republic"], rulers: ["Spanish Empire", "Spanish Habsburg", "Habsburg Spain"], eras: [[1872, "Kingdom of Spain"], [1874, "First Spanish Republic"], [9999, "Kingdom of Spain"]] },
  portugal: { from: 1200, names: ["Portugal", "Kingdom of Portugal"], rulers: [], eras: [[9999, "Kingdom of Portugal"]] },
  austria: { from: 1487, names: ["Habsburg Monarchy", "Austrian Empire", "Austria-Hungary", "Austro-Hungarian Empire"], rulers: [], eras: [[1803, "Habsburg Monarchy"], [1867, "Austrian Empire"], [9999, "Austria-Hungary"]] },
  denmark: { from: 1468, names: ["Denmark-Norway", "Kingdom of Denmark", "Denmark"], rulers: [], eras: [[1813, "Denmark-Norway"], [9999, "Kingdom of Denmark"]] },
  russia: { from: 1400, names: ["Grand Principality of Moscow", "Grand Duchy of Moscow", "Tsardom of Muscovy", "Tsardom of Russia", "Russian Empire"], rulers: ["Russia"], eras: [[1546, "Grand Principality of Moscow"], [1720, "Tsardom of Russia"], [9999, "Russian Empire"]] },
  sweden: { from: 1612, names: ["Swedish Empire", "Kingdom of Sweden"], rulers: [], eras: [[1720, "Swedish Empire"], [1814, "Kingdom of Sweden"], [9999, "United Kingdoms of Sweden and Norway"]] }
};
const REGIME_WIKI = { "United Kingdom": "United Kingdom of Great Britain and Ireland", "Kingdom of Denmark": "Denmark", "Netherlands": "Netherlands" };
const EUROPE = [-12, 35, 32, 72], AMERICAS = [-170, -60, -30, 75], NEW_ENGLAND = [-90, 24, -60, 50], INDIA = [60, 0, 100, 36], GUIANA = [-62, 0, -50, 10], CARIBBEAN = [-90, 9, -59, 24];
// Zanzibar under Oman's rulers of the day: the Yarubids to 1743, Oman's imams to 1791, the Sultanate of Muscat and Oman to the split of 1856.
const omani = (src, from, opts = {}) => [[src, "Zanzibar", from, 1743, { ...opts, ruler: "Yarubid dynasty" }], [src, "Zanzibar", 1744, 1791, { ...opts, ruler: "Oman" }], [src, "Zanzibar", 1792, 1855, { ...opts, ruler: "Sultanate of Muscat and Oman" }]];
// The mouth of the Pearl River before 1886 (Noah, 6 December 2026; LEDGER "1557–2026 | the Pearl River's mouth"): historical-basemaps
// draws Macau and Hong Kong as blots many times their size, under their empires' umbrellas, which left Lantau, Lamma, and bits
// of Sai Kung and of the coast north of Macau British or Portuguese (Spanish from 1582 to 1639). What is left of the blots beside
// SMALL's Hong Kong and Macau is China's, under the name the land around Canton has in each year.
const PEARL = [113.2, 21.8, 114.7, 22.9];
const pearl = (src, opts = {}) => [["Ming dynasty", 1400, 1644], ["Southern Ming", 1645, 1652], ["Qing dynasty", 1653, 1672], ["Three Feudatories", 1673, 1681], ["Qing dynasty", 1682, 1885]].map(([to, a, b]) => [src, to, a, b, { box: PEARL, ruler: "", wiki: to === "Three Feudatories" ? "Revolt of the Three Feudatories" : to, ...opts }]);
const NAME_FIX = [
  ...pearl("Portuguese Colonies"), ...pearl("Spanish Empire"), ...pearl("British Colonial Empire"), ...pearl("Hong Kong", { notSmall: 1 }), ...pearl("Macau", { notSmall: 1 }),
  // Africa, 1500 to 1885 (the audit of 23 November 2026, "claude/chronia-africa-audit.md" in the project; LEDGER "1500–1885 | Africa").
  // The western Cape is a piece of the Dutch colonial umbrella carried to 1870 as "Dutch East Indies" beside the British colony (British
  // from 1806, ceded 1814), and a "Dutch Cape Colony" under the Batavian Republic runs beside the British one during the occupation of
  // 1795 to 1803.
  ["Dutch East Indies", "British Cape Colony", 1806, 1885, { box: [10, -40, 35, -20], ruler: "@britain", wiki: "Cape Colony" }],
  ["Dutch Cape Colony", "", 1796, 1802, { box: [10, -40, 35, -20], drop: 1 }],
  // Saint-Louis du Sénégal falls in Cliopatria's France and New France: French from 1659, British from 1758 (ceded 1763) to the French
  // recapture of January 1779, British again from 1809 to the French return of 1817.
  ...["New France", "Kingdom of France", "French First Republic", "French Directory", "French Consulate", "First French Empire", "Bourbon Kingdom of France"].flatMap((n) => [
    [n, "French Senegal", 1659, 1757, { box: [-18, 12, -11, 17.5], ruler: "@france", wiki: "French conquest of Senegal" }],
    [n, "British Senegal", 1758, 1778, { box: [-18, 12, -11, 17.5], ruler: "@britain", wiki: "British capture of Senegal" }],
    [n, "French Senegal", 1779, 1808, { box: [-18, 12, -11, 17.5], ruler: "@france", wiki: "French conquest of Senegal" }],
    [n, "British Senegal", 1809, 1816, { box: [-18, 12, -11, 17.5], ruler: "@britain", wiki: "British capture of Senegal" }],
    [n, "French Senegal", 1817, 1885, { box: [-18, 12, -11, 17.5], ruler: "@france", wiki: "French conquest of Senegal" }]
  ]),
  // historical-basemaps' map of 1880 draws states that began in the 1870s and 1880s, and its years reach back to 1848: Rabih's (from
  // 1879), Ngongo Lutete's Utetera (the 1880s), and Samori's Wassoulou (1878).
  ["Rabih az-Zubayr", "", 1848, 1878, { drop: 1 }], ["Sultanate of Utetera", "", 1848, 1879, { drop: 1 }], ["Wassoulou Empire", "", 1848, 1877, { drop: 1 }],
  // The map of 1815 names a shape on the Luba lands and Lake Tanganyika "Rwanda" (the kingdom lay north of 2.9° S).
  ["Rwanda", "", 1808, 1847, { box: [24, -8, 34, -2.9], drop: 1 }],
  // The maps of 1783 to 1815 name the Kingdom of Benin "Sotho".
  ["Sotho", "Kingdom of Benin", 1749, 1847, { box: [2, 3, 10, 10], people: 0, wiki: "Kingdom of Benin" }],
  // The map of 1715's second "Ethiopia" lies on Dongola and the Nile above the Fourth Cataract, under the Funj.
  ["Ethiopia", "Funj Sultanate", 1708, 1768, { box: [26, 15, 36, 23], wiki: "Funj Sultanate" }],
  ["Ethiopian Empire", "Funj Sultanate", 1708, 1768, { box: [26, 15, 36, 23], wiki: "Funj Sultanate" }],
  // Portugal's African colonies are drawn as "Kingdom of Portugal" from 1824.
  ["Kingdom of Portugal", "Angola", 1824, 1885, { box: [8, -19, 25, -4], ruler: "@portugal", wiki: "Portuguese Angola" }],
  ["Kingdom of Portugal", "Mozambique", 1824, 1885, { box: [30, -27, 42, -10], ruler: "@portugal", wiki: "Portuguese Mozambique" }],
  ["Kingdom of Portugal", "Portuguese Guinea", 1824, 1885, { box: [-17.5, 10, -13, 13.5], ruler: "@portugal", wiki: "Portuguese Guinea" }],
  // Dependencies as the law had them (Noah, 23 November 2026): Egypt and the regencies of Algiers, Tunis, and Tripoli under the Ottomans;
  // Dahomey under Oyo from 1730 (Agaja's peace) to Ghezo's victory of 1823; Bagirmi under Bornu from Idris Alooma's conquest.
  ...["Egypt", "Egypt Eyalet"].map((n) => [n, n, 1517, 1866, { box: [24, 21, 37, 32], ruler: "Ottoman Empire" }]),
  // Egypt is the United Kingdom's from the British occupation (Tel el-Kebir, 13 September 1882; the partition of Africa, 17 December
  // 2026), as the rows of 1886 have it; before, Cliopatria's Khedivate had no ruler from 1882 to 1884, and the Berlin step gave it the
  // United Kingdom only in 1885. By the year's rule of 1 July, 1882 is still the Ottomans'.
  ["Khedivate of Egypt", "Khedivate of Egypt", 1867, 1882, { ruler: "Ottoman Empire" }],
  ["Khedivate of Egypt", "Khedivate of Egypt", 1883, 1885, { ruler: "United Kingdom" }],
  ...["Algiers", "Regency of Algiers"].map((n) => [n, n, 1525, 1830, { ruler: "Ottoman Empire" }]),
  ...["Tunis", "Beylik of Tunis"].map((n) => [n, n, 1574, 1881, { ruler: "Ottoman Empire" }]),
  ...["Tripolitania", "Karamanli dynasty", "Karamanli Dynasty", "Cyrenaica"].map((n) => [n, n, 1711, 1835, { ruler: "Ottoman Empire" }]),
  ["Dahomey", "Dahomey", 1730, 1822, { ruler: "Oyo Empire" }],
  ["Bagirmi", "Bagirmi", 1580, 1805, { ruler: "Bornu Empire" }],
  // Cliopatria names the Crimea "Blue Horde" from 1445 to 1449, before its Crimean Khanate begins in 1450 (the khanate dates from
  // 1441, as the medieval table draws it to 1444), and the steppe north of the Caucasus "Blue Horde" in 1445, the Golden Horde's in
  // the medieval table to 1444 and in Cliopatria from 1446; the Blue Horde was the Horde's eastern wing in the 14th century.
  ["Blue Horde", "Crimean Khanate", 1445, 1449, { box: [32, 44, 37.6, 47.5], wiki: "Crimean Khanate" }],
  ["Blue Horde", "Golden Horde", 1445, 1445, { box: [37.6, 40, 60, 52], wiki: "Golden Horde" }],
  ["Egypt", "Naqada culture", -3400, -3001, { people: 1, wiki: "Naqada culture" }],
  // Middle Woodland cultures of the Southeast on the snapshots of AD 100 to 500; "Miller" was drawn as a state and linked to the occupation.
  ["Miller", "Miller Culture", -150, 599, { people: 1, wiki: "Miller culture" }],
  // historical-basemaps names the Montaukett of eastern Long Island "Montana", and its card opened the state's article.
  ["Montana", "Montaukett", 1400, 1800, { people: 1, wiki: "Montaukett" }],
  ["Copena", "Copena", -150, 599, { people: 1, wiki: "Copena culture" }],
  // Cliopatria's row for 1859 named "New Caledonia" is the French foothold at Saigon, taken on 17 February 1859.
  ["New Caledonia", "French Cochinchina", 1859, 1859, { box: [100, 5, 112, 16], ruler: "Second French Empire", wiki: "French Cochinchina" }],
  ["Porter", "Porter", -150, 599, { people: 1, wiki: "Hopewell tradition" }],
  // Cliopatria draws all of Greenland in Norway from 960, before the Norse settled it (985) and long before it accepted Norway's rule (1261).
  ["Kingdom of Norway", "Kingdom of Norway", 800, 1260, { box: [-75, 58, -10, 84], drop: true }],
  ["Kingdom of Greece", "Kingdom of Greece", 1832, 1885, { box: [-10, 42, 20, 60], drop: true }],
  ["First Hellenic Republic", "First Hellenic Republic", 1822, 1885, { box: [-10, 42, 20, 60], drop: true }],
  ["Norway-Denmark", "Norway-Denmark", 800, 1260, { box: [-75, 58, -10, 84], drop: true }],
  ["Ur", "", -3400, -2113, { drop: 1 }],
  ["Ur", "Third Dynasty of Ur", -2112, -2004, { wiki: "Third Dynasty of Ur" }],
  ["Ur", "", -2003, -1751, { drop: 1 }],
  ["Kush", "Kerma", -1750, -1501, { wiki: "Kerma culture" }],
  ["Kush", "", -1500, -1071, { drop: 1 }],
  ["Zhou dynasty", "", -1750, -1047, { drop: 1 }],
  ["Zhou dynasty", "", -750, -501, { drop: 1 }],
  ["Later Zhou", "Eastern Zhou", -770, -256, { wiki: "Eastern Zhou" }],
  ["Kingdom of David and Solomon", "", -1750, -601, { drop: 1 }],
  ["Greek Dark Ages", "Dark Age Greece", -1100, -801, { people: 1, wiki: "Greek Dark Ages" }],
  ["Thrace", "Thracians", -1750, -551, { people: 1, wiki: "Thracians" }],
  ["Macedonian Empire", "Kingdom of Macedonia", -700, -337, { wiki: "Macedonia (ancient kingdom)" }],
  ["Macedonian Empire", "Kingdom of Macedonia", -318, -277, { box: [15, 36, 30, 46], wiki: "Macedonia (ancient kingdom)" }],
  ["Ptolemaic Kingdom", "Macedonian Empire", -331, -324],
  ["New Kingdom of Egypt", "Twenty-first Dynasty of Egypt", -1069, -946, { wiki: "Twenty-first Dynasty of Egypt" }],
  ["New Kingdom of Egypt", "Twenty-second Dynasty of Egypt", -945, -801, { wiki: "Twenty-second Dynasty of Egypt" }],
  ["Early Dynastic Period of Egypt", "Old Kingdom of Egypt", -2686, -2501, { wiki: "Old Kingdom of Egypt" }],
  ["Twenty-sixth Dynasty of Egypt", "Achaemenid Empire", -525, -501, { ruler: "" }],
  ["Hyksos", "", -1549, -1401, { drop: 1 }],
  ["Achaemenid Empire", "", -600, -551, { drop: 1 }],
  ["Neo-Babylonian Empire", "Achaemenid Empire", -538, -531],
  ["Lydia", "Achaemenid Empire", -545, -541],
  ["Hittites", "", -1179, -601, { drop: 1 }],
  ["Nicaean Empire", "Byzantine Empire", 1262, 1278],
  ["Almohad Caliphate", "Marinid Sultanate", 1269, 1343, { wiki: "Marinid Sultanate" }],
  ["Gallic Empire", "Roman Empire", 275, 282],
  ["Idrisids", "", 750, 792, { drop: 1 }],
  ["Aghlabid Emirate", "", 750, 799, { drop: 1 }],
  ["Sasanian Empire", "", 652, 1199, { drop: 1 }],
  ["Principality of Wallachia", "Principality of Wallachia", 1462, 1858, { ruler: "Ottoman Empire" }],
  ["Principality of Moldavia", "Principality of Moldavia", 1538, 1858, { ruler: "Ottoman Empire" }],
  ["Principality of Transylvania", "Principality of Transylvania", 1572, 1687, { ruler: "Ottoman Empire" }],
  ["Eastern Hungarian Kingdom", "Eastern Hungarian Kingdom", 1541, 1570, { ruler: "Ottoman Empire" }],
  ["Crimean Khanate", "Crimean Khanate", 1478, 1773, { ruler: "Ottoman Empire" }],
  ["Akkadian Empire", "Gutians", -2153, -2112, { people: 1, wiki: "Gutian people" }],
  ["Gutian dynasty", "Gutians", -2111, -2001, { people: 1, wiki: "Gutian people" }],
  ["Han", "State of Han", -404, -230, { wiki: "Han (state)" }],
  ["Han", "Han", -208, -203, { wiki: "Han dynasty" }],
  ["Great Yuan", "Dayuan", -110, 50, { wiki: "Dayuan" }],
  ["Kingdom of Italy", "Kingdom of the Lombards", 568, 774, { wiki: "Kingdom of the Lombards" }],
  ["Uyghurs", "Uyghurs", 841, 1199, { people: 1 }],
  ["Hittites", "", -2500, -1651, { drop: 1 }],
  ["Syrian city-states", "", -3400, -3001, { drop: 1 }],
  ["Hurrian Kingdoms", "", -3400, -2501, { drop: 1 }],
  ["Kerma", "Pre-Kerma culture", -3400, -2501, { people: 1, wiki: "Kerma culture" }],
  ["Minoan", "Early Minoan culture", -3400, -2001, { people: 1, wiki: "Minoan civilization" }],
  ["Minoan", "Minoan civilization", -2000, -1601, { wiki: "Minoan civilization" }],
  ["Indus Valley Civilization", "Early Harappan culture", -3400, -2601, { people: 1, wiki: "Indus Valley Civilisation" }],
  ["Indus Valley Civilization", "Indus Valley Civilisation", -2600, -1901, { people: 1, wiki: "Indus Valley Civilisation" }],
  ["Indus Valley Civilization", "Late Harappan culture", -1900, -1701, { people: 1, wiki: "Indus Valley Civilisation" }],
  ["Afanasievo culture", "Okunevo culture", -2500, -1751, { people: 1, wiki: "Okunevo culture" }],
  ["Ainu", "Jōmon culture", -3400, -301, { people: 1, wiki: "Jōmon period" }],
  ["Ainu", "Epi-Jōmon culture", -300, 699, { people: 1, wiki: "Epi-Jōmon period" }],
  ["Dakapeng culture", "Austronesians", -2500, -1751, { people: 1, wiki: "Austronesian peoples" }],
  ["Bantu", "", -3400, -1751, { drop: 1 }],
  ["Hunters-gatherers", "Hunter-gatherers", -3400, -1751, { people: 1, wiki: "Hunter-gatherer" }],
  ["Semites", "Arabian pastoralists", -3400, -1751, { people: 1, wiki: "Pre-Islamic Arabia" }],
  ["Arabian pastoral nomads", "Arabian pastoralists", -1750, -1, { people: 1, wiki: "Pre-Islamic Arabia" }],
  ["Arabian pastoral nomads", "Arabs", 1, 1199, { people: 1, wiki: "Arabs" }],
  ["Dravidians", "Southern Neolithic", -3400, -1751, { people: 1, wiki: "Southern Neolithic" }],
  ["Dravidians", "Chalcolithic cultures of India", -1750, -1201, { people: 1, wiki: "Chalcolithic" }],
  ["Dravidians", "Iron Age megalith cultures", -1200, -601, { people: 1, wiki: "South Indian Iron Age" }],
  ["Aboriginal tribes", "Aboriginal Australian hunter-gatherers", -3400, -2501, { people: 1, wiki: "Aboriginal Australians" }],
  ["Australian aboriginal hunter-gatherers", "Aboriginal Australian hunter-gatherers", -3400, 1885, { people: 1, wiki: "Aboriginal Australians" }],
  ["Aboriginal Tasmanians", "Aboriginal Tasmanian hunter-gatherers", -3400, -2501, { people: 1, wiki: "Aboriginal Tasmanians" }],
  ["Tasmanian hunter-gatherers", "Aboriginal Tasmanian hunter-gatherers", -3400, 1885, { people: 1, wiki: "Aboriginal Tasmanians" }],
  ["Canaan", "Canaanite city-states", -2500, -1701, { wiki: "Canaan" }],
  ["Sintashta culture", "", -2500, -2101, { drop: 1 }],
  ["Sintashta culture", "", -1800, -1751, { drop: 1 }],
  ["Andronovo culture", "", -2500, -2001, { drop: 1 }],
  ["Catacomb culture", "Multi-cordoned ware culture", -2200, -1751, { people: 1, wiki: "Multi-cordoned ware culture" }],
  ["Chinchorro culture", "", -1500, -451, { drop: 1 }],
  ["Mesoamerican hunter-gatherers and maïze farmers", "Mesoamerican hunter-gatherers and maize farmers", -3400, 1885, { people: 1 }],
  ["Anatolian tribes", "Hattians and Luwians", -2500, -2001, { people: 1, wiki: "Hattians" }],
  ["Anatolian tribes", "Anatolian city-states", -2000, -1751, { people: 0, wiki: "Kültepe" }],
  ["Korean peoples", "Jeulmun pottery culture", -3400, -1501, { people: 1, wiki: "Jeulmun pottery period" }],
  ["Korean peoples", "Mumun pottery culture", -1500, -301, { people: 1, wiki: "Mumun pottery period" }],
  ["Hyksos", "Fourteenth Dynasty of Egypt", -1800, -1651, { wiki: "Fourteenth Dynasty of Egypt" }],
  ["Hyksos", "Fifteenth Dynasty of Egypt", -1650, -1550, { wiki: "Fifteenth Dynasty of Egypt" }],
  ["state societies and Aramaean kingdoms", "Lullubi and Kassites", -1750, -1201, { people: 1, wiki: "Lullubi" }],
  ["state societies and Aramaean kingdoms", "Medes", -1200, -616, { people: 1, wiki: "Medes" }],
  ["Arameans", "Amorites", -1750, -1201, { people: 1, wiki: "Amorites" }],
  ["El Paraiso", "El Paraíso culture", -1750, -1501, { people: 1, wiki: "El Paraíso, Peru" }],
  ["El Paraiso", "Manchay culture", -1500, -901, { people: 1, wiki: "Manchay culture" }],
  ["El Paraiso", "Chavín culture", -900, -451, { people: 1, wiki: "Chavín culture" }],
  ["Chorrera culture", "Machalilla culture", -1750, -1301, { people: 1, wiki: "Machalilla culture" }],
  ["Chorrera culture", "Bahía culture", -300, -51, { people: 1, wiki: "Bahía culture" }],
  ["Plain bison hunters", "Plains bison hunters", -1750, 1885, { people: 1, wiki: "Plains Indians" }],
  ["Plateau fichers and hunter gatherers", "Plateau fishers and hunter-gatherers", -1750, 1885, { people: 1, wiki: "Plateau Indians" }],
  ["Pampas cultures", "Pampas hunter-gatherers", -1750, 1499, { people: 1, wiki: "Pampas" }],
  ["Poverty point culture", "Poverty Point culture", -1750, -1251, { people: 1, wiki: "Poverty Point" }],
  ["Celtiberians", "Iberian Bronze Age cultures", -1750, -801, { people: 1, wiki: "Prehistoric Iberia" }],
  ["Celtiberians", "Pre-Roman peoples of Iberia", -800, -601, { people: 1, wiki: "Pre-Roman peoples of the Iberian Peninsula" }],
  ["Berbers", "Ancient Libyans", -1750, -1, { people: 1, wiki: "Ancient Libya" }],
  ["Proto-Altaic pastoralists", "Eastern steppe pastoralists", -1750, -362, { people: 1, wiki: "Deer stone" }],
  ["Cimerians", "Srubnaya culture", -1750, -1201, { people: 1, wiki: "Srubnaya culture" }],
  ["Cimerians", "Cimmerians", -1200, -601, { people: 1, wiki: "Cimmerians" }],
  ["[Gáuigú (Kiowa)", "Kiowa", 1446, 1495, { people: 1, wiki: "Kiowa" }],
  ["Tibetans", "Proto-Tibetan cultures", -1750, -601, { people: 1, wiki: "Prehistoric Tibet" }],
  ["Illyrians", "Balkan Bronze Age cultures", -1750, -1101, { people: 1, wiki: "Bronze Age Europe" }],
  ["Urartu", "Hurrians", -1750, -1301, { people: 1, wiki: "Hurrians" }],
  ["Urartu", "Nairi", -1300, -861, { people: 1, wiki: "Nairi" }],
  ["Urartu", "Kingdom of Urartu", -860, -801, { wiki: "Urartu" }],
  ["Urnfield cultures", "Tumulus culture", -1750, -1301, { people: 1, wiki: "Tumulus culture" }],
  ["Urnfield cultures", "Urnfield culture", -1300, -801, { people: 1, wiki: "Urnfield culture" }],
  ["Urnfield cultures", "Hallstatt culture", -800, -601, { people: 1, wiki: "Hallstatt culture" }],
  ["La Tène culture", "Hallstatt culture", -850, -601, { people: 1, wiki: "Hallstatt culture" }],
  ["Hallstatt culture", "La Tène culture", -450, -51, { people: 1, wiki: "La Tène culture" }],
  ["N. European Bronze Age cultures", "Nordic Bronze Age", -1750, -601, { people: 1, wiki: "Nordic Bronze Age" }],
  ["Karasuk culture", "Andronovo culture", -1750, -1501, { people: 1, wiki: "Andronovo culture" }],
  ["Karasuk culture", "Tagar culture", -800, -601, { people: 1, wiki: "Tagar culture" }],
  ["Greek city-states", "Middle Helladic Greece", -1750, -1601, { people: 1, wiki: "Helladic chronology" }],
  ["Greek city-states", "Mycenaean Greece", -1600, -1101, { people: 0, wiki: "Mycenaean Greece" }],
  ["Greek city-states", "Dark Age Greece", -1100, -801, { people: 1, wiki: "Greek Dark Ages" }],
  ["Sabaeans", "", -1750, -1001, { drop: 1 }],
  ["Sabaeans", "Kingdom of Saba", -1000, -20, { wiki: "Sheba" }],
  ["Guanches", "", -1750, -501, { drop: 1 }],
  ["Guanches", "Guanches", -500, 499, { people: 1, wiki: "Guanches" }],
  ["Vedic Aryans", "Late Harappan culture", -1750, -1501, { people: 1, wiki: "Indus Valley Civilisation" }],
  ["Vedic Aryans", "Vedic culture", -1500, -601, { people: 1, wiki: "Vedic period" }],
  ["Sinic", "Chinese Bronze Age cultures", -1750, -601, { people: 1, wiki: "Chinese Bronze Age" }],
  ["Wu", "Yue peoples", -1750, -586, { people: 1, wiki: "Baiyue" }],
  ["Wu", "Yue", -472, -451, { wiki: "Yue (state)" }],
  ["Chavín culture", "Cupisnique culture", -1250, -901, { people: 1, wiki: "Cupisnique" }],
  ["Chavín culture", "Recuay culture", -200, -51, { people: 1, wiki: "Recuay culture" }],
  ["Kingdom of Israel", "Samerina", -721, -701, { ruler: "Neo-Assyrian Empire", wiki: "Samerina" }],
  ["Etrurians", "Etruscans", -550, -384, { wiki: "Etruscan civilization" }],
  ["Gandhāra", "Janapada of Gandhāra", -600, -451, { wiki: "Gandhāra" }],
  ["Kasi", "Janapada of Kāśī", -600, -451, { wiki: "Kashi Kingdom" }],
  ["Pancala", "Janapada of Pañcāla", -600, -451, { wiki: "Panchala" }],
  ["Janapada of Magadha", "Magadha", -600, -501, { wiki: "Magadha" }],
  ["Boii", "Boii", -600, -324, { people: 1, wiki: "Boii" }],
  ["Blemmyes", "Blemmyes", -600, 649, { people: 1, wiki: "Blemmyes" }],
  ["Curonians", "Balts", -600, 199, { people: 1, wiki: "Balts" }],
  // The Malabar Coast (a reader's report of 9 November 2026). historical-basemaps' map of 1715 marks its "Hindu kingdoms" of the
  // west coast as the Netherlands', and its maps of 1783 and 1800 mark Malabar, Cochin, and Travancore so; the Dutch East India
  // Company held forts and factories there (Dutch Malabar, 1661 to 1795), not the kingdoms. The strip is the kingdoms of Malabar
  // (Calicut, Cochin, Venad and Travancore, Kolathunadu, and the smaller ones) with no ruler; the pieces left elsewhere keep the
  // source's name with no ruler. Travancore beat the Company at Colachel in 1741 and was never Dutch; it is the East India
  // Company's protected ally from the treaty of 1795. Malabar (the Zamorin's Calicut and its neighbours) is Mysore's from Hyder
  // Ali's conquest of 1766 and the Company's from the Treaty of Seringapatam of 18 March 1792. Cochin, the Dutch Company's ally,
  // is the East India Company's tributary from the treaty of 6 January 1791. These rows come first: a rule's box parts a span's
  // pieces in the order of the rules.
  ["Hindu kingdoms", "Kingdoms of Malabar", 1675, 1756, { box: [75.5, 9.5, 77, 11.2], ruler: "", wiki: "History of Kerala" }],
  ["Hindu kingdoms", "Hindu kingdoms", 1675, 1756, { ruler: "" }],
  ["Travancore", "Travancore", 1749, 1794, { ruler: "" }],
  ["Travancore", "Travancore", 1795, 1885, { ruler: "@britain" }],
  ["Malabar", "Malabar", 1749, 1765, { ruler: "" }],
  ["Malabar", "Malabar", 1766, 1791, { ruler: "Kingdom of Mysore" }],
  ["Malabar", "Malabar", 1792, 1814, { ruler: "@britain" }],
  ["Cochin", "Cochin", 1791, 1814, { ruler: "@britain" }],
  ["Hindu kingdoms", "Iron Age chieftainships", -600, 476, { box: [73, 7, 81, 15], people: 1, wiki: "South Indian Iron Age" }],
  ["Hindu kingdoms", "Indian kingdoms and republics", -600, 476, { wiki: "Mahajanapadas" }],
  ["Hindu kingdoms and republics", "Indian kingdoms and republics", -600, 49, { wiki: "Mahajanapadas" }],
  ["Iron Age chieftainships", "Iron Age chieftainships", -600, 49, { people: 1, wiki: "South Indian Iron Age" }],
  ["Germanic tribes", "Germanic peoples", -600, 475, { people: 1, wiki: "Germanic peoples" }],
  ["Norsemen", "Germanic peoples", -600, -1, { people: 1, wiki: "Germanic peoples" }],
  ["Donghu tribes", "Donghu", -600, -151, { people: 1, wiki: "Donghu people" }],
  ["Turcik tribes", "Dingling", -600, -1, { people: 1, wiki: "Dingling" }],
  ["Tungus", "Sushen", -600, -1, { people: 1, wiki: "Sushen" }],
  ["Saces", "Saka", -600, -1, { people: 1, wiki: "Saka" }],
  ["Sarmates", "Sarmatians", -600, 375, { people: 1, wiki: "Sarmatians" }],
  ["Sacred Band of Thebes", "Boeotian League", -366, -351, { wiki: "Boeotian League" }],
  ["Thebans", "Boeotian League", -350, -338, { wiki: "Boeotian League" }],
  ["?", "Kingdom of Tylis", -250, -213, { wiki: "Tylis" }],
  ["?", "", -212, -145, { drop: 1 }],
  ["Maan", "Minaeans", -250, -171, { wiki: "Minaean Kingdom" }],
  ["Damot", "Proto-Aksumite kingdoms", -311, -201, { wiki: "Dʿmt" }],
  ["Kushan Empire", "Yuezhi", -150, -145, { wiki: "Yuezhi" }],
  ["Hövsgöl Nuur", "", -150, -2, { drop: 1 }],
  ["Mascat", "Arabs", -50, 99, { people: 1, wiki: "Arabs" }],
  ["Koguryo", "Buyeo", -50, -38, { wiki: "Buyeo" }],
  ["Hainan", "Hlai people", -50, 5, { people: 1, wiki: "Hlai people" }],
  ["Italian City-States", "Italic allies", -91, -88, { wiki: "Social War (91–87 BC)" }],
  ["Moche", "Salinar culture", -50, 99, { people: 1, wiki: "Salinar culture" }],
  ["Dumonii", "Dumnonii", -50, 49, { people: 1, wiki: "Dumnonii" }],
  ["Teotihuacan", "Central Mexican chiefdoms", -361, -101, { people: 1, wiki: "Cuicuilco" }],
  ["Kingdom of Luang Phrabang", "Kingdom of Luang Phrabang", 1779, 1885, { ruler: "Siam" }],
  ["Kingdom of Champasak", "Kingdom of Champasak", 1779, 1885, { ruler: "Siam" }],
  ["Sultanate of Kedah", "Sultanate of Kedah", 1843, 1885, { ruler: "Siam" }],
  ["Kedah-Perlis District", "Kedah-Perlis District", 1843, 1885, { ruler: "Siam" }],
  ["Kelantan", "Kelantan", 1812, 1885, { ruler: "Siam" }],
  ["Sultanate of Terengganu", "Sultanate of Terengganu", 1782, 1885, { ruler: "Siam" }],
  ["Goths", "Goths", 1, 206, { people: 1, wiki: "Goths" }],
  ["Gothia", "Goths", 207, 382, { people: 1, wiki: "Goths" }],
  ["Burgundians", "Burgundians", 1, 410, { people: 1, wiki: "Burgundians" }],
  ["Heruli", "Heruli", 1, 475, { people: 1, wiki: "Heruli" }],
  ["Norse", "Germanic peoples", 1, 475, { people: 1, wiki: "Germanic peoples" }],
  ["Saxons", "Saxons", 1, 475, { people: 1, wiki: "Saxons" }],
  ["Angles", "Angles", 1, 475, { people: 1, wiki: "Angles" }],
  ["Anglo-Saxon England", "Saxons", 441, 475, { people: 1, wiki: "Anglo-Saxon settlement of Britain" }],
  ["Alamans", "Alemanni", 1, 461, { people: 1, wiki: "Alemanni" }],
  ["Kingdom of Alamannia", "Alemanni", 462, 475, { wiki: "Alemanni" }],
  ["Ripuarian Franks", "Ripuarian Franks", 1, 475, { people: 1, wiki: "Ripuarian Franks" }],
  ["Salian Franks", "Salian Franks", 1, 475, { people: 1, wiki: "Salian Franks" }],
  ["Vandals", "Vandals", 1, 428, { people: 1, wiki: "Vandals" }],
  ["Visigoths", "", 412, 475, { box: [15, 34, 45, 50], drop: 1 }],
  ["Visigoths", "Visigoths", 1, 417, { people: 1, wiki: "Visigoths" }],
  ["Visigoths", "Visigothic Kingdom", 418, 475, { wiki: "Visigothic Kingdom" }],
  ["Ostrogoths", "Ostrogoths", 1, 475, { self: 1, people: 1, wiki: "Ostrogoths" }],
  ["Huns", "Huns", 1, 369, { people: 1, wiki: "Huns" }],
  ["Huns", "Huns", 454, 475, { people: 1, wiki: "Huns" }],
  ["Hunnic Empire", "", 350, 369, { drop: 1 }],
  ["Hunnic Empire", "Huns", 454, 475, { people: 1, wiki: "Huns" }],
  ["Hunnic Empire", "Huns", 370, 453, { wiki: "Huns" }],
  ["Caucasian Alans", "Alans", 350, 370, { ruler: "" }],
  ["Dumonii", "Dumnonii", 1, 49, { people: 1, wiki: "Dumnonii" }],
  ["Dumonii", "Roman Empire", 50, 394, { people: 0, wiki: "Roman Empire" }],
  ["Dumonii", "Western Roman Empire", 395, 409, { people: 0, wiki: "Western Roman Empire" }],
  ["Dumonii", "Britons", 410, 475, { people: 1, wiki: "Sub-Roman Britain" }],
  ["Brythons", "Britons", 410, 475, { people: 1, wiki: "Sub-Roman Britain" }],
  ["Boihaenum", "Kingdom of Maroboduus", -14, 18, { wiki: "Maroboduus" }],
  ["Boihaenum", "Marcomanni", 19, 260, { people: 1, wiki: "Marcomanni" }],
  ["Hainan", "Hlai people", 30, 425, { people: 1, wiki: "Hlai people" }],
  ["Trưng sisters", "", 44, 50, { drop: 1 }],
  ["Greek city-states", "", 1, 83, { drop: 1 }],
  ["Saami", "Sámi", -1750, 1885, { people: 1, wiki: "Sámi" }],
  ["Makuria", "Noba", 347, 549, { people: 1, wiki: "Nobatia" }],
  ["Alodia", "Noba", 347, 549, { people: 1, wiki: "Nobatia" }],
  ["Nobatia", "Noba", 347, 399, { people: 1, wiki: "Nobatia" }],
  ["Poverty point culture", "Marksville Culture", 1, 399, { people: 1, wiki: "Marksville culture" }],
  ["Poverty point culture", "Troyville culture", 400, 749, { people: 1, wiki: "Troyville culture" }],
  ["Turingians", "Kingdom of the Thuringii", 450, 468, { wiki: "Thuringii" }],
  ["Thuringian states", "Kingdom of the Thuringii", 469, 475, { wiki: "Thuringii" }],
  ["Burgundian Kingdom", "Kingdom of the Burgundians", 411, 475, { wiki: "Kingdom of the Burgundians" }],
  ["Kush", "", 351, 1199, { drop: 1 }],
  ["Sasanian dependencies", "", 652, 1199, { drop: 1 }],
  ["Mongol Empire", "Mongols", 1200, 1205, { people: 1, wiki: "Mongols" }],
  ["Tibetans", "Tibetans", 1200, 1249, { people: 1 }],
  ["Tibet", "Tibet", 1294, 1353, { ruler: "Yuan dynasty", wiki: "Tibet under Yuan rule" }],
  ["Tibet", "Phagmodrupa dynasty", 1354, 1401, { ruler: "" }],
  ["Great Seljuk Empire", "Khwarazmian Empire", 1200, 1201],
  ["Great Seljuk Empire", "Sultanate of Rum", 1202, 1399, { ruler: "" }],
  ["Seljuk Caliphate", "Sultanate of Rum", 1200, 1307, { ruler: "" }],
  ["Seljuk Caliphate", "Ilkhanate", 1308, 1334, { ruler: "" }],
  ["Seljuk Caliphate", "Eretnids", 1335, 1399, { ruler: "" }],
  ["Khwarezmid Empire", "Khwarazmian Empire", 1200, 1399],
  ["Khwarezmid dynasty", "Khwarazmian Empire", 1200, 1399],
  ["Khwarazmian dynasty", "Khwarazmian Empire", 1200, 1399],
  ["Hamdanid Emirates", "Saltukids", 1200, 1201],
  ["Hamdanid Emirates", "Eldiguzids", 1202, 1209],
  ["Hamdanid Emirates", "Khwarazmian Empire", 1210, 1215],
  ["Hamdanid Emirates", "Ayyubid Sultanate", 1216, 1219],
  ["Hamdanid Emirates", "Mongol Empire", 1220, 1249],
  ["Hamdanid Emirates", "Uyunid Emirate", 1250, 1259],
  ["Buwayhid Emirates", "Uyunid Emirate", 1200, 1399],
  ["Buyid dynasty", "", 1200, 1399, { drop: 1 }],
  ["Ghaznavid Empire", "", 1200, 1399, { drop: 1 }],
  ["Bhutan", "", 1200, 1399, { drop: 1 }],
  ["Kediri", "", 1240, 1499, { drop: 1 }],
  ["Mahdids", "Nabhani dynasty", 1200, 1499],
  ["Sind-Habbari dynasty", "Soomra dynasty", 1200, 1351],
  ["Ngô dynasty", "Lý dynasty", 1200, 1225],
  ["Ngô dynasty", "Trần dynasty", 1226, 1399],
  ["Đại Việt", "Trần dynasty", 1200, 1399],
  ["Halych-Volhynia occupation", "Cumania", 1200, 1240, { wiki: "Cumania" }],
  ["Cuman Khanates", "Cumania", 1200, 1240, { wiki: "Cumania" }],
  ["Kara-Khitans", "Qara Khitai", 1200, 1220, { wiki: "Qara Khitai" }],
  ["Kara Khitai Khaganate", "Qara Khitai", 1200, 1220, { wiki: "Qara Khitai" }],
  ["Volga Bulgars", "Volga Bulgaria", 1200, 1240],
  ["Great Khanate", "Jurchens", 1200, 1399, { box: [115, 38, 150, 62], people: 1, ruler: "", part: "", wiki: "Jurchen people" }],
  ["Polish-Lithuanian Commonwealth", "Electorate of Saxony", 1700, 1762, { box: [10.5, 49.8, 15.6, 52.4], ruler: "", part: "", wiki: "Electorate of Saxony" }],
  ["Great Khanate", "Northern Yuan", 1368, 1399],
  ["Novgorod", "Novgorod Republic", 1200, 1399, { ruler: "" }],
  ["Ryazan", "Principality of Ryazan", 1200, 1399],
  ["Teutonic Knights", "Teutonic Order", 1200, 1399],
  ["Castilla", "Kingdom of Castile", 1200, 1229],
  ["Castilla", "Crown of Castile", 1230, 1399],
  ["Aragón", "Crown of Aragon", 1200, 1399],
  ["Britany", "Duchy of Brittany", 1200, 1399],
  ["Burgandy", "Kingdom of Arles", 1200, 1399],
  ["Sicily", "Kingdom of Sicily", 1200, 1399],
  ["Duchy of Benevento", "Kingdom of Sicily", 1200, 1281],
  ["Moldova", "Principality of Moldavia", 1200, 1399],
  ["Kingdom of Alba", "Kingdom of Scotland", 1200, 1399],
  ["Brythons", "Lordship of Galloway", 1200, 1234],
  ["Brythons", "Kingdom of Scotland", 1235, 1399],
  ["Celtic kingdoms", "Gaelic Ireland", 1200, 1399],
  ["Viking settlements", "Lordship of Ireland", 1200, 1271, { box: [-11, 51, -5, 56], ruler: "Kingdom of England" }],
  ["Viking settlements", "Norse Greenland", 1200, 1399, { box: [-75, 58, -20, 84] }],
  ["Viking settlements", "Kingdom of Norway", 1200, 1399, { box: [4, 57, 32, 72] }],
  ["Viking settlements", "Kingdom of Norway", 1200, 1399],
  ["Kievan Rus'", "Principality of Kiev", 1200, 1240],
  ["Pagan", "Pagan Kingdom", 1200, 1297],
  ["Harapunchai", "Haripuñjaya", 1200, 1399],
  ["Ceylon", "Kingdom of Dambadeniya", 1200, 1292],
  ["Ceylon", "Kingdom of Kurunegala", 1293, 1340],
  ["Ceylon", "Kingdom of Gampola", 1341, 1411],
  ["Ceylon", "Kingdom of Kotte", 1412, 1506],
  ["East Java", "Kediri Kingdom", 1200, 1221],
  ["East Java", "Singhasari", 1222, 1292],
  ["Gahadavala dynasty", "Ghurid dynasty", 1200, 1205],
  ["Chauhan dynasty", "Ghurid dynasty", 1200, 1205],
  ["Puebloans - Aztec Regional System", "Ancestral Puebloans", 1200, 1399, { people: 1, wiki: "Ancestral Puebloans" }],
  ["Luxembourg", "Spanish Netherlands", 1556, 1713, { ruler: "Kingdom of Spain" }],
  ["Luxembourg", "Austrian Netherlands", 1714, 1794, { ruler: "Habsburg Monarchy" }],
  ["Croatia", "Kingdom of Croatia", 1200, 1399, { ruler: "Kingdom of Hungary", wiki: "Kingdom of Croatia (1102–1526)" }],
  ["Corsica", "Corsica", 1200, 1284, { ruler: "Republic of Pisa" }],
  ["Corsica", "Corsica", 1285, 1399, { ruler: "Republic of Genoa" }],
  ["Hainan", "Southern Song", 1200, 1278],
  ["Hainan", "Yuan dynasty", 1279, 1367],
  ["Hainan", "Ming dynasty", 1368, 1499],
  ["Yemen", "Ayyubid Sultanate", 1200, 1228],
  ["Yemen", "Rasulid dynasty", 1229, 1399],
  ["Ifat", "Sultanate of Showa", 1200, 1284],
  ["Shoa", "Sultanate of Showa", 1200, 1284],
  ["Ifat", "Ifat Sultanate", 1285, 1414],
  ["Shoa", "Ifat Sultanate", 1285, 1414],
  ["Ethiopia", "Zagwe dynasty", 1200, 1270],
  ["Ethiopia", "Ethiopian Empire", 1271, 1399],
  ["Kanem", "Empire of Kanem", 1200, 1399],
  ["Srivijaya", "Dharmasraya", 1286, 1399],
  ["Srivijaya Empire", "Dharmasraya", 1200, 1399],
  ["Pandya state", "Tughlaq dynasty", 1200, 1334],
  ["Pandya state", "Madurai Sultanate", 1335, 1378],
  ["Chola Empire", "Pandya Empire", 1280, 1310],
  ["Chola Empire", "Sambuvarayar", 1311, 1360],
  ["Chola Empire", "Vijayanagara Empire", 1361, 1499],
  ["Orissa", "Eastern Ganga Kingdom", 1200, 1434],
  ["Orissa", "Gajapati Kingdom", 1435, 1499],
  ["Sultanate of Delhi", "Ghurid dynasty", 1200, 1209],
  ["Sultanate of Delhi", "Mamluk dynasty", 1210, 1293, { wiki: "Mamluk dynasty (Delhi)" }],
  ["Sultanate of Delhi", "Khalji dynasty", 1294, 1325],
  ["Sultanate of Delhi", "Tughlaq dynasty", 1326, 1413],
  ["Toltec Empire", "Mesoamerican city-states and chiefdoms", 1200, 1399],
  ["Classic Veracruz Culture", "Mesoamerican city-states and chiefdoms", 1200, 1399],
  ["Huari Empire", "Andean states and chiefdoms", 1200, 1399],
  ["Tiahuanaco Empire", "Andean states and chiefdoms", 1200, 1399],
  ["Zapotec Empire", "Zapotec city-states", 1200, 1399, { wiki: "Zapotec civilization" }],
  ["Mixtec Empire", "Mixtec city-states", 1200, 1399, { wiki: "Mixtec" }],
  ["Cuzco", "Kingdom of Cusco", 1200, 1437],
  ["Islamic city-states", "Sultanate of Mogadishu", 1200, 1399, { box: [40, -2, 52, 12] }],
  ["Abdelouadides", "Zayyanid dynasty", 1200, 1399],
  ["Hafsid Caliphate", "Hafsid dynasty", 1200, 1399],
  ["Pyu state", "Pagan Kingdom", 1200, 1287],
  ["Mon state", "Pagan Kingdom", 1200, 1287],
  ["Bagan", "Pagan Kingdom", 1200, 1297],
  ["Pagan", "Myinsaing Kingdom", 1298, 1312],
  ["Pagan", "Kingdom of Pinya", 1313, 1364],
  ["Pagan", "Ava Kingdom", 1365, 1428],
  ["Luva", "Lavo Kingdom", 1200, 1399],
  ["Makkura", "Makuria", 1200, 1399],
  ["Great Zimbabwe", "Kingdom of Zimbabwe", 1200, 1399],
  ["Benin", "Kingdom of Benin", 1200, 1399],
  ["Chámpa", "Champa", 1200, 1399],
  ["Nepal", "Nepal Mandala", 1200, 1399, { wiki: "Malla dynasty (Nepal)" }],
  ["Chimu Empire", "Chimú Empire", 1200, 1399],
  ["Maori", "Māori", 1200, 1399, { people: 1, wiki: "Māori people" }],
  ["Merina Kingdom", "Malagasy", 1200, 1539, { people: 1, wiki: "Malagasy people" }],
  ["Madagascar", "Malagasy", 1200, 1539, { people: 1, wiki: "Malagasy people" }],
  ["Malays", "Malays", 1200, 1399, { people: 1, wiki: "Malays (ethnic group)" }],
  ["Ibadites", "Ibadites", 1200, 1399, { people: 1, wiki: "Mozabites" }],
  ["Boethuk", "Beothuk", 1200, 1399, { people: 1 }],
  ["Beothuk", "Beothuk", 1200, 1399, { people: 1 }],
  ["Samis", "Sámi", 1200, 1399, { people: 1 }],
  ["Ainus", "Ainu", 1200, 1399, { people: 1 }],
  ["Touareg", "Tuaregs", 1200, 1399, { people: 1 }],
  ["Tuareg Nomadic Tribes", "Tuaregs", 1200, 1399, { people: 1 }],
  ["Taino", "Taíno", 1200, 1399, { people: 1 }],
  ["Guanahatabeyes", "Guanahatabey", 1200, 1399, { people: 1 }],
  ["Kalinago", "Kalinago", 1200, 1399, { people: 1 }],
  ["Arawaks", "Arawaks", 1200, 1399, { people: 1 }],
  ["Innu", "Innu", 1200, 1399, { people: 1 }],
  ["Shuar", "Shuar", 1200, 1399, { people: 1 }],
  ["Guanches", "Guanches", 1200, 1399, { people: 1 }],
  ["Serbs", "Revolutionary Serbia", 1804, 1813],
  ["Serbs", "Principality of Serbia", 1815, 1881],
  ["Serbs", "Kingdom of Serbia", 1882, 1885],
  ["Kingdom of Serbia", "Principality of Serbia", 1815, 1881],
  ["First Hellenic Republic", "Kingdom of Greece", 1832, 1885],
  ["Greece", "First Hellenic Republic", 1822, 1831],
  ["Greece", "Kingdom of Greece", 1832, 1885],
  ["United Principalities of Moldavia and Wallachia", "Principality of Romania", 1866, 1880, { wiki: "United Principalities" }],
  ["United Principalities of Moldavia and Wallachia", "Kingdom of Romania", 1881, 1885],
  ["Montenegro", "Prince-Bishopric of Montenegro", 1516, 1851],
  ["Montenegro", "Principality of Montenegro", 1852, 1885],
  ["Bosnia-Herzegovina", "Bosnia Eyalet", 1400, 1866, { ruler: "Ottoman Empire" }],
  ["Bosnia-Herzegovina", "Bosnia Vilayet", 1867, 1877, { ruler: "Ottoman Empire" }],
  ["Bosnia-Herzegovina", "Bosnia and Herzegovina", 1878, 1885, { ruler: "Austria-Hungary", wiki: "Bosnia and Herzegovina under Austro-Hungarian rule" }],
  ["Moldova", "Principality of Moldavia", 1400, 1858],
  ["Serbian Empire", "Serbian Despotate", 1400, 1459],
  ["Serbian Despots", "Serbian Despotate", 1400, 1459],
  ["Hungarian Nationalists", "Hungarian State", 1848, 1849, { wiki: "Hungarian State (1849)" }],
  ["Hungarian Nationalists", "Austrian Empire", 1850, 1867],
  ["Poles", "Congress Poland", 1815, 1867, { ruler: "Russian Empire" }],
  ["Helvetic Republic", "Swiss Confederation", 1400, 1797],
  ["Helvetic Republic", "Swiss Confederation", 1803, 1885],
  ["Khedivate of Egypt", "Egypt", 1805, 1866, { ruler: "Ottoman Empire", wiki: "History of Egypt under the Muhammad Ali dynasty" }],
  ["Muhammad Ali dynasty", "Egypt", 1805, 1821, { ruler: "Ottoman Empire", wiki: "History of Egypt under the Muhammad Ali dynasty" }],
  ["Muhammad Ali dynasty", "Egyptian Sudan", 1822, 1866, { ruler: "Egypt", wiki: "Turkiyya" }],
  ["British Africa", "Khedivate of Egypt", 1882, 1885, { box: [20, 5, 40, 33], ruler: "United Kingdom" }],
  ["Harer (Egypt)", "Emirate of Harar", 1647, 1874, { ruler: "" }],
  ["Harer (Egypt)", "Emirate of Harar", 1875, 1885, { ruler: "Khedivate of Egypt" }],
  ["Algeria (FR)", "French Algeria", 1830, 1885],
  ["French Africa", "French Algeria", 1830, 1885, { box: [-2.5, 28, 9.5, 37.5] }],
  ["Senegal (FR)", "French Senegal", 1659, 1885, { ruler: "@france", wiki: "History of Senegal" }],
  ["Gold Coast (GB)", "British Gold Coast", 1400, 1885, { ruler: "@britain" }],
  ...omani("Sultinate of Zanzibar", 1400),
  ["Sultinate of Zanzibar", "Sultanate of Zanzibar", 1856, 1885, { ruler: "" }],
  ...omani("Omani Slave Coast", 1400),
  ["Omani Slave Coast", "Sultanate of Zanzibar", 1856, 1885, { ruler: "" }],
  ["Zanzibar", "Swahili city-states", 1742, 1805, { ruler: "", wiki: "Swahili Coast" }],
  ...omani("Zanzibar", 1698, { wiki: "Omani Empire" }),
  ["Zanzibar", "Sultanate of Zanzibar", 1856, 1885, { ruler: "" }],
  ["Tukular Caliphate", "Toucouleur Empire", 1400, 1885],
  ["Natalia Republic", "Colony of Natal", 1843, 1885, { ruler: "@britain" }],
  ["Papua New Guinea", "Papuans", 1400, 1885, { people: 1, ruler: "", wiki: "Papuan people" }],
  ["Benin", "Kingdom of Benin", 1400, 1885],
  ["Oyo", "Oyo Empire", 1400, 1835],
  ["Great Zimbabwe", "Kingdom of Zimbabwe", 1400, 1885],
  ["Mwenemutapa", "Kingdom of Mutapa", 1400, 1885],
  ["Makkura", "Makuria", 1400, 1885],
  ["Makuria Kingdom", "Makuria", 1400, 1885],
  ["Adal", "Adal Sultanate", 1400, 1577],
  ["Adal", "Imamate of Aussa", 1578, 1885],
  ["Awsa", "Imamate of Aussa", 1400, 1733],
  ["Awsa", "Sultanate of Aussa", 1734, 1885],
  ["Great Khanate", "Jurchens", 1400, 1462, { box: [115, 38, 150, 62], people: 1, ruler: "", part: "", wiki: "Jurchen people" }],
  ["Great Khanate", "Northern Yuan", 1400, 1462, { wiki: "Northern Yuan" }],
  ["Mongol Khanate", "Northern Yuan", 1400, 1635],
  ["Golden Horde", "Great Horde", 1466, 1502, { box: [30, 40, 85, 62] }],
  ["Golden Horde", "Astrakhan Khanate", 1503, 1556, { box: [30, 40, 85, 62] }],
  ["Golden Horde", "Mongols", 1503, 1691, { box: [85, 35, 130, 62], people: 1, ruler: "", wiki: "Mongols" }],
  ["Golden Horde", "Khalkha", 1692, 1885, { box: [85, 35, 130, 62], ruler: "Qing dynasty", wiki: "Khalkha Mongols" }],
  ["Astrakhan Khanate", "@russia", 1557, 1885],
  ["Khanate of Sibir", "Tyumen Khanate", 1400, 1489],
  ["Nogai Horde", "Nogais", 1635, 1885, { people: 1, ruler: "", wiki: "Nogais" }],
  ["Dzungar Khanate", "Oirat Confederation", 1400, 1633],
  ["Ming dynasty", "Southern Ming", 1645, 1662],
  ["Southern Ming", "Kingdom of Tungning", 1661, 1683, { box: [118.5, 21, 123, 26.5] }],
  ["Southern Ming", "Three Feudatories", 1673, 1681, { wiki: "Revolt of the Three Feudatories" }],
  ["Southern Ming", "Qing dynasty", 1663, 1885],
  ["Mughal Empire", "Timurid Empire", 1400, 1525],
  ["Mughal Empire", "Rajputana", 1818, 1857, { box: [72, 25, 76, 29], ruler: "@britain", wiki: "Rajputana Agency" }],
  ["Mughal Empire", "Mughal Empire", 1811, 1857, { box: [77, 28.3, 77.6, 29], ruler: "@britain" }],
  ["Mughal Empire", "British Raj", 1858, 1885, { ruler: "@britain" }],
  ["Lodi dynasty", "Mughal Empire", 1527, 1885],
  ["Sur Empire", "Mughal Empire", 1557, 1885],
  ["Sultanate of Bengal", "Bengal Subah", 1577, 1885, { ruler: "Mughal Empire" }],
  ["Ahmadnagar Sultanate", "Mughal Empire", 1637, 1885],
  ["Bidar Sultanate", "Bijapur Sultanate", 1620, 1885],
  ["Berar Sultanate", "Ahmadnagar Sultanate", 1575, 1885],
  ["Maratha Empire", "Maratha states", 1819, 1885, { ruler: "@britain", wiki: "Maratha Confederacy" }],
  ["Safavid dynasty", "Afsharid Iran", 1736, 1885],
  ["Afsharid Iran", "Safavid Iran", 1400, 1735],
  ["Aq Qoyunlu", "Safavid Iran", 1504, 1885],
  ["Rasulid dynasty", "Tahirid Sultanate", 1455, 1885],
  ["Kingdom of Georgia", "Kingdom of Kartli", 1491, 1761],
  ["Kingdom of Georgia", "Kingdom of Kartli-Kakheti", 1762, 1800],
  ["Kingdom of Georgia", "@russia", 1801, 1885],
  ["Byzantine Empire", "Principality of Theodoro", 1454, 1475, { box: [32, 43, 37, 46] }],
  ["Byzantine Empire", "Despotate of the Morea", 1454, 1460],
  ["Byzantine Empire", "Ottoman Empire", 1461, 1885],
  ["Hanthawaddy Kingdom", "First Toungoo Empire", 1540, 1885],
  ["Konbaung dynasty", "First Toungoo Empire", 1400, 1751],
  ["First Toungoo Empire", "Burma", 1752, 1885, { wiki: "Konbaung dynasty" }],
  ["Nguyễn dynasty", "Nguyễn lords", 1400, 1801],
  ["Warring States Japan", "Japan", 1590, 1602, { wiki: "Azuchi–Momoyama period" }],
  ["Tokugawa Shogunate", "Japan", 1400, 1602, { wiki: "Azuchi–Momoyama period" }],
  ["Tokugawa Shogunate", "Empire of Japan", 1868, 1885],
  ["Sultanate of Malacca", "Portuguese Malacca", 1511, 1640, { ruler: "@portugal" }],
  ["Sultanate of Malacca", "Dutch Malacca", 1641, 1824, { ruler: "@netherlands" }],
  ["Sultanate of Malacca", "Straits Settlements", 1825, 1885, { ruler: "@britain" }],
  ["Inca Empire", "Governorate of New Castile", 1534, 1539, { ruler: "@spain", wiki: "Governorate of New Castile" }],
  ["Inca Empire", "Neo-Inca State", 1540, 1572],
  ["Canada", "British North America", 1808, 1866, { ruler: "@britain", wiki: "British North America" }],
  ["Rupert's Land", "Rupert's Land", 1749, 1808, { ruler: "@britain" }],
  ["Greenland", "Danish Greenland", 1721, 1885, { ruler: "@denmark", wiki: "Colonial Greenland" }],
  ["New Granada", "Gran Colombia", 1820, 1821, { wiki: "Gran Colombia" }],
  ["United Provinces of Central America", "Federal Republic of Central America", 1824, 1839, { wiki: "Federal Republic of Central America" }],
  ["Olmec Civilization", "", -1750, -1201, { drop: 1 }],
  ["Olmec Civilization", "Olmec culture", -1200, -351, { people: 1, wiki: "Olmec" }],
  ["Classic Veracruz Culture", "Classic Veracruz Culture", 555, 1199, { people: 1 }],
  ["Puebloans - Chaco Regional System", "Ancestral Puebloans", 850, 1199, { people: 1, wiki: "Ancestral Puebloans" }],
  ["Puebloans - Aztec Regional System", "Ancestral Puebloans", 1152, 1199, { people: 1, wiki: "Ancestral Puebloans" }],
  ["Mixtec Empire", "Mixtec city-states", 1400, 1525, { wiki: "Mixtec people" }],
  ["Zapotec Empire", "Zapotec city-states", 1400, 1445, { wiki: "Zapotec peoples" }],
  ["Huari Empire", "Wari Empire", 550, 1199, { wiki: "Wari Empire" }],
  ["Tiahuanaco Empire", "Tiwanaku Empire", 550, 1199, { wiki: "Tiwanaku Empire" }],
  ["Comanche", "", 1500, 1699, { drop: 1 }],
  ["Viceroyalty of New Spain", "", 1515, 1525, { drop: 1 }],
  ["Viceroyalty of New Spain", "Spanish Empire", 1526, 1533, { ruler: "@spain", part: "", wiki: "Spanish Empire" }],
  ["Republic of Peru", "Viceroyalty of Peru", 1762, 1821, { ruler: "@spain", wiki: "Viceroyalty of Peru" }],
  ["Río de la Plata", "Viceroyalty of Peru", 1752, 1775, { ruler: "@spain", wiki: "Viceroyalty of Peru" }],
  ["Río de la Plata", "Viceroyalty of the Río de la Plata", 1776, 1810, { ruler: "@spain", wiki: "Viceroyalty of the Río de la Plata" }],
  ["Río de la Plata", "United Provinces of the Río de la Plata", 1811, 1833, { wiki: "United Provinces of the Río de la Plata" }],
  ["New Granada", "Viceroyalty of New Granada", 1752, 1810, { ruler: "@spain", wiki: "Viceroyalty of New Granada" }],
  ["New Granada", "United Provinces of New Granada", 1811, 1815, { self: 1, wiki: "United Provinces of New Granada" }],
  ["New Granada", "Viceroyalty of New Granada", 1811, 1819, { ruler: "@spain", wiki: "Viceroyalty of New Granada" }],
  ["Jesuit Reducciones", "Jesuit Reductions", 1595, 1768, { ruler: "@spain", wiki: "Jesuit Reductions" }],
  ["Tuʻi Tonga Empire", "", 450, 949, { drop: 1 }],
  ["Tuʻi Tonga Empire", "Tongan and Fijian chiefdoms", 1500, 1846, { people: 1, wiki: "History of Tonga" }],
  ["Fiji", "Fijian chiefdoms", 1847, 1870, { people: 1, ruler: "", wiki: "History of Fiji" }],
  ["Kingdom of Fiji", "Colony of Fiji", 1874, 1885, { ruler: "@britain", wiki: "Colony of Fiji" }],
  ["Tonga", "Kingdom of Tonga", 1847, 1885, { wiki: "Tonga" }],
  ["Inca Empire", "Spanish Empire", 1573, 1885, { ruler: "@spain" }],
  ["Songhai", "", 1592, 1624, { drop: 1 }],
  ["Songhai Empire", "", 1592, 1608, { drop: 1 }],
  ["Songhai Empire", "Dendi Kingdom", 1592, 1885],
  ["Songhai", "Dendi Kingdom", 1592, 1885],
  ["Regency of Algiers", "Emirate of Abdelkader", 1831, 1847],
  ["Saadi Sultanate", "Morocco", 1660, 1885, { wiki: "Alaouite dynasty" }],
  ["Brandenburg-Prussia", "Kingdom of Prussia", 1701, 1885],
  ["Kingdom of Hanover", "Electorate of Hanover", 1400, 1813],
  ["United Kingdom", "Kingdom of Hanover", 1814, 1866, { box: [6.5, 51, 12, 54], ruler: "" }],
  ["Gran Colombia", "Republic of New Granada", 1831, 1885],
  ["Federated Republic of Mexico", "Centralist Mexico", 1835, 1846],
  ["Federated Republic of Mexico", "Second Mexican Empire", 1864, 1867],
  ["Federated Republic of Mexico", "Mexico", 1868, 1885],
  ["Orange Free State", "Orange River Sovereignty", 1848, 1853, { ruler: "@britain" }],
  ["Khanate of Bukhara", "Emirate of Bukhara", 1785, 1885],
  ["Gorkha Kingdom", "Kingdom of Nepal", 1768, 1885],
  ["Nepal", "Nepal Mandala", 1400, 1767, { wiki: "Malla dynasty (Nepal)" }],
  ["Nepal", "Kingdom of Nepal", 1768, 1885],
  ["Chagatai Khanate", "Moghulistan", 1400, 1515],
  ["Eastern Chagatai Khanate", "Moghulistan", 1400, 1515],
  ["Eastern Moghulistan", "Yarkent Khanate", 1514, 1705],
  ["Bukara Khanate", "Khanate of Bukhara", 1400, 1885],
  ["Bokhara Khanate", "Emirate of Bukhara", 1785, 1885],
  ["Emirate of the White Sheep Turks", "Aq Qoyunlu", 1400, 1885],
  ["Four Oirats", "Oirat Confederation", 1400, 1885],
  ["Laos", "Lan Xang", 1400, 1707],
  ["Chámpa", "Champa", 1400, 1885],
  ["Lan Na", "Lan Na Kingdom", 1400, 1885],
  ["Vijayanagara", "Vijayanagara Empire", 1400, 1646],
  ["Rajastan", "Rajputana", 1400, 1885],
  ["Rajputs", "Rajputana", 1400, 1885],
  ["Golkonda", "Golconda Sultanate", 1518, 1687],
  ["Ngô dynasty", "Hồ dynasty", 1400, 1407],
  ["Aceh", "Sultanate of Aceh", 1496, 1885],
  ["Khmer Empire", "Kingdom of Cambodia", 1432, 1862, { wiki: "Post-Angkor period" }],
  ["Khmer Empire", "Kingdom of Cambodia", 1863, 1885, { ruler: "@france", wiki: "French protectorate of Cambodia" }],
  ["Cambodia", "Kingdom of Cambodia", 1432, 1862, { wiki: "Post-Angkor period" }],
  ["Konbaung dynasty", "Burma", 1752, 1885, { wiki: "Konbaung dynasty" }],
  ["Burma", "Burma", 1752, 1885, { wiki: "Konbaung dynasty" }],
  ["Qajar dynasty", "Qajar Iran", 1400, 1885],
  ["Safavid dynasty", "Safavid Iran", 1400, 1885],
  ["Rattanakosin Kingdom", "Siam", 1400, 1885, { wiki: "Rattanakosin Kingdom (1782–1932)" }],
  ["Durrani Empire", "Emirate of Afghanistan", 1823, 1885],
  ["Durrani dynasty", "Durrani Empire", 1747, 1822],
  ["Durrani dynasty", "Emirate of Afghanistan", 1823, 1885],
  ["Afghanistan", "Durrani Empire", 1747, 1822],
  ["Afghanistan", "Emirate of Afghanistan", 1823, 1885],
  ["Emirate of Afghanistan", "Durrani Empire", 1747, 1822],
  ["Xia", "", -2500, -2071, { drop: 1 }],
  ["Shang dynasty", "", -1045, -1001, { drop: 1 }],
  ["Han Empire", "", -230, -203, { drop: 1 }],
  ["Kushan Empire", "", -144, 42, { drop: 1 }],
  ["Cao Cao", "Cao Wei", 220, 223, { wiki: "Cao Wei" }],
  ["Han dynasty", "Shu Han", 221, 223, { wiki: "Shu Han" }],
  ["Gupta Empire", "", 250, 319, { drop: 1 }],
  ["Western Jin", "Eastern Jin", 317, 420, { wiki: "Eastern Jin" }],
  ["Western Jin", "Liu Song dynasty", 421, 425, { wiki: "Liu Song dynasty" }],
  ["Sui Empire", "", 550, 580, { drop: 1 }],
  ["Pala Empire", "", 650, 749, { drop: 1 }],
  ["Protectorate of the Western Regions", "Tarim Basin oasis states", 317, 601, { wiki: "Western Regions" }],
  ["Göktürks", "Second Turkic Khaganate", 682, 691, { wiki: "Second Turkic Khaganate" }],
  ["Türgesh", "Second Turkic Khaganate", 692, 744, { wiki: "Second Turkic Khaganate" }],
  ["Tibetans", "Tibetans", 850, 1199, { people: 1 }],
  ["Nan Chao", "", 903, 936, { drop: 1 }],
  ["Nan Chao", "Kingdom of Dali", 937, 946, { wiki: "Dali Kingdom" }],
  ["Song Empire", "", 950, 959, { drop: 1 }],
  ["Ngô dynasty", "Đinh dynasty", 968, 979, { wiki: "Đinh dynasty" }],
  ["Ngô dynasty", "Early Lê dynasty", 980, 1008, { wiki: "Early Lê dynasty" }],
  ["Ngô dynasty", "Lý dynasty", 1009, 1199, { wiki: "Lý dynasty" }],
  ["Kingdom of Sukhotai", "", 1050, 1237, { drop: 1 }],
  ["Northern Song", "Southern Song", 1127, 1138, { wiki: "Southern Song" }],
  ["Mongol Empire", "Mongols", 1150, 1199, { people: 1, wiki: "Mongols" }],
  ["Xiongnu", "Xiongnu", -450, -210, { people: 1 }],
  ["Taiwan", "Taiwan", 1847, 1885, { ruler: "Qing dynasty", wiki: "Taiwan under Qing rule" }],
  ["Talpur dynasty", "", 1840, 1895, { drop: 1, box: [70, 33, 78, 38] }],
  ["Talpur dynasty", "", 1844, 1895, { drop: 1 }],
  ["Nejd", "", 1744, 1823, { drop: 1 }],
  ["Najd", "", 1808, 1885, { drop: 1 }],
  ["Arabia", "", 1847, 1885, { drop: 1 }],
  ["British Colonial Empire", "", 1870, 1885, { drop: 1, box: [43, 11.5, 55, 20] }],
  ["Ottoman Empire", "", 1794, 1853, { drop: 1, box: [49, 23, 52, 25] }],
  ["Sultanate of Oman", "Yarubid dynasty", 1650, 1743, { wiki: "Yarubid dynasty" }],
  // Oman under the Al Bu Said (Noah, 2 December 2026; LEDGER "1744–1970 | Oman and Gwadar"): Oman under its imams from 1744, and from
  // Sultan bin Ahmad's accession in 1792, when Gwadar came with him, one Sultanate of Muscat and Oman with Gwadar (south-asia.mjs) to
  // the name of 9 August 1970 (CS_NAMES), not a "Sultanate of Oman" beside a Gwadar of its own.
  ["Sultanate of Oman", "Oman", 1744, 1791, { wiki: "Oman" }],
  ["Sultanate of Oman", "Sultanate of Muscat and Oman", 1792, 1860, { wiki: "Muscat and Oman" }],
  ["Ghana Empire", "", 1, 792, { drop: 1 }],
  ["Kingdom of Kush", "", 347, 1199, { drop: 1 }],
  ["Aksum", "", 450, 949, { drop: 1 }],
  ["Kingdom of Axum", "Kingdom of Aksum", -50, 946, { wiki: "Kingdom of Aksum" }],
  ["Himyarite Kingdom", "Sasanian Yemen", 575, 601, { ruler: "Sasanian Empire", wiki: "Sasanian Yemen" }],
  ["Hejaz", "Tribes of the Hejaz", 550, 632, { people: 1, wiki: "Hejaz" }],
  ["Hejaz", "", 633, 749, { drop: 1 }],
  ["Great Zimbabwe", "Zimbabwe culture", 950, 1199, { people: 1, wiki: "Zimbabwe culture" }],
  ["Islamic city-states", "Swahili city-states", 950, 1649, { wiki: "Swahili Coast" }],
  ["Algiers", "", 1831, 1869, { drop: 1 }],
  ["Madagascar", "Malagasy", 1540, 1885, { people: 1, wiki: "Malagasy people" }],
  ["Somalia", "Somalis", 1500, 1885, { people: 1, wiki: "Somali people" }],
  ["Lozi", "Kuba Kingdom", 1749, 1807, { box: [17, -8, 23, -2], wiki: "Kuba Kingdom" }],
  ["Lozi", "Kololo Kingdom", 1838, 1863, { wiki: "Makololo" }],
  ["Sotho", "", 1700, 1885, { drop: 1, box: [0, 3, 10, 10] }],
  ["Africa", "", 1700, 1885, { drop: 1, box: [0, 3, 10, 10] }],
  ["Kingdom of Lunda", "Kingdom of Kongo", 1709, 1885, { wiki: "Kingdom of Kongo" }],
  ["Congo", "Kingdom of Kongo", 1670, 1885, { ruler: "", box: [10, -10, 18, -3], wiki: "Kingdom of Kongo" }],
  ["Toucouleur Empire", "Bamana Empire", 1847, 1860, { wiki: "Bamana Empire" }],
  ["Yeke", "", 1847, 1855, { drop: 1 }],
  ["Mirambo Unyanyembe Ukimbu", "", 1847, 1859, { drop: 1 }],
  ["Dutch settlements", "Dutch Cape Colony", 1749, 1795, { ruler: "@netherlands" }],
  ["Zulu", "Zulu Kingdom", 1816, 1879, { people: 0, wiki: "Zulu Kingdom" }],
  ["Zululand", "Zulu Kingdom", 1816, 1879, { wiki: "Zulu Kingdom" }],
  ["Nejd", "Emirate of Diriyah", 1744, 1818],
  ["Nejd", "Emirate of Nejd", 1824, 1885],
  ["Netherlands Indies", "Dutch East Indies", 1400, 1885],
  ["Oudh", "Oudh State", 1400, 1885],
  ["Nawab of Awadh", "Oudh State", 1400, 1885],
  ["Nizam's Dominions", "Hyderabad State", 1400, 1885],
  ["Sikhs", "Sikh Confederacy", 1748, 1798],
  ["Sikhs", "Sikh Empire", 1799, 1849],
  ["Spanish Empire", "Philippines", 1565, 1885, { box: [115, 0, 130, 22], ruler: "@spain", wiki: "Captaincy General of the Philippines" }],
  ["Kingdom of Spain", "Philippines", 1565, 1885, { box: [115, 0, 130, 22], ruler: "@spain", wiki: "Captaincy General of the Philippines" }],
  ["Kingdom of Spain", "", 1519, 1520, { box: [-92, 10, -62, 17], drop: 1 }],
  ["Kingdom of Spain", "Spanish Empire", 1516, 1885, { box: AMERICAS, ruler: "@spain" }],
  ["Portuguese Empire", "Colonial Brazil", 1500, 1815, { box: [-75, -35, -30, 6], ruler: "@portugal" }],
  ["Portuguese Empire", "Kingdom of Brazil", 1816, 1821, { box: [-75, -35, -30, 6], ruler: "" }],
  ["Viceroyalty of Brazil", "Colonial Brazil", 1500, 1815, { ruler: "@portugal" }],
  ["United States of America", "British America", 1607, 1775, { ruler: "@britain" }],
  ["United States of America", "United States", 1776, 1885, { ruler: "" }],
  ["British Empire", "British America", 1607, 1775, { box: NEW_ENGLAND, ruler: "@britain" }],
  ["British Empire", "British India", 1757, 1858, { box: INDIA, ruler: "@britain", wiki: "Company rule in India" }],
  ["British Empire", "British Guiana", 1400, 1885, { box: GUIANA, ruler: "@britain" }],
  ["British Colonial Empire", "English Colonial Empire", 1400, 1706],
  ["English Colonial Empire", "British Colonial Empire", 1707, 1885],
  ["British Colonial Empire", "British America", 1607, 1783, { box: [-100, 24, -50, 75], ruler: "@britain" }],
  ["British Colonial Empire", "British North America", 1784, 1885, { box: [-140, 40, -50, 75], ruler: "@britain" }],
  ["British Colonial Empire", "Australian colonies", 1788, 1885, { box: [110, -45, 155, -9], ruler: "@britain" }],
  ["Louisiana", "Spanish Louisiana", 1763, 1803, { ruler: "@spain" }],
  ["Louisiana", "Louisiana", 1682, 1762, { ruler: "@france", wiki: "Louisiana (New France)" }],
  ["Sind", "Sindh", 1400, 1885],
  ["Acadian Peninsula (UK)", "Nova Scotia", 1713, 1885, { ruler: "@britain" }],
  ["Luisiana", "Louisiana", 1682, 1762, { ruler: "@france", wiki: "Louisiana (New France)" }],
  ["Luisiana", "Spanish Louisiana", 1763, 1803, { ruler: "@spain" }],
  ["Luisiana", "Louisiana Territory", 1804, 1885, { ruler: "United States" }],
  ["Quebec", "New France", 1534, 1762, { ruler: "@france" }],
  ["Quebec", "Spanish Louisiana", 1763, 1803, { box: [-95, 28, -89.5, 31.5], ruler: "@spain", wiki: "Louisiana (New Spain)" }],
  ["Quebec", "Province of Quebec", 1763, 1790, { ruler: "@britain", wiki: "Province of Quebec (1763–1791)" }],
  ["Quebec", "Lower Canada", 1791, 1840, { ruler: "@britain" }],
  ["New France", "Saint-Domingue", 1659, 1803, { box: HISPANIOLA_W, ruler: "@france", wiki: "Saint-Domingue" }],
  ["New France", "Spanish Louisiana", 1763, 1803, { box: [-95, 28, -89.5, 31.5], ruler: "@spain", wiki: "Louisiana (New Spain)" }],
  ["New France", "Province of Quebec", 1763, 1790, { ruler: "@britain", wiki: "Province of Quebec (1763–1791)" }],
  ["Province of Quebec", "Saint-Domingue", 1659, 1803, { box: HISPANIOLA_W, ruler: "@france", wiki: "Saint-Domingue" }],
  ["French Louisiana", "Saint-Domingue", 1659, 1803, { box: HISPANIOLA_W, ruler: "@france", wiki: "Saint-Domingue" }],
  ["French Louisiana", "Empire of Haiti", 1804, 1806, { box: HISPANIOLA_W, ruler: "", wiki: "First Empire of Haiti" }],
  ["French Louisiana", "Spanish Louisiana", 1763, 1803, { box: [-100, 25, -85, 40], ruler: "@spain", wiki: "Louisiana (New Spain)" }],
  ["Florida (Spain)", "Spanish Florida", 1513, 1821, { ruler: "@spain" }],
  ["Florida", "Spanish Florida", 1513, 1762, { ruler: "@spain" }],
  ["Guyana (Netherlands)", "Dutch Guiana", 1400, 1885, { ruler: "@netherlands" }],
  ["Netherlands Antilles", "Surinam", 1667, 1885, { box: GUIANA, ruler: "@netherlands", wiki: "Surinam (Dutch colony)" }],
  ["Netherlands Antilles", "Curaçao and Dependencies", 1400, 1885, { box: CARIBBEAN, ruler: "@netherlands" }],
  ["Netherlands", "Dutch Gold Coast", 1400, 1885, { box: [-5, 0, 5, 12], ruler: "@netherlands" }],
  ["Dutch Republic", "Dutch East Indies", 1400, 1885, { box: [90, -15, 145, 10], ruler: "@netherlands" }],
  ["Batavian Republic", "Dutch East Indies", 1400, 1885, { box: [90, -15, 145, 10], ruler: "@netherlands" }],
  ["Dutch Republic", "Dutch Cape Colony", 1652, 1805, { box: [10, -40, 35, -20], ruler: "@netherlands" }],
  ["Dutch Republic", "British Cape Colony", 1806, 1885, { box: [10, -40, 35, -20], ruler: "@britain", wiki: "Cape Colony" }],
  ["Jamaica (UK)", "Jamaica", 1655, 1885, { ruler: "@britain", wiki: "Colony of Jamaica" }],
  ["Saint Kitts and Nevis (UK)", "Saint Kitts and Nevis", 1400, 1885, { ruler: "@britain" }],
  ["Virgin Islands (Danemark)", "Danish West Indies", 1400, 1885, { ruler: "@denmark" }],
  ["Cuba (Spain)", "Cuba", 1400, 1885, { ruler: "@spain", wiki: "Captaincy General of Cuba" }],
  ["Haiti", "Saint-Domingue", 1659, 1803, { ruler: "@france" }],
  ["Empire of Haiti", "Republic of Haiti", 1807, 1848, { wiki: "Republic of Haiti (1820–1849)" }],
  ["Empire of Haiti", "Republic of Haiti", 1859, 1885, { wiki: "History of Haiti" }],
  ["Argentina", "Argentine Confederation", 1831, 1861],
  ["Argentine Confederation", "Argentina", 1862, 1885],
  ["New South Wales (UK)", "New South Wales", 1788, 1885, { ruler: "@britain", wiki: "Colony of New South Wales" }],
  ["Victoria (UK)", "New South Wales", 1788, 1850, { ruler: "@britain", wiki: "Colony of New South Wales" }],
  ["Victoria (UK)", "Victoria", 1851, 1885, { ruler: "@britain", wiki: "Colony of Victoria" }],
  ["Queensland (UK)", "New South Wales", 1788, 1858, { ruler: "@britain", wiki: "Colony of New South Wales" }],
  ["Queensland (UK)", "Queensland", 1859, 1885, { ruler: "@britain", wiki: "Colony of Queensland" }],
  ["Northern Territory (UK)", "New South Wales", 1825, 1862, { ruler: "@britain", wiki: "Colony of New South Wales" }],
  ["Northern Territory (UK)", "Northern Territory", 1863, 1885, { ruler: "@britain", wiki: "History of the Northern Territory" }],
  ["South Australia (UK)", "South Australia", 1836, 1885, { ruler: "@britain", wiki: "Colony of South Australia" }],
  ["Western Australia (UK)", "Western Australia", 1829, 1885, { ruler: "@britain", wiki: "Swan River Colony" }],
  ["Britany", "Duchy of Brittany", 1400, 1491],
  ["Britany", "Duchy of Brittany", 1492, 1532, { ruler: "@france" }],
  ["Britany", "@france", 1533, 1885],
  ["Duchy of Brittany", "Duchy of Brittany", 1492, 1532, { ruler: "@france" }],
  ["Scotland", "Kingdom of Scotland", 1400, 1706],
  ["Scotland", "@britain", 1707, 1885],
  ["Kingdom of Scotland", "@britain", 1707, 1885],
  ["Sardinia", "Kingdom of Sardinia", 1400, 1707, { ruler: "@spain" }],
  ["Kingdom of Sardinia", "Kingdom of Sardinia", 1516, 1707, { ruler: "@spain" }],
  ["Kingdom of Sardinia", "Kingdom of Sardinia", 1708, 1716, { ruler: "Habsburg Monarchy" }],
  ["Kingdom of Sardinia", "Kingdom of Sardinia", 1717, 1719, { ruler: "@spain" }],
  ["Kingdom of Sardinia", "Kingdom of Sardinia", 1720, 1885, { ruler: "" }],
  ["Sicily", "Kingdom of Sicily", 1516, 1712, { ruler: "@spain" }],
  ["Sicily", "Kingdom of Sicily", 1713, 1719, { ruler: "Duchy of Savoy" }],
  ["Naples", "Kingdom of Naples", 1504, 1706, { ruler: "@spain" }],
  ["House of Savoy", "Duchy of Savoy", 1416, 1720],
  ["County of Savoy", "Duchy of Savoy", 1416, 1720],
  ["Milano (Austria)", "Duchy of Milan", 1714, 1796, { ruler: "Habsburg Monarchy" }],
  ["Lombardy", "Duchy of Milan", 1714, 1796, { ruler: "Habsburg Monarchy" }],
  ["Austrian Empire", "Austrian Netherlands", 1714, 1794, { box: [2, 49, 7, 52.5], ruler: "Habsburg Monarchy" }],
  ["Austrian Empire", "@france", 1795, 1814, { box: [2, 49, 7, 52.5], ruler: "" }],
  ["Habsburg Netherlands", "Spanish Netherlands", 1556, 1714, { ruler: "@spain" }],
  ["House of Habsburg", "Duchy of Austria", 1400, 1452],
  ["House of Habsburg", "Archduchy of Austria", 1453, 1515],
  ["House of Jagiellon", "Poland-Lithuania", 1400, 1568, { wiki: "Jagiellonian dynasty" }],
  ["House of Oldenburg", "Kingdom of Denmark", 1400, 1885],
  ["House of Valois-Anjou", "Duchy of Anjou", 1400, 1480, { box: [-5, 45, 2.5, 50] }],
  ["House of Valois-Anjou", "County of Provence", 1400, 1481, { box: [3, 42, 9, 46], ruler: "" }],
  ["House of Bourbon", "Duchy of Bourbon", 1400, 1527],
  ["Teutonic Knights", "Livonian Order", 1400, 1561, { box: [20, 55.5, 30, 60.5], part: "Livonian Confederation" }],
  ["Teutonic Knights", "Teutonic Order", 1400, 1524],
  ["Teutonic Knights", "Duchy of Prussia", 1525, 1618],
  ["Teutonic Order", "Duchy of Prussia", 1525, 1618],
  ["Kingdom of Cyprus", "Kingdom of Cyprus", 1489, 1570, { ruler: "Republic of Venice" }],
  ["Ryazan", "Grand Principality of Ryazan", 1400, 1521],
  ["Chimu Empire", "Chimú Empire", 1400, 1885],
  ["Mexihcah (Triple Alliance)", "Aztec Triple Alliance", 1400, 1885],
  ["P’urhépecha", "Purépecha Empire", 1400, 1530],
  ["Michoacán", "Purépecha Empire", 1400, 1530],
  ["Swedish Empire", "Kingdom of Sweden", 1721, 1885],
  ["Duchy of Bavaria", "Electorate of Bavaria", 1623, 1805],
  ["Electorate of Württemberg", "Duchy of Württemberg", 1400, 1802],
  ["Electorate of Baden", "Margraviate of Baden", 1400, 1802],
  ["Republic of Florence", "Duchy of Florence", 1532, 1568],
  ["Republic of Florence", "Grand Duchy of Tuscany", 1569, 1885],
  ["Maori", "Māori", 1400, 1840, { people: 1, wiki: "Māori people" }],
  ["Maori", "New Zealand", 1841, 1885, { ruler: "@britain", people: 0, wiki: "Colony of New Zealand" }],
  ["Maoris", "Māori", 1400, 1840, { people: 1, wiki: "Māori people" }],
  ["Maoris", "New Zealand", 1841, 1885, { ruler: "@britain", people: 0, wiki: "Colony of New Zealand" }],
  ["M?ori", "Māori", 1400, 1840, { people: 1, wiki: "Māori people" }],
  ["M?ori", "New Zealand", 1841, 1885, { ruler: "@britain", people: 0, wiki: "Colony of New Zealand" }],
  ["minor Hindu and Buddhist kingdoms", "Minor Hindu and Buddhist kingdoms", 1400, 1885],
  ["central Asian khanates", "Siberians", 1400, 1885, { box: [55, 52, 180, 80], people: 1, wiki: "Indigenous peoples of Siberia" }],
  ["Central Asian khanates", "Siberians", 1400, 1885, { box: [55, 52, 180, 80], people: 1, wiki: "Indigenous peoples of Siberia" }],
  ["Māori", "New Zealand", 1841, 1885, { ruler: "@britain", people: 0, wiki: "Colony of New Zealand" }],
  ["Achaemenid Empire", "Greek city-states", -337, -335, { box: [21, 36.5, 25, 39.5], wiki: "League of Corinth" }],
  ["Goryeo", "Goryeo", 1260, 1293, { ruler: "Mongol Empire", wiki: "Goryeo under Mongol rule" }],
  ["Goryeo", "Goryeo", 1294, 1355, { ruler: "Yuan dynasty", wiki: "Goryeo under Mongol rule" }],
  ["central Asian khanates", "Central Asian khanates", 1400, 1885]
];
const RULER_DROP = { "Mongol Empire": 1368 };
const regimeName = new Map(), regimeRuler = new Map();
for (const [g, r] of Object.entries(REGIMES)) { r.names.forEach((n) => regimeName.set(n, g)); r.names.concat(r.rulers).forEach((n) => regimeRuler.set(n, g)); }
const regimeAt = (g, y) => { const r = REGIMES[g]; if (y < r.from) return null; for (const [to, n] of r.eras) if (y <= to) return n; return null; };
const renamedFrom = new Map();
const noteRename = (from, to) => { if (!renamedFrom.has(to)) renamedFrom.set(to, new Set()); renamedFrom.get(to).add(from); };
const SMR_CORE = ["San Marino", "Borgo Maggiore", "Acquaviva", "Chiesanuova", "Domagnano"];
const HK_ISLAND = ["Central and Western", "Wan Chai", "Eastern", "Southern"], HK_KOWLOON = ["Yau Tsim Mong", "Kowloon City"], CANTON = [113.26, 23.13];
// Macau's limits, roughly: the border at the Portas do Cerco, the water between the new zone and Zhuhai's port on the bridge's
// island, the open sea, and the channel between Taipa, Cotai, and Coloane and Hengqin, up the Inner Harbour. Only to tell
// Macau's made land from its neighbours' by each piece's middle, so a few hundred metres either way do not matter.
const MACAU_LIMITS = [[113.528, 22.2165], [113.553, 22.2165], [113.56, 22.2135], [113.5665, 22.2075], [113.6, 22.2075], [113.61, 22.16], [113.61, 22.095], [113.55, 22.095], [113.548, 22.105], [113.546, 22.125], [113.5475, 22.14], [113.54, 22.148], [113.534, 22.158], [113.531, 22.17], [113.529, 22.19], [113.527, 22.205], [113.528, 22.2165]];
const HK_MADE = { place: "Hong Kong" }, MACAU_MADE = { place: "Macau", within: MACAU_LIMITS };
const SMALL = [
  // Before Liechtenstein: the County of Vaduz (today's Oberland) and the Lordship of Schellenberg (the Unterland), both held by the
  // counts of Hohenems from 1613, Schellenberg sold to Prince Johann Adam Andreas of Liechtenstein on 18 January 1699 and Vaduz on
  // 22 February 1712, and the two united as the Principality of Liechtenstein by Charles VI on 23 January 1719. From 1648, when
  // the medieval bridge (which draws them as members of the Empire) ends. All three are members of the Holy Roman Empire to 1806.
  { name: "County of Vaduz", shape: { c: "LIE", n: ["Vaduz", "Balzers", "Planken", "Schaan", "Triesen", "Triesenberg"] }, gapKm: 4, part: { name: "Holy Roman Empire", to: 1806 }, periods: [["1648-01-01", "1719-01-22", "state"]] },
  { name: "Lordship of Schellenberg", shape: { c: "LIE", n: ["Eschen", "Gamprin", "Mauren", "Ruggell", "Schellenberg"] }, gapKm: 4, part: { name: "Holy Roman Empire", to: 1806 }, periods: [["1648-01-01", "1719-01-22", "state"]] },
  { name: "Liechtenstein", shape: { c: "LIE" }, gapKm: 4, part: { name: "Holy Roman Empire", to: 1806 }, wiki: "Liechtenstein", periods: [["1719-01-23", CS_TO, "state"]] },
  { name: "Monaco", shape: { c: "MCO" }, periods: [["1419-01-01", "1792-12-31", "state"], ["1814-05-30", "1860-12-31", "protectorate", TURIN], ["1861-01-01", CS_TO, "state"]] },
  { name: "San Marino", gapKm: 4, shape: { c: "SMR", n: SMR_CORE }, periods: [["1400-01-01", "1462-12-31", "state"]] },
  { name: "San Marino", gapKm: 4, shape: { c: "SMR", n: SMR_CORE.concat(["Fiorentino", "Montegiardino", "Serravalle"]) }, periods: [["1463-01-01", "1463-12-31", "state"]] },
  { name: "San Marino", gapKm: 4, shape: { c: "SMR" }, periods: [["1464-01-01", CS_TO, "state"]] },
  // Andorra throughout: Napoleon's decree of 26 January 1812 putting it in France's département of the Sègre is drawn in the zones
  // of control (tools/napoleonic.mjs), not on the main map, as no treaty confirmed it.
  { name: "Andorra", shape: { c: "AND" }, gapKm: 4, periods: [["1400-01-01", CS_TO, "state"]] },
  { name: "Vatican City", shape: { c: "VAT" }, periods: [["1929-06-07", CS_TO, "state"]] },
  { name: "Isle of Man", shape: { c: "IMN" }, periods: [["1400-01-01", CS_TO, "dependency", LONDON]] },
  { name: "Jersey", shape: { c: "JEY" }, periods: [["1400-01-01", "1460-12-31", "dependency", LONDON], ["1461-01-01", "1467-12-31", "occupied", PARIS], ["1468-01-01", "1940-06-30", "dependency", LONDON], ["1940-07-01", "1945-05-07", "occupied", BERLIN], ["1945-05-08", CS_TO, "dependency", LONDON]] },
  { name: "Guernsey", shape: { c: "GGY" }, wiki: "Bailiwick of Guernsey", periods: [["1400-01-01", "1940-06-29", "dependency", LONDON], ["1940-06-30", "1945-05-07", "occupied", BERLIN], ["1945-05-08", CS_TO, "dependency", LONDON]] },
  // Natural Earth's Gibraltar is six points that stop 1.5 km short of the border with Spain, leaving the north of the town and the isthmus in Spain; this outline follows the border fence (36.156° N), the airport, the harbour moles, and the coast round Europa Point.
  { name: "Gibraltar", shape: { c: "GIB", ring: [[-5.359, 36.1557], [-5.35, 36.156], [-5.3425, 36.1548], [-5.342, 36.148], [-5.342, 36.1425], [-5.3405, 36.1327], [-5.3398, 36.125], [-5.3415, 36.116], [-5.3455, 36.1095], [-5.349, 36.111], [-5.353, 36.117], [-5.3555, 36.1215], [-5.359, 36.129], [-5.3615, 36.135], [-5.363, 36.142], [-5.3645, 36.146], [-5.364, 36.1515], [-5.359, 36.1557]] }, periods: [["1704-08-04", CS_TO, "colony", LONDON]] },
  // Hong Kong and Macau (Noah, 6 December 2026; LEDGER "1557–2026 | the Pearl River's mouth"). Hong Kong Island from 26 January 1841;
  // Kowloon south of Boundary Street from the Convention of Peking, 24 October 1860 (not the five districts of today's Kowloon:
  // New Kowloon, north of the street, came with the lease of 1898); the New Territories from 1 July 1898. Macau is the peninsula
  // alone until the Portuguese occupied Taipa in 1851 and Coloane in 1864 (Natural Earth draws the two islands and the Cotai
  // fill between them as one, cut here at 22.146° N; the fill is sea until the land was made, see tools/reclaimed.json).
  // Their land that no source covers goes to whoever holds Canton (`owner`), before, beside, and after the colonies, and the
  // land's own coast is fitted to their outlines (`coast`, where the land is written). The owner's shape at Macau takes in all
  // the made land in Macau's box, Hengqin's and Zhuhai's too, so that it is on the land and China's.
  { name: "Hong Kong", shape: { c: "HKG", n: HK_ISLAND }, wiki: "British Hong Kong", periods: [["1841-01-26", "1860-10-23", "colony", LONDON]] },
  { name: "Hong Kong", shape: { c: "HKG", n: HK_ISLAND.concat(HK_KOWLOON), box: [[113.9, 22.1, 114.4, 22.3], [114.15, 22.28, 114.22, 22.3265]] }, wiki: "British Hong Kong", periods: [["1860-10-24", "1898-06-30", "colony", LONDON]] },
  { name: "Hong Kong", shape: { c: "HKG", made: HK_MADE }, wiki: "British Hong Kong", periods: [["1898-07-01", "1941-12-24", "colony", LONDON], ["1941-12-25", "1945-08-29", "occupied", TOKYO], ["1945-08-30", "1997-06-30", "colony", LONDON]] },
  { name: "Macau", shape: { c: "MAC", made: MACAU_MADE, box: [[113.5, 22.17, 113.62, 22.25]] }, wiki: "Portuguese Macau", periods: [["1557-01-01", "1850-12-31", "colony", LISBON]] },
  { name: "Macau", shape: { c: "MAC", made: MACAU_MADE, box: [[113.5, 22.146, 113.62, 22.25]] }, wiki: "Portuguese Macau", periods: [["1851-01-01", "1863-12-31", "colony", LISBON]] },
  { name: "Macau", shape: { c: "MAC", made: MACAU_MADE }, wiki: "Portuguese Macau", periods: [["1864-01-01", "1999-12-19", "colony", LISBON]] },
  { name: "", owner: CANTON, shape: { c: "HKG", made: HK_MADE }, coast: { km: 3, beside: "CHN" }, periods: [["1400-01-01", CS_TO, "state", null, "fill"]] },
  { name: "", owner: CANTON, shape: { c: "MAC", made: { place: "Macau" } }, coast: { km: 2, beside: "CHN" }, periods: [["1400-01-01", CS_TO, "state", null, "fill"]] },
  { name: "Portuguese India", shape: { n: ["Goa"] }, periods: [["1510-11-25", "1961-12-18", "colony", LISBON]] },
  { name: "Faroe Islands", shape: { c: "FRO" }, periods: [["1400-01-01", "1814-01-13", "dependency", BERGEN], ["1814-01-14", "1940-04-11", "dependency", COPENHAGEN], ["1940-04-12", "1945-09-16", "occupied", LONDON], ["1945-09-17", CS_TO, "dependency", COPENHAGEN]] },
  { name: "Bahrain", shape: { c: "BHR" }, wiki: "History of Bahrain (1783–1971)", periods: [["1886-01-01", "1971-08-14", "protectorate", LONDON, "fill"]] },
  { name: "Kuwait", shape: { c: "KWT" }, wiki: "Sheikhdom of Kuwait", periods: [["1899-01-23", "1961-06-18", "protectorate", LONDON, "fill"]] },
  { name: "Qatar", shape: { c: "QAT" }, wiki: "Qatar under Ottoman rule", periods: [["1886-01-01", "1915-12-31", "dependency", ISTANBUL, "fill"]] },
  // The Danish West Indies (Saint Thomas, Saint John, and Saint Croix), which historical-basemaps draws from 1886 as "United States
  // Virgin Islands" with no owner, so that they stood as an independent state to 1942: Denmark's until the transfer of 31 March 1917
  // (the treaty of 4 August 1916), the United States' from that day. CARRY keeps the Danish name to the transfer.
  { name: "United States Virgin Islands", shape: { c: "VIR" }, periods: [["1886-01-01", "1917-03-30", "colony", COPENHAGEN], ["1917-03-31", CS_TO, "dependency", WASHINGTON]] },
  // The British islands of the Lesser Antilles and the other small British territories of the Caribbean, which historical-basemaps
  // draws on some of its maps only (Saint Lucia, Saint Vincent, and Grenada were blank from 1886 to 1906, and every one of them
  // from 1953 to 1976, the map of 1960 leaving them out) and the British Virgin Islands and the Caymans on none: the United
  // Kingdom's colonies from 1886, and states from their independence (Grenada 7 February 1974, Dominica 3 November 1978, Saint
  // Lucia 22 February 1979, Saint Vincent 27 October 1979, Antigua and Barbuda 1 November 1981, Saint Kitts and Nevis 19 September
  // 1983). Their years as associated states (1967 or 1969 to independence) are drawn as the colony's.
  { name: "Saint Lucia", shape: { c: "LCA" }, periods: [["1886-01-01", "1979-02-21", "colony", LONDON, "fill"], ["1979-02-22", CS_TO, "state", null, "fill"]] },
  { name: "Saint Vincent and the Grenadines", shape: { c: "VCT" }, periods: [["1886-01-01", "1979-10-26", "colony", LONDON, "fill"], ["1979-10-27", CS_TO, "state", null, "fill"]] },
  { name: "Grenada", shape: { c: "GRD" }, periods: [["1886-01-01", "1974-02-06", "colony", LONDON, "fill"], ["1974-02-07", CS_TO, "state", null, "fill"]] },
  { name: "Dominica", shape: { c: "DMA" }, periods: [["1886-01-01", "1978-11-02", "colony", LONDON, "fill"], ["1978-11-03", CS_TO, "state", null, "fill"]] },
  { name: "Antigua and Barbuda", shape: { c: "ATG" }, periods: [["1886-01-01", "1981-10-31", "colony", LONDON, "fill"], ["1981-11-01", CS_TO, "state", null, "fill"]] },
  { name: "Saint Kitts and Nevis", shape: { c: "KNA" }, periods: [["1886-01-01", "1983-09-18", "colony", LONDON, "fill"], ["1983-09-19", CS_TO, "state", null, "fill"]] },
  { name: "Montserrat", shape: { c: "MSR" }, periods: [["1886-01-01", CS_TO, "colony", LONDON, "fill"]] },
  { name: "Anguilla", shape: { c: "AIA" }, periods: [["1886-01-01", CS_TO, "colony", LONDON, "fill"]] },
  { name: "British Virgin Islands", shape: { c: "VGB" }, periods: [["1886-01-01", CS_TO, "colony", LONDON, "fill"]] },
  { name: "Cayman Islands", shape: { c: "CYM" }, periods: [["1886-01-01", CS_TO, "colony", LONDON, "fill"]] },
  { name: "Turks and Caicos Islands", shape: { c: "TCA" }, periods: [["1886-01-01", CS_TO, "colony", LONDON, "fill"]] },
  { name: "Greenland", shape: { c: "GRL" }, periods: [["1721-07-03", "1953-06-04", "colony", COPENHAGEN, "fill"], ["1953-06-05", CS_TO, "dependency", COPENHAGEN, "fill"]] },
  { name: "Svalbard", shape: { n: ["Svalbard"] }, periods: [["1925-08-14", CS_TO, "dependency", OSLO, "fill"]] },
  { name: "Bermuda", shape: { c: "BMU" }, periods: [["1612-07-11", CS_TO, "colony", LONDON, "fill"]] },
  { name: "Samoa", shape: { c: "WSM" }, periods: [["1886-01-01", "1900-02-28", "state", null, "fill"], ["1962-01-01", CS_TO, "state", null, "fill"]] },
  { name: "Samoa", shape: { c: "ASM" }, periods: [["1886-01-01", "1900-04-16", "state", null, "fill"]] },
  { name: "American Samoa", shape: { c: "ASM" }, periods: [["1900-04-17", CS_TO, "dependency", WASHINGTON, "fill"]] },
  { name: "Ottoman Empire", shape: { c: "SAU", n: ["Tabuk", "Al Madinah", "Makkah", "Al Bahah"] }, periods: [["1886-01-01", "1916-06-09", "state", null, "fill"]] },
  { name: "Kingdom of Hejaz", shape: { c: "SAU", n: ["Tabuk", "Al Madinah", "Makkah", "Al Bahah"] }, periods: [["1916-06-10", "1925-12-19", "state", null, "fill"]] },
  { name: "German Samoa", shape: { c: "WSM" }, periods: [["1900-03-01", "1914-08-29", "colony", BERLIN, "fill"]] },
  { name: "Western Samoa", shape: { c: "WSM" }, wiki: "Western Samoa Trust Territory", periods: [["1914-08-30", "1961-12-31", "mandate", WELLINGTON, "fill"]] },
  { name: "Tonga", shape: { c: "TON" }, periods: [["1886-01-01", "1900-05-17", "state", null, "fill"], ["1900-05-18", "1970-06-03", "protectorate", LONDON, "fill"], ["1970-06-04", CS_TO, "state", null, "fill"]] },
  { name: "New Hebrides", shape: { c: "VUT" }, periods: [["1906-10-20", "1980-07-29", "dependency", LONDON, "fill"]] },
  { name: "Vanuatu", shape: { c: "VUT" }, periods: [["1980-07-30", CS_TO, "state", null, "fill"]] },
  { name: "Kerguelen Islands", shape: { c: "ATF", n: ["Archipel des Kerguelen"] }, periods: [["1893-01-01", CS_TO, "colony", PARIS, "fill"]] },
  { name: "Falkland Islands", shape: { c: "FLK" }, periods: [["1886-01-01", "1982-04-01", "colony", LONDON, "fill"], ["1982-04-02", "1982-06-14", "occupied", BUENOS_AIRES, "fill"], ["1982-06-15", CS_TO, "colony", LONDON, "fill"]] },
  { name: "South Georgia", shape: { c: "SGS" }, wiki: "South Georgia and the South Sandwich Islands", periods: [["1886-01-01", "1982-04-02", "colony", LONDON, "fill"], ["1982-04-03", "1982-04-25", "occupied", BUENOS_AIRES, "fill"], ["1982-04-26", CS_TO, "colony", LONDON, "fill"]] },
  { name: "German New Guinea", shape: { c: "PNG", n: ["North Solomons"] }, periods: [["1886-01-01", "1914-11-10", "colony", BERLIN, "fill"]] },
  { name: "Soviet Union", shape: { c: "RUS", n: ["Arkhangel'sk", "Krasnoyarsk"], box: [[35, 79.4, 70, 82.5], [88, 77.8, 108, 81.5]] }, periods: [["1926-04-15", "1991-12-25", "state", null, "fill"]] },
  { name: "Russia", shape: { c: "RUS", n: ["Arkhangel'sk", "Krasnoyarsk"], box: [[35, 79.4, 70, 82.5], [88, 77.8, 108, 81.5]] }, periods: [["1991-12-26", CS_TO, "state", null, "fill"]] },
  { name: "Japan", shape: { c: "RUS", n: ["Sakhalin"], box: [[145.3, 43.2, 157, 51]] }, wiki: "Kuril Islands", periods: [["1886-01-01", "1945-09-04", "state", null, "fill"]] },
  { name: "Soviet Union", shape: { c: "RUS", n: ["Sakhalin"], box: [[145.3, 43.2, 157, 51]] }, wiki: "Kuril Islands", periods: [["1945-09-05", "1991-12-25", "state", null, "fill"]] },
  { name: "Russia", shape: { c: "RUS", n: ["Sakhalin"], box: [[145.3, 43.2, 157, 51]] }, wiki: "Kuril Islands", periods: [["1991-12-26", CS_TO, "state", null, "fill"]] }
];
const SMALL_KEEP_KM2 = 3000;
const SMALL_STATUS = { state: 0, colony: 1, protectorate: 2, mandate: 3, occupied: 4, dependency: 5 };
const neAll = JSON.parse(readFileSync(nePath, "utf8")).features;
const neUnits = neAll.filter((f) => SMALL.some((s) => (!s.shape.c || s.shape.c === f.properties.adm0_a3) && (!s.shape.n || s.shape.n.includes(f.properties.name))));
const RECLAIMED = JSON.parse(readFileSync(resolve(here, "reclaimed.json"), "utf8"));
const midInRing = ([x, y], ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
const smallShape = (sh) => {
  if (sh.ring) return rewind([[sh.ring]]);
  const feats = neUnits.filter((f) => (!sh.c || f.properties.adm0_a3 === sh.c) && (!sh.n || sh.n.includes(f.properties.name)));
  if (!feats.length || (sh.n && feats.length !== sh.n.length)) throw new Error("SMALL: Natural Earth units missing for " + JSON.stringify(sh));
  // `made` adds the land made since Natural Earth's outline that Landsat shows (the last stage's `plus` of a place in
  // tools/reclaimed.json), where its middle lies inside the ring `within`, if one is given: Chek Lap Kok's and Kowloon's
  // fills, and at Macau the east of Cotai, the airport, and the new zones, but not Hengqin's and Zhuhai's shores beside them. The pieces' holes (ponds, and shadows in a picture) are filled.
  const made = sh.made ? RECLAIMED[sh.made.place].states.at(-1).plus.filter((poly) => { const b = boxOf([poly]); return !sh.made.within || midInRing([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], sh.made.within); }).map((poly) => poly.slice(0, 1)) : [];
  const all = rewind(clip.union(...feats.map((f) => polysOf(f.geometry)), ...made.map((poly) => [poly])));
  if (!sh.box) return all;
  const boxes = sh.box.map(([x0, y0, x1, y1]) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]);
  const cut = rewind(clip.intersection(all, clip.union(...boxes)));
  if (!cut.length) throw new Error("SMALL: nothing inside the boxes for " + JSON.stringify(sh));
  return cut;
};
const smallPolys = SMALL.map((s) => smallShape(s.shape));
const yearsOf = (from, to) => [+from.slice(0, 4), +to.slice(0, 4) - (to.slice(5) === "12-31" ? 0 : 1)];
function rulerSplit(ref, first, last, list, nameOf) {
  if (!ref) return [{ first, last, ruler: "" }];
  const hits = list.filter((s) => s.last >= first && s.first <= last && s.box[0] <= ref[0] && ref[0] <= s.box[2] && s.box[1] <= ref[1] && ref[1] <= s.box[3] && d3.geoContains({ type: "MultiPolygon", coordinates: s.polys }, ref));
  const cuts = new Set([first]);
  hits.forEach((s) => { if (s.first > first) cuts.add(s.first); if (s.last + 1 <= last) cuts.add(s.last + 1); });
  const bounds = [...cuts].sort((a, b) => a - b), res = [];
  bounds.forEach((s, k) => {
    const e = k + 1 < bounds.length ? bounds[k + 1] - 1 : last;
    const h = hits.find((x) => x.first <= s && s <= x.last && !x.small);
    const ruler = h ? nameOf(h) : "";
    const prev = res[res.length - 1];
    if (prev && prev.ruler === ruler) prev.last = e; else res.push({ first: s, last: e, ruler });
  });
  return res;
}
let smallGaps = 0;
const boxMemo = new WeakMap();
const freshBox = (polys) => { let b = boxMemo.get(polys); if (!b) { b = boxOf(polys); boxMemo.set(polys, b); } return b; };
function fillSmallGaps(list) {
  const out = [];
  for (const sm of list) {
    const def = sm.small && SMALL.find((d) => d.name === sm.name && d.gapKm);
    if (!def) { out.push(sm); continue; }
    const ring = rewind(polysOf(turfBuf({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: sm.polys } }, def.gapKm, { units: "kilometers", steps: 8 }).geometry));
    const rb = boxOf(ring), near = list.filter((o) => o !== sm && o.last >= sm.first && o.first <= sm.last && boxHit(freshBox(o.polys), rb));
    const cuts = [...new Set([sm.first, ...near.flatMap((o) => [o.first, o.last + 1]).filter((t) => t > sm.first && t <= sm.last)])].sort((a, b) => a - b);
    let prev = null;
    cuts.forEach((a, k) => {
      const b = k + 1 < cuts.length ? cuts[k + 1] - 1 : sm.last;
      const others = near.filter((o) => o.first <= a && a <= o.last).map((o) => o.polys);
      const gap = others.length ? tryClip(clip.difference, ring, ...others) : null;
      const bits = (gap || []).filter((q) => polyKm2(q) >= 0.01);
      const key = JSON.stringify(bits);
      if (prev && prev.key === key) { prev.span.last = b; return; }
      const span = { ...sm, first: a, last: b, uid: k ? uidNext++ : sm.uid, geoHash: undefined };
      if (bits.length) { span.polys = unionSafe(sm.polys, [rewind(bits)]); span.box = boxOf(span.polys); span.cells = undefined; smallGaps += km2Of(bits); }
      out.push(span);
      prev = { key, span };
    });
  }
  return out;
}
function addSmall(list, timeOf, nameOf) {
  const carves = [], fills = [];
  SMALL.forEach((s, i) => s.periods.forEach(([from, to, status, ref, mode]) => {
    const t = timeOf(from, to);
    if (!t) return;
    (mode === "fill" ? fills : carves).push({ s, polys: smallPolys[i], first: t[0], last: t[1], status, ref });
  }));
  const piece = (x, first, last, ruler, polys) => withBox({ name: x.s.name, ruler, part: "", people: 0, b: 3, status: ruler ? SMALL_STATUS[x.status] : 0, first, last, polys, wiki: x.s.wiki || x.s.name, src: "small", small: true, keep: km2Of(polys) < SMALL_KEEP_KM2 });
  for (const x of carves) {
    const parts = rulerSplit(x.ref, x.first, x.last, list, nameOf);
    for (const p of parts) {
      // A member of a larger body (the Holy Roman Empire) over its years: the span parted where the membership ends.
      const pt = x.s.part, cuts = pt && p.first <= pt.to && p.last > pt.to ? [[p.first, pt.to], [pt.to + 1, p.last]] : [[p.first, p.last]];
      for (const [a, b] of cuts) {
        const sm = piece(x, a, b, p.ruler, x.polys);
        if (pt && b <= pt.to) sm.part = pt.name;
        list = carve(list, sm);
        list.push(sm);
      }
    }
  }
  // An entry with an `owner` point is not a territory of its own: its land that nothing covers goes, for each stretch of
  // time, to whoever holds that point, under that state's name, so it joins the state on the map.
  const owned = (name, first, last, polys) => withBox({ name, ruler: "", part: "", people: 0, b: 3, status: 0, first, last, polys, wiki: name, src: "small", small: true, keep: true, noLabel: true });
  for (const x of fills) {
    const parts = rulerSplit(x.s.owner || x.ref, x.first, x.last, list, nameOf);
    for (const p of parts) {
      if (x.s.owner && !p.ruler) continue;
      for (const r of cutOver(x.polys, boxOf(x.polys), p.first, p.last, list, cellOpt(x.polys, 0))) if (r.polys.length) list.push(x.s.owner ? owned(p.ruler, r.first, r.last, r.polys) : piece(x, r.first, r.last, p.ruler, r.polys));
    }
  }
  return list;
}

const DISPUTES = [
  { name: "Jammu and Kashmir", units: ["Jammu and Kashmir"], periods: [["1947-10-27", CS_TO, "India", ["India", "Pakistan"]]] },
  { name: "Azad Kashmir", units: ["Azad Kashmir"], periods: [["1947-10-27", CS_TO, "Pakistan", ["Pakistan", "India"]]] },
  { name: "Gilgit-Baltistan", units: ["Gilgit-Baltistan"], periods: [["1947-11-16", CS_TO, "Pakistan", ["Pakistan", "India"]]] },
  { name: "Siachen Glacier", units: ["Siachen Glacier"], periods: [["1984-04-13", CS_TO, "India", ["India", "Pakistan"]]] },
  { name: "Aksai Chin", units: ["Aksai Chin"], periods: [["1959-01-23", CS_TO, "China", ["China", "India"]]] },
  { name: "Shaksam Valley", units: ["Shaksam Valley"], periods: [["1963-03-02", CS_TO, "China", ["China", "India"]]] },
  { name: "North-East Frontier Agency", units: ["Arunachal Pradesh"], wiki: "North-East Frontier Agency", periods: [["1959-01-23", "1972-01-20", "India", ["India", "China"]]] },
  { name: "Arunachal Pradesh", units: ["Arunachal Pradesh"], periods: [["1972-01-21", CS_TO, "India", ["India", "China"]]] },
  { name: "Western Sahara", units: ["W. Sahara"], periods: [["1976-02-27", "1979-08-04", "", ["Morocco", "Mauritania", "Sahrawi Republic"]], ["1979-08-05", CS_TO, "", ["Morocco", "Sahrawi Republic"]]] },
  { name: "Somaliland", units: ["Somaliland"], periods: [["1991-05-18", CS_TO, "", ["Somaliland", "Somalia"]]] },
  { name: "Guayana Esequiba", units: ["West of Essequibo River"], periods: [["1966-05-26", CS_TO, "Guyana", ["Guyana", "Venezuela"]]] },
  { name: "Donetsk Oblast", units: ["Donetsk People's Republic"], ne: { adm0: "UKR", within: "369", units: ["Donets'k"] }, wiki: "Russian annexation of Donetsk, Kherson, Luhansk and Zaporizhzhia oblasts", periods: [["2022-09-30", CS_TO, "", ["Russia", "Ukraine"]]] },
  { name: "Luhansk Oblast", units: ["Luhansk People's Republic"], ne: { adm0: "UKR", within: "369", units: ["Luhans'k"] }, wiki: "Russian annexation of Donetsk, Kherson, Luhansk and Zaporizhzhia oblasts", periods: [["2022-09-30", CS_TO, "", ["Russia", "Ukraine"]]] },
  { name: "Zaporizhzhia Oblast", units: [], ne: { adm0: "UKR", within: "369", units: ["Zaporizhzhya"] }, wiki: "Russian annexation of Donetsk, Kherson, Luhansk and Zaporizhzhia oblasts", periods: [["2022-09-30", CS_TO, "", ["Russia", "Ukraine"]]] },
  { name: "Kherson Oblast", units: [], ne: { adm0: "UKR", within: "369", units: ["Kherson"] }, wiki: "Russian annexation of Donetsk, Kherson, Luhansk and Zaporizhzhia oblasts", periods: [["2022-09-30", CS_TO, "", ["Russia", "Ukraine"]]] },
  { name: "Crimea", units: ["Crimea"], wiki: "Annexation of Crimea by the Russian Federation", periods: [["2014-03-18", CS_TO, "Russia", ["Russia", "Ukraine"]]] },
  { name: "Donetsk People's Republic", units: ["Donetsk People's Republic"], periods: [["2014-05-11", "2022-09-29", "", ["Donetsk People's Republic", "Ukraine"]]] },
  { name: "Luhansk People's Republic", units: ["Luhansk People's Republic"], periods: [["2014-05-11", "2022-09-29", "", ["Luhansk People's Republic", "Ukraine"]]] },
  { name: "Artsakh", units: ["Artsakh"], ne: { adm0: "AZE", within: "373", units: [] }, wiki: "Republic of Artsakh", periods: [["2020-11-10", "2023-09-19", "", ["Artsakh", "Azerbaijan"]], ["2023-09-20", "2023-12-31", "Azerbaijan", ["Azerbaijan", "Artsakh"]]] },
  { name: "Golan Heights", units: ["Golan Heights"], periods: [["1967-06-10", CS_TO, "Israel", ["Israel", "Syria"]]] },
  { name: "Sinai Peninsula", units: [], ne: { adm0: "EGY", within: "666", gained: true, units: ["Shamal Sina'", "Janub Sina'", "As Suways", "Al Isma`iliyah", "Bur Sa`id"] }, wiki: "Israeli occupation of the Sinai Peninsula", periods: [["1967-06-10", "1979-05-25", "Israel", ["Israel", "Egypt"]]] },
  { name: "West Bank", units: ["West Bank"], wiki: "Israeli-occupied territories", periods: [["1967-06-10", "1988-07-30", "Israel", ["Israel", "Jordan"]], ["1988-07-31", CS_TO, "Israel", ["Israel", "Palestine"]]] },
  // Gaza, apart from Israel (CShapes draws it in Israel from 1967): held by Israel from the Six-Day War to the end of its
  // disengagement, then governed by the Palestinians (the Palestinian Authority, Hamas from June 2007), and disputed throughout.
  { name: "Gaza Strip", units: ["Gaza"], periods: [["1967-06-10", "2005-09-11", "Israel", ["Israel", "Palestine"]], ["2005-09-12", CS_TO, "", ["Palestine", "Israel"]]] },
  { name: "Halaib Triangle", units: ["Halayib Triangle"], periods: [["1958-02-01", CS_TO, "", ["Egypt", "Sudan"]]] },
  { name: "Southern Kuril Islands", units: ["Kuril Is."], wiki: "Kuril Islands dispute", periods: [["1945-09-05", "1991-12-25", "Soviet Union", ["Soviet Union", "Japan"]], ["1991-12-26", CS_TO, "Russia", ["Russia", "Japan"]]] },
  { name: "Abyei", units: ["Abyei"], periods: [["2011-07-09", CS_TO, "", ["Sudan", "South Sudan"]]] },
  { name: "Ilemi Triangle", units: ["Ilemi Triangle"], periods: [["1963-12-12", "2011-07-08", "Kenya", ["Kenya", "Sudan"]], ["2011-07-09", CS_TO, "Kenya", ["Kenya", "South Sudan"]]] },
  { name: "Northern Cyprus", units: ["N. Cyprus"], periods: [["1974-08-16", CS_TO, "", ["Northern Cyprus", "Cyprus"]]] },
  { name: "Abkhazia", units: ["Abkhazia"], periods: [["1993-09-30", CS_TO, "", ["Abkhazia", "Georgia"]]] },
  { name: "South Ossetia", units: ["South Ossetia"], periods: [["1992-06-24", CS_TO, "", ["South Ossetia", "Georgia"]]] },
  { name: "Transnistria", units: ["Transnistria"], periods: [["1992-07-21", CS_TO, "", ["Transnistria", "Moldova"]]] },
  { name: "Kosovo", units: ["Kosovo"], periods: [["2008-02-17", CS_TO, "Kosovo", ["Kosovo", "Serbia"]]] }
];
// A Natural Earth unit that DISPUTES draws whole as a disputed region (`ne.units`: Kherson, as Kherson Oblast), by its
// state's code and its name. Not a region that is only the part of its units a state gained (`ne.gained`: the Sinai's
// governorates on the canal reach its west bank, which Israel never held).
const REGION_OF = new Map(DISPUTES.flatMap((d) => (d.ne && !d.ne.gained ? d.ne.units.map((u) => [d.ne.adm0 + "|" + u, d.name]) : [])));
const regionOfUnit = (f) => REGION_OF.get(f.properties.adm0_a3 + "|" + f.properties.name) || null;
const regionUnits = neAll.filter(regionOfUnit).flatMap((f) => polysOf(f.geometry).map((poly) => ({ name: f.properties.admin, region: regionOfUnit(f), polys: [poly], box: boxOf([poly]) })));
const disputedPath = resolve(dirname(nePath), "ne_10m_admin_0_disputed_areas.geojson");
const disputedUnits = existsSync(disputedPath) ? JSON.parse(readFileSync(disputedPath, "utf8")).features : null;
if (!disputedUnits) console.warn("Natural Earth's disputed areas not found beside the states and provinces, so DISPUTES is not applied: " + disputedPath);
function withinHost(d, shape, a, list) {
  const host = list.filter((x) => x.cs && String(x.cs.p.gwcode) === d.ne.within && x.first <= a && a <= x.last);
  if (!host.length) throw new Error("DISPUTES: no span of " + d.ne.within + " on the first day of " + d.name);
  let land = rewind(clip.union(...host.map((x) => x.polys)));
  if (d.ne.gained) {
    const before = list.filter((x) => x.cs && String(x.cs.p.gwcode) === d.ne.within && x.first <= a - 1 && a - 1 <= x.last);
    if (before.length) land = rewind(clip.difference(land, clip.union(...before.map((x) => x.polys))));
  }
  const units = neAll.filter((f) => f.properties.adm0_a3 === d.ne.adm0).map((f) => ({ mine: d.ne.units.includes(f.properties.name), polys: rewind(polysOf(f.geometry)) }));
  const tryBoth = (op, ...args) => { try { return op(...args); } catch (e) { return op(...args.map(snapPolys)); } };
  const inside = rewind(tryBoth(clip.intersection, land, shape));
  let rest = [];
  try { rest = rewind(tryBoth(clip.difference, land, tryBoth(clip.union, ...units.map((u) => u.polys)), shape)); } catch (e) { console.warn("DISPUTES " + d.name + ": the land outside Natural Earth's units could not be found (" + e.message.slice(0, 80) + "), so only the land within them is drawn"); }
  const box = boxOf(shape), pts = units.map((u) => u.polys.flatMap((poly) => poly[0]));
  const STEP = 0.05, cells = [];
  for (const q of rest) {
    const qb = boxOf([q]);
    if (qb[2] < box[0] - 0.5 || qb[0] > box[2] + 0.5 || qb[3] < box[1] - 0.5 || qb[1] > box[3] + 0.5) continue;
    if (qb[2] - qb[0] <= STEP && qb[3] - qb[1] <= STEP) { cells.push(q); continue; }
    for (let x = Math.floor(qb[0] / STEP) * STEP; x < qb[2]; x += STEP) for (let y = Math.floor(qb[1] / STEP) * STEP; y < qb[3]; y += STEP) {
      try { cells.push(...clip.intersection([q], [[[[x, y], [x + STEP, y], [x + STEP, y + STEP], [x, y + STEP], [x, y]]]])); } catch (e) {}
    }
  }
  const added = rewind(cells).filter((q) => {
    const ring = q[0], c = [ring.reduce((t, v) => t + v[0], 0) / ring.length, ring.reduce((t, v) => t + v[1], 0) / ring.length];
    if (c[0] < box[0] - 0.5 || c[0] > box[2] + 0.5 || c[1] < box[1] - 0.5 || c[1] > box[3] + 0.5) return false;
    const kx = Math.cos((c[1] * Math.PI) / 180);
    let best = -1, bd = Infinity;
    pts.forEach((list, i) => { for (const v of list) { const dd = ((v[0] - c[0]) * kx) ** 2 + (v[1] - c[1]) ** 2; if (dd < bd) { bd = dd; best = i; } } });
    return best >= 0 && units[best].mine;
  });
  const polys = added.length ? rewind(tryBoth(clip.union, inside, added)) : inside;
  console.log("DISPUTES " + d.name + ": " + Math.round(km2Of(inside)) + " km² of " + d.ne.within + "'s span within Natural Earth's units, " + added.length + " pieces (" + Math.round(km2Of(added)) + " km²) of its land outside every unit added as nearest to them");
  return polys;
}
function addDisputes(list) {
  if (!disputedUnits) return list;
  const hosted = new Map();
  // A fast build (CHRONIA_MODERN) draws only the disputes in its box.
  const inFast = (d) => !FAST_MODERN || disputedUnits.some((f) => d.units.includes(String(f.properties.BRK_NAME).replace(/^\uFEFF/, "")) && naKeep(f.geometry)) || (d.ne && neAll.some((f) => f.properties.adm0_a3 === d.ne.adm0 && d.ne.units.includes(f.properties.name) && naKeep(f.geometry)));
  for (const d of DISPUTES) {
    if (!d.ne || !d.ne.within || !inFast(d)) continue;
    const feats = disputedUnits.filter((f) => d.units.includes(String(f.properties.BRK_NAME).replace(/^\uFEFF/, "")));
    const neFeats = neAll.filter((f) => f.properties.adm0_a3 === d.ne.adm0 && d.ne.units.includes(f.properties.name));
    const shape = rewind(clip.union(...feats.concat(neFeats).map((f) => polysOf(f.geometry))));
    for (const [from] of d.periods) hosted.set(d.name + "|" + from, withinHost(d, shape, Math.max(0, dayOf(from)), list));
  }
  for (const d of DISPUTES) {
    if (!inFast(d)) continue;
    const feats = disputedUnits.filter((f) => d.units.includes(String(f.properties.BRK_NAME).replace(/^\uFEFF/, "")));
    const neFeats = d.ne ? neAll.filter((f) => f.properties.adm0_a3 === d.ne.adm0 && d.ne.units.includes(f.properties.name)) : [];
    if (d.ne && neFeats.length !== d.ne.units.length) throw new Error("DISPUTES: Natural Earth units missing for " + d.name);
    if (!feats.length && !neFeats.length) throw new Error("DISPUTES: Natural Earth disputed area missing for " + d.name);
    const shape = rewind(clip.union(...feats.concat(neFeats).map((f) => polysOf(f.geometry))));
    for (const [from, to, admin, claims] of d.periods) {
      const a = Math.max(0, dayOf(from)), b = Math.min(dayOf(CS_TO), dayOf(to));
      if (b < a) continue;
      const polys = hosted.get(d.name + "|" + from) || shape;
      const sm = withBox({ name: d.name, ruler: admin, part: "", people: 0, b: 3, status: 6, claims, first: a, last: b, polys, wiki: d.wiki || d.name, src: "dispute", small: true, keep: km2Of(polys) < SMALL_KEEP_KM2 });
      // What the cut parts from the rest of each span it lies in goes to the region (dispute-fringe.mjs), as pieces of it
      // for the days of that span: shapes of the region with no name or capital of their own, as pieceSpans makes. A
      // region kept within its state's span on Natural Earth's units (`ne.within`) takes none.
      const fringe = [];
      list = carve(list, sm, fringe, d.ne && d.ne.within ? 0 : undefined);
      list.push(sm);
      // A piece in a unit drawn as another region goes to that region for the days it is on the map (shareFringe): the north
      // of the Arabat Spit, which CShapes draws with the Crimea, is Kherson Oblast's from 30 September 2022.
      const others = list.filter((x) => x.claims && !x.piece && x.name !== d.name && x.src === "dispute"), given = new Map();
      for (const f of fringe) for (const part of shareFringe(f, (q) => { const r = regionAt(q, regionUnits); return r === d.name ? null : r; }, others)) {
        const piece = { ...(part.to || sm), piece: true, keep: false, first: part.first, last: part.last, polys: part.polys };
        delete piece.small;
        list.push(withBox(piece));
        if (part.to) given.set(part.to.name, Math.max(given.get(part.to.name) || 0, km2Of(part.polys)));
      }
      if (fringe.length) {
        const by = new Map();
        for (const f of fringe) by.set(f.from, Math.max(by.get(f.from) || 0, km2Of(f.polys)));
        console.log("DISPUTES " + d.name + " from " + from + ": " + [...by].map(([n, a]) => Math.round(a) + " km² cut off from " + n).join(", ") + " go to it" + (given.size ? ", but for " + [...given].map(([n, a]) => Math.round(a) + " km² in " + n + "'s unit, which go to " + n + " while it is on the map").join(", ") : ""));
      }
    }
  }
  return list;
}
const lineageNames = (name) => (lineageOf.has(name) ? LINEAGE[lineageOf.get(name)] : [name]);
const NAME_FILLER = new Set(["of", "the", "and", "kingdom", "empire", "sultanate", "dynasty", "khanate", "republic", "principality", "duchy", "grand", "emirate", "regency", "county", "state", "states", "confederation", "caliphate", "union", "realm", "great", "united", "beylik", "imamate", "tsardom", "electorate", "margraviate", "lordship", "house"]);
const coreWords = (name) => new Set(name.toLowerCase().split(/[^a-zà-öø-ÿāēīōūăđơưạ-ỹ']+/).filter((w) => w && !NAME_FILLER.has(w)));
const sameAs = (name) => {
  const kin = new Set(lineageNames(name)), core = coreWords(name);
  const within = (a, b) => a.size > 0 && [...a].every((w) => b.has(w));
  return (other) => kin.has(other) || (core.size > 0 && (within(core, coreWords(other)) || within(coreWords(other), core)));
};
let dated = clioSpans.filter((s) => s.last >= DATED_FROM && s.first <= DATED_TO).map((s) => withBox({ ...s, first: Math.max(s.first, DATED_FROM), last: Math.min(s.last, DATED_TO) }));
// From here on only the spans that reach 1886 are read from Cliopatria (for the years from 1886), so the
// rest are let go: the build holds every span from 3400 BC, and the memory they keep runs it out of room.
for (let i = 0, k = 0; i <= clioSpans.length; i++) { if (i === clioSpans.length) { clioSpans.length = k; break; } if (clioSpans[i].last >= 1886) clioSpans[k++] = clioSpans[i]; }
// Turns land no span covers (see adopt-land.mjs) into spans of their own, one per state and
// stretch of time, rather than joining each piece to every span of its state: joining thousands of
// strips of coast to large states takes hours, and adding them to each span separately repeats
// them in every span of the state. A piece goes into the stretch of each edit, and consecutive
// edits that give it to spans of one state, under one name, owner, and status, are merged, so a
// strip of Germany's coast is one piece from 1990 to 2019 however many records CShapes has in
// those years. The page draws no border between two shapes of one state, and these have no name
// or capital of their own.
let pieceSpanCount = 0;
function pieceSpans(list, edits) {
  // A span with days of its own (the Confederacy's and the United States' from 1861 to 1865) keeps its pieces to its own days: runs of
  // one state's spans are joined only where their days agree.
  const daysKey = (o) => (o.dayFrom ? "|f" + o.dayFrom.join(":") : "") + (o.dayTo ? "|t" + o.dayTo.join(":") : "");
  const keyOf = (o) => (o.cs ? "c|" + o.cs.p.gwcode + "|" + o.name + "|" + o.cs.p.status + "|" + o.cs.p.owner : "x|" + o.name + "|" + (o.ruler || "") + "|" + o.status + "|" + (o.claims || []).join("/")) + daysKey(o);
  const byPiece = new Map();
  for (const e of edits) { const q = e.polys[0]; if (!byPiece.has(q)) byPiece.set(q, []); byPiece.get(q).push(e); }
  const groups = new Map();
  for (const [q, es] of byPiece) {
    es.sort((a, b) => a.first - b.first);
    let run = null;
    const flush = () => { if (!run) return; const g = run.key + "|" + run.first + "|" + run.last; if (!groups.has(g)) groups.set(g, { base: run.base, first: run.first, last: run.last, polys: [] }); groups.get(g).polys.push(q); };
    for (const e of es) {
      const k = keyOf(e.base);
      if (run && run.key === k && run.last + 1 === e.first) { run.last = e.last; continue; }
      flush();
      run = { key: k, base: e.base, first: e.first, last: e.last };
    }
    flush();
  }
  const out = [];
  for (const g of groups.values()) {
    const o = g.base;
    let polys = rewind(g.polys);
    try { polys = rewind(clip.union(...snapPolys(polys).map((q) => [q]))); } catch (e) {}
    const span = o.cs
      ? { cs: { ...o.cs, p: { ...o.cs.p, capname: null } }, name: o.name, piece: true, first: g.first, last: g.last, polys }
      : { ...o, piece: true, keep: false, first: g.first, last: g.last, polys };
    delete span.km2; delete span.pole; delete span.geoHash; delete span.small;
    out.push(withBox(span));
  }
  pieceSpanCount = out.length;
  return list.concat(out);
}
function reshape(list, edits, dropSlivers) {
  const byBase = new Map(), extra = [];
  edits.forEach((e) => { if (!byBase.has(e.base)) byBase.set(e.base, []); byBase.get(e.base).push(e); });
  const out = list.filter((o) => !byBase.has(o));
  for (const [o, mine] of byBase) {
    const cuts = new Set([o.first]);
    mine.forEach((a) => { if (a.first > o.first) cuts.add(a.first); if (a.last + 1 <= o.last) cuts.add(a.last + 1); });
    const bounds = [...cuts].sort((a, b) => a - b);
    let prev = null;
    bounds.forEach((s0, k) => {
      const e0 = k + 1 < bounds.length ? bounds[k + 1] - 1 : o.last;
      const now = mine.filter((a) => a.first <= s0 && s0 <= a.last);
      const add = now.filter((a) => a.add).map((a) => a.polys), cut = now.filter((a) => !a.add).map((a) => a.polys);
      let polys = o.polys;
      if (add.length) polys = unionSafe(polys, add);
      if (cut.length) {
        polys = subtract(polys, cut);
        if (dropSlivers) {
          const all = km2Of(polys), near = now.filter((a) => !a.add && a.to).map((a) => ({ to: a.to, cells: a.near || (a.near = dilate(cellsOf(a.polys))) }));
          const moved = new Map();
          polys = polys.filter((q) => {
            const a = polyKm2(q);
            if (a < 0.25 * all) {
              const qc = cellsOf([q]);
              for (const n of near) {
                let inside = 0;
                for (const i of qc) if (n.cells.has(i)) inside++;
                if (qc.size ? inside >= 0.5 * qc.size : n.cells.has(cellAt(q[0][0]))) { if (!moved.has(n.to)) moved.set(n.to, []); moved.get(n.to).push(q); return false; }
              }
            }
            return a >= 0.1 * all || (a >= SLIVER_KM2 && (2 * a) / ringKm(q[0]) >= SLIVER_WIDTH_KM);
          });
          for (const [to, qs] of moved) extra.push(withBox({ ...to, first: Math.max(s0, to.first), last: Math.min(e0, to.last), polys: qs }));
        }
      }
      const key = now.map((a) => a.polys.length + (a.add ? "+" : "-")).join(",");
      if (prev && prev.key === key && !now.length) { prev.span.last = e0; return; }
      if (!polys.length) { prev = null; return; }
      const span = withBox({ ...o, first: s0, last: e0, polys });
      delete span.km2; delete span.pole;
      if (s0 !== o.first || e0 !== o.last) span.dateSplit = true;
      if (polys !== o.polys) delete span.geoHash;
      out.push(span);
      prev = { key, span };
    });
  }
  return out.concat(extra.filter((e) => e.first <= e.last));
}
const cellAt = (p) => Math.max(0, Math.min(RG / 2 - 1, Math.floor((90 - p[1]) * RGK))) * RG + Math.max(0, Math.min(RG - 1, Math.floor((p[0] + 180) * RGK)));
{
  const order = dated.map((s, i) => i).sort((a, b) => dated[a].box[0] - dated[b].box[0]);
  const edits = [];
  for (let x = 0; x < order.length; x++) {
    const A = dated[order[x]];
    for (let y = x + 1; y < order.length; y++) {
      const B = dated[order[y]];
      if (B.box[0] > A.box[2]) break;
      if (B.last < A.first || A.last < B.first || !boxHit(A.box, B.box) || A.name === B.name) continue;
      const [small, big] = A.cells.size <= B.cells.size ? [A, B] : [B, A];
      let shared = 0;
      for (const i of small.cells) if (big.cells.has(i)) { shared++; break; }
      if (!shared) continue;
      edits.push({ base: big, first: Math.max(A.first, B.first), last: Math.min(A.last, B.last), polys: small.polys, add: false });
    }
  }
  const before = dated.length;
  dated = reshape(dated, edits, false);
  console.log("overlaps in Cliopatria: " + edits.length + " pairs, the smaller shape kept, " + before + " spans to " + dated.length);
}
{
  const hbSnaps = snapshots.filter((s) => s.y >= DATED_FROM);
  const clioOnly = dated.slice();
  const fills = [], absorbed = [], members = [];
  const clioNamed = (same, y) => clioOnly.find((c) => c.first <= y && y <= c.last && same(c.name)) || null;
  const clioNear = (same, y) => {
    let best = null, gap = TWIN_YEARS + 1;
    for (const c of clioOnly) { if (!same(c.name)) continue; const g = y < c.first ? c.first - y : y > c.last ? y - c.last : 0; if (g < gap) { gap = g; best = c; } }
    return best;
  };
  const resolveName = (name, y) => { const c = clioNamed(sameAs(name), y); return c ? c.name : null; };
  hbSnaps.forEach((s, k) => {
    console.log("filling from the map of " + s.y + ", " + Math.round(process.uptime()) + " s");
    const first = k ? Math.ceil((hbSnaps[k - 1].y + s.y) / 2) : DATED_FROM, last = k + 1 < hbSnaps.length ? Math.ceil((s.y + hbSnaps[k + 1].y) / 2) - 1 : DATED_TO;
    const memberLast = k + 1 < hbSnaps.length ? hbSnaps[k + 1].y - 1 : DATED_TO;
    const thenSpans = clioOnly.filter((c) => c.first <= s.y && s.y <= c.last);
    for (const f of s.feats) {
      const p = f.properties;
      if (!p.name) continue;
      const polys = rewind(polysOf(f.geometry)), whole = km2Of(polys), box = boxOf(polys);
      if (!(whole > 0)) continue;
      const people = isPeople(p.name, p.ruler, s.y, [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]) ? 1 : 0;
      // The map of 1500 sketches the Americas' peoples as a few boxes, the Comanche and the Iroquois among them as states: the peoples of
      // the map of 1492 are carried over those years instead (NATIVE_CARRY, below).
      if (s.y === SKETCH_YEAR && (people ? !BLANKETS.test(p.name) : SKETCH_STATES.test(p.name)) && inAmericas(polys)) continue;
      if (s.y === NATIVE_CARRY[0] && NOT_YET.test(p.name) && inAmericas(polys)) continue;
      const opt = cellOpt(polys, 0.97);
      opt.whole = whole;
      opt.same = sameAs(p.name);
      const until = HB_STALE[p.name] ?? Infinity;
      if (!people && whole >= MIN_KM2) {
        const multi = { type: "MultiPolygon", coordinates: polys };
        let home;
        opt.cuts = [last + 1, s.y - UMBRELLA_YEARS, s.y + UMBRELLA_YEARS + 1];
        opt.bucket = (y) => (y > last ? "L" : "F") + (Math.abs(y - s.y) > UMBRELLA_YEARS ? "o" : "");
        opt.member = (c, frac, y) => {
          if (frac < 0.5 || opt.same(c.name)) return false;
          if (home === undefined) {
            home = null;
            let best = 0;
            for (const t of thenSpans) {
              if (!boxHit(t.box, box)) continue;
              let w = 0;
              for (const i of opt.cells) if (t.cells && t.cells.has(i)) w += cellW(i);
              if (w > best) { best = w; home = t.name; }
            }
            if (best < 0.5 * opt.cellsW) home = null;
          }
          if (c.name !== home && !(UMBRELLA.test(c.name) && Math.abs(y - s.y) <= UMBRELLA_YEARS)) return false;
          if (c.km2 === undefined) { c.km2 = km2Of(c.polys); const l = labelOf({ type: "MultiPolygon", coordinates: c.polys }, true); c.pole = l ? [l[0], l[1]] : null; }
          if (UMBRELLA.test(c.name)) return frac * whole <= 0.95 * c.km2;
          return frac * whole <= 0.5 * c.km2 && (frac * whole < 0.25 * c.km2 || !(c.pole && d3.geoContains(multi, c.pole)));
        };
      }
      const upTo = Math.min(until, opt.member ? memberLast : last);
      for (const r of upTo >= first ? cutOver(polys, box, first, upTo, clioOnly, opt) : []) {
        if (r.first > last && !r.member) continue;
        if (r.member) {
          let inside = r.polys;
          if (r.first > last) { try { inside = rewind(clip.intersection(polys, r.member.polys)); } catch (e) { inside = []; } }
          const kept = inside.filter(ownPiece);
          if (!kept.length) continue;
          const c = r.member, umbrella = UMBRELLA.test(c.name), twin = clioNear(opt.same, r.first);
          const ruler = p.ruler ? resolveName(p.ruler, r.first) || (umbrella ? "" : c.name) : "";
          const span = withBox({ name: twin ? twin.name : p.name, ruler, part: umbrella ? c.name : "", people: 0, b: p.b, status: ruler ? 5 : 0, first: r.first, last: r.last, polys: kept, wiki: twin ? twin.wiki : wikiFor(p.name, s.y), src: "member" });
          members.push({ base: c, first: r.first, last: r.last, cut: polys, to: span });
          fills.push(span);
          continue;
        }
        const o = r.owner;
        const kept = o && !people ? r.polys.filter(ownPiece) : keepRemnant(r.polys, whole, 1, widthOf(polys));
        if (!kept.length) continue;
        if (o && !people) absorbed.push({ owner: o, first: r.first, last: r.last, polys: kept });
        else fills.push(withBox({ name: p.name, ruler: people ? "" : p.ruler, part: p.part, people, b: p.b, status: p.ruler && !people ? 5 : 0, first: r.first, last: r.last, polys: kept, wiki: wikiFor(p.name, s.y), src: "hb" }));
      }
      if (until < last && !people) {
        for (const r of cutOver(polys, box, Math.max(first, until + 1), last, clioOnly, { cells: opt.cells, cellsW: opt.cellsW, anyOwner: true })) {
          const kept = r.owner ? r.polys.filter(ownPiece) : [];
          if (kept.length) absorbed.push({ owner: r.owner, first: r.first, last: r.last, polys: kept });
        }
      }
    }
  });
  {
    const winOf = (k) => [k ? Math.ceil((hbSnaps[k - 1].y + hbSnaps[k].y) / 2) : DATED_FROM, k + 1 < hbSnaps.length ? Math.ceil((hbSnaps[k].y + hbSnaps[k + 1].y) / 2) - 1 : DATED_TO];
    const taken = clioOnly.concat(absorbed.map((a) => withBox({ name: a.owner.name, first: a.first, last: a.last, polys: a.polys })));
    const extra = [], made = { early: 0, people: 0, bands: 0, extend: 0 };
    const place = (polys, first, last, span, over, tag) => {
      if (last < first || !polys.length) return;
      const whole = km2Of(polys), width = widthOf(polys), pool = taken.concat(over ? fills.filter((f) => !f.people) : fills, extra);
      for (const r of cutOver(polys, boxOf(polys), first, last, pool, cellOpt(polys))) {
        const kept = keepRemnant(r.polys, whole, 1, width);
        if (kept.length) { extra.push(withBox({ ...span, first: r.first, last: r.last, polys: kept })); made[tag]++; }
      }
    };
    const boxPoly = ([x0, y0, x1, y1]) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
    const earlyShape = (specs) => rewind(clip.union(...specs.map((sp) => {
      const feats = neAll.filter((f) => f.properties.adm0_a3 === sp.c && (!sp.n || sp.n.includes(f.properties.name)) && (!sp.not || !sp.not.includes(f.properties.name)));
      if (!feats.length || (sp.n && new Set(feats.map((f) => f.properties.name)).size !== new Set(sp.n).size)) throw new Error("EARLY: Natural Earth units missing for " + JSON.stringify(sp));
      const all = clip.union(...feats.map((f) => polysOf(f.geometry)));
      return sp.box ? clip.intersection(all, clip.union(...sp.box.map(boxPoly))) : all;
    })));
    // Each culture's inland edges are softened (soften.mjs), so they don't run along today's borders; cultures drawn on
    // the same units share one shape.
    const soften = makeSoften({ clip, turfBuf, landFeats: neAll }), softened = new Map();
    for (const [name, first, last, wiki, specs, o = {}] of EARLY) {
      if (last < DATED_FROM) continue;
      const key = JSON.stringify(specs);
      if (!softened.has(key)) softened.set(key, rewind(soften(earlyShape(specs), key)));
      const polys = softened.get(key);
      if (o.over) {
        const sm = { first, last, polys, box: boxOf(polys) }, people = fills.filter((f) => f.people), rest = fills.filter((f) => !f.people), had = new Set(people);
        const cut = carve(people, sm).map((f) => (had.has(f) ? f : withBox(f)));
        fills.length = 0;
        fills.push(...rest, ...cut);
      }
      place(polys, first, last, { name, ruler: "", part: "", people: o.state ? 0 : 1, b: 1, status: 0, wiki, src: "early" }, o.over, "early");
    }
    const bcSnaps = hbSnaps.map((s, k) => ({ s, k })).filter(({ s }) => s.y <= 500);
    for (const [name, first, last] of PEOPLE_CARRY) {
      if (last < DATED_FROM) continue;
      const gap = (y) => (y < first ? first - y : y > last ? y - last : 0);
      const src = hbSnaps.filter((t) => t.feats.some((f) => f.properties.name === name)).sort((a, b) => gap(a.y) - gap(b.y))[0];
      if (!src) { console.log("carry: no " + name + " on any map"); continue; }
      for (const f of src.feats) if (f.properties.name === name) place(rewind(polysOf(f.geometry)), first, last, { name, ruler: "", part: "", people: 1, b: f.properties.b, status: 0, wiki: wikiFor(name, src.y), src: "carry" }, false, "people");
    }
    for (const { s, k } of bcSnaps) {
      const [first, last] = winOf(k);
      for (const { s: t } of bcSnaps.filter((x) => x.s !== s).sort((a, b) => Math.abs(a.s.y - s.y) - Math.abs(b.s.y - s.y))) {
        for (const f of t.feats) {
          const p = f.properties;
          if (!p.name || !BANDS.test(p.name)) continue;
          place(rewind(polysOf(f.geometry)), first, last, { name: p.name, ruler: "", part: "", people: 1, b: p.b, status: 0, wiki: wikiFor(p.name, t.y), src: "carry" }, false, "bands");
        }
      }
    }
    for (const [name, first, last, ruler, as] of EXTEND) {
      if (last < DATED_FROM) continue;
      const bases = clioOnly.concat(fills, extra).filter((c) => (c.name === name || c.extendOf === name) && c.last === first - 1);
      if (!bases.length) console.log("extend: no " + name + " in " + (first - 1));
      for (const base of bases) { extra.push(withBox({ ...base, name: as || base.name, extendOf: name, wiki: as ? as : base.wiki, first, last, ruler, status: ruler ? 5 : 0, people: 0, src: "extend" })); made.extend++; }
    }
    fills.push(...extra);
    console.log("before 1 BC: " + made.early + " spans of the early peoples and states, " + made.people + " of peoples carried to the years next to their map, " + made.bands + " of bands carried to the other maps' years, " + made.extend + " spans extended");
  }
  const edits = absorbed.map((a) => ({ base: a.owner, first: a.first, last: a.last, polys: a.polys, add: true })).concat(members.map((m) => ({ base: m.base, first: m.first, last: m.last, polys: m.cut, add: false, to: m.to })));
  dated = reshape(dated, edits, true).concat(fills);
  console.log("absorbed " + absorbed.length + " pieces of historical-basemaps into Cliopatria spans, and drew " + members.length + " spans of member states out of " + new Set(members.map((m) => m.base)).size + " Cliopatria spans");
  console.log("filled from historical-basemaps: " + fills.length + " spans");
  dated = addSmall(dated, (from, to) => {
    const [a, b] = yearsOf(from, to);
    return b < DATED_FROM || a > DATED_TO || b < a ? null : [Math.max(a, DATED_FROM), Math.min(b, DATED_TO)];
  }, (h) => h.name);
  {
    const centreOf = (polys) => { let best = null, area = -1; for (const poly of polys) { const a = Math.abs(planar(poly[0])); if (a > area) { area = a; best = poly[0]; } } if (!best) return null; const b = boxOf([[best]]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
    const inBox = (c, b) => !!c && c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];
    const fixesOf = new Map();
    NAME_FIX.forEach((r) => { if (!fixesOf.has(r[0])) fixesOf.set(r[0], []); fixesOf.get(r[0]).push(r); });
    const fixAt = (s, y, c) => {
      let name = s.name, ruler = s.ruler || "", part = s.part || "", people = s.people ? 1 : 0, wiki = s.wiki, status = s.status;
      for (const [, to, a, b, o = {}] of fixesOf.get(name) || []) {
        if (y < a || y > b || (o.box && !inBox(c, o.box)) || (o.self && s.ruler) || (o.notSmall && s.small)) continue;
        const n = to.startsWith("@") ? regimeAt(to.slice(1), y) || name : to;
        if (n !== name) { name = n; wiki = o.wiki || REGIME_WIKI[n] || n; } else if (o.wiki) wiki = o.wiki;
        if (o.ruler !== undefined) ruler = o.ruler.startsWith("@") ? regimeAt(o.ruler.slice(1), y) || "" : o.ruler;
        if (o.part !== undefined) part = o.part;
        if (o.people !== undefined) people = o.people;
        if (o.drop) return { drop: 1 };
        break;
      }
      const gn = regimeName.get(name);
      if (gn) { const n = regimeAt(gn, y); if (n && n !== name) { name = n; wiki = REGIME_WIKI[n] || n; } }
      const gr = regimeRuler.get(ruler);
      if (gr) ruler = regimeAt(gr, y) || ruler;
      const gp = regimeRuler.get(part);
      if (gp) part = regimeAt(gp, y) || part;
      if (y > (RULER_DROP[ruler] ?? Infinity)) ruler = "";
      if (y > (RULER_DROP[part] ?? Infinity)) part = "";
      if (ruler === name) ruler = "";
      if (part === name) part = "";
      if (people) ruler = "";
      if (people) status = 0;
      else if (ruler && !s.ruler) status = 5;
      else if (!ruler && s.ruler) status = 0;
      return { name, ruler, part, people, wiki, status };
    };
    const boxRules = new Map();
    NAME_FIX.forEach((r) => { if (r[4] && r[4].box) { if (!boxRules.has(r[0])) boxRules.set(r[0], []); boxRules.get(r[0]).push(r[4].box); } });
    let parted = 0;
    dated = dated.flatMap((s) => {
      const boxes = boxRules.get(s.name);
      if (!boxes || s.polys.length < 2) return [s];
      const groups = new Map();
      for (const p of s.polys) { const b = boxOf([p]), k = boxes.findIndex((x) => inBox([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], x)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
      if (groups.size < 2) return [s];
      parted++;
      return [...groups.values()].map((polys, i) => ({ ...s, polys, box: boxOf(polys), cells: undefined, geoHash: undefined, uid: i ? uidNext++ : s.uid }));
    });
    let split = 0, changed = 0;
    dated = dated.flatMap((s) => {
      const c = centreOf(s.polys), base = JSON.stringify({ name: s.name, ruler: s.ruler || "", part: s.part || "", people: s.people ? 1 : 0, wiki: s.wiki, status: s.status });
      const out = [];
      let cur = null, key = "";
      for (let y = s.first; y <= s.last; y++) {
        const f = fixAt(s, y, c), k = JSON.stringify(f);
        if (f.drop) { cur = null; key = ""; continue; }
        if (cur && k === key) { cur.last = y; continue; }
        cur = { ...s, ...f, first: y, last: y, uid: out.length ? uidNext++ : s.uid }; key = k; out.push(cur);
      }
      if (out.length === 1 && key === base && out[0].first === s.first && out[0].last === s.last) return [s];
      changed++;
      split += out.length - 1;
      out.forEach((o) => { if (o.name !== s.name) { noteRename(s.name, o.name); o.nameSrc = "editors"; } if (o.first !== s.first || o.last !== s.last) o.dateSplit = true; });
      return out;
    });
    const CARVE = [
      ["Duchy of Austria", 1450, 1452, [["Duchy of Austria", 1449, null]], "Kingdom of Hungary"],
      ["Archduchy of Austria", 1453, 1458, [["Duchy of Austria", 1449, null], ["Kingdom of Bohemia", 1452, "Kingdom of Bohemia"]], "Kingdom of Hungary"],
    ];
    for (const [name, a, b, refs, restName] of CARVE) {
      const found = refs.map(([refName, refYear, as]) => ({ ref: dated.find((x) => x.name === refName && x.first <= refYear && refYear <= x.last), as, refName, refYear }));
      const miss = found.find((f) => !f.ref);
      if (miss) { console.log("carve: no " + miss.refName + " in " + miss.refYear); continue; }
      const next = [];
      for (const x of dated) {
        if (x.name !== name || x.last < a || x.first > b || found.some((f) => f.ref === x)) { next.push(x); continue; }
        const lo = Math.max(a, x.first), hi = Math.min(b, x.last), parts = [];
        let rest = x.polys;
        try {
          for (const f of found) { parts.push([f, rewind(clip.intersection(rest, f.ref.polys))]); rest = rewind(clip.difference(rest, f.ref.polys)); }
        } catch (e) { next.push(x); continue; }
        if (x.first < lo) next.push({ ...x, last: lo - 1 });
        let own = x.first < lo;
        for (const [f, polys] of parts) {
          if (km2Of(polys) <= 100) continue;
          if (!f.as) { next.push(withBox({ ...x, first: lo, last: hi, polys, cells: undefined, geoHash: undefined, uid: own ? uidNext++ : x.uid })); own = true; }
          else next.push(withBox({ ...x, name: f.as, wiki: f.ref.wiki, ruler: f.ref.ruler, part: f.ref.part, status: f.ref.status, first: lo, last: hi, polys, cells: undefined, geoHash: undefined, uid: uidNext++ }));
        }
        if (km2Of(rest) > 100) next.push(withBox({ ...x, name: restName, wiki: restName, ruler: "", status: 0, first: lo, last: hi, polys: rest, cells: undefined, geoHash: undefined, uid: uidNext++ }));
        if (x.last > hi) next.push({ ...x, first: hi + 1, uid: uidNext++ });
      }
      dated = next;
    }
    console.log("names: " + parted + " spans parted by region, " + changed + " spans renamed or given another ruler, in " + (changed + split) + " pieces");
    const dil = new Map(), dilOf = (s) => { let d = dil.get(s); if (!d) { if (!s.cells) s.cells = cellsOf(s.polys); d = dilate(s.cells); dil.set(s, d); } return d; };
    const groups = new Map();
    for (const s of dated) { if (s.small) continue; const k = s.name + "|" + (s.ruler || "") + "|" + (s.people ? 1 : 0); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
    const drop = new Set(), add = [];
    let joined = 0;
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const cuts = [...new Set(g.flatMap((s) => [s.first, s.last + 1]))].sort((a, b) => a - b);
      const segs = [], multi = new Set();
      for (let i = 0; i + 1 < cuts.length; i++) {
        const a = cuts[i], b = cuts[i + 1] - 1, act = g.filter((s) => s.first <= a && a <= s.last);
        if (act.length < 2) { segs.push({ a, b, comps: act.map((s) => [s]) }); continue; }
        const up = act.map((_, j) => j), find = (j) => (up[j] === j ? j : (up[j] = find(up[j])));
        for (let x = 0; x < act.length; x++) for (let z = x + 1; z < act.length; z++) {
          if (find(x) === find(z)) continue;
          const A = act[x], B = act[z];
          if (!A.box || !B.box || !boxHit([A.box[0] - 0.6, A.box[1] - 0.6, A.box[2] + 0.6, A.box[3] + 0.6], B.box)) continue;
          if (!B.cells) B.cells = cellsOf(B.polys);
          if (meets(dilOf(A), B.cells)) up[find(x)] = find(z);
        }
        const comps = new Map();
        act.forEach((s, j) => { const r = find(j); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(s); });
        const list = [...comps.values()];
        list.forEach((m) => { if (m.length > 1) m.forEach((s) => multi.add(s)); });
        segs.push({ a, b, comps: list });
      }
      if (!multi.size) continue;
      const unions = new Map();
      let open = new Map();
      for (const { a, b, comps } of segs) {
        const next = new Map();
        for (const m of comps) {
          if (m.length === 1 && !multi.has(m[0])) continue;
          const key = m.map((s) => s.uid).sort((p, q) => p - q).join(",");
          const prev = open.get(key);
          if (prev && prev.last === a - 1) { prev.last = b; next.set(key, prev); continue; }
          let span;
          if (m.length === 1) span = { ...m[0], first: a, last: b, uid: uidNext++ };
          else {
            let u = unions.get(key);
            if (!u) {
              const top = m.reduce((p, q) => (cellSum(q.cells || (q.cells = cellsOf(q.polys))) > cellSum(p.cells || (p.cells = cellsOf(p.polys))) ? q : p));
              let polys;
              try { polys = rewind(clip.union(...m.map((s) => s.polys))); } catch (e) { polys = null; }
              u = polys ? { ...top, polys, keep: m.some((s) => s.keep), box: boxOf(polys), cells: null, geoHash: undefined } : null;
              unions.set(key, u);
            }
            if (!u) { m.forEach((s) => { const c = { ...s, first: a, last: b, uid: uidNext++ }; add.push(c); }); continue; }
            span = { ...u, first: a, last: b, uid: uidNext++ };
            joined++;
          }
          add.push(span); next.set(key, span);
        }
        open = next;
      }
      multi.forEach((s) => drop.add(s));
    }
    dated = dated.filter((s) => !drop.has(s)).concat(add);
    console.log("names: joined touching spans of one state with one name in " + joined + " stretches of years, " + drop.size + " spans to " + add.length);
  }
  dated.forEach((s) => { delete s.cells; });
  nativeSnaps = snapshots.filter((s) => s.y >= DATED_FROM).map((s) => ({ y: s.y, feats: NATIVE_MAPS.includes(s.y) || AFRICA_MAPS.includes(s.y) ? s.feats : [] }));
  snapshots.length = 0; // nothing reads historical-basemaps' maps after this, but nativeCarry, from nativeSnaps
  console.log("dated spans: " + clioOnly.length + " from Cliopatria, " + fills.length + " filled from historical-basemaps, " + dated.filter((s) => s.small).length + " small territories");
}

// North America's colonies from 1564 to 1821 (`tools/na-colonies.mjs`): their spans replace the sources' colonial shapes on the land of the
// United States (to 1821) and of eastern Canada (to 1762); the Native nations the sources draw as states keep their land outside the colonies;
// the peoples of historical-basemaps' map of 1715, which its map of 1783 drops, are kept to 1821 wherever no colony or state takes their land;
// and New Spain is one piece from 1811 to 1821, the insurgents and the Viceroyalty's own shape folded into the Spanish Empire.
let colonialNorthwest = null;
const colonies = (list) => {
  const riversPath = resolve(dirname(nePath), "ne_10m_rivers_lake_centerlines.geojson");
  if (!existsSync(riversPath)) { console.log("colonies: no ne_10m_rivers_lake_centerlines.geojson beside the Natural Earth file, so North America's colonies keep their source shapes"); return list; }
  const t0 = Date.now();
  const C = buildColonies({ neAll, clip, tryClip, rewind, polysOf, subtract, km2Of, turfBuf, rivers: JSON.parse(readFileSync(riversPath, "utf8")).features });
  colonialNorthwest = C.northwest;
  const NA_BOX = [-170, 14, -50, 75], MEXICO_CITY = [-99.13, 19.43], LANDS = [-130, 24, -55, 56];
  const hasPoint = (b, p) => b[0] <= p[0] && p[0] <= b[2] && b[1] <= p[1] && p[1] <= b[3];
  // The Aaniiih (Gros Ventre) are a people, not a state under another.
  let peopleFix = 0;
  list = list.map((s) => ((s.name === "Aaniiih" || s.name === "Gros Ventre") && !s.people && boxHit(s.box, NA_BOX) ? (peopleFix++, { ...s, ruler: "", part: "", status: 0, people: 1 }) : s));
  // New Spain in one piece: Cliopatria's "Mexicans" (the insurgents, 1811–1819) and historical-basemaps' "Viceroyalty of New Spain" of 1815 join the
  // Spanish Empire's span that holds Mexico City in those years, or take its name where there is none.
  const inside = (polys, p) => polys.some((poly) => { let k = false; for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > p[1]) !== (ring[j][1] > p[1]) && p[0] < ring[i][0] + ((p[1] - ring[i][1]) * (ring[j][0] - ring[i][0])) / (ring[j][1] - ring[i][1])) k = !k; return k; });
  const FOLD = new Set(["Mexicans", "Viceroyalty of New Spain"]), spanish = (s) => s.name === "Spanish Empire" && !s.people && !s.claims && hasPoint(s.box, MEXICO_CITY) && inside(s.polys, MEXICO_CITY);
  const fold = [], renamed = [];
  for (const s of list) {
    if (!FOLD.has(s.name) || !boxHit(s.box, [-118, 14, -86, 33])) continue;
    const hosts = list.filter((h) => spanish(h) && h.last >= s.first && h.first <= s.last);
    for (const h of hosts) fold.push({ base: h, first: Math.max(s.first, h.first), last: Math.min(s.last, h.last), polys: s.polys, add: true });
    for (let y = s.first; y <= s.last; y++) if (!hosts.some((h) => h.first <= y && y <= h.last)) { const r = renamed[renamed.length - 1]; if (r && r.from === s && r.last === y - 1) r.last = y; else renamed.push({ from: s, first: y, last: y }); }
  }
  list = reshape(list.filter((s) => !(FOLD.has(s.name) && boxHit(s.box, [-118, 14, -86, 33]))), fold, false)
    .concat(renamed.map((r) => withBox({ ...r.from, name: "Spanish Empire", ruler: "Kingdom of Spain", part: "", status: 5, wiki: "New Spain", first: r.first, last: r.last, from: undefined })));
  // The peoples historical-basemaps draws in 1715 but not in 1783 stay until another span of theirs begins, or to 1821
  // (before the cuts, so the land in dispute is cut from them too).
  let kept = 0;
  for (const s of list) {
    if (!s.people || s.last !== 1748 || !boxHit(s.box, LANDS)) continue;
    const next = list.filter((o) => o.name === s.name && o.first > s.last).reduce((m, o) => Math.min(m, o.first), COLONIES_TO + 1);
    if (next - 1 > s.last) { s.last = next - 1; kept++; }
  }
  // The sources' colonies give way to these, on the land they cover; the Native nations drawn as states give way to the colonies themselves.
  const spans = C.spans.map((s) => withBox({ ...s, people: 0, src: "colony" }));
  const masks = C.masks.map((m) => ({ ...m, box: boxOf(m.polys), tiles: m.tiles.map((t) => ({ polys: t, box: boxOf(t) })), near: dilate(dilate(cellsOf(m.polys))) }));
  // The sources' British colonies on Hudson Bay's shore are Rupert's Land's, which `canada` draws.
  const HUDSON_BAY = [-100, 50, -70, 66], BRITISH_SOURCE = /^(British America|English Colonial Empire|British Colonial Empire|British Empire)$/;
  let bay = 0;
  list = list.map((s) => {
    if (!BRITISH_SOURCE.test(s.name) || s.people || !boxHit(s.box, HUDSON_BAY) || s.first > 1870) return s;
    const polys = s.polys.filter((p) => { const b = boxOf([p]); return !hasPoint(HUDSON_BAY, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); });
    if (polys.length === s.polys.length) return s;
    bay++;
    return polys.length ? withBox({ ...s, polys, geoHash: undefined }) : null;
  }).filter(Boolean);
  const edits = [];
  for (const s of list) {
    if (/^(Rupert's Land|Bermuda|Bahamas)$/.test(s.name) || !boxHit(s.box, NA_BOX)) continue;
    const native = NATIVE_KEEP.has(s.name);
    for (const c of spans) if ((c.claims || (native && !s.people)) && c.last >= s.first && c.first <= s.last && boxHit(c.box, s.box)) edits.push({ base: s, first: Math.max(s.first, c.first), last: Math.min(s.last, c.last), polys: c.polys, add: false });
    if (s.people || native) continue;
    for (const m of masks) if (s.last >= m.first && s.first <= m.last && boxHit(s.box, m.box)) {
      s.masked = true;
      for (const t of m.tiles) if (boxHit(s.box, t.box)) edits.push({ base: s, first: Math.max(s.first, m.first), last: Math.min(s.last, m.last), polys: t.polys, add: false });
    }
  }
  list = reshape(list, edits, false);
  // What a cut leaves of a source's shape along the coast (its coarser shore against Natural Earth's), or inside the land where a cut failed,
  // is dropped piece by piece: a piece mostly on or beside the mask's land in the mask's years.
  let shorn = 0;
  list = list.map((s) => {
    if (!s.masked) return s;
    const ms = masks.filter((m) => s.first >= m.first && s.last <= m.last && boxHit(s.box, m.box));
    const polys = ms.length ? s.polys.filter((p) => { const cs = cellsOf([p]); return !ms.some((m) => { if (!cs.size) return m.near.has(cellAt(p[0][0])); let n = 0; for (const c of cs) if (m.near.has(c)) n++; return n > 0.5 * cs.size; }); }) : s.polys;
    const out = polys.length === s.polys.length ? { ...s } : polys.length ? withBox({ ...s, polys, geoHash: undefined }) : null;
    if (polys.length !== s.polys.length) shorn++;
    if (out) delete out.masked;
    return out;
  }).filter(Boolean);
  // New Spain's frontier in today's United States joins the Spanish Empire's span.
  const frontier = [];
  for (const f of C.frontier) for (const h of list) if (spanish(h) && h.last >= f.first && h.first <= f.last) frontier.push({ base: h, first: Math.max(f.first, h.first), last: Math.min(f.last, h.last), polys: f.polys, add: true });
  list = reshape(list, frontier, false);
  console.log("colonies: " + spans.length + " spans of " + new Set(spans.map((s) => s.name)).size + " colonies, " + spans.filter((s) => s.part).length + " of them in British America; " + edits.length + " cuts, " + fold.length + " pieces of New Spain folded and " + renamed.length + " renamed, " + frontier.length + " frontier pieces, " + bay + " British spans cleared of Hudson Bay's shore, " + shorn + " spans cleared of pieces on the colonies' land, " + kept + " peoples kept to 1821, " + peopleFix + " spans of the Aaniiih made a people, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(spans);
};
// The colonies that were British America's after 1763 come from `canada` as well; they are in it to the Treaty of Paris.
const BA_LATE = new Set(["Province of Quebec", "Nova Scotia", "Newfoundland", "St. John's Island"]);
const britishAmerica = (list) => list.flatMap((s) => {
  if (!BA_LATE.has(s.name) || s.src !== "nrcan" || s.first > 1783 || s.part) return [s];
  if (s.last <= 1783) return [{ ...s, part: BRITISH_AMERICA }];
  return [{ ...s, last: 1783, part: BRITISH_AMERICA }, { ...s, first: 1784, uid: uidNext++ }];
});

// Europe from 1803 to 1885 (`tools/napoleonic.mjs`): its spans replace every other span on the land the table covers in those
// years, and what a cut leaves along the coast (a source's coarser shore against the units') is dropped. Russia's and the
// Ottoman Empire's blocks are spans of their own, with no name, beside the sources' spans of those states, which run on outside
// Europe. Small territories keep their land.
// The land a dated table covers (its mask) is cut out of every other span in the table's years, FROM to TO, and what a cut leaves
// along the coast (a source's coarser shore against the units') is dropped. Used by the tables of 476 to 961 and 1648 to 1885.
// opts.whole: the share of a span's cells on the mask's at which it is dropped whole (0.9); opts.keepKm2: a piece left beside the mask
// at least this large is kept even when it lies mostly within two cells of it (the bridge's edge runs between states, not along a coast).
// The spans of Africa's six tables: another table's mask cuts them, but never drops them whole or drops their small pieces beside it as
// slivers, since a table's zones are exact and meet the next table's along today's borders (east-central's Ntcheu, 4,000 km² beside
// Mozambique, and its Madi beside the Nile's land were lost so; integration of 17 December 2026).
const TABLE_SRC = new Set(["westafrica", "guinea", "eastcentral", "southern", "horn", "nile"]);
const maskOut = (list, mask, FROM, TO, opts = {}) => {
  const WHOLE = opts.whole ?? 0.9, KEEP_KM2 = opts.keepKm2 ?? Infinity, OFF_CELLS = (opts.offKm2 ?? Infinity) / 772, THICK_KM = opts.keepThickKm ?? 0;
  const box = (w, s, e, n) => [[[[w, s], [e, s], [e, n], [w, n], [w, s]]]];
  const mb = boxOf(mask), tiles = [];
  for (let x = Math.floor(mb[0] / 3) * 3; x < mb[2]; x += 3) for (let y = Math.floor(mb[1] / 3) * 3; y < mb[3]; y += 3) {
    const t = rewind(tryClip(clip.intersection, mask, box(x, y, x + 3, y + 3)) || []);
    if (t.length) tiles.push({ polys: t, box: boxOf(t) });
  }
  const near = dilate(dilate(cellsOf(mask)));
  const maskSegs = new Map();
  for (const poly of mask) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const p = ring[i - 1], q = ring[i];
    for (let r = Math.floor((90 - Math.max(p[1], q[1])) * RGK); r <= Math.floor((90 - Math.min(p[1], q[1])) * RGK); r++) for (let c = Math.floor((Math.min(p[0], q[0]) + 180) * RGK); c <= Math.floor((Math.max(p[0], q[0]) + 180) * RGK); c++) {
      const k = r * RG + c;
      if (!maskSegs.has(k)) maskSegs.set(k, []);
      maskSegs.get(k).push(p, q);
    }
  }
  const onMask = (v) => {
    const segs = maskSegs.get(cellAt(v));
    if (!segs) return false;
    for (let i = 0; i < segs.length; i += 2) {
      const a = segs[i], b = segs[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L)) : 0;
      if ((a[0] + t * dx - v[0]) ** 2 + (a[1] + t * dy - v[1]) ** 2 < 1e-12) return true;
    }
    return false;
  };
  const touchesMask = (p) => p.some((ring) => ring.some(onMask));
  // A span wholly in the table's years that lies nine-tenths on its land is dropped at once rather than cut, which would leave only
  // slivers along the coast for the step below to drop (the tables run for centuries, so there are many of them, and cutting each
  // from the mask's tiles took more memory than the build has).
  const maskCells = cellsOf(mask);
  let dropped = 0;
  list = list.filter((s) => {
    if (s.small || TABLE_SRC.has(s.src) || s.first < FROM || s.last > TO || !boxHit(s.box, mb)) return true;
    const cs = s.cells || cellsOf(s.polys), all = cellSum(cs);
    if (!all) return true;
    let w = 0;
    for (const i of cs) if (maskCells.has(i)) w += cellW(i);
    if (w < WHOLE * all || all - w >= OFF_CELLS) return true;
    dropped++;
    return false;
  });
  const edits = [];
  for (const s of list) {
    if (s.small || s.last < FROM || s.first > TO || !boxHit(s.box, mb)) continue;
    let hit = false;
    for (const t of tiles) if (boxHit(s.box, t.box)) { hit = true; edits.push({ base: s, first: Math.max(s.first, FROM), last: Math.min(s.last, TO), polys: t.polys, add: false }); }
    if (hit) s.tableMasked = true;
  }
  list = reshape(list, edits, false);
  let shorn = 0;
  list = list.map((s) => {
    if (!s.tableMasked) return s;
    const inside = s.first >= FROM && s.last <= TO && !TABLE_SRC.has(s.src);
    const polys = inside ? s.polys.filter((p) => { if (!touchesMask(p)) return true; const pk = km2Of([p]); if (pk >= KEEP_KM2 && (!THICK_KM || (2 * pk) / ringKm(p[0]) >= THICK_KM)) return true; const cs = cellsOf([p]); if (!cs.size) return !near.has(cellAt(p[0][0])); let n = 0; for (const c of cs) if (near.has(c)) n++; return n <= 0.5 * cs.size; }) : s.polys;
    if (polys.length !== s.polys.length) shorn++;
    const out = polys.length === s.polys.length ? { ...s } : polys.length ? withBox({ ...s, polys, geoHash: undefined }) : null;
    if (out) delete out.tableMasked;
    return out;
  }).filter(Boolean);
  return { list, mb, maskCells, dropped, cuts: edits.length, shorn };
};
// After the cut: what is left of a state the table also draws (Portugal's islands, say) carries no name of its own in those years,
// and the small territories keep their land, cut out of the table's spans.
const tableJoin = (list, spans, FROM, TO, mb) => {
  let quiet = 0;
  for (const s of list) {
    if (s.noLabel || s.first < FROM || s.last > TO) continue;
    const size = cellSum(s.cells || cellsOf(s.polys));
    if (spans.some((t) => t.name === s.name && t.first <= s.last && s.first <= t.last && cellSum(t.cells) > size)) { s.noLabel = true; quiet++; }
  }
  const keepSmall = [];
  for (const sm of list) {
    if (!sm.small || sm.last < FROM || sm.first > TO || !boxHit(sm.box, mb)) continue;
    for (const t of spans) if (t.first <= sm.last && sm.first <= t.last && boxHit(t.box, sm.box)) keepSmall.push({ base: t, first: Math.max(t.first, sm.first), last: Math.min(t.last, sm.last), polys: sm.polys, add: false });
  }
  return { cutSpans: reshape(spans, keepSmall, false), quiet, kept: keepSmall.length };
};

const napoleonic = (list) => {
  const unitsPath = resolve(dirname(provincesPath), "units.json");
  if (!existsSync(unitsPath)) { console.log("napoleonic: no units.json beside UCHRONIA's provinces, so Europe from " + NAPOLEONIC_FROM + " to " + NAPOLEONIC_TO + " keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(unitsPath, "utf8"));
  const provinces = JSON.parse(readFileSync(provincesPath, "utf8")).objects.provinces.geometries.map((g) => g.properties);
  const notes = [];
  const N = buildNapoleonic({ topo, provinces, client, clip, neAll, rewind, polysOf, log: (m) => notes.push(m) });
  notes.forEach((m) => console.log("napoleonic: " + m));
  let { list: cut, mb, maskCells, dropped, cuts, shorn } = maskOut(list, N.mask, NAPOLEONIC_FROM, NAPOLEONIC_TO);
  list = cut;
  // The table's first spans start on 1 January 1803, or on the day of an entry of 1803 that names them and falls in 1802 (the
  // Italian Republic, the French annexation of Piedmont); the sources' spans of 1802 that lie mostly on the table's land end
  // the day before the table's span that covers most of them begins, rather than on the days the dated table gives the
  // changes of 1803 it draws from its first day.
  const early = new Map();
  const table = resolve(here, "dated-days.json");
  if (existsSync(table)) for (const e of JSON.parse(readFileSync(table, "utf8")).changes) if (e.y === NAPOLEONIC_FROM && e.date < NAPOLEONIC_FROM + "-01-01") for (const n of e.names) early.set(n, Math.min(early.get(n) ?? Infinity, dayOf(e.date)));
  const spans = N.spans.map(({ host, from, to, ...s }) => withBox({ ...s, ...(s.dayFrom ? {} : { dayFrom: [s.first, early.get(s.name) ?? dayOf(s.first + "-01-01")] }), people: 0, src: "napoleonic", ...(host ? { noLabel: true } : {}) }));
  const firsts = spans.filter((t) => t.first === NAPOLEONIC_FROM);
  let ended = 0;
  for (const s of list) {
    if (s.last !== NAPOLEONIC_FROM - 1 || s.small || !boxHit(s.box, mb)) continue;
    const cs = s.cells || cellsOf(s.polys), all = cellSum(cs);
    let w = 0;
    for (const i of cs) if (maskCells.has(i)) w += cellW(i);
    if (w < 0.5 * all) continue;
    let best = null, most = 0;
    for (const t of firsts) {
      if (!boxHit(t.box, s.box)) continue;
      let k = 0;
      for (const i of cs) if (t.cells.has(i)) k += cellW(i);
      if (k > most) { most = k; best = t; }
    }
    s.dayTo = [s.last, best && most >= 0.5 * all ? best.dayFrom[1] - 1 : dayOf(s.last + "-12-31")];
    ended++;
  }
  const { cutSpans, quiet, kept } = tableJoin(list, spans, NAPOLEONIC_FROM, NAPOLEONIC_TO, mb);
  console.log("napoleonic: " + spans.length + " spans on " + N.units + " units, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + ended + " spans of " + (NAPOLEONIC_FROM - 1) + " ended on the table's first days, " + quiet + " left with no name beside the table's, " + kept + " cuts of small territories out of the table's spans, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};

// The Caucasus from 1445 to 1885 (`tools/caucasus.mjs`): its spans replace every other span on its land in those years, the
// medieval bridge's in the North Caucasus among them, as the tables of Europe's do. Its pieces of the empires (the Ottoman
// Empire, Iran, Russia, the hordes) carry no name of their own where the sources draw the same state larger beside them.
const caucasus = (list) => {
  const unitsPath = resolve(dirname(provincesPath), "units.json");
  if (!existsSync(unitsPath)) { console.log("caucasus: no units.json beside UCHRONIA's provinces, so the Caucasus keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(unitsPath, "utf8"));
  const provinces = JSON.parse(readFileSync(provincesPath, "utf8")).objects.provinces.geometries.map((g) => g.properties);
  const notes = [];
  const C = buildCaucasus({ topo, provinces, client, clip, rewind, polysOf, log: (m) => notes.push(m) });
  notes.forEach((m) => console.log("caucasus: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, CAUCASUS_FROM, CAUCASUS_TO);
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "caucasus", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, CAUCASUS_FROM, CAUCASUS_TO, mb);
  console.log("caucasus: " + spans.length + " spans on " + C.units + " pieces of units, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " table spans of the empires with no name of their own, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};

// The Orenburg line, 1749 to 1808 (Noah, 14 December 2026, of the map on 15 June 1782 between Orenburg and Orsk: slivers named "Central
// Asian khanates" along the Ural and the Tobol, "please fix"). The map of 1783 of historical-basemaps draws one "central Asian khanates"
// over all of today's Kazakhstan and the strip of Russia north of it, and the maps of 1783 and 1800 hold the years 1749 to 1807 (and
// Cliopatria's Kazakh Khanate, which would have held the strip, was dropped from 1718 by CLIO_REDATE). Central Asia's mask cuts today's
// Kazakhstan out of that shape and leaves its pieces in Russia, more than the keep rules of maskOut drop: 13,000 km2 round Orsk, 9,500
// along the Ural below Orenburg, 5,000 on the Uy and the upper Tobol, and (to 1751) 27,000 round Omsk. That land was Russia's: the Orenburg
// line of forts along the Yaik (Ural) stood from the 1730s and 1740s (Orsk 1735, Orenburg at its present site 1743), the Uy line above it
// (Troitsk 1743), and Omsk from 1716. So the pieces north of 50 degrees N, in those years, are given to the Russian Empire's own shape of
// the year (the largest that reaches them), as plain land of it, with no shape and no inner border of their own, and the name appears
// nowhere on the map there. Before 1749 and from 1809 the sources draw Russia there already.
const ORENBURG = { name: "Central Asian khanates", owner: "Russian Empire", from: 1749, to: 1808, south: 50, reach: 0.5 };
const orenburgLine = (list) => {
  const O = ORENBURG, russia = list.filter((s) => s.name === O.owner && !s.small && !s.people && s.last >= O.from && s.first <= O.to);
  const edits = [];
  let moved = 0;
  for (const s of list) {
    if (s.name !== O.name || s.small || s.last < O.from || s.first > O.to) continue;
    const mine = s.polys.filter((p) => boxOf([p])[1] >= O.south);
    if (!mine.length) continue;
    const mb = boxOf(mine), near = [mb[0] - O.reach, mb[1] - O.reach, mb[2] + O.reach, mb[3] + O.reach];
    let run = null;
    const close = () => { if (run && run.to) { edits.push({ base: s, first: run.first, last: run.last, polys: mine, add: false }, { base: run.to, first: run.first, last: run.last, polys: mine, add: true }); moved += mine.length; } run = null; };
    for (let y = Math.max(s.first, O.from); y <= Math.min(s.last, O.to); y++) {
      let best = null, size = -1;
      for (const r of russia) {
        if (r.first > y || r.last < y || !boxHit(r.box, near)) continue;
        const k = cellSum(r.cells || (r.cells = cellsOf(r.polys)));
        if (k > size) { size = k; best = r; }
      }
      if (!best) { close(); console.log("orenburg: no " + O.owner + " beside the " + O.name + " in " + y + ", so its pieces there are kept"); continue; }
      if (run && run.to === best && run.last === y - 1) run.last = y; else { close(); run = { to: best, first: y, last: y }; }
    }
    close();
  }
  console.log("orenburg: " + moved + " pieces of the " + O.name + " given to the " + O.owner + " in " + edits.length / 2 + " stretches");
  return edits.length ? reshape(list, edits, false) : list;
};
const centralAsia = (list) => {
  const zonesPath = resolve(here, "central-asia-zones.json");
  if (!existsSync(zonesPath)) { console.log("centralasia: no tools/central-asia-zones.json, so Central Asia keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = buildCentralAsia({ topo, client, rewind, polysOf, log: (m) => notes.push(m) });
  notes.forEach((m) => console.log("centralasia: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, CA_FROM, CA_TO, { offKm2: CA_OFF_KM2, keepKm2: CA_KEEP_KM2, keepThickKm: CA_KEEP_THICK_KM });
  list = orenburgLine(cut);
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "centralasia", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, CA_FROM, CA_TO, mb);
  console.log("centralasia: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// The partition of Africa, 1880 to 1914 (Noah, 16 and 17 December 2026: "the transition between 1885 and 1886 in africa needs to be
// smoother and more accurate", and "a colony claimed but did not yet control should show the claim as well (for example hatched)";
// docs/superpowers/specs/2026-12-17-chronia-africa-partition-design.md). The five tables of Africa are built by the machinery they share
// (tools/africa-partition.mjs), which gives each span its claimant, if any. A row whose timeline runs on past 1885 or carries a claim
// is the partition's: its zones (PART.mask, all five tables' together) are left alone by the Berlin step of 1885 (africa1885), by
// BACKDATE, and by the carry of Africa's own states and peoples from 1886, and from 1886 its African owner is laid over CShapes until
// the entry that hands it to a colony (addPartition). Every other row behaves as before.
const PART = { tables: [], mask: [], box: null };
const PART_FRINGE_KM2 = 1500;
const africaTable = (env, T) => {
  const bad = checkRows(T.rows, T.owners, T.label);
  if (bad.length) throw new Error("partition: " + bad.join("; "));
  const C = tableSpans(env, T);
  if (C.partition.rows.length) {
    PART.tables.push({ label: T.label, src: T.src, O: T.owners, partition: C.partition });
    PART.mask = PART.mask.length ? rewind(tryClip(clip.union, PART.mask, C.partition.mask) || PART.mask.concat(C.partition.mask)) : C.partition.mask;
    PART.box = boxOf(PART.mask);
    console.log("partition: " + T.label + ": " + C.partition.rows.length + " rows of the partition (" + Math.round(km2Of(C.partition.mask)) + " km²)");
  }
  return C;
};
// What is left of `polys` off the partition's land. The pieces the cut parts from a body and that are smaller than both
// PART_FRINGE_KM2 and the land the cut took from it (the strips between today's units and the lines the other source drew;
// dispute-fringe.mjs) go with the cut, and are dropped here.
const offPartition = (polys) => (PART.mask.length && polys.length && boxHit(boxOf(polys), PART.box) ? rewind(cutFringe(polys, PART.mask, fringeOps, PART_FRINGE_KM2).rest).filter((q) => polyKm2(q) >= 0.5) : polys);
// The Central Sudan and the Bight of Benin, 1445 to 1885, from its own table (tools/west-africa.mjs; Noah, 2 December 2026), as Central
// Asia's is.
const westAfrica = (list) => {
  const zonesPath = resolve(here, "west-africa-zones.json");
  if (!existsSync(zonesPath)) { console.log("westafrica: no tools/west-africa-zones.json, so West Africa keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: westAfricaRows(), owners: westAfricaOwners(), label: "west-africa", src: "westafrica" });
  notes.forEach((m) => console.log("westafrica: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, WA_FROM, WA_TO, { offKm2: WA_OFF_KM2, keepKm2: WA_KEEP_KM2, keepThickKm: WA_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "westafrica", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, WA_FROM, WA_TO, mb);
  console.log("westafrica: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// Senegambia, the Upper Guinea coast, the Niger bend, the Volta basin, and the Gold and Slave Coasts, 1445 to 1885, from their own table
// (tools/guinea.mjs; Noah, 4 December 2026), as the Central Sudan's is. It runs after westAfrica, so the Songhai Empire's piece in
// Niger is still left unlabelled beside the source's larger Songhai in Mali, which this step then replaces with its own.
const guinea = (list) => {
  const zonesPath = resolve(here, "guinea-zones.json");
  if (!existsSync(zonesPath)) { console.log("guinea: no tools/guinea-zones.json, so Senegambia, the Niger bend, and the Guinea coast keep their source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: guineaRows(), owners: guineaOwners(), label: "guinea", src: "guinea" });
  notes.forEach((m) => console.log("guinea: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, GU_FROM, GU_TO, { offKm2: GU_OFF_KM2, keepKm2: GU_KEEP_KM2, keepThickKm: GU_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "guinea", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, GU_FROM, GU_TO, mb);
  console.log("guinea: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// The Swahili coast, the Great Lakes, the Kongo and Angola, the Congo basin, Katanga, Zambia, and Malawi, 1445 to 1885, from their own
// table (tools/east-central.mjs; Noah, 5 December 2026: "also, can you keep going with east africa and central africa now"), as
// Senegambia's and the Guinea coast's are.
const eastCentral = (list) => {
  const zonesPath = resolve(here, "east-central-zones.json");
  if (!existsSync(zonesPath)) { console.log("eastcentral: no tools/east-central-zones.json, so East and Central Africa keep their source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: ecRows(), owners: ecOwners(), label: "east-central", src: "eastcentral" });
  notes.forEach((m) => console.log("eastcentral: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, EC_FROM, EC_TO, { offKm2: EC_OFF_KM2, keepKm2: EC_KEEP_KM2, keepThickKm: EC_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "eastcentral", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, EC_FROM, EC_TO, mb);
  console.log("eastcentral: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// Southern Africa and Madagascar, 1445 to 1885, from their own table (tools/southern.mjs; Noah, 6 December 2026: "work on
// Southern Africa for the build too"), as East and Central Africa's are.
const southern = (list) => {
  const zonesPath = resolve(here, "southern-zones.json");
  if (!existsSync(zonesPath)) { console.log("southern: no tools/southern-zones.json, so Southern Africa and Madagascar keep their source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: saRows(), owners: saOwners(), label: "southern", src: "southern" });
  notes.forEach((m) => console.log("southern: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, SAF_FROM, SAF_TO, { offKm2: SAF_OFF_KM2, keepKm2: SAF_KEEP_KM2, keepThickKm: SAF_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "southern", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, SAF_FROM, SAF_TO, mb);
  console.log("southern: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// The Caribbean, 1445 to 1885, from its own table (tools/caribbean.mjs; Noah, 6 December 2026: "please cover the colonization of the
// caribbean as the next historical pack"), as Southern Africa's is. It runs after the Americas' peoples are carried (nativeCarry) and
// after North America's colonies, so the sources' peoples and colonies give way to it on the islands, in Belize, on the Mosquito
// Coast, and in the Guianas; and it runs in a fast build too (it is not inside naStep), whose box reaches its frame.
// The land the Caribbean table leaves to nobody (the Bahamas after the Lucayans, the Virgin Islands, the Caymans before 1670, western
// Hispaniola after the devastaciones), by years, which the islands' adoption below leaves blank rather than give to the span nearest.
let carBlank = [];
const caribbean = (list) => {
  const zonesPath = resolve(here, "caribbean-zones.json");
  if (!existsSync(zonesPath)) { console.log("caribbean: no tools/caribbean-zones.json, so the Caribbean keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = buildCaribbean({ topo, client, rewind, polysOf, log: (m) => notes.push(m) });
  notes.forEach((m) => console.log("caribbean: " + m));
  carBlank = C.empties.map((e) => ({ ...e, box: boxOf(e.polys) }));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, CAR_FROM, CAR_TO, { offKm2: CAR_OFF_KM2, keepKm2: CAR_KEEP_KM2, keepThickKm: CAR_KEEP_THICK_KM });
  list = cut;
  // The sources' islands often lie a little off Natural Earth's (Martinique, Anguilla, and the Turks Islands by a few kilometres), so
  // after the cut a span keeps whole islands beside the table's that touch none of its land, which drew New France, the Province of
  // Quebec, and the colonial empires by the islands. A piece under CAR_KEEP_KM2 that lies wholly within about 50 km of the table's land
  // is dropped, in the table's years (the islands farther out, Cozumel or Los Roques, keep their pieces).
  // The mask's cells, with the cells of its coasts' points, since an island smaller than a cell holds no cell's middle.
  const carCells = new Set(cellsOf(C.mask));
  for (const poly of C.mask) for (const p of poly[0]) carCells.add(cellAt(p));
  const nearCar = dilate(dilate(carCells));
  let strays = 0;
  list = list.map((s) => {
    if (s.small || s.first < CAR_FROM || s.last > CAR_TO || !boxHit(s.box, mb)) return s;
    const polys = s.polys.filter((p) => { if (km2Of([p]) >= CAR_KEEP_KM2) return true; const cs = cellsOf([p]); const c0 = cellAt(p[0][0]); return cs.size ? ![...cs].every((c) => nearCar.has(c)) : !nearCar.has(c0); });
    if (polys.length === s.polys.length) return s;
    strays += s.polys.length - polys.length;
    return polys.length ? withBox({ ...s, polys, geoHash: undefined, cells: undefined }) : null;
  }).filter(Boolean);
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "caribbean", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, CAR_FROM, CAR_TO, mb);
  console.log("caribbean: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + strays + " stray islands of other spans dropped beside its land, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// The Horn of Africa, 1445 to 1885, from its own table (tools/horn.mjs; Noah, 2 December 2026).
const horn = (list) => {
  const zonesPath = resolve(here, "horn-zones.json");
  if (!existsSync(zonesPath)) { console.log("horn: no tools/horn-zones.json, so the Horn keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: hornRows(), owners: hornOwners(), label: "horn", src: "horn" });
  notes.forEach((m) => console.log("horn: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, HORN_FROM, HORN_TO, { offKm2: HORN_OFF_KM2, keepKm2: HORN_KEEP_KM2, keepThickKm: HORN_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "horn", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, HORN_FROM, HORN_TO, mb);
  console.log("horn: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// The Nile, 1881 to 1920: Egypt's Sudan, the Mahdist State, Darfur, and the south, from its own table (tools/nile.mjs; the partition of
// Africa, 17 December 2026), as the Horn's is. It begins in 1881, so the sources' spans keep the Sudan before then. Egypt's Sudan and
// Italy's Kassala carry no label of their own beside a span of the same name in the same years, whatever its size: the Sudan of
// 1881 to 1885 is larger than Egypt itself, and the label belongs to Egypt.
const nile = (list) => {
  const zonesPath = resolve(here, "nile-zones.json");
  if (!existsSync(zonesPath)) { console.log("nile: no tools/nile-zones.json, so the Sudan keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = africaTable({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: nileRows(), owners: nileOwners(), label: "nile", src: "nile", start: NILE_START });
  notes.forEach((m) => console.log("nile: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, NILE_FROM, NILE_TO, { offKm2: NILE_OFF_KM2, keepKm2: NILE_KEEP_KM2, keepThickKm: NILE_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "nile", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  // tableJoin quiets a source span beside a larger table span of the same name; a table span with no label of its own (Egypt's Sudan
  // beside Egypt) must not take Egypt's label away.
  const quietBefore = new Set(list.filter((s) => s.noLabel)), labelled = new Set(spans.filter((t) => !t.noLabel).map((t) => t.name));
  const { cutSpans, quiet: quiet0 } = tableJoin(list, spans, NILE_FROM, NILE_TO, mb);
  let quiet = quiet0;
  for (const s of list) if (s.noLabel && !quietBefore.has(s) && !labelled.has(s.name)) { s.noLabel = false; quiet--; }
  console.log("nile: " + spans.length + " spans on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of states named beside them unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};

// Europe from 476 (`tools/medieval.mjs`; Anatolia's east, the Levant, and the Caucasus from 962): its spans replace every
// other span on the land the table covers in those years, as the Napoleonic table's do. A table span that shares its name with a larger span the sources draw outside the frame in the
// same years (the Eastern Roman Empire in Egypt, the Caliphates, Khazaria) carries no name of its own, so the state is named once.
const medieval = (list) => {
  const unitsPath = resolve(dirname(provincesPath), "units.json");
  if (!existsSync(unitsPath)) { console.log("medieval: no units.json beside UCHRONIA's provinces, so Europe from " + MEDIEVAL_FROM + " to " + MEDIEVAL_TO + " keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(unitsPath, "utf8"));
  const provinces = JSON.parse(readFileSync(provincesPath, "utf8")).objects.provinces.geometries.map((g) => g.properties);
  const notes = [];
  const T = buildMedieval({ topo, provinces, client, clip, rewind, polysOf, log: (m) => notes.push(m) });
  notes.forEach((m) => console.log("medieval: " + m));
  let { list: cut, mb, dropped, cuts, shorn } = maskOut(list, T.mask, MEDIEVAL_FROM, MEDIEVAL_TO);
  list = cut;
  if (T.maskExt.length) {
    const e = maskOut(list, T.maskExt, EXT_FROM, MEDIEVAL_TO);
    list = e.list;
    mb = [Math.min(mb[0], e.mb[0]), Math.min(mb[1], e.mb[1]), Math.max(mb[2], e.mb[2]), Math.max(mb[3], e.mb[3])];
    dropped += e.dropped; cuts += e.cuts; shorn += e.shorn;
  }
  if (T.maskBridge.length) {
    // Since 14 November 2026 the bridge covers the table's whole main frame, so the sources are masked over it as over the table before 1445.
    const e = maskOut(list, T.maskBridge, MEDIEVAL_TO + 1, BRIDGE_TO);
    list = e.list;
    mb = [Math.min(mb[0], e.mb[0]), Math.min(mb[1], e.mb[1]), Math.max(mb[2], e.mb[2]), Math.max(mb[3], e.mb[3])];
    dropped += e.dropped; cuts += e.cuts; shorn += e.shorn;
  }
  const spans = T.spans.map(({ host, size, ...s }) => withBox({ ...s, src: "medieval", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; });
  const { cutSpans, quiet, kept } = tableJoin(list, spans, MEDIEVAL_FROM, BRIDGE_TO, mb);
  console.log("medieval: " + spans.length + " spans on " + T.units + " pieces of units, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " table spans with no name beside the sources', " + kept + " cuts of small territories out of the table's spans, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};

const italy = (list) => {
  const zonesPath = resolve(here, "italy-zones.json");
  if (!existsSync(zonesPath)) { console.log("italy: no tools/italy-zones.json, so Italy from " + ITALY_FROM + " to " + ITALY_TO + " keeps its source shapes"); return list; }
  const t0 = Date.now();
  const I = buildItaly({ topo: JSON.parse(readFileSync(zonesPath, "utf8")), client, rewind });
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, I.mask, ITALY_FROM, ITALY_TO);
  const spans = I.spans.map((s) => withBox({ ...s, src: "italy" }));
  const { cutSpans, quiet, kept } = tableJoin(cut, spans, ITALY_FROM, ITALY_TO, mb);
  console.log("italy: " + spans.length + " spans on " + I.zones + " zones, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + kept + " small territories kept, " + Math.round((Date.now() - t0) / 1000) + " s");
  return cut.concat(cutSpans);
};

let southAsiaLate = [];
const southAsia = (list) => {
  const unitsPath = resolve(dirname(provincesPath), "units.json");
  if (!existsSync(unitsPath)) { console.log("southasia: no units.json beside UCHRONIA's provinces, so South Asia keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(unitsPath, "utf8"));
  const provinces = JSON.parse(readFileSync(provincesPath, "utf8")).objects.provinces.geometries.map((g) => g.properties);
  const S = buildSouthAsia({ topo, provinces, client, rewind });
  southAsiaLate = S.late;
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, S.mask, SA_FROM, SA_TO, { offKm2: SA_OFF_KM2 });
  const spans = S.early.map(({ from, to, ...s }) => withBox({ ...s, src: "southasia", ...(s.first >= 1801 && +from.slice(0, 4) === s.first ? { dayFrom: [s.first, dayOf(from)] } : {}), ...(s.last >= 1801 && +to.slice(0, 4) === s.last && to < SA_TO + "-12-31" ? { dayTo: [s.last, dayOf(to)] } : {}) }));
  const { cutSpans, quiet, kept } = tableJoin(cut, spans, SA_FROM, SA_TO, mb);
  console.log("southasia: " + spans.length + " spans on " + S.units + " units in " + S.regions + " regions, " + S.late.length + " spans from 1886, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + kept + " small territories kept, " + Math.round((Date.now() - t0) / 1000) + " s");
  return cut.concat(cutSpans);
};
function addSouthAsia(list) {
  let n = 0;
  for (const s of southAsiaLate) {
    const a = Math.max(0, dayOf(s.from)), b = dayOf(s.to);
    if (b < a) continue;
    const sm = withBox({ name: s.name, wiki: s.wiki, ruler: s.ruler, part: s.part, people: s.people, b: s.b, status: s.status, first: a, last: b, polys: s.polys, src: "southasia" });
    list = carve(list, sm);
    list.push(sm);
    n++;
  }
  console.log("southasia: " + n + " spans laid over CShapes from 1886");
  return list;
}
// The partition's rows joined (coordinator, 18 December 2026: "names of states laid from 1886 are small or missing"). The page draws
// one name for a polity, on its row with the largest label, sized by that row's land (app.js, finishSnap), and the partition leaves a
// state's land of a day in many rows: the pieces addPartition lays beside CShapes' (or CS_BACK's) own row of the state, the strips it
// carves, and the rows of Cliopatria, the seam, and the carry of the same state, each cut in time wherever a neighbour changes; and
// the dated side has the same, a state's land of 1885 in the rows of two tables, or of a table and the seam. Two passes, over `items`
// ({ a, z: first and last day; polys; cond; name; labelled; piece; x: the row }):
//  1. Rows of one condition (`cond`: the same polity, owner or ruler, status, people's kind, and claimant) are joined: for each
//     stretch of days on which the set of such rows in force is the same, one row that is their union, labelled if any of them was,
//     with the attributes of the largest (`x`: its lines, dotted or not, and its source); stretches in a row whose union is the same land are one row. So the Mahdist State's
//     laid land and its CS_BACK row of 1890 are one row, labelled for the whole, and a piece laid beside CShapes' own row of a colony
//     joins that row.
//  2. Where a polity still has rows of several conditions on a day (the Sokoto Caliphate's land that Northern Nigeria claims and the
//     land Kamerun claims, in 1900), the largest labelled row carries the one label, placed and sized for the union of them all
//     (`labelPolys`: labelOf takes the largest piece of the union, so the touching land counts as one), and the others carry none
//     (`quiet`); a row is cut in time where the set of rows beside it changes, so that its label is true on each of its days.
// Returns the rows ({ a, z, polys, x, members, labelled, piece, labelPolys, quiet }) and the counts.
function joinRows(items) {
  const area = new Map(), areaOf = (it) => { if (!area.has(it)) area.set(it, km2Of(it.polys)); return area.get(it); };
  const unionOf = (on) => (on.length === 1 ? on[0].polys : unionSafe(on[0].polys, on.slice(1).map((r) => r.polys)));
  const stretches = (rows) => {
    const cuts = [...new Set(rows.flatMap((r) => [r.a, r.z + 1]))].sort((a, b) => a - b), out = [];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k], b = cuts[k + 1] - 1, on = rows.filter((r) => r.a <= a && a <= r.z);
      if (on.length) out.push([a, b, on]);
    }
    return out;
  };
  // The whole of the land, not a sample of it: two unions a day apart can share their count of pieces, their rings' lengths, and their
  // first points (Chad's of 1901 and 1902).
  const hashOf = (polys) => createHash("md5").update(JSON.stringify(polys)).digest("hex");
  const groupBy = (list, key) => { const m = new Map(); for (const it of list) { const k = key(it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return [...m.values()]; };
  let joined = 0, cut = 0, quieted = 0;
  const pass1 = [];
  for (const g of groupBy(items, (it) => it.cond)) {
    if (g.length < 2) { pass1.push({ ...g[0], members: g }); continue; }
    const memo = new Map(), out = [];
    for (const [a, b, on] of stretches(g)) {
      const key = on.map((r) => g.indexOf(r)).sort((x, y) => x - y).join(","), labelled = on.some((r) => r.labelled), prev = out[out.length - 1];
      if (prev && prev.z === a - 1 && prev.key === key && prev.labelled === labelled) { prev.z = b; continue; }
      if (!memo.has(key)) memo.set(key, unionOf(on));
      const polys = memo.get(key), hash = hashOf(polys);
      // The same land under other rows (a row cut in time where nothing of its own changed): the stretch before goes on.
      if (prev && prev.z === a - 1 && prev.hash === hash && prev.labelled === labelled) { prev.z = b; prev.members = [...new Set(prev.members.concat(on))]; continue; }
      const base = on.reduce((x, y) => (areaOf(y) > areaOf(x) ? y : x));
      out.push({ key, hash, a, z: b, polys, x: base.x, cond: base.cond, name: base.name, labelled, piece: on.every((r) => r.piece), members: on });
    }
    pass1.push(...out);
    joined += g.length - out.length;
  }
  const rows = [];
  for (const g of groupBy(pass1, (it) => it.name)) {
    if (g.length < 2) { rows.push(...g); continue; }
    const roles = new Map(g.map((r) => [r, []])), memo = new Map();
    for (const [a, b, on] of stretches(g)) {
      const lab = on.filter((r) => r.labelled);
      if (on.length < 2 || !lab.length) { for (const r of on) roles.get(r).push([a, b, "self"]); continue; }
      const main = lab.reduce((x, y) => (km2Of(y.polys) > km2Of(x.polys) ? y : x)), key = on.map((r) => g.indexOf(r)).sort((x, y) => x - y).join(",");
      if (!memo.has(key)) memo.set(key, unionOf(on));
      for (const r of on) roles.get(r).push(r === main ? [a, b, "main:" + key, memo.get(key)] : [a, b, r.labelled ? "quiet" : "self"]);
    }
    for (const r of g) {
      const parts = [];
      for (const p of roles.get(r)) { const q = parts[parts.length - 1]; if (q && q[1] === p[0] - 1 && q[2] === p[2]) q[1] = p[1]; else parts.push(p.slice()); }
      cut += parts.length - 1;
      for (const [a, b, role, lp] of parts) {
        rows.push({ ...r, a, z: b, ...(role === "quiet" ? { quiet: true } : {}), ...(lp ? { labelPolys: lp } : {}) });
        if (role === "quiet") quieted++;
      }
    }
  }
  return { rows, joined, cut, quieted };
}

// The partition of Africa from 1886 (tools/africa-partition.mjs). Each run of a partitioned row from 1 January 1886 to PARTITION_TO
// whose owner is not a state CShapes draws (`csNames`, with its lineages: a colony such as the Congo Free State, Mozambique, or
// Southern Rhodesia, or a state such as the Orange Free State) is laid over the spans from 1886, as South Asia's princely states are:
// the African state or people, with its claimant if it has one. The strips the cut parts from the spans under it (where today's units,
// which the zones follow, and CShapes' lines disagree) go with it as pieces of its own (dispute-fringe.mjs's rule, up to
// PART_FRINGE_KM2), so no sliver of a colony is left between a zone and the land beyond. Small territories keep their land. A run
// whose owner is such a state lays nothing: the zone is that state's own shape in CShapes from the run's first day, with no line of its
// own, and where CShapes' shape of the state does not reach the zone (land CShapes gives to no one), the rest of the zone is laid as a
// piece of the state's span, so it is the state's plain land and not a fill's or nobody's.
function addPartition(list, csNames, endDay) {
  if (!PART.tables.length) return list;
  const t0 = Date.now(), last = new Map(LAST_NAME.map(([a, b]) => [a, b])), nm = (n) => (n && last.get(n)) || n || "";
  const backNames = new Set(CS_BACK.flatMap((b) => b.names.map((x) => x[1])));
  const stateOf = (n) => lineageNames(n).some((m) => csNames.has(m) || backNames.has(m));
  const smalls = list.filter((x) => x.small);
  const laid = [], held = [];
  for (const T of PART.tables) for (const r of lateRuns(T.partition, T.O)) {
    const name = nm(r.at.name), polys = T.partition.shapeOf(r.items);
    if (!polys.length) continue;
    // A zone's last run, from the day of control, goes on with the state's own spans to the end of the data (endDay), so the land
    // CShapes leaves to no one there stays the state's (and its successors', by lineage or by CShapes' code) after PARTITION_TO.
    // An owner with `lay` (tools/nile.mjs: the Mahdist State, Egypt, and Italy's Eritrea in the Sudan, whose shapes in the rows of 1886
    // are wrong for these years) is laid as Africa's own states are, though the rows of 1886 draw a state of its name; where CShapes
    // draws that state itself in those days, the span carries no label, which CShapes' own span keeps.
    if (stateOf(name)) { held.push({ name, polys, box: boxOf(polys), first: r.first, last: r.last >= dayOf(PARTITION_TO) ? endDay : r.last, lay: !!r.at.lay }); continue; }
    // A claimant is only a name on the owner's row: CShapes need not draw it yet.
    const claimant = r.claimant ? nm(r.claimant.name) : "";
    let pieces = [withBox({ name, wiki: r.at.wiki || r.at.name, ruler: nm(r.at.ruler), part: "", people: r.at.people ? 1 : 0, b: 1, status: r.at.ruler ? r.at.status || 0 : 0,
      first: r.first, last: r.last, polys, src: T.src, ...(claimant ? { claimant } : {}) })];
    for (const x of smalls) if (x.first <= r.last && r.first <= x.last && boxHit(x.box, pieces[0].box)) pieces = carve(pieces, x).map((p) => withBox({ ...p }));
    laid.push(...pieces);
  }
  let fringeKm2 = 0, pieces = 0;
  for (const sm of laid) {
    const fringe = [], others = list.filter((x) => !x.small);
    list = carve(others, sm, fringe, PART_FRINGE_KM2).concat(smalls);
    list.push(sm);
    for (const f of fringe) { list.push(withBox({ ...sm, piece: true, noLabel: true, first: f.first, last: f.last, polys: f.polys })); fringeKm2 += km2Of(f.polys); pieces++; }
  }
  // Control (integration, 17 December 2026: "a control entry is true from its own day"). A zone handed to a state CShapes draws is that
  // state's own CShapes shape where CShapes draws the state (or the state that follows it on that land: its lineage, or a CShapes code
  // one of its rows has) over most of the zone. Where it does not yet (the state begins later in CShapes, or its shape does not reach the
  // zone yet), the zone, but for what the state's own shapes hold of it, is laid as the state itself: a piece of its CShapes row of the
  // day, or of its first row from 1886, under that row's name, ruler, and status, over whatever else holds the land, until CShapes'
  // shape of the state covers it; labelled if the state has no other land that day. Where the state's shape covers most of the zone,
  // only the part no CShapes span holds is given to it. An owner with `lay` (tools/nile.mjs: Egypt, Eritrea, and the Mahdist State,
  // whose shapes in the rows of 1886 to 1898 are wrong for the Sudan) is always laid so. After PARTITION_TO only the second rule
  // holds, and only as long as the state goes on.
  let rest = 0, restKm2 = 0, early = 0, earlyKm2 = 0, missing = new Set();
  const shapeNo = new WeakMap();
  let shapes = 0;
  const noOf = (polys) => { if (!shapeNo.has(polys)) shapeNo.set(polys, ++shapes); return shapeNo.get(polys); };
  const isState = (x) => !x.piece && !x.laidAs && (x.cs || x.src === "back");
  const stateSpans = (name) => {
    const kin = new Set(lineageNames(name)), gws = new Set(list.filter((x) => x.cs && kin.has(x.name)).map((x) => String(x.cs.p.gwcode)));
    return list.filter((x) => isState(x) && (kin.has(x.name) || (x.cs && gws.has(String(x.cs.p.gwcode)))));
  };
  const lastDay = dayOf(PARTITION_TO);
  held.forEach((h, hi) => { h.no = hi + 1; });
  for (const h of held) {
    const mine = stateSpans(h.name);
    if (!mine.length) { missing.add(h.name + " from " + yearOfDay(h.first)); continue; }
    const ref = mine.reduce((x, y) => (y.first < x.first ? y : x)), kin = new Set(lineageNames(h.name));
    const near = mine.filter((x) => x.first <= h.last && h.first <= x.last && boxHit(x.box, h.box));
    const all = list.filter((x) => isState(x) && x.first <= h.last && h.first <= x.last && boxHit(x.box, h.box));
    const cuts = [...new Set([h.first, h.last + 1, ...all.flatMap((x) => [x.first, x.last + 1])])].filter((d) => d >= h.first && d <= h.last + 1).sort((a, b) => a - b);
    const zoneKm2 = km2Of(h.polys), memo = new Map(), made = [];
    // The state's successor under another name on that land: once all the state's own rows have ended, a CShapes row under the same
    // ruler (the Natal of 1910 in the Union, French West Africa's land in its colonies of 1904 and 1905) counts as the state's.
    const ruler = ref.cs && String(ref.cs.p.owner) !== String(ref.cs.p.gwcode) ? String(ref.cs.p.owner) : null, mineEnd = Math.max(...mine.map((x) => x.last));
    let covered = false;
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k], b = cuts[k + 1] - 1, on = all.filter((x) => x.first <= a && a <= x.last);
      const onMine = near.filter((x) => x.first <= a && a <= x.last).concat(a > mineEnd && ruler ? on.filter((x) => x.cs && String(x.cs.p.owner) === ruler) : []);
      if (a > lastDay && !onMine.length) break;
      const key = onMine.map((x) => noOf(x.polys)).sort((x, y) => x - y).join(",") + "|" + on.map((x) => noOf(x.polys)).sort((x, y) => x - y).join(",");
      if (!memo.has(key)) {
        const off = onMine.length ? rewind(subtract(h.polys, onMine.map((x) => x.polys))) : h.polys;
        memo.set(key, { off, share: 1 - km2Of(off) / zoneKm2, rest: null });
      }
      const M = memo.get(key);
      // Once CShapes draws the state (or its successor) over most of the zone, CShapes stands there for the rest of the run.
      if (!h.lay && !covered && M.share >= 0.5) covered = true;
      const lay = h.lay || (!covered && a <= lastDay);
      if (!lay && !onMine.length) continue;
      if (!lay && !M.rest) M.rest = rewind(subtract(h.polys, on.map((x) => x.polys))).filter((q) => polyKm2(q) >= 1);
      const polys = lay ? M.off.filter((q) => polyKm2(q) >= 1) : M.rest;
      if (!polys.length) continue;
      // The state's own row of the day, or its last before the day (French West Africa from 8 April to 31 December 1904, which
      // CShapes leaves blank between its end and its colonies' first day), or its first: never a successor's, whose land it is not.
      const own = near.filter((x) => x.first <= a && a <= x.last), before = mine.filter((x) => x.last < a);
      const span = own[0] || (before.length ? before.reduce((x, y) => (y.last > x.last ? y : x)) : ref);
      // A label where the state has no other land that day (Dahomey in 1894, Northeastern Rhodesia before 1900).
      const label = (lay || !own.length) && !list.some((x) => !x.piece && kin.has(x.name) && x.first <= a && a <= x.last);
      const prev = made[made.length - 1], tag = key + "|" + lay + "|" + label + "|" + noOf(span.polys);
      if (prev && prev.tag === tag && prev.last === a - 1) { prev.last = b; continue; }
      made.push({ tag, span, lay, label, first: a, last: b, polys });
    }
    for (const m of made) {
      let span = m.span;
      // A capital only where it lies on the piece.
      if (m.label && span.cs && span.cs.p.capname && span.cs.p.caplong != null && !d3.geoContains({ type: "MultiPolygon", coordinates: m.polys }, [+span.cs.p.caplong, +span.cs.p.caplat])) span = { ...span, cs: { ...span.cs, p: { ...span.cs.p, capname: null } } };
      const piece = withBox({ ...span, piece: !m.label, noLabel: !m.label, laidAs: h.no, first: m.first, last: m.last, polys: m.polys });
      list = carve(list.filter((x) => !x.small), piece).concat(list.filter((x) => x.small));
      list.push(piece);
      if (m.lay) { early++; earlyKm2 += km2Of(m.polys); } else { rest++; restKm2 += km2Of(m.polys); }
    }
  }
  if (missing.size) console.warn("partition: zones handed to a state CShapes does not draw there on those days: " + [...missing].join("; "));
  console.log("partition: " + laid.length + " spans of Africa's states and peoples laid over the spans from 1886 (" + laid.filter((x) => x.claimant).length + " of them claimed), "
    + pieces + " strips of the spans under them given to them (" + Math.round(fringeKm2) + " km²), " + early + " pieces of zones handed to a state before CShapes draws it there laid as that state (" + Math.round(earlyKm2) + " km²), " + rest + " pieces of zones handed to a state that CShapes leaves to no one given to it (" + Math.round(restKm2) + " km²), " + Math.round((Date.now() - t0) / 1000) + " s");
  return list;
}

// South America's claims and frontier, 1494 to 1885 (tools/south-america.mjs; Noah, 23 December 2026: "colonlian latin america
// needs an overhaul along a similar vein. there are also weird little patches of small land that brazil owns"). It runs after the
// Americas' peoples are carried (nativeCarry) and before the Southern Cone's table, which takes its own zones from 1776. Three
// things: Colonial Brazil's small detached shapes become the districts they stood for (the outposts); to 1748 each people's land
// carries its claimant by the line of Tordesillas; and from 1749 each people of 1748 keeps its land, with the state the sources
// draw over it as its claimant, until a zone's year, and the states give that land up. Two corrections of the sources ride with
// it: land they draw in Spain's shape of 1748 and Brazil's after the Treaty of Madrid, where no colony stood, is the nearest
// people's from 1749 (the switch), and a zone of Brazil's side is Brazil's from its year whichever state they draw over it (the
// transfers: Vila Bela, Corumbá, Tabatinga, the upper Rio Negro, the Branco).
const southAmerica = (list) => {
  const zonesPath = resolve(here, "south-america-zones.json");
  if (!existsSync(zonesPath)) { console.log("southamerica: no tools/south-america-zones.json, so South America keeps its source shapes"); return list; }
  const t0 = Date.now();
  const { zones, outposts, lone } = readSouthAmerica({ topo: JSON.parse(readFileSync(zonesPath, "utf8")), client, rewind, polysOf });
  const areas = zones.map((z) => ({ from: z.year, polys: z.polys, box: boxOf(z.polys) }));
  const centreOf = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const boxed = (s) => s.box || (s.box = boxOf(s.polys));
  const cut = (a, b) => { const r = tryClip(clip.intersection, a, b); return r ? rewind(r) : []; };
  // 1. The outposts: a small shape of the owner's near an outpost's place is replaced by the outpost's district, and every other
  // span gives that land up for the years the sources give the shape.
  let swapped = 0;
  const outEdits = [], first = [], gone = [];
  for (const s of list) {
    if (s.people || s.claims || s.name !== OUTPOST_OWNER || !s.polys.length) { first.push(s); continue; }
    const rest = [], put = [], lost = [];
    for (const q of s.polys) {
      const ring = q[0], cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cy = ring.reduce((t, p) => t + p[1], 0) / ring.length;
      const o = polyKm2(q) < OUTPOST_KM2 ? outposts.find((x) => Math.abs(x.x - cx) < OUTPOST_NEAR && Math.abs(x.y - cy) < OUTPOST_NEAR) : null;
      if (o) { put.push(o); lost.push(q); } else rest.push(q);
    }
    if (!put.length) { first.push(s); continue; }
    swapped += put.length;
    const span = withBox({ ...s, polys: unionSafe(rest, put.map((o) => o.polys)) });
    delete span.km2; delete span.pole; delete span.geoHash;
    first.push(span);
    for (const o of put) outEdits.push({ owner: span, first: s.first, last: s.last, polys: o.polys, box: boxOf(o.polys) });
    for (const q of lost) gone.push({ owner: span, first: s.first, last: s.last, poly: q });
  }
  const cutEdits = [];
  for (const e of outEdits) for (const o of first) if (o !== e.owner && o.polys.length && o.first <= e.last && e.first <= o.last && boxHit(boxed(o), e.box) && !(o.name === OUTPOST_OWNER && !o.people)) cutEdits.push({ base: o, first: Math.max(o.first, e.first), last: Math.min(o.last, e.last), polys: e.polys, add: false });
  // The land a diamond leaves beside its district goes back to the neighbour nearest the diamond's centre, in each span of that
  // neighbour's that the diamond's years touch: the sources cut the diamond out of the shapes around it.
  const districts = outposts.map((o) => o.polys);
  let filled = 0;
  for (const g of gone) {
    const left = subtract([g.poly], districts).filter((q) => polyKm2(q) >= 1);
    if (!left.length) continue;
    const gb = boxOf([g.poly]), wide = [gb[0] - 1, gb[1] - 1, gb[2] + 1, gb[3] + 1];
    const near = first.filter((o) => o !== g.owner && o.polys.length && !o.claims && o.first <= g.last && g.first <= o.last && boxHit(boxed(o), wide) && !(o.name === OUTPOST_OWNER && !o.people));
    const i = nearestShape(ringCentre(g.poly), near.map((o) => o.polys));
    if (i < 0) continue;
    for (const o of near) if (o.name === near[i].name && !o.people === !near[i].people) { cutEdits.push({ base: o, first: Math.max(o.first, g.first), last: Math.min(o.last, g.last), polys: left, add: true }); filled++; }
  }
  const staged = cutEdits.length ? reshape(first, cutEdits, false).map((s) => (s.box ? s : withBox(s))) : first;
  // 2. The peoples of the continent are taken out and laid again; the states over them from the seam are the claimants.
  const isPeople = (s) => s.people && !s.claims && s.polys.length && s.last >= SAM_FROM && s.first <= SAM_TO && inSouthAmerica(centreOf(boxed(s)));
  const out = [], mine = [];
  for (const s of staged) (isPeople(s) ? mine : out).push(s);
  const yields = out.filter((s) => !s.people && !s.claims && !s.claimant && s.polys.length && s.last >= SAM_SEAM && s.first <= SAM_TO && boxHit(boxed(s), SAM_BOX));
  const W = [[[[-180, -89], [TORDESILLAS, -89], [TORDESILLAS, 89], [-180, 89], [-180, -89]]]], E = [[[[TORDESILLAS, -89], [180, -89], [180, 89], [TORDESILLAS, 89], [TORDESILLAS, -89]]]];
  const ops = { boxOf, boxHit, intersect: cut, subtract };
  const join = { union: (sets) => unionSafe(sets[0], sets.slice(1)) };
  const keep = (polys) => polys.filter((q) => { const a = polyKm2(q); return a >= SAM_PIECE_KM2 && (2 * a) / ringKm(q[0]) >= SAM_PIECE_WIDTH_KM; });
  const shapeKey = (polys) => createHash("md5").update(polys.flat(2).map((p) => p[0].toFixed(4) + "," + p[1].toFixed(4)).sort().join(";")).digest("hex");
  const src = SOURCES.borders.southamerica ? "southamerica" : null;
  const laid = [], edits = [];
  let early = 0, late = 0, claimed = 0, bases = 0;
  const plain = (s) => !s.people && !s.claims && !s.claimant && s.polys.length && boxHit(boxed(s), SAM_BOX);
  const whole = (spans) => (spans.length > 1 ? unionSafe(spans[0].polys, spans.slice(1).map((s) => s.polys)) : spans[0].polys);
  // The switch: land in SAM_SWITCH.from's shape on the seam's eve and in SAM_SWITCH.to's in its year is added to the nearest
  // people of the eve, for its years from the seam.
  const eve = SAM_SEAM - 1, onEve = mine.filter((s) => s.first < SAM_SEAM && s.last >= eve), extra = new Map();
  const was = out.filter((s) => plain(s) && SAM_SWITCH.from.includes(s.name) && s.first <= eve && eve <= s.last);
  const then = out.filter((s) => plain(s) && s.name === SAM_SWITCH.to && s.first <= SAM_SWITCH.year && SAM_SWITCH.year <= s.last);
  let switched = 0, switchedKm2 = 0;
  if (was.length && then.length && onEve.length) {
    for (const q of cut(whole(was), whole(then))) {
      const a = polyKm2(q);
      if (a < SAM_SWITCH.km2) continue;
      const to = onEve[nearestShape(ringCentre(q), onEve.map((s) => s.polys))];
      if (!extra.has(to)) extra.set(to, []);
      extra.get(to).push(q); switched++; switchedKm2 += a;
    }
  }
  // The transfers: a zone of Brazil's side under another state's shape is cut from that state from the zone's year and added to
  // Brazil's own span of each year (the largest, where it has more than one).
  const brazil = out.filter((s) => plain(s) && BRAZIL_STATES.includes(s.name) && s.last >= SAM_SEAM && s.first <= SAM_TO).map((s) => ({ s, km2: km2Of(s.polys) })).sort((a, b) => b.km2 - a.km2);
  let moved = 0, movedKm2 = 0;
  for (const z of zones) {
    if (!z.brazil) continue;
    const zb = boxOf(z.polys);
    for (const y of yields) {
      if (!boxHit(boxed(y), zb)) continue;
      const runs = transferYears(y.name, Math.max(z.year, SAM_SEAM, y.first), Math.min(SAM_TO, y.last));
      if (!runs.length) continue;
      const got = keep(cut(z.polys, y.polys)), k = km2Of(got);
      if (k < SAM_TRANSFER_KM2) continue;
      for (const [a, b] of runs) {
        edits.push({ base: y, first: a, last: b, polys: got, add: false });
        let t = a;
        while (t <= b) {
          const host = brazil.find((h) => h.s.first <= t && t <= h.s.last);
          if (!host) { t++; continue; }
          const end = Math.min(b, host.s.last);
          edits.push({ base: host.s, first: t, last: end, polys: got, add: true });
          t = end + 1;
        }
        moved++; movedKm2 += k * (b - a + 1);
      }
    }
  }
  const put = (s, q, carried) => {
    const span = withBox({ ...s, first: q.first, last: q.last, polys: q.polys, ...(q.claimant ? { claimant: q.claimant } : {}), ...(carried && src ? { src } : {}) });
    if (!q.claimant) delete span.claimant;
    delete span.km2; delete span.pole; delete span.geoHash;
    laid.push(span);
    if (q.claimant) claimed++;
    return span;
  };
  for (const s of mine) {
    if (s.first < SAM_FROM) laid.push(withBox({ ...s, last: Math.min(s.last, SAM_FROM - 1) }));
    const a1 = Math.max(s.first, SAM_FROM), b1 = Math.min(s.last, SAM_SEAM - 1);
    if (a1 <= b1) {
      const b = boxed(s), sides = { west: b[0] < TORDESILLAS ? (b[2] <= TORDESILLAS ? s.polys : cut(s.polys, W)) : [], east: b[2] > TORDESILLAS ? (b[0] >= TORDESILLAS ? s.polys : cut(s.polys, E)) : [] };
      for (const q of joinAtoms(earlyAtoms(sides, a1, b1), a1, b1, join, keep)) { put(s, q, false); early++; }
    }
    // A people on the map in the seam's eve is carried from the seam to 1885 in that shape.
    if (!(s.first < SAM_SEAM && s.last >= SAM_SEAM - 1)) continue;
    bases++;
    const land = extra.has(s) ? unionSafe(s.polys, [extra.get(s)]) : s.polys, landBox = extra.has(s) ? boxOf(land) : boxed(s);
    const hits = [];
    for (const y of yields) {
      if (!boxHit(boxed(y), landBox)) continue;
      const got = cut(land, y.polys);
      if (km2Of(got) >= SAM_OVERLAP_KM2) hits.push({ name: y.name, first: y.first, last: y.last, got, span: y });
    }
    const pieces = mergeRuns(joinAtoms(lateAtoms({ polys: land, hits, areas, lone, ops }), SAM_SEAM, SAM_TO, join, keep), shapeKey);
    for (const q of pieces) {
      const span = put(s, q, true); late++;
      if (!q.claimant) continue;
      for (const h of hits) if (h.name === q.claimant && h.first <= q.last && q.first <= h.last) edits.push({ base: h.span, first: Math.max(h.first, q.first), last: Math.min(h.last, q.last), polys: q.polys, add: false });
    }
  }
  const result = (edits.length ? reshape(out, edits, false) : out).map((s) => (s.box ? s : withBox(s))).concat(laid);
  console.log("southamerica: " + swapped + " outpost shapes of " + OUTPOST_OWNER + " redrawn as their districts (" + cutEdits.length + " cuts and fills, " + filled + " of them the land a diamond left); " + switched + " pieces of " + SAM_SWITCH.from.join("'s and ") + "'s shapes of " + eve + " in " + SAM_SWITCH.to + "'s of " + SAM_SWITCH.year + " given to the nearest people (" + Math.round(switchedKm2) + " km²); " + moved + " pieces of Brazil's zones under other states passed to Brazil (" + Math.round(movedKm2 / 1e6) + " million km²-years); " + mine.length + " spans of the peoples laid again: " + early + " pieces to " + (SAM_SEAM - 1) + " by the line of Tordesillas, and " + bases + " spans carried from " + SAM_SEAM + " in " + late + " pieces under " + yields.length + " spans of states and " + areas.length + " zones (" + claimed + " claimed pieces in all, " + edits.length + " cuts of the states), " + Math.round((Date.now() - t0) / 1000) + " s");
  return result;
};

// The Southern Cone's frontier, 1776 to 1885, from its own table (tools/southern-cone.mjs; Noah, 23 December 2026: "please work on
// applying the next regions"): the Pampas, Patagonia, the Araucanía, and the Argentine Chaco as their peoples' land, claimed by the
// states, until the day each piece was taken. Its spans are made by the machinery Africa's tables share (tableSpans: a claim is part
// of what makes a span), but the table is not the partition's: it ends with 1885, and nothing of it is laid over CShapes. It runs
// after the Americas' peoples are carried (nativeCarry), so the carried peoples give way to it on its land.
const southernCone = (list) => {
  const zonesPath = resolve(here, "southern-cone-zones.json");
  if (!existsSync(zonesPath)) { console.log("southerncone: no tools/southern-cone-zones.json, so the Southern Cone keeps its source shapes"); return list; }
  const t0 = Date.now();
  const topo = JSON.parse(readFileSync(zonesPath, "utf8"));
  const notes = [];
  const C = tableSpans({ topo, client, rewind, polysOf, log: (m) => notes.push(m) }, { rows: scRows(), owners: scOwners(), label: "southerncone", start: SC_START });
  notes.forEach((m) => console.log("southerncone: " + m));
  const { list: cut, mb, dropped, cuts, shorn } = maskOut(list, C.mask, SC_FROM, SC_TO, { offKm2: SC_OFF_KM2, keepKm2: SC_KEEP_KM2, keepThickKm: SC_KEEP_THICK_KM });
  list = cut;
  const spans = C.spans.map(({ host, from, to, ...s }) => withBox({ ...s, src: "southerncone", host }));
  let hosted = 0;
  for (const t of spans) {
    if (!t.host || t.noLabel) continue;
    const size = cellSum(t.cells);
    if (list.some((s) => s.name === t.name && s.first <= t.last && t.first <= s.last && cellSum(s.cells || cellsOf(s.polys)) > size)) { t.noLabel = true; hosted++; }
  }
  spans.forEach((t) => { delete t.host; if (!t.dayFrom) delete t.dayFrom; if (!t.dayTo) delete t.dayTo; });
  const { cutSpans, quiet } = tableJoin(list, spans, SC_FROM, SC_TO, mb);
  console.log("southerncone: " + spans.length + " spans (" + spans.filter((x) => x.claimant).length + " of them claimed) on " + C.zones + " zones in " + C.rows + " rows, " + cuts + " cuts, " + dropped + " spans dropped whole, " + shorn + " spans cleared of pieces on its land, " + quiet + " source spans left with no name beside the table's, " + hosted + " pieces of larger states unlabelled, " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(cutSpans);
};
// Australia's colonies from 1788 to 1885 (`tools/australia.mjs`): the sources' colonies are dropped in those years, and every
// other span loses the land the colonies held in each year; what the cut leaves of a span off the land (a source's coarser shore
// against Natural Earth's) is dropped. Since 23 December 2026 the Aboriginal nations are not cut so: beyond the frontier of
// settlement (tools/australia-zones.json) each keeps its land with the colony as its claimant, carried on from the sources' last map
// of them to 1885, and the colonies give that land up until the frontier's year (Noah, 23 December 2026: "and australia next").
const AUS_PIECE_KM2 = 40, AUS_PIECE_WIDTH_KM = 4;
const AUS_NAMES = new Set([...AUS_COLONIES.map((c) => c[0]), ...AUSTRALIA_OLD]);
const australia = (list) => {
  const t0 = Date.now();
  const A = buildAustralia({ neAll, clip, rewind, polysOf, tryClip, unionSafe, polyKm2 });
  const ab = AUSTRALIA_BOX, inAus = (b) => b[0] >= ab[0] && b[2] <= ab[2] && b[1] >= ab[1] && b[3] <= ab[3];
  const spans = [];
  for (const s of A.spans) for (const [a, b] of [[s.first, Math.min(s.last, 1800)], [Math.max(s.first, 1801), s.last]]) {
    if (a > b) continue;
    spans.push(withBox({ name: s.name, ruler: britainAt(a), part: "", people: 0, b: 3, status: 1, first: a, last: b, polys: s.polys, wiki: s.wiki, src: "australia",
      ...(a === s.first ? { dayFrom: [a, dayOf(s.from)] } : {}), ...(b === s.last && s.to < AUSTRALIA_TO + "-12-31" ? { dayTo: [b, dayOf(s.to)] } : {}) }));
  }
  let dropped = 0;
  const out = [];
  for (const s of list) {
    if (!AUS_NAMES.has(s.name) || s.people || s.last < AUSTRALIA_FROM || s.first > AUSTRALIA_TO || !boxHit(s.box, ab)) { out.push(s); continue; }
    dropped++;
    if (s.first < AUSTRALIA_FROM) out.push(withBox({ ...s, last: AUSTRALIA_FROM - 1 }));
    if (s.last > AUSTRALIA_TO) out.push(withBox({ ...s, first: AUSTRALIA_TO + 1 }));
  }
  // The frontier: the nations' spans wholly inside Australia's box are taken out of the list here and laid again below.
  const zonesPath = resolve(here, "australia-zones.json"), nations = [], laid = [], colonyEdits = [];
  let carriedFrom = 0, claimedPieces = 0;
  if (existsSync(zonesPath)) {
    const zones = readFrontier({ topo: JSON.parse(readFileSync(zonesPath, "utf8")), client, rewind, polysOf }).map((z) => ({ ...z, box: boxOf(z.polys) }));
    const cells = [];
    for (const k of Object.keys(A.atoms)) {
      if (!A.atoms[k].length) continue;
      const kb = boxOf(A.atoms[k]);
      for (const z of zones) {
        if (z.state !== A.states[k] || !boxHit(kb, z.box)) continue;
        const polys = rewind(tryClip(clip.intersection, A.atoms[k], z.polys) || []).filter((q) => polyKm2(q) >= 1);
        if (polys.length) cells.push({ key: k, year: z.year, polys, box: boxOf(polys) });
      }
    }
    const isNation = (s) => s.people && !s.small && !s.claims && s.last >= AUSTRALIA_FROM && s.first <= AUSTRALIA_TO && s.polys.length && inAus(s.box);
    for (let i = out.length - 1; i >= 0; i--) if (isNation(out[i])) nations.push(out.splice(i, 1)[0]);
    // Each nation is laid from 1788 to 1885 in the shape the sources give it on the eve of the First Fleet (its spans that hold
    // 1787; for a nation the sources first draw later, its first spans). The sources' later maps drop the nations where they draw
    // a colony (the east from the map of 1815), and their last map of any of them runs to 1846.
    const cutOf = (a, b) => { const r = tryClip(clip.intersection, a, b); return r ? rewind(r) : []; };
    const keep = (polys) => polys.filter((q) => { const a = polyKm2(q); return a >= AUS_PIECE_KM2 && (2 * a) / ringKm(q[0]) >= AUS_PIECE_WIDTH_KM; });
    const src = SOURCES.borders.frontier ? "frontier" : null;
    const byName = new Map();
    for (const s of nations) { if (!byName.has(s.name)) byName.set(s.name, []); byName.get(s.name).push(s); }
    for (const [, mine] of byName) {
      for (const s of mine) if (s.first < AUSTRALIA_FROM) laid.push(withBox({ ...s, last: Math.min(s.last, AUSTRALIA_FROM - 1) }));
      let base = mine.filter((s) => s.first < AUSTRALIA_FROM && s.last >= AUSTRALIA_FROM - 1);
      if (!base.length) { const f0 = Math.min(...mine.filter((s) => s.first >= AUSTRALIA_FROM).map((s) => s.first)); base = mine.filter((s) => s.first === f0); carriedFrom++; }
      for (const s of base) {
        const a = Math.max(s.first, AUSTRALIA_FROM), b = AUSTRALIA_TO;
        const atoms = frontierAtoms({ polys: s.polys, box: s.box, first: a, last: b, cells, eras: A.eras, ops: { intersect: cutOf, boxHit } });
        if (!atoms.length) continue;
        for (const q of joinAtoms(atoms, a, b, { union: (sets) => unionSafe(sets[0], sets.slice(1)) }, keep)) {
          const span = withBox({ ...s, first: q.first, last: q.last, polys: q.polys, ...(q.claimant ? { claimant: q.claimant } : {}), ...(src ? { src } : {}) });
          delete span.km2; delete span.pole; delete span.geoHash;
          laid.push(span);
          if (!q.claimant) continue;
          claimedPieces++;
          for (const c of spans) if (c.name === q.claimant && c.first <= q.last && q.first <= c.last && boxHit(c.box, span.box)) colonyEdits.push({ base: c, first: Math.max(c.first, q.first), last: Math.min(c.last, q.last), polys: q.polys, add: false });
        }
      }
    }
    console.log("australia: the frontier in " + zones.length + " zones and " + cells.length + " cells; " + nations.length + " spans of " + byName.size + " nations (" + carriedFrom + " of them first drawn after 1787) laid beyond it in " + laid.length + " pieces (" + claimedPieces + " of them claimed); " + colonyEdits.length + " cuts of the colonies, " + Math.round((Date.now() - t0) / 1000) + " s");
  }
  const edits = [], masks = A.mask.map(([a, b, polys]) => ({ a, b, polys, box: boxOf(polys) }));
  for (const s of out) {
    if (s.small || s.last < AUSTRALIA_FROM || s.first > AUSTRALIA_TO || !boxHit(s.box, ab)) continue;
    let hit = false;
    for (const m of masks) if (s.first <= m.b && m.a <= s.last && boxHit(s.box, m.box)) { hit = true; edits.push({ base: s, first: Math.max(s.first, m.a), last: Math.min(s.last, m.b), polys: m.polys, add: false }); }
    if (hit) s.ausMasked = true;
  }
  const memo = new Map();
  const onLand = (p) => {
    const b = boxOf([p]), local = clipRect(A.land, [b[0] - 0.05, b[1] - 0.05, b[2] + 0.05, b[3] + 0.05]);
    const x = local.length ? tryClip(clip.intersection, [p], local) : [];
    return (x ? km2Of(x) : polyKm2(p)) >= 0.5 * polyKm2(p);
  };
  let shorn = 0;
  const result = reshape(out, edits, false).map((s) => {
    if (!s.ausMasked) return s;
    const inside = s.first >= AUSTRALIA_FROM && s.last <= AUSTRALIA_TO;
    const polys = inside ? s.polys.filter((p) => { const b = boxOf([p]); if (!inAus(b)) return true; if (!memo.has(p)) memo.set(p, onLand(p)); return memo.get(p); }) : s.polys;
    const o = polys.length === s.polys.length ? { ...s } : polys.length ? withBox({ ...s, polys, geoHash: undefined }) : null;
    if (polys.length !== s.polys.length) shorn++;
    if (o) delete o.ausMasked;
    return o;
  }).filter(Boolean);
  console.log("australia: " + spans.length + " spans of " + new Set(spans.map((s) => s.name)).size + " colonies, " + dropped + " source spans of the colonies dropped, " + edits.length + " cuts, " + shorn + " spans cleared of pieces off the land, " + Math.round((Date.now() - t0) / 1000) + " s");
  // The colonies give up what the nations keep; a day's mark stays only on the piece that begins or ends on its year.
  const colonies = colonyEdits.length ? reshape(spans, colonyEdits, false).map((c) => {
    if (c.dayFrom && c.dayFrom[0] !== c.first) delete c.dayFrom;
    if (c.dayTo && c.dayTo[0] !== c.last) delete c.dayTo;
    return c;
  }) : spans;
  return result.concat(laid, colonies);
};

const US_FROM = 1784, US_TO = 1885;
const NA_KEEP = new Set(["Confederate States of America"]);
// The Confederacy on the political map (Noah, 26 December 2026): the states that seceded, whole, from the day each joined it to the
// day its armies surrendered, never shrinking with the front, which the zones of control show month by month (tools/civilwar.py).
// Until then the sources' yearly shapes drew it giving up Tennessee, the Mississippi, and Louisiana year by year, so the political
// map was a rough map of the front, and the zones layer showed almost the same thing. A state joins on its ordinance of secession,
// the first seven on the Confederacy's founding at Montgomery (8 February 1861), Texas on its admission (2 March 1861); it leaves on
// the day of the surrender of the army in its department: Lee at Appomattox (Virginia), Johnston at Bennett Place (the Carolinas,
// Georgia, and Florida), Taylor at Citronelle (Alabama, Mississippi, and Tennessee), and the Trans-Mississippi at New Orleans (Texas,
// Arkansas, and Louisiana). Kentucky and Missouri, whose secessionist governments the Confederacy admitted but which never left the
// Union, stay the Union's, as does West Virginia (Natural Earth's Virginia is the state of today).
const CSA_JOIN = [["1861-02-08", ["SC", "MS", "FL", "AL", "GA", "LA"]], ["1861-03-02", ["TX"]], ["1861-04-17", ["VA"]], ["1861-05-06", ["AR"]], ["1861-05-20", ["NC"]], ["1861-06-08", ["TN"]]];
const CSA_LEAVE = [["1865-04-09", ["VA"]], ["1865-04-26", ["NC", "SC", "GA", "FL"]], ["1865-05-04", ["AL", "MS", "TN"]], ["1865-05-26", ["TX", "AR", "LA"]]];
const CSA_FROM = 1861, CSA_TO = 1865;
// The Continental Divide from 49° N to 42° N, north to south, from the passes along it (Marias, MacDonald, Chief Joseph, Lemhi, Monida, Targhee, Togwotee, Union, South Pass): the western limit of the Louisiana Purchase.
const DIVIDE = [[-114.07, 49], [-113.75, 48.75], [-113.36, 48.32], [-112.85, 47.75], [-112.55, 47.3], [-112.38, 46.9], [-112.31, 46.56], [-112.47, 46.15], [-112.33, 45.87], [-112.95, 45.75], [-113.5, 45.95], [-113.94, 45.68], [-113.7, 45.25], [-113.44, 44.97], [-113.27, 44.82], [-112.8, 44.45], [-112.3, 44.56], [-111.47, 44.71], [-111.27, 44.67], [-111.05, 44.5], [-110.73, 44.44], [-110.5, 44.05], [-110.07, 43.75], [-109.86, 43.47], [-109.6, 43.2], [-109.2, 42.8], [-108.88, 42.36], [-108.7, 42]];
// The basin of the Red River of the North and the Souris south of 49° N, which the Convention of 1818 gave to the United States.
const RED_BASIN = [[-95.15, 49], [-95.3, 48.5], [-95.7, 47.6], [-96, 46.9], [-96.4, 46], [-96.6, 45.6], [-97, 45.8], [-97.6, 46.2], [-98.3, 46.8], [-99.2, 47.4], [-100.2, 47.9], [-101.2, 48], [-102.3, 48.1], [-103.2, 48.4], [-103.8, 48.9], [-103.8, 49]];
// South of this line, east of the Mississippi in Louisiana, is the Isle of Orleans (with the Louisiana Purchase); north of it are the Florida parishes of West Florida.
// The Republic of Texas's western edge, north to south, where its settled and governed land met the land it claimed to the Rio Grande (the
// line historical-basemaps draws, from the Red River near Wichita Falls to Corpus Christi Bay), so that it meets the United States on the
// state lines of Texas, as the claim does.
const RT_WEST = [[-98.72, 34.14], [-99.29, 33.91], [-100.17, 33.26], [-101.1, 32.56], [-102.5, 31.46], [-100.37, 30.05], [-98.94, 28.96], [-97.2, 28.09], [-96.0, 27.5]];
const ORLEANS_NORTH = [[-91.3, 30.36], [-90.85, 30.3], [-90.45, 30.22], [-90.1, 30.18], [-89.75, 30.17], [-89.5, 30.15], [-88.9, 30.1]];
const usAcquisitions = () => {
  const usa = neAll.filter((f) => f.properties.adm0_a3 === "USA"), st = (code) => { const f = usa.find((x) => x.properties.iso_3166_2 === "US-" + code); if (!f) throw new Error("united states: Natural Earth has no " + code); return rewind(polysOf(f.geometry)); };
  const riversPath = resolve(dirname(nePath), "ne_10m_rivers_lake_centerlines.geojson");
  if (!existsSync(riversPath)) return null;
  const rivers = JSON.parse(readFileSync(riversPath, "utf8")).features;
  const U = (...sets) => { const all = sets.filter((s) => s.length); return all.length <= 1 ? all[0] || [] : rewind(tryClip(clip.union, ...all) || all.flat()); };
  const I = (a, b) => rewind(tryClip(clip.intersection, a, b) || []);
  const D = (a, ...b) => subtract(a, b.filter((x) => x.length));
  const ring = (pts) => { const r = pts.slice(); if (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) r.push(r[0]); return rewind(tryClip(clip.union, [[r]]) || [[r]]); };
  // A river as one line, from the end nearest `from`, joining its pieces end to end across gaps of up to 0.5°.
  const river = (name, box, from) => {
    const segs = [];
    for (const f of rivers) {
      if ((f.properties.name || "") !== name || !f.geometry) continue;
      for (const line of f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates) if (line.every((p) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3])) segs.push(line);
    }
    if (!segs.length) throw new Error("united states: Natural Earth has no " + name);
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let best = 0, rev = false, dist = Infinity;
    segs.forEach((s, i) => { if (d(s[0], from) < dist) { dist = d(s[0], from); best = i; rev = false; } if (d(s[s.length - 1], from) < dist) { dist = d(s[s.length - 1], from); best = i; rev = true; } });
    let line = rev ? segs[best].slice().reverse() : segs[best].slice();
    segs.splice(best, 1);
    for (;;) {
      const end = line[line.length - 1];
      let k = -1, r = false, g = 0.5;
      segs.forEach((s, i) => { if (d(s[0], end) < g) { g = d(s[0], end); k = i; r = false; } if (d(s[s.length - 1], end) < g) { g = d(s[s.length - 1], end); k = i; r = true; } });
      if (k < 0) break;
      line = line.concat(r ? segs[k].slice().reverse() : segs[k]);
      segs.splice(k, 1);
    }
    return line;
  };
  const run = (line, test) => { let best = [], cur = []; for (const p of line) { if (test(p)) cur.push(p); else { if (cur.length > best.length) best = cur; cur = []; } } return cur.length > best.length ? cur : best; };
  const mississippi = river("Mississippi", [-96, 28, -88, 48], [-95.21, 47.24]);
  const arkansas = run(river("Arkansas", [-107, 33, -90, 40], [-106.3, 39.25]), (p) => p[0] <= -100);
  const rioGrande = run(river("Rio Grande", [-108, 25, -97, 38], [-107.5, 37.8]), (p) => p[1] >= 31.75 && p[0] <= -106.3);
  const gila = river("Gila", [-115, 32, -108, 34], [-114.6, 32.73]);
  const land = U(...usa.filter((f) => !/^US-(HI)$/.test(f.properties.iso_3166_2)).map((f) => rewind(polysOf(f.geometry))));
  const TX = st("TX"), FL = st("FL"), LA = st("LA"), VT = st("VT"), AK = st("AK");
  const west = ring([[-95.21, 50], ...mississippi, [-89, 20], [-130, 20], [-130, 50]]);
  // The Spanish side of the Adams–Onís line (Texas, then west of 100° W south of the Arkansas, and west of 106.3° W south of 42° N).
  const spanish = U(TX, ring([[-100, 34.56], [-100, arkansas[arkansas.length - 1][1]], ...arkansas.slice().reverse(), [-106.3, 42], [-130, 42], [-130, 20], [-100, 20]]));
  const oregon = I(ring([...DIVIDE, [-130, 42], [-130, 49], [-114.07, 49]]), land);
  const redBasin = I(ring([...RED_BASIN, [-95.15, 49]]), land);
  const gadsden = I(ring([...gila, [gila[gila.length - 1][0], 32.37], [-106.85, 32.37], [-106.55, 31.78], [-106.5, 31], [-115.5, 31], [-115.5, 32.73]]), land);
  const txClaim = I(U(TX, ring([[-100, 34.56], [-100, arkansas[arkansas.length - 1][1]], ...arkansas.slice().reverse(), [-106.3, 42], [-107.5, 42], ...rioGrande, [-103, 31.8], [-100, 31.8]])), land);
  const east = D(land, west, AK);
  const orleans = I(D(I(east, LA), ring([...ORLEANS_NORTH, [-88.9, 31.5], [-91.3, 31.5]])), LA);
  const floridaParishes = D(I(east, LA), orleans);
  const south31 = ring([[-91, 31], [-87.2, 31], [-87.2, 29], [-91, 29]]);
  const mobileMS = I(I(east, st("MS")), south31), mobileAL = I(I(east, st("AL")), ring([[-88.5, 31], [-87.45, 31], [-87.45, 29], [-88.5, 29]]));
  const treaty1783 = D(east, FL, LA, mobileMS, mobileAL);
  const louisiana = U(D(I(land, west), spanish, oregon, redBasin, AK), orleans);
  const cession = D(I(land, spanish), TX, gadsden);
  // Each piece with the year it counts from: in force on 1 July, as elsewhere in the builder.
  const pieces = [
    { key: "Treaty of Paris", from: 1784, polys: D(treaty1783, VT) }, { key: "Vermont", from: 1791, polys: VT },
    { key: "Louisiana Purchase", from: 1804, polys: louisiana }, { key: "West Florida (Baton Rouge)", from: 1811, polys: floridaParishes },
    { key: "West Florida (Mississippi)", from: 1812, polys: mobileMS }, { key: "West Florida (Mobile)", from: 1813, polys: mobileAL },
    { key: "Red River basin", from: 1819, polys: redBasin }, { key: "Florida", from: 1821, polys: FL }, { key: "Texas", from: 1846, polys: TX },
    { key: "Oregon", from: 1846, polys: oregon }, { key: "Mexican Cession", from: 1848, polys: cession }, { key: "Gadsden Purchase", from: 1854, polys: gadsden },
    { key: "Alaska", from: 1868, polys: AK },
  ];
  const rtCore = I(TX, ring([[RT_WEST[0][0], 80], ...RT_WEST, [RT_WEST[RT_WEST.length - 1][0], 0], [-20, 0], [-20, 80]]));
  const mexLand = I(land, spanish), mexStates = ["CA", "NV", "UT", "AZ", "NM", "CO", "WY", "KS", "OK", "TX", "LA", "AR", "OR", "ID", "NE", "MO"].map(st);
  // The acquisitions as coarse outlines, not cut to the land (naClaims cuts a nation's land to the United States once, then to these,
  // which are a few thousand points each where the pieces above carry the coasts): tools/na-cessions.mjs has the claims on each.
  const oregonRing = ring([...DIVIDE, [-130, 42], [-130, 49], [-114.07, 49]]), redRing = ring([...RED_BASIN, [-95.15, 49]]);
  const gadsdenRing = ring([...gila, [gila[gila.length - 1][0], 32.37], [-106.85, 32.37], [-106.55, 31.78], [-106.5, 31], [-115.5, 31], [-115.5, 32.73]]);
  const eastRing = ring([[-95.21, 50], ...mississippi, [-89, 20], [-60, 20], [-60, 50]]);
  const regions = [
    { key: "Treaty of Paris", polys: D(eastRing, FL) }, { key: "Florida", polys: FL }, { key: "Louisiana Purchase", polys: D(west, spanish, oregonRing, redRing) },
    { key: "Red River basin", polys: redRing }, { key: "Texas", polys: TX }, { key: "Oregon", polys: oregonRing },
    { key: "Mexican Cession", polys: D(spanish, TX, gadsdenRing) }, { key: "Gadsden Purchase", polys: gadsdenRing }, { key: "Alaska", polys: AK },
  ];
  return { pieces, VT, oregon, txClaim, TX, rtCore, mexLand, mexStates, regions, land, sized: Object.fromEntries(pieces.map((p) => [p.key, Math.round(km2Of(p.polys) / 1000)])) };
};
let usAcq = null;
const MEXICO_CITY = [-99.13, 19.43];
const holdsPoint = (polys, p) => polys.some((poly) => { let k = false; for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < r[i][0] + ((p[1] - r[i][1]) * (r[j][0] - r[i][0])) / (r[j][1] - r[i][1])) k = !k; return k; });
const northAmerica = (list) => {
  const acq = usAcquisitions();
  usAcq = acq;
  if (!acq) { console.log("north america: no ne_10m_rivers_lake_centerlines.geojson beside the Natural Earth file, so the United States keeps its source shapes"); return list; }
  const bc = neAll.find((f) => f.properties.iso_3166_2 === "CA-BC"), bcSouth = bc ? rewind(tryClip(clip.intersection, rewind(polysOf(bc.geometry)), [[[[-140, 40], [-110, 40], [-110, 54.67], [-140, 54.67], [-140, 40]]]]) || []) : [];
  const years = [...new Set([US_FROM, ...acq.pieces.map((p) => p.from)])].filter((y) => y <= US_TO).sort((a, b) => a - b);
  const periods = years.map((first, i) => {
    const polys = rewind(tryClip(clip.union, ...acq.pieces.filter((p) => p.from <= first).map((p) => p.polys)) || []);
    return { first, last: i + 1 < years.length ? years[i + 1] - 1 : US_TO, polys, box: boxOf(polys) };
  });
  const disputes = [
    { name: "Oregon Country", first: 1819, last: 1845, polys: rewind(tryClip(clip.union, acq.oregon, bcSouth) || acq.oregon), claims: ["United States", "United Kingdom"] },
    { first: 1836, last: 1845, polys: acq.txClaim, minus: "Republic of Texas", claims: ["Republic of Texas", null] },
    { first: 1846, last: 1847, polys: subtract(acq.txClaim, [acq.TX]), claims: ["United States", null] },
  ];
  const isUS = (s) => (s.name === "United States" || s.name === "United States of America") && !s.claims;
  const template = list.find((s) => isUS(s)) || { name: "United States", ruler: "", part: "", people: 0, b: 3, status: 0, wiki: "United States" };
  let out = [];
  for (const s of list) {
    if (s.last < US_FROM || s.first > US_TO || !(isUS(s) || s.ruler === "United States")) { out.push(s); continue; }
    if (s.first < US_FROM) out.push({ ...s, last: US_FROM - 1, uid: uidNext++ });
    if (s.last > US_TO) out.push({ ...s, first: US_TO + 1, uid: uidNext++ });
  }
  // The Republic of Texas on Texas's own lines (its source shape left slivers of the claim between it and the United States along the Red River
  // and the Sabine), and whatever else lay on that land given way to it.
  let rt = 0;
  out = out.map((s) => (s.name === "Republic of Texas" && !s.people && !s.claims && s.first >= 1836 && s.last <= 1845 ? (rt++, withBox({ ...s, polys: acq.rtCore, geoHash: undefined })) : s));
  // Mexico from independence to the Mexican Cession on the Adams–Onís line of 1819, as the United States is: its sources' coarser shapes
  // left blank strips and blocks along the Sabine, the Red River, the 100th meridian, the Arkansas, and the Continental Divide. Its land in
  // today's United States is cut away, then the whole of its side of the line is given to the span that holds Mexico City; Texas's claim and
  // the Republic of Texas are cut from it below, as they are from every span.
  const MEXICO = /^(First Mexican Empire|Federated Republic of Mexico|Centralist Mexico|Mexico)$/, MX_FROM = 1822, MX_TO = 1847;
  const holds = holdsPoint;
  const mexBox = boxOf(acq.mexLand), mexCut = [];
  for (const s of out) {
    if (!MEXICO.test(s.name) || s.people || s.claims || s.last < MX_FROM || s.first > MX_TO || !boxHit(s.box, mexBox)) continue;
    for (const polys of acq.mexStates) mexCut.push({ base: s, first: Math.max(s.first, MX_FROM), last: Math.min(s.last, MX_TO), polys, add: false });
  }
  out = reshape(out, mexCut, false);
  const mexAdd = [];
  for (const s of out) if (MEXICO.test(s.name) && !s.people && !s.claims && s.last >= MX_FROM && s.first <= MX_TO && holds(s.polys, MEXICO_CITY)) mexAdd.push({ base: s, first: Math.max(s.first, MX_FROM), last: Math.min(s.last, MX_TO), polys: acq.mexLand, add: true });
  out = reshape(out, mexAdd, false);
  console.log("north america: Mexico on the Adams–Onís line from " + MX_FROM + " to " + MX_TO + ", " + mexCut.length + " cuts and " + mexAdd.length + " spans given its land in today's United States");
  // The sources' Confederacy is left out from 1861 to 1865; its own spans are drawn below (CSA_JOIN, CSA_LEAVE).
  const csaTemplate = out.find((s) => s.name === "Confederate States of America" && !s.people && !s.claims);
  out = out.filter((s) => !(s.name === "Confederate States of America" && !s.claims && s.first <= CSA_TO && s.last >= CSA_FROM));
  const added = [], cuts = [];
  if (rt) cuts.push({ first: 1836, last: 1845, polys: acq.rtCore, box: boxOf(acq.rtCore), skip: (s) => s.name === "Republic of Texas" || s.people });
  for (const pd of periods) {
    const keep = out.filter((s) => NA_KEEP.has(s.name) && s.last >= pd.first && s.first <= pd.last && boxHit(s.box, pd.box));
    const bounds = new Set([pd.first, pd.last + 1]);
    keep.forEach((k) => { if (k.first > pd.first) bounds.add(k.first); if (k.last + 1 <= pd.last) bounds.add(k.last + 1); });
    const b = [...bounds].sort((x, y) => x - y);
    for (let i = 0; i + 1 < b.length; i++) {
      const first = b[i], last = b[i + 1] - 1, here = keep.filter((k) => k.first <= first && last <= k.last);
      const polys = here.length ? subtract(pd.polys, here.map((k) => k.polys)) : pd.polys;
      added.push(withBox({ ...template, name: "United States", ruler: "", part: "", people: 0, status: 0, claims: undefined, b: 3, first, last, polys, src: "acq" }));
      cuts.push({ first, last, polys, box: boxOf(polys), skip: (s) => NA_KEEP.has(s.name) || s.people });
    }
  }
  // From 1861 to 1865 the United States' spans are cut by day where the Confederacy's states join and leave it, and the Confederacy
  // is drawn on them.
  {
    const usa = neAll.filter((f) => f.properties.adm0_a3 === "USA"), stOf = new Map();
    const st = (code) => { if (!stOf.has(code)) { const f = usa.find((x) => x.properties.iso_3166_2 === "US-" + code); if (!f) throw new Error("confederacy: Natural Earth has no " + code); stOf.set(code, rewind(polysOf(f.geometry))); } return stOf.get(code); };
    const yearOf = (d) => new Date(DAY0 + d * 86400000).getUTCFullYear();
    const changes = [...CSA_JOIN.map(([d, c]) => [dayOf(d), c, 1]), ...CSA_LEAVE.map(([d, c]) => [dayOf(d), c, -1])].sort((a, b) => a[0] - b[0]);
    const start = dayOf(CSA_FROM + "-01-01"), end = dayOf(CSA_TO + "-12-31");
    const bounds = [...new Set([start, ...changes.map((c) => c[0]), end + 1])].sort((a, b) => a - b), member = new Set();
    const intervals = [];
    for (let i = 0; i + 1 < bounds.length; i++) {
      for (const [d, codes, k] of changes) if (d === bounds[i]) codes.forEach((c) => (k > 0 ? member.add(c) : member.delete(c)));
      intervals.push({ a: bounds[i], b: bounds[i + 1] - 1, states: [...member] });
    }
    const dated = (sp, a, b) => {
      const first = yearOf(a), last = yearOf(b);
      // quietDays: its days are its own and are not passed on to the spans it touches (dated-days.mjs).
      return { ...sp, first, last, quietDays: true, ...(a !== dayOf(first + "-01-01") ? { dayFrom: [first, a] } : {}), ...(b !== dayOf(last + "-12-31") ? { dayTo: [last, b] } : {}) };
    };
    const next = [];
    let csaSpans = 0;
    for (const u of added) {
      if (u.name !== "United States" || u.last < CSA_FROM || u.first > CSA_TO) { next.push(u); continue; }
      if (u.first < CSA_FROM) next.push(withBox({ ...u, last: CSA_FROM - 1 }));
      if (u.last > CSA_TO) next.push(withBox({ ...u, first: CSA_TO + 1 }));
      for (const iv of intervals) {
        if (yearOf(iv.b) < u.first || yearOf(iv.a) > u.last) continue;
        const csa = iv.states.length ? rewind(tryClip(clip.intersection, u.polys, rewind(tryClip(clip.union, ...iv.states.map(st)) || [])) || []) : [];
        const rest = csa.length ? subtract(u.polys, [csa]) : u.polys;
        next.push(withBox(dated({ ...u, polys: rest }, iv.a, iv.b)));
        if (!csa.length) continue;
        csaSpans++;
        next.push(withBox(dated({ ...(csaTemplate || {}), name: "Confederate States of America", ruler: "", part: "", people: 0, status: 0, claims: undefined, b: 3, wiki: "Confederate States of America", src: "acq", polys: csa }, iv.a, iv.b)));
        cuts.push({ first: yearOf(iv.a), last: yearOf(iv.b), polys: csa, box: boxOf(csa), skip: (s) => s.people });
      }
    }
    added.length = 0;
    added.push(...next);
    console.log("north america: the Confederacy in " + csaSpans + " spans from " + CSA_JOIN[0][0] + " to " + CSA_LEAVE[CSA_LEAVE.length - 1][0] + ", on the states that seceded");
  }
  out = out.filter((s) => !(s.name === "Vermont Republic" && s.first >= US_FROM && s.last <= 1790));
  added.push(withBox({ ...template, name: "Vermont Republic", ruler: "", part: "", people: 0, status: 0, claims: undefined, b: 3, first: US_FROM, last: 1790, polys: acq.VT, wiki: "Vermont Republic", src: "acq" }));
  cuts.push({ first: US_FROM, last: 1790, polys: acq.VT, box: boxOf(acq.VT), skip: (s) => s.people });
  for (const d of disputes) {
    let polys = d.polys;
    if (d.minus) {
      const held = out.filter((s) => s.name === d.minus && s.first <= d.last && s.last >= d.first);
      if (held.length) polys = subtract(polys, held.map((s) => s.polys));
    }
    let claims = d.claims.slice();
    if (claims.includes(null)) {
      const box = boxOf(polys), cand = out.filter((s) => !s.people && !s.claims && s.first <= d.first && d.first <= s.last && s.name !== d.minus && !claims.includes(s.name) && boxHit(s.box, box));
      let best = null, area = 0;
      for (const s of cand) { const x = tryClip(clip.intersection, s.polys, polys); const a = x ? km2Of(x) : 0; if (a > area) { area = a; best = s.name; } }
      claims = claims.map((c) => c === null ? best : c).filter(Boolean);
    }
    added.push(withBox({ name: d.name || "Disputed land", ruler: "", part: "", people: 0, b: 1, status: 6, claims: claims.sort(), first: d.first, last: d.last, polys, wiki: d.name || "", src: "acq", noLabel: !d.name }));
    cuts.push({ first: d.first, last: d.last, polys, box: boxOf(polys), skip: () => false });
  }
  const edits = [];
  for (const c of cuts) for (const s of out) {
    if (s.last < c.first || s.first > c.last || s.claims || c.skip(s) || !boxHit(s.box, c.box)) continue;
    edits.push({ base: s, first: Math.max(s.first, c.first), last: Math.min(s.last, c.last), polys: c.polys, add: false });
  }
  const result = reshape(out, edits, false).concat(added);
  console.log("north america: the United States from its acquisitions (thousand km²: " + Object.entries(acq.sized).map(([k, v]) => k + " " + v).join(", ") + ") in " + periods.length + " periods from " + US_FROM + " to " + US_TO + ", " + edits.length + " cuts, " + disputes.length + " disputes");
  return result;
};
const CANADA_FROM = 1763, CANADA_TO = 1885, RL_FROM = 1670, RL_TO = 1870;
// The canada step's own shapes, kept for the claims on them (canadaClaims, below).
let caAcq = null;
const CA_TREATIES_PATH = resolve(here, "ca-treaties.json");
const britainAt = (y) => (y <= 1706 ? "Kingdom of England" : y <= 1800 ? "Kingdom of Great Britain" : "United Kingdom");
const canada = (list) => {
  const can = neAll.filter((f) => f.properties.adm0_a3 === "CAN"), rlPath = resolve(here, "ruperts-land-1867.txt");
  if (!can.length || !existsSync(rlPath)) { console.log("canada: no Natural Earth provinces or no ruperts-land-1867.txt, so British North America keeps its source shapes"); return list; }
  const prov = (code) => { const f = can.find((x) => x.properties.iso_3166_2 === code); if (!f) throw new Error("canada: Natural Earth has no " + code); return rewind(polysOf(f.geometry)); };
  const ring = [];
  for (const p of readFileSync(rlPath, "utf8").trim().split(/\s+/).map((t) => t.split(",").map(Number))) { const l = ring[ring.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) ring.push(p); }
  if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) ring.push(ring[0]);
  const zone = rewind(clip.union([[ring]]));
  const centre = (poly) => { const b = boxOf([poly]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const inBox = (poly, b) => { const c = centre(poly); return c[0] > b[0] && c[0] < b[2] && c[1] > b[1] && c[1] < b[3]; };
  const U = (...sets) => { const all = sets.filter((s) => s.length); return all.length <= 1 ? all[0] || [] : rewind(tryClip(clip.union, ...all) || all.flat()); };
  const I = (a, b) => rewind(tryClip(clip.intersection, a, b) || []);
  const rect = (b) => [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]];
  const mainOf = (ps, pt) => { let m = null; for (const p of ps) { const b = boxOf([p]); if (pt[0] > b[0] && pt[0] < b[2] && pt[1] > b[1] && pt[1] < b[3] && (!m || polyKm2(p) > polyKm2(m))) m = p; } return m; };
  const NS = prov("CA-NS"), NB = prov("CA-NB"), PE = prov("CA-PE"), QC = prov("CA-QC"), ON = prov("CA-ON"), BC = prov("CA-BC"), NL = prov("CA-NL");
  const CB = NS.filter((p) => inBox(p, [-61.6, 45.5, -59.6, 47.1])), NSm = NS.filter((p) => !CB.includes(p));
  const LAB = NL.filter((p) => { const c = centre(p); return c[1] > 51.7 && c[0] < -55.7; }), NFI = NL.filter((p) => !LAB.includes(p));
  const VI = BC.filter((p) => inBox(p, [-128.6, 48.25, -123.25, 50.95])), BCm = BC.filter((p) => !VI.includes(p)), BCnorth = I(BCm, rect([-141, 54.67, -114, 60.5]));
  const NU = prov("CA-NU"), NT = prov("CA-NT"), nuMain = mainOf(NU, [-95, 63]), ntMain = mainOf(NT, [-120, 63]);
  const islands = NU.filter((p) => p !== nuMain).concat(NT.filter((p) => p !== ntMain));
  const rest = U(prov("CA-MB"), prov("CA-SK"), prov("CA-AB"), prov("CA-YT"), [nuMain], [ntMain]);
  const toRL = [];
  const coreOf = (land) => subtract(land, [zone]).filter((p) => { const [x, y] = centre(p); if (y > 54 || (y > 51 && x < -76)) { toRL.push(p); return false; } return true; });
  const coreON = coreOf(ON), coreQC0 = coreOf(QC);
  const nwtAll = subtract(rest, [zone]), shore = (p) => polyKm2(p) < 3000 && (centre(p)[0] > -102 || centre(p)[1] < 56), NWT = nwtAll.filter((p) => !shore(p));
  const RL0 = U(I(U(rest, ON, QC), zone), toRL, nwtAll.filter(shore)), inland = (p) => polyKm2(p) < 3000 && centre(p)[0] > -76 && centre(p)[1] < 54;
  const RL = RL0.filter((p) => !inland(p)), coreQC = U(coreQC0, RL0.filter(inland));
  const core = U(coreON, coreQC);
  const added = [];
  const add = (name, wiki, polys, first, last, status) => {
    if (!polys.length || last < first) return;
    if (status === 0) { added.push(withBox({ name, ruler: "", part: "", people: 0, b: 3, status: 0, first, last, polys, wiki, src: "nrcan" })); return; }
    for (const [a, b] of [[first, Math.min(last, 1706)], [Math.max(first, 1707), Math.min(last, 1800)], [Math.max(first, 1801), last]]) {
      if (a <= b) added.push(withBox({ name, ruler: britainAt(a), part: "", people: 0, b: 3, status, first: a, last: b, polys, wiki, src: "nrcan" }));
    }
  };
  add("Rupert's Land", "Rupert's Land", RL, RL_FROM, RL_TO, 5);
  add("Province of Quebec", "Province of Quebec (1763–1791)", coreQC, 1763, 1774, 1);
  // The Quebec Act, in force from 1 May 1775, gave the province Labrador and the lands north of the Ohio (these to the Treaty of Paris).
  add("Province of Quebec", "Province of Quebec (1763–1791)", U(coreQC, coreON, LAB, colonialNorthwest || []), 1775, 1783, 1);
  add("Province of Quebec", "Province of Quebec (1763–1791)", U(coreQC, coreON, LAB), 1784, 1791, 1);
  add("Upper Canada", "Upper Canada", coreON, 1792, 1840, 1);
  add("Lower Canada", "Lower Canada", U(coreQC, LAB), 1792, 1808, 1);
  add("Lower Canada", "Lower Canada", coreQC, 1809, 1840, 1);
  add("Province of Canada", "Province of Canada", core, 1841, 1866, 1);
  add("Nova Scotia", "Nova Scotia", U(NS, NB, PE), 1763, 1768, 1);
  add("Nova Scotia", "Nova Scotia", U(NS, NB), 1769, 1783, 1);
  add("Nova Scotia", "Nova Scotia", NSm, 1784, 1820, 1);
  add("Nova Scotia", "Nova Scotia", NS, 1821, 1866, 1);
  add("Cape Breton", "Cape Breton Island", CB, 1784, 1820, 1);
  add("New Brunswick", "New Brunswick", NB, 1784, 1866, 1);
  add("St. John's Island", "Prince Edward Island", PE, 1769, 1798, 1);
  add("Prince Edward Island", "Prince Edward Island", PE, 1799, 1872, 1);
  add("Newfoundland", "Newfoundland Colony", U(NFI, LAB), 1763, 1774, 1);
  add("Newfoundland", "Newfoundland Colony", NFI, 1775, 1808, 1);
  add("Newfoundland", "Newfoundland Colony", U(NFI, LAB), 1809, CANADA_TO, 1);
  add("North-Western Territory", "North-Western Territory", U(NWT, islands), 1821, 1870, 5);
  add("British Arctic Territories", "British Arctic Territories", islands, 1871, 1880, 5);
  add("New Caledonia", "New Caledonia (Canada)", BCnorth, 1821, 1845, 5);
  add("New Caledonia", "New Caledonia (Canada)", BC, 1846, 1848, 5);
  add("New Caledonia", "New Caledonia (Canada)", BCm, 1849, 1857, 5);
  add("Vancouver Island", "Colony of Vancouver Island", VI, 1849, 1866, 1);
  add("British Columbia", "Colony of British Columbia (1858–1866)", BCm, 1858, 1866, 1);
  add("British Columbia", "Colony of British Columbia (1866–1871)", BC, 1867, 1871, 1);
  const dom = U(core, NS, NB);
  if (existsSync(CA_TREATIES_PATH)) {
    // The regions of the claims (tools/ca-treaties.mjs): the fur-trade territories whole, and the Robinson treaties' land in Upper Canada.
    const BCsouth = subtract(BCm, [BCnorth]).filter((q) => polyKm2(q) >= OWN_KM2), lakes = robinsonPolys(CA_TREATIES_PATH).map((polys) => I(coreON, rewind(polys))).filter((x) => x.length);
    const regions = [["Rupert's Land", RL], ["North-West", NWT], ["Arctic islands", islands], ["New Caledonia", BCnorth], ["British Columbia", BCsouth], ["Vancouver Island", VI], ["Upper Lakes", lakes.length ? U(...lakes) : []]]
      .filter(([, polys]) => polys.length).map(([key, polys]) => ({ key, polys, box: boxOf(polys) }));
    const claimLand = U(...regions.map((r) => r.polys));
    caAcq = { regions, land: claimLand, box: boxOf(claimLand) };
  }
  add("Canada", "Canada", dom, 1867, 1870, 5);
  add("Canada", "Canada", U(dom, RL, NWT), 1871, 1871, 5);
  add("Canada", "Canada", U(dom, RL, NWT, BC), 1872, 1872, 5);
  add("Canada", "Canada", U(dom, RL, NWT, BC, PE), 1873, 1880, 5);
  add("Canada", "Canada", U(dom, RL, NWT, BC, PE, islands), 1881, CANADA_TO, 5);
  // Rupert's Land from the sources is replaced outright; everything else that is not a people loses the land of Canada from 1763.
  const parts = [core, NS, NB, RL, NWT, BC, PE, islands, NL], land = U(...parts), landBox = boxOf(land);
  let out = [];
  for (const s of list) {
    if (s.name !== "Rupert's Land" || s.last < RL_FROM || s.first > RL_TO) { out.push(s); continue; }
    if (s.first < RL_FROM) out.push({ ...s, last: RL_FROM - 1, uid: uidNext++ });
    if (s.last > RL_TO) out.push({ ...s, first: RL_TO + 1, uid: uidNext++ });
  }
  const edits = [];
  for (const s of out) {
    if (s.people || s.src === "acq" || s.last < CANADA_FROM || s.first > CANADA_TO || !boxHit(s.box, landBox)) continue;
    for (const polys of parts) edits.push({ base: s, first: Math.max(s.first, CANADA_FROM), last: Math.min(s.last, CANADA_TO), polys, add: false });
  }
  // A cut can fail on a source shape that polygon-clipping can't take; a span still mostly on Canada's land in these years is then dropped.
  let dropped = 0;
  // What is left of a British span there is slivers between its coarse coast and Natural Earth's, which would draw its colour and name along the shore.
  const BRITISH = /Great Britain|United Kingdom|England/, BRITISH_NAME = /British|Canada|Quebec|Rupert|Nova Scotia|Newfoundland|Brunswick|Hudson/;
  const landCells = cellsOf(land.map((p) => [p[0]])), nearLand = dilate(landCells);
  const STRAY_KM2 = 5000;
  const onShore = (p) => { const cs = cellsOf([p]); if (!cs.size) return nearLand.has(cellAt(p[0][0])); let n = 0; for (const c of cs) if (nearLand.has(c)) n++; return n > 0.5 * cs.size; };
  let shorn = 0;
  const result = reshape(out, edits, false).map((s) => {
    if (s.people || s.src === "acq" || s.first < CANADA_FROM || s.last > CANADA_TO || !boxHit(s.box, landBox) || !(BRITISH.test(s.ruler || "") || BRITISH_NAME.test(s.name))) return s;
    const polys = s.polys.filter((p) => !onShore(p) && !(polyKm2(p) < STRAY_KM2 && inBox(p, landBox)));
    if (polys.length === s.polys.length) return s;
    shorn++;
    return polys.length ? withBox({ ...s, polys }) : null;
  }).filter((s) => {
    if (!s) return false;
    if (s.people || s.src === "acq" || s.first < CANADA_FROM || s.last > CANADA_TO || !boxHit(s.box, landBox)) return true;
    const cells = cellsOf(s.polys);
    let inside = 0;
    for (const c of cells) if (landCells.has(c)) inside++;
    if (cells.size && inside > 0.5 * cells.size) { dropped++; return false; }
    return true;
  });
  const sized = (polys) => Math.round(km2Of(polys) / 1000) + " thousand km²";
  console.log("canada: Rupert's Land " + sized(RL) + ", North-Western Territory " + sized(NWT) + ", Arctic islands " + sized(islands) + ", the Canadas " + sized(core) + "; " + added.length + " spans, " + edits.length + " cuts, " + shorn + " British spans cleared of slivers, " + dropped + " spans left mostly on Canada's land dropped");
  return result.concat(added);
};
const REDRAW_1886 = [
  { name: "Netherlands", gw: 210, first: 1839, last: 1885, box: [2.5, 50.6, 7.5, 53.9] },
  { name: "Kingdom of Belgium", gw: 211, first: 1839, last: 1885, box: [2.3, 49.4, 6.5, 51.6] },
  { name: "Luxembourg", gw: 212, first: 1839, last: 1885, box: [5.6, 49.4, 6.6, 50.3] },
  { name: "Kingdom of Denmark", gw: 390, first: 1864, last: 1885, box: [7.5, 54.4, 15.5, 58] },
  // Cliopatria puts northern France, Paris included, in the North German Confederation and the German Empire
  // from 1870 to 1872. France has its lines of 1886 with Alsace-Lorraine (`plus`) until the Treaty of
  // Frankfurt, and without it after: the Second Empire's span of 1870 (to 3 September), the Third Republic's
  // span of 1871 (from 4 September 1870 to 9 May 1871), and its spans from 1872 (from 10 May 1871, by
  // dated-days.json).
  { name: "Second French Empire", gw: 220, first: 1870, last: 1870, box: [-5.3, 41.3, 9.7, 51.2], plus: "alsace-lorraine" },
  { name: "French Third Republic", gw: 220, first: 1871, last: 1871, box: [-5.3, 41.3, 9.7, 51.2], plus: "alsace-lorraine" },
  { name: "French Third Republic", gw: 220, first: 1872, last: 1885, box: [-5.3, 41.3, 9.7, 51.2] },
  // Cliopatria's German Empire stops short of the lines of 1886 along the Netherlands, Belgium, Luxembourg, and
  // France, leaving blank strips and slivers. Its borders did not change from the Treaty of Frankfurt to 1886,
  // so it has them throughout, without Alsace-Lorraine (`minus`) in its span of 1871 (to 9 May 1871).
  { name: "German Empire", gw: 255, first: 1871, last: 1871, box: [5.8, 47.2, 23.0, 55.2], minus: "alsace-lorraine" },
  { name: "German Empire", gw: 255, first: 1872, last: 1885, box: [5.8, 47.2, 23.0, 55.2] },
  // The southern cone, where Cliopatria's lines of 1885 are not those agreed by then. Chile and Argentina divided
  // Patagonia and Tierra del Fuego by the treaty of 23 July 1881, and the War of the Pacific's settlement, the Treaty
  // of Ancón (20 October 1883) and the truce of Valparaíso (4 April 1884), gave Chile Tarapacá and the coast of the
  // Atacama to hold, with Tacna and Arica. Each region's states all have their lines of 1886 there, in one box, so
  // the land one gives up is the other's.
  { name: "Republic of Chile", gw: 155, first: 1881, last: 1885, box: [-76.5, -56.5, -63, -36] },
  { name: "Argentina", gw: 160, first: 1881, last: 1885, box: [-76.5, -56.5, -63, -36] },
  { name: "Republic of Chile", gw: 155, first: 1884, last: 1885, box: [-71.6, -27.6, -66, -17] },
  { name: "Bolivia", gw: 145, first: 1884, last: 1885, box: [-71.6, -27.6, -66, -17] },
  { name: "Republic of Peru", gw: 135, first: 1884, last: 1885, box: [-71.6, -27.6, -66, -17] },
  { name: "Argentina", gw: 160, first: 1884, last: 1885, box: [-71.6, -27.6, -66, -17] }
];
// Land added to (`plus`) or taken from (`minus`) a redrawn state's lines of 1886: Alsace-Lorraine, the part of
// CShapes' Germany of 1886 in Natural Earth's départements of Moselle, Bas-Rhin, and Haut-Rhin, and in their
// French neighbours, Meurthe-et-Moselle, Vosges, and the Territoire de Belfort, where CShapes' line runs west of
// Natural Earth's (so its border with France is CShapes', with no strip of neither between them).
const REDRAW_PLUS = { "alsace-lorraine": { gw: 255, units: ["Moselle", "Bas-Rhin", "Haute-Rhin", "Meurthe-et-Moselle", "Vosges", "Territoire de Belfort"], adm0: "FRA" } };
const REDRAW_KM = 0.3, REDRAW_OWN = 0.2;
const SH_JOINT = [1864, 1866], SH_PRUSSIAN = [1867, 1870], SH_CLAIMS = ["Austrian Empire", "Kingdom of Prussia"], SH_MINUS = ["Free City of Lübeck", "Free City of Hamburg"], SH_ISLAND_KM2 = 3;
const SH_NORTH = [7.5, 54.15, 11.5, 55.6], SH_HOLDERS = ["North German Confederation", "Kingdom of Prussia"];
let shPlan = null;
const redraw1886 = (list) => {
  const raw = JSON.parse(readFileSync(cshapesPath, "utf8"));
  const topo = simplify.simplify(simplify.presimplify(raw, simplify.sphericalTriangleArea), weightFor(REDRAW_KM));
  const geoms = Object.values(topo.objects)[0].geometries;
  const cs = (gw) => { const g = geoms.find((x) => x.properties.gwcode === gw && x.properties.start <= "1886-01-01" && "1886-01-01" <= x.properties.end); return g ? rewind(polysOf(client.feature(topo, g).geometry)) : null; };
  const boxPoly = (b) => rewind([[[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]]]);
  const I = (x, y) => rewind(tryClip(clip.intersection, x, y) || []);
  let out = list.slice();
  const targets = [];
  for (const r of REDRAW_1886) {
    const shape = cs(r.gw);
    if (!shape) { console.log("redraw: no CShapes shape for " + r.name); continue; }
    const area = boxPoly(r.box);
    let target = I(shape, area);
    for (const key of [r.plus, r.minus]) {
      if (!key) continue;
      const p = REDRAW_PLUS[key], units = neAll.filter((f) => f.properties.adm0_a3 === p.adm0 && p.units.includes(f.properties.name));
      const from = cs(p.gw), piece = units.length === p.units.length && from ? I(from, unionSafe(rewind(polysOf(units[0].geometry)), units.slice(1).map((f) => rewind(polysOf(f.geometry))))).filter((q) => polyKm2(q) >= 1) : [];
      if (!piece.length) { console.log("redraw: no " + key + " for " + r.name); continue; }
      target = key === r.plus ? unionSafe(target, [piece]) : subtract(target, [piece]).filter((q) => polyKm2(q) >= 1);
    }
    const tKm2 = km2Of(target);
    const mine = out.filter((s) => s.name === r.name && !s.people && !s.claims && s.last >= r.first && s.first <= r.last && boxHit(s.box, r.box));
    const own = mine.filter((s) => { const x = I(s.polys, target); return x.length && km2Of(x) >= REDRAW_OWN * Math.min(tKm2, km2Of(s.polys)); });
    if (!own.length) { console.log("redraw: no " + r.name + " from " + r.first + " to " + r.last); continue; }
    const next = out.filter((s) => !own.includes(s));
    const covered = new Set();
    for (const s of own) {
      if (s.first < r.first) next.push(withBox({ ...s, last: r.first - 1 }));
      if (s.last > r.last) next.push(withBox({ ...s, first: r.last + 1 }));
      const first = Math.max(s.first, r.first), last = Math.min(s.last, r.last);
      for (let y = first; y <= last; y++) covered.add(y);
      const rest = subtract(s.polys, [area]);
      const polys = rest.length ? unionSafe(rest, [target]) : target;
      const span = withBox({ ...s, first, last, polys, redrawn: r.name });
      delete span.km2; delete span.pole; delete span.geoHash;
      next.push(span);
    }
    const near = (y) => own.reduce((b, s) => (!b || Math.abs((s.first + s.last) / 2 - y) < Math.abs((b.first + b.last) / 2 - y) ? s : b), null);
    for (let y = r.first; y <= r.last; y++) {
      if (covered.has(y)) continue;
      let z = y;
      while (z + 1 <= r.last && !covered.has(z + 1)) z++;
      const t = near(y);
      const span = withBox({ ...t, first: y, last: z, polys: target, redrawn: r.name });
      delete span.km2; delete span.pole; delete span.geoHash;
      next.push(span);
      for (let k = y; k <= z; k++) covered.add(k);
    }
    out = next;
    targets.push({ name: r.name, first: r.first, last: r.last, polys: target, box: boxOf(target) });
  }
  const shape255 = cs(255), ne = neAll.find((f) => f.properties.name === "Schleswig-Holstein" && f.properties.adm0_a3 === "DEU");
  // The table of Europe draws Schleswig, Holstein, and Lauenburg from 1864 to 1870 itself (the joint rule of Austria and Prussia,
  // Gastein, and Prussia's annexation), so they are redrawn here, and imposed again after the overlaps, only without it.
  const shByTable = NAPOLEONIC_TO >= SH_PRUSSIAN[1] && existsSync(resolve(dirname(provincesPath), "units.json"));
  if (shByTable) console.log("redraw: Schleswig-Holstein from 1864 to 1870 left to the table of Europe");
  else if (shape255 && ne) {
    let region = unionSafe(rewind(polysOf(ne.geometry)), [I(shape255, boxPoly(SH_NORTH))]);
    region = region.filter((q) => polyKm2(q) >= SH_ISLAND_KM2);
    const at = (y) => {
      const minus = out.filter((s) => SH_MINUS.includes(s.name) && s.first <= y && y <= s.last).map((s) => s.polys);
      return minus.length ? subtract(region, minus) : region;
    };
    const joint = at(SH_JOINT[0]);
    shPlan = { region, joint, late: at(SH_PRUSSIAN[0]) };
    const template = { name: "Schleswig-Holstein", ruler: "", part: "", people: 0, b: 3, status: 6, wiki: "Schleswig-Holstein question", src: "redraw" };
    out.push(withBox({ ...template, claims: SH_CLAIMS.slice().sort(), first: SH_JOINT[0], last: SH_JOINT[1], polys: joint }));
    targets.push({ name: "Schleswig-Holstein", first: SH_JOINT[0], last: SH_JOINT[1], polys: joint, box: boxOf(joint) });
    const late = at(SH_PRUSSIAN[0]), lateBox = boxOf(late), adds = [];
    for (let y = SH_PRUSSIAN[0]; y <= SH_PRUSSIAN[1]; y++) {
      let best = null, area = 0;
      for (const name of SH_HOLDERS) {
        if (best) break;
        for (const s of out) {
          if (s.name !== name || s.people || s.claims || s.first > y || s.last < y) continue;
          const a = km2Of(s.polys);
          if (a > area) { area = a; best = s; }
        }
      }
      if (!best) for (const s of out) {
        if (s.people || s.claims || SH_MINUS.includes(s.name) || s.first > y || s.last < y || !boxHit(s.box, lateBox)) continue;
        const x = I(s.polys, late), a = x.length ? km2Of(x) : 0;
        if (a > area) { area = a; best = s; }
      }
      if (best) { best.shHolder = true; adds.push({ base: best, first: y, last: y, polys: late, add: true }); }
    }
    out = reshape(out, adds, false);
    targets.push({ name: null, first: SH_PRUSSIAN[0], last: SH_PRUSSIAN[1], polys: late, box: lateBox, keep: (s) => adds.some((e) => e.base.name === s.name) });
  } else console.log("redraw: no Schleswig-Holstein in Natural Earth or no Germany in CShapes");
  const edits = [];
  for (const t of targets) for (const s of out) {
    if (s.last < t.first || s.first > t.last || (t.name && s.redrawn === t.name) || (t.keep && t.keep(s)) || (t.name === "Schleswig-Holstein" && SH_MINUS.includes(s.name)) || !boxHit(s.box, t.box)) continue;
    if (t.name === "Schleswig-Holstein" && s.src === "redraw") continue;
    edits.push({ base: s, first: Math.max(s.first, t.first), last: Math.min(s.last, t.last), polys: t.polys, add: false });
  }
  const result = reshape(out, edits, false);
  console.log("redraw: " + targets.map((t) => (t.name || "Schleswig-Holstein in its holder") + " " + t.first + "–" + t.last).join(", ") + " from the lines of 1886, " + edits.length + " cuts");
  return result;
};
const STAGES = [
  {
    episode: "Alexander's conquests", gainer: "Macedonian Empire", loser: "Achaemenid Empire", first: -334, last: -324, loserLast: -330, b: 1,
    replace: ["Kingdom of Macedonia", "Ptolemaic Kingdom"],
    home: ["Macedonian Empire", -335], envelope: [["Achaemenid Empire", -335], ["Macedonian Empire", -325, ["PAK", "IND", "AFG", "TJK", "UZB", "TKM", "IRN"]]],
    after: [["Cappadocia", -323], ["Kingdom of Armenia", -326]],
    steps: [
      [-334, ["TUR:Çanakkale", "TUR:Balikesir", "TUR:Bursa", "TUR:Yalova", "TUR:Izmir", "TUR:Manisa", "TUR:Aydin", "TUR:Mugla", "TUR:Denizli", "TUR:Usak", "TUR:Antalya", "TUR:Istanbul", "TUR:Edirne", "TUR:Kirklareli", "TUR:Tekirdag", "GRC", "BGR", "MKD", "ALB", "ROU"]],
      [-333, ["TUR:Kütahya", "TUR:Afyonkarahisar", "TUR:Eskisehir", "TUR:Bilecik", "TUR:Sakarya", "TUR:Kocaeli", "TUR:Düzce", "TUR:Bolu", "TUR:Ankara", "TUR:Konya", "TUR:Isparta", "TUR:Burdur", "TUR:Karaman", "TUR:Mersin", "TUR:Adana", "TUR:Osmaniye", "TUR:Kastamonu", "TUR:Çankiri", "TUR:Karabük", "TUR:Bartın", "TUR:Zinguldak", "TUR:Sinop"]],
      [-332, ["SYR", "LBN", "ISR", "PSX", "JOR", "EGY", "CYP", "CYN", "TUR:Hatay", "TUR:Kilis", "TUR:Gaziantep", "TUR:K. Maras"]],
      [-331, ["IRQ", "KWT", "LBY", "TUR:Sanliurfa", "TUR:Adiyaman", "TUR:Mardin", "TUR:Diyarbakir", "TUR:Batman", "TUR:Sirnak", "TUR:Siirt", "IRN:Khuzestan"]],
      [-330, ["IRN:Fars", "IRN:Kohgiluyeh and Buyer Ahmad", "IRN:Bushehr", "IRN:Chahar Mahall and Bakhtiari", "IRN:Esfahan", "IRN:Lorestan", "IRN:Ilam", "IRN:Kermanshah", "IRN:Hamadan", "IRN:Markazi", "IRN:Qom", "IRN:Tehran", "IRN:Alborz", "IRN:Qazvin", "IRN:Zanjan", "IRN:Kordestan", "IRN:Semnan", "IRN:Mazandaran", "IRN:Golestan", "IRN:Gilan", "IRN:North Khorasan", "IRN:Razavi Khorasan", "IRN:South Khorasan", "IRN:Yazd", "TKM:Ahal", "TKM:Balkan", "AFG:Hirat", "AFG:Badghis", "AFG:Ghor", "AFG:Farah", "AFG:Nimroz", "AFG:Hilmand", "AFG:Kandahar", "AFG:Zabul", "AFG:Uruzgan", "IRN:Kerman", "IRN:Hormozgan", "IRN:East Azarbaijan", "IRN:West Azarbaijan", "IRN:Ardebil"]],
      [-329, ["AFG:Ghazni", "AFG:Wardak", "AFG:Logar", "AFG:Kabul", "AFG:Parwan", "AFG:Kapisa", "AFG:Bamyan", "AFG:Paktya", "AFG:Paktika", "AFG:Khost", "AFG:Balkh", "AFG:Samangan", "AFG:Jawzjan", "AFG:Faryab", "AFG:Sari Pul", "AFG:Kunduz", "AFG:Baghlan", "AFG:Takhar", "AFG:Badakhshan", "UZB:Surkhandarya", "TJK:Khatlon", "TJK:Dushanbe"]],
      [-328, ["TKM:Mary", "TKM:Chardzhou"]],
      [-327, ["UZB:Samarkand", "UZB:Kashkadarya", "UZB:Bukhoro", "UZB:Navoi", "UZB:Jizzakh", "UZB:Sirdaryo", "UZB:Tashkent", "UZB:Ferghana", "UZB:Namangan", "UZB:Andijon", "TJK:Leninabad", "TJK:Tadzhikistan Territories", "AFG:Nangarhar", "AFG:Laghman", "AFG:Kunar", "AFG:Nuristan", "PAK:K.P.", "PAK:F.A.T.A."]],
      [-326, ["PAK:Punjab", "PAK:F.C.T."]],
      [-325, ["PAK:Sind", "PAK:Baluchistan", "IRN:Sistan and Baluchestan"]]
    ]
  }
];

const stages = (list) => {
  let out = list.slice();
  const I = (x, y) => rewind(tryClip(clip.intersection, x, y) || []);
  const at = (name, y) => out.filter((s) => s.name === name && !s.people && !s.claims && s.first <= y && y <= s.last).sort((a, b) => km2Of(b.polys) - km2Of(a.polys))[0];
  const region = (keys) => {
    const parts = [], miss = [];
    for (const k of keys) {
      const [a3, unit] = k.split(":");
      const fs = neAll.filter((f) => f.properties.adm0_a3 === a3 && (!unit || f.properties.name === unit));
      if (!fs.length) { miss.push(k); continue; }
      for (const f of fs) parts.push(rewind(polysOf(f.geometry)));
    }
    if (miss.length) console.log("stages: no Natural Earth unit for " + miss.join(", "));
    return parts.length ? unionSafe(parts[0], parts.slice(1)) : [];
  };
  for (const e of STAGES) {
    const home = at(e.home[0], e.home[1]), env = e.envelope.map(([n, y]) => at(n, y)), reach = e.envelope.map(([, , keys]) => (keys ? region(keys) : null));
    if (!home || env.some((s) => !s)) { console.log("stages: " + e.episode + " is missing a home or an envelope span"); continue; }
    const loserT = env[0], gainerT = at(e.gainer, e.last) || home;
    const envelope = unionSafe(env[0].polys, env.slice(1).map((s, i) => (reach[i + 1] ? I(s.polys, reach[i + 1]) : s.polys)));
    const mine = new Set([e.gainer, e.loser, ...e.replace]);
    const hit = out.filter((s) => mine.has(s.name) && !s.people && s.first <= e.last && s.last >= e.first && boxHit(s.box, boxOf(envelope)));
    const next = out.filter((s) => !hit.includes(s));
    for (const s of hit) {
      if (s.first < e.first) next.push(withBox({ ...s, last: e.first - 1 }));
      if (s.last > e.last) next.push(withBox({ ...s, first: e.last + 1 }));
    }
    const afterT = e.after.map(([n, y]) => at(n, y)).filter(Boolean);
    let taken = [], made = 0;
    const regions = e.steps.map(([y, keys]) => [y, region(keys)]);
    const others = (y) => next.filter((s) => s.first <= y && y <= s.last && !mine.has(s.name) && boxHit(s.box, boxOf(envelope))).map((s) => s.polys);
    const fresh = (s) => { const t = withBox(s); delete t.km2; delete t.pole; delete t.geoHash; return t; };
    for (let y = e.first; y <= e.last; y++) {
      for (const [sy, r] of regions) if (sy === y) taken = taken.length ? unionSafe(taken, [r]) : r;
      const blocked = others(y);
      let gain = taken.length ? I(envelope, taken) : [];
      if (blocked.length && gain.length) gain = subtract(gain, blocked);
      const gPolys = unionSafe(home.polys, [gain]).filter((q) => polyKm2(q) >= 1);
      next.push(fresh({ ...gainerT, name: e.gainer, first: y, last: y, polys: gPolys, b: e.b, src: "stage", staged: e.episode }));
      made++;
      let rest = subtract(envelope, [gPolys, ...blocked]).filter((q) => polyKm2(q) >= 300);
      if (y <= e.loserLast) {
        const lPolys = I(loserT.polys, rest).filter((q) => polyKm2(q) >= 300);
        if (lPolys.length) { next.push(fresh({ ...loserT, name: e.loser, first: y, last: y, polys: lPolys, b: e.b, src: "stage", staged: e.episode })); made++; }
      } else {
        for (const t of afterT) {
          if (next.some((s) => s.name === t.name && s.first <= y && y <= s.last)) continue;
          const p = I(t.polys, rest).filter((q) => polyKm2(q) >= 300);
          if (p.length) { next.push(fresh({ ...t, first: y, last: y, polys: p, src: "stage", staged: e.episode })); rest = subtract(rest, [p]); made++; }
        }
      }
    }
    out = next;
    console.log("stages: " + e.episode + ", " + e.gainer + " and " + e.loser + " year by year from " + e.first + " to " + e.last + ", " + hit.length + " spans replaced by " + made);
  }
  return out;
};

// The Americas' peoples carried forward. The named peoples of each map from 1492 on stay after its years, to DATED_TO, on the land nothing
// else holds once the colonies are drawn: a state, a colony, or a claim; a people of a later map in that map's years; or a later map's
// people carried the same way (the latest map goes first, so the later source wins). Of two peoples of one map the larger keeps the land
// they share, as resolveOverlaps has it. A people most of whose land later maps' peoples hold is left out (DISPLACED). The blankets
// (BLANKETS: "Amazon hunter-gatherers") then keep only the land no named people holds.
// historical-basemaps draws the peoples across rivers and bays, while the colonies' and states' shapes that are cut from them
// follow the coast, so what a people kept could be water: Werowocomoco kept a strip of the York River from 1607 to 1885, which the
// page drew as a pale patch and a stretch of shore with no border of the United States. A piece of a carried shape is kept only
// if at least ON_LAND of it is land, by points sampled on a grid across it and tested against Natural Earth's states and provinces
// (wetPiece, memoised by piece, since a span's pieces in time share them).
const ON_LAND = 0.5, SMALL_CELLS = 4;
let neGrid = null;
const neLandGrid = () => {
  if (neGrid) return neGrid;
  neGrid = new Map();
  for (const f of neAll) {
    const polys = polysOf(f.geometry);
    if (!polys.length) continue;
    const b = boxOf(polys);
    const u = { polys, box: b };
    for (let x = Math.floor(b[0]); x <= Math.floor(b[2]); x++) for (let y = Math.floor(b[1]); y <= Math.floor(b[3]); y++) {
      const k = x + "," + y;
      if (!neGrid.has(k)) neGrid.set(k, []);
      neGrid.get(k).push(u);
    }
  }
  return neGrid;
};
const wetRingHas = (x, y, ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const wetPolyHas = (x, y, poly) => wetRingHas(x, y, poly[0]) && !poly.slice(1).some((h) => wetRingHas(x, y, h));
const onNeLand = (x, y) => (neLandGrid().get(Math.floor(x) + "," + Math.floor(y)) || []).some((u) => x >= u.box[0] && x <= u.box[2] && y >= u.box[1] && y <= u.box[3] && u.polys.some((q) => wetPolyHas(x, y, q)));
const wetMemo = new WeakMap();
let wetCount = 0;
const wetPiece = (p) => {
  if (wetMemo.has(p)) return wetMemo.get(p);
  const b = boxOf([p]);
  let inside = 0, dry = 0;
  for (const n of [12, 40]) {
    inside = 0; dry = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = b[0] + ((i + 0.5) / n) * (b[2] - b[0]), y = b[1] + ((j + 0.5) / n) * (b[3] - b[1]);
      if (!wetPolyHas(x, y, p)) continue;
      inside++;
      if (onNeLand(x, y)) dry++;
    }
    if (inside >= 8) break;
  }
  const wet = !inside || dry < ON_LAND * inside;
  if (wet) wetCount++;
  wetMemo.set(p, wet);
  return wet;
};
function peopleCarry(list, cfg) {
  const { region, inRegion, first: carryFrom, maps: carryMaps, blankets: BL, notYet: NY, label, recast = {}, skip = () => false } = cfg;
  const hbSnaps = nativeSnaps;
  if (!hbSnaps.some((s) => s.y === carryFrom)) throw new Error("peopleCarry: no map of " + carryFrom);
  const winLast = (k) => (k + 1 < hbSnaps.length ? Math.ceil((hbSnaps[k].y + hbSnaps[k + 1].y) / 2) - 1 : DATED_TO);
  const start = winLast(hbSnaps.findIndex((s) => s.y === carryFrom)) + 1;
  const isBlanket = (f) => f.people && BL.test(f.name) && f.first >= start && inRegion(f.polys);
  const blankets = list.filter(isBlanket), rest = list.filter((f) => !isBlanket(f));
  // The spans the peoples give way to, each with its own number: a span cut in time keeps its uid, which cutOver's memo goes by.
  // Spans with one shape (a span's pieces in time) share a number, so the memo serves them all.
  let n = 0;
  const shapeNo = new Map(), noOf = (polys) => { if (!shapeNo.has(polys)) shapeNo.set(polys, n++); return shapeNo.get(polys); };
  const wrap = (f) => ({ uid: noOf(f.polys), name: f.name, people: f.people, first: f.first, last: f.last, polys: f.polys, box: boxOf(f.polys), cells: cellsOf(f.polys) });
  const pool = rest.filter((f) => f.last >= start && f.first <= DATED_TO && f.polys.length && boxHit(f.box || boxOf(f.polys), region)).map(wrap);
  const carried = [];
  let out = 0;
  const maps = hbSnaps.map((s, k) => ({ s, k })).filter(({ s }) => carryMaps.includes(s.y)).reverse();
  for (const { s, k } of maps) {
    const first = winLast(k) + 1, feats = [], mine = [], mineW = [];
    for (const f of s.feats) {
      const p = f.properties;
      if (!p.name || BL.test(p.name) || NY.test(p.name)) continue;
      const all = rewind(polysOf(f.geometry));
      if (!inRegion(all)) continue;
      const allBox = boxOf(all);
      if (skip(p.name, allBox) || !isPeople(p.name, p.ruler, s.y, [(allBox[0] + allBox[2]) / 2, (allBox[1] + allBox[3]) / 2])) continue;
      const parts = [[p, all]];
      for (const [n, b, to] of recast[s.y] || []) {
        if (n !== p.name) continue;
        const inside = clipRect(all, b), outside = all.length ? rewind(clip.difference(all, ...inside.map((q) => [q]))) : [];
        parts.length = 0;
        if (outside.length) parts.push([p, outside]);
        if (to && inside.length) parts.push([{ ...p, name: to }, inside]);
      }
      for (const [q, polys] of parts) { const whole = km2Of(polys); if (whole > 0) feats.push({ p: q, polys, whole, box: boxOf(polys) }); }
    }
    feats.sort((a, b) => b.whole - a.whole);
    const later = pool.filter((c) => c.people);
    for (const { p, polys, whole, box } of feats) {
      const width = widthOf(polys), opt = cellOpt(polys);
      const near = later.filter((c) => c.last >= first && boxHit(c.box, box) && meets(opt.cells, c.cells));
      // Only the spans on or beside the people's own cells are cut from it (all in its box, for a people too small for a cell): a neighbour's
      // changes would cut it in time for nothing.
      // A small people's cells (SMALL_CELLS or fewer) are widened by one around (as cutOver does): its one cell can have its centre in a bay,
      // outside every state's cells, and the colony or state on its land was then never cut from it (Werowocomoco, inside Virginia from 1607).
      // A larger people's own cells always meet its neighbours', and widening them too doubled the step's time for nothing.
      const wide = !opt.cells.size ? null : opt.cells.size <= SMALL_CELLS ? dilate(opt.cells) : opt.cells;
      const cands = pool.concat(mineW).filter((c) => c.last >= first && boxHit(c.box, box) && (!wide || !c.cells.size || meets(wide, c.cells)));
      for (const r of cutOver(polys, box, first, DATED_TO, cands)) {
        const kept = keepRemnant(r.polys.filter((q) => !wetPiece(q)), whole, 1, width);
        if (!kept.length) continue;
        let held = 0;
        const act = near.filter((c) => c.first <= r.first && r.first <= c.last);
        if (act.length) for (const i of opt.cells) if (act.some((c) => c.cells.has(i))) held += cellW(i);
        if (held > DISPLACED * opt.cellsW) { out++; continue; }
        const span = withBox({ name: p.name, ruler: "", part: "", people: 1, b: p.b, status: 0, wiki: wikiFor(p.name, s.y), src: "carry", first: r.first, last: r.last, polys: kept });
        mine.push(span);
        mineW.push(wrap(span));
      }
    }
    carried.push(...mine);
    pool.push(...mineW);
    console.log(label + " peoples of " + s.y + " carried from " + first + ": " + mine.length + " spans of " + feats.length + " peoples, " + Math.round(process.uptime()) + " s");
  }
  const left = [], over = carried.map(wrap);
  for (const b of blankets) {
    const whole = km2Of(b.polys), width = widthOf(b.polys);
    for (const r of cutOver(b.polys, b.box || boxOf(b.polys), b.first, b.last, over, cellOpt(b.polys))) {
      const kept = keepRemnant(r.polys, whole, 1, width);
      if (kept.length) left.push(withBox({ ...b, first: r.first, last: r.last, polys: kept, geoHash: undefined }));
    }
  }
  console.log(label + " peoples carried forward: " + carried.length + " spans, " + out + " left out as displaced, " + wetCount + " pieces left out as water so far; " + blankets.length + " spans of the blankets to " + left.length + " beside them");
  return rest.concat(left, carried);
}
// The Native nations of North America north of Mexico from 1445 (tools/na-nations.mjs). Every people of the sources whose land lies in the
// region is taken out from 1445 (the maps of 1492 to 1800 drew them under different names and shapes, so they changed at every join), and
// the table's nations and the base's are drawn instead, each under one name: the table's in its order, each giving way to the colonies and
// states and to the nations before it; then the base's, each one shape from 1445 to 1885, giving way to the same and to the table's in
// their years. A nation gives way to a nation's whole shape, not to what the colonies leave of it, so the land a colony takes from a
// nation is never handed to its neighbour. The sources' Iroquois (historical-basemaps' maps of 1530 to 1715, a state) join Cliopatria's
// Haudenosaunee, one confederacy under one name, and their Comanche give way to the table's. A nation drawn as part of another (the
// Tuscarora in New York, the Haudenosaunee's sixth nation from 1722) takes its land out of that one. Greenland is the Inuit's to 1720 and
// Danish Greenland's, the whole island, from 1721 (Hans Egede's mission at Godthåb), under Denmark-Norway and from 1814 Denmark; every other
// span loses the island from 1445.
const NATION_STATES = /^(Iroquois|Haudenosaunee|Comanche)$/;
const naNations = (list) => {
  const t0 = Date.now();
  const snapOf = (y) => (nativeSnaps.find((s) => s.y === y) || { feats: [] }).feats;
  const hb = (y, name) => { const f = snapOf(y).find((x) => x.properties.name === name); return f ? rewind(polysOf(f.geometry)) : null; };
  const clioShape = (name, y) => { const ss = list.filter((s) => s.name === name && !s.people && s.src === "clio" && s.first <= y && y <= s.last); return ss.length ? rewind(ss.length === 1 ? ss[0].polys : unionSafe(ss[0].polys, ss.slice(1).map((s) => s.polys))) : null; };
  const grl = smallPolys[SMALL.findIndex((s) => s.name === "Greenland")], grlBox = boxOf(grl);
  const missing = [];
  const env = { clip, rewind, hb, clio: clioShape, ne: (a3) => (a3 === "GRL" ? grl : null), missing: (p) => missing.push(JSON.stringify(p)) };
  const table = NA_TABLE.tableSpans(env);
  const middleOf = (polys) => { let best = null, a = -1; for (const p of polys) { const k = polyKm2(p); if (k > a) { a = k; best = p; } } if (!best) return null; const b = boxOf([best]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const { base, unnamed } = NA_TABLE.baseNations({ clip, rewind, km2: km2Of, feats: (y) => snapOf(y).filter((f) => f.properties.name).map((f) => {
    const polys = rewind(polysOf(f.geometry)), b = boxOf(polys);
    return { name: f.properties.name, polys, people: polys.length > 0 && isPeople(f.properties.name, f.properties.ruler, y, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) };
  }) });
  // The sources' peoples (and their Iroquois and Comanche) in the region, from 1445; what they held before stays.
  const inNA = (s) => { const c = middleOf(s.polys); return !!c && NA_TABLE.inRegion(c); };
  const replaced = (s) => s.last >= NA_TABLE.NATIONS_FROM && (s.people || (NATION_STATES.test(s.name) && s.src !== "clio")) && inNA(s);
  const iroquois = [];
  let removed = 0;
  list = list.flatMap((s) => {
    if (!replaced(s)) return [s];
    removed++;
    if (!s.people && /^(Iroquois|Haudenosaunee)$/.test(s.name)) iroquois.push(s);
    return s.first < NA_TABLE.NATIONS_FROM ? [{ ...s, last: NA_TABLE.NATIONS_FROM - 1 }] : [];
  });
  const edits = [];
  // The sources' Iroquois join Cliopatria's Haudenosaunee in the years both are drawn.
  const hau = list.filter((s) => s.name === "Haudenosaunee" && !s.people);
  // What the table gives other nations in those years (the Neutral's Niagara, the Wendat's Huronia) is left out of the Iroquois' shape first.
  for (const s of iroquois) {
    const others = table.filter((t) => !t.state && t.first <= s.last && s.first <= t.last && boxHit(boxOf(t.polys), s.box || boxOf(s.polys))).map((t) => t.polys);
    const polys = others.length ? rewind(tryClip(clip.difference, s.polys, ...others) || s.polys) : s.polys;
    if (polys.length) for (const h of hau) if (h.first <= s.last && s.first <= h.last) edits.push({ base: h, first: Math.max(h.first, s.first, NA_TABLE.NATIONS_FROM), last: Math.min(h.last, s.last), polys, add: true });
  }
  // The conquest lands stop at the Allegheny Front and the Susquehanna (NA_TABLE.NOT_CONQUERED).
  const notConquered = rewind([[NA_TABLE.closeRing(NA_TABLE.NOT_CONQUERED)]]);
  for (const h of hau) if (h.first <= NA_TABLE.CONQUEST_TO && h.last >= NA_TABLE.CONQUEST_FROM) edits.push({ base: h, first: Math.max(h.first, NA_TABLE.CONQUEST_FROM), last: Math.min(h.last, NA_TABLE.CONQUEST_TO), polys: notConquered, add: false });
  // Greenland: every span but the nations' loses it from 1445; the sources' Danish Greenland is drawn again below, whole.
  list = list.filter((s) => !(s.name === "Danish Greenland" && boxHit(s.box || (s.box = boxOf(s.polys)), grlBox)));
  for (const s of list) if (s.last >= NA_TABLE.NATIONS_FROM && boxHit(s.box || (s.box = boxOf(s.polys)), grlBox) && !s.claims) edits.push({ base: s, first: Math.max(s.first, NA_TABLE.NATIONS_FROM), last: s.last, polys: grl, add: false });
  // The peoples of the sources whose land lies mostly in Mexico lose what they have north of today's border, which the nations hold.
  const B = NA_TABLE.MEXICO_BORDER, north = rewind([[[[-180, 85], [-10, 85], [-10, B[B.length - 1][1]], ...B.slice().reverse(), [-180, B[0][1]], [-180, 85]]]]);
  let crossing = 0;
  for (const s of list) if (s.people && s.last >= NA_TABLE.NATIONS_FROM && (s.box || (s.box = boxOf(s.polys)))[3] > 25.9 && boxHit(s.box, [-118, 25.9, -97, 33]) && !inNA(s)) { crossing++; edits.push({ base: s, first: Math.max(s.first, NA_TABLE.NATIONS_FROM), last: s.last, polys: north, add: false }); }
  // A nation drawn as part of another takes its land out of that one.
  for (const n of table) if (n.part) for (const h of list) if (h.name === n.part && !h.people && h.first <= n.last && n.first <= h.last) edits.push({ base: h, first: Math.max(h.first, n.first), last: Math.min(h.last, n.last), polys: n.polys, add: false });
  list = reshape(list, edits, false).map((s) => (s.box ? s : withBox(s)));
  const greenland = [[1721, 1813, "Denmark-Norway"], [1814, DATED_TO, "Kingdom of Denmark"]].map(([first, last, ruler]) => withBox({ name: "Danish Greenland", ruler, part: "", people: 0, b: 3, status: 1, first, last, polys: grl, wiki: "Colonial Greenland", src: "small", small: true }));
  list = list.concat(greenland);
  // The colonies and states the nations give way to.
  let n = 0;
  const shapeNo = new Map(), noOf = (polys) => { if (!shapeNo.has(polys)) shapeNo.set(polys, n++); return shapeNo.get(polys); };
  const wrap = (f) => ({ uid: noOf(f.polys), name: f.name, first: f.first, last: f.last, polys: f.polys, box: f.box || boxOf(f.polys), cells: f.cells && f.cells.size !== undefined ? f.cells : cellsOf(f.polys) });
  const NA_REGION_BOX = [NA_TABLE.REGION_BOX[0], NA_TABLE.REGION_BOX[1] - 2, NA_TABLE.REGION_BOX[2], NA_TABLE.REGION_BOX[3]];
  // The claims the nations do not give way to are not among them (naClaims, below): the United States' from 1784, Mexico's, and the
  // disputes the acquisitions step draws. Under Mexico the nations give way to what Spain's provinces north of the border held in 1821
  // (MEX_HELD), as they did to those provinces, so nothing changes on 1 January 1822.
  const claimsOn = NA_CESSIONS && usAcq ? yieldsToNations(list) : new Set();
  const heldMex = claimsOn.size ? list.filter((s) => MEX_HELD.test(s.name) && !s.people && !s.claims && s.first <= MEX_HELD_YEAR && MEX_HELD_YEAR <= s.last).map((s) => wrap({ ...s, first: MEX_HELD_YEAR + 1, last: MEX_HELD_TO })) : [];
  // South of today's border the nations still give way to Mexico, as they did when its spans were among the states: one shape of all
  // the land south of the line the table cuts Mexico's own peoples at (MEXICO_BORDER), from 1822.
  const mexSouth = claimsOn.size ? [wrap({ name: "Mexico", first: MEX_HELD_YEAR + 1, last: DATED_TO, polys: rewind([[[[-180, 0], [-10, 0], [-10, NA_TABLE.MEXICO_BORDER[NA_TABLE.MEXICO_BORDER.length - 1][1]], ...NA_TABLE.MEXICO_BORDER.slice().reverse(), [-180, NA_TABLE.MEXICO_BORDER[0][1]], [-180, 0]]]]) })] : [];
  // Nor are Canada's claims (canadaClaims, below): Rupert's Land, the North-Western Territory, New Caledonia, British Columbia, and
  // Canada inside the regions of the claims. Outside them (the Canadas' south, the Maritimes) the nations give way as before, to
  // what each of those states holds there.
  const caOn = isCanadaOn() ? list.filter(isCanadaClaim) : [];
  const caHeld = caOn.map((s) => {
    if (!boxHit(s.box || (s.box = boxOf(s.polys)), caAcq.box)) return wrap(s);
    const polys = subtract(s.polys, [caAcq.land]).filter((q) => polyKm2(q) >= SLIVER_KM2);
    return polys.length ? wrap({ name: s.name, first: s.first, last: s.last, polys }) : null;
  }).filter(Boolean);
  for (const s of caOn) claimsOn.add(s);
  const states = list.filter((s) => !s.people && s.last >= NA_TABLE.NATIONS_FROM && s.polys.length && boxHit(s.box, NA_REGION_BOX) && !claimsOn.has(s)).map(wrap).concat(heldMex, mexSouth, caHeld);
  const before = [], out = [];
  let pieces = 0, remnants = 0;
  const REMNANT_KM2 = 2500;
  const place = (nat, first, last, src) => {
    const polys = nat.polys, whole = km2Of(polys), width = widthOf(polys), box = boxOf(polys), cells = cellsOf(polys);
    const wide = cells.size && cells.size <= SMALL_CELLS ? dilate(cells) : cells;
    const near = (c) => c.last >= first && c.first <= last && boxHit(c.box, box) && (!wide.size || !c.cells.size || meets(wide, c.cells));
    const cands = states.filter((c) => near(c) && c.name !== nat.name && c.name !== nat.part).concat(before.filter(near));
    for (const r of cutOver(polys, box, first, last, cands)) {
      // What a colony leaves of a nation is kept down to the builder's slivers (SLIVER_KM2 and SLIVER_WIDTH_KM), not the fill's larger
      // pieces (keepRemnant): a small nation the colonies have half taken keeps the rest of its land.
      const kept = r.polys.filter((q) => !wetPiece(q) && (polyKm2(q) >= 0.6 * whole || (polyKm2(q) >= Math.min(SLIVER_KM2, 0.3 * whole) && (2 * polyKm2(q)) / ringKm(q[0]) >= Math.min(SLIVER_WIDTH_KM, 0.6 * width))));
      if (!kept.length) continue;
      // A large nation the colonies have all but taken is left out, not drawn as a scrap of its own land (Noah, 7 December 2026: the
      // Tsuut'ina's 440 km² in the Rockies from 1819 to 1870, left between British North America's shapes, read as a land of their
      // own): what is left is under a tenth of its shape and under REMNANT_KM2.
      const left = km2Of(kept);
      if (left < 0.1 * whole && left < REMNANT_KM2) { remnants++; continue; }
      pieces++;
      out.push(withBox({ name: nat.name, ruler: "", part: nat.part || "", people: nat.state ? 0 : 1, b: 1, status: 0, wiki: nat.wiki || wikiFor(nat.name, 1600), src, nameSrc: "editors", laid: "nation", first: r.first, last: r.last, polys: kept }));
    }
    before.push(wrap({ name: nat.name, first, last, polys }));
  };
  for (const t of table) place(t, t.first, t.last, t.hand ? NA_HAND_SRC : "carry");
  for (const b of base) place(b, NA_TABLE.NATIONS_FROM, DATED_TO, "carry");
  // A nation drawn as a state joins the source's state of its name in the years both are drawn (the Haudenosaunee's land in New York
  // from 1763, which Cliopatria leaves out), so it is one state with one label.
  const joins = [];
  const own = out.filter((x) => {
    if (x.people) return true;
    const hosts = list.filter((h) => h.name === x.name && !h.people && h.first <= x.last && x.first <= h.last);
    if (!hosts.length) return true;
    for (const h of hosts) joins.push({ base: h, first: Math.max(h.first, x.first), last: Math.min(h.last, x.last), polys: x.polys, add: true });
    const covered = (y) => hosts.some((h) => h.first <= y && y <= h.last);
    for (let y = x.first; y <= x.last; y++) if (!covered(y)) return true;
    return false;
  });
  if (joins.length) list = reshape(list, joins, false).map((s) => (s.box ? s : withBox(s)));
  console.log("nations: " + remnants + " scraps of nations the colonies had all but taken left out");
  console.log("nations: " + removed + " spans of the sources' peoples in North America taken out from " + NA_TABLE.NATIONS_FROM + ", " + iroquois.length + " of their Iroquois joined to the Haudenosaunee, " + crossing + " of Mexico's peoples cut at the border, " + joins.length + " pieces of the table joined to the states of their name; " + table.length + " spans of the table and " + base.length + " nations of the base drawn, in " + pieces + " spans" + (missing.length ? "; source shapes not found: " + missing.join(", ") : "") + (unnamed.length ? "; with no one name, left out: " + unnamed.join(", ") : "") + ", " + Math.round((Date.now() - t0) / 1000) + " s");
  return list.concat(own);
};
// The nations' land inside the claims of states, 1764 to 1885 (Noah, 21 December 2026: "run through the rest of the world across
// history to find areas that were claimed but not controlled, starting with US expansion out west from colonial times on";
// tools/na-cessions.mjs has the claims and the cessions). naNations lays the nations out without giving way to the claims
// (yieldsToNations); here each nation's land inside today's United States is laid over them (layNation): kept with its claimant where
// a state claimed it, kept only in Royce's areas not yet ceded under the United States, and as it was in the years of no claim. The
// claims' own shapes give up the land the nations keep, in its years. What a nation holds outside the United States is left as it was.
// A piece is kept from CESSION_KM2 and CESSION_WIDTH_KM (a small reserve inside a state is not drawn).
const CESSION_KM2 = 400, CESSION_WIDTH_KM = 8;
const MEX_HELD = /^(Spanish Texas|Alta California|Santa Fe de Nuevo México)$/, MEX_HELD_YEAR = 1821, MEX_HELD_TO = 1853;
const isUSClaim = (s) => s.src === "acq" && s.name === "United States" && !s.claims && !s.people;
const NA_CESSIONS = (() => {
  const path = resolve(here, "na-cessions.json");
  return existsSync(path) ? readCessions(path, US_TO, boxOf, HELD_LATER) : null;
})();
// The spans the nations do not give way to: the United States' claim, the spans that hold Mexico City from 1822 to MEX_HELD_TO (Mexico
// under each of its names), and the disputes of the acquisitions step (the Oregon Country, Texas's claim, and the land the United
// States and Mexico both claimed in 1846 and 1847).
const mexicoSpans = (list) => list.filter((s) => !s.people && !s.claims && s.last >= MEX_HELD_YEAR + 1 && s.first <= MEX_HELD_TO && s.polys.length && boxHit(s.box || boxOf(s.polys), [MEXICO_CITY[0], MEXICO_CITY[1], MEXICO_CITY[0], MEXICO_CITY[1]]) && holdsPoint(s.polys, MEXICO_CITY));
const yieldsToNations = (list) => {
  const out = new Set(mexicoSpans(list));
  for (const s of list) if (isUSClaim(s) || (s.src === "acq" && s.claims && s.status === 6 && s.first >= 1819 && s.last <= 1847)) out.add(s);
  return out;
};
const naClaims = (list) => {
  if (!NA_CESSIONS || !usAcq) return list;
  const t0 = Date.now();
  const yields = [...yieldsToNations(list)];
  if (!yields.length) return list;
  const land = usAcq.land, landBox = boxOf(land), regions = usAcq.regions.map((r) => ({ key: r.key, polys: r.polys, box: boxOf(r.polys) }));
  const mex = mexicoSpans(list), mexico = (y) => { const m = mex.find((s) => s.first <= y && y <= s.last); return m ? m.name : ""; };
  const cut = (a, b) => { const r = tryClip(clip.intersection, a, b); return r ? rewind(r) : []; };
  const ops = { boxOf, boxHit, intersect: cut, subtract, union: (sets) => unionSafe(sets[0], sets.slice(1)) };
  const big = (q) => { const a = polyKm2(q); return a >= CESSION_KM2 && (2 * a) / ringKm(q[0]) >= CESSION_WIDTH_KM; };
  const keep = (polys) => polys.filter(big);
  // Only the spans naNations laid (`laid`): the United States' own spans are named by the editors too, and were once taken for a nation's.
  const isNation = (s) => s.laid === "nation" && !s.claims && s.last >= CLAIMS_FROM && s.first <= CLAIMS_TO && boxHit(s.box || boxOf(s.polys), landBox);
  const out = [], edits = [];
  let nations = 0, claimed = 0, plain = 0, km2Years = 0, n = 0;
  const todo = list.filter(isNation).length;
  for (const s of list) {
    if (!isNation(s)) { out.push(s); continue; }
    if (++n % 100 === 0) console.log("claims: " + n + " of " + todo + " spans of the nations, " + Math.round((Date.now() - t0) / 1000) + " s");
    const inUS = cut(s.polys, land);
    if (!inUS.length) { out.push(s); continue; }
    const whole = km2Of(s.polys), rest = km2Of(inUS) >= 0.999 * whole ? [] : subtract(s.polys, [land]).filter((q) => polyKm2(q) >= SLIVER_KM2 && (2 * polyKm2(q)) / ringKm(q[0]) >= SLIVER_WIDTH_KM);
    const inBox = boxOf(inUS), parts = [];
    for (const r of regions) { if (!boxHit(r.box, inBox)) continue; const polys = cut(inUS, r.polys).filter((q) => polyKm2(q) >= OWN_KM2); if (polys.length) parts.push({ key: r.key, polys }); }
    const a = Math.max(s.first, CLAIMS_FROM), b = Math.min(s.last, CLAIMS_TO);
    const pieces = parts.length ? layNation({ name: s.name, parts, rest, first: a, last: b, cess: NA_CESSIONS, mexico, ops, keep }) : null;
    if (!pieces) { out.push(s); continue; }
    nations++;
    if (s.first < a) out.push({ ...s, last: a - 1, uid: uidNext++ });
    for (const q of pieces) {
      // Under the United States the piece's outline is Royce's as much as the nation's (sources.json's "ceded").
      const span = withBox({ ...s, first: q.first, last: q.last, polys: q.polys, ...(q.claimant ? { claimant: q.claimant } : {}), ...(q.claimant === "United States" && SOURCES.borders.ceded ? { src: "ceded" } : {}) });
      delete span.km2; delete span.pole; delete span.geoHash;
      out.push(span);
      if (q.claimant) { claimed++; km2Years += km2Of(q.polys) * (q.last - q.first + 1); } else plain++;
      for (const y of yields) if (y.first <= q.last && q.first <= y.last && boxHit(y.box || (y.box = boxOf(y.polys)), span.box)) edits.push({ base: y, first: Math.max(y.first, q.first), last: Math.min(y.last, q.last), polys: q.polys, add: false });
    }
  }
  console.log("claims: the nations laid, " + Math.round((Date.now() - t0) / 1000) + " s; cutting " + yields.length + " spans of the claims with " + edits.length + " cuts");
  const result = reshape(out, edits, false).map((s) => (s.box ? s : withBox(s)));
  console.log("claims: " + nations + " spans of the nations inside the claims on today's United States from " + CLAIMS_FROM + ", in " + claimed + " claimed pieces (" + Math.round(km2Years / 1e6) + " million km²-years) and " + plain + " with no claim, " + Math.round((Date.now() - t0) / 1000) + " s");
  return result;
};
// The nations' land inside the claims on today's Canada, 1670 to 1885 (Noah, 23 December 2026: "yes, feel free to upload canada's
// data"; tools/ca-treaties.mjs has the claims, the treaties' dates, and the hand-drawn areas). It runs after naClaims, on what that
// left with no claimant: each nation's land in the regions of the claims is kept with its claimant until a treaty's or a district's
// year, and the claimants' own shapes give up what the nations keep. A nation's land outside the regions is left as it was.
const isCanadaOn = () => !!caAcq && existsSync(CA_TREATIES_PATH);
const isCanadaClaim = (s) => s.src === "nrcan" && !s.people && !s.claims && CA_CLAIMANTS.has(s.name);
const canadaClaims = (list) => {
  if (!isCanadaOn()) return list;
  const t0 = Date.now();
  const yields = list.filter(isCanadaClaim);
  if (!yields.length) return list;
  const cut = (a, b) => { const r = tryClip(clip.intersection, a, b); return r ? rewind(r) : []; };
  const ops = { boxOf, boxHit, intersect: cut, subtract, union: (sets) => unionSafe(sets[0], sets.slice(1)) };
  const areas = readTreaties(CA_TREATIES_PATH, CAN_TO, { boxOf, subtract: (a, b) => subtract(rewind(a), b.map((x) => rewind(x))) }).map((t) => ({ ...t, polys: rewind(t.polys) }));
  const big = (q) => { const a = polyKm2(q); return a >= CESSION_KM2 && (2 * a) / ringKm(q[0]) >= CESSION_WIDTH_KM; };
  const keep = (polys) => polys.filter(big);
  const isNation = (s) => s.laid === "nation" && !s.claims && !s.claimant && s.last >= CAN_FROM && s.first <= CAN_TO && boxHit(s.box || boxOf(s.polys), caAcq.box);
  const out = [], edits = [];
  let nations = 0, claimed = 0, plain = 0, km2Years = 0;
  for (const s of list) {
    if (!isNation(s)) { out.push(s); continue; }
    const inCA = cut(s.polys, caAcq.land);
    if (!inCA.length) { out.push(s); continue; }
    const whole = km2Of(s.polys), rest = km2Of(inCA) >= 0.999 * whole ? [] : subtract(s.polys, [caAcq.land]).filter((q) => polyKm2(q) >= SLIVER_KM2 && (2 * polyKm2(q)) / ringKm(q[0]) >= SLIVER_WIDTH_KM);
    const inBox = boxOf(inCA), parts = [];
    for (const r of caAcq.regions) { if (!boxHit(r.box, inBox)) continue; const polys = cut(inCA, r.polys).filter((q) => polyKm2(q) >= OWN_KM2); if (polys.length) parts.push({ key: r.key, polys }); }
    const a = Math.max(s.first, CAN_FROM), b = Math.min(s.last, CAN_TO);
    const pieces = parts.length ? layNation({ name: s.name, parts, rest, first: a, last: b, cess: areas, mexico: () => "", ops, keep, claims: CA_CLAIMS }) : null;
    if (!pieces) { out.push(s); continue; }
    nations++;
    if (s.first < a) out.push({ ...s, last: a - 1, uid: uidNext++ });
    for (const q of pieces) {
      const span = withBox({ ...s, first: q.first, last: q.last, polys: q.polys, ...(q.claimant ? { claimant: q.claimant } : {}), ...(q.claimant && SOURCES.borders.treaties ? { src: "treaties" } : {}) });
      delete span.km2; delete span.pole; delete span.geoHash;
      out.push(span);
      if (q.claimant) { claimed++; km2Years += km2Of(q.polys) * (q.last - q.first + 1); } else plain++;
      for (const y of yields) if (y.first <= q.last && q.first <= y.last && boxHit(y.box || (y.box = boxOf(y.polys)), span.box)) edits.push({ base: y, first: Math.max(y.first, q.first), last: Math.min(y.last, q.last), polys: q.polys, add: false });
    }
  }
  const result = reshape(out, edits, false).map((s) => (s.box ? s : withBox(s)));
  console.log("canada claims: " + nations + " spans of the nations inside the claims on today's Canada from " + CAN_FROM + ", in " + claimed + " claimed pieces (" + Math.round(km2Years / 1e6) + " million km²-years) and " + plain + " with no claim; " + areas.length + " areas of treaties and districts, " + edits.length + " cuts of the claims, " + Math.round((Date.now() - t0) / 1000) + " s");
  return result;
};
// Lines drawn by hand are the editors' (sources.json's "nations", if it has it).
const NA_HAND_SRC = SOURCES.borders.nations ? "nations" : "carry";
// The peoples of the sources are not carried into North America north of Mexico, which the nations' table draws (naNations).
const nativeCarry = (list) => peopleCarry(list, { region: AMERICAS, inRegion: inAmericas, first: NATIVE_CARRY[0], maps: NATIVE_MAPS, blankets: BLANKETS, notYet: NOT_YET, label: "the Americas'", skip: (name, box) => NA_TABLE.inRegion([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]) });
const africaCarry = (list) => peopleCarry(list, { region: AFRICA_BOX, inRegion: inAfrica, first: AFRICA_FROM, maps: AFRICA_MAPS, blankets: /^$/, notYet: /^$/, label: "Africa's", recast: AFRICA_RECAST, skip: (name, box) => name === "Sotho" && box[3] > 0 });
// In a fast build of North America (NA_ONLY) the tables of other regions are left out (naStep), and so is the carrying of the Americas'
// peoples, which reaches North America no more (it gives way to the nations) and took most of a fast build's time in Mexico.
// A fast build with CHRONIA_MODERN whose box does not reach the Americas (its west edge east of 30° W) leaves out their steps too (naHere), which took a fast build of
// Africa some minutes and drew nothing in it.
const naHere = (f) => (FAST_MODERN && NA_BOX[0] > -30 ? (list) => list : f);
dated = fillSmallGaps(resolveOverlaps(naHere(caribbean)(naStep(southernCone)(naStep(southAmerica)(naStep(australia)(naStep(nile)(naStep(horn)(naStep(southern)(naStep(eastCentral)(naStep(guinea)(naStep(westAfrica)(naStep(centralAsia)(naStep(caucasus)(naStep(napoleonic)(naStep(medieval)(naStep(africaCarry)(naStep(nativeCarry)(naHere(canadaClaims)(naHere(naClaims)(naHere(naNations)(naHere(britishAmerica)(naHere(canada)(naHere(northAmerica)(naStep(southAsia)(naHere(colonies)(naStep(redraw1886)(naStep(italy)(naStep(stages)(dated))))))))))))))))))))))))))), "from " + DATED_FROM + " to " + DATED_TO));
// Crumbs of Cliopatria's and historical-basemaps' shapes in empty land (Noah, 14 December 2026, of 15 July 1815: in the Empty Quarter west
// of Oman, "one small dark patch" named "Emirate of Diriyah", "same random diriyah patch here"). Cliopatria draws the Emirate of Diriyah
// (later Nejd) from 1803 to 1845 with outposts as detached specks of 24 to 170 km2 where no state is drawn at all (at 55.0 E 20.0 N, 55.6 E 21.8 N; the specks at 55.8 E 23.4 N
// and 43.2 E 31.2 N touch the Emirate's own land and Ottoman land, and stay, as enclaves do). A detached piece of a source span's shape is a crumb, and is dropped for the years it
// is one, if it is under 400 km2 (CRUMB_KM2), the span has a larger piece (a state whose only shape is small is a real small state), the
// piece lies on a mainland (the land is all round it, 8 km out: not an island), and no other span holds any point of that ring in the
// year (it touches no state's land, its own state's too: the Empire's exclaves, the city-states, and the enclaves all do). Only the sources' own spans are
// read (src "clio" and "hb"), not the tables of the regions, which draw real small places on purpose. tools/specks.test.mjs counts them.
const CRUMB_KM2 = 400, CRUMB_RING_KM = 8, CRUMB_SRC = new Set(["clio", "hb"]);
const dropCrumbs = (list, land) => {
  const inRing = (x, y, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < r[i][0] + ((y - r[i][1]) * (r[j][0] - r[i][0])) / (r[j][1] - r[i][1])) k = !k; return k; };
  const inPoly = (x, y, p, b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h));
  const landIx = land.map((p) => ({ p, b: boxOf([p]) }));
  const onLand = (pt) => landIx.some((l) => inPoly(pt[0], pt[1], l.p, l.b));
  const boxes = new Map();
  const polyBox = (p) => { if (!boxes.has(p)) boxes.set(p, boxOf([p])); return boxes.get(p); };
  const holds = (o, pt) => o.polys.some((p) => inPoly(pt[0], pt[1], p, polyBox(p)));
  const edits = [];
  let pieces = 0;
  for (const s of list) {
    if (!CRUMB_SRC.has(s.src) || s.small || s.polys.length < 2 || s.last < DATED_FROM) continue;
    const sizes = s.polys.map((p) => polyKm2(p));
    if (!sizes.some((k) => k >= CRUMB_KM2)) continue;
    s.polys.forEach((q, qi) => {
      if (sizes[qi] >= CRUMB_KM2) return;
      const b = polyBox(q), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, cosl = Math.max(0.05, Math.cos((cy * Math.PI) / 180)), ring = [];
      for (let k = 0; k < 24; k++) {
        const ux = Math.cos((k * Math.PI) / 12), uy = Math.sin((k * Math.PI) / 12);
        let reach = 0;
        for (const v of q[0]) reach = Math.max(reach, ((v[0] - cx) * cosl * KM_DEG) * ux + ((v[1] - cy) * KM_DEG) * uy);
        const r = reach + CRUMB_RING_KM;
        ring.push([cx + (r * ux) / KM_DEG / cosl, cy + (r * uy) / KM_DEG]);
      }
      if (!ring.every(onLand)) return;
      const lim = boxOf([[ring.concat([ring[0]])]]);
      const near = list.filter((o) => o !== s && o.polys && o.last >= s.first && o.first <= s.last && boxHit(o.box, lim));
      const cuts = new Set([s.first, s.last + 1]);
      for (const o of near) { if (o.first > s.first && o.first <= s.last) cuts.add(o.first); if (o.last + 1 > s.first && o.last + 1 <= s.last) cuts.add(o.last + 1); }
      const bounds = [...cuts].sort((x, y) => x - y);
      for (let k = 0; k + 1 < bounds.length; k++) {
        const a = bounds[k], z = bounds[k + 1] - 1;
        if (near.some((o) => o.first <= a && a <= o.last && ring.some((pt) => holds(o, pt)))) continue;
        edits.push({ base: s, first: a, last: z, polys: [q], add: false });
        pieces++;
      }
    });
  }
  console.log("crumbs: " + pieces + " stretches of detached pieces under " + CRUMB_KM2 + " km2 on empty mainland dropped from the sources' spans");
  return edits.length ? reshape(list, edits, false) : list;
};
const KM_DEG = 111.195;
const NE_ADMIN = { "Aland": "Finland", "Bosnia and Herzegovina": "Bosnia-Herzegovina", "Democratic Republic of the Congo": "DR Congo", "Republic of the Congo": "Congo", "Guinea Bissau": "Guinea-Bissau", "Hong Kong S.A.R.": "Hong Kong", "Macau S.A.R": "Macau", "The Bahamas": "Bahamas", "United Republic of Tanzania": "Tanzania", "United States of America": "United States", "S. Sudan": "South Sudan", "Ivory Coast": "Côte d'Ivoire" };
{
  const detailPath = provincesPath.replace(/provinces\.json$/, "provinces-detail.json");
  const detail = existsSync(detailPath) ? JSON.parse(readFileSync(detailPath, "utf8")) : null;
  const geom = detail ? client.merge({ ...prov, arcs: detail.arcs, transform: detail.transform }, prov.objects.provinces.geometries) : client.merge(prov, prov.objects.provinces.geometries);
  const units = [];
  for (const f of neAll) for (const poly of polysOf(f.geometry)) units.push({ name: f.properties.admin, polys: [poly], box: boxOf([poly]) });
  dated = dropCrumbs(dated, geom.coordinates);
  let { edits } = adoptIslands({ list: dated, land: geom.coordinates, from: DATED_FROM, to: DATED_TO, units, same: (unit, name) => lineageNames(NE_ADMIN[unit] || unit).includes(name) });
  // An island whose middle lies on land the Caribbean table leaves to nobody stays blank in those years (tools/caribbean.mjs).
  if (carBlank.length) {
    const inRing = (x, y, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < r[i][0] + ((y - r[i][1]) * (r[j][0] - r[i][0])) / (r[j][1] - r[i][1])) k = !k; return k; };
    const inside = ([x, y], polys) => polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));
    let kept = 0;
    edits = edits.flatMap((e) => {
      const ring = e.polys[0][0], mid = [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length];
      const off = carBlank.filter((b) => b.first <= e.last && e.first <= b.last && mid[0] >= b.box[0] && mid[0] <= b.box[2] && mid[1] >= b.box[1] && mid[1] <= b.box[3] && inside(mid, b.polys));
      if (!off.length) return [e];
      const out = [];
      let y0 = e.first;
      for (let y = e.first; y <= e.last + 1; y++) {
        const blankYear = y <= e.last && off.some((b) => b.first <= y && y <= b.last);
        if (blankYear || y > e.last) { if (y0 < y) out.push({ ...e, first: y0, last: y - 1 }); y0 = y + 1; }
      }
      kept++;
      return out;
    });
    console.log("adopting islands: " + kept + " stretches kept blank on the Caribbean table's empty land");
  }
  dated = pieceSpans(dated, edits).map((s) => (s.piece ? { ...s, noLabel: true, cap: null } : s));
  console.log("adopting islands: " + pieceSpanCount + " spans of islands before 1886");
}
// From 1870 to 1885, the steps in blank land within about 50 km of Germany's and Switzerland's lines of 1886 (CShapes' gwcodes
// 255 and 225) are taken too: the land Cliopatria's German Empire and France held beyond those lines, which `redraw1886` takes
// from them, and the strips Cliopatria leaves between Switzerland and its neighbours.
const SNAP_FILL = { gw: [255, 225], first: 1870, last: 1885 };
const SNAP_DAY = "1886-01-01", SNAP_FROM = 1500, SNAP_OWN = 0.5, SNAP_THIN_KM = 15, SNAP_SMALL_KM2 = 800, SNAP_KM = 0.3, SNAP_HAIR_KM = 0.05, SNAP_HAIR_KM2 = 1, SNAP_SPARE = 0.2;
const SNAPPED = Symbol("snapped");
function clipRect(polys, b) {
  const edge = (ring, inside, cut) => {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], a = inside(p), c = inside(q);
      if (a) out.push(p);
      if (a !== c) out.push(cut(p, q));
    }
    return out;
  };
  const at = (k, v) => (p, q) => { const t = (v - p[k]) / (q[k] - p[k]); return k ? [p[0] + t * (q[0] - p[0]), v] : [v, p[1] + t * (q[1] - p[1])]; };
  const res = [];
  for (const poly of polys) {
    const rings = [];
    for (const ring of poly) {
      let r = ring.slice(0, -1);
      r = edge(r, (p) => p[0] >= b[0], at(0, b[0]));
      r = edge(r, (p) => p[0] <= b[2], at(0, b[2]));
      r = edge(r, (p) => p[1] >= b[1], at(1, b[1]));
      r = edge(r, (p) => p[1] <= b[3], at(1, b[3]));
      if (r.length >= 3) rings.push(r.concat([r[0]]));
      else if (!rings.length) break;
    }
    if (rings.length) res.push(rings);
  }
  return res;
}
function touches(q, polys) {
  const b = boxOf([q]), e = 1e-5;
  const segs = [];
  for (const poly of polys) for (const ring of poly) for (let i = 0; i + 1 < ring.length; i++) {
    const p = ring[i], r = ring[i + 1];
    if (Math.max(p[0], r[0]) < b[0] - e || Math.min(p[0], r[0]) > b[2] + e || Math.max(p[1], r[1]) < b[1] - e || Math.min(p[1], r[1]) > b[3] + e) continue;
    segs.push([p, r]);
  }
  for (const v of q[0]) for (const [p, r] of segs) {
    const dx = r[0] - p[0], dy = r[1] - p[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((v[0] - p[0]) * dx + (v[1] - p[1]) * dy) / L)) : 0;
    if (Math.hypot(p[0] + t * dx - v[0], p[1] + t * dy - v[1]) < e) return true;
  }
  return false;
}
function snapTo1886(list) {
  const t0 = Date.now();
  const raw = JSON.parse(readFileSync(cshapesPath, "utf8"));
  const topo = simplify.simplify(simplify.presimplify(raw, simplify.sphericalTriangleArea), weightFor(SNAP_KM));
  const pieces = [];
  for (const g of Object.values(topo.objects)[0].geometries) {
    const p = g.properties;
    if (!(p.start <= SNAP_DAY && SNAP_DAY <= p.end)) continue;
    for (const poly of polysOf(client.feature(topo, g).geometry)) {
      const q = snapPolys(rewind([poly]));
      if (polyKm2(q[0]) < 1) continue;
      pieces.push({ polys: q, box: boxOf(q), cells: cellsOf(q), gw: p.gwcode });
    }
  }
  const thin = (q) => { const a = polyKm2(q); return a < SNAP_SMALL_KM2 || (2 * a) / ringKm(q[0]) < SNAP_THIN_KM; };
  list.forEach((s) => { if (!s.box) s.box = boxOf(s.polys); });
  const keep = list.filter((t) => t.small || t.claims);
  const sp = new Map();
  const snapOf = (t) => { let v = sp.get(t); if (!v) sp.set(t, (v = snapPolys(t.polys))); return v; };
  const memo = new Map();
  const gainOf = (s) => {
    if (memo.has(s.polys)) return memo.get(s.polys);
    const cells = s.cells || cellsOf(s.polys);
    const gain = [], thick = [], took = [];
    for (const P of pieces) {
      if (!boxHit(P.box, s.box) || !P.cells.size) continue;
      let k = 0;
      for (const i of P.cells) if (cells.has(i)) k++;
      if (k < SNAP_OWN * P.cells.size) continue;
      const pb = P.box, near = clipRect(snapOf(s), [pb[0] - 0.05, pb[1] - 0.05, pb[2] + 0.05, pb[3] + 0.05]);
      const lack = near.length ? tryClip(clip.difference, P.polys, near) : P.polys;
      if (!lack) continue;
      const mine = lack.filter((q) => thin(q) && touches(q, near));
      if (!mine.length) continue;
      gain.push(...mine);
      thick.push(...lack.filter((q) => !mine.includes(q)).map((q) => [q]));
      took.push(P.polys);
    }
    const got = { gain, thick, took };
    memo.set(s.polys, got);
    return got;
  };
  const owners = [];
  for (const s of list) {
    if (s.claims || s.people || s.small || s.last < SNAP_FROM || s.src === "napoleonic" || s.src === "caucasus" || s.src === "centralasia" || s.src === "westafrica" || s.src === "guinea" || s.src === "eastcentral" || s.src === "southern" || s.src === "horn" || s.src === "nile" || s.src === "caribbean" || s.src === "australia") continue;
    const got = gainOf(s);
    let gain = got.gain;
    if (!gain.length) continue;
    const shield = keep.filter((t) => t.last >= s.first && s.last >= t.first && boxHit(t.box, boxOf(gain))).map(snapOf);
    const out = got.thick.slice();
    if (shield.length) {
      const held = tryClip(clip.intersection, gain, ...shield);
      if (held && held.length) out.push(held);
      gain = subtract(gain, shield);
    }
    gain = snapPolys(gain);
    if (!gain.length) continue;
    owners.push({ s, gain, out, took: got.took, box: boxOf(gain) });
  }
  const sig = (polys) => polys.map((q) => { let x = 0, y = 0; q[0].forEach((v) => { x += v[0]; y += v[1]; }); return Math.round(polyKm2(q) * 10) + "@" + (x / q[0].length).toFixed(3) + "," + (y / q[0].length).toFixed(3); }).sort().join(";");
  owners.forEach((o) => { o.h = sig(o.gain); });
  owners.sort((a, b) => (a.s.name < b.s.name ? -1 : a.s.name > b.s.name ? 1 : a.s.first - b.s.first));
  const groups = [];
  for (const o of owners) {
    const g = groups[groups.length - 1];
    if (g && g.name === o.s.name && g.h === o.h && g.last + 1 === o.s.first) { g.last = o.s.last; g.own.push(o.s); g.owners.push(o); }
    else groups.push({ name: o.s.name, h: o.h, first: o.s.first, last: o.s.last, gain: o.gain, box: o.box, own: [o.s], owners: [o], held: [] });
  }
  const order = list.map((t, i) => i).sort((a, b) => list[a].box[0] - list[b].box[0]);
  const edits = [], cuts = new Map(), areaOf = new Map();
  let spared = 0;
  let km2 = 0, took = 0;
  for (const g of groups) {
    const mine = new Set(g.own);
    for (const j of order) {
      const t = list[j];
      if (t.box[0] > g.box[2]) break;
      if (mine.has(t) || t.src === "napoleonic" || t.src === "caucasus" || t.src === "centralasia" || t.src === "westafrica" || t.src === "guinea" || t.src === "eastcentral" || t.src === "southern" || t.src === "horn" || t.src === "nile" || t.src === "caribbean" || t.src === "australia" || t.last < g.first || g.last < t.first || !boxHit(t.box, g.box)) continue;
      const near = g.gain.filter((q) => boxHit(boxOf([q]), t.box));
      if (!near.length) continue;
      const nb = boxOf(near), local = clipRect(snapOf(t), [nb[0] - 0.05, nb[1] - 0.05, nb[2] + 0.05, nb[3] + 0.05]);
      if (!local.length) continue;
      const got = tryClip(clip.intersection, local, near);
      if (!got || km2Of(got) < 0.01) continue;
      if (!areaOf.has(t)) areaOf.set(t, km2Of(t.polys));
      if (km2Of(got) > SNAP_SPARE * areaOf.get(t)) { spared++; continue; }
      g.held.push(snapPolys(got));
      if (!cuts.has(t)) cuts.set(t, []);
      cuts.get(t).push({ first: Math.max(t.first, g.first), last: Math.min(t.last, g.last), polys: near, h: sig(snapPolys(got)) });
    }
  }
  const grown = new Map();
  const fillCells = dilate(dilate(new Set(pieces.filter((P) => SNAP_FILL.gw.includes(P.gw)).flatMap((P) => [...P.cells]))));
  const fillable = (q) => { const cs = cellsOf([q]); if (!cs.size) return fillCells.has(cellAt(q[0][0])); for (const c of cs) if (fillCells.has(c)) return true; return false; };
  let filled = 0, filledKm2 = 0;
  for (const g of groups) {
    let spare = g.gain.length ? snapPolys(g.held.length ? subtract(g.gain, g.held) : g.gain).filter((q) => (2 * polyKm2(q)) / ringKm(q[0]) >= SNAP_HAIR_KM) : [];
    if (g.first >= SNAP_FILL.first && g.last <= SNAP_FILL.last) {
      const fill = spare.filter(fillable);
      if (fill.length) { spare = spare.filter((q) => !fill.includes(q)); filled++; filledKm2 += km2Of(fill); }
      else if (!g.held.length) continue;
    } else if (!g.held.length) continue;
    const kept = km2Of(g.gain) - km2Of(spare);
    if (kept < 0.01) continue;
    for (const o of g.owners) {
      grown.set(o.s, snapPolys(subtract(unionSafe(snapOf(o.s), o.took), spare.length ? o.out.concat([spare]) : o.out)));
      km2 += kept;
      took++;
    }
  }
  let trimmed = 0;
  for (const [t, list2] of cuts) {
    list2.sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : a.first - b.first));
    let cur = null;
    for (const c of list2) {
      if (cur && cur.h === c.h && c.first <= cur.last + 1) { cur.last = Math.max(cur.last, c.last); continue; }
      if (cur) { edits.push({ base: t, first: cur.first, last: cur.last, polys: cur.polys, add: false }); trimmed++; }
      cur = { ...c };
    }
    if (cur) { edits.push({ base: t, first: cur.first, last: cur.last, polys: cur.polys, add: false }); trimmed++; }
  }
  const copies = new Map();
  for (const [o, polys] of grown) { const c = { ...o, polys, [SNAPPED]: true }; delete c.geoHash; delete c.km2; delete c.pole; copies.set(o, Object.assign(c, { box: boxOf(c.polys), cells: cellsOf(c.polys) })); }
  for (const e of edits) if (!copies.has(e.base)) { const c = { ...e.base, polys: snapOf(e.base), [SNAPPED]: true }; delete c.geoHash; copies.set(e.base, c); }
  edits.forEach((e) => { e.base = copies.get(e.base); });
  let hairs = 0;
  const out = reshape(list.map((t) => copies.get(t) || t), edits, false).filter((t) => {
    if (!t[SNAPPED]) return true;
    delete t[SNAPPED];
    const kept = t.polys.filter((q) => { const a = polyKm2(q); return a >= SNAP_HAIR_KM2 || (2 * a) / ringKm(q[0]) >= SNAP_HAIR_KM; });
    hairs += t.polys.length - kept.length;
    if (kept.length === t.polys.length) return true;
    if (!kept.length) return false;
    t.polys = kept;
    t.box = boxOf(kept);
    t.cells = cellsOf(kept);
    return true;
  });
  console.log("snapped to CShapes' lines of 1886: " + took + " spans of " + new Set([...grown.keys()].map((o) => o.name)).size + " states took the thin pieces of their 1886 land that a neighbour held, " + Math.round(km2 / took || 0) + " km² a span on average, " + trimmed + " trims of neighbours, " + spared + " neighbours spared, " + hairs + " hairline pieces dropped, " + filled + " groups of spans from " + SNAP_FILL.first + " to " + SNAP_FILL.last + " took " + Math.round(filledKm2) + " km² of blank steps near Germany and Switzerland, " + Math.round((Date.now() - t0) / 1000) + " s; " + list.length + " spans to " + out.length);
  return out;
}
const BACKDATE = [
  ["Congo Free State", 1885, "Kingdom of Belgium", 5], ["Mahdist State", 1885, "", 0], ["Kamerun", 1885, "German Empire", 1], ["South West Africa", 1885, "German Empire", 1],
  ["German New Guinea", 1885, "German Empire", 1], ["British Somaliland", 1885, "United Kingdom", 1], ["Bechuanaland", 1885, "United Kingdom", 2],
  ["British Bechuanaland", 1885, "United Kingdom", 1], ["Spanish West Africa", 1885, "Kingdom of Spain", 2], ["Eritrea", 1885, "Kingdom of Italy", 1],
  ["Oil Rivers Protectorate", 1885, "United Kingdom", 2], ["French Congo", 1885, "French Third Republic", 1], ["Gabon", 1885, "French Third Republic", 1], ["Tunisia", 1881, "French Third Republic", 2],
  ["Cambodia", 1871, "French Third Republic", 1], ["Sultanate of Muscat and Oman", 1861, "", 0, ["Sultanate of Oman"], undefined, ["Oman"]],
  ["Emirate of Nejd", 1871, "", 0, ["Emirate of Nejd"]], ["Emirate of Afghanistan", 1881, "", 0, ["Emirate of Afghanistan"]]
];
const backdate = (list) => {
  const mPath = resolve(prevOut, "modern.json"), hPath = resolve(prevOut, "modern-hi.json");
  if (!existsSync(mPath) || !existsSync(hPath)) { console.log("backdate: no earlier build of 1886 to read, left out"); return list; }
  const m = JSON.parse(readFileSync(mPath, "utf8")), hi = JSON.parse(readFileSync(hPath, "utf8")).hi, names = JSON.parse(readFileSync(resolve(prevOut, "eras.json"), "utf8")).polities.map((p) => (Array.isArray(p) ? p[0] : p.n));
  const geoms = client.feature(hi, hi.objects.p).features;
  let made = 0, cut = 0;
  // A seventh item names the state's other names on 1 January 1886 in the build before (Oman, until CS_NAMES named it Muscat and Oman).
  for (const [name, first, ruler, status, replaces = [], giveTo, was = []] of BACKDATE) {
    const polys = [];
    m.rows.forEach((r, i) => { if ((names[r[0]] === name || was.includes(names[r[0]])) && r[2] <= 0 && (r[3] >= 0 || r[3] === -1) && geoms[i].geometry) polys.push(...rewind(polysOf(geoms[i].geometry))); });
    if (!polys.length) { console.log("backdate: no " + name + " on 1 January 1886"); continue; }
    // Not on the partition's land, which the tables draw through 1885 (PART.mask).
    const shape = offPartition(rewind(clip.union(...polys.map((q) => [q])))), sm = { first, last: DATED_TO, polys: shape, box: boxOf(shape) };
    if (!shape.length) { console.log("backdate: " + name + " lies wholly on the partition's land"); continue; }
    const given = [];
    list = list.flatMap((s) => {
      if (!replaces.includes(s.name) || s.last < first || s.src === "centralasia") return [s];
      const rest = tryClip(clip.difference, s.polys, shape);
      if (giveTo && rest && rest.length) given.push({ first: Math.max(first, s.first), last: s.last, polys: rewind(rest) });
      return s.first < first ? [{ ...s, last: first - 1 }] : [];
    });
    const edits = [];
    for (const g of given) for (const t of list) {
      if (t.name !== giveTo || t.last < g.first || t.first > g.last) continue;
      edits.push({ base: t, first: Math.max(g.first, t.first), last: Math.min(g.last, t.last), polys: g.polys, add: true });
    }
    if (edits.length) list = reshape(list, edits, true).map((s) => (s.box ? s : withBox(s)));
    const before = list.length;
    const had = new Set(list);
    list = carve(list, sm).map((s) => (had.has(s) ? s : withBox(s)));
    cut += list.length - before;
    list.push(withBox({ name, ruler, part: "", people: 0, b: 2, status, first, last: DATED_TO, polys: shape, wiki: name, src: "backdate" }));
    made++;
  }
  console.log("backdate: " + made + " states given their shape of 1886 from the year they began, " + cut + " pieces cut from the spans they cover");
  return list;
};
dated = backdate(dated);
dated = snapTo1886(dated);

const CAP_FROM = DATED_FROM, CAP_NEAR_DEG = 0.3, CAP_SAME_KM = 25;
const CAP_SKIP = new Set(["Holy Roman Empire"]);
const CAP_DROP = [["Kingdom of Hungary", "Székesfehérvár"], ["Morocco", "Rabat"], ["Montserrat", "Brades"], ["Wu (state)", "Jiangsu province"], ["Jersey", "Government House"], ["Jersey", "Saint Saviour"]];
const CAP_NAME = {
  "Ahilyanagar": "Ahmednagar", "Anshan Persia": "Anshan", "Antalya Province": "Antalya", "Bengaluru": "Bangalore", "Bintan Island": "Bintan", "Coop of Brussels": "Brussels",
  "Hanseongbu": "Hanseong", "Historic City of Ayutthaya": "Ayutthaya", "Kalaburagi": "Gulbarga", "Kolkata": "Calcutta", "Lutherstadt Wittenberg": "Wittenberg",
  "Madrid city": "Madrid", "Mbarara City": "Mbarara", "Menteşe district": "Menteşe", "Mukim Kota Batu": "Kota Batu", "Municipality of Macau": "Macau",
  "Old City of Taiz": "Taiz", "Old Delhi": "Delhi", "Quebec City": "Quebec", "Sri Jayawardenepura Kotte": "Kotte", "Thiruvananthapuram": "Trivandrum",
  "Thonburi Province": "Thonburi", "Toledo city": "Toledo", "Trowulan Temple": "Trowulan", "Valladolid city": "Valladolid", "Vijayapura": "Bijapur", "Zanzibar City": "Zanzibar",
  "Shangyi County": "Shangyi", "Thingvellir National Park": "Þingvellir", "Hoa Lư Ancient Capital": "Hoa Lư", "Lin'an Prefecture": "Lin'an", "Ganghwa Island": "Ganghwa",
  "Sukhothai Historical Park": "Sukhothai", "Port-Royal National Historic Site": "Port-Royal", "Yarkant County": "Yarkand", "Pingcheng District": "Pingcheng",
  "Jiangling County": "Jiangling", "Chang'an, Tang Empire": "Chang'an", "Site of the Middle Capital of the Balhae Kingdom": "Zhongjing", "Daming County": "Daming",
  "Suiyang District": "Suiyang", "Western Zhou Yan State Capital Museum": "Ji", "Veligard or Veligrad {{nowrap|(German: ''Michelenburg'')}}": "Veligrad"
};
// Capitals set by hand where Wikidata gives only the first or a wrong one, in its rows' form: [name, lon, lat, from, to, preferred, founded].
const CAP_SET = {
  // Msiri's Yeke Kingdom (wiki "Msiri", which names no capital the builder finds): Bunkeya, from its founding to his death (20 December
  // 1891; the partition of Africa, 17 December 2026).
  "Msiri": [["Bunkeya", 26.97, -10.40, 1856, 1891, 0, null]],
  // Wikidata gives only Câmpulung, the first seat (c. 1300). Târgoviște from 1418 and Bucharest from 1659 (Wikipedia's Târgoviște;
  // bucharest.ro); rulers went back and forth between the two until Brâncoveanu, and the year Bucharest was named is taken.
  "Ottoman Empire": [["Söğüt", 30.181, 40.019, 1299, 1325, 0, null], ["Bursa", 29.062, 40.197, 1326, 1362, 0, null], ["Edirne", 26.556, 41.677, 1363, 1452, 0, null], ["Constantinople", 28.98, 41.013, 1453, 1922, 0, null]],
  "Wallachia": [["Curtea de Argeș", 24.679, 45.139, 1330, 1417, 0, null], ["Târgoviște", 25.456, 44.925, 1418, 1658, 0, null], ["Bucharest", 26.098, 44.413, 1659, 1862, 0, null]],
  // The infobox lists Kerma, Napata, and Meroë undated; Kerma was the capital of the earlier Kerma culture, Napata of Kush from its rise about
  // 1070 BC, and Meroë from about 590 BC (Wikipedia's Kingdom of Kush and Meroë).
  "Kingdom of Kush": [["Napata", 31.84, 18.53, -1070, -591, 0, null], ["Meroë", 33.726, 16.933, -590, 350, 0, null]],
  // Wikidata and the infobox give Government House and Saint Saviour, the Lieutenant Governor's residence and its parish; the seat is St Helier
  // (Wikipedia's St Helier; time-ok.com and the towns data give 49.188, -2.105). Dated from 1329, since Wikidata's capital starts in 1651: the Island
  // Wiki's Royal Square has a court house there from 1329, and Britannica's Saint Helier has the king's courts meeting there from the 13th century.
  "Jersey": [["Saint Helier", -2.105, 49.188, 1329, null, 0, null]],
  // Wikidata has no capital under this title. "Capital of the Netherlands" has Amsterdam the capital since 1814, as Wikidata has it for the
  // Netherlands before and after; its infobox gives The Hague and Brussels, between which the government moved.
  "United Kingdom of the Netherlands": [["Amsterdam", 4.894, 52.373, null, null, 0, null]],
  "Duchy of Holstein": [["Glückstadt", 9.422, 53.792, 1649, 1833, 0, null]],
  "Shang dynasty": [["Zhengzhou", 113.684, 34.764, -1600, -1301, 0, null], ["Yin", 114.319, 36.123, -1300, -1046, 0, null]]
};
const capsPath = resolve(here, "capitals-wikidata.json");
const capData = existsSync(capsPath) ? JSON.parse(readFileSync(capsPath, "utf8")) : null;
const capLive = new Set(capData ? capData.live : []), capSince = capData ? capData.since : {};
const capKm = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[2] + b[2]) * r / 2), y = (b[2] - a[2]) * r; return Math.hypot(x, y) * R_KM; };
const capPick = (c) => {
  if (!c.length) return null;
  const pref = c.filter((r) => r[5]);
  if (pref.length === 1) return pref[0];
  const pool = pref.length ? pref : c;
  if (!pool.every((r) => capKm(r, pool[0]) <= CAP_SAME_KM)) return null;
  return pool.slice().sort((a, b) => a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1))[0];
};
const capUsable = (qid, r, y) => {
  if (r[3] === null && r[6] !== null && r[6] > y && (r[6] < 1886 || capLive.has(qid))) return false;
  return !(r[3] === null && r[4] === null && capLive.has(qid) && capSince[qid] != null && y < capSince[qid]);
};
const capitalIn = (qid, all, y) => {
  const rows = all.filter((r) => capUsable(qid, r, y));
  const dated = rows.filter((r) => (r[3] !== null || r[4] !== null) && (r[3] === null || r[3] <= y) && (r[4] === null || y <= r[4]));
  if (dated.length) {
    const top = Math.max(...dated.map((r) => r[3] ?? -Infinity));
    const late = dated.filter((r) => (r[3] ?? -Infinity) === top), pref = late.filter((r) => r[5]), pool = pref.length ? pref : late;
    const end = Math.max(...pool.map((r) => r[4] ?? Infinity));
    return capPick(pool.filter((r) => (r[4] ?? Infinity) === end));
  }
  return capPick(rows.filter((r) => r[3] === null && r[4] === null));
};
const inRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const inPolys = (x, y, polys) => polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));
const CAP_COAST_DEG = 0.02;
const capNearLand = (r, polys) => [[CAP_COAST_DEG, 0], [-CAP_COAST_DEG, 0], [0, CAP_COAST_DEG], [0, -CAP_COAST_DEG]].some(([dx, dy]) => inPolys(r[1] + dx, r[2] + dy, polys));
const capOnLand = (r, polys) => [[0, 0], [CAP_NEAR_DEG, 0], [-CAP_NEAR_DEG, 0], [0, CAP_NEAR_DEG], [0, -CAP_NEAR_DEG]].some(([dx, dy]) => inPolys(r[1] + dx, r[2] + dy, polys));
const capStats = { spans: 0, outside: 0, wikidata: 0, infobox: 0, popular: 0 };
// Where a state has several capitals with no dates (Nantes and Rennes for Brittany, Madrid and Valladolid for Castile), the one that was the
// largest city that year, by the cities' populations (data/cities-dated.json, written by build-cities.mjs), if the cities know any of them.
const capCities = (() => {
  const grid = new Map(), add = (f) => {
    if (!existsSync(f)) return;
    for (const r of JSON.parse(readFileSync(f, "utf8")).rows) {
      const ys = [], ps = [];
      for (let i = 0; i < r[6].length; i += 2) { ys.push(r[6][i]); ps.push(r[6][i + 1]); }
      const c = { lon: r[2], lat: r[3], since: r[4], until: r[5] === null ? Infinity : r[5], ys, ps }, k = Math.floor(r[2]) + ":" + Math.floor(r[3]);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(c);
    }
  };
  add(resolve(out, "cities-dated.json"));
  add(resolve(out, "cities-dated-minor.json"));
  return grid;
})();
const capPop = (r, y) => {
  let best = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const c of capCities.get((Math.floor(r[1]) + dx) + ":" + (Math.floor(r[2]) + dy)) || []) {
    if (c.since > y || y >= c.until || capKm([0, c.lon, c.lat], r) > CAP_SAME_KM) continue;
    const { ys, ps } = c, n = ys.length;
    let p = ps[n - 1];
    if (y <= ys[0]) p = ps[0];
    else for (let i = 1; i < n; i++) if (y <= ys[i]) { p = ps[i - 1] * Math.pow(ps[i] / ps[i - 1], (y - ys[i - 1]) / (ys[i] - ys[i - 1])); break; }
    if (p > best) best = p;
  }
  return best;
};
const capPopular = (pool, y) => {
  let best = null, most = 0;
  for (const r of pool) { const p = capPop(r, y); if (p > most) { most = p; best = r; } }
  return best;
};
// Wikipedia's infobox capitals (`infobox` in capitals-wikidata.json: [name, lon, lat, from, to, minor, seat], in the infobox's order), for a
// state Wikidata has no capital for, or none it can pick in a year: the capital whose years take in the year, or else the first undated one
// that is not ceremonial, a summer capital, or the like, or of several the largest city that year.
const capInfobox = (rows, y) => {
  const dated = rows.filter((r) => (r[3] !== null || r[4] !== null) && (r[3] === null || r[3] <= y) && (r[4] === null || y <= r[4]));
  if (dated.length) return dated.reduce((a, b) => ((b[3] ?? -Infinity) > (a[3] ?? -Infinity) ? b : a));
  const undated = rows.filter((r) => r[3] === null && r[4] === null);
  if (!undated.length) return null;
  const main = undated.filter((r) => !r[5]), pool = main.length ? main : undated;
  if (pool.length === 1 || pool.every((r) => capKm(r, pool[0]) <= CAP_SAME_KM)) return pool[0];
  return capPopular(pool, y) || pool[0];
};
// The capital of a state with Wikipedia title `title` in year y, among the capitals on its land (polys): Wikidata's dated or single capital,
// else the largest of Wikidata's undated ones, else the infobox's. CAP_SET's capitals, checked by hand, are kept within CAP_COAST_DEG of the land,
// where Natural Earth's coarse coast leaves them offshore, as it does St Helier.
const capPicker = (title, polys) => {
  const qid = capData.titles[title];
  if (CAP_SKIP.has(title)) return null;
  const drop = new Set(CAP_DROP.filter((d) => d[0] === title).map((d) => d[1]));
  const wd = (CAP_SET[title] || (qid && capData.caps[qid]) || []).filter((r) => !/^Q\d+$/.test(r[0]) && !drop.has(r[0]));
  const ib = CAP_SET[title] ? [] : ((capData.infobox || {})[title] || []).filter((r) => !drop.has(r[0]));
  if (!wd.length && !ib.length) return null;
  const land = new Map(), on = (r) => { if (!land.has(r)) land.set(r, capOnLand(r, polys)); return land.get(r); };
  const wdLand = wd.filter((r) => on(r) || (CAP_SET[title] && capNearLand(r, polys))), ibLand = ib.filter(on);
  if (!wdLand.length && !ibLand.length) { capStats.outside++; return () => null; }
  return (y) => {
    let r = wdLand.length ? capitalIn(qid, wdLand, y) : null;
    if (r) { capStats.wikidata++; return r; }
    if (wdLand.length) {
      const undated = wdLand.filter((x) => x[3] === null && x[4] === null && capUsable(qid, x, y));
      r = undated.length > 1 ? capPopular(undated, y) : null;
      if (r) { capStats.popular++; return r; }
    }
    r = ibLand.length ? capInfobox(ibLand, y) : null;
    if (r) capStats.infobox++;
    return r;
  };
};
const capFor = (s) => {
  if (!capData || s.people || s.last < CAP_FROM) return null;
  const pick = capPicker(s.wiki || s.name, s.polys);
  if (!pick) return null;
  const runs = [];
  for (let y = s.first; y <= s.last; y++) {
    const r = y < CAP_FROM ? null : pick(y);
    const key = r ? r[0] + "|" + r[1] + "|" + r[2] : "";
    const prev = runs[runs.length - 1];
    if (prev && prev.key === key) prev.last = y;
    else runs.push({ key, r, last: y });
  }
  if (!runs.some((u) => u.r)) return null;
  capStats.spans++;
  const at = (u) => (u.r ? [CAP_NAME[u.r[0]] || u.r[0], u.r[1], u.r[2]] : [null, null, null]);
  const cap = at(runs[runs.length - 1]);
  if (runs.length > 1) cap.push(null, runs.slice(0, -1).map((u) => [dayOf(u.last + "-12-31"), ...at(u)]));
  return cap;
};
dated.forEach((s) => { s.cap = capFor(s); });
console.log("capitals: " + capStats.spans + " dated spans with a capital, in span-years " + capStats.wikidata + " from Wikidata, " + capStats.popular + " the largest of its undated capitals, " + capStats.infobox + " from the infobox; " + capStats.outside + " spans whose capitals all lie outside them");
const GROUPS = [{
  name: "Holy Roman Empire",
  // From 1445 to 1647 the medieval table's bridge draws the Empire and its members (tools/medieval-bridge.mjs), so the outline is empty
  // then: no source span becomes a member, and one Cliopatria marks as a member is freed, so no slivers of it lie between the bridge's.
  maps: [[1200, 1299, ["1279"]], [1300, 1399, ["1300"]], [1400, MEDIEVAL_TO, ["1400"]], [MEDIEVAL_TO + 1, BRIDGE_TO, []], [BRIDGE_TO + 1, 1649, ["1600"]], [1650, 1699, ["1650"]], [1700, 1806, ["1650", "1700"]]],
  never: /France|French|Venice|Venetian|Papal|Hungary|Hungarian|Poland|Polish|Lithuania|Ottoman|Teutonic|Holy Roman Empire/,
  // historical-basemaps' Empire of 1650 and 1700 stops at the northern edge of a Venice drawn far into the Alps (to about 47° N), so
  // the Habsburgs' Tyrol, Carinthia, and Gorizia south of it fell outside the Empire. They were in it (the Austrian Circle), so in
  // these years a Habsburg or Tyrolean bishop's span is in the Empire wherever it lies in the eastern Alps, short of Venice's land
  // of 1796 (which the Habsburgs held from 1797, outside the Empire) and of Lombardy.
  add: { from: BRIDGE_TO + 1, names: /^(Habsburg Monarchy|County of Tyrol|Duchy of Carinthia|Prince-Bishopric of Trent|Prince-Bishopric of Brixen|(Prince-)?Archbishopric of Salzburg|Electorate of Salzburg)$/, minus: /^Republic of Venice$/, minusYear: 1796,
    ring: [[9.4, 47.9], [9.4, 46.8], [10.45, 46.6], [10.45, 45.6], [12.0, 45.6], [13.3, 45.2], [15.0, 45.2], [15.0, 47.9], [9.4, 47.9]] }
}, { name: BRITISH_AMERICA },
// The realms of the early medieval table (tools/medieval.mjs) whose kingdoms, subkingdoms, fiefs, or duchies are drawn as members.
{ name: "Kingdom of the Franks" }, { name: "Carolingian Empire" }, { name: "West Francia" }, { name: "East Francia" }, { name: "Kingdom of Germany" }, { name: "Kingdom of the Lombards" }, { name: LATIN_LEAGUE, from: LEAGUE_FROM, to: LEAGUE_TO }, { name: MARATHA, from: MARATHA_FROM, to: MARATHA_TO },
// From 962: the Kingdom of France's great fiefs (987), Cnut's North Sea Empire (1017 to 1035), and Kievan Rus' principalities (1054 to 1240).
{ name: "Kingdom of France", from: 987, to: BRIDGE_TO }, { name: "North Sea Empire", from: 1017, to: 1035 }, { name: "Kievan Rus'", from: 1054, to: 1240 },
// From 1101: the Angevin Empire (1154 to 1204), the Crown of Aragon (1137), and the duchies of Poland (1138 to 1319).
{ name: "Angevin Empire", from: 1154, to: 1204 }, { name: "Crown of Aragon", from: 1137, to: 1515 }, { name: "Poland", from: 1138, to: 1319 },
// From 1251: the Burgundian State (1384) and the Kalmar Union (1397).
{ name: "Burgundian State", from: 1384, to: 1481 }, { name: "Habsburg Netherlands", from: 1482, to: 1548 }, { name: "Kalmar Union", from: 1397, to: 1522 }];
// The outline a span of the group is measured against: the map's, with the group's addition (G.add) where the span is one it names.
const addArea = new Map();
function outlineFor(G, o, s) {
  const A = G.add;
  if (!A || o.b < A.from || !A.names.test(s.name)) return o.polys;
  if (!addArea.has(G)) {
    const ven = dated.filter((d) => A.minus.test(d.name) && d.first <= A.minusYear && d.last >= A.minusYear).flatMap((d) => d.polys);
    const area = rewind(ven.length ? tryClip(clip.difference, [[A.ring]], ven) || [[A.ring]] : [[A.ring]]);
    console.log("groups: " + G.name + "'s addition " + Math.round(km2Of(area)) + " km², less " + Math.round(km2Of(ven)) + " km² of " + A.minusYear);
    addArea.set(G, area);
  }
  const extra = tryClip(clip.intersection, s.polys, addArea.get(G));
  return extra && extra.length ? rewind(tryClip(clip.union, o.polys, extra) || o.polys) : o.polys;
}
{
  const t0 = Date.now();
  let whole = 0, parted = 0;
  for (const G of GROUPS) {
    if (!G.maps) continue;
    const outlines = G.maps.map(([a, b, ys]) => {
      const polys = ys.flatMap((y) => JSON.parse(readFileSync(resolve(source, "world_" + y + ".geojson"), "utf8")).features.filter((f) => f.properties.NAME === G.name).flatMap((f) => polysOf(f.geometry)));
      const u = rewind(tryClip(clip.union, polys) || polys);
      return { a, b, polys: u, box: boxOf(u), km2: km2Of(u) };
    });
    const next = [];
    for (const s of dated) {
      const hit = outlines.filter((o) => s.last >= o.a && s.first <= o.b);
      const free = s.part === G.name && s.name !== G.name ? { ...s, part: "" } : s;
      if (s.src === "medieval") { next.push(s); continue; }
      if (!hit.length || s.small || s.people || s.claims || G.never.test(s.name) || !hit.some((o) => boxHit(o.box, s.box || (s.box = boxOf(s.polys))))) { next.push(hit.length && !s.small ? free : s); continue; }
      const area = km2Of(s.polys), segs = [];
      if (s.first < hit[0].a) segs.push({ a: s.first, b: hit[0].a - 1, kind: "out" });
      for (const o of hit) {
        const a = Math.max(s.first, o.a), b = Math.min(s.last, o.b);
        const op = outlineFor(G, o, s);
        const inter = boxHit(o.box, s.box) || op !== o.polys ? tryClip(clip.intersection, s.polys, op) : [];
        const share = inter ? km2Of(inter) / area : 0;
        if (share >= 0.8) segs.push({ a, b, kind: "in" });
        else if (inter && (km2Of(inter) >= 3000 || (share >= 0.1 && km2Of(inter) >= 500))) {
          const rest = tryClip(clip.difference, s.polys, op);
          if (rest) segs.push({ a, b, kind: "split", inside: rewind(inter), rest: rewind(rest) });
          else segs.push({ a, b, kind: "out" });
        } else segs.push({ a, b, kind: "out" });
      }
      const lastB = hit[hit.length - 1].b;
      if (s.last > lastB) segs.push({ a: lastB + 1, b: s.last, kind: "out" });
      const merged = [];
      for (const g of segs) { const m = merged[merged.length - 1]; if (m && m.kind === g.kind && g.kind !== "split" && m.b + 1 === g.a) m.b = g.b; else merged.push({ ...g }); }
      if (merged.length === 1 && merged[0].kind === "out") { next.push(free); continue; }
      merged.forEach((g, k) => {
        const uid = k ? uidNext++ : s.uid;
        if (g.kind === "out") next.push({ ...free, first: g.a, last: g.b, uid });
        else if (g.kind === "in") { next.push({ ...s, first: g.a, last: g.b, part: G.name, uid }); whole++; }
        else {
          next.push(withBox({ ...s, first: g.a, last: g.b, polys: g.inside, part: G.name, geoHash: undefined, cells: undefined }));
          next.push(withBox({ ...free, first: g.a, last: g.b, polys: g.rest, geoHash: undefined, cells: undefined }));
          parted++;
        }
      });
    }
    dated = next;
  }
  console.log("groups: " + whole + " spans inside the Holy Roman Empire, " + parted + " parted at its border, " + Math.round((Date.now() - t0) / 1000) + " s");
}
// The empires cut into provinces, each over the years it is drawn with them (from and to, inclusive).
const PROVINCE_SETS = [
  { name: "Roman Empire", file: "roman-provinces.json", to: 394 },
  { name: "Western Roman Empire", file: "roman-provinces.json", from: 395, to: 476 },
  { name: "Eastern Roman Empire", file: "roman-provinces.json", from: 395, to: 476 }
];
{
  let made = 0, rests = 0, joinedBits = 0;
  for (const P of PROVINCE_SETS) {
    const lo = P.from != null ? P.from : -Infinity, hi = P.to != null ? P.to : Infinity;
    const provs = JSON.parse(readFileSync(resolve(here, P.file), "utf8")).provinces.filter(([, , a, b]) => b >= lo && a <= hi)
      .map(([name, wiki, a, b, polys]) => ({ name, wiki, a: Math.max(a, lo), b: Math.min(b, hi), polys: rewind(polys) }));
    provs.forEach((p) => { p.box = boxOf(p.polys); });
    P.a = Math.min(...provs.map((p) => p.a));
    P.b = Math.max(...provs.map((p) => p.b));
    const next = [];
    for (const s of dated) {
      if (s.name !== P.name || s.last < P.a || s.first > P.b) { next.push(s); continue; }
      const cuts = [...new Set([s.first, ...provs.flatMap((p) => [p.a, p.b + 1]).filter((y) => y > s.first && y <= s.last)])].sort((x, y) => x - y);
      cuts.forEach((a, k) => {
        const b = k + 1 < cuts.length ? cuts[k + 1] - 1 : s.last;
        const live = provs.filter((p) => p.a <= a && b <= p.b);
        if (!live.length) { next.push({ ...s, first: a, last: b, uid: k ? uidNext++ : s.uid }); return; }
        let rest = s.polys;
        const pieces = [];
        for (const p of live) {
          if (!boxHit(p.box, s.box || (s.box = boxOf(s.polys)))) continue;
          const inside = tryClip(clip.intersection, rest, p.polys);
          if (!inside || !inside.length) continue;
          const left = tryClip(clip.difference, rest, p.polys);
          if (!left) continue;
          pieces.push({ p, polys: rewind(inside) });
          rest = rewind(left);
        }
        const keep = [];
        for (const q of rest) {
          if (bigPiece(q)) { keep.push(q); continue; }
          const qc = cellsOf([q]);
          let best = null, hit = 0;
          for (const pc of pieces) {
            if (!pc.near) pc.near = dilate(cellsOf(pc.polys));
            let n = 0;
            for (const i of qc) if (pc.near.has(i)) n++;
            if (!qc.size && pc.near.has(cellAt(q[0][0]))) n = 1;
            if (n > hit) { hit = n; best = pc; }
          }
          if (best) { best.polys = unionSafe(best.polys, [[q]]); joinedBits++; } else keep.push(q);
        }
        for (const pc of pieces) {
          const polys = pc.polys.filter((q) => polyKm2(q) >= OWN_KM2);
          if (!polys.length) continue;
          next.push(withBox({ ...s, name: pc.p.name, wiki: pc.p.wiki, ruler: "", part: P.name, status: 0, cap: null, first: a, last: b, polys, geoHash: undefined, cells: undefined }));
          made++;
        }
        if (keep.length) { next.push(withBox({ ...s, first: a, last: b, polys: keep, geoHash: undefined, cells: undefined })); rests++; }
      });
    }
    dated = next;
  }
  console.log("provinces: " + made + " spans of provinces, " + rests + " remainders, " + joinedBits + " slivers joined to the province beside them");
}
dated = resolveOverlaps(dated, "from " + DATED_FROM + " to " + DATED_TO + ", after the groups and provinces, overlaps under " + OVERLAP_KM2 + " km²", true);
const reimposeSH = (list) => {
  if (!shPlan) return list;
  const box = boxOf(shPlan.region), edits = [];
  const zone = unionSafe(shPlan.region, [rewind([[[[SH_NORTH[0], SH_NORTH[1]], [SH_NORTH[2], SH_NORTH[1]], [SH_NORTH[2], SH_NORTH[3]], [SH_NORTH[0], SH_NORTH[3]], [SH_NORTH[0], SH_NORTH[1]]]]])]);
  for (const s of list) {
    if (s.people || SH_MINUS.includes(s.name) || s.last < SH_JOINT[0] || s.first > SH_PRUSSIAN[1] || !boxHit(s.box || (s.box = boxOf(s.polys)), box)) continue;
    const first = Math.max(s.first, SH_JOINT[0]), last = Math.min(s.last, SH_PRUSSIAN[1]);
    if (s.src === "redraw" && s.name === "Schleswig-Holstein") { edits.push({ base: s, first, last, polys: shPlan.joint, add: true }); continue; }
    if (s.shHolder) { edits.push({ base: s, first: Math.max(first, SH_PRUSSIAN[0]), last, polys: shPlan.late, add: true }); if (first < SH_PRUSSIAN[0]) edits.push({ base: s, first, last: SH_PRUSSIAN[0] - 1, polys: shPlan.joint, add: false }); continue; }
    edits.push({ base: s, first, last, polys: s.name === "Kingdom of Denmark" ? shPlan.region : zone, add: false });
  }
  const out = reshape(list, edits, false);
  console.log("schleswig-holstein: imposed again after the overlaps, " + edits.length + " edits");
  return out;
};
dated = reimposeSH(dated);
// The last word on names and rulers before 1886, after every stage above. From 1 January 1886 the builder names a state as CShapes
// does, so a state or colony that both sources draw took another name where they meet (the Republic of Peru became Peru overnight).
// LAST_NAME gives it the later name from the year it began, or from the year of the event that made it the state CShapes draws, so
// that the name changes when the state did: [name, new name, first year]. A span that crosses the first year is cut there. CARRY
// does the same from the other side, for a name that lasted beyond 1885. A renamed span keeps its Wikipedia title, and the name it
// had (name0), which the days of the changes (tools/dated-days.json) find it by.
const LAST_NAME = [
  ["Kingdom of Denmark", "Denmark", 1814], // the Treaty of Kiel (14 January 1814), which ended Denmark-Norway
  ["Swiss Confederation", "Switzerland", 1815], // the Federal Treaty of 7 August 1815, with Valais, Neuchâtel, and Geneva
  ["Kingdom of Belgium", "Belgium"], ["Kingdom of Bhutan", "Bhutan"], ["Kingdom of Tonga", "Tonga"],
  ["Republic of Peru", "Peru"], ["Republic of Colombia", "Colombia"], ["Republic of Chile", "Chile"], ["Republic of Ecuador", "Ecuador"],
  ["Oriental Republic of Uruguay", "Uruguay"], ["Republic of El Salvador", "El Salvador"], ["Republic of Nicaragua", "Nicaragua"],
  ["Republic of Costa Rica", "Costa Rica"], ["Republic of Liberia", "Liberia"],
  ["Republic of Haiti", "Haiti", 1859], // after the Second Empire of Haiti fell (15 January 1859)
  ["French Senegal", "Senegal"], ["British Gold Coast", "Gold Coast"], ["Colony of Natal", "Natal"], ["Colony of Fiji", "Fiji"],
  ["Belize", "British Honduras", 1862], // the settlement was declared the colony of British Honduras in 1862
  ["British Cape Colony", "Cape Colony"],
  // The tables' Portuguese colonies, which CShapes names Angola and Mozambique from 1886 (the partition of Africa, 17 December 2026),
  // and France's Gabon, which it names Gabon.
  ["Portuguese Angola", "Angola"], ["Portuguese Mozambique", "Mozambique"], ["French Gabon", "Gabon"], ["German South West Africa", "South West Africa"],
  // And the Guinea coast's and the Bight of Benin's: Germany's protectorate in Togo, and the Colony of Lagos.
  ["Togoland", "German Togoland"], ["Lagos Colony", "Lagos"],
  // Tripolitania, an Ottoman province under direct rule from 1835, which Cliopatria draws as a state of its own from 1840 and CShapes
  // as part of the Empire: a fourth item is the Wikipedia title of a span that joins another state (it loses its capital too).
  ["Ottoman Tripolitania", "Ottoman Empire", null, "Ottoman Empire"]
];
// A ruler the stages above left out, for a span of the name with none that lies within the years: [name, first year, last year,
// ruler, status]. The Faroes stayed Danish at Kiel (the small territories' table says so, but found no Denmark at Copenhagen from
// 1814); the others are colonies from 1886 in CShapes, or in BACKDATE or CS_DEPENDENT, whose land a source drew without its ruler.
const LAST_RULER = [
  ["Faroe Islands", 1814, 1885, "Denmark", 5], ["Canada", 1867, 1885, "United Kingdom", 5], ["Lagos", 1862, 1885, "United Kingdom", 1],
  // The Kingdom of Ireland, a dependency of England in the table to 1647 and of Great Britain in 1800, which Cliopatria draws from
  // 1709 with no ruler: it had its own parliament, but the Crown's ministers in London named its government, and the British
  // Parliament claimed the right to legislate for it by the Declaratory Act of 1719, repealed in 1782.
  ["Kingdom of Ireland", 1707, 1800, "Kingdom of Great Britain", 5],
  ["Spanish Guinea", 1875, 1885, "Kingdom of Spain", 1], ["Gabon", 1871, 1885, "French Third Republic", 1]
];
// Land that CShapes draws from 1886 as a territory of its own, which the sources before 1886 draw as part of its ruler: the whole
// pieces (islands, or a mainland apart) of the holder's own spans within the years whose centres lie in the boxes become a
// dependency of that name: [holder, first year, last year, boxes, name, Wikipedia title, status]. Iceland and the Faroes from
// Kiel, Alaska from its purchase (1867). The status is a dependency's (5) unless given.
const LAST_PART = [
  // Ireland from the Restoration to 1708, which Cliopatria draws as plain land of England, then of Great Britain: the kingdom it is
  // before 1648 and from 1709 (LAST_RULER).
  ["Kingdom of England", 1660, 1706, [[-11, 51.2, -5.3, 55.5]], "Kingdom of Ireland", "Kingdom of Ireland"],
  ["Kingdom of Great Britain", 1707, 1708, [[-11, 51.2, -5.3, 55.5]], "Kingdom of Ireland", "Kingdom of Ireland"],
  ["Denmark", 1814, 1885, [[-25, 63, -13, 67]], "Iceland", "Iceland"],
  ["Denmark", 1814, 1885, [[-8, 61.2, -6, 62.5]], "Faroe Islands", "Faroe Islands"],
  ["United States", 1867, 1885, [[-180, 50, -129, 72], [170, 50, 180, 56]], "Alaska", "Department of Alaska"],
  // Malta and Cyprus, which changed their look on 1 January 1886 (16 December 2026): the sources draw both as plain land of the
  // United Kingdom, and CShapes Malta as a colony from 1886 and Cyprus as Ottoman until Britain annexed it. Malta is Britain's
  // from the surrender of the French garrison (5 September 1800; a protectorate until the Treaty of Paris of 30 May 1814 made
  // it a possession, drawn as the colony throughout, since a span can't change its status part-way). Cyprus stayed the
  // Sultan's by the Cyprus Convention (4 June 1878), "occupied and administered by England": occupied land (4) under the
  // United Kingdom, as Bosnia and Herzegovina is under Austria-Hungary, from 1880, the year the sources first draw it British,
  // and from 1886 to the annexation of 5 November 1914 (CS_EARLIER).
  ["Kingdom of Great Britain", 1800, 1800, [[14.1, 35.7, 14.7, 36.15]], "Malta", "Malta Protectorate", 1],
  ["United Kingdom", 1801, 1885, [[14.1, 35.7, 14.7, 36.15]], "Malta", "Crown Colony of Malta", 1],
  ["United Kingdom", 1878, 1885, [[32.0, 34.4, 34.8, 35.8]], "Cyprus", "British Cyprus", 4]
];
const lastWord = (list) => {
  const names = new Map(LAST_NAME.map(([a, b, y, w]) => [a, [b, y ?? -Infinity, w]]));
  const to = (n, y) => { const r = n ? names.get(n) : null; return r && y >= r[1] ? r[0] : n; };
  let renamed = 0, cut = 0, ruled = 0, parted = 0;
  let out = [];
  for (const s0 of list) {
    const cuts = [...new Set([s0.name, s0.ruler, s0.part, s0.claimant, ...(s0.claims || [])].map((n) => (n && names.has(n) ? names.get(n)[1] : null)).filter((y) => y !== null && y > s0.first && y <= s0.last))].sort((a, b) => a - b);
    const bounds = [s0.first, ...cuts];
    cut += cuts.length;
    bounds.forEach((a, k) => {
      let s = cuts.length ? { ...s0, first: a, last: k + 1 < bounds.length ? bounds[k + 1] - 1 : s0.last, uid: k ? uidNext++ : s0.uid } : s0;
      const name = to(s.name, a), ruler = to(s.ruler, a), part = to(s.part, a), claims = s.claims ? s.claims.map((n) => to(n, a)) : s.claims, claimant = to(s.claimant, a);
      if (name !== s.name || ruler !== s.ruler || part !== s.part || claimant !== s.claimant || (claims && claims.some((n, i) => n !== s.claims[i]))) {
        const joins = names.has(s.name) && name !== s.name ? names.get(s.name)[2] : null;
        s = { ...s, name, ruler, part, claims, ...(claimant ? { claimant } : {}), name0: s.name0 || s.name, wiki: joins || s.wiki || s.name, ...(joins ? { cap: null } : {}) };
        renamed++;
      }
      out.push(s);
    });
  }
  for (const [name, y0, y1, ruler, status] of LAST_RULER) out = out.map((s) => {
    if (s.name !== name || s.ruler || s.people || s.claims || s.first < y0 || s.last > y1) return s;
    ruled++;
    return { ...s, ruler, status };
  });
  const centre = (poly) => { const b = boxOf([poly]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const within = (c, b) => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];
  const res = [];
  for (const s of out) {
    const rules = s.ruler || s.people || s.claims || !s.polys ? [] : LAST_PART.filter(([holder, y0, y1]) => s.name === holder && s.first >= y0 && s.last <= y1);
    let rest = s.polys;
    for (const [, , , boxes, name, wiki, st] of rules) {
      const take = rest.filter((poly) => boxes.some((b) => within(centre(poly), b)));
      if (!take.length) continue;
      rest = rest.filter((poly) => !take.includes(poly));
      res.push(withBox({ ...s, name, ruler: s.name, part: "", status: st ?? 5, wiki, cap: null, polys: take, name0: s.name0 || s.name, geoHash: undefined }));
      parted++;
    }
    if (rest === s.polys) res.push(s);
    else if (rest.length) res.push({ ...s, polys: rest, box: boxOf(rest), cells: cellsOf(rest), geoHash: undefined });
  }
  console.log("last word before 1886: " + renamed + " spans renamed, " + cut + " cuts where a name changed, " + ruled + " spans given their ruler, " + parted + " territories parted from their rulers' spans");
  return res;
};
// The shapes, names, and rulers of 1 January 1886 in the build before this one (as BACKDATE reads them): each row of that day, with
// its Wikipedia title of 1886. The shapes of 1886 don't depend on the years before, so reading them a build late changes nothing.
const prev1886 = (() => {
  let memo;
  return () => {
    if (memo !== undefined) return memo;
    const mPath = resolve(prevOut, "modern.json"), hPath = resolve(prevOut, "modern-hi.json"), ePath = resolve(prevOut, "eras.json");
    if (!existsSync(mPath) || !existsSync(hPath) || !existsSync(ePath)) return (memo = null);
    const m = JSON.parse(readFileSync(mPath, "utf8")), hi = JSON.parse(readFileSync(hPath, "utf8")).hi, eras = JSON.parse(readFileSync(ePath, "utf8")), pol = eras.polities;
    // A row of CShapes' own (its source key "cs|…"), as against one the builder carried or filled.
    const csRow = (i) => !!(m.src && eras.srcKeys && String(eras.srcKeys[m.src[i]] || "").startsWith("cs|"));
    const geoms = client.feature(hi, hi.objects.p).features;
    const wikiOf = (id) => { const w = pol[id][3]; if (!Array.isArray(w)) return w || pol[id][0]; let t = w[0][1]; for (const [y, x] of w) if (y <= 1886) t = x; return t; };
    memo = [];
    m.rows.forEach((r, i) => {
      if (!(r[2] <= 0 && (r[3] >= 0 || r[3] === -1)) || r[4] === 6 || !geoms[i].geometry) return;
      const polys = rewind(polysOf(geoms[i].geometry)), ruled = r[4] && r[1] >= 0;
      if (polys.length) memo.push({ name: pol[r[0]][0], ruler: ruled ? pol[r[1]][0] : "", status: ruled ? r[4] : 0, cap: r[5] ? r[5].slice(0, 3) : null, soft: r[8] === 1, people: r[9] ? 1 : 0, cs: csRow(i), label: !!r[6], wiki: wikiOf(r[0]), polys, box: boxOf(polys) });
    });
    return memo;
  };
})();
// The points of the borders of 1 January 1886 in Europe, in the build before this one, on the grid of the dated files' detailed
// lines (HI_Q): every point of a line that two rows of that day with different names share (not disputed land), inside
// SEAM_EUROPE. The step that closes the seam of 1886 gives the spans to 1885 these very lines, but the dated files are
// simplified to HI_KM and the file from 1886 to CS_HI_KM, so each border still moved by up to half a kilometre that night, most
// on the rivers (1,650 km² of strips in all, measured on the build of 18 December 2026). topoFor keeps these points in the
// files from 1648, so both sides of the seam draw a shared border through the same points (the two grids differ, by up to
// 65 m). null when there is no earlier build, or the step did not run.
const seamPins = (() => {
  let memo;
  return () => {
    if (memo !== undefined) return memo;
    const mPath = resolve(out, "modern.json"), hPath = resolve(out, "modern-hi.json");
    if (!seamRan || !existsSync(mPath) || !existsSync(hPath)) return (memo = null);
    const m = JSON.parse(readFileSync(mPath, "utf8")), hi = JSON.parse(readFileSync(hPath, "utf8")).hi;
    const users = new Map();
    const walk = (a, id) => { if (typeof a === "number") { const k = a < 0 ? ~a : a; let u = users.get(k); if (!u) users.set(k, (u = new Set())); u.add(id); } else if (a) a.forEach((x) => walk(x, id)); };
    m.rows.forEach((r, i) => { const g = hi.objects.p.geometries[i]; if (r[2] <= 0 && (r[3] >= 0 || r[3] === -1) && r[4] !== 6 && g && g.arcs) walk(g.arcs, r[0]); });
    const t = hi.transform, kx = (WORLD_BOX[2] - WORLD_BOX[0]) / (HI_Q - 1), ky = (WORLD_BOX[3] - WORLD_BOX[1]) / (HI_Q - 1);
    memo = new Set();
    let arcs = 0, points = 0;
    for (const [k, u] of users) {
      if (u.size < 2) continue;
      let x = 0, y = 0, any = false;
      for (const p of hi.arcs[k]) {
        x += p[0]; y += p[1];
        const lon = x * t.scale[0] + t.translate[0], lat = y * t.scale[1] + t.translate[1];
        if (lon < SEAM_EUROPE[0] || lon > SEAM_EUROPE[2] || lat < SEAM_EUROPE[1] || lat > SEAM_EUROPE[3]) continue;
        // As the span's own points reach the grid: rounded to a millionth of a degree by the step, then to the grid.
        memo.add(Math.round((Math.round(lon * 1e6) / 1e6 - WORLD_BOX[0]) / kx) * 4194304 + Math.round((Math.round(lat * 1e6) / 1e6 - WORLD_BOX[1]) / ky));
        any = true; points++;
      }
      if (any) arcs++;
    }
    console.log("seam of 1886 in Europe: " + points + " points of " + arcs + " border lines of 1 January 1886 kept in the files from 1648 (" + memo.size + " on the detailed grid)");
    return memo;
  };
})();
const ringHas = (ring, x, y) => { let h = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) h = !h; } return h; };
const polyHas = (poly, pt) => ringHas(poly[0], pt[0], pt[1]) && !poly.slice(1).some((r) => ringHas(r, pt[0], pt[1]));
// A point inside a polygon: the middle of its widest stretch along the parallel halfway up it.
const innerPoint = (poly) => {
  let y0 = Infinity, y1 = -Infinity;
  for (const q of poly[0]) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  const y = (y0 + y1) / 2 + 1e-7, xs = [];
  for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
  xs.sort((p, q) => p - q);
  let best = null, w = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; best = (xs[i] + xs[i + 1]) / 2; }
  return best === null ? null : [best, y];
};
// The sources before 1886 draw many colonies under an umbrella ("British Colonial Empire", "Spanish Empire", "French Indochina" for
// New Caledonia) or as plain land of the home country (Portugal's Angola), and CShapes names each from 1886. A whole piece of a
// holder's span, in any year, whose inner point lies in the territory's shape of 1 January 1886 (prev1886) takes the territory's
// name, with the holder's ruler (or the holder) as its ruler and the status it has in 1886: [territory, holders]. A holder is named
// as LAST_NAME leaves it.
const LAST_PIECE = [
  ["Cuba", ["Spanish Empire"]], ["Puerto Rico", ["Spanish Empire"]],
  ["Angola", ["Kingdom of Portugal"]], ["Mozambique", ["Kingdom of Portugal"]], ["Portuguese Guinea", ["Kingdom of Portugal"]], ["Cape Verde", ["Kingdom of Portugal"]],
  ["East Timor", ["Portuguese Colonies"]], ["Portuguese India", ["Portuguese Colonies"]],
  ["Papua", ["British Colonial Empire"]], ["British Guiana", ["British Colonial Empire"]], ["Perak", ["British Colonial Empire"]], ["Unfederated Malay States", ["British Colonial Empire"]],
  ["Falkland Islands", ["British Colonial Empire"]], ["South Georgia", ["British Colonial Empire"]], ["New Zealand", ["British Colonial Empire"]], ["Mauritius", ["British Colonial Empire"]],
  ["Jamaica", ["British Colonial Empire"]], ["Trinidad and Tobago", ["British Colonial Empire"]], ["Dominica", ["British Colonial Empire"]], ["Barbados", ["British Colonial Empire"]],
  ["Bahamas", ["British Colonial Empire", "British North America", "United Kingdom"]], ["Newfoundland", ["British North America"]], ["Aden Protectorate", ["United Kingdom"]],
  ["Sierra Leone", ["Cape Colony"]],
  ["Vietnam", ["French Indochina"]], ["New Caledonia and Dependencies", ["French Indochina"]], ["Réunion", ["French Indochina"]],
  ["Gabon", ["French Africa"]], ["Senegal", ["French Africa"]], ["French Congo", ["French Africa"]],
  ["German Solomon Islands", ["German Empire", "German New Guinea"]], ["German New Guinea", ["German Empire"]]
];
const lastPieces = (list) => {
  const rows = prev1886();
  if (!rows) { console.log("pieces before 1886: no earlier build of 1886 to read, left out"); return list; }
  const byHolder = new Map();
  for (const [target, holders] of LAST_PIECE) {
    const shapes = rows.filter((r) => r.name === target);
    if (!shapes.length) { console.warn("LAST_PIECE: no " + target + " on 1 January 1886"); continue; }
    const rule = { target, shapes, status: shapes[0].status || 5, wiki: shapes[0].wiki, cap: (shapes.find((r) => r.cap) || {}).cap || null };
    for (const h of holders) { if (!byHolder.has(h)) byHolder.set(h, []); byHolder.get(h).push(rule); }
  }
  const inShape = (rule, pt) => rule.shapes.some((r) => pt[0] >= r.box[0] && pt[0] <= r.box[2] && pt[1] >= r.box[1] && pt[1] <= r.box[3] && r.polys.some((poly) => polyHas(poly, pt)));
  const res = [], tally = new Map();
  for (const s of list) {
    const rules = s.people || s.claims || !s.polys ? null : byHolder.get(s.name);
    if (!rules) { res.push(s); continue; }
    const took = new Map(), rest = [];
    for (const poly of s.polys) {
      const pt = innerPoint(poly), rule = pt ? rules.find((r) => inShape(r, pt)) : null;
      if (!rule) { rest.push(poly); continue; }
      if (!took.has(rule)) took.set(rule, []);
      took.get(rule).push(poly);
    }
    if (!took.size) { res.push(s); continue; }
    for (const [rule, polys] of took) {
      res.push(withBox({ ...s, name: rule.target, ruler: s.ruler || s.name, part: "", status: rule.status, wiki: rule.wiki, cap: s.first >= 1870 && !s.noLabel ? rule.cap : null, polys, name0: s.name0 || s.name, geoHash: undefined }));
      const t = tally.get(rule.target) || [0, Infinity];
      tally.set(rule.target, [t[0] + 1, Math.min(t[1], s.first)]);
    }
    if (rest.length) res.push({ ...s, polys: rest, box: boxOf(rest), cells: cellsOf(rest), geoHash: undefined });
  }
  console.log("pieces before 1886: " + [...tally.values()].reduce((t, x) => t + x[0], 0) + " spans named for the territory of 1886 they lie in: " + [...tally].map(([n, [k, y]]) => n + " " + k + " from " + y).join(", "));
  return res;
};
// Africa from the Berlin Conference. Cliopatria draws who held the land, with one more wave of claims in 1885 (its last year here),
// and CShapes the colonies as claimed, so Africa changed twice with nothing happening: on 1 January 1885 and on 1 January 1886,
// and Portugal's Angola of 1885 was larger than either neighbour's year. Inside AFRICA (a ring through open sea, the Suez Canal, and
// the Gulf of Suez, with Madagascar and the islands close inshore; the Canaries, Madeira, Cape Verde, Socotra, and the Mascarenes
// outside) the year 1885 is drawn as 1 January 1886 is (prev1886): every span's land inside the ring is cut away for 1885, and each
// row of 1886 gives a span of 1885 for its land inside. The spans that end with 1884 inside the ring, and the new ones, also answer
// to the name BERLIN_1885, which tools/dated-days.json dates to the Conference's General Act (26 February 1885), unless a later entry
// there names them: so Africa changes once, on that day or on the day of a state's own event.
const AFRICA = [[-5.95, 35.93], [-5.3, 35.97], [-2.0, 36.1], [2.0, 37.6], [8.5, 37.9], [11.3, 37.6], [11.55, 36.4], [12.2, 35.2], [12.5, 34.0], [19.0, 33.6], [24.0, 33.4], [30.0, 32.2],
  [32.2, 31.7], [32.31, 31.27], [32.33, 30.6], [32.56, 29.95], [32.75, 29.4], [33.2, 28.6], [33.75, 27.75], [34.3, 27.2], [35.5, 26.0], [37.0, 23.5], [38.5, 20.5], [40.0, 18.0], [41.0, 16.4],
  [42.2, 14.3], [42.35, 13.6], [43.0, 12.9], [43.36, 12.56], [45.0, 11.9], [48.0, 12.4], [51.7, 12.3], [51.8, 10.5], [52.0, 5.0], [51.5, -5.0], [51.5, -26.0], [45.0, -30.0], [33.0, -36.0],
  [16.0, -36.0], [10.0, -25.0], [4.0, -5.0], [4.0, 2.5], [0.0, 3.0], [-9.0, 3.0], [-14.0, 7.0], [-17.8, 11.0], [-18.2, 15.0], [-18.0, 20.5], [-17.6, 22.0], [-16.5, 23.5], [-15.2, 26.0], [-14.0, 27.0],
  [-13.35, 27.9], [-13.0, 28.6], [-12.5, 29.5], [-11.5, 31.5], [-10.5, 34.0], [-7.0, 35.6], [-5.95, 35.93]];
const BERLIN_1885 = "Africa at the Berlin Conference";
// Africa's own states and peoples, which go on after the Berlin Conference on the land no colony or state of CShapes holds (africa1885
// for 1885, AFRICA_CARRY_TO from 1886): every span but a colony or a protectorate of another state, a claim, and a small territory,
// and in 1885 a state CShapes draws itself (africa1885's csNames). From 1886 the land of a state that CShapes draws itself (`names`: CShapes' lineages) joins CShapes' spans of it, unless
// CARRY_STATES names it: CShapes' Ottoman Empire holds only Tripolitania's coast, so the Empire's Fezzan and its desert, as the
// sources draw them before 1885, go on beside it.
const CARRY_STATES = new Set(["Ottoman Empire"]);
const AFRICA_CARRY_TO = "1914-12-31", BERLIN_DAY = "1885-02-26", NO_NAMES = { has: () => false };
const africaCarries = (s, names) => !s.claims && !s.small && !(s.ruler && (s.status === 1 || s.status === 2)) && (!names.has(s.name) || CARRY_STATES.has(s.name));
const africa1885 = (list) => {
  const rows = prev1886();
  if (!rows) { console.log("africa 1885: no earlier build of 1886 to read, left out"); return list; }
  const mask = [[AFRICA]], mbox = boxOf(mask), has = (q) => ringHas(AFRICA, q[0], q[1]);
  // Of a shape's pieces: those wholly inside the ring, those wholly outside, and the parts of those that cross it.
  const split = (polys) => {
    const inside = [], outside = [];
    let failed = 0;
    for (const poly of polys) {
      if (!boxHit(boxOf([poly]), mbox)) { outside.push(poly); continue; }
      let n = 0;
      for (const q of poly[0]) if (has(q)) n++;
      if (n === 0) { outside.push(poly); continue; }
      if (n === poly[0].length) { inside.push(poly); continue; }
      const a = tryClip(clip.intersection, [poly], mask), b = tryClip(clip.difference, [poly], mask);
      if (!a || !b) { failed++; (2 * n >= poly[0].length ? inside : outside).push(poly); continue; }
      inside.push(...rewind(a).filter((q) => polyKm2(q) >= 0.5));
      outside.push(...rewind(b).filter((q) => polyKm2(q) >= 0.5));
    }
    // The partition's land (PART.mask) is not the Berlin step's: what lies on it stays with the span as its land outside the ring,
    // so the tables' spans there go on through 1885 as the tables draw them (tools/africa-partition.mjs).
    if (!PART.mask.length || !inside.length || !boxHit(boxOf(inside), PART.box)) return { inside, outside, failed, parted: 0 };
    const kept = [];
    let parted = 0;
    for (const q of inside) {
      if (!boxHit(boxOf([q]), PART.box)) { kept.push(q); continue; }
      const a = tryClip(clip.difference, [q], PART.mask), b = tryClip(clip.intersection, [q], PART.mask);
      if (!a || !b) { failed++; kept.push(q); continue; }
      kept.push(...rewind(a).filter((x) => polyKm2(x) >= 0.5));
      const on = rewind(b).filter((x) => polyKm2(x) >= 0.5);
      outside.push(...on);
      parted += on.length;
    }
    return { inside: kept, outside, failed, parted };
  };
  const res = [], csNames = new Set(rows.filter((r) => r.cs).map((r) => r.name));
  let cut = 0, gone = 0, failed = 0, ended = 0, kept = 0;
  // The rows of 1886 inside the ring, cut first, so that the states and peoples of 1884 keep the land they leave blank (below).
  const rowIn = [];
  for (const r of rows) {
    if (!boxHit(r.box, mbox)) continue;
    const sp = split(r.polys);
    failed += sp.failed;
    // A row cut by the partition's land loses the strips the cut parts from it too (offPartition): left to it, each would be a
    // sliver of the colony between a zone of the partition and the land beyond.
    const inside = sp.parted ? offPartition(sp.inside) : sp.inside;
    if (inside.length) rowIn.push({ r, inside, box: boxOf(inside) });
  }
  for (const s of list) {
    if (s.last < 1885 || !s.polys || !boxHit(s.box || boxOf(s.polys), mbox)) { res.push(s); continue; }
    const sp = split(s.polys);
    failed += sp.failed;
    if (!sp.inside.length) { res.push(s); continue; }
    if (s.first < 1885) res.push({ ...s, last: 1884 });
    // Africa's own states and peoples (africaCarries) keep, for 1885, their land that no row of 1886 holds (Noah, 6 December 2026:
    // "please do a review of all of africa from 1885 to 1910, ensuring that there is continuity and no overlapping as the transition to
    // colonization completes"). Before, the whole of 1885 was drawn as 1886 is, so the Tuareg, Bornu, Wadai, Lunda, the Somali, the
    // Oromo, Ottoman Libya's interior, and the rest went blank at the Berlin Conference, and stayed blank until a colony's shape reached
    // them, some fifteen years on. Such a span goes on from the Conference's day (BERLIN_1885) with that land and its land outside.
    let rest = [];
    // Not a state CShapes draws itself (csNames: its rows of 1886 that are CShapes' own). A state with a row the builder carried keeps
    // the rest too: from the second build on the rows of 1886 hold what the first carried, and a state left only that row lost the
    // rest of its land of 1884 (Bornu's north, the Shona, Bangwato, Lunda: build 14).
    if (africaCarries(s, csNames)) {
      const ib = boxOf(sp.inside), left = subtract(sp.inside, rowIn.filter((x) => boxHit(x.box, ib)).map((x) => x.inside));
      rest = keepRemnant(left, km2Of(sp.inside), 1, widthOf(sp.inside));
    }
    // The land kept goes on from the Conference's day as a span of its own (dayFrom): as a part of the state's span of 1885 it took
    // the day of that state's own last change of 1885 (the Ottoman Empire's: Bulgaria and Eastern Rumelia, 18 September), and
    // Libya went blank from February to September.
    if (rest.length) { res.push(withBox({ ...s, first: 1885, polys: rest, geoHash: undefined, also: [...(s.also || []), BERLIN_1885], dayFrom: [1885, dayOf(BERLIN_DAY)] })); kept++; }
    // A span with land on the partition's and land off it keeps the partition's from the Conference's day (its whole shape ends
    // the day before, as the spans that end with 1884 do, below), not from 1 January 1885.
    if (sp.outside.length) { res.push(withBox({ ...s, first: 1885, polys: sp.outside, geoHash: undefined, ...(sp.parted && s.first < 1885 ? { dayFrom: [1885, dayOf(BERLIN_DAY)], also: [...(s.also || []), BERLIN_1885] } : {}) })); cut++; } else if (!rest.length) gone++;
  }
  for (let i = 0; i < res.length; i++) {
    const s = res[i];
    if (s.last !== 1884 || !s.polys) continue;
    const b = s.box || boxOf(s.polys);
    if (has([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])) { res[i] = { ...s, also: [BERLIN_1885] }; ended++; }
  }
  let added = 0;
  for (const { r, inside } of rowIn) {
    res.push(withBox({ name: r.name, ruler: r.ruler, part: "", people: r.people || 0, b: r.soft ? 1 : 2, redrawn: !r.soft, status: r.status, first: 1885, last: 1885, polys: inside, wiki: r.wiki, cap: r.cap, noLabel: !r.label, src: "seam", also: [BERLIN_1885] }));
    added++;
  }
  console.log("africa 1885: " + added + " spans of 1885 from the rows of 1 January 1886 inside the ring, " + gone + " spans of 1885 replaced whole and " + cut + " cut to their land outside it (" + kept + " of them Africa's own, keeping their land the rows leave blank), " + ended + " spans that end with 1884 dated with them" + (failed ? ", " + failed + " pieces that could not be cut and went whole to the side most of their points lie on" : ""));
  return res;
};
// Eupen and Malmedy: the German Empire's land of 1885, in the table, inside CShapes' Belgium of 1886 (see the seam below). Taken
// before any step moves land there.
let EUPEN = null;
if (!NA_ONLY) {
  const topo = JSON.parse(readFileSync(cshapesPath, "utf8")), obj = Object.values(topo.objects)[0];
  const g0 = obj.geometries.find((x) => String(x.properties.gwcode) === "211" && x.properties.start === "1886-01-01");
  if (!g0) throw new Error("Eupen: no CShapes shape of Belgium of 1886");
  const be = rewind(polysOf(client.feature(topo, g0).geometry));
  const box = [5.7, 50.1, 6.5, 50.85], boxPoly = [[[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]], [box[0], box[1]]]];
  const german = dated.filter((s) => s.first <= 1885 && s.last >= 1885 && (s.name === "German Empire" || s.ruler === "German Empire") && s.polys && boxHit(s.box || boxOf(s.polys), box))
    .map((s) => tryClip(clip.intersection, s.polys, [boxPoly])).filter((x) => x && x.length);
  const g = german.length ? tryClip(clip.union, ...german) : null, eu = g ? tryClip(clip.intersection, be, g) : null;
  EUPEN = eu ? rewind(eu).filter((q) => polyKm2(q) >= 1) : null;
  if (!EUPEN || !EUPEN.length) throw new Error("Eupen: no German land of 1885 in CShapes' Belgium");
  console.log("Eupen and Malmedy: " + Math.round(EUPEN.reduce((t, q) => t + polyKm2(q), 0)) + " km² of the German Empire's land of 1885 in CShapes' Belgium");
}
// Three more places where CShapes 2.0 draws a border of 1886 in the wrong place and the table has it right, found when the seam
// of 1886 was closed across Europe (Noah, 16 December 2026: "the transition between 1885 and 1886 in europe has borders that
// are slightly changing all around. this needs to be rectified"). Each is the land that the table's state of 1885 holds inside
// CShapes' neighbour of 1886, in a box, in pieces of at least SEAM_KM2 that are SEAM_REAL_KM wide on average (so not the strips
// where the two only draw one line differently). CS_MOVE gives the land back in the rows from 1886, and the seam step leaves
// it alone before:
// - the Vosges and Briey: CShapes draws the line of the Treaty of Frankfurt (10 May 1871) west of the crest of the Vosges, with
//   Gérardmer and La Bresse in Germany, and west of the Moselle's new border, with Briey in Germany. Both stayed French: the
//   treaty's line follows the crest of the Vosges, and left the arrondissement of Briey to France.
// - Château-Salins and Dannemarie: the same line drawn too far east, with Château-Salins and Dannemarie in France. Both were
//   in the Reichsland Elsass-Lothringen from 1871 to 1918.
// - the Bay of Kotor: CShapes draws Kotor, Budva, and the coast between them in Montenegro. They were Austrian from the
//   Congress of Vienna (1815) to 1918; the Congress of Berlin (1878) gave Montenegro the coast from Bar to Ulcinj only.
const SEAM_KM2 = 40, SEAM_REAL_KM = 3, SEAM_WIDTH_KM = 4;
const SEAM_FIX = [
  { key: "the Vosges and Briey", holder: "French Third Republic", wrong: "255", wrongName: "German Empire", right: "220", until: "1919-06-27", box: [5.6, 47.6, 7.3, 49.6] },
  { key: "Château-Salins and Dannemarie", holder: "German Empire", wrong: "220", wrongName: "French Third Republic", right: "255", until: "1919-06-27", box: [6.2, 47.4, 7.3, 48.95] },
  { key: "the Bay of Kotor", holder: "Austria-Hungary", wrong: "341", wrongName: "Principality of Montenegro", right: "300", until: "1918-11-02", box: [18.3, 42.1, 19.1, 42.7] }
];
if (!NA_ONLY) {
  const topo = JSON.parse(readFileSync(cshapesPath, "utf8")), obj = Object.values(topo.objects)[0];
  for (const fix of SEAM_FIX) {
    const g0 = obj.geometries.find((x) => String(x.properties.gwcode) === fix.wrong && x.properties.start === "1886-01-01");
    if (!g0) { console.log("seam of 1886: no CShapes shape of " + fix.wrong + " for " + fix.key); continue; }
    const [x0, y0, x1, y1] = fix.box, boxPoly = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
    const mine = dated.filter((s) => s.first <= 1885 && s.last >= 1885 && s.name === fix.holder && s.polys && boxHit(s.box || boxOf(s.polys), fix.box))
      .map((s) => tryClip(clip.intersection, s.polys, [boxPoly])).filter((x) => x && x.length);
    const g = mine.length ? tryClip(clip.union, ...mine) : null, both = g ? tryClip(clip.intersection, rewind(polysOf(client.feature(topo, g0).geometry)), g) : null;
    fix.shape = both ? rewind(both).filter((q) => { const km2 = polyKm2(q), per = q.reduce((t, r) => t + ringKm(r), 0); return km2 >= SEAM_KM2 && per > 0 && (2 * km2) / per >= SEAM_REAL_KM; }) : [];
    console.log("seam of 1886, " + fix.key + ": " + fix.shape.length + " pieces, " + Math.round(fix.shape.reduce((t, q) => t + polyKm2(q), 0)) + " km² of " + fix.holder + "'s land of 1885 in CShapes' " + fix.wrongName +
      " (" + fix.shape.map((q) => Math.round(polyKm2(q)) + " km² at " + boxOf([q]).map((v) => v.toFixed(2)).join(",")).join("; ") + ")");
  }
}
// Two errors of CShapes 2.0 from 1886 to the end of the First World War, mended here and in CS_MOVE: it draws Memel and the land
// north of the Neman (the Memel Territory, Prussian from the Treaty of Melno of 1422 to the Treaty of Versailles) in Russia, and
// the land north of the Sava and the Danube at Belgrade (Zemun, Pančevo, and Kovin, Habsburg from the Treaty of Belgrade of 1739
// to 1918) in Serbia. MEMEL is historical-basemaps' German Empire of 1900 north of the Neman, inside CShapes' Russia of 1886;
// NORTH_BANK is CShapes' Serbia of 1886 north of Natural Earth's lines of the Sava and the Danube.
let MEMEL = null, NORTH_BANK = null;
if (!NA_ONLY) {
  const topo = JSON.parse(readFileSync(cshapesPath, "utf8")), obj = Object.values(topo.objects)[0];
  const at1886 = (gw) => { const g = obj.geometries.find((x) => String(x.properties.gwcode) === gw && x.properties.start === "1886-01-01"); if (!g) throw new Error("CShapes: no shape of " + gw + " of 1886"); return rewind(polysOf(client.feature(topo, g).geometry)); };
  const boxPoly = (b) => [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]];
  const hb = JSON.parse(readFileSync(resolve(source, "world_1900.geojson"), "utf8")).features.filter((f) => f.properties.NAME === "Germany" && f.geometry);
  if (!hb.length) throw new Error("Memel: no Germany in historical-basemaps' world of 1900");
  const de = tryClip(clip.union, ...hb.map((f) => rewind(polysOf(f.geometry))));
  const m = de && tryClip(clip.intersection, de, [boxPoly([20.9, 55.0, 22.6, 56.4])], at1886("365"));
  MEMEL = m ? rewind(m).filter((q) => polyKm2(q) >= 1) : null;
  if (!MEMEL || !MEMEL.length) throw new Error("Memel: no land of the German Empire of 1900 in CShapes' Russia");
  const rivers = JSON.parse(readFileSync(resolve(dirname(nePath), "ne_10m_rivers_lake_centerlines.geojson"), "utf8")).features;
  const line = (name) => { const f = rivers.find((x) => x.properties.name === name); if (!f) throw new Error("Belgrade: no " + name + " in Natural Earth's rivers"); const g = f.geometry; return g.type === "LineString" ? g.coordinates : g.coordinates.reduce((a, l) => (l.length > a.length ? l : a)); };
  const sava = line("Sava"), danube = line("Danube"), W0 = 19.5, E0 = 21.6, TOP = 46;
  const tail = sava.slice(sava.findIndex((p, i) => sava.slice(i).every((q) => q[0] >= W0)));
  const end = tail[tail.length - 1], j = danube.reduce((b, p, i) => ((p[0] - end[0]) ** 2 + (p[1] - end[1]) ** 2 < (danube[b][0] - end[0]) ** 2 + (danube[b][1] - end[1]) ** 2 ? i : b), 0);
  const down = []; for (let i = j; i < danube.length && danube[i][0] <= E0; i++) down.push(danube[i]);
  const ring = [[tail[0][0], TOP], ...tail, ...down, [down[down.length - 1][0], TOP], [tail[0][0], TOP]];
  const nb = tryClip(clip.intersection, at1886("340"), rewind([[ring]]));
  NORTH_BANK = nb ? rewind(nb).filter((q) => polyKm2(q) >= 1) : null;
  if (!NORTH_BANK || !NORTH_BANK.length) throw new Error("Belgrade: no land of CShapes' Serbia north of the Sava and the Danube");
  console.log("Memel: " + Math.round(MEMEL.reduce((t, q) => t + polyKm2(q), 0)) + " km² of the German Empire of 1900 in CShapes' Russia; Belgrade: " + Math.round(NORTH_BANK.reduce((t, q) => t + polyKm2(q), 0)) + " km² of CShapes' Serbia north of the Sava and the Danube");
}
// The borders between Europe's states from 1816 to 1885, where CShapes-Europe and the map disagree (tools/cshapes-europe.mjs).
// The dataset is read from cshapes-europe/CShapes-Europe.geojson in the working folder. A span whose land it changed keeps its
// own source for its name and dates, and is credited to the dataset for its borders (bsrc "cse").
if (!NA_ONLY) {
  const csePath = resolve("cshapes-europe/CShapes-Europe.geojson");
  if (!existsSync(csePath)) console.log("cshapes-europe: no " + csePath + ", so Europe from 1816 to 1885 keeps its own borders");
  else dated = europeFromCShapes(dated, JSON.parse(readFileSync(csePath, "utf8")).features, { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log })
    .map((s) => (s.cse && !s.bsrc ? { ...s, bsrc: s.cse, nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
}
// The Low Countries at the seam of 1 January 1886. Their borders did not move from the Treaty of London (1839) to the First World
// War, but the table drew them on today's units and the map from 1886 on CShapes 2.0's lines, so Givet was Belgian and Kerkrade
// German until 1886. From 1840 to 1885 the same step moves land between Belgium, the Netherlands, Luxembourg, and their neighbours
// to CShapes' shapes of 1 January 1886, piece by piece down to half a square kilometre (bsrc "csl"). CShapes draws Belgium with
// Eupen and Malmedy, Germany's until the Treaty of Versailles came into force on 10 January 1920; the table has them German, so
// the land Belgium's shape takes from the German Empire's spans of 1885 (EUPEN) is left out of it here, and given back to
// Germany from 1886 (CS_MOVE).
if (!NA_ONLY) {
  const topo = JSON.parse(readFileSync(cshapesPath, "utf8")), obj = Object.values(topo.objects)[0];
  const first = (gw) => { const g = obj.geometries.find((x) => String(x.properties.gwcode) === gw && x.properties.start === "1886-01-01"); if (!g) throw new Error("seam of 1886: no CShapes shape of " + gw); return rewind(polysOf(client.feature(topo, g).geometry)); };
  const be = first("211");
  const beLess = rewind(tryClip(clip.difference, be, EUPEN));
  const feats = [["210", "Netherlands", first("210")], ["211", "Belgium", beLess], ["212", "Luxembourg", first("212")], ["220", "France", first("220")], ["255", "Germany", first("255")]]
    .map(([gw, name, polys]) => ({ properties: { Id: +gw, Holder: +gw, Name: name, From: 1840, To: 1885, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: polys } }));
  const low = new Set([210, 211, 212]);
  // From the Congress of Vienna to the Treaty of London (1816 to 1839) the three are drawn as one, the United Kingdom of the
  // Netherlands, Belgium in revolt from 1830, and the Grand Duchy, whose lines with each other the treaty of 1839 drew: their
  // outer border, with France and Prussia, is the one of 1886 (Givet French, Eupen and Malmedy Prussian).
  const whole = rewind(tryClip(clip.union, first("210"), beLess, first("212")));
  dated = europeFromCShapes(dated, [["210", whole], ["220", first("220")], ["255", first("255")]].map(([gw, polys]) => ({ properties: { Id: +gw, Holder: +gw, Name: gw, From: 1816, To: 1839, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: polys } })),
    { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log }, {
      from: 1816, to: 1839, holder: { ...CSE_HOLDER, "Belgium": 210, "Kingdom of Belgium": 210, "Luxembourg": 210, "Duchy of Limburg": 210, "Limburg": 210, "United Kingdom of the Netherlands": 210 }, keep: new Set(), refuse: (a, b) => a !== 210 && b !== 210, stay: [],
      pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, tag: "csl", label: "seam of 1886 in the Low Countries, 1816 to 1839", debugBox: [4.6, 49.9, 5.1, 50.3]
    }).map((s) => (s.cse === "csl" && s.bsrc !== "csl" ? { ...s, bsrc: "csl", nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
  dated = europeFromCShapes(dated, feats, { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log }, {
    from: 1840, to: 1885, holder: { ...CSE_HOLDER, "Luxembourg": 212 }, keep: new Set(), refuse: (a, b) => !low.has(a) && !low.has(b), stay: [],
    pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, debugBox: [4.6, 49.9, 5.1, 50.3], tag: "csl", label: "seam of 1886 in the Low Countries (Eupen and Malmedy " + Math.round(EUPEN.reduce((t, q) => t + polyKm2(q), 0)) + " km²)"
  }).map((s) => (s.cse === "csl" && s.bsrc !== "csl" ? { ...s, bsrc: "csl", nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
  // The Grand Duchy of Finland, from the union of Old Finland (the government of Vyborg) with it on 1 January 1812, on the shape
  // the map gives it from 1886 (CS_EARLIER: CShapes' first Finland, less Petsamo). The table drew it on today's Finland, so
  // Vyborg, Sortavala, and Kexholm were Russia's until 1886.
  const fin0 = obj.geometries.filter((x) => String(x.properties.gwcode) === "375").sort((x, y) => (x.properties.start < y.properties.start ? -1 : 1));
  const fin1940 = fin0.find((x) => x.properties.start <= "1940-03-12" && "1940-03-12" <= x.properties.end);
  if (!fin0.length || !fin1940) throw new Error("seam of 1886: no CShapes Finland");
  const finFirst = rewind(polysOf(client.feature(topo, fin0[0]).geometry)), fBox = [[[27, 67.9], [34, 67.9], [34, 71], [27, 71], [27, 67.9]]];
  const fin = rewind(tryClip(clip.difference, finFirst, tryClip(clip.intersection, tryClip(clip.difference, finFirst, rewind(polysOf(client.feature(topo, fin1940).geometry))), [fBox])));
  const ru = rewind(tryClip(clip.difference, first("365"), fin));
  // CShapes leaves Vyborg Bay and the islands of Björkö out of both states as water, where the map's coast has land (Vyborg's
  // centre among it), so the land of the bay that CShapes gives to neither goes with Finland.
  const bay = rewind(tryClip(clip.difference, [[[[27.8, 60.3], [29.2, 60.3], [29.2, 60.95], [27.8, 60.95], [27.8, 60.3]]]], first("365")));
  fin.push(...bay);
  console.log("seam of 1886 in Finland: " + bay.length + " pieces of Vyborg Bay that CShapes gives to neither state, drawn with Finland");
  const finFeats = [["375", fin], ["365", ru], ["380", first("380")]].map(([gw, polys]) => ({ properties: { Id: +gw, Holder: +gw, Name: gw, From: 1812, To: 1885, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: polys } }));
  dated = europeFromCShapes(dated, finFeats, { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log }, {
    from: 1812, to: 1885, holder: { ...CSE_HOLDER, "Grand Duchy of Finland": 375, "Kingdom of Sweden": 380 }, own: new Set(["Grand Duchy of Finland"]), keep: new Set(),
    refuse: (a, b) => b !== 375, stay: [], islands: true, pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, debugBox: [28.4, 60.5, 29.0, 60.9], tag: "csl", label: "seam of 1886 in Finland"
  }).map((s) => (s.cse === "csl" && s.bsrc !== "csl" ? { ...s, bsrc: "csl", nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
  // Two borders the table draws on whole units that straddle them, on CShapes' line of 1886 as mended above: the border of
  // Prussia with Lithuania from the Treaty of Melno (1422) to 1920, which leaves Memel (Klaipėda) Prussian and Kretinga
  // Lithuanian, and the Habsburg border on the Sava and the Danube from the Treaty of Belgrade (1739) to 1918, which leaves
  // Zemun Austrian and Belgrade Ottoman, then Serbian. Each moves land only inside its box.
  const inBox = (b, R) => b[0] >= R[0] && b[1] >= R[1] && b[2] <= R[2] && b[3] <= R[3];
  for (const [label, from, to, sides, holder, own, R] of [
    ["seam of 1886 at Memel", 1648, 1885, ["255", "365"], { "Duchy of Prussia": 255, "Brandenburg-Prussia": 255, "Kingdom of Prussia": 255, "North German Confederation": 255, "German Empire": 255, "Polish-Lithuanian Commonwealth": 365, "Russian Empire": 365 }, ["Duchy of Prussia"], [20.9, 55.0, 22.6, 56.4]],
    ["seam of 1886 at Belgrade", 1740, 1885, ["300", "340"], { "Habsburg Monarchy": 300, "Austrian Empire": 300, "Austria-Hungary": 300, "Ottoman Empire": 340, "Sanjak of Smederevo": 340, "Principality of Serbia": 340, "Kingdom of Serbia": 340 }, ["Sanjak of Smederevo", "Principality of Serbia"], [19.9, 44.6, 20.9, 45.1]]
  ]) {
    const fix = { 255: (p) => tryClip(clip.union, p, MEMEL), 365: (p) => tryClip(clip.difference, p, MEMEL), 300: (p) => tryClip(clip.union, p, NORTH_BANK), 340: (p) => tryClip(clip.difference, p, NORTH_BANK) };
    const feats = sides.map((gw) => ({ properties: { Id: +gw, Holder: +gw, Name: gw, From: from, To: to, Area: 1e9 }, geometry: { type: "MultiPolygon", coordinates: rewind(fix[gw](first(gw))) } }));
    const codes = new Set(sides.map(Number));
    dated = europeFromCShapes(dated, feats, { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log }, {
      from, to, holder, own: new Set(own), keep: new Set(), refuse: (a, b, f, l, box) => !codes.has(a) || !codes.has(b) || !inBox(box, R), stay: [], islands: true, clipBox: R, withClaims: true,
      pieceKm2: 0.5, widthKm: 0, minKm2: 0, protect: 2, debugBox: R, tag: "csl", label
    }).map((s) => (s.cse === "csl" && s.bsrc !== "csl" ? { ...s, bsrc: "csl", nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
  }
}
// The seam of 1 January 1886 across Europe (Noah, 16 December 2026: "the transition between 1885 and 1886 in europe has borders
// that are slightly changing all around. this needs to be rectified"). The table draws Europe to 1885 on today's districts and
// provinces, and the map from 1886 is CShapes 2.0's, so every border that nothing happened to that night moved by about a
// kilometre: 881 strips, 14,500 km² in all, between 31 December 1885 and 1 January 1886 (measured on the build of 8 December
// 2026). The same step that closed the seam in the Low Countries, in Finland, at Memel, and at Belgrade now runs over the
// whole table, from 1648 to 1885, against the map of 1 January 1886 in the build before this one (prev1886, as Africa's
// year 1885 reads it), with the three corrections above made in it:
// - Each of the table's spans is measured against the state of 1886 that holds most of its land (statesOfDay), whatever it
//   was called in its own years: Bavaria and Prussia against the German Empire, Sardinia against Italy, Congress Poland
//   against Russia.
// - Only the strips move: pieces under SEAM_KM2 or narrower than SEAM_WIDTH_KM on average, down to SEAM_FLOOR_KM2.
//   These are where the two drawings of one line differ. A larger piece is land a border really crossed in those years
//   (Savoy before 1860, Alsace-Lorraine before 1871, Venetia before 1866, Thessaly before 1881), and stays.
// - In SEAM_WIDE a piece of any size moves, because the table's units are the ones in error there and the line of 1886 is
//   the treaty's: Denmark's border of the Treaty of Vienna (30 October 1864), which left Ribe and the eight parishes south
//   of Kolding to Denmark, where the table drew all of North Schleswig as one block; Serbia's of the Treaty of Berlin (13
//   July 1878), which ran north of Bujanovac and Preševo, Ottoman until 1912, where the table gave Serbia the whole district
//   of Pčinja; and Eastern Rumelia's and Bulgaria's with the Ottoman Empire east of the Rhodopes' western end, where the
//   table drew today's provinces: Svilengrad and Malko Tarnovo were Ottoman until the Balkan Wars, and Chepelare was
//   Eastern Rumelia's.
// So a border that did not move has one line from the year it last changed to today, drawn through the same points on both
// sides of the seam (seamPins) and solid on both (SEAM_LINE, below). What is left: land the two sides really draw differently
// (the Rila Monastery's valley, Bulgarian from 1878, which CShapes gives the Ottomans; Astypalaia), the microstates'
// outlines, and the 65 m at most by which the two files' grids differ.
const SEAM_EUROPE = [-12, 34, 46, 72], SEAM_FLOOR_KM2 = 0.01;
// What the step records of each two states of 1886 (see `pairs` in tools/cshapes-europe.mjs), and whether it ran.
const SEAM_PAIRS = new Map(), SEAM_BESIDE = [];
let seamRan = false;
const SEAM_WIDE = [[8.3, 55.2, 9.75, 55.55, 1865, 1885], [21.4, 42.15, 22.6, 42.65, 1879, 1885], [24.5, 41.5, 28.1, 42.3, 1879, 1885]];
if (!NA_ONLY) {
  const rows = prev1886();
  if (!rows) console.log("seam of 1886 in Europe: no earlier build to read 1 January 1886 from, so the step is left out");
  else {
    const h = { clip, tryClip, rewind, polyKm2, boxOf, boxHit, withBox, log: console.log };
    // The map of 1886 with the corrections made, as CS_MOVE makes them in this build's rows.
    let day0 = rows.filter((r) => !r.people && boxHit(r.box, SEAM_EUROPE)).map((r) => ({ name: r.name, polys: r.polys, box: r.box }));
    for (const fix of SEAM_FIX) {
      if (!fix.shape || !fix.shape.length) continue;
      // A build that follows one with the correction already reads it in the rows of 1886, drawn as the map's own lines are:
      // cutting and joining the piece again would lay the table's finer line over them.
      const km2 = (polys) => polys.reduce((t, q) => t + polyKm2(q), 0);
      if (day0.some((r) => r.name === fix.holder && boxHit(r.box, fix.box) && km2(tryClip(clip.intersection, r.polys, fix.shape) || []) >= 0.9 * km2(fix.shape))) continue;
      let given = false;
      day0 = day0.map((r) => {
        if (r.name === fix.wrongName) { const d = tryClip(clip.difference, r.polys, fix.shape); return d ? { ...r, polys: rewind(d), box: boxOf(rewind(d)) } : r; }
        if (r.name === fix.holder && !given && boxHit(r.box, fix.box)) { given = true; const u = tryClip(clip.union, r.polys, fix.shape); return u ? { ...r, polys: rewind(u), box: boxOf(rewind(u)) } : r; }
        return r;
      });
    }
    const day = statesOfDay(day0, SEAM_EUROPE, h);
    // A span of the table, or one an earlier step of the seam had already drawn on CShapes' lines (Russia's north, which is
    // Cliopatria's: without it the strip along the Pasvik had no Russian span to go to). Each keeps the state it was measured
    // against (seamState), for the list of borders on the line below.
    // seamId numbers them, since the spans are cut by years and renamed after this.
    let seamIds = 0;
    for (const s of dated) {
      if (s.last < 1648 || s.first > 1885 || (s.src !== "napoleonic" && s.bsrc !== "csl") || s.people || s.claims || s.small || !s.polys) continue;
      const H = day.sov(s);
      if (H !== null && H !== undefined) { s.seamState = H; s.seamId = seamIds++; }
    }
    const before = dated, beside = new Set();
    dated = europeFromCShapes(dated, day.features(1648, 1885), h, {
      from: 1648, to: 1885, sov: (s) => s.seamState ?? null, near: (s, c) => day.near(s, c), round: true, edges: true, pairs: SEAM_PAIRS, beside, keep: new Set(), refuse: () => false, stay: [], pieceKm2: SEAM_FLOOR_KM2, widthKm: 0, minKm2: 0, protect: 2,
      thin: { km2: SEAM_KM2, widthKm: SEAM_WIDTH_KM }, wide: SEAM_WIDE, tag: "csl", label: "seam of 1886 in Europe (" + day.states.length + " states of 1 January 1886)"
    }).map((s) => (s.cse === "csl" && s.bsrc !== "csl" ? { ...s, bsrc: "csl", nameSrc: s.nameSrc || (NAME_OWN.has(s.src) ? "source" : "editors") } : s));
    for (const k of beside) { const [i, j] = k.split("|").map(Number); SEAM_BESIDE.push([before[i].seamId, before[j].seamId]); }
    seamRan = true;
  }
}
dated = africa1885(lastPieces(lastWord(dated)));
// The dated rows of the partition's years on the tables' land joined (joinRows): the six tables' own rows from 1880 (a row that begins
// earlier is cut there, and its years before stay as they were, unless the joining leaves it as it was), inside the tables' land
// (PART.box, widened by half a degree), but for the small territories, the rows a source keeps apart, and disputed land. A row's days
// are its own (dayFrom, dayTo) or its years'.
if (PART.box) {
  const t0 = Date.now(), Y0 = 1880, D0 = dayOf(Y0 + "-01-01"), box = [PART.box[0] - 0.5, PART.box[1] - 0.5, PART.box[2] + 0.5, PART.box[3] + 0.5];
  // Only the tables' own rows: their days are fixed (dateChanges leaves them be), while a row of the seam or of Cliopatria takes its
  // days from dateChanges after this, from its own shape and names (the Berlin step's 26 February 1885), which a union with a table's
  // row would carry onto the table's land (the Cape's Korana and Thembu zones, blank from 1 January to 25 February 1885).
  const mine = (x) => TABLE_SRC.has(x.src) && !x.small && !x.keep && !x.claims && x.last >= Y0 && x.polys && x.polys.length && ((b) => b[0] >= box[0] && b[1] >= box[1] && b[2] <= box[2] && b[3] <= box[3])(x.box || boxOf(x.polys));
  const aOf = (x) => (x.dayFrom && x.dayFrom[0] === x.first ? x.dayFrom[1] : dayOf(x.first + "-01-01")), zOf = (x) => (x.dayTo && x.dayTo[0] === x.last ? x.dayTo[1] : dayOf(x.last + "-12-31"));
  const rest = [], items = [], whole = new Map();
  for (const x of dated) {
    if (!mine(x)) { rest.push(x); continue; }
    let y = x;
    // The years before 1880 of a row that the joining leaves as it was are not cut off it (below).
    if (x.first < Y0) { const { dayTo, ...early } = x, e = withBox({ ...early, last: Y0 - 1 }); rest.push(e); const { dayFrom, ...late } = x; y = { ...late, first: Y0 }; whole.set(y, [x, e]); }
    items.push({ a: Math.max(aOf(y), D0), z: zOf(y), polys: y.polys, name: y.name, labelled: !y.noLabel, piece: !!y.piece, x: y,
      cond: [y.name, y.ruler || "", y.status || 0, y.people ? 1 : 0, y.part || "", y.claimant || ""].join("|") });
  }
  const J = joinRows(items), n0 = dated.length;
  const rows = J.rows.map((o) => {
    const x = o.x, first = yearOfDay(o.a), last = yearOfDay(o.z);
    if (o.members.length === 1 && !o.quiet && !o.labelPolys && o.a === items.find((it) => it.x === x).a && o.z === items.find((it) => it.x === x).z) return x;
    const { dayFrom, dayTo, geoHash, km2, pole, ...rest0 } = x;
    const cap = x.cap || (o.members.find((m) => m.x.cap) || {}).x?.cap || null, also = [...new Set(o.members.flatMap((m) => m.x.also || []))];
    return withBox({ ...rest0, first, last, polys: o.polys, cap, noLabel: !o.labelled || !!o.quiet, piece: o.piece, ...(also.length ? { also } : {}),
      ...(o.a !== dayOf(first + "-01-01") ? { dayFrom: [first, o.a] } : {}), ...(o.z !== dayOf(last + "-12-31") ? { dayTo: [last, o.z] } : {}),
      ...(o.labelPolys ? { labelPolys: o.labelPolys } : {}) });
  });
  const early = new Set();
  rows.forEach((r, k) => { if (whole.has(r)) { const [x, e] = whole.get(r); rows[k] = x; early.add(e); } });
  dated = rest.filter((x) => !early.has(x)).concat(rows);
  console.log("dated rows joined on the tables' land: " + items.length + " rows there from " + Y0 + " become " + rows.length + " (" + J.joined + " joined into rows of the same condition, " + J.cut + " cuts where the rows of a polity beside a row change, " + J.quieted + " rows quiet beside a polity's labelled row; " + n0 + " dated rows before, " + dated.length + " after), " + Math.round((Date.now() - t0) / 1000) + " s");
}
checkSrc(dated, "until 1885");
// The borders on the line of 1886 (SEAM_LINE): after the step above, the border between two of Europe's states is CShapes' line
// in every year in which their spans adjoin and no land stayed across it. The table marks most of the Balkans, Russia's west,
// and the pieces it adds to a neighbour as approximate (precision 1), since its units only approximate the old lines, so on 31
// December 1885 the borders of Romania, Serbia, Montenegro, Greece, and Russia were dotted, and solid a day later. A pair of
// names is on the line in a year when they have adjoining spans measured against different states, every such two are on the
// line, and one of them is drawn at less than precision 3: [name, name, first year, last year], for the page to draw solid
// whatever the two spans' precision (borders.line in eras.json). The list is checked at the end of the build against the lines
// as written (tools/line-borders.mjs), which takes out the years in which the shared border is not on the lines of 1886. Bulgaria and Eastern Rumelia with the Ottoman Empire stay
// dotted to 1885: the valley of the Rila Monastery lies across that line.
const SEAM_LINE = [];
if (seamRan && SEAM_PAIRS.size) {
  const byId = new Map();
  for (const s of dated) {
    if (s.seamId === undefined || s.people || s.claims || s.last < 1648 || s.first > DATED_TO) continue;
    if (!byId.has(s.seamId)) byId.set(s.seamId, []);
    byId.get(s.seamId).push(s);
  }
  // For each two names with adjoining spans measured against different states: the years on the line, the years with land
  // across it, and the years in which one of the two is drawn at less than precision 3.
  const found = new Map();
  for (const [i, j] of SEAM_BESIDE) for (const s of byId.get(i) || []) for (const t of byId.get(j) || []) {
    if (s.seamState === t.seamState || s.name === t.name) continue;
    const pr = SEAM_PAIRS.get(s.seamState < t.seamState ? s.seamState + "|" + t.seamState : t.seamState + "|" + s.seamState);
    if (!pr) continue;
    const k = s.name < t.name ? s.name + "\t" + t.name : t.name + "\t" + s.name, soft = precisionOf(s) < 3 || precisionOf(t) < 3;
    let f = found.get(k);
    if (!f) found.set(k, (f = { on: new Set(), off: new Set(), soft: new Set() }));
    for (let y = Math.max(s.first, t.first, 1648); y <= Math.min(s.last, t.last, DATED_TO); y++) {
      if (pr.off.has(y)) f.off.add(y); else if (pr.seen.has(y)) f.on.add(y);
      if (soft) f.soft.add(y);
    }
  }
  let pairs = 0, years = 0;
  for (const [k, f] of found) {
    const [a, b] = k.split("\t");
    let run = null;
    for (let y = 1648; y <= DATED_TO + 1; y++) {
      if (y <= DATED_TO && f.on.has(y) && !f.off.has(y) && f.soft.has(y)) { if (run) run[3] = y; else SEAM_LINE.push((run = [a, b, y, y])); years++; }
      else run = null;
    }
    if (SEAM_LINE.length && SEAM_LINE[SEAM_LINE.length - 1][0] === a && SEAM_LINE[SEAM_LINE.length - 1][1] === b) pairs++;
  }
  const at1885 = SEAM_LINE.filter((e) => e[3] === DATED_TO).map((e) => e[0] + " and " + e[1]);
  console.log("seam of 1886 in Europe: " + SEAM_LINE.length + " runs of years in which " + pairs + " pairs of names lie on the line of 1886 though one is drawn as approximate (" + years + " years in all); in 1885: " + at1885.join("; "));
}
mkdirSync(resolve(out, "dated"), { recursive: true });
const datedChunks = [];
const datedLabel = new Map();
// The days of the changes from 1801 (see tools/dated-days.mjs), and every change day from 1800.
const daysPath = resolve(here, "dated-days.json");
let datedDays = [];
{
  const t0 = Date.now();
  for (let n = 0; n < CHUNK_STARTS.length; n++) {
    const c = CHUNK_STARTS[n], cEnd = n + 1 < CHUNK_STARTS.length ? CHUNK_STARTS[n + 1] - 1 : DATED_TO;
    const feats = dated.filter((s) => s.last >= c && s.first <= cEnd).sort((a, b) => a.first - b.first || a.uid - b.uid).map((s, i) => dissolveFeat({ type: "Feature", properties: { i }, geometry: { type: "MultiPolygon", coordinates: s.polys } }));
    noteNodes(feats, HI_Q, n);
  }
  nodesReady = true;
  const total = (q) => NODES_BY_FILE.get(q).reduce((t, x) => t + x.size, 0);
  console.log("nodes: " + total(HI_Q) + " meeting points of borders in the dated files at the detailed grid, " + Math.round((Date.now() - t0) / 1000) + " s");
}
for (let n = 0; n < CHUNK_STARTS.length; n++) {
  const c = CHUNK_STARTS[n], cEnd = n + 1 < CHUNK_STARTS.length ? CHUNK_STARTS[n + 1] - 1 : DATED_TO;
  const spans = dated.filter((s) => s.last >= c && s.first <= cEnd).sort((a, b) => a.first - b.first || a.uid - b.uid);
  const feats = spans.map((s, i) => dissolveFeat({ type: "Feature", properties: { i, keep: !!s.keep, gen: GEN_SRC.has(s.src) }, geometry: { type: "MultiPolygon", coordinates: s.polys } }));
  useNodes(n);
  const hi = topoFor(feats, HI_KM, HI_Q, true, cEnd >= 1648 ? seamPins() : null), lo = topoFor(feats, LO_KM, LO_Q);
  let dayRows = null;
  if (cEnd >= DAYS_FROM && existsSync(daysPath)) {
    const geo = spans.map((s, i) => {
      const g = client.feature(hi, hi.objects.p.geometries[i]).geometry;
      return { i, first: s.first, last: s.last, names: [s.name0 || s.name].concat(s.also || [], s.claimant ? [s.claimant] : []), claimant: s.claimant || null, polys: !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.coordinates,
        fixFrom: s.dayFrom && s.dayFrom[0] === s.first ? s.dayFrom[1] : undefined, fixTo: s.dayTo && s.dayTo[0] === s.last ? s.dayTo[1] : undefined, fixed: !!s.quietDays || s.src === "acq", quiet: !!s.quietDays || s.src === "acq" || s.src === "napoleonic" || s.src === "caucasus" || s.src === "centralasia" || s.src === "westafrica" || s.src === "guinea" || s.src === "eastcentral" || s.src === "southern" || s.src === "horn" || s.src === "nile" || s.src === "caribbean" };
    });
    const res = dateChanges(geo, JSON.parse(readFileSync(daysPath)).changes, clip, (m) => console.log(m));
    dayRows = geo.filter((s) => s.dayFrom !== undefined || s.dayTo !== undefined).map((s) => [s.i, s.dayFrom ?? null, s.dayTo ?? null]);
    datedDays = [...new Set(datedDays.concat(res.days))].sort((a, b) => a - b);
    console.log("days: " + res.report.length + " changes dated, " + dayRows.length + " spans with days, " + res.days.length + " change days from 1800" + (res.unused.length ? "; entries naming no span: " + res.unused.map((e) => e.date + " " + e.what).join("; ") : ""));
  }
  const rows = spans.map((s, i) => {
    if (!s.geoHash) s.geoHash = createHash("md5").update(JSON.stringify(s.polys)).digest("hex");
    // A label for a polity's land under several rows (joinRows) is placed on the union of them.
    let label = s.labelPolys ? undefined : datedLabel.get(s.geoHash);
    if (label === undefined) {
      const geom = s.labelPolys ? { type: "MultiPolygon", coordinates: s.labelPolys } : client.feature(hi, hi.objects.p.geometries[i]).geometry;
      label = geom ? labelOf(geom) : null;
      if (label && label[5] > BIG_KM2) {
        const spots = labelSpots(geom, label[5]);
        if (spots.length > 1) label.push(spots);
      }
      if (!s.labelPolys) datedLabel.set(s.geoHash, label);
    }
    const id = catId(s.name), entry = catalogue[id];
    entry.dated = entry.dated ? [Math.min(entry.dated[0], s.first), Math.max(entry.dated[1], s.last)] : [s.first, s.last];
    if (!entry.wiki.has(s.first)) entry.wiki.set(s.first, s.wiki || s.name);
    if (s.people) entry.kind = kindOf(s.name);
    const row = [id, s.ruler ? catId(s.ruler) : -1, s.first, s.last, s.status, s.cap || null, s.noLabel ? null : label, s.people ? kindOf(s.name) : 0, s.part ? catId(s.part) : -1, precisionOf(s)];
    if (s.claims) row.push(s.claims.map(catId));
    // The colony that claims the land and does not yet hold it (the partition of Africa, tools/africa-partition.mjs): a twelfth item,
    // its polity's number, after an eleventh of 0 where the row has no claimants of its own.
    if (s.claimant) { if (!s.claims) row.push(0); row.push(catId(s.claimant)); }
    return row;
  });
  const dayOfRow = new Set((dayRows || []).map((r) => r[0]));
  const srcCodes = spans.map((s, i) => srcOf(s, dayOfRow.has(i), false));
  const groups = [];
  for (const G of GROUPS.concat(PROVINCE_SETS)) {
    const gid = catId(G.name);
    let prev = null;
    for (let y = c; y <= cEnd; y++) {
      if ((G.from != null && y < G.from) || (G.to != null && y > G.to)) { prev = null; continue; }
      const ix = [];
      spans.forEach((s, i) => { if (s.first <= y && y <= s.last && (s.part === G.name || s.name === G.name)) ix.push(i); });
      const key = ix.join(",");
      if (prev && prev.key === key) { prev.row[2] = y; continue; }
      if (ix.length < 2) { prev = null; continue; }
      const geom = client.merge(hi, ix.map((i) => hi.objects.p.geometries[i]));
      let label = geom && geom.coordinates.length ? labelOf(geom) : null;
      if (label && label[5] > BIG_KM2) { const spots = labelSpots(geom, label[5]); if (spots.length > 1) label.push(spots); }
      prev = { key, row: [gid, y, y, ix, label] };
      if (label) groups.push(prev.row); else prev = null;
    }
  }
  hi.objects.p.geometries.forEach((g) => { delete g.properties; });
  lo.objects.p.geometries.forEach((g) => { delete g.properties; });
  const file = "dated/" + (c < 0 ? "bc" + -c : c) + ".json";
  const body = { from: c, to: cEnd, rows };
  if (groups.length) body.groups = groups;
  if (dayRows) body.days = dayRows;
  body.src = srcCodes;
  body.lo = lo;
  writeFileSync(resolve(out, file), JSON.stringify(body));
  writeFileSync(resolve(out, hiFile(file)), JSON.stringify({ hi }));
  datedChunks.push({ from: c, to: cEnd, file, rows, lo, spans });
}
// Of the dated spans' shapes only each state's first and last are read again (for the colours that pass on
// from one state to the next), so the others are let go before the years from 1886, the costliest in memory.
{
  const ends = new Map();
  for (const s of dated) {
    if (s.small || s.people) continue;
    const e = ends.get(s.name);
    if (!e) { ends.set(s.name, { a: s.first, z: s.last + 1, f: s, l: s }); continue; }
    if (s.first < e.a) { e.a = s.first; e.f = s; }
    if (s.last + 1 > e.z) { e.z = s.last + 1; e.l = s; }
  }
  const need = new Set([...ends.values()].flatMap((e) => [e.f, e.l]));
  // And every span of 1885 in Africa that may go on from 1886 (Africa's own states and peoples, below): builds 11 and 12 let the
  // peoples' shapes go here, and none of them went on.
  const abox = boxOf([[AFRICA]]);
  for (const s of dated) if (s.polys && s.first <= 1885 && s.last >= 1885 && africaCarries(s, { has: () => false }) && boxHit(s.box || boxOf(s.polys), abox)) need.add(s);
  for (const s of dated) if (!need.has(s)) s.polys = null;
  for (const ch of datedChunks) delete ch.spans;
}
console.log("dated files written, " + Math.round(process.memoryUsage().rss / 1e6) + " MB in use, " + Math.round(process.uptime()) + " s");
// A fast build of North America stops here, with what tools/na-frame.mjs reads: the dated files, their list and the polities' names
// (as the full eras.json gives them), and the land the page tests a point against.
if (NA_ONLY && !FAST_MODERN) {
  writeFileSync(resolve(out, "eras.json"), JSON.stringify({ first: DATED_FROM, na: [NA_ONLY.from, NA_ONLY.to], dated: { from: DATED_FROM, to: DATED_TO, chunks: datedChunks.map((c) => [c.from, c.file]) }, polities: catalogue.map((e) => [e.n]) }));
  copyFileSync(resolve(here, "../data/land.json"), resolve(out, "land.json"));
  console.log("North America alone: written to " + out + ", " + Math.round(process.uptime()) + " s");
  process.exit(0);
}
const datedChanges = [...new Set(dated.map((s) => s.first).concat(dated.filter((s) => s.last < DATED_TO).map((s) => s.last + 1)))].filter((y) => y >= DATED_FROM && y <= DATED_TO).sort((a, b) => a - b);

const CS_STATUS = { independent: 0, colony: 1, protectorate: 2, mandate: 3, occupied: 4, dependency: 5, disputed: 6 };
const CS_NAMES = {
  "Oman": [["1886-01-01", "Sultanate of Muscat and Oman"], ["1970-08-09", "Oman"]],   // Qaboos's proclamation of 9 August 1970
  "United States of America": [["1886-01-01", "United States"]],
  "Russia (Soviet Union)": [["1886-01-01", "Russian Empire"], ["1917-11-07", "Soviet Russia"], ["1922-12-30", "Soviet Union"], ["1991-12-26", "Russia"]],
  "Turkey (Ottoman Empire)": [["1886-01-01", "Ottoman Empire"], ["1923-10-29", "Turkey"]],
  "Iran (Persia)": [["1886-01-01", "Persia"], ["1935-03-21", "Iran"]],
  "Germany (Prussia)": [["1886-01-01", "German Empire"], ["1918-11-09", "Germany"]],
  "German Federal Republic": [["1886-01-01", "West Germany"], ["1990-10-03", "Germany"]],
  "German Democratic Republic": [["1886-01-01", "Soviet occupation zone"], ["1949-10-07", "East Germany"]],
  "Italy/Sardinia": [["1886-01-01", "Italy"]],
  "Rumania": [["1886-01-01", "Romania"]],
  "Finland": [["1886-01-01", "Grand Duchy of Finland"], ["1917-12-06", "Finland"]],
  "Thailand": [["1886-01-01", "Siam"], ["1939-06-24", "Thailand"]],
  "Sri Lanka (Ceylon)": [["1886-01-01", "Ceylon"], ["1972-05-22", "Sri Lanka"]],
  "Myanmar (Burma)": [["1886-01-01", "Burma"], ["1989-06-18", "Myanmar"]],
  "Cambodia (Kampuchea)": [["1886-01-01", "Cambodia"], ["1975-04-17", "Kampuchea"], ["1989-04-30", "Cambodia"]],
  "Congo, Democratic Republic of (Zaire)": [["1886-01-01", "Congo Free State"], ["1908-11-15", "Belgian Congo"], ["1960-06-30", "Congo-Léopoldville"], ["1971-10-27", "Zaire"], ["1997-05-17", "DR Congo"]],
  "Zimbabwe (Rhodesia)": [["1886-01-01", "Southern Rhodesia"], ["1964-10-24", "Rhodesia"], ["1980-04-18", "Zimbabwe"]],
  "Burkina Faso (Upper Volta)": [["1886-01-01", "Upper Volta"], ["1984-08-04", "Burkina Faso"]],
  "Benin": [["1886-01-01", "Dahomey"], ["1975-11-30", "Benin"]],
  "Madagascar (Malagasy)": [["1886-01-01", "Madagascar"]],
  "Swaziland (Eswatini)": [["1886-01-01", "Swaziland"], ["2018-04-19", "Eswatini"]],
  "Macedonia (FYROM/North Macedonia)": [["1886-01-01", "Macedonia"], ["2019-02-12", "North Macedonia"]],
  "Belarus (Byelorussia)": [["1886-01-01", "Belarus"]],
  "Tanzania (Tanganyika)": [["1886-01-01", "German East Africa"], ["1920-07-22", "Tanganyika"], ["1964-04-26", "Tanzania"]],
  "United Arab Emirates": [["1886-01-01", "Trucial States"], ["1971-12-02", "United Arab Emirates"]],
  "Yemen (Arab Republic of Yemen)": [["1886-01-01", "North Yemen"], ["1990-05-22", "Yemen"]],
  "Yemen, People's Republic of": [["1886-01-01", "South Yemen"]],
  "Korea, People's Republic of": [["1886-01-01", "North Korea"]],
  "Korea, Republic of": [["1886-01-01", "South Korea"]],
  "Vietnam, Democratic Republic of": [["1886-01-01", "North Vietnam"], ["1976-07-02", "Vietnam"]],
  "Vietnam, Republic of": [["1886-01-01", "South Vietnam"]],
  "Vietnam (Annam/Cochin China/Tonkin)": [["1886-01-01", "Vietnam"]],
  "Kyrgyz Republic": [["1886-01-01", "Kyrgyzstan"]],
  "Cote D'Ivoire": [["1886-01-01", "Côte d'Ivoire"]],
  "Surinam": [["1886-01-01", "Surinam"], ["1975-11-25", "Suriname"]],
  "Bosnia": [["1886-01-01", "Bosnia and Herzegovina"]],
  "Herzegovina": [["1886-01-01", "Bosnia and Herzegovina"]],
  "French Guyana": [["1886-01-01", "French Guiana"]],
  "British Somaliland (Somaliland Republic)": [["1886-01-01", "British Somaliland"]],
  "Sabah (North Borneo)": [["1886-01-01", "North Borneo"], ["1963-09-16", "Sabah"]],
  "West Irian (Dutch New Guinea)": [["1886-01-01", "Dutch New Guinea"], ["1962-10-01", "West Irian"]],
  "New Guinea (German New Guinea) (Kaiser Wilhelmsland)": [["1886-01-01", "German New Guinea"], ["1914-11-11", "New Guinea"]],
  "Selangore": [["1886-01-01", "Selangor"]],
  "Ghana": [["1886-01-01", "Gold Coast"], ["1957-03-06", "Ghana"]],
  "Malawi": [["1886-01-01", "Nyasaland"], ["1964-07-06", "Malawi"]],
  "Zambia": [["1886-01-01", "Northern Rhodesia"], ["1964-10-24", "Zambia"]],
  "Namibia": [["1886-01-01", "South West Africa"], ["1990-03-21", "Namibia"]],
  "Botswana": [["1886-01-01", "Bechuanaland"], ["1966-09-30", "Botswana"]],
  "Lesotho": [["1886-01-01", "Basutoland"], ["1966-10-04", "Lesotho"]],
  "Djibouti": [["1886-01-01", "French Somaliland"], ["1967-07-05", "Afars and Issas"], ["1977-06-27", "Djibouti"]],
  "Belize": [["1886-01-01", "British Honduras"], ["1973-06-01", "Belize"]],
  "Guyana": [["1886-01-01", "British Guiana"], ["1966-05-26", "Guyana"]],
  "Jordan": [["1886-01-01", "Transjordan"], ["1949-04-26", "Jordan"]],
  "Sudan": [["1886-01-01", "Anglo-Egyptian Sudan"], ["1956-01-01", "Sudan"]],
  "Indonesia": [["1886-01-01", "Dutch East Indies"], ["1949-12-27", "Indonesia"]],
  "India": [["1886-01-01", "British India"], ["1947-08-15", "India"]],
  "Equatorial Guinea": [["1886-01-01", "Spanish Guinea"], ["1968-10-12", "Equatorial Guinea"]],
  "Guinea-Bissau": [["1886-01-01", "Portuguese Guinea"], ["1973-09-24", "Guinea-Bissau"]],
  "Central African Republic": [["1886-01-01", "Ubangi-Shari"], ["1958-12-01", "Central African Republic"]],
  "Kenya": [["1886-01-01", "British East Africa"], ["1920-07-23", "Kenya"]],
  "Reunion": [["1886-01-01", "Réunion"]],
  "Kashmir (North, Azad)": [["1886-01-01", "Azad Kashmir"]],
  "Bokhara": [["1886-01-01", "Bukhara"]],
  "Hawaii": [["1886-01-01", "Hawaii"]],
  "Congo": [["1886-01-01", "French Congo"], ["1960-08-15", "Congo"]],
  "Mali": [["1886-01-01", "French Sudan"], ["1960-06-20", "Mali"]],
  "Bangladesh": [["1886-01-01", "East Pakistan"], ["1971-12-16", "Bangladesh"]],
  "Taiwan": [["1886-01-01", "Taiwan"]],
  "Iraq": [["1886-01-01", "Mesopotamia"], ["1921-08-23", "Iraq"]],
  "Palestine": [["1886-01-01", "Mandatory Palestine"]],
  "Danzig": [["1886-01-01", "Free City of Danzig"]],
  "Newfoundland": [["1886-01-01", "Newfoundland"]],
  "Federation of Rhodesia and Nyasaland": [["1886-01-01", "Rhodesia and Nyasaland"]]
};
const CS_WIKI = {
  "Soviet Russia": "Russian Soviet Federative Socialist Republic", "Soviet Union": "Soviet Union", "Russia": "Russia",
  "West Germany": "West Germany", "East Germany": "East Germany", "Germany": "Germany",
  "Soviet occupation zone": "Soviet occupation zone in Germany", "British occupation zone": "British occupation zone in Germany", "American occupation zone": "American occupation zone in Germany", "French occupation zone": "French occupation zone in Germany", "Saar Protectorate": "Saar Protectorate",
  "Congo": "Republic of the Congo", "French Congo": "French Congo", "DR Congo": "Democratic Republic of the Congo", "Congo-Léopoldville": "Republic of the Congo (Léopoldville)",
  "Georgia": "Georgia (country)", "Gaza": "Gaza Strip", "Natal": "Colony of Natal", "Transvaal": "South African Republic",
  "Victoria": "Colony of Victoria", "Queensland": "Colony of Queensland", "New South Wales": "Colony of New South Wales",
  "Western Australia": "Western Australia", "South Australia": "South Australia", "Tasmania": "Tasmania",
  "Lagos": "Lagos Colony", "Aden": "Colony of Aden", "Bukhara": "Emirate of Bukhara", "Khiva": "Khanate of Khiva",
  "Jammu and Kashmir": "Jammu and Kashmir (princely state)", "Tibet": "Tibet (1912–1951)", "Newfoundland": "Newfoundland (island)",
  "Korea": "Korea under Japanese rule", "Taiwan": "Taiwan under Japanese rule", "British India": "British Raj",
  "Mesopotamia": "Mandatory Iraq", "Italy": "Italy", "Serbia": "Serbia", "Persia": "History of Iran", "Hawaii": "Hawaii",
  "Kampuchea": "Democratic Kampuchea", "Rhodesia": "Rhodesia", "Southern Rhodesia": "Southern Rhodesia", "Siam": "Rattanakosin Kingdom (1782–1932)",
  "Vietnam": "Vietnam", "Macedonia": "North Macedonia", "Afars and Issas": "French Territory of the Afars and the Issas"
};
const CS_WIKI_BY_YEAR = [
  ["Taiwan", 1950, 9999, "Taiwan"], ["Hawaii", 1886, 1898, "Hawaiian Kingdom"],
  ["Vietnam", 1886, 1945, "French Indochina"],
  ["Surinam", 1886, 1975, "Surinam (Dutch colony)"], ["Bosnia and Herzegovina", 1886, 1909, "Bosnia and Herzegovina under Austro-Hungarian rule"],
  ["Persia", 1925, 1936, "Pahlavi Iran"], ["China", 1912, 1949, "Republic of China (1912–1949)"],
  ["Egypt", 1914, 1922, "Sultanate of Egypt"], ["Egypt", 1922, 1953, "Kingdom of Egypt"],
  ["Libya", 1912, 1943, "Italian Libya"], ["Libya", 1943, 1951, "Allied administration of Libya"],
  ["Algeria", 1886, 1962, "French Algeria"], ["Tunisia", 1886, 1956, "French protectorate of Tunisia"], ["Morocco", 1912, 1956, "French protectorate in Morocco"],
  ["Eritrea", 1886, 1941, "Italian Eritrea"], ["Eritrea", 1941, 1952, "British Military Administration (Eritrea)"],
  ["Lebanon", 1920, 1943, "Greater Lebanon"], ["Syria", 1920, 1946, "Mandate for Syria and the Lebanon"], ["Iraq", 1921, 1932, "Mandatory Iraq"]
];
// Before 1886 the map names a state as it was then (the Empire of Brazil, the Qing dynasty); from 1886 the builder names it
// as CShapes does, by its present short name. CARRY keeps the older name from 1886 until the day it changed, so a name
// changes when the state did and not at the seam between the sources: [name the builder gives from 1886, [[from, name], ...]].
// The steps apply to every span of the name (CShapes', historical-basemaps' fills, the wars', and the rulers and claims of
// all of them), cut at those days, after the second world war's borders are laid, which match by the short names.
const CARRY = {
  "China": [["1886-01-01", "Qing dynasty"], ["1912-01-01", "China"]],
  "Brazil": [["1886-01-01", "Empire of Brazil"], ["1889-11-15", "Brazil"]],
  "British India": [["1886-01-01", "British Raj"]],
  "Persia": [["1886-01-01", "Qajar Iran"], ["1925-12-15", "Persia"]],
  "Egypt": [["1886-01-01", "Khedivate of Egypt"], ["1914-12-18", "Egypt"]],
  "Afghanistan": [["1886-01-01", "Emirate of Afghanistan"], ["1926-06-09", "Afghanistan"]],
  "Sweden": [["1886-01-01", "United Kingdoms of Sweden and Norway"], ["1905-08-26", "Sweden"]],
  "France": [["1886-01-01", "French Third Republic"], ["1940-07-10", "France"]],
  "Spain": [["1886-01-01", "Kingdom of Spain"], ["1931-04-14", "Spain"]],
  "Portugal": [["1886-01-01", "Kingdom of Portugal"], ["1910-10-05", "Portugal"]],
  "Italy": [["1886-01-01", "Kingdom of Italy"], ["1946-06-02", "Italy"]],
  "Greece": [["1886-01-01", "Kingdom of Greece"], ["1924-03-25", "Greece"]],
  "Serbia": [["1886-01-01", "Kingdom of Serbia"], ["1918-12-01", "Serbia"]],
  "Montenegro": [["1886-01-01", "Principality of Montenegro"], ["1910-08-28", "Kingdom of Montenegro"], ["1918-11-26", "Montenegro"]],
  "Bulgaria": [["1886-01-01", "Principality of Bulgaria"], ["1908-10-05", "Bulgaria"]],
  "Romania": [["1886-01-01", "Kingdom of Romania"], ["1947-12-30", "Romania"]],
  "Japan": [["1886-01-01", "Empire of Japan"], ["1947-05-03", "Japan"]],
  "Korea": [["1886-01-01", "Joseon"], ["1897-10-13", "Korean Empire"], ["1910-08-23", "Korea"]],
  "Nepal": [["1886-01-01", "Kingdom of Nepal"], ["2008-05-28", "Nepal"]],
  "Ethiopia": [["1886-01-01", "Ethiopian Empire"], ["1974-09-12", "Ethiopia"]],
  "Transvaal": [["1886-01-01", "South African Republic"], ["1902-05-31", "Transvaal Colony"]],
  "Orange Free State": [["1886-01-01", "Orange Free State"], ["1902-05-31", "Orange River Colony"]],
  "Greenland": [["1886-01-01", "Danish Greenland"], ["1953-06-05", "Greenland"]],
  "United States Virgin Islands": [["1886-01-01", "Danish West Indies"], ["1917-03-31", "United States Virgin Islands"]],
  "Madagascar": [["1886-01-01", "Merina Kingdom"], ["1896-08-06", "Madagascar"]],
  "Algeria": [["1886-01-01", "French Algeria"], ["1962-07-05", "Algeria"]],
  "Netherlands Antilles": [["1886-01-01", "Curaçao and Dependencies"], ["1954-12-15", "Netherlands Antilles"]],
  "Kanem-Bornu": [["1886-01-01", "Bornu Empire"]],
  "Tukular Caliphate": [["1886-01-01", "Toucouleur Empire"]],
  // historical-basemaps' maps of 1880 and 1900 fill Africa's blank land from 1886 under other names for the tables' states of 1885
  // (the partition of Africa, 17 December 2026: the measure of 31 December 1885 and 1 January 1886, tools/africa-frame.mjs).
  "Lozi": [["1886-01-01", "Lozi Kingdom"]], "Barotse": [["1886-01-01", "Lozi Kingdom"]], "Ndebele": [["1886-01-01", "Ndebele Kingdom"]],
  "Buganda": [["1886-01-01", "Kingdom of Buganda"]], "Bunyoro": [["1886-01-01", "Bunyoro-Kitara"]], "Futa Jalon": [["1886-01-01", "Imamate of Futa Jallon"]]
};
const carryAt = (name, day) => {
  const steps = name ? CARRY[name] : null;
  if (!steps) return name;
  let out = steps[0][1];
  for (const [d, n] of steps) if (dayOf(d) <= day) out = n;
  return out;
};
const carryCuts = (name) => (name && CARRY[name] ? CARRY[name].slice(1).map(([d]) => dayOf(d)) : []);
const carryNames = (list) => {
  const gwName = new Map();
  for (const x of list) if (x.cs && CARRY[x.name]) gwName.set(String(x.cs.p.gwcode), x.name);
  const out = [];
  let cut = 0, kept = 0;
  for (const x of list) {
    const owner = x.cs && String(x.cs.p.owner) !== String(x.cs.p.gwcode) ? gwName.get(String(x.cs.p.owner)) : undefined;
    const names = [x.name, x.ruler, owner, ...(x.claims || [])].filter((n) => n && CARRY[n]);
    if (!names.length) { out.push(x); continue; }
    const cuts = [...new Set(names.flatMap(carryCuts))].filter((d) => d > x.first && d <= x.last).sort((a, b) => a - b);
    const bounds = [x.first, ...cuts];
    bounds.forEach((a, k) => {
      const name = carryAt(x.name, a);
      const y = { ...x, first: a, last: k + 1 < bounds.length ? bounds[k + 1] - 1 : x.last, name };
      if (x.ruler) y.ruler = carryAt(x.ruler, a);
      if (x.claims) y.claims = x.claims.map((n) => carryAt(n, a));
      if (x.cs) y.cs = { ...x.cs, name };
      out.push(y);
    });
    cut += bounds.length - 1;
    kept++;
  }
  console.log("names kept from before 1886: " + kept + " spans renamed, " + cut + " cut where the name changed");
  return out;
};
const cleanCs = (n) => n.replace(/\s*\([^)]*\)/g, "").trim();
const csNameAt = (csName, day) => {
  const steps = CS_NAMES[csName];
  if (!steps) return cleanCs(csName);
  let name = steps[0][1];
  for (const [d, n] of steps) if (dayOf(d) <= day) name = n;
  return name;
};
const csWiki = (name, year) => {
  for (const [n, a, b, t] of CS_WIKI_BY_YEAR) if (n === name && year >= a && year < b) return t;
  return CS_WIKI[name] || wikiFor(name, year);
};

const CITY_NAMES = {
  "St. Petersburg|30": [["1886-01-01", "Saint Petersburg"], ["1914-08-31", "Petrograd"], ["1924-01-26", "Leningrad"], ["1991-09-06", "Saint Petersburg"]],
  "Volgograd": [["1886-01-01", "Tsaritsyn"], ["1925-04-10", "Stalingrad"], ["1961-11-10", "Volgograd"]],
  "Yekaterinburg": [["1886-01-01", "Yekaterinburg"], ["1924-10-14", "Sverdlovsk"], ["1991-09-23", "Yekaterinburg"]],
  "Nizhny Novgorod": [["1886-01-01", "Nizhny Novgorod"], ["1932-10-07", "Gorky"], ["1990-10-22", "Nizhny Novgorod"]],
  "Samara": [["1886-01-01", "Samara"], ["1935-01-25", "Kuybyshev"], ["1991-01-25", "Samara"]],
  "Donetsk": [["1886-01-01", "Yuzovka"], ["1924-04-22", "Stalino"], ["1961-11-09", "Donetsk"]],
  "Dnipro": [["1886-01-01", "Yekaterinoslav"], ["1926-07-20", "Dnipropetrovsk"], ["2016-05-19", "Dnipro"]],
  "Kaliningrad": [["1886-01-01", "Königsberg"], ["1946-07-04", "Kaliningrad"]],
  "Gdańsk": [["1886-01-01", "Danzig"], ["1945-03-30", "Gdańsk"]],
  "Wrocław": [["1886-01-01", "Breslau"], ["1945-05-06", "Wrocław"]],
  "Szczecin": [["1886-01-01", "Stettin"], ["1945-07-05", "Szczecin"]],
  "Bratislava": [["1886-01-01", "Pressburg"], ["1919-03-06", "Bratislava"]],
  "Chemnitz": [["1886-01-01", "Chemnitz"], ["1953-05-10", "Karl-Marx-Stadt"], ["1990-06-01", "Chemnitz"]],
  "Ho Chi Minh City": [["1886-01-01", "Saigon"], ["1976-07-02", "Ho Chi Minh City"]],
  "Kinshasa": [["1886-01-01", "Léopoldville"], ["1966-05-02", "Kinshasa"]],
  "Lubumbashi": [["1886-01-01", "Élisabethville"], ["1966-05-02", "Lubumbashi"]],
  "Kisangani": [["1886-01-01", "Stanleyville"], ["1966-05-02", "Kisangani"]],
  "Harare": [["1886-01-01", "Salisbury"], ["1982-04-18", "Harare"]],
  "Maputo": [["1886-01-01", "Lourenço Marques"], ["1976-02-03", "Maputo"]],
  "Jakarta": [["1886-01-01", "Batavia"], ["1942-03-05", "Jakarta"]],
  "Mumbai": [["1886-01-01", "Bombay"], ["1995-11-01", "Mumbai"]],
  "Chennai": [["1886-01-01", "Madras"], ["1996-07-17", "Chennai"]],
  "Kolkata": [["1886-01-01", "Calcutta"], ["2001-01-01", "Kolkata"]],
  "Bengaluru": [["1886-01-01", "Bangalore"], ["2014-11-01", "Bengaluru"]],
  "Yangon": [["1886-01-01", "Rangoon"], ["1989-06-18", "Yangon"]],
  "Dhaka": [["1886-01-01", "Dacca"], ["1982-01-01", "Dhaka"]],
  "Beijing": [["1886-01-01", "Peking"], ["1928-06-28", "Peiping"], ["1949-09-27", "Beijing"]],
  "Istanbul": [["1886-01-01", "Constantinople"], ["1930-03-28", "Istanbul"]],
  "İzmir": [["1886-01-01", "Smyrna"], ["1930-03-28", "İzmir"]],
  "Ankara": [["1886-01-01", "Angora"], ["1930-03-28", "Ankara"]],
  "Tbilisi": [["1886-01-01", "Tiflis"], ["1936-08-08", "Tbilisi"]],
  "Almaty": [["1886-01-01", "Verny"], ["1921-02-05", "Alma-Ata"], ["1993-01-28", "Almaty"]],
  "Bishkek": [["1886-01-01", "Pishpek"], ["1926-05-05", "Frunze"], ["1991-02-05", "Bishkek"]],
  "Dushanbe": [["1886-01-01", "Dushanbe"], ["1929-10-16", "Stalinabad"], ["1961-11-10", "Dushanbe"]],
  "Astana": [["1886-01-01", "Akmolinsk"], ["1961-03-14", "Tselinograd"], ["1992-06-06", "Akmola"], ["1998-05-06", "Astana"], ["2019-03-23", "Nur-Sultan"], ["2022-09-17", "Astana"]],
  "Oslo": [["1886-01-01", "Kristiania"], ["1925-01-01", "Oslo"]],
  "Tallinn": [["1886-01-01", "Reval"], ["1918-02-24", "Tallinn"]],
  "Kyiv": [["1886-01-01", "Kiev"], ["1995-01-01", "Kyiv"]],
  "Lviv": [["1886-01-01", "Lemberg"], ["1918-11-01", "Lwów"], ["1945-01-01", "Lvov"], ["1991-08-24", "Lviv"]],
  "Seoul": [["1886-01-01", "Hanseong"], ["1910-10-01", "Keijō"], ["1945-08-15", "Seoul"]],
  "Taipei": [["1886-01-01", "Taipei"], ["1895-06-17", "Taihoku"], ["1945-10-25", "Taipei"]],
  "Ulaanbaatar": [["1886-01-01", "Urga"], ["1924-11-29", "Ulaanbaatar"]],
  "Nuuk": [["1886-01-01", "Godthåb"], ["1979-05-01", "Nuuk"]],
  "N'Djamena": [["1900-01-01", "Fort-Lamy"], ["1973-04-06", "N'Djamena"]],
  "Bujumbura": [["1886-01-01", "Usumbura"], ["1962-07-01", "Bujumbura"]],
  "Banjul": [["1886-01-01", "Bathurst"], ["1973-04-24", "Banjul"]],
  "Malabo": [["1886-01-01", "Santa Isabel"], ["1973-01-01", "Malabo"]],
  "Zaporizhia": [["1886-01-01", "Aleksandrovsk"], ["1921-01-01", "Zaporizhia"]],
  "Tolyatti": [["1886-01-01", "Stavropol-on-Volga"], ["1964-08-28", "Tolyatti"]],
  "Tver": [["1886-01-01", "Tver"], ["1931-11-20", "Kalinin"], ["1990-07-17", "Tver"]],
  "Vladikavkaz": [["1886-01-01", "Vladikavkaz"], ["1931-01-01", "Ordzhonikidze"], ["1990-01-01", "Vladikavkaz"]],
  "Chișinău": [["1886-01-01", "Kishinev"], ["1990-01-01", "Chișinău"]],
  "Vilnius": [["1886-01-01", "Vilna"], ["1920-10-09", "Wilno"], ["1939-10-10", "Vilnius"]],
  "Kaunas": [["1886-01-01", "Kovno"], ["1918-02-16", "Kaunas"]],
  "Podgorica": [["1886-01-01", "Podgorica"], ["1946-07-13", "Titograd"], ["1992-04-02", "Podgorica"]],
  "Guangzhou": [["1886-01-01", "Canton"], ["1949-10-14", "Guangzhou"]],
  "Zhangjiakou": [["1886-01-01", "Kalgan"], ["1949-01-01", "Zhangjiakou"]],
  "Hohhot": [["1886-01-01", "Guisui"], ["1954-01-01", "Hohhot"]],
  "Shenyang": [["1886-01-01", "Mukden"], ["1945-08-20", "Shenyang"]],
  "Dalian": [["1898-01-01", "Dalny"], ["1905-01-01", "Dairen"], ["1945-08-22", "Dalian"]],
  "Ashgabat": [["1886-01-01", "Ashkhabad"], ["1919-07-01", "Poltoratsk"], ["1927-01-01", "Ashkhabad"], ["1992-01-01", "Ashgabat"]],
  "Pune": [["1886-01-01", "Poona"], ["1978-01-01", "Pune"]],
  "Varanasi": [["1886-01-01", "Benares"], ["1956-05-24", "Varanasi"]],
  "Kanpur": [["1886-01-01", "Cawnpore"], ["1948-01-01", "Kanpur"]],
  "Vadodara": [["1886-01-01", "Baroda"], ["1974-01-01", "Vadodara"]],
  "Thiruvananthapuram": [["1886-01-01", "Trivandrum"], ["1991-01-01", "Thiruvananthapuram"]],
  "Kochi": [["1886-01-01", "Cochin"], ["1996-01-01", "Kochi"]],
  "Faisalabad": [["1886-01-01", "Lyallpur"], ["1977-09-01", "Faisalabad"]],
  "Sahiwal": [["1886-01-01", "Montgomery"], ["1966-11-01", "Sahiwal"]],
  "Chittagong": [["1886-01-01", "Chittagong"], ["2018-04-02", "Chattogram"]],
  "Lusaka": [["1905-01-01", "Lusaka"]],
  "Kirov": [["1886-01-01", "Vyatka"], ["1934-12-05", "Kirov"]],
  "Ulyanovsk": [["1886-01-01", "Simbirsk"], ["1924-05-09", "Ulyanovsk"]],
  "Makhachkala": [["1886-01-01", "Petrovsk-Port"], ["1921-05-14", "Makhachkala"]],
  "Luhansk": [["1886-01-01", "Lugansk"], ["1935-11-05", "Voroshilovgrad"], ["1958-03-05", "Lugansk"], ["1970-01-05", "Voroshilovgrad"], ["1990-05-04", "Luhansk"]],
  "Bandar Seri Begawan": [["1886-01-01", "Brunei Town"], ["1970-10-04", "Bandar Seri Begawan"]],
  "Kingston": [["1886-01-01", "Kingston"]],
  "Ivano-Frankivsk": [["1886-01-01", "Stanislau"], ["1919-01-01", "Stanisławów"], ["1962-11-09", "Ivano-Frankivsk"]],
  "Pyongyang": [["1886-01-01", "Pyongyang"], ["1910-10-01", "Heijō"], ["1945-08-15", "Pyongyang"]],
  "Busan": [["1886-01-01", "Busan"], ["1910-10-01", "Fusan"], ["1945-08-15", "Busan"]]
};
const CAP_FIX = {
  "Bukarest": "Bucharest", "Tirane": "Tirana", "Masqat": "Muscat", "T'bilisi": "Tbilisi", "Ulan Bator": "Ulaanbaatar",
  "Singapore City": "Singapore", "Asuncion": "Asunción", "Bogota": "Bogotá", "San Jose": "San José", "Reykjavik": "Reykjavík",
  "Brasilia": "Brasília", "Chisinau": "Chișinău", "Pietermatritzburg": "Pietermaritzburg", "Sana'a": "Sanaa", "Kuwait": "Kuwait City",
  "Durres": "Durrës", "Vlore": "Vlorë", "Iasi": "Iași", "Duala": "Douala", "El Aaiun": "Laayoune", "Hue": "Huế", "(East) Jerusalem": "East Jerusalem"
};
const CAP_ALIAS = { "Saint Petersburg": "St. Petersburg|30", "Kiev": "Kyiv", "Rangoon": "Yangon", "Saigon": "Ho Chi Minh City", "Calcutta": "Kolkata", "Usumbura": "Bujumbura" };
const CITY_NAMES_REF = CITY_NAMES;
const CAP_BEFORE = {
  "Abuja": [["1991-12-11", "Lagos", 3.39, 6.45]],
  "Dodoma": [["1996-01-31", "Dar es Salaam", 39.28, -6.82]],
  "Lilongwe": [["1974-12-31", "Zomba", 35.32, -15.39]],
  "Lusaka": [["1935-05-31", "Livingstone", 25.85, -17.85]],
  "Gaborone": [["1965-01-31", "Mafeking", 25.64, -25.86]],
  "Nouakchott": [["1957-12-31", "Saint-Louis", -16.49, 16.03]],
  "Kampala": [["1962-10-08", "Entebbe", 32.46, 0.06]],
  "Beijing": [["1928-06-14", "Peking", 116.4, 39.9], ["1937-11-19", "Nanjing", 118.8, 32.06], ["1946-05-04", "Chongqing", 106.55, 29.56], ["1949-09-30", "Nanjing", 118.8, 32.06]]
};
const capitalOf = (raw, lon, lat) => {
  const name = CAP_FIX[cleanCs(raw)] || cleanCs(raw);
  const cap = [name, +lon.toFixed(3), +lat.toFixed(3)];
  const key = CAP_ALIAS[name] || name;
  const steps = CITY_NAMES_REF && CITY_NAMES_REF[key];
  if (steps && steps.length) cap.push(steps.map(([d, n]) => [dayOf(d), n]));
  if (CAP_BEFORE[name]) { if (cap.length < 4) cap.push(null); cap.push(CAP_BEFORE[name].map(([d, n, x, y]) => [dayOf(d), n, x, y])); }
  return cap;
};
const csTopo = JSON.parse(readFileSync(cshapesPath, "utf8"));
const csObj = Object.values(csTopo.objects)[0];
const CS_AFTER = [
  { gw: "411", from: "2026-01-02", cap: ["Ciudad de la Paz", 10.8225, 1.5889] }
];
const csAfter = (rows) => {
  let list = rows.map((r) => (r.p.end === CS_DATA_TO ? { ...r, p: { ...r.p, end: CS_TO } } : r));
  for (const a of CS_AFTER) {
    const hit = list.filter((r) => String(r.p.gwcode) === a.gw && r.p.start < a.from && r.p.end >= a.from);
    if (hit.length !== 1) throw new Error("CS_AFTER: expected one span of " + a.gw + " on " + a.from);
    const r = hit[0];
    list = list.filter((x) => x !== r);
    list.push({ p: { ...r.p, end: new Date(Date.UTC(...a.from.split("-").map((x, i) => (i === 1 ? x - 1 : +x))) - 86400000).toISOString().slice(0, 10) }, geometry: r.geometry });
    list.push({ p: { ...r.p, start: a.from, ...(a.cap ? { capname: a.cap[0], caplong: a.cap[1], caplat: a.cap[2] } : {}) }, geometry: r.geometry });
  }
  return list;
};
const csRaw = csAfter(csObj.geometries.map((g) => ({ p: g.properties, geometry: client.feature(csTopo, g).geometry })));
const CLIO_TWIN = { "First Hellenic Republic": "Greece" };
// Land the geography adds for some years (tools/build-geography.mjs), and a point on the land of the state it goes to.
// The Kara-Bogaz-Gol, dry from 1983 to 1993, lay ownerless inside the Soviet Union and Turkmenistan (a reader's report,
// 22 November 2026), since CShapes draws them without the Caspian's gulf.
const DATED_LAND = [{ g: "Kara-Bogaz-Gol", by: [54.9, 40.9] }];
const CS_REDRAW = [
  { a: "265", b: "260", from: "1945-05-08", to: "1990-10-02", country: "DEU", reachKm: 25,
    aUnits: ["Mecklenburg-Vorpommern", "Brandenburg", "Berlin", "Sachsen-Anhalt", "Thüringen", "Sachsen"],
    bUnits: ["Schleswig-Holstein", "Hamburg", "Niedersachsen", "Bremen", "Nordrhein-Westfalen", "Hessen", "Rheinland-Pfalz", "Saarland", "Baden-Württemberg", "Bayern"] }
];
const CS_BACK = [
  { gw: "510", until: "1890-12-31", names: [["1886-01-01", "German East Africa", 1, "German Empire"]] },
  // The Anglo-Egyptian Sudan begins with the Condominium agreement (19 January 1899), as CShapes and tools/nile.mjs have it, not with
  // Omdurman (2 September 1898): to then the land the Nile table leaves to this shape stays the Mahdist State's (integration, 17 December 2026).
  { gw: "625", until: "1899-01-18", names: [["1886-01-01", "Mahdist State", 0, ""]] },
  { gw: "620", until: "1912-10-17", names: [["1886-01-01", "Ottoman Empire", 0, ""]] },
  { gw: "678", until: "1918-10-29", names: [["1886-01-01", "Ottoman Empire", 0, ""]] },
  { gw: "670", until: "1932-09-22", names: [["1886-01-01", "Emirate of Nejd", 0, "", "Emirate of Nejd"], ["1891-01-24", "Emirate of Jabal Shammar", 0, ""], ["1902-01-15", "Emirate of Nejd", 0, "", "Emirate of Riyadh"], ["1921-08-22", "Sultanate of Nejd", 0, ""], ["1926-01-08", "Kingdom of Hejaz and Nejd", 0, ""]] },
  { gw: "681", until: "1937-03-31", names: [["1886-01-01", "Aden Protectorate", 2, "United Kingdom"]] },
  { gw: "6812", until: "1937-03-31", names: [["1886-01-01", "Aden Protectorate", 2, "United Kingdom"]] },
  { gw: "696", until: "1892-03-07", names: [["1886-01-01", "Trucial States", 2, "United Kingdom"]] }
];
const HB_MODERN_FROM = 1880;
const HB_MODERN_DROP = [["Arabia"], ["Arabia (Nejd)"], ["Emirate of Bin Shal'an"], ["British Protectorate", [30, 5, 65, 38]], ["Mesopotamia (GB)"], ["American Samoa"], ["New Hebrides"], ["Antarctica"], ["Greenland"], ["United States Virgin Islands"],
  ["Saint Lucia"], ["Saint Vincent and the Grenadines"], ["Grenada"], ["Dominica"], ["Antigua and Barbuda"], ["Saint Kitts and Nevis"], ["Montserrat"], ["Anguilla"], ["Turks and Caicos Islands"]];
// Cliopatria's Greenland, the south-western coast alone, is left out too: the small territories' table draws the whole island as
// Denmark's colony, and the coast beside it came out as a second, rulerless Danish Greenland.
// The last six are the islands of the British Lesser Antilles, which Cliopatria begins years off their independence (Antigua and
// Saint Kitts in 1967, Saint Vincent in 1969, Grenada in 1976); the small territories' table draws them with their days.
// Cliopatria's "Natalia Republic" runs on to 1910 as its name for Natal, which CShapes draws from 1886: it showed only on 30 May 1910,
// the day between CShapes' Natal and the Union (integration of 17 December 2026).
const CLIO_MODERN_DROP = new Set(["Natalia Republic", "British Africa", "New Hebrides", "Greenland", "Saint Kitts", "Antigua and Barbuda", "Saint Vincent", "Grenada", "Commonwealth of Dominica", "Saint Lucia"]);
// Cliopatria's polities from 1886 that it draws with no ruler, though they are a state's dependencies: the scattered "British Overseas
// Territories" of its last map.
const CLIO_MODERN_RULER = { "British Overseas Territories": "United Kingdom" };
const HB_MODERN_SKIP = [{ box: [5, 74, 35, 81.5], until: "1925-08-13" }];
const CS_FROM_COW = [["255", "1938-03-14", "1945-04-12"], ["305", "1938-03-14", "1945-04-12"]];
const CS_CARVE = [["291", "1939-08-31", "255"]];
// Land CShapes gives a state before it held it, given back to the state that did: [code, to the day, code it goes to, shape].
// Eupen and Malmedy, Germany's until the Treaty of Versailles came into force on 10 January 1920 (EUPEN, from the seam above).
const CS_MOVE = [["211", "1920-01-09", "255", () => EUPEN], ["365", "1920-01-09", "255", () => MEMEL], ["368", "1920-01-09", "255", () => MEMEL], ["340", "1918-11-02", "300", () => NORTH_BANK],
  // The three corrections of the seam of 1886 (SEAM_FIX): each until the day before CShapes next redraws the two states, the
  // Treaty of Versailles for France and Germany and Austria-Hungary's end for Kotor. A correction that found no land is skipped.
  ...SEAM_FIX.map((fix) => [fix.wrong, fix.until, fix.right, () => fix.shape || [], true])];
const LOOSE_TO = dayOf("1933-01-01");
// A state that CShapes begins late, drawn before that as a dependency inside the state that held it: its first shape is cut out of
// the holder's spans, from the first day given to the day before CShapes' first, less the land it gained later (the part of the first
// shape, inside the box, that its shape of the day given no longer has). The Grand Duchy of Finland, Russia's from 1809 to its
// independence on 6 December 1917, as the map draws it to 1885: CShapes' Finland of 1917 has Petsamo, Finland's only from the
// Treaty of Tartu (14 October 1920), and its Finland of 12 March 1940 no longer has it, so the Grand Duchy is drawn without.
const CS_EARLIER = [{ gw: "375", from: "1886-01-01", of: "365", status: "dependency", less: { on: "1940-03-12", box: [27, 67.9, 34, 71] } },
  // Cyprus under British occupation from 1886 to the annexation (see LAST_PART): cut from the Ottoman Empire's rows, under the
  // United Kingdom (`owner`, where the state it is cut from is not the one that holds it).
  { gw: "352", from: "1886-01-01", of: "640", owner: "200", status: "occupied" }];
// CShapes, following Gleditsch and Ward, counts Canada as independent from 1867; it was a dominion under the United Kingdom until the Statute of Westminster of 11 December 1931.
// The South African Republic (the Transvaal) and the Orange Free State, which CShapes counts as independent until the Union
// of South Africa, were British colonies from the Treaty of Vereeniging, 31 May 1902. [code, from, to, owner, status].
// The Principality of Bulgaria, which CShapes counts as independent from 1878, stayed under the Sultan's suzerainty (Berlin, 1878,
// Article 1) until it declared independence on 5 October 1908, as the map draws it before 1886. Bhutan, a British protectorate in
// CShapes from 1886, handed its foreign relations to Britain only by the Treaty of Punakha (8 January 1910): independent until then.
const CS_DEPENDENT = [["20", "1886-01-01", "1931-12-10", "200"], ["815", "1886-01-01", "1893-01-01", "220", "protectorate"], ["563", "1902-05-31", "1910-05-29", "200", "colony"], ["564", "1902-05-31", "1910-05-29", "200", "colony"],
  ["355", "1886-01-01", "1908-10-04", "640"], ["760", "1886-01-01", "1910-01-07", "760", "independent"]];
// Changes CShapes dates to a day other than the one it gives, for every span of the country that
// starts on that day (and the span before it, which then ends the day before): [code, CShapes day, day].
const CS_REDATE = [
  // North Schleswig voted for Denmark on 10 February 1920 and was handed over on 15 June 1920.
  ["390", "1920-02-10", "1920-06-15"], ["255", "1920-02-10", "1920-06-15"],
  // The German Democratic Republic was founded on 7 October 1949, not the 5th.
  ["265", "1949-10-05", "1949-10-07"]
];
// CShapes draws the western zones of occupied Germany from 1945 to 1949 as one territory occupied by
// the United States, and has no Saar. CS_ZONES splits the German Federal Republic's spans of those
// years into the British, American, and French zones and the Saar Protectorate, from Natural
// Earth's present states (the zones followed the states made in them), with Baden-Württemberg cut
// along the line between Württemberg-Baden and the French zone, which ran south of Karlsruhe,
// Pforzheim, Stuttgart, and Ulm (ZONE_LINE, approximate), and the district of Lindau, French until
// 1955, cut from Bavaria (LINDAU). Bremen and Bremerhaven were American from 1 January 1947. The
// Saar left the French zone on 16 February 1946 and joined the Federal Republic on 1 January 1957.
const ZONE_LINE = [[7.4, 48.9], [8.1, 48.9], [8.45, 48.86], [8.62, 48.85], [8.8, 48.72], [8.92, 48.58], [9.2, 48.57], [9.55, 48.56], [9.75, 48.42], [9.9, 48.33], [10.6, 48.3]];
const LINDAU = [[9.55, 47.5], [10.0, 47.5], [10.0, 47.73], [9.55, 47.73], [9.55, 47.5]];
const CS_ZONES = {
  gw: "260", soviet: "265", from: "1945-05-08", to: "1949-09-20", saarUntil: "1956-12-31",
  units: { SH: "Schleswig-Holstein", HH: "Hamburg", NI: "Niedersachsen", HB: "Bremen", NW: "Nordrhein-Westfalen", HE: "Hessen", RP: "Rheinland-Pfalz", SL: "Saarland", BW: "Baden-Württemberg", BY: "Bayern" },
  zones: [
    { name: "British occupation zone", owner: "200", status: "occupied", periods: [["1945-05-08", "1946-12-31", ["SH", "HH", "NI", "HB", "NW"]], ["1947-01-01", "1949-09-20", ["SH", "HH", "NI", "NW"]]] },
    { name: "American occupation zone", owner: "2", status: "occupied", periods: [["1945-05-08", "1946-12-31", ["HE", "BY", "BWN"]], ["1947-01-01", "1949-09-20", ["HB", "HE", "BY", "BWN"]]] },
    { name: "French occupation zone", owner: "220", status: "occupied", periods: [["1945-05-08", "1946-02-15", ["RP", "SL", "BWS", "LI"]], ["1946-02-16", "1949-09-20", ["RP", "BWS", "LI"]]] },
    { name: "Saar Protectorate", owner: "220", status: "protectorate", cap: ["Saarbrücken", 6.997, 49.234], periods: [["1946-02-16", "1949-09-20", ["SL"]]] }
  ]
};
// Natural Earth's names for states whose names differ here, for giving land no span covers to
// the state Natural Earth gives it to (see adopt-land.mjs).
const isoAdd = (iso, n) => new Date(Date.UTC(...iso.split("-").map((x, i) => (i === 1 ? x - 1 : +x))) + n * 86400000).toISOString().slice(0, 10);
const csWithExtras = (rows) => {
  const cowPath = cshapesPath.replace(/_gw\.topojson$/, "_cow.topojson");
  const hasCow = cowPath !== cshapesPath && existsSync(cowPath);
  if (!hasCow) console.warn("CShapes COW edition not found beside the GW one, so CS_FROM_COW is not applied: " + cowPath);
  const cowTopo = hasCow ? JSON.parse(readFileSync(cowPath, "utf8")) : null;
  const cow = hasCow ? Object.values(cowTopo.objects)[0].geometries.map((g) => ({ p: { ...g.properties, gwcode: g.properties.cowcode }, geometry: client.feature(cowTopo, g).geometry })) : [];
  let list = rows;
  for (const [code, from, to] of CS_REDATE) {
    const before = isoAdd(from, -1), hit = list.filter((r) => String(r.p.gwcode) === code && r.p.start === from);
    if (!hit.length) throw new Error("CS_REDATE: no span of " + code + " starts on " + from);
    list = list.map((r) => {
      if (String(r.p.gwcode) !== code) return r;
      if (r.p.start === from) return { ...r, p: { ...r.p, start: to } };
      if (r.p.end === before) return { ...r, p: { ...r.p, end: isoAdd(to, -1) } };
      return r;
    });
  }
  for (const [code, a, b] of hasCow ? CS_FROM_COW : []) {
    const next = [];
    for (const r of list) {
      if (String(r.p.gwcode) !== code || r.p.end < a || r.p.start > b) { next.push(r); continue; }
      if (r.p.start < a) next.push({ p: { ...r.p, end: isoAdd(a, -1) }, geometry: r.geometry });
      if (r.p.end > b) next.push({ p: { ...r.p, start: isoAdd(b, 1) }, geometry: r.geometry });
    }
    for (const r of cow) {
      if (String(r.p.gwcode) !== code || r.p.end < a || r.p.start > b) continue;
      next.push({ p: { ...r.p, start: r.p.start < a ? a : r.p.start, end: r.p.end > b ? b : r.p.end }, geometry: r.geometry });
    }
    list = next;
  }
  for (const [code, a, b, owner, status = "dependency"] of CS_DEPENDENT) {
    const next = [];
    for (const r of list) {
      if (String(r.p.gwcode) !== code || r.p.end < a || r.p.start > b) { next.push(r); continue; }
      if (r.p.start < a) next.push({ p: { ...r.p, end: isoAdd(a, -1) }, geometry: r.geometry });
      next.push({ p: { ...r.p, start: r.p.start < a ? a : r.p.start, end: r.p.end > b ? b : r.p.end, status, owner }, geometry: r.geometry });
      if (r.p.end > b) next.push({ p: { ...r.p, start: isoAdd(b, 1) }, geometry: r.geometry });
    }
    list = next;
  }
  for (const { gw, from, of, owner, status, less } of CS_EARLIER) {
    const own = list.filter((r) => String(r.p.gwcode) === gw).sort((a, b) => (a.p.start < b.p.start ? -1 : 1));
    if (!own.length) throw new Error("CS_EARLIER: no span of " + gw);
    const me = own[0], until = isoAdd(me.p.start, -1);
    let shape = polysOf(me.geometry);
    if (less) {
      const later = own.find((r) => r.p.start <= less.on && less.on <= r.p.end);
      if (!later) throw new Error("CS_EARLIER: no span of " + gw + " on " + less.on);
      const [x0, y0, x1, y1] = less.box;
      shape = clip.difference(shape, clip.intersection(clip.difference(shape, polysOf(later.geometry)), [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]]));
    }
    const next = [];
    for (const r of list) {
      if (String(r.p.gwcode) !== of || r.p.end < from || r.p.start > until) { next.push(r); continue; }
      if (r.p.start < from) next.push({ p: { ...r.p, end: isoAdd(from, -1) }, geometry: r.geometry });
      next.push({ p: { ...r.p, start: r.p.start < from ? from : r.p.start, end: r.p.end > until ? until : r.p.end }, geometry: { type: "MultiPolygon", coordinates: clip.difference(polysOf(r.geometry), shape) } });
      if (r.p.end > until) next.push({ p: { ...r.p, start: me.p.start }, geometry: r.geometry });
    }
    next.push({ p: { ...me.p, start: from, end: until, status, owner: owner || of }, geometry: { type: "MultiPolygon", coordinates: shape } });
    list = next;
  }
  for (const [code, end, from] of CS_CARVE) {
    const own = list.filter((r) => String(r.p.gwcode) === code);
    if (own.length !== 1) throw new Error("CS_CARVE expects one span for " + code);
    const me = own[0], a = isoAdd(me.p.end, 1);
    me.p = { ...me.p, end };
    const next = [];
    for (const r of list) {
      if (String(r.p.gwcode) !== from || r.p.end < a || r.p.start > end || !clip.intersection(polysOf(r.geometry), polysOf(me.geometry)).length) { next.push(r); continue; }
      const s = r.p.start < a ? a : r.p.start, e = r.p.end > end ? end : r.p.end;
      if (r.p.start < s) next.push({ p: { ...r.p, end: isoAdd(s, -1) }, geometry: r.geometry });
      next.push({ p: { ...r.p, start: s, end: e }, geometry: { type: "MultiPolygon", coordinates: clip.difference(polysOf(r.geometry), polysOf(me.geometry)) } });
      if (r.p.end > e) next.push({ p: { ...r.p, start: isoAdd(e, 1) }, geometry: r.geometry });
    }
    list = next;
  }
  for (const [code, until, to, shapeOf, optional] of CS_MOVE) {
    const shape = shapeOf();
    if (optional && (!shape || !shape.length)) { console.log("CS_MOVE: nothing to move from " + code + " to " + to); continue; }
    // A fast build has no shapes of Europe's seams (EUPEN, MEMEL, NORTH_BANK), and its box need not reach them.
    if ((!shape || !shape.length) && FAST_MODERN) continue;
    if (!shape || !shape.length) throw new Error("CS_MOVE: no shape for " + code);
    const next = [];
    for (const r of list) {
      const g = String(r.p.gwcode);
      if ((g !== code && g !== to) || r.p.start > until) { next.push(r); continue; }
      const polys = polysOf(r.geometry), e = r.p.end > until ? until : r.p.end;
      const moved = g === code ? tryClip(clip.difference, polys, shape) : tryClip(clip.union, polys, shape);
      if (!moved) throw new Error("CS_MOVE: clip failed for " + g);
      next.push({ p: { ...r.p, end: e }, geometry: { type: "MultiPolygon", coordinates: moved } });
      if (r.p.end > until) next.push({ p: { ...r.p, start: isoAdd(until, 1) }, geometry: r.geometry });
    }
    list = next;
  }
  return list;
};
const csParts = [];
const csRedraw = (rows) => {
  const bufferMod = require("@turf/buffer"), turfBuffer = bufferMod.default || bufferMod.buffer || bufferMod;
  for (const rd of CS_REDRAW) {
    const pick = (names) => {
      const feats = neAll.filter((f) => f.properties.adm0_a3 === rd.country && names.includes(f.properties.name));
      if (feats.length !== names.length) throw new Error("CS_REDRAW: Natural Earth units missing for " + names.join(", "));
      return clip.union(...feats.map((f) => polysOf(f.geometry)));
    };
    const inSpan = (r) => r.p.end >= rd.from && r.p.start <= rd.to;
    const a = rows.filter((r) => String(r.p.gwcode) === rd.a && inSpan(r)), b = rows.filter((r) => String(r.p.gwcode) === rd.b && inSpan(r));
    if (!a.length || !b.length) throw new Error("CS_REDRAW: no spans for " + rd.a + " and " + rd.b);
    const whole = clip.union(polysOf(a[0].geometry), polysOf(b[0].geometry));
    const land = pick(rd.aUnits), other = pick(rd.bUnits);
    const reach = turfBuffer({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: land } }, rd.reachKm, { units: "kilometers", steps: 6 }).geometry;
    const pts = (polys) => polys.flatMap((poly) => poly[0]);
    const aPts = pts(land), bPts = pts(other);
    const nearest = (c, list) => { let m = Infinity; const k = Math.cos((c[1] * Math.PI) / 180); for (const q of list) { const dx = (q[0] - c[0]) * k, dy = q[1] - c[1], d = dx * dx + dy * dy; if (d < m) m = d; } return m; };
    const rest = clip.difference(clip.intersection(whole, polysOf(reach)), land, other).filter((q) => {
      const ring = q[0], c = [ring.reduce((t, v) => t + v[0], 0) / ring.length, ring.reduce((t, v) => t + v[1], 0) / ring.length];
      return nearest(c, aPts) < nearest(c, bPts);
    });
    const side = rest.length ? clip.union(land, rest) : land;
    const aPolys = rewind(clip.intersection(whole, side)).filter((q) => polyKm2(q) >= 1), bPolys = rewind(clip.difference(whole, side)).filter((q) => polyKm2(q) >= 1);
    console.log("CS_REDRAW " + rd.a + " and " + rd.b + ": " + Math.round(km2Of(rewind(polysOf(a[0].geometry)))) + " and " + Math.round(km2Of(rewind(polysOf(b[0].geometry)))) + " km² become " + Math.round(km2Of(aPolys)) + " and " + Math.round(km2Of(bPolys)));
    a.forEach((r) => { r.geometry = { type: "MultiPolygon", coordinates: aPolys }; });
    b.forEach((r) => { r.geometry = { type: "MultiPolygon", coordinates: bPolys }; });
  }
  return rows;
};
const csZones = (rows) => {
  const z = CS_ZONES, unit = (name) => {
    const feats = neAll.filter((f) => f.properties.adm0_a3 === "DEU" && f.properties.name === name);
    if (!feats.length) throw new Error("CS_ZONES: Natural Earth has no " + name);
    return clip.union(...feats.map((f) => polysOf(f.geometry)));
  };
  const north = [[...ZONE_LINE, [10.6, 50.5], [7.4, 50.5], ZONE_LINE[0]]];
  const atoms = {};
  for (const [k, n] of Object.entries(z.units)) atoms[k] = unit(n);
  atoms.BWN = clip.intersection(atoms.BW, [north]); atoms.BWS = clip.difference(atoms.BW, [north]); delete atoms.BW;
  atoms.LI = clip.intersection(atoms.BY, [[LINDAU]]); atoms.BY = clip.difference(atoms.BY, [[LINDAU]]);
  const keys = Object.keys(atoms);
  // A shape cut into the atoms; land outside every atom (along the coasts and outer borders,
  // where CShapes and Natural Earth differ) goes, piece by piece, to the nearest one.
  const split = (polys) => {
    const out = {};
    for (const k of keys) out[k] = clip.intersection(polys, atoms[k]);
    const pts = keys.map((k) => atoms[k].flatMap((poly) => poly[0]));
    const nearest = (c) => { let best = 0, bd = Infinity; pts.forEach((list, i) => { const kx = Math.cos((c[1] * Math.PI) / 180); for (const q of list) { const d = ((q[0] - c[0]) * kx) ** 2 + (q[1] - c[1]) ** 2; if (d < bd) { bd = d; best = i; } } }); return keys[best]; };
    for (const q of clip.difference(polys, ...keys.map((k) => atoms[k]))) {
      const ring = q[0], c = [ring.reduce((t, v) => t + v[0], 0) / ring.length, ring.reduce((t, v) => t + v[1], 0) / ring.length];
      const k = nearest(c);
      out[k] = clip.union(out[k], [q]);
    }
    return out;
  };
  // The Soviet zone likewise: its own colour (East Germany's, from 1949), and no capital (CShapes
  // gives it East Berlin).
  rows = rows.map((r) => (String(r.p.gwcode) === z.soviet && r.p.status === "occupied" ? { ...r, p: { ...r.p, owner: z.soviet, capname: null } } : r));
  const occ = rows.filter((r) => String(r.p.gwcode) === z.gw && r.p.start === z.from && r.p.end === z.to);
  const fed = rows.filter((r) => String(r.p.gwcode) === z.gw && r.p.start === isoAdd(z.to, 1));
  if (occ.length !== 1 || fed.length !== 1) throw new Error("CS_ZONES: expected one occupied and one following span of " + z.gw);
  const occParts = split(polysOf(occ[0].geometry)), fedParts = split(polysOf(fed[0].geometry));
  const out = rows.filter((r) => r !== occ[0] && r !== fed[0]);
  const geom = (parts, ks) => ({ type: "MultiPolygon", coordinates: rewind(clip.union(...ks.map((k) => parts[k]))) });
  for (const zone of z.zones) zone.periods.forEach(([a, b, ks], i) => {
    const cap = zone.cap ? { capname: zone.cap[0], caplong: zone.cap[1], caplat: zone.cap[2] } : { capname: null };
    // A zone is its own owner, so it takes a colour of its own: in its occupier's, the British zone
    // would share Denmark's colour, and Denmark would change colour for those four years.
    const gw = z.gw + ":" + zone.name, owner = zone.status === "occupied" ? gw : zone.owner;
    out.push({ p: { ...occ[0].p, ...cap, gwcode: gw, country_name: zone.name, status: zone.status, owner, start: a, end: b }, geometry: geom(occParts, ks) });
  });
  const saar = z.zones.find((x) => x.name === "Saar Protectorate");
  out.push({ p: { ...fed[0].p, capname: saar.cap[0], caplong: saar.cap[1], caplat: saar.cap[2], gwcode: z.gw + ":" + saar.name, country_name: saar.name, status: saar.status, owner: saar.owner, start: isoAdd(z.to, 1), end: z.saarUntil }, geometry: geom(fedParts, ["SL"]) });
  out.push({ p: { ...fed[0].p, end: z.saarUntil }, geometry: geom(fedParts, keys.filter((k) => k !== "SL")) });
  out.push({ p: { ...fed[0].p, start: isoAdd(z.saarUntil, 1) }, geometry: fed[0].geometry });
  console.log("CS_ZONES: the western zones of 1945 to 1949 and the Saar until " + z.saarUntil + ": " + z.zones.map((x) => x.name + " " + x.periods.map(([, , ks]) => Math.round(km2Of(rewind(clip.union(...ks.map((k) => occParts[k]))))) + " km²").join(", ")).join("; "));
  return out;
};
// CShapes draws the states of a war at their lawful borders, so the land held by an enemy is drawn as
// its own state's. tools/occupations.json gives the occupations of the First World War: zones, each
// held by one state (`by`) over the land of others (`of`), for periods whose area is a polygon of the
// occupier's side of the front (`areas`, with the towns its points stand for). For each day a zone
// holds, the occupied state's CShapes span is cut by the area: the part inside becomes a span of the
// zone, under its name, occupied by `by`, and the rest stays the state's. Zones are cut in the order
// given, each from what the earlier ones leave. A span's capital goes with the part that holds it;
// the other part has the zone's own seat (`cap`) or none.
const OCC_PATH = resolve(here, "occupations.json");
const OCC = existsSync(OCC_PATH) ? JSON.parse(readFileSync(OCC_PATH, "utf8")) : { zones: [], areas: {} };
// The wartime occupations are drawn in the zones of control (tools/ww1-control.mjs), not on the main map,
// which keeps the states at their lawful borders until the armistices. Only the occupations that went on
// after them are cut here, from the day given (null for the whole zone): Mesopotamia and the Occupied Enemy
// Territory Administration from the armistice of Mudros, Italy's and France's hold on Albania from the day
// after Compiègne, and the zones that began after the war.
const OCC_ON_MAP = {
  "mesopotamia": "1918-10-31", "oeta": "1918-10-31", "oeta-west": "1918-10-31", "albania-it": "1918-11-12", "albania-fr": "1918-11-12",
  "italy-1918": null, "dalmatia": null, "constantinople": null, "alsace-lorraine": null, "rhineland": null, "saar": null
};
// A zone drawn on the main map gives its article to the shapes of its name ("Occupied Rhineland"). A zone that is only in
// the zones of control does not: the zone of 1918 named "Ukraine" gave "1918 Central Powers occupation of Ukraine" to
// every shape named Ukraine, to this day, and Lithuania's gave it "Kingdom of Lithuania (1918)" (Noah, 25 December 2026,
// of the picture on Ukraine's card in 2018: "why is this the image of ukraine in 2018"; zone-titles.test.mjs).
for (const z of OCC.zones) if (z.wiki && z.key in OCC_ON_MAP) CS_WIKI[z.name] = z.wiki;
const OCC_MAP = OCC.zones.filter((z) => z.key in OCC_ON_MAP).map((z) => {
  const from = OCC_ON_MAP[z.key];
  return { ...z, periods: z.periods.filter((p) => !from || p.to >= from).map((p) => (from && p.from < from ? { ...p, from } : p)) };
}).filter((z) => z.periods.length);
const csOccupy = (rows) => {
  const areaPolys = new Map();
  const area = (key) => {
    if (areaPolys.has(key)) return areaPolys.get(key);
    const a = OCC.areas[key];
    if (!a) throw new Error("occupations.json: no area " + key);
    // An area is a ring, rings, or polygons with holes ([outer, hole, ...]), as [longitude, latitude, place].
    const closed = (ring) => {
      const pts = ring.map((p) => [p[0], p[1]]);
      if (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1]) pts.push(pts[0]);
      return pts;
    };
    // `ne` adds Natural Earth's divisions ({adm0, units}), and `minus` takes a ring away.
    const parts = a.polys ? a.polys.map((poly) => poly.map(closed)) : a.rings || a.ring ? (a.rings || [a.ring]).map((ring) => [closed(ring)]) : [];
    if (a.ne) {
      const units = neAll.filter((f) => f.properties.adm0_a3 === a.ne.adm0 && a.ne.units.includes(f.properties.name));
      if (units.length !== a.ne.units.length) throw new Error("occupations.json: area " + key + " has " + units.length + " of " + a.ne.units.length + " Natural Earth units");
      for (const f of units) parts.push(...rewind(polysOf(f.geometry)));
    }
    let polys = rewind(clip.union(...parts));
    if (a.minus) polys = rewind(clip.difference(polys, [[closed(a.minus)]]));
    areaPolys.set(key, polys);
    return polys;
  };
  // `rest` applies to a state with no zone on the main map too (Serbia and Montenegro, whose zones are only in the zones of control).
  const codes = new Set(OCC_MAP.flatMap((z) => z.of).concat((OCC.rest || []).map((x) => x.of)));
  const out = rows.filter((r) => !codes.has(String(r.p.gwcode)));
  const inPolys = (polys, pt) => d3.geoContains({ type: "MultiPolygon", coordinates: polys }, pt);
  let made = 0;
  for (const r of rows) {
    const code = String(r.p.gwcode);
    if (!codes.has(code)) continue;
    const periods = [];
    OCC_MAP.forEach((z, zi) => { if (z.of.includes(code)) for (const p of z.periods) if (p.to >= r.p.start && p.from <= r.p.end) periods.push({ z, zi, ...p }); });
    if (!periods.length && !(OCC.rest || []).some((x) => x.of === code && x.to >= r.p.start && x.from <= r.p.end)) { out.push(r); continue; }
    // The span's days, cut at every day a period starts or ends.
    const cuts = new Set([r.p.start]);
    for (const p of periods.concat((OCC.rest || []).filter((x) => x.of === code))) { if (p.from > r.p.start && p.from <= r.p.end) cuts.add(p.from); const after = isoAdd(p.to, 1); if (after > r.p.start && after <= r.p.end) cuts.add(after); }
    const starts = [...cuts].sort();
    starts.forEach((a, k) => {
      const b = k + 1 < starts.length ? isoAdd(starts[k + 1], -1) : r.p.end;
      let rest = rewind(polysOf(r.geometry));
      const pieces = [];
      for (const p of periods.filter((p) => p.from <= a && b <= p.to).sort((x, y) => x.zi - y.zi)) {
        // Pieces under the zone's minimum (100 km² unless it says) are slivers where a front follows a border.
        const ar = area(p.area), part = rewind(clip.intersection(rest, ar)).filter((q) => polyKm2(q) >= (p.z.min_km2 ?? 100));
        if (!part.length) continue;
        rest = rewind(clip.difference(rest, part)).filter((q) => polyKm2(q) >= 1);
        pieces.push({ z: p.z, polys: part });
      }
      // When all the state has left is slivers along the lines (Serbia from November 1915), they go to its largest zone.
      if (pieces.length && rest.length && km2Of(rest) < 100) {
        const big = pieces.reduce((x, y) => (km2Of(y.polys) > km2Of(x.polys) ? y : x));
        try { big.polys = rewind(clip.union(big.polys, rest)); rest = []; } catch (e) {}
      }
      const capHere = r.p.capname && r.p.caplong != null && inPolys(rest, [r.p.caplong, r.p.caplat]);
      for (const { z, polys } of pieces) {
        const holdsCap = r.p.capname && r.p.caplong != null && inPolys(polys, [r.p.caplong, r.p.caplat]);
        const cap = z.cap ? { capname: z.cap[0], caplong: z.cap[1], caplat: z.cap[2] } : holdsCap ? {} : { capname: null };
        out.push({ p: { ...r.p, ...cap, gwcode: code + ":" + z.key, country_name: z.name, status: z.status || "occupied", owner: z.by || "", start: a, end: b }, geometry: { type: "MultiPolygon", coordinates: polys } });
        made++;
      }
      // `rest` gives the state's own status for the land no zone holds, where CShapes counts the whole
      // state occupied (Serbia and Montenegro), for the days it lists.
      const own = (OCC.rest || []).find((x) => x.of === code && x.from <= a && b <= x.to);
      const status = own ? { status: own.status, owner: own.owner } : {};
      // A zone that took the capital may say where the state's seat was meanwhile (`seat`: the occupied capital itself, where the
      // government stayed, or another town); otherwise the land left has no capital from CShapes.
      const seat = !capHere && pieces.length ? pieces.flatMap(({ z }) => z.seat || []).find((x) => x.from <= a && a <= x.to) : null;
      const restCap = capHere || !pieces.length ? {} : seat ? (seat.cap ? { capname: seat.cap[0], caplong: seat.cap[1], caplat: seat.cap[2] } : {}) : { capname: null };
      if (rest.length) out.push({ p: { ...r.p, ...status, ...restCap, start: a, end: b }, geometry: pieces.length ? { type: "MultiPolygon", coordinates: rest } : r.geometry });
    });
  }
  // A zone's span is cut wherever any zone of the same state changes, and wherever the state's CShapes
  // span does, so the card's "Borders from" and "until" would give days on which the zone did not change
  // (the Rhineland on 15 June 1920, when North Schleswig went to Denmark). Following spans of a zone whose
  // details are the same and whose shapes differ by under 1 km² are joined.
  const same = (x, y) => {
    const kx = Object.keys(x.p).filter((k) => k !== "start" && k !== "end");
    if (kx.length !== Object.keys(y.p).length - 2 || kx.some((k) => x.p[k] !== y.p[k])) return false;
    try { return km2Of(rewind(clip.xor(x.geometry.coordinates, y.geometry.coordinates))) < 1; } catch (e) { return false; }
  };
  const zoneRows = new Map(), kept = [];
  for (const r of out) {
    if (!String(r.p.gwcode).includes(":")) { kept.push(r); continue; }
    if (!zoneRows.has(r.p.gwcode)) zoneRows.set(r.p.gwcode, []);
    zoneRows.get(r.p.gwcode).push(r);
  }
  let joined = 0;
  for (const list of zoneRows.values()) {
    list.sort((x, y) => (x.p.start < y.p.start ? -1 : 1));
    let cur = list[0];
    for (const r of list.slice(1)) {
      if (isoAdd(cur.p.end, 1) === r.p.start && same(cur, r)) { cur = { ...cur, p: { ...cur.p, end: r.p.end } }; joined++; continue; }
      kept.push(cur);
      cur = r;
    }
    kept.push(cur);
  }
  console.log("occupations: " + OCC_MAP.length + " zones, " + (made - joined) + " spans of occupied land (" + joined + " joined to the span before, unchanged)");
  return kept;
};
const csAll = csOccupy(csZones(csRedraw(csWithExtras(csRaw))));
// A fast build keeps only the shapes whose box meets its own (CHRONIA_BOX), and those of the states that rule them, whose names the
// rows' owners are read from.
const csRulers = FAST_MODERN ? new Set(csAll.filter((r) => naKeep(r.geometry)).map((r) => String(r.p.owner))) : null;
for (const r of csAll) {
  if (FAST_MODERN && !naKeep(r.geometry) && !csRulers.has(String(r.p.gwcode))) continue;
  const p = r.p, start = dayOf(p.start), end = p.end >= CS_TO ? -1 : dayOf(p.end);
  const cuts = (CS_NAMES[p.country_name] || []).map(([d]) => dayOf(d)).filter((d) => d > start && (end < 0 || d <= end));
  const bounds = [start, ...cuts];
  bounds.forEach((s0, k) => {
    const e0 = k + 1 < bounds.length ? bounds[k + 1] - 1 : end;
    csParts.push({ p, geometry: r.geometry, start: s0, end: e0, name: csNameAt(p.country_name, s0) });
  });
}
{
  const endDay = dayOf(CS_TO);
  let list = csParts.map((r) => withBox({ cs: r, name: r.name, first: r.start, last: r.end < 0 ? endDay : r.end, polys: rewind(polysOf(r.geometry)) }));
  const csOnly = list.slice();
  const fills = [], csNames = new Set(csOnly.map((x) => x.name));
  let twins = 0;
  const clioEnd = clioSpans.reduce((m, s) => Math.max(m, s.last), -Infinity);
  for (const s of clioSpans) {
    const twin = CLIO_TWIN[s.name] || null;
    if (s.last < 1886 || CLIO_MODERN_DROP.has(s.name) || (!twin && lineageNames(s.name).some((n) => csNames.has(n)))) continue;
    const first = s.first >= 1886 ? dayOf(s.first + "-01-01") : 0, last = s.last >= clioEnd ? endDay : Math.min(endDay, dayOf(s.last + "-12-31"));
    if (last < first) continue;
    const whole = km2Of(s.polys), box = boxOf(s.polys);
    for (const r of cutOver(s.polys, box, first, last, csOnly, cellOpt(s.polys, 0.75))) {
      const kept = keepRemnant(r.polys, whole, 0.5);
      if (!kept.length) continue;
      if (twin) twins++;
      const owned = !twin && !s.ruler ? CLIO_MODERN_RULER[s.name] || "" : "";
      fills.push(withBox({ name: twin || s.name, ruler: twin ? "" : s.ruler || owned, part: "", people: 0, b: 2, loose: !twin && !s.ruler && !owned, status: twin ? 0 : owned ? 5 : s.status, first: r.first, last: r.last, polys: kept, wiki: twin ? csWiki(twin, s.first) : s.wiki, src: "clio" }));
    }
  }
  list = list.concat(fills);
  list = addSmall(list, (from, to) => {
    const a = Math.max(0, dayOf(from)), b = Math.min(endDay, dayOf(to));
    return b < a ? null : [a, b];
  }, (h) => h.name);
  const backEdits = [];
  let backs = 0;
  for (const bk of CS_BACK) {
    const rows = csOnly.filter((x) => String(x.cs.p.gwcode) === bk.gw).sort((a, b) => a.first - b.first);
    if (!rows.length && FAST_MODERN) continue;
    if (!rows.length) throw new Error("CS_BACK: no CShapes span for " + bk.gw);
    const polys = rows[0].polys, whole = km2Of(polys), box = boxOf(polys), width = widthOf(polys);
    bk.names.forEach(([from, name, status, ruler, wiki], k) => {
      const a = dayOf(from), b = k + 1 < bk.names.length ? dayOf(bk.names[k + 1][0]) - 1 : dayOf(bk.until);
      for (const r of cutOver(polys, box, a, b, list, cellOpt(polys, 0))) {
        const kept = keepRemnant(r.polys, whole, 1, width);
        if (!kept.length) continue;
        const home = list.filter((x) => x.cs && x.name === name && x.first <= r.last && r.first <= x.last);
        if (home.length) { home.forEach((x) => backEdits.push({ base: x, first: Math.max(r.first, x.first), last: Math.min(r.last, x.last), polys: kept, add: true })); continue; }
        list.push(withBox({ name, ruler, part: "", people: 0, b: 2, status, first: r.first, last: r.last, polys: kept, wiki: wiki || name, src: "back" }));
        backs++;
      }
    });
  }
  list = reshape(list, backEdits, false);
  const hbFiles = readdirSync(source).map((f) => ({ f, y: yearOf(f) })).filter((x) => x.y !== null && x.y >= HB_MODERN_FROM).sort((a, b) => a.y - b.y);
  const hbEdits = [], hbFills = [], skipCuts = HB_MODERN_SKIP.map((s) => dayOf(s.until) + 1);
  const inBox = (poly, b) => poly[0].every((q) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]);
  hbFiles.forEach(({ f, y }, k) => {
    const y0 = k ? Math.ceil((hbFiles[k - 1].y + y) / 2) : 1886, y1 = k + 1 < hbFiles.length ? Math.ceil((y + hbFiles[k + 1].y) / 2) - 1 : +CS_TO.slice(0, 4);
    const a = Math.max(0, dayOf(y0 + "-01-01")), b = Math.min(endDay, dayOf(y1 + "-12-31"));
    if (b < a) return;
    console.log("filling from the map of " + y + " (" + y0 + " to " + y1 + "), " + Math.round(process.uptime()) + " s");
    for (const ft of readHb(f, y).feats) {
      const p = ft.properties;
      if (!p.name) continue;
      const polys = rewind(polysOf(ft.geometry)), whole = km2Of(polys), box = boxOf(polys);
      if (!(whole > 0) || isPeople(p.name, p.ruler, y, [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2])) continue;
      const drop = HB_MODERN_DROP.filter(([n]) => n === p.name).map(([, bx]) => bx || [-180, -90, 180, 90]);
      const opt = cellOpt(polys, 0.97);
      opt.whole = whole;
      opt.cuts = skipCuts;
      for (const r of cutOver(polys, box, a, b, list, opt)) {
        const pieces = r.polys.filter((q) => !drop.some((bx) => inBox(q, bx)) && !HB_MODERN_SKIP.some((s) => r.last <= dayOf(s.until) && inBox(q, s.box)));
        if (!pieces.length) continue;
        if (r.owner) {
          const kept = pieces.filter(bigPiece);
          if (kept.length) hbEdits.push({ base: r.owner, first: r.first, last: r.last, polys: kept, add: true, from: p.name, y });
          continue;
        }
        const kept = keepRemnant(pieces, whole, 1, widthOf(polys));
        if (kept.length) hbFills.push(withBox({ name: p.name, ruler: p.ruler, part: p.part, people: 0, b: p.b, loose: !p.ruler, status: p.ruler ? 5 : 0, first: r.first, last: r.last, polys: kept, wiki: wikiFor(p.name, y), src: "hb" }));
      }
    }
  });
  const added = new Map();
  hbEdits.forEach((e) => { const k = e.base.name + " <- " + e.from + " " + e.y; added.set(k, Math.max(added.get(k) || 0, km2Of(e.polys))); });
  console.log("from 1886: " + backs + " spans backfilled from later CShapes shapes, " + backEdits.length + " pieces added to CShapes spans by them; " + hbFills.length + " spans filled from historical-basemaps, " + hbEdits.length + " pieces of it added to the states that hold most of their shape: " + [...added].sort((p, q) => q[1] - p[1]).slice(0, 25).map(([k, v]) => k + " " + Math.round(v / 1000) + "k km²").join("; "));
  list = reshape(list, hbEdits, false).concat(hbFills);
  // Africa's own states and peoples of 1885 (africa1885 left them their land the rows of 1886 leave blank) go on from 1886 on the
  // land that no CShapes shape and no fill above holds, each piece until a shape or a fill reaches it, and to AFRICA_CARRY_TO at the
  // latest (Noah, 6 December 2026, the review of Africa from 1885 to 1910). A people stays a people (hatched; the rows of 1886 on
  // carry the flag since then). The Ottoman Empire's pieces join CShapes' Ottoman spans.
  {
    const carryTo = Math.min(endDay, dayOf(AFRICA_CARRY_TO)), csLine = (n) => lineageNames(n).some((m) => csNames.has(m));
    const names = { has: (n) => csLine(n) };
    const carryEdits = [], carried = [];
    for (const s of dated) {
      // A span of 1885 from a row of 1886 (src "seam") goes on too: from the second build on, the carried spans' own rows of 1886
      // come back that way (prev1886), and the land africa1885 left them is the rest.
      if (s.first > 1885 || s.last < 1885 || !s.polys || !africaCarries(s, names)) continue;
      // Not on the partition's land (PART.mask), which addPartition draws from 1886, below.
      const polys = offPartition(s.polys.filter((q) => { const pt = innerPoint(q); return pt && ringHas(AFRICA, pt[0], pt[1]); }));
      if (!polys.length) continue;
      const whole = km2Of(polys), box = boxOf(polys), width = widthOf(polys);
      // Cut by the shapes themselves, not by the cells they touch: a small people's every cell meets a colony's, and the cells' rule
      // (cellOpt's drop) could take a whole people away.
      for (const r of cutOver(polys, box, 0, carryTo, list, cellOpt(polys, 0))) {
        const kept = keepRemnant(r.polys, whole, 1, width);
        if (!kept.length) continue;
        if (csLine(s.name)) {
          const kin = new Set(lineageNames(s.name)), homes = list.filter((x) => x.cs && kin.has(x.name) && x.first <= r.last && r.first <= x.last);
          homes.forEach((x) => carryEdits.push({ base: x, first: Math.max(r.first, x.first), last: Math.min(r.last, x.last), polys: kept, add: true }));
          if (homes.length) continue;
        }
        carried.push(withBox({ name: s.name, ruler: s.ruler || "", part: s.part || "", people: s.people ? 1 : 0, b: s.b, loose: !s.ruler && !s.people, status: s.ruler ? s.status : 0, first: r.first, last: r.last, polys: kept, wiki: s.wiki || s.name, src: s.src || "carry", ...(s.bsrc ? { bsrc: s.bsrc } : {}) }));
      }
    }
    list = reshape(list, carryEdits, false).concat(carried);
    console.log("from 1886: Africa's own states and peoples carried on land nothing else holds: " + carried.length + " spans (" + carried.filter((x) => x.people).length + " of peoples), " + carryEdits.length + " pieces added to CShapes' spans of the same state");
  }
  {
    const axisPath = resolve(here, "control/ww2-axis.json");
    if (FAST_MODERN) console.log("WW2: left out of a fast build");
    else if (!existsSync(axisPath)) console.warn("WW2: no " + axisPath + " (run build-control.mjs first), so the wartime borders are left out");
    else {
      list = applyWW2({ list, clip, csRaw, neAll, carve, withBox, rewind, polysOf, km2Of, polyKm2, boxOf, dayOf, turfBuf, endDay, axisFile: JSON.parse(readFileSync(axisPath, "utf8")) });
      console.log("WW2 done, " + Math.round(process.memoryUsage().rss / 1e6) + " MB in use, " + Math.round(process.uptime()) + " s");
    }
  }
  list = carryNames(list);
  const activeName = (name, day) => list.some((x) => x.name === name && x.first <= day && day <= x.last);
  const rulerFor = (name, day) => (!name || activeName(name, day) ? name : lineageNames(name).find((n) => activeName(n, day)) || name);
  list = fillSmallGaps(addPartition(addSouthAsia(addDisputes(resolveOverlaps(list, "from 1886"))), csNames, endDay));
  {
    const detailPath = provincesPath.replace(/provinces\.json$/, "provinces-detail.json");
    const detail = existsSync(detailPath) ? JSON.parse(readFileSync(detailPath, "utf8")) : null;
    const geom = detail ? client.merge({ ...prov, arcs: detail.arcs, transform: detail.transform }, prov.objects.provinces.geometries) : client.merge(prov, prov.objects.provinces.geometries);
    // A fast build adopts only the land in its box (CHRONIA_BOX).
    const inFast = (poly) => !FAST_MODERN || naKeep({ type: "Polygon", coordinates: poly });
    const land = geom.coordinates.filter((poly) => inFast(poly) && d3.geoArea({ type: "Polygon", coordinates: poly }) * R_KM * R_KM > 4);
    const units = [];
    // A unit drawn whole as a disputed region (REGION_OF) gives its pieces to the region.
    for (const f of neAll) for (const poly of polysOf(f.geometry)) if (inFast(poly)) units.push({ name: f.properties.admin, region: regionOfUnit(f), polys: [poly], box: boxOf([poly]) });
    const same = (unit, name) => lineageNames(NE_ADMIN[unit] || unit).includes(name);
    const { edits } = adoptLand({ list, land, clip, endDay, units, same });
    // Land the geography adds for some years only (DATED_LAND): given, for each stretch of those years, to the span that
    // holds a point of its owner's land beside it. adoptLand reads today's land, so it never sees these.
    const fineLand = JSON.parse(readFileSync(resolve(here, "../data/geography-fine.json"), "utf8")).land.fine;
    for (const dl of DATED_LAND) {
      const patch = fineLand.find((q) => q.g === dl.g && q.a && q.a.length);
      if (!patch) { console.warn("DATED_LAND: no " + dl.g + " in geography-fine.json"); continue; }
      const polys = rewind(patch.a), a = dayOf(patch.f + "-01-01"), z = Math.min(endDay, dayOf(patch.t + "-01-01") - 1);
      let n = 0;
      for (const x of list) {
        if (x.last < a || x.first > z || x.claims || x.people || !boxHit(x.box || boxOf(x.polys), [dl.by[0], dl.by[1], dl.by[0], dl.by[1]])) continue;
        if (!d3.geoContains({ type: "MultiPolygon", coordinates: x.polys }, dl.by)) continue;
        edits.push({ base: x, first: Math.max(a, x.first), last: Math.min(z, x.last), polys, add: true });
        n++;
      }
      console.log("DATED_LAND " + dl.g + ": " + n + " spans hold it from " + patch.f + " to " + patch.t);
    }
    list = pieceSpans(list, edits);
    console.log("adopting land: " + pieceSpanCount + " spans of pieces, " + Math.round(process.uptime()) + " s");
  }
  const STATUS_NAME = ["independent", "colony", "protectorate", "mandate", "occupied", "dependency", "disputed"];
  checkSrc(list, "from 1886");
  csParts.length = 0;
  for (const x of list) {
    const geometry = { type: "MultiPolygon", coordinates: x.polys };
    if (x.cs) { csParts.push({ ...x.cs, noLabel: !!x.piece, piece: !!x.piece, start: x.first, end: x.last >= endDay ? -1 : x.last, geometry, srcCode: srcOf({ ...x, nameSrc: x.name !== String(x.cs.p.country_name) ? "editors" : undefined }, false, true) }); continue; }
    const owner = x.ruler ? rulerFor(x.ruler, x.first) : "";
    const claims = x.claims ? x.claims.map((n) => rulerFor(n, x.first)) : null;
    // A state with no ruler that Cliopatria or historical-basemaps draws on land CShapes leaves blank (loose) has borders no treaty
    // had settled: dotted, as before 1886, where the same sources' outlines are dotted. Only a span that ends before 1933 (LOOSE_TO:
    // the Kingdom of Hejaz and Nejd, the last such state, became Saudi Arabia in September 1932): the fills of later maps are
    // island states, or a state of today drawn for the few days between two of CShapes' dates.
    // The colony that claims an African state's land and does not yet hold it (the partition of Africa, addPartition).
    const claimant = x.claimant ? rulerFor(x.claimant, x.first) : null;
    csParts.push({ p: { gwcode: "x:" + x.name, status: claims ? "disputed" : owner ? STATUS_NAME[x.status] : "independent" }, name: x.name, owner, claims, claimant, people: x.people ? 1 : 0, b: x.loose && !owner && !claims && x.last < LOOSE_TO ? 1 : x.b, noLabel: !!x.noLabel || !!x.piece, piece: !!x.piece, wiki: x.wiki, keep: !!x.keep, start: x.first, end: x.last >= endDay ? -1 : x.last, geometry, srcCode: srcOf(x, false, true) });
  }
  console.log("from 1886: " + Math.round(process.memoryUsage().heapUsed / 1e6) + " MB heap, " + fills.length + " spans filled from Cliopatria (" + twins + " of them under the CShapes name of the same state, from CLIO_TWIN), " + list.filter((x) => x.small).length + " small territories");
}
const byGw = new Map();
csParts.forEach((r) => { const k = String(r.p.gwcode); if (!byGw.has(k)) byGw.set(k, []); byGw.get(k).push(r); });
const activeOn = (r, day) => r.start <= day && (r.end < 0 || day <= r.end);
const ownerName = (r) => {
  if (r.owner !== undefined) return r.owner;
  const p = r.p;
  if (p.status === "independent" || p.status === "N/A" || String(p.owner) === String(p.gwcode)) return "";
  const list = byGw.get(String(p.owner)) || [];
  const hit = list.find((o) => activeOn(o, r.start)) || list.find((o) => activeOn(o, Math.max(r.start, o.start))) || list[0];
  return hit ? hit.name : "";
};
// The rows from 1886 on the tables' land joined (joinRows): those whose box lies inside the tables' land (PART.box, widened by half
// a degree for the islands close inshore), or meets it (below), but for the rows a source keeps apart (keep) and disputed land (claims).
{
  const t0 = Date.now(), before = csParts.length, last = dayOf(CS_TO);
  const box = PART.box ? [PART.box[0] - 0.5, PART.box[1] - 0.5, PART.box[2] + 0.5, PART.box[3] + 0.5] : null;
  if (box) {
    const free = (r) => !r.keep && !r.claims && r.start >= 0;
    const inside = (b) => b[0] >= box[0] && b[1] >= box[1] && b[2] <= box[2] && b[3] <= box[3], meets = (b) => !(b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3]);
    // A row that reaches past the box joins too where its polity has land inside it (5,000 km² in all its rows there, so that not every
    // row of the Ottoman Empire joins for 72 km² of scraps on the Libyan shore): CShapes' Egypt, north of the tables' 25° N, beside the
    // Nile's laid land in the Sudan; French West Africa, the Tuareg, and Agadez in the Sahara.
    const boxes = new Map(csParts.map((r) => [r, boxOf(r.geometry.coordinates)])), inKm2 = new Map();
    for (const r of csParts) if (free(r) && inside(boxes.get(r))) inKm2.set(r.name, (inKm2.get(r.name) || 0) + km2Of(r.geometry.coordinates));
    const mine = (r) => free(r) && (inside(boxes.get(r)) || (meets(boxes.get(r)) && (inKm2.get(r.name) || 0) >= 5000));
    const rest = [], items = [];
    for (const r of csParts) {
      if (!mine(r)) { rest.push(r); continue; }
      // The owner as the row will be written, fixed now, since the rows joined here are no longer CShapes' own rows of their codes.
      if (r.owner === undefined) r.owner = ownerName(r);
      items.push({ a: r.start, z: r.end < 0 ? last : r.end, polys: r.geometry.coordinates, name: r.name, labelled: !r.noLabel, piece: !!r.piece, x: r,
        cond: [r.name, r.owner, r.p.status, r.people ? 1 : 0, r.claimant || ""].join("|") });
    }
    const J = joinRows(items);
    const rows = J.rows.map((o) => {
      const base = o.x, capped = base.p.capname ? base : (o.members.find((m) => m.x.p.capname) || {}).x;
      const p = capped && capped !== base ? { ...base.p, capname: capped.p.capname, caplong: capped.p.caplong, caplat: capped.p.caplat } : base.p;
      return { ...base, p, start: o.a, end: o.z >= last ? -1 : o.z, geometry: { type: "MultiPolygon", coordinates: o.polys }, noLabel: !o.labelled || !!o.quiet, piece: o.piece, ...(o.labelPolys ? { labelGeom: { type: "MultiPolygon", coordinates: o.labelPolys } } : {}) };
    });
    csParts.length = 0;
    csParts.push(...rest, ...rows);
    byGw.clear();
    csParts.forEach((r) => { const k = String(r.p.gwcode); if (!byGw.has(k)) byGw.set(k, []); byGw.get(k).push(r); });
    console.log("rows from 1886 joined on the tables' land: " + items.length + " rows there of " + before + " become " + rows.length + " (" + J.joined + " joined into rows of the same condition, " + J.cut + " cuts where the rows of a polity beside a row change, " + J.quieted + " rows quiet beside a polity's labelled row), " + Math.round((Date.now() - t0) / 1000) + " s");
  }
}
const csFeats = csParts.map((r, i) => dissolveFeat({ type: "Feature", properties: { i, keep: !!r.keep }, geometry: r.geometry }));
NODES.clear();
nodesReady = false;
console.log("lines: " + arcsSplit + " arcs cut at the meeting points of all the files, " + arcsHealed + " joined again where nothing met, " + pointsDropped + " of those points dropped, " + twinsMerged + " twin arcs joined, " + needlesMarked + " arcs of needles listed" + (pinsKept ? ", " + pinsKept + " points kept on the borders of 1886" : ""));
const csHi = topoFor(csFeats, CS_HI_KM, CS_HI_Q, false);
// The coarse level leaves out pieces of land under 50 km² that pieceSpans added: at the zooms it is
// drawn at, the page's coast fill covers them.
const csLo = topoFor(csFeats.map((f, i) => (csParts[i].noLabel && csParts[i].piece ? { ...f, geometry: { type: "MultiPolygon", coordinates: f.geometry.coordinates.filter((q) => polyKm2(q) >= 50) } } : f)), LO_KM, LO_Q, false);
const labelMemo = new Map();
let csCapsAdded = 0;
const csRows = csParts.map((r, i) => {
  const g = csHi.objects.p.geometries[i];
  const memoKey = (r.noLabel ? "n" : "") + JSON.stringify(g.arcs || g.coordinates || null);
  let label = r.labelGeom && !r.noLabel ? undefined : labelMemo.get(memoKey);
  if (label === undefined) {
    // A label for a polity's land under several rows (the second pass above) is placed on the union of them.
    const geom = r.noLabel ? null : r.labelGeom || client.feature(csHi, g).geometry;
    label = geom ? labelOf(geom) : null;
    if (label && label[5] > BIG_KM2) {
      const spots = labelSpots(geom, label[5]);
      if (spots.length > 1) label.push(spots);
    }
    if (!r.labelGeom) labelMemo.set(memoKey, label);
  }
  const id = catId(r.name), owner = ownerName(r);
  const entry = catalogue[id];
  const y0 = yearOfDay(r.start), y1 = r.end < 0 ? +CS_TO.slice(0, 4) : yearOfDay(r.end);
  entry.cs = entry.cs ? [Math.min(entry.cs[0], y0), Math.max(entry.cs[1], y1)] : [y0, y1];
  entry.wiki.set(y0, r.wiki || csWiki(r.name, y0));
  let cap = r.p.capname ? capitalOf(String(r.p.capname), +r.p.caplong, +r.p.caplat) : null;
  // CShapes gives no capital for the shapes it doesn't draw (the small territories, the dependencies the builder adds) and for a state's
  // exclaves: such a shape takes its state's capital from Wikidata or Wikipedia, as before 1886, if the capital lies on the shape.
  if (!cap && capData && !r.claims && !r.noLabel) {
    const pick = capPicker(r.wiki || csWiki(r.name, y0), polysOf(r.geometry)), c = pick && pick(y0);
    if (c) { cap = capitalOf(CAP_NAME[c[0]] || c[0], c[1], c[2]); csCapsAdded++; }
  }
  if (r.people) entry.kind = kindOf(r.name);
  return [id, owner ? catId(owner) : -1, r.start, r.end, CS_STATUS[r.p.status] ?? 0, cap, label, String(r.p.gwcode), r.claims ? r.claims.map(catId) : null, r.b !== undefined && r.b <= 1 ? 1 : 0, r.people ? kindOf(r.name) : 0, r.claimant ? catId(r.claimant) : -1];
});
console.log("capitals from 1886: " + csCapsAdded + " shapes CShapes gives no capital took one from Wikidata or Wikipedia");
csHi.objects.p.geometries.forEach((g) => { delete g.properties; });
csLo.objects.p.geometries.forEach((g) => { delete g.properties; });
const csChanges = [...new Set(csRows.map((r) => r[2]).concat(csRows.filter((r) => r[3] >= 0).map((r) => r[3] + 1)))].sort((a, b) => a - b);
// A row of modern.json: [id, owner, first day, last day, status, capital, label], then, as far as needed, its claimants (or 0), 1 for
// dotted lines (or 0), its people's kind (or 0), and the polity number of the colony that claims it and does not yet hold it (the
// partition of Africa, since 17 December 2026).
const modernRow = (r) => {
  const tail = [r[8] || 0, r[9] ? 1 : 0, r[10] || 0, r[11] >= 0 ? r[11] : -1];
  let n = tail.length;
  while (n && (tail[n - 1] === 0 || tail[n - 1] === -1)) n--;
  return r.slice(0, 7).concat(tail.slice(0, n));
};
const writeModern = () => {
  writeFileSync(resolve(out, "modern.json"), JSON.stringify({ from: CS_FROM, to: CS_TO, rows: csRows.map(modernRow), src: csParts.map((r) => r.srcCode ?? srcOf(r.p && !String(r.p.gwcode).startsWith("x:") ? { cs: r, name: r.name, first: r.start, last: r.end } : { ...r, first: r.start, last: r.end }, false, true)), lo: csLo }));
  writeFileSync(resolve(out, "modern-hi.json"), JSON.stringify({ hi: csHi }));
};
// A fast build with CHRONIA_MODERN stops here, with what tools/africa-frame.mjs reads: the dated files, modern.json, and a short eras.json
// (the polities' names, the sources' keys, and the files' lists), with no colours and no tidying of the lines.
if (FAST_EXIT) {
  writeModern();
  writeFileSync(resolve(out, "eras.json"), JSON.stringify({ first: DATED_FROM, na: [NA_ONLY.from, NA_ONLY.to], box: NA_BOX, srcKeys: SRC_KEYS, modern: { file: "modern.json", from: CS_FROM, to: CS_TO, changes: csChanges }, dated: { from: DATED_FROM, to: DATED_TO, chunks: datedChunks.map((c) => [c.from, c.file]), changes: datedChanges, days: datedDays }, polities: catalogue.map((e) => [e.n]) }));
  copyFileSync(resolve(here, "../data/land.json"), resolve(out, "land.json"));
  console.log("fast build with the years from 1886: written to " + out + ", " + Math.round(process.uptime()) + " s");
  process.exit(0);
}

const nameKey = new Map();
const gwKey = new Map();
const baseKey = (id) => {
  const n = catalogue[id].n;
  return lineageOf.has(n) ? "L" + lineageOf.get(n) : "N" + id;
};
for (const [gw, list] of byGw) {
  const first = list.slice().sort((a, b) => a.start - b.start)[0];
  gwKey.set(gw, baseKey(catId(first.name)));
}
csRows.forEach((r) => { if (!nameKey.has(r[0]) || !lineageOf.has(catalogue[r[0]].n)) nameKey.set(r[0], gwKey.get(r[7])); });
const keyLink = new Map();
const findKey = (k) => { while (keyLink.has(k)) k = keyLink.get(k); return k; };
const rawKey = (id) => nameKey.get(id) || baseKey(id);
const keyOf = (id) => findKey(rawKey(id));
let links = 0;
const NO_LINK = new Set(["Czechoslovakia|Czech Republic"]);
const COLOUR_FROM = [["Czechoslovakia", "1945-05-08", "Czech Republic"]];
{
  const life = new Map();
  const note = (name, a, z, polys, dep) => {
    const e = life.get(name);
    if (!e) { life.set(name, { a, z, first: polys, last: polys, depA: dep, depZ: dep }); return; }
    if (a < e.a) { e.a = a; e.first = polys; e.depA = dep; }
    if (z > e.z) { e.z = z; e.last = polys; e.depZ = dep; }
  };
  for (const s of dated) if (!s.small && !s.people) note(s.name, s.first, s.last + 1, s.polys, !!s.ruler);
  csParts.forEach((r) => note(r.name, 1886 + r.start / 365.2425, 1886 + ((r.end < 0 ? dayOf(CS_TO) : r.end) + 1) / 365.2425, polysOf(r.geometry), !!(r.p && r.p.status && r.p.status !== "independent")));
  // A succession inside Europe's table of 1803 to 1885 between two states that had different colours before doesn't link them,
  // so the table leaves their colours as they were (the Electorate and the Kingdom of Hanover, say).
  let earlier = new Map();
  try { earlier = new Map(JSON.parse(readFileSync(resolve(out, "eras.json"), "utf8")).polities.filter((p) => p[1] >= 0).map((p) => [p[0], p[1]])); } catch (e) { /* no earlier build */ }
  const keepApart = (an, A, bn) => A.z >= NAPOLEONIC_FROM && A.z <= NAPOLEONIC_TO + 1 && earlier.has(an) && earlier.has(bn) && earlier.get(an) !== earlier.get(bn);
  const all = [...life.entries()];
  const ends = all.filter(([, e]) => e.z < 1886 + (dayOf(CS_TO) + 1) / 365.2425 - 0.1), starts = all.filter(([, e]) => e.a > DATED_FROM);
  const cells = new Map();
  const cellsFor = (key, polys) => { if (!cells.has(key)) { const c = cellsOf(polys); cells.set(key, { c, w: cellSum(c) }); } return cells.get(key); };
  for (const [an, A] of ends) {
    if (A.depZ) continue;
    const cands = starts.filter(([bn, B]) => bn !== an && !B.depA && Math.abs(B.a - A.z) <= 1.01);
    if (!cands.length) continue;
    const ca = cellsFor("z" + an, A.last);
    if (!ca.w) continue;
    for (const [bn, B] of cands) {
      if (NO_LINK.has(an + "|" + bn) || keepApart(an, A, bn)) continue;
      const cb = cellsFor("a" + bn, B.first);
      if (!cb.w) continue;
      let both = 0;
      for (const i of ca.c) if (cb.c.has(i)) both += cellW(i);
      if (both >= 0.6 * ca.w && both >= 0.6 * cb.w) {
        const x = findKey(rawKey(catId(an))), y = findKey(rawKey(catId(bn)));
        if (x !== y) { keyLink.set(y.startsWith("L") && !x.startsWith("L") ? x : y, y.startsWith("L") && !x.startsWith("L") ? y : x); links++; }
      }
    }
  }
}
// Umbrellas drawn in the colour of the crown they belong to: British America in Britain's; and Joseph Bonaparte's Spain, a claimant
// with no land of its own, in the colour of the French Empire, whose client it was.
const COLOUR_LINK = [[BRITISH_AMERICA, "Kingdom of Great Britain"], ["Spain under Joseph Bonaparte", "First French Empire"]];
for (const [a, b] of COLOUR_LINK) {
  if (!idOf.has(a) || !idOf.has(b)) continue;
  const x = findKey(rawKey(idOf.get(a))), y = findKey(rawKey(idOf.get(b)));
  if (x !== y) { keyLink.set(x, y); links++; }
}
const edges = new Map(), weight = new Map();
const touch = new Set();
const addTouch = (a, b) => { if (a !== b) touch.add(a < b ? a + "|" + b : b + "|" + a); };
const addEdge = (a, b, w) => {
  if (a === b) return;
  const k = a < b ? a + "|" + b : b + "|" + a;
  edges.set(k, (edges.get(k) || 0) + w);
};
const SPREAD = [[60, -15, 150, 52]], SPREAD_KM = 1500, SPREAD_W = 0.06, KEEP_COST = 30, TOUCH_YEARS = 30;
const inSpread = (lon, lat) => SPREAD.some((b) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]);
for (const [y, file] of index) {
  const data = JSON.parse(readFileSync(resolve(out, file), "utf8"));
  const geoms = data.lo.objects.p.geometries;
  const rows = data.rows;
  const hueOf = (i) => {
    const r = rows[i];
    if (!r || r[0] < 0 || r[4]) return null;
    let id = r[0];
    if (r[1] >= 0) id = r[1];
    return keyOf(id);
  };
  rows.forEach((r, i) => {
    const k = hueOf(i);
    if (!k) return;
    const a = r[5] ? r[5][5] : 0;
    weight.set(k, (weight.get(k) || 0) + a);
  });
  const nb = client.neighbors(geoms);
  nb.forEach((list, i) => {
    const a = hueOf(i);
    if (!a) return;
    list.forEach((j) => { const b = hueOf(j); if (b) { addEdge(a, b, 1); addTouch(a, b); } });
  });
  const labs = rows.map((r, i) => (hueOf(i) && r[5] ? [hueOf(i), r[5][0], r[5][1], Math.sqrt(r[5][5])] : null)).filter(Boolean);
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const A = labs[i], B = labs[j];
    if (A[0] === B[0]) continue;
    const km = d3.geoDistance([A[1], A[2]], [B[1], B[2]]) * R_KM;
    if (km < (A[3] + B[3]) * 0.75 + 250) addEdge(A[0], B[0], 0.35);
    else if (inSpread(A[1], A[2]) && inSpread(B[1], B[2]) && km < A[3] + B[3] + SPREAD_KM) addEdge(A[0], B[0], SPREAD_W);
  }
}
// Years two states touch, and the years they touch outside Europe's table of 1803 to 1885: a pair that touches only in those
// years does not hold either to another colour in the greedy pass or the repair (the colours while touching settle it for those
// years), so the table leaves the colours of the states it shares with other years as they were.
const touchYears = new Map(), touchOutside = new Map();
const outsideTable = (a, b) => Math.max(0, Math.min(b, NAPOLEONIC_FROM - 1) - a + 1) + Math.max(0, b - Math.max(a, NAPOLEONIC_TO + 1) + 1);
for (const ch of datedChunks) {
  const rows = ch.rows;
  const hueOf = (i) => (rows[i][7] || rows[i][10] ? null : keyOf(rows[i][1] >= 0 ? rows[i][1] : rows[i][0]));
  const yearsIn = (r) => Math.min(r[3], ch.to) - Math.max(r[2], ch.from) + 1;
  rows.forEach((r, i) => {
    const k = hueOf(i);
    if (k) weight.set(k, (weight.get(k) || 0) + (r[6] ? r[6][5] : 0) * Math.min(1, yearsIn(r) / 30));
  });
  const overlap = (a, b) => a[2] <= b[3] && b[2] <= a[3];
  const together = (a, b) => Math.min(a[3], b[3], ch.to) - Math.max(a[2], b[2], ch.from) + 1;
  client.neighbors(ch.lo.objects.p.geometries).forEach((list, i) => {
    list.forEach((j) => {
      if (j <= i || together(rows[i], rows[j]) <= 0) return;
      const a = hueOf(i), b = hueOf(j);
      if (!a || !b || a === b) return;
      const k = a < b ? a + "|" + b : b + "|" + a;
      touchYears.set(k, (touchYears.get(k) || 0) + together(rows[i], rows[j]));
      const a0 = Math.max(rows[i][2], rows[j][2], ch.from), b0 = Math.min(rows[i][3], rows[j][3], ch.to);
      touchOutside.set(k, (touchOutside.get(k) || 0) + outsideTable(a0, b0));
    });
  });
  const labs = rows.map((r, i) => (hueOf(i) && r[6] && inSpread(r[6][0], r[6][1]) ? [hueOf(i), r[6][0], r[6][1], Math.sqrt(r[6][5]), r] : null)).filter(Boolean);
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const A = labs[i], B = labs[j];
    if (A[0] === B[0] || !overlap(A[4], B[4])) continue;
    if (d3.geoDistance([A[1], A[2]], [B[1], B[2]]) * R_KM < A[3] + B[3] + SPREAD_KM) addEdge(A[0], B[0], SPREAD_W);
  }
}
for (const [k, y] of touchYears) { const [a, b] = k.split("|"); addEdge(a, b, Math.min(1, y / TOUCH_YEARS)); if (touchOutside.get(k)) addTouch(a, b); }
{
  const geoms = csLo.objects.p.geometries;
  const hueOf = (i) => keyOf(csRows[i][1] >= 0 ? csRows[i][1] : csRows[i][0]);
  csRows.forEach((r, i) => {
    const days = (r[3] < 0 ? dayOf(CS_TO) : r[3]) - r[2] + 1;
    const k = hueOf(i);
    weight.set(k, (weight.get(k) || 0) + (r[6] ? r[6][5] : 0) * Math.min(1, days / 3650));
  });
  const overlap = (a, b) => a[2] <= (b[3] < 0 ? Infinity : b[3]) && b[2] <= (a[3] < 0 ? Infinity : a[3]);
  client.neighbors(geoms).forEach((list, i) => {
    list.forEach((j) => { if (j > i && !csRows[i][8] && !csRows[j][8] && overlap(csRows[i], csRows[j])) { addEdge(hueOf(i), hueOf(j), 1); addTouch(hueOf(i), hueOf(j)); } });
  });
  const labs = csRows.map((r, i) => (r[6] && inSpread(r[6][0], r[6][1]) ? [hueOf(i), r[6][0], r[6][1], Math.sqrt(r[6][5]), r] : null)).filter(Boolean);
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const A = labs[i], B = labs[j];
    if (A[0] === B[0] || !overlap(A[4], B[4])) continue;
    if (d3.geoDistance([A[1], A[2]], [B[1], B[2]]) * R_KM < A[3] + B[3] + SPREAD_KM) addEdge(A[0], B[0], SPREAD_W);
  }
}
const PALETTE = 10;
const wheel = (a, b) => { const d = Math.abs(a - b) % PALETTE; return Math.min(d, PALETTE - d); };
const adj = new Map();
for (const [k, w] of edges) {
  const [a, b] = k.split("|");
  if (!adj.has(a)) adj.set(a, []);
  if (!adj.has(b)) adj.set(b, []);
  adj.get(a).push([b, w]); adj.get(b).push([a, w]);
}
const BASE_COLOURS = {
  "Afghanistan": 6, "Albania": 3, "Algeria": 1, "Andorra": 3, "Angola": 5, "Antigua and Barbuda": 9,
  "Argentina": 6, "Armenia": 6, "Australia": 0, "Austria": 2, "Azerbaijan": 4, "Bahamas": 1, "Bahrain": 6,
  "Bangladesh": 5, "Barbados": 9, "Belarus": 5, "Belgium": 0, "Belize": 0, "Benin": 5, "Bhutan": 6,
  "Bolivia": 5, "Bosnia-Herzegovina": 7, "Botswana": 9, "Brazil": 8, "Brunei": 8, "Bulgaria": 9,
  "Burkina Faso": 2, "Burundi": 6, "Cambodia": 4, "Cameroon": 4, "Canada": 9, "Cape Verde": 7,
  "Central African Republic": 8, "Chad": 3, "Chile": 3, "China": 9, "Colombia": 4,
  "Commonwealth of Dominica": 5, "Comoros": 3, "Congo": 1, "Costa Rica": 5, "Croatia": 5, "Cuba": 2,
  "Cyprus": 9, "Czech Republic": 0, "Côte d'Ivoire": 9, "Denmark": 3, "Djibouti": 3, "Dominican Republic": 4,
  "DR Congo": 2, "East Timor": 9, "Ecuador": 1, "Egypt": 0, "El Salvador": 3, "Equatorial Guinea": 6,
  "Eritrea": 8, "Estonia": 4, "Eswatini": 1, "Ethiopia": 5, "Fiji": 5, "Finland": 2, "France": 7, "Gabon": 9,
  "Gambia": 1, "Georgia": 3, "Germany": 9, "Ghana": 4, "Greece": 6, "Greenland": 3, "Grenada": 4,
  "Guatemala": 9, "Guinea": 0, "Guinea-Bissau": 2, "Guyana": 3, "Haiti": 9, "Honduras": 7, "Hungary": 1,
  "Iceland": 2, "India": 1, "Indonesia": 5, "Iran": 9, "Iraq": 5, "Ireland": 9, "Israel": 6, "Italy": 8,
  "Jamaica": 3, "Japan": 5, "Jordan": 3, "Kazakhstan": 7, "Kenya": 9, "Kosovo": 8, "Kuwait": 1,
  "Kyrgyzstan": 2, "Laos": 7, "Latvia": 9, "Lebanon": 8, "Lesotho": 3, "Liberia": 3, "Libya": 9,
  "Liechtenstein": 6, "Lithuania": 1, "Luxembourg": 8, "Madagascar": 6, "Malawi": 7, "Malaysia": 2,
  "Maldives": 5, "Mali": 6, "Malta": 4, "Mauritania": 8, "Mauritius": 0, "Mexico": 4, "Moldova": 3,
  "Monaco": 2, "Mongolia": 0, "Montenegro": 4, "Morocco": 7, "Mozambique": 8, "Myanmar": 8, "Namibia": 2,
  "Nepal": 6, "Netherlands": 1, "New Zealand": 4, "Nicaragua": 1, "Niger": 7, "Nigeria": 0, "Niue": 4,
  "North Korea": 7, "North Macedonia": 0, "Norway": 6, "Oman": 0, "Pakistan": 8, "Palau": 9, "Panama": 8,
  "Papua New Guinea": 1, "Paraguay": 0, "Peru": 9, "Philippines": 9, "Poland": 4, "Portugal": 6, "Qatar": 8,
  "Romania": 0, "Russia": 8, "Rwanda": 9, "Saint Barthelemy": 7, "Saint Kitts": 8, "Saint Kitts and Nevis": 8,
  "Saint Lucia": 1, "Saint Vincent": 2, "Samoa": 0, "San Marino": 3, "Saudi Arabia": 7, "Senegal": 5,
  "Serbia": 2, "Seychelles": 1, "Sierra Leone": 7, "Singapore": 8, "Slovakia": 7, "Slovenia": 6,
  "Solomon Islands": 5, "Somalia": 4, "South Africa": 6, "South Korea": 1, "South Sudan": 0, "Spain": 0,
  "Sri Lanka": 4, "Sudan": 1, "Suriname": 1, "Sweden": 7, "Switzerland": 3, "Syria": 4,
  "São Tomé and Príncipe": 2, "Taiwan": 6, "Tajikistan": 4, "Tanzania": 1, "Thailand": 0, "Togo": 8,
  "Tonga": 4, "Trinidad and Tobago": 6, "Tunisia": 3, "Turkey": 1, "Turkmenistan": 3,
  "Turks and Caicos Islands": 3, "Uganda": 7, "Ukraine": 6, "United Arab Emirates": 3, "United Kingdom": 3,
  "United States": 6, "Uruguay": 7, "Uzbekistan": 0, "Vanuatu": 0, "Vatican City": 4, "Venezuela": 0,
  "Vietnam": 1, "Yemen": 2, "Zambia": 0, "Zimbabwe": 4
};
const prevColor = new Map();
try {
  const prevByName = new Map(JSON.parse(readFileSync(resolve(out, "eras.json"), "utf8")).polities.filter((p) => p[1] >= 0).map((p) => [p[0], p[1]]));
  for (const [to, froms] of renamedFrom) if (!prevByName.has(to)) for (const f of froms) if (prevByName.has(f)) { prevByName.set(to, prevByName.get(f)); break; }
  [true, false].forEach((pass) => catalogue.forEach((e, id) => { const k = keyOf(id); if (!!e.cs === pass && !prevColor.has(k) && prevByName.has(e.n)) prevColor.set(k, prevByName.get(e.n)); }));
} catch (e) { console.warn("No earlier eras.json, so colours are chosen afresh"); }
const seeded = new Set();
catalogue.forEach((e, id) => { if (e.cs && Object.hasOwn(BASE_COLOURS, e.n)) { const k = keyOf(id); prevColor.set(k, BASE_COLOURS[e.n]); seeded.add(k); } });
// A tagged country's own colour is its tag's first, under all its names.
TAGS.forEach(([, cols], i) => { const k = findKey("L" + i); prevColor.set(k, cols[0]); seeded.add(k); });
const stable = (k) => prevColor.has(k);
const order = [...weight.keys()].sort((a, b) => seeded.has(b) - seeded.has(a) || stable(b) - stable(a) || weight.get(b) - weight.get(a));
const color = new Map();
const used = new Array(PALETTE).fill(0);
const costOf = (k, c) => {
  let cost = used[c] * 1e-4;
  if (prevColor.has(k) && prevColor.get(k) !== c) cost += KEEP_COST;
  for (const [n, w] of adj.get(k) || []) {
    if (!color.has(n)) continue;
    const g = wheel(c, color.get(n));
    cost += Math.min(w, 1) * (g === 0 ? 100 : g === 1 ? 6 : g === 2 ? 1 : 0);
  }
  return cost;
};
const touchAdj = new Map();
for (const p of touch) { const [a, b] = p.split("|"); if (!touchAdj.has(a)) touchAdj.set(a, []); if (!touchAdj.has(b)) touchAdj.set(b, []); touchAdj.get(a).push(b); touchAdj.get(b).push(a); }
for (const k of order) {
  const was = prevColor.get(k);
  if (was !== undefined && (seeded.has(k) || !(touchAdj.get(k) || []).some((n) => color.get(n) === was))) { color.set(k, was); used[was]++; continue; }
  let best = 0, bestCost = Infinity;
  for (let c = 0; c < PALETTE; c++) { const cost = costOf(k, c); if (cost < bestCost) { bestCost = cost; best = c; } }
  color.set(k, best);
  used[best]++;
}
const touchOf = new Map();
for (const p of touch) { const [a, b] = p.split("|"); if (!color.has(a) || !color.has(b)) continue; if (!touchOf.has(a)) touchOf.set(a, []); if (!touchOf.has(b)) touchOf.set(b, []); touchOf.get(a).push(b); touchOf.get(b).push(a); }
const namesIn = new Map();
catalogue.forEach((e, id) => { const k = keyOf(id); namesIn.set(k, (namesIn.get(k) || 0) + 1); });
const clashes = () => [...touch].filter((p) => { const [a, b] = p.split("|"); return color.has(a) && color.get(a) === color.get(b); });
const greedyList = clashes(), greedyClash = greedyList.length;
const freeFor = (k) => { const taken = new Set((touchOf.get(k) || []).map((n) => color.get(n))); return taken.size < PALETTE - (taken.has(color.get(k)) ? 0 : 1); };
const free = greedyList.filter((p) => p.split("|").some(freeFor)).length;
const keptAll = [...color].filter(([k, c]) => prevColor.get(k) === c).length, hadColour = [...color.keys()].filter((k) => prevColor.has(k)).length;
let repaired = 0;
for (let round = 0; round < 10; round++) {
  let moved = false;
  for (const p of clashes()) {
    const [a, b] = p.split("|");
    if (color.get(a) !== color.get(b)) continue;
    const sides = [a, b].filter((x) => !seeded.has(x)).sort((x, y) => (namesIn.get(x) || 0) - (namesIn.get(y) || 0) || (weight.get(x) || 0) - (weight.get(y) || 0));
    for (const k of sides) {
      const taken = new Set((touchOf.get(k) || []).map((n) => color.get(n)));
      let best = -1, bestCost = Infinity;
      for (let c = 0; c < PALETTE; c++) { if (taken.has(c)) continue; const cost = costOf(k, c); if (cost < bestCost) { bestCost = cost; best = c; } }
      if (best >= 0) { used[color.get(k)]--; color.set(k, best); used[best]++; repaired++; moved = true; break; }
    }
  }
  if (!moved) break;
}
const freeColour = (k, not) => { const taken = new Set((touchOf.get(k) || []).map((n) => color.get(n))); let best = -1, bestCost = Infinity; for (let c = 0; c < PALETTE; c++) { if (taken.has(c) || c === not) continue; const cost = costOf(k, c); if (cost < bestCost) { bestCost = cost; best = c; } } return best; };
for (const p of clashes()) {
  const [a, b] = p.split("|");
  if (color.get(a) !== color.get(b)) continue;
  let plan = null;
  for (const k of [a, b].filter((x) => !seeded.has(x))) for (let c = 0; c < PALETTE; c++) {
    if (c === color.get(k)) continue;
    const blockers = (touchOf.get(k) || []).filter((n) => color.get(n) === c);
    const moves = blockers.map((n) => [n, freeColour(n, c)]);
    if (moves.some(([, m]) => m < 0) || moves.some(([n]) => seeded.has(n) || (touchOf.get(n) || []).some((x) => blockers.includes(x)))) continue;
    const cost = moves.reduce((t, [n]) => t + (namesIn.get(n) || 0), namesIn.get(k) || 0);
    if (!plan || cost < plan.cost) plan = { k, c, moves, cost };
  }
  if (plan) { for (const [n, m] of plan.moves) { used[color.get(n)]--; color.set(n, m); used[m]++; repaired++; } used[color.get(plan.k)]--; color.set(plan.k, plan.c); used[plan.c]++; repaired++; }
}
const left = clashes();
const clash = left.length;
if (left.length) console.log("touching pairs left in one colour, with every colour taken round both, even after moving their neighbours: " + left.map((p) => p.split("|").map((k) => (catalogue[+k.slice(1)] && k[0] === "N" ? catalogue[+k.slice(1)].n : LINEAGE[+k.slice(1)] ? LINEAGE[+k.slice(1)][0] : k)).join(" and ")).join("; "));
console.log("colours: " + keptAll + " of " + hadColour + " keys with an earlier colour keep it after the greedy pass, " + greedyClash + " touching pairs in one colour (" + free + " where a free colour existed), " + repaired + " keys recoloured, " + clash + " left");

// Colours Noah chose for states with none of their own or a colour he did not want (22 November 2026): the Crown of Aragon,
// and so the subjects drawn in its colour, orange instead of the blue its name came to, which is the Holy Roman Empire's; the
// Judicate of Arborea green instead of blue.
const HISTORIC_COLOURS = { "Crown of Aragon": 1, "Judicate of Arborea": 8 };
catalogue.forEach((e, id) => { if (Object.hasOwn(HISTORIC_COLOURS, e.n)) color.set(keyOf(id), HISTORIC_COLOURS[e.n]); });
const baseColour = (id) => { const k = keyOf(id); return color.has(k) ? color.get(k) : -1; };
const colourFrom = new Map();
for (const [name, from, like] of COLOUR_FROM) colourFrom.set(catId(name), [[dayOf(from), baseColour(catId(like))]]);
const stepAt = (steps, t, base) => { let c = base; if (steps) for (const [a, k] of steps) if (t >= a) c = k; return c; };
const wheelCost = (a, b) => { const d = Math.min((a - b + PALETTE) % PALETTE, (b - a + PALETTE) % PALETTE); return d === 0 ? 100 : d === 1 ? 6 : d === 2 ? 1 : 0; };
const WINDOW_MAX_KM2 = 3e6;
// Each state's colours: its own, then two shades, which a state that has to give way to a neighbour of its colour takes in turn, the
// same one each time; any other colour only when both are taken round it (Noah asked on 12 November 2026 for each country to keep a
// tag and two or three colours of its own). A tagged country's shades are its tag's (TAGS); another state's are the palette's two
// colours nearest its own as seen (CIE Lab, from app.css's ten) that are still SHADE_MIN_DE apart from it.
const SHADE_MIN_DE = 8;
const SHADES = (() => {
  const css = readFileSync(resolve(here, "../app.css"), "utf8");
  const lab = (h) => {
    const lin = (c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
    const F = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = F((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047), y = F(r * 0.2126 + g * 0.7152 + b * 0.0722), z = F((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const L = [...Array(PALETTE).keys()].map((i) => lab(css.match(new RegExp("--ch-c" + i + ": (#[0-9a-f]{6})"))[1]));
  return L.map((a, i) => L.map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])]).filter(([j, d]) => j !== i && d >= SHADE_MIN_DE).sort((p, q) => p[1] - q[1]).slice(0, 2).map(([j]) => j));
})();
// A state's shades: its tag's second and third colours, or else SHADES's for its colour.
const shadesFor = (hue, base) => {
  const m = /^L(\d+)$/.exec(keyOf(hue));
  return m ? TAGS[+m[1]][1].filter((c) => c !== base) : base >= 0 && base < PALETTE ? SHADES[base] : [];
};
console.log("colours: shades " + SHADES.map((s, i) => i + "→" + s.join("/")).join(" "));
const winAt = (wins, t) => { let w = null; for (const x of wins) if (t >= x[0] && t <= x[1] && (!w || x[0] >= w[0])) w = x; return w; };
function windowColours(units, pairs, fixed, gap, prior) {
  const over = new Map(), size = new Map();
  units.forEach((u) => { if (u) size.set(u.hue, Math.max(size.get(u.hue) || 0, u.w)); });
  const colourAt = (hue, t) => { const w = winAt(over.get(hue) || [], t); return w ? w[2] : fixed(hue, t); };
  const adj = new Map(), byHue = new Map();
  for (const [i, j] of pairs) {
    if (!units[i] || !units[j]) continue;
    if (!adj.has(i)) adj.set(i, []); if (!adj.has(j)) adj.set(j, []);
    adj.get(i).push(j); adj.get(j).push(i);
  }
  units.forEach((u, i) => { if (u) { if (!byHue.has(u.hue)) byHue.set(u.hue, []); byHue.get(u.hue).push(i); } });
  const clashes = [];
  for (const [i, j] of pairs) {
    const A = units[i], B = units[j];
    if (!A || !B || A.hue === B.hue) continue;
    const a = Math.max(A.first, B.first), b = Math.min(A.last, B.last);
    if (a <= b) clashes.push([i, j, a, b]);
  }
  clashes.sort((x, y) => x[2] - y[2]);
  let fixedCount = 0;
  const pick = (hue, a, b) => {
    const taken = new Map();
    for (const m of byHue.get(hue) || []) {
      const me = units[m];
      if (me.last < a || me.first > b) continue;
      for (const o of adj.get(m) || []) {
        const other = units[o];
        if (other.hue === hue) continue;
        const s0 = Math.max(me.first, other.first, a), e0 = Math.min(me.last, other.last, b);
        if (s0 > e0) continue;
        for (const t of [s0, Math.floor((s0 + e0) / 2), e0]) { const c = colourAt(other.hue, t); if (c >= 0) taken.set(c, (taken.get(c) || 0) + 1); }
      }
    }
    const base = fixed(hue, a);
    for (const c of shadesFor(hue, base)) if (!taken.has(c)) return c;
    let best = -1, bestCost = Infinity;
    for (let c = 0; c < PALETTE; c++) {
      if (c === base) continue;
      let cost = 0;
      for (const [t, n] of taken) cost += wheelCost(c, t) * n;
      cost += Math.min((c - base + PALETTE) % PALETTE, (base - c + PALETTE) % PALETTE) * 0.01;
      if (cost < bestCost) { bestCost = cost; best = c; }
    }
    return best;
  };
  for (let pass = 0; pass < 2; pass++) for (const [i, j, a, b] of clashes) {
    const A = units[i], B = units[j];
    const sameAt = (t) => { const ca = colourAt(A.hue, t); return ca >= 0 && ca === colourAt(B.hue, t); };
    const at = [a, Math.floor((a + b) / 2), b].filter(sameAt);
    if (!at.length) continue;
    const under = [A, B].filter((u) => size.get(u.hue) <= WINDOW_MAX_KM2), can = under.length ? under : [A, B];
    // A side whose window of another colour runs up to the clash's first year keeps it, so the two don't swap colours where a
    // source hands over to another (Poland and Lithuania at 1444/1445, where the medieval table hands Europe to Cliopatria).
    const goesOn = can.filter((u) => (over.get(u.hue) || []).some((w) => w[2] >= 0 && w[1] >= a - 1 && w[0] < a));
    const side = goesOn.length === 1 ? goesOn[0] : can.length === 1 ? can[0] : A.free && !B.free ? A : B.free && !A.free ? B : size.get(A.hue) <= size.get(B.hue) ? A : B;
    if (!over.has(side.hue)) over.set(side.hue, []);
    const mine = over.get(side.hue), near = mine.find((w) => w[0] - gap <= b && a <= w[1] + gap);
    const was = near && near.slice();
    if (near) {
      near[0] = Math.min(near[0], a); near[1] = Math.max(near[1], b);
      near[2] = -1; near[2] = pick(side.hue, near[0], near[1]);
    }
    if (near && at.some(sameAt)) {
      near[0] = was[0]; near[1] = was[1]; near[2] = was[2];
      const w = [a, b, -1];
      mine.push(w);
      w[2] = pick(side.hue, a, b);
    } else if (!near) {
      const w = [a, b, -1];
      mine.push(w);
      w[2] = pick(side.hue, a, b);
    }
    fixedCount++;
  }
  // Where one source hands over to the other (1 January 1886), a state that has to take another colour from the first day keeps the
  // one it had just before (prior) for as long as no neighbour has it, so that it changes colour when its neighbours change and not
  // at the seam: the stretch is cut on the first day a neighbour has that colour, if that is at least a gap away.
  let carried = 0;
  if (prior) try {
    for (const [hue, wins] of over) {
      const w = wins.find((x) => x[0] <= 0 && x[2] >= 0), c = prior(hue);
      if (!w || c < 0 || c === w[2]) continue;
      let from = Infinity;
      for (const m of byHue.get(hue) || []) {
        const me = units[m];
        if (me.last < w[0] || me.first > w[1]) continue;
        for (const o of adj.get(m) || []) {
          const other = units[o];
          if (other.hue === hue) continue;
          const s0 = Math.max(me.first, other.first, w[0]), e0 = Math.min(me.last, other.last, w[1]);
          if (s0 > e0) continue;
          const ts = [...new Set([s0, Math.floor((s0 + e0) / 2), e0].concat((over.get(other.hue) || []).flatMap((x) => [x[0], x[1] + 1]).filter((t) => t > s0 && t <= e0)))].sort((p, q) => p - q);
          for (let k = 0; k < ts.length; k++) if (colourAt(other.hue, ts[k]) === c) { from = Math.min(from, k ? ts[k - 1] + 1 : s0); break; }
        }
      }
      if (from - w[0] < gap) continue;
      if (from <= w[1]) wins.push([from, w[1], w[2]]);
      w[1] = Math.min(w[1], from - 1);
      w[2] = c;
      carried++;
    }
  } catch (e) { console.warn("colours carried over the seam: left out, " + e.message); }
  return { over, count: fixedCount, carried };
}
const toSteps = (wins, base, first) => {
  const ts = [...new Set((first || []).map((x) => x[0]).concat(wins.flatMap((w) => [w[0], w[1] + 1])))].sort((x, y) => x - y);
  return ts.map((t) => { const w = winAt(wins, t); return [t, w ? w[2] : stepAt(first, t, base)]; });
};
const datedWins = (() => {
  const units = [], pairs = [];
  for (const ch of datedChunks) {
    const off = units.length;
    ch.rows.forEach((r) => units.push(r[7] || r[10] ? null : { hue: r[1] >= 0 ? r[1] : r[0], first: Math.max(r[2], ch.from), last: Math.min(r[3], ch.to), free: r[1] < 0, w: r[6] ? r[6][5] : 0 }));
    client.neighbors(ch.lo.objects.p.geometries).forEach((list, i) => list.forEach((j) => { if (j > i) pairs.push([off + i, off + j]); }));
  }
  return windowColours(units, pairs, (hue) => baseColour(hue), 10);
})();
const modernWins = (() => {
  const units = csRows.map((r) => (r[8] ? null : { hue: r[1] >= 0 ? r[1] : r[0], first: r[2], last: r[3] < 0 ? dayOf(CS_TO) : r[3], free: r[1] < 0, w: r[6] ? r[6][5] : 0 }));
  const pairs = [];
  client.neighbors(csLo.objects.p.geometries).forEach((list, i) => list.forEach((j) => { if (j > i) pairs.push([i, j]); }));
  return windowColours(units, pairs, (hue, t) => stepAt(colourFrom.get(hue), t, baseColour(hue)), 3650, (hue) => { const w = winAt(datedWins.over.get(hue) || [], DATED_TO); return w ? w[2] : -1; });
})();
console.log("colours by date: " + modernWins.count + " stretches from 1886 and " + datedWins.count + " from 1400 to 1885 where a state takes another colour while it touches a neighbour of its own colour; " + modernWins.carried + " states keep their colour of 1885 past 1 January 1886");
const entries = catalogue.map((e, id) => {
  const k = keyOf(id);
  const wikis = [...new Set(e.wiki.values())];
  const steps = [];
  [...e.wiki.entries()].sort((a, b) => a[0] - b[0]).forEach(([y, t]) => { if (!steps.length || steps[steps.length - 1][1] !== t) steps.push([y, t]); });
  const wiki = wikis.length <= 1 ? wikis[0] || e.n : steps;
  const row = [e.n, color.has(k) ? color.get(k) : -1, e.years.sort((a, b) => a - b), wiki, e.kind, e.cs || null, e.dated || null];
  const base = row[1], days = modernWins.over.has(id) ? toSteps(modernWins.over.get(id), base, colourFrom.get(id)) : colourFrom.get(id) || null;
  const years = datedWins.over.has(id) ? toSteps(datedWins.over.get(id), base, null) : null;
  if (days || years) row.push(days);
  if (years) row.push(years);
  return row;
});
writeModern();
// The treaty borders before 1886 and the unsettled ones after, by polity number (see FIRM and VAGUE).
const pairIds = (names, what) => names.map((n) => { const i = idOf.get(n); if (i === undefined) console.warn(what + ": no polity named " + n); return i; }).filter((i) => i !== undefined);
const firmPairs = FIRM.map(([a, b, y0, y1]) => [pairIds(a, "FIRM"), pairIds(b, "FIRM"), y0, y1]).filter(([a, b]) => a.length && b.length);
const linePairs = SEAM_LINE.map(([a, b, y0, y1]) => [pairIds([a], "SEAM_LINE"), pairIds([b], "SEAM_LINE"), y0, y1]).filter(([a, b]) => a.length && b.length);
const vaguePairs = VAGUE.map(([a, b, d0, d1]) => [pairIds(a, "VAGUE"), pairIds(b, "VAGUE"), dayOf(d0), dayOf(d1)]).filter(([a, b]) => a.length && b.length);
console.log("borders: " + firmPairs.length + " treaty borders before 1886, " + vaguePairs.length + " unsettled ones after, " + linePairs.length + " runs of years on the line of 1886");
writeFileSync(resolve(out, "eras.json"), JSON.stringify({ first: FIRST, srcKeys: SRC_KEYS, sources: SOURCES, borders: { firm: firmPairs, vague: vaguePairs, line: linePairs }, maps: index, modern: { file: "modern.json", from: CS_FROM, to: CS_TO, changes: csChanges }, dated: { from: DATED_FROM, to: DATED_TO, chunks: datedChunks.map((c) => [c.from, c.file]), changes: datedChanges, days: datedDays }, polities: entries }));
writeFileSync(resolve(out, "tags.json"), tagsJSON() + "\n");

const landGeom = client.merge(prov, prov.objects.provinces.geometries);
let polys = landGeom.coordinates.filter((poly) => d3.geoArea({ type: "Polygon", coordinates: poly }) * R_KM * R_KM > 4);
// UCHRONIA's provinces are simplified so far that some small territories lose their land (Gibraltar's Rock was sea south of 36.14° N), and the page clips every shape to the land; so the part of a small territory's shape that the land leaves out is joined to the land beside it.
// An entry with `coast` (Hong Kong and Macau) also has the land beside it fitted to it: within so many kilometres of its shape,
// the land is the shape and Natural Earth's units of the country beside it, and other land is taken away, since the provinces'
// coast there cuts straight across the bays and the harbours (the Inner Harbour of Macau was land), which left strips of
// land outside the territory's outline along its whole coast. `onlyCoast` fits those entries alone (the finest land).
const fitSmallLand = (polys, onlyCoast, label) => {
  const added = [], cutAway = [];
  SMALL.forEach((s, i) => {
    if (onlyCoast && !s.coast) return;
    const sp = rewind(smallPolys[i]), b = boxOf(sp), near = [b[0] - 0.05, b[1] - 0.05, b[2] + 0.05, b[3] + 0.05];
    const hit = polys.map((p, k) => k).filter((k) => boxHit(boxOf([polys[k]]), near));
    const missing = hit.length ? rewind(tryClip(clip.difference, sp, rewind(clipRect(hit.map((k) => polys[k]), near))) || []) : sp;
    const km2 = km2Of(missing);
    if (km2 >= 0.5) {
      // Joined as the whole shape, not the missing part alone, whose edge along the old coast is cut afresh and so does not
      // quite meet it: the two stayed apart as pieces of land with a hairline between them (the west of Lantau).
      const joined = rewind(tryClip(clip.union, hit.map((k) => polys[k]), sp) || []);
      if (joined.length) {
        polys = polys.filter((p, k) => !hit.includes(k)).concat(joined);
        added.push((s.name || "the land of " + s.shape.c) + " " + km2.toFixed(1) + " km²");
      }
    }
    if (!s.coast) return;
    const zone = rewind(polysOf(turfBuf({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: sp } }, s.coast.km, { units: "kilometers", steps: 8 }).geometry)), zb = boxOf(zone);
    const beside = neAll.filter((f) => f.properties.adm0_a3 === s.coast.beside).map((f) => polysOf(f.geometry).filter((poly) => boxHit(boxOf([poly]), zb))).filter((ps) => ps.length);
    const spare = rewind(tryClip(clip.difference, zone, sp, ...beside) || []);
    const at = polys.map((p, k) => k).filter((k) => boxHit(boxOf([polys[k]]), zb));
    if (!spare.length || !at.length) return;
    const before = km2Of(rewind(clipRect(at.map((k) => polys[k]), zb)));
    // The neighbour's land inside the zone is Natural Earth's too, so the two meet as they do there (the provinces' coast left
    // water across the isthmus of Macau).
    const theirs = beside.length ? tryClip(clip.intersection, zone, clip.union(...beside)) : null;
    const whole = theirs && theirs.length ? tryClip(clip.union, at.map((k) => polys[k]), theirs) : null;
    const cut = tryClip(clip.difference, whole || at.map((k) => polys[k]), spare);
    if (!cut) { console.warn("land: could not fit the coast to " + s.shape.c); return; }
    // Crumbs the cut leaves (under 0.3 km²) go with it, unless they are the territory's own.
    const kept = rewind(cut).filter((poly) => polyKm2(poly) >= 0.3 || d3.geoContains({ type: "MultiPolygon", coordinates: sp }, poly[0][0]));
    polys = polys.filter((p, k) => !at.includes(k)).concat(kept);
    cutAway.push(s.shape.c + " " + (before - km2Of(rewind(clipRect(kept.filter((poly) => boxHit(boxOf([poly]), zb)), zb)))).toFixed(1) + " km²");
  });
  console.log(label + ": small territories' land added where the land left it out: " + (added.join(", ") || "none") + "; taken away beside a fitted coast: " + (cutAway.join(", ") || "none"));
  return polys;
};
polys = fillLand(fitSmallLand(polys, false, "land"), d3, "land");
const land = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: polys } }] };
const landTopo = (km, q) => {
  const t = server.topology({ land }, q);
  return client.quantize(stripZ(simplify.simplify(simplify.presimplify(t, simplify.sphericalTriangleArea), weightFor(km))), q);
};
writeFileSync(resolve(out, "land.json"), JSON.stringify({ hi: landTopo(0.6, 5e5), lo: landTopo(LO_KM, LO_Q) }));
{
  const detailPath = provincesPath.replace(/provinces\.json$/, "provinces-detail.json");
  if (detailPath === provincesPath || !existsSync(detailPath)) console.warn("UCHRONIA's provinces-detail.json not found beside provinces.json, so data/land-detail.json is not written: " + detailPath);
  else {
    const detail = JSON.parse(readFileSync(detailPath, "utf8"));
    const fineGeom = client.merge({ ...prov, arcs: detail.arcs, transform: detail.transform }, prov.objects.provinces.geometries);
    const fine = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: fillLand(fitSmallLand(fineGeom.coordinates.filter((poly) => d3.geoArea({ type: "Polygon", coordinates: poly }) * R_KM * R_KM > 4), true, "the finest land"), d3, "the finest land") } }] };
    const t = server.topology({ land: fine }, FINE_Q);
    writeFileSync(resolve(out, "land-detail.json"), JSON.stringify(client.quantize(stripZ(simplify.simplify(simplify.presimplify(t, simplify.sphericalTriangleArea), weightFor(FINE_KM))), FINE_Q)));
  }
}

const licence = resolve(source, "../LICENSE");
if (existsSync(licence)) copyFileSync(licence, resolve(out, "COPYING-historical-basemaps.txt"));
else console.warn("historical-basemaps LICENSE not found beside " + source + "; data/COPYING-historical-basemaps.txt not written");

console.log(dissolved + " spans had pieces over each other and were dissolved, " + unionDropped + " pieces could not be joined and were left out");
console.log("smoothed " + stairArcs + " stair-stepped arcs, generalized " + genArcs + " arcs of borders built from today's units");
console.log("noded " + nodesAdded + " points into edges that another shape's point lay on");
console.log("small territories: " + Math.round(smallGaps) + " km² of gaps beside Liechtenstein, Andorra, and San Marino joined to them");
console.log(index.length + " snapshot maps shown, " + dated.length + " dated spans from " + DATED_FROM + " to " + DATED_TO + " in " + datedChunks.length + " files with " + datedChanges.length + " change years, " + links + " colour links by succession, " + csRows.length + " CShapes records from 1886 with " + csChanges.length + " change dates, " + catalogue.length + " names, " + color.size + " colour keys, " + clash + " touching pairs share a colour");

// Last of all, each file's lines are tidied (tidy-lines.mjs): the slivers, gaps, and overlaps between two drawings of one border.
tidyLines(out, require, { lo: LO_KM, hi: HI_KM, modernHi: CS_HI_KM });
// And the borders listed as on the line of 1886 (SEAM_LINE) are measured against the lines as written (line-borders.mjs): the
// step's record is kept state by state, and misses a border two states' spans share inside a third state's land of 1886.
checkLineBorders(out);
