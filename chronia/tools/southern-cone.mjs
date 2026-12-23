// The Southern Cone's frontier, 1776 to 1885 (Noah, 21 and 23 December 2026: "find areas that were claimed but not controlled", and
// "please work on applying the next regions"; the survey's third: claude/chronia-claims-survey.md). The Pampas, Patagonia, the
// Araucanía, and the Argentine Chaco were their own peoples' land long after the maps of the time coloured them Spain's, Argentina's,
// and Chile's. Until 23 December 2026 the atlas did as those maps did: the Viceroyalty of the Río de la Plata held the Pampas and the
// Chaco from 1749, Chile held the Araucanía, and the sources' maps moved the frontier in three steps (1853, 1862, 1879).
//
// Here each piece of that land (a zone: tools/southern-cone-zones.py, on UCHRONIA's units) is its people's, with the state that
// claimed it as its claimant ("claim:KEY", as in Africa's tables: tools/africa-partition.mjs), until the day the state first sat on
// it: a fort line, a founded town, a campaign's end. The table holds only land that was a people's at some time from 1776; the land
// the states held before (north of the Salado, Chile north of the Biobío, Valdivia, Chiloé) keeps the sources' shapes.
//
//   - The claims. On the Atlantic side the claimant is the state at Buenos Aires under the name the map gives it in the year: the
//     Viceroyalty of the Río de la Plata from its founding (1 August 1776), the United Provinces from 1811, the Argentine
//     Confederation from 1834, and Argentina from 1862 (the sources' years, kept so that the table's land joins the land beside
//     it; the State of Buenos Aires, 1853 to 1860, claims and holds the land inside today's province). Formosa is Paraguay's claim
//     until the treaty of 3 February 1876. Spain made peace with the Mapuche at the Biobío and did not claim the Araucanía; Chile
//     claims it, and everything south to Cape Horn, from its constitution of 30 October 1822 (article 3).
//   - Control. Each date is named in D below.
//   - What is left out: Chile's rival claim to Patagonia east of the Andes (to the treaty of 23 July 1881), since a row carries
//     one claimant; Paraguay's and Bolivia's Chaco; the years after 1885 (the Chaco north of the Bermejo was not held until 1917,
//     Santa Cruz and Tierra del Fuego not until about 1900), since from 1886 the map is CShapes'; the frontier before 1776.
//
// The peoples keep the names the sources give them (Wallmapu (Mapuche), Aónikenk (Tehuelche), Günün a atük (Günün a küna), Selk'nam,
// Kawashkar, Chono, Qom, Moqoit, Weenhayek/Wichí), so their land here joins their land outside the table; the Ranquel and the Yaghan
// are named here for the first time.
import { entryOf, checkRows } from "./africa-partition.mjs";

export const SC_FROM = 1777, SC_TO = 1885, SC_OFF_KM2 = 10000, SC_KEEP_KM2 = 5000, SC_KEEP_THICK_KM = 15;
export const SC_START = "1776-08-01";
const START = SC_START, END = "1885-12-31";

const D = {
  PATAGONES: "1779-04-22",      // Francisco de Viedma founds Carmen de Patagones
  CHILE_CLAIM: "1822-10-30",    // Chile's constitution: "from Cape Horn to the desert of Atacama"
  LINE_1828: "1828-04-11",      // the line of 1828 (Junín, 25 de Mayo, Tandil), the day Bahía Blanca's fort was founded
  BULNES: "1843-09-21",         // Chile takes possession of the Strait of Magellan at Fuerte Bulnes
  ANGOL: "1862-12-07",          // Cornelio Saavedra refounds Angol; Mulchén and Lebu in the same advance
  RAWSON: "1865-09-15",         // the Welsh colony on the Chubut raises Argentina's flag at Rawson
  LINE_1869: "1870-01-01",      // the line of 1869 (Sarmiento's advance), counted from the next 1 January
  RECONQUISTA: "1872-04-27",    // Manuel Obligado founds Reconquista on the Arroyo del Rey
  PARAGUAY_TREATY: "1876-02-03", // Paraguay gives up the Chaco south of the Pilcomayo
  ALSINA: "1876-04-23",         // Levalle takes Carhué in Alsina's advance (Trenque Lauquen, Guaminí, Puán, and Italó in the same month)
  RESISTENCIA: "1878-01-27",    // the colony of Resistencia
  PUERTO_SANTA_CRUZ: "1878-12-01", // Py's squadron raises the flag at the mouth of the Santa Cruz
  TRAIGUEN: "1878-12-02",       // the line of the Traiguén
  FORMOSA: "1879-04-08",        // Fontana founds Formosa
  RIO_NEGRO: "1879-05-24",      // Roca at Choele Choel: the line of the Río Negro and the Neuquén
  TEMUCO: "1881-02-24",         // the line of the Cautín: Temuco
  VILLARRICA: "1883-01-01",     // Villarrica taken: the end of the occupation of the Araucanía
  USHUAIA: "1884-10-12",        // Laserre's squadron sets up the sub-prefecture at Ushuaia
  VICTORICA: "1885-01-01",      // Victorica's campaign to the Bermejo (October to December 1884), from the next 1 January
  SAYHUEQUE: "1885-01-01"       // Sayhueque comes in at Junín de los Andes
};

const O = {};
const own = (key, tl) => { if (O[key]) throw new Error("southerncone: owner " + key + " twice"); O[key] = tl; };
const host = (name, extra = {}) => ({ name, wiki: name, host: true, ruler: "", status: 0, people: 0, ...extra });
const people = (name, wiki = name) => ({ name, wiki, ruler: "", status: 0, people: 1 });
const free = { ruler: "", status: 0 };

// The state at Buenos Aires, by the names and years the sources' maps give it.
const VICEROYALTY = host("Viceroyalty of the Río de la Plata", { ruler: "Kingdom of Spain", status: 5 });
const UNITED = { name: "United Provinces of the Río de la Plata", wiki: "United Provinces of the Río de la Plata", ...free };
const CONFEDERATION = { name: "Argentine Confederation", wiki: "Argentine Confederation" };
const ARGENTINA = { name: "Argentina", wiki: "Argentina" };
own("ARG", [[START, VICEROYALTY], ["1811-01-01", UNITED], ["1834-01-01", CONFEDERATION], ["1862-01-01", ARGENTINA]]);
// The same inside today's province of Buenos Aires, which stood apart as the State of Buenos Aires.
own("BA", [[START, VICEROYALTY], ["1811-01-01", UNITED], ["1834-01-01", CONFEDERATION], ["1853-01-01", { name: "State of Buenos Aires", wiki: "State of Buenos Aires" }], ["1861-01-01", CONFEDERATION], ["1862-01-01", ARGENTINA]]);
own("PAR", [[START, host("Paraguay", { ruler: "Kingdom of Spain", status: 5 })], ["1811-01-01", free]]);
own("CHILE", [[D.CHILE_CLAIM, host("Chile")]]);
own("MAPUCHE", [[START, people("Wallmapu (Mapuche)")]]);
own("RANQUEL", [[START, people("Ranquel", "Ranquel")]]);
own("GUNUNA", [[START, people("Günün a atük (Günün a küna)")]]);
own("AONIKENK", [[START, people("Aónikenk (Tehuelche)")]]);
own("SELKNAM", [[START, people("Selk'nam")]]);
own("YAGHAN", [[START, people("Yaghan", "Yahgan people")]]);
own("KAWESQAR", [[START, people("Kawashkar")]]);
own("CHONO", [[START, people("Chono")]]);
own("QOM", [[START, people("Qom")]]);
own("MOQOIT", [[START, people("Moqoit")]]);
own("WICHI", [[START, people("Weenhayek/Wichí")]]);

const LAND = [];
const add = (zones, ...entries) => LAND.push([[].concat(zones), entries.join("; ")]);
// A people's land under a claim from the table's first day, then the state's from `day` (or the people's to the end of 1885).
const claimed = (who, by, day) => [START + " " + who + " claim:" + by, ...(day ? [day + " " + by] : [])];
// South of the Biobío: no claim until Chile's.
const araucania = (day) => [START + " MAPUCHE", D.CHILE_CLAIM + " MAPUCHE claim:CHILE", ...(day ? [day + " CHILE"] : [])];
const chileSouth = (who, day) => [START + " " + who, D.CHILE_CLAIM + " " + who + " claim:CHILE", ...(day ? [day + " CHILE"] : [])];

// ——— The Pampas ———
add("BA/PATAGONES", ...claimed("GUNUNA", "BA", D.PATAGONES));
add("BA/SALADO", ...claimed("MAPUCHE", "BA", D.LINE_1828));
add("BA/BAHIA", ...claimed("MAPUCHE", "BA", D.LINE_1828));
add("BA/1869", ...claimed("MAPUCHE", "BA", D.LINE_1869));
add("BA/1876", ...claimed("MAPUCHE", "BA", D.ALSINA));
add("BA/1879", ...claimed("MAPUCHE", "BA", D.RIO_NEGRO));
add("INT/1869", ...claimed("RANQUEL", "ARG", D.LINE_1869));
add(["INT/1879", "PAMPA/N"], ...claimed("RANQUEL", "ARG", D.RIO_NEGRO));
add(["PAMPA/S", "CUYO/S", "RN/N"], ...claimed("MAPUCHE", "ARG", D.RIO_NEGRO));
// ——— Patagonia ———
add("MANZANAS", ...claimed("MAPUCHE", "ARG", D.SAYHUEQUE));
add("RN/S", ...claimed("GUNUNA", "ARG", D.SAYHUEQUE));
add("CHUBUT/COLONY", ...claimed("GUNUNA", "ARG", D.RAWSON));
add("CHUBUT/N", ...claimed("GUNUNA", "ARG"));
add(["CHUBUT/S", "SANTACRUZ"], ...claimed("AONIKENK", "ARG"));
add("SANTACRUZ/PORT", ...claimed("AONIKENK", "ARG", D.PUERTO_SANTA_CRUZ));
add("TDF/N", ...claimed("SELKNAM", "ARG"));
add("TDF/USHUAIA", ...claimed("YAGHAN", "ARG", D.USHUAIA));
// ——— The Chaco ———
add("CHACO/RIVER", ...claimed("QOM", "ARG", D.RESISTENCIA));
add("CHACO/E", ...claimed("QOM", "ARG", D.VICTORICA));
add("CHACO/SW", ...claimed("MOQOIT", "ARG", D.VICTORICA));
add("CHACO/NW", ...claimed("WICHI", "ARG"));
add("SANTAFE/COAST", ...claimed("MOQOIT", "ARG", D.RECONQUISTA));
add("SANTAFE/N", ...claimed("MOQOIT", "ARG", D.VICTORICA));
add("FORMOSA/RIVER", START + " QOM claim:PAR", D.PARAGUAY_TREATY + " QOM claim:ARG", D.FORMOSA + " ARG");
add("FORMOSA/E", START + " QOM claim:PAR", D.PARAGUAY_TREATY + " QOM claim:ARG");
add("FORMOSA/W", START + " WICHI claim:PAR", D.PARAGUAY_TREATY + " WICHI claim:ARG");
// ——— The Araucanía ———
add(["CHL/ARAUCO", "CHL/BIOBIO", "CHL/MALLECO_N"], ...araucania(D.ANGOL));
add("CHL/MALLECO_M", ...araucania(D.TRAIGUEN));
add("CHL/CAUTIN_N", ...araucania(D.TEMUCO));
add("CHL/CAUTIN_S", ...araucania(D.VILLARRICA));
// ——— Chile's far south ———
add("CHL/MAGALLANES", ...chileSouth("AONIKENK", D.BULNES));
add("CHL/AYSEN_E", ...chileSouth("AONIKENK"));
add("CHL/AYSEN_W", ...chileSouth("CHONO"));
add("CHL/CHANNELS", ...chileSouth("KAWESQAR"));
add("CHL/TDF", ...chileSouth("SELKNAM"));
add("CHL/CAPE", ...chileSouth("YAGHAN"));

const DAY_MS = 86400000;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const isoOf = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);

// The rows, checked: every owner known and named on the day, dates in order, the first entry on the table's first day; a claimant
// is an owner with a name on the day, and not the land's own (checkRows).
export function scRows() {
  const rows = LAND.map(([zones, t]) => {
    const per = t.split(";").map((e) => e.trim()).filter(Boolean).map(entryOf);
    per.forEach((p, i) => {
      if (!O[p.k]) throw new Error("southerncone: no owner " + p.k + " for " + zones[0]);
      if (toDay(O[p.k][0][0]) > p.a) throw new Error("southerncone: " + p.k + " has no name on " + isoOf(p.a) + " for " + zones[0]);
      if (i && p.a <= per[i - 1].a) throw new Error("southerncone: the dates for " + zones[0] + " are out of order at " + isoOf(p.a));
      if (p.a > toDay(END)) throw new Error("southerncone: " + zones[0] + " has an entry after " + END);
      p.b = i + 1 < per.length ? per[i + 1].a - 1 : toDay(END);
    });
    if (per[0].a !== toDay(START)) throw new Error("southerncone: " + zones[0] + " does not start on " + START);
    return { zones, per };
  });
  const bad = checkRows(rows, O, "southerncone");
  if (bad.length) throw new Error(bad.join("; "));
  return rows;
}
export const scOwners = () => O;
export const scDates = () => D;
