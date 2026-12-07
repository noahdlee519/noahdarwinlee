// The Native nations of North America north of Mexico, 1445 to 1885, for the dated maps (Noah, 4 December 2026: "where and what the native
// american tribes were", and "making sure that era's changes aren't sudden or abrupt compared to before it and after it").
//
// historical-basemaps draws the nations on its maps of 1492 (Native Land's present-day nations), 1530 and 1600 (about 150 nations under the
// names of older ethnographies), 1650 to 1715 (fewer), and 1783 and 1800 (almost none), and the builder used each map for the years around it,
// so the nations changed name and shape at every join (64% of North America changed between 1514 and 1515). Here every nation has one name
// for all its years (CROSSWALK), and one shape unless it moved:
//
// - NATIONS, the table: the nations east of the Mississippi, in the Southwest, and on the southern and northern Plains whose moves,
//   dispersals, and arrivals the histories date, and the Arctic. Each span is [first year, last year, shape, options], a year being the
//   state of things on 1 July. A shape is a list of parts, joined: a source map's shape ({ map, name } or { map, names }), Cliopatria's
//   shape of a year ({ clio, year }), a country of Natural Earth ({ ne }), or a ring drawn by hand ({ ring }, longitude and latitude, about
//   10 to 30 km out, so drawn dotted); any part may be cut to the inside of other parts (within) or have them taken out (without).
// - The rest, the base: the nations of the map of 1600 (the map of 1530 draws the same), then those of 1700 and 1715 on the land the
//   earlier maps leave blank, then the nations of the map of 1492 named in FALLBACK_1492 on the land none of them draws, each under its
//   one name and each with one shape from 1445 to 1885. A base nation gives way to the table's nations in their years, and every nation
//   gives way to the colonies and states, as peoples do everywhere.
//
// The builder (naNations in build-eras.mjs) takes out every people of the sources whose land lies in REGION from 1445, draws these instead,
// and carries none of the sources' peoples into it. Dates are the standard histories' as the editors know them; a nation whose place and
// years are not known with reasonable confidence keeps its source shape, or is left out. tools/na-nations.test.mjs checks the table, and
// tools/na-frame.mjs measures the joins.

export const NATIONS_FROM = 1445, NATIONS_TO = 1885;

// North America north of Mexico, and Greenland: a nation of a source is replaced when the middle of its largest piece lies here.
export const REGION_BOX = [-170, 24, -10, 85];
// Today's border with Mexico, from the Pacific at Tijuana to El Paso and down the Rio Grande to the Gulf, to within about 20 km.
export const MEXICO_BORDER = [[-117.13, 32.53], [-114.72, 32.72], [-111.07, 31.33], [-108.21, 31.33], [-108.21, 31.78], [-106.5, 31.78], [-105.0, 30.68],
  [-104.45, 29.6], [-103.2, 28.98], [-102.4, 29.78], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.4], [-97.15, 25.95]];
export const southOfMexicoBorder = (x, y) => {
  const B = MEXICO_BORDER;
  if (x < B[0][0]) return y < B[0][1];
  if (x > B[B.length - 1][0]) return x < -96 && y < 25.95;
  for (let i = 1; i < B.length; i++) {
    const [x0, y0] = B[i - 1], [x1, y1] = B[i];
    if (x >= x0 && x <= x1) return y < y0 + ((x - x0) / (x1 - x0 || 1)) * (y1 - y0);
  }
  return false;
};
// East of 50° W only Greenland's latitudes count (not the Azores, Madeira, the Canaries, or Europe), and not Iceland.
export const inRegion = ([x, y]) => x >= REGION_BOX[0] && x <= REGION_BOX[2] && y >= REGION_BOX[1] && y <= REGION_BOX[3] && !(x > -50 && y < 59) &&
  !(x >= -25 && x <= -13 && y >= 63 && y <= 67.5) && !southOfMexicoBorder(x, y);

// The maps whose nations make the base, in order: each fills only the land the ones before it leave blank.
export const BASE_MAPS = [1600, 1700, 1715];
// Shapes of the base maps left out: the map of 1600 names the land of the Narragansett and the Wampanoag "Cusabo", a nation of South
// Carolina's coast (the table draws the three nations of southern New England instead). [map, name, box the shape's middle lies in].
export const BASE_DROP = [[1600, "Cusabo", [-74, 40, -69, 43.5]]];

// Every source name of the nations in the region, as the maps of 1492 to 1800 spell them, and its one name: the name English-language
// histories of the nation use today, in today's spelling. Names that are already right are listed in SAME.
export const CROSSWALK = {
  "Aaniiih": "Gros Ventre", "Abnaki": "Abenaki", "Acaxea": "Acaxee", "Assiniboin": "Assiniboine", "Athabascan": "Dene", "Athabaskan": "Dene",
  "Cahitas": "Cahita", "Cahulia": "Cahuilla", "Caloosahatchee culture": "Calusa", "Chtimacha": "Chitimacha", "Coahuiltec": "Coahuiltecan",
  "Conoy": "Piscataway", "Costanoan": "Ohlone", "Delaware": "Lenape", "Eyaq": "Eyak", "Flathead": "Bitterroot Salish", "Fox": "Meskwaki",
  "Guachichiles": "Guachichil", "Hopie": "Hopi", "Inupiaq": "Iñupiat", "Iowa": "Ioway", "Iroquois": "Haudenosaunee", "Irritilas": "Irritila",
  "Janabres": "Janambre", "Jicarilla": "Jicarilla Apache", "Kamia": "Kumeyaay", "Kansa": "Kaw", "Kawahsu": "Kawaiisu", "Kijkitat": "Klickitat",
  "Lipan": "Lipan Apache", "Luiseno": "Luiseño", "Mahican": "Mohican", "Maiou": "Maidu", "Menomini": "Menominee", "Mescalero": "Mescalero Apache",
  "Mi'kma'ki": "Mi'kmaq", "Missouri": "Missouria", "Montagnais Innu": "Innu", "Montana": "Montaukett", "Muskogee": "Muscogee", "Hitchiti": "Muscogee",
  "Naskapi Innu": "Innu", "Navaho": "Navajo", "Ninticoy": "Nanticoke", "Obiwa": "Ojibwe", "Oto": "Otoe", "Papago": "Tohono O'odham",
  "Pima": "Akimel O'odham", "Pocumtuk": "Pocumtuck", "Santee": "Dakota", "Serano": "Serrano", "Shoshoni": "Shoshone", "Suspiaq": "Alutiiq",
  "Susquehanna": "Susquehannock", "Tenimo": "Tenino", "Teton": "Lakota", "Thompson": "Nlakaʼpamux", "Tepehuane": "Tepehuán", "Walapai": "Hualapai",
  "Wappynger": "Wappinger", "Winebago": "Ho-Chunk", "Yakima": "Yakama", "Yankontai": "Yanktonai", "Yuma": "Quechan", "Yup'ik & Cup'ik": "Yup'ik",
  "Kwakwaka'wakw": "Kwakwakaʼwakw", "Plateau fichers and hunter gatherers": "Plateau fishers and hunter-gatherers", "Montaukett": "Montaukett",
  // The pueblos of the Rio Grande, which the map of 1600 draws as several small shapes (two of them misspelt), are drawn as one: the Pueblos.
  "Tano": "Pueblos", "Pewa": "Pueblos", "Riro": "Pueblos",
  // The map of 1600 to 1800 names the whole Arctic mainland from the Mackenzie to Hudson Bay "T'atsaot'ine" (the Yellowknives, a Dene people
  // of Great Slave Lake): north of the tree line it is the Inuit's, south of it the Dene's (the table parts it).
  "T'atsaot'ine": "Inuit", "Sahtu": "Dene", "Gros Ventre": "Gros Ventre", "Thule": "Inuit",
  // The map of 1492's names, in Native Land's spelling, for the nations it adds where the later maps draw none (FALLBACK_1492).
  "Inuvialuit": "Inuit", "Dënéndeh": "Dene", "Tłı̨chǫ Ndè": "Dene", "Denendeh (Dënësųłinë́ Nëné)": "Dene", "Akaitcho": "Dene", "Dehcho Dene": "Dene",
  "K’asho Got’ine": "Dene", "Sahtú Got’ine": "Dene", "Kaska Dena Kayeh": "Kaska", "Ktunaxa ɁamakɁis": "Ktunaxa",
  "Niitsítpiis-stahkoii ᖹᐟᒧᐧᐨᑯᐧ ᓴᐦᖾᐟ (Blackfoot / Niitsítapi ᖹᐟᒧᐧᒣᑯ)": "Blackfoot", "Secwepemcúl'ecw (Secwépemc)": "Secwepemc",
  "Esketemculeucw (Esk'etemc)": "Secwepemc", "Syilx tmixʷ (Okanagan)": "Syilx", "Okanagan": "Syilx", "Tsuu T'ina": "Tsuutʼina",
  "snʕickstx tmxʷúlaʔxʷ (Sinixt)": "Sinixt", "Tŝilhqot’in Nen": "Tsilhqotʼin", "Coast Salish": "Coast Salish", "Dakeł Keyoh (ᑕᗸᒡ ᗲᘏᑋ)": "Dakelh",
  "Lheidli T'enneh": "Dakelh", "Nłeʔkepmx Tmíxʷ (Nlaka'pamux)": "Nlakaʼpamux", "Cree": "Cree", "Ndee/Nnēē: (Western Apache)": "Western Apache",
  "San Carlos Apache": "Western Apache", "White Mountain Apache": "Western Apache", "Nuwuvi (Southern Paiute)": "Southern Paiute", "Stoney": "Stoney Nakoda",
  "Nüwüwü (Chemehuevi)": "Chemehuevi", "S’atsoyaha (Yuchi)": "Yuchi", "Yakama": "Yakama", "Teslin Tlingit Council (Yukon)": "Tlingit",
  "Teslin Tlingit Council (BC)": "Tlingit", "Newe (Western Shoshone)": "Shoshone", "Cow Creek Umpqua": "Umpqua", "St̓át̓imc Tmicw (St'at'imc)": "Stʼatʼimc",
  "Lil'wat": "Stʼatʼimc", "Tāłtān Konelīne (Tahltan)": "Tahltan", "Menominee": "Menominee", "Pit River": "Achomawi", "Achumawi": "Achomawi",
  "Xawiƚƚ kwñchawaay (Cocopah)": "Cocopah", "Kwakwaka’wakw": "Kwakwakaʼwakw", "We Wai Kai": "Kwakwakaʼwakw", "Da’naxda’xw Awaetlatla": "Kwakwakaʼwakw",
  "Cowlitz": "Cowlitz", "Shasta": "Shasta", "S’ólh Téméxw (Stó:lō)": "Stó:lō", "Molalla": "Molalla", "Wašišiw Ɂítdeʔ (Washoe)": "Washoe",
  "Klamath": "Klamath", "Hopitutskwa": "Hopi", "Tolowa Dee-ni’": "Tolowa", "Chahta Yakni (Choctaw)": "Choctaw", "Wintʰu• Po•m (Northern Wintu)": "Wintu",
  "Nuxalk": "Nuxalk", "O'odham Jeweḍ": "Tohono O'odham", "Kumeyaay": "Kumeyaay", "Yavapaiv Apache": "Yavapai", "Numu (Northern Paiute)": "Northern Paiute",
  "Homalco": "Coast Salish", "Stillaguamish": "Coast Salish", "Sauk Suiattle": "Coast Salish", "Tulalip": "Coast Salish", "Takelma": "Takelma",
  "Shiwinna (Zuni)": "Zuni", "Chehalis": "Chehalis", "Schitsu’umsh (Coeur d’Alene)": "Coeur d'Alene", "Palouse": "Palouse", "Piipaash (Maricopa)": "Maricopa",
  "np̓əšqʷáw̓səxʷ (Wenatchi)": "Wenatchi", "Pipa Aha Macav (Mojave)": "Mohave", "Chinook": "Chinook", "Tutelo": "Tutelo", "Modoc": "Modoc",
  "Inuit": "Inuit",
  // The map of 1492's names for nations the table draws (so the map of 1492 adds nothing under them).
  "Kaskaskia": "Illinois", "Shawandasse Tula (Shawanwaki/Shawnee)": "Shawnee", "Myaamia": "Miami", "Anishinabewaki ᐊᓂᔑᓈᐯᐗᑭ": "Ojibwe",
  "Kiikaapoi (Kickapoo)": "Kickapoo", "Skaruhreh/Tuscarora (North Carolina)": "Tuscarora", "ᏣᎳᎫᏪᏘᏱ Tsalaguwetiyi (Cherokee, East)": "Cherokee",
  "Jicarilla Apache": "Jicarilla Apache", "Pueblos": "Pueblos", "Ho-de-no-sau-nee-ga (Haudenosaunee)": "Haudenosaunee", "Nʉmʉnʉʉ (Comanche)": "Comanche",
  "Očhéthi Šakówiŋ": "Dakota", "Mississauga": "Ojibwe", "Wendake-Nionwentsïo": "Wendat", "Huron": "Wendat", "Osage": "Osage"
};
// Names the sources already spell as the histories do.
export const SAME = ["Alabama", "Apache", "Apalachee", "Arapaho", "Arikara", "Atakapa", "Beothuk", "Biloxi", "Blackfoot", "Caddo", "Catawba", "Cayuse",
  "Chatot", "Cherokee", "Cheyenne", "Chickasaw", "Chiricahua", "Chisos", "Choctaw", "Chumash", "Cochimí", "Comanche", "Crow", "Cusabo", "Erie",
  "Guachimis", "Havasupai", "Houma", "Illinois", "Kalapuya", "Kalispel", "Karankawa", "Kiowa", "Knucati", "Lagunero", "Mandan", "Massachusett", "Miami",
  "Miwok", "Natchez", "Naniaho", "Nez Perce", "Northern Paiute", "Omaha", "Patwin", "Pawnee", "Pennacook", "Pomo", "Ponca", "Potawatomi", "Quapaw",
  "Saunan", "Shawnee", "Southern Paiute", "Spokane", "Subarctic forest hunter-gatherers", "Tamalipueca", "Tancalba", "Timucua", "Toboso", "Tonkawa",
  "Tunica", "Umatilla", "Ute", "Wichita", "Yankton", "Yavapai", "Yokuts", "Yuchi", "Zuni", "Haudenosaunee"];
const SAME_SET = new Set(SAME);
export const oneName = (name) => (Object.hasOwn(CROSSWALK, name) ? CROSSWALK[name] : SAME_SET.has(name) ? name : null);

// The nations of the map of 1492 that fill land the maps of 1600 to 1715 leave blank (the far north, the Plateau, and the Pacific coast),
// only pieces of at least FALLBACK_KM2. Its other names are left out there: present-day bodies that are not nations of the time (the
// confederated tribes of a reservation, such as Siletz, a confederation of 1855; tribal councils; the Métis nations; the Lumbee),
// archaeological cultures (Hopewell, Adena, Hohokam), and names whose nation is unclear.
export const FALLBACK_KM2 = 2000;
export const FALLBACK_1492 = Object.keys(CROSSWALK).filter((n) => /[^\x00-\x7f]|^(Inuvialuit|Akaitcho|Dehcho Dene|Okanagan|Tsuu T'ina|Coast Salish|Lheidli T'enneh|Cree|San Carlos Apache|White Mountain Apache|Stoney|Yakama|Teslin Tlingit Council \(Yukon\)|Teslin Tlingit Council \(BC\)|Cow Creek Umpqua|Lil'wat|Menominee|Pit River|Achumawi|Cowlitz|Shasta|Molalla|Klamath|Hopitutskwa|Nuxalk|O'odham Jeweḍ|Kumeyaay|Yavapaiv Apache|Homalco|Stillaguamish|Sauk Suiattle|Tulalip|Takelma|Chehalis|Palouse|Chinook|Tutelo|Modoc|Inuit|Thule|Kaskaskia|Myaamia|Mississauga|Osage)$/.test(n) && !/^(T'atsaot'ine|Mi'kma'ki|Kwakwaka'wakw|Luiseno|Cochimí|Guachichiles)$/.test(n));

// Wikipedia titles of the one names, where the name alone opens another article.
export const WIKI = {
  "Abenaki": "Abenaki", "Algonquin": "Algonquin people", "Apache": "Apache", "Blackfoot": "Blackfoot Confederacy", "Caddo": "Caddo", "Calusa": "Calusa",
  "Catawba": "Catawba people", "Cherokee": "Cherokee", "Comanche": "Comanche", "Cree": "Cree", "Crow": "Crow people", "Dakota": "Dakota people",
  "Dene": "Dene", "Erie": "Erie people", "Haudenosaunee": "Iroquois", "Illinois": "Illinois Confederation", "Innu": "Innu", "Inuit": "Inuit",
  "Ioway": "Iowa people", "Jicarilla Apache": "Jicarilla Apache", "Kaw": "Kaw people", "Kickapoo": "Kickapoo people", "Kiowa": "Kiowa",
  "Lakota": "Lakota people", "Lenape": "Lenape", "Lipan Apache": "Lipan Apache", "Mescalero Apache": "Mescalero", "Meskwaki": "Meskwaki",
  "Miami": "Miami people", "Mingo": "Mingo", "Muscogee": "Muscogee", "Narragansett": "Narragansett people", "Natchez": "Natchez people",
  "Navajo": "Navajo", "Neutral": "Neutral Confederacy", "Odawa": "Odawa", "Ojibwe": "Ojibwe", "Pequot": "Pequot", "Yuchi": "Yuchi", "Nottoway": "Nottoway people", "Mohegan": "Mohegan", "Pamunkey": "Pamunkey", "Petun": "Petun",
  "Potawatomi": "Potawatomi", "Powhatan": "Powhatan", "Pueblos": "Puebloans", "St. Lawrence Iroquoians": "St. Lawrence Iroquoians",
  "Seminole": "Seminole", "Shawnee": "Shawnee", "Susquehannock": "Susquehannock", "Timucua": "Timucua", "Tuscarora": "Tuscarora people",
  "Wampanoag": "Wampanoag", "Wendat": "Wyandot people", "Wichita": "Wichita people", "Yamasee": "Yamasee", "Apalachee": "Apalachee",
  "Algonquin people": "Algonquin people", "Osage": "Osage Nation", "Yankton": "Yankton Sioux Tribe", "Yanktonai": "Yanktonai"
};

// Lines and rings drawn by hand, from the histories' maps of each nation (longitude, latitude; about 10 to 30 km out).
// North of this line, the tree line from the Mackenzie delta to Hudson Bay at Churchill, the Arctic mainland is the Inuit's.
const TUNDRA = [[-141, 69.6], [-136, 68.6], [-130, 68.2], [-124, 67.6], [-118, 67.0], [-112, 65.4], [-106, 63.6], [-101.5, 61.4], [-97, 59.7],
  [-94.5, 58.8], [-88, 56.0], [-60, 56], [-60, 84], [-141, 84]];
// The St. Lawrence valley from below Stadacona (Quebec) to the outlet of Lake Ontario, Hochelaga (Montreal) among it.
const STL = [[-75.9, 44.2], [-75.3, 44.9], [-74.3, 45.6], [-73.4, 46.0], [-72.3, 46.6], [-71.3, 47.0], [-70.4, 47.4], [-70.1, 47.2], [-70.9, 46.8],
  [-71.9, 46.3], [-72.8, 45.8], [-73.6, 45.2], [-74.6, 44.8], [-75.6, 44.0]];
// The Ottawa valley, from Lake Timiskaming to the Ottawa's mouth.
const ALGONQUIN = [[-79.5, 46.5], [-78.5, 47.3], [-76.8, 47.4], [-75.2, 46.8], [-74.5, 46.1], [-74.5, 45.7], [-75.5, 45.4], [-76.6, 45.25],
  [-77.6, 45.3], [-78.6, 45.6], [-79.4, 45.9]];
// Wendake: Huronia between Georgian Bay and Lake Simcoe, with the Trent valley and the north shore of Lake Ontario, where the Wendat's
// villages stood before they drew together in Huronia around 1600.
const HURONIA = [[-80.1, 44.85], [-79.6, 44.95], [-79.0, 44.75], [-78.2, 44.7], [-77.6, 44.4], [-77.6, 44.05], [-78.4, 43.95], [-79.3, 43.7],
  [-79.7, 43.95], [-80.0, 44.4]];
// The Petun (Tionontati): the Blue Mountains, west of Huronia on Nottawasaga Bay.
const PETUN = [[-80.75, 44.55], [-80.1, 44.85], [-80.0, 44.4], [-80.3, 44.15], [-80.8, 44.2]];
// The Neutral (Attawandaron): from both banks of the Niagara past the Grand River to Lake St. Clair's east, north of Lake Erie.
const NEUTRAL = [[-81.8, 42.6], [-81.0, 43.3], [-80.6, 43.75], [-80.2, 43.6], [-79.8, 43.45], [-79.1, 43.25], [-78.85, 43.2], [-78.85, 42.95], [-79.05, 42.85],
  [-79.9, 42.85], [-80.7, 42.55]];
// The Erie: the south shore of Lake Erie, from the Sandusky to the Niagara frontier (the map of 1600 draws them to the Ohio).
const ERIE_CUT = [[-84, 40.6], [-84, 42.8], [-78.9, 42.8], [-78.9, 40.6]];
// The rest of the map of 1600's Erie: west of 84° W the Miami's, and the upper Ohio valley (the Fort Ancient towns, and the Monongahela
// country) the Shawnee's, whose forebears the Fort Ancient people are generally taken to be.
const ERIE_WEST = [[-90, 38], [-84, 38], [-84, 43], [-90, 43]];
// The Odawa before 1650: Manitoulin Island and the Bruce Peninsula.
const MANITOULIN = [[-83.0, 46.0], [-81.7, 46.1], [-81.6, 45.75], [-82.6, 45.55]];
const BRUCE = [[-81.75, 45.27], [-81.2, 45.0], [-81.1, 44.55], [-81.35, 44.55]];
// The Odawa from 1700: L'Arbre Croche, the Little Traverse, and the Grand River, in the northern half of Lower Michigan.
const ODAWA_MI = [[-86.4, 43.0], [-84.8, 43.0], [-84.3, 44.2], [-84.5, 45.3], [-84.8, 45.8], [-85.6, 45.3], [-86.3, 44.6], [-86.5, 43.7]];
// The Ojibwe's own land before their spread: the Sault and the north shores of Lake Superior's east and Lake Huron.
const OJIBWE_E = [[-89.5, 48.6], [-88.0, 49.2], [-85.5, 48.9], [-84.0, 48.5], [-82.0, 47.4], [-80.0, 46.8], [-80.3, 46.1], [-81.7, 46.2], [-83.6, 46.2],
  [-84.6, 46.5], [-85.0, 46.9], [-86.5, 48.6], [-88.3, 48.4]];
// Lake Superior's south shore: the Upper Peninsula and the north of Wisconsin, to Chequamegon (the Ojibwe's from the 1680s).
const SUPERIOR_S = [[-90.8, 46.9], [-88.0, 47.4], [-86.0, 46.7], [-84.6, 46.5], [-84.6, 46.0], [-85.6, 45.9], [-87.2, 45.9], [-88.6, 46.0], [-90.4, 45.9],
  [-92.3, 46.3], [-92.1, 46.75]];
// Mille Lacs and the upper Mississippi's lakes, the Dakota's until the Ojibwe took them about 1745.
const MILLE_LACS = [[-94.6, 47.3], [-93.0, 47.3], [-92.3, 46.3], [-92.9, 45.6], [-94.3, 45.7]];
// The Mississauga's southern Ontario, north of Lakes Erie and Ontario, from about 1700.
const MISSISSAUGA = [[-82.5, 42.3], [-81.8, 43.1], [-81.7, 44.3], [-80.9, 44.7], [-79.6, 44.95], [-78.2, 44.7], [-77.0, 44.4], [-76.9, 44.05],
  [-78.4, 43.95], [-79.3, 43.7], [-79.8, 43.45], [-80.3, 43.5], [-80.9, 43.0], [-81.8, 42.6]];
// The Potawatomi at Green Bay and on the Door Peninsula, as refugees, from the 1640s.
const POTA_GB = [[-88.2, 44.4], [-87.9, 45.4], [-87.2, 45.25], [-87.3, 44.6], [-87.7, 44.4]];
// The Potawatomi from the 1690s: the St. Joseph River, the Kankakee, and Chicago, round the south end of Lake Michigan.
const POTA_SJ = [[-87.9, 42.3], [-86.5, 42.9], [-85.3, 42.85], [-85.0, 41.6], [-86.6, 41.4], [-87.7, 41.3], [-88.2, 41.6]];
// The Miami from about 1700: the upper Wabash and the Maumee (Kekionga), with the Wea and the Piankeshaw down the Wabash to the Ohio.
const MIAMI_W = [[-86.6, 41.4], [-85.0, 41.6], [-84.0, 41.6], [-83.7, 41.2], [-84.1, 40.3], [-84.8, 39.1], [-85.9, 38.3], [-87.4, 37.95], [-87.5, 39.8],
  [-86.9, 40.6]];
// The Kickapoo from about 1720: the Vermilion and the upper Sangamon.
const KICKAPOO = [[-89.2, 40.9], [-88.2, 41.1], [-87.5, 40.6], [-87.5, 39.8], [-88.6, 39.6], [-89.3, 40.0]];
// The Illinois from about 1720: the Peoria on the Illinois River, and the Kaskaskia and the Cahokia on the American Bottom and the Kaskaskia.
const ILLINOIS_S = [[-90.9, 40.8], [-89.2, 40.9], [-89.3, 40.0], [-88.6, 39.6], [-88.3, 38.6], [-88.2, 37.5], [-89.2, 37.0], [-89.6, 37.3], [-90.3, 38.0],
  [-90.6, 39.3]];
// The Meskwaki with the Sauk from 1735: the Rock River's mouth and the Iowa side of the Mississippi.
const MESKWAKI_IA = [[-91.6, 42.7], [-90.0, 42.5], [-89.4, 41.9], [-89.9, 41.3], [-91.2, 41.2], [-91.7, 41.8]];
// The Wendat (Wyandot) at Sandusky from about 1740.
const SANDUSKY = [[-83.6, 41.65], [-82.7, 41.45], [-82.6, 41.0], [-83.2, 40.9], [-83.7, 41.2]];
// The Shawnee's homeland, the middle Ohio valley of the Fort Ancient towns: southern and central Ohio, northern Kentucky, and West
// Virginia's Ohio bank; and the Cumberland, which Shawnee held until the Chickasaw and the Cherokee drove them out about 1715.
const SHAWNEE_OHIO = [[-84.8, 40.3], [-82.5, 40.4], [-81.0, 39.9], [-80.6, 39.4], [-81.6, 38.3], [-82.6, 38.0], [-84.3, 38.1], [-85.4, 38.6], [-84.9, 39.4]];
const CUMBERLAND = [[-88.0, 36.6], [-86.0, 36.9], [-85.0, 36.6], [-85.2, 35.8], [-86.5, 35.6], [-87.8, 35.8]];
// Southern Ontario south of the Shield, which the map of 1600's blanket of Subarctic hunter-gatherers should not reach.
const S_ONTARIO = [[-82.8, 41.5], [-82.8, 45.3], [-79.6, 45.3], [-76.3, 44.8], [-74.3, 45.15], [-74.3, 43.0]];
// Land taken out of a base nation: [one name, ring].
export const BASE_CUT = [["Subarctic forest hunter-gatherers", S_ONTARIO]];
// The Shawnee: on the Savannah River (the "Savannahs") from about 1680, on the lower Susquehanna (Pequea) from 1697, and on the Scioto
// and the Ohio (Lower Shawnee Town, then the Chillicothe towns, and Eskippakithiki in Kentucky) from about 1730.
const SAVANNAH_R = [[-82.2, 33.6], [-81.7, 33.7], [-81.5, 33.2], [-81.9, 33.1]];
const PEQUEA = [[-76.6, 40.1], [-76.0, 40.1], [-75.95, 39.75], [-76.45, 39.72]];
const SCIOTO = [[-83.6, 40.2], [-82.6, 40.2], [-82.3, 39.4], [-82.2, 38.6], [-82.6, 37.9], [-84.6, 37.7], [-84.9, 38.6], [-83.8, 39.2]];
// The Mingo, Haudenosaunee settled on the upper Ohio and the Allegheny (Logstown, Mingo Town) from the 1740s.
const MINGO = [[-81.6, 41.5], [-80.5, 41.9], [-79.0, 41.9], [-78.9, 41.0], [-79.6, 40.3], [-80.4, 40.1], [-80.8, 39.9], [-81.2, 40.2], [-81.2, 40.8]];
// The Lenape on the Muskingum and the Tuscarawas from about 1751.
const MUSKINGUM = [[-82.4, 40.9], [-81.2, 40.8], [-81.2, 40.2], [-80.8, 39.9], [-81.4, 39.6], [-82.2, 39.6], [-82.4, 40.2]];
// Southern New England: the Pequot between the Connecticut and the Pawcatuck, the Narragansett west of Narragansett Bay, and the
// Wampanoag east of it to Cape Cod.
const PEQUOT = [[-72.35, 41.6], [-72.05, 41.6], [-71.83, 41.55], [-71.85, 41.32], [-72.1, 41.33], [-72.35, 41.28]];
const NARRAGANSETT = [[-71.83, 41.55], [-71.8, 41.95], [-71.45, 41.95], [-71.38, 41.75], [-71.43, 41.45], [-71.5, 41.37], [-71.85, 41.32]];
const WAMPANOAG = [[-71.38, 41.75], [-71.45, 41.95], [-71.2, 42.15], [-70.75, 42.15], [-70.0, 42.1], [-69.9, 41.6], [-70.5, 41.2], [-70.9, 41.4],
  [-71.2, 41.45], [-71.43, 41.45]];
// Tsenacommacah, the Powhatan paramount chiefdom: tidewater Virginia from the south bank of the Potomac to the James and the Nansemond,
// east of the fall line.
const POWHATAN = [[-77.45, 37.55], [-77.47, 38.3], [-77.2, 38.6], [-76.8, 38.25], [-76.3, 37.95], [-76.25, 37.3], [-75.95, 36.9], [-76.4, 36.65],
  [-76.9, 36.8], [-77.4, 37.2]];
// The Tuscarora: the inner coastal plain of North Carolina between the Roanoke and the Neuse; and in New York from 1714, on the Oneida's
// land, between the Oneida and the Onondaga.
const TUSC_NC = [[-77.9, 36.3], [-77.2, 36.4], [-76.9, 35.9], [-76.9, 35.2], [-77.4, 34.95], [-78.0, 35.2], [-78.4, 35.7]];
// The Nottoway and the Meherrin, Iroquoian nations of the Virginia southside between the Powhatan and the Tuscarora.
const NOTTOWAY = [[-77.45, 37.55], [-77.4, 37.2], [-76.9, 36.8], [-76.6, 36.55], [-77.9, 36.4], [-78.3, 36.55], [-78.2, 37.2]];
const TUSC_NY = [[-75.9, 42.8], [-75.55, 42.85], [-75.4, 42.55], [-75.75, 42.45], [-76.0, 42.55]];
// The Siouan nations of the Carolina piedmont (the Catawba, Esaw, Sugaree, Wateree, Waxhaw, and Congaree), which drew together as the
// Catawba on the Catawba River after the Yamasee War; with the map of 1600's Catawba, the coastal plain's Siouan nations (the Pee Dee,
// the Waccamaw, the Cape Fear), who joined them.
const PIEDMONT = [[-81.9, 35.3], [-81.4, 36.3], [-80.0, 36.5], [-78.9, 36.5], [-78.7, 35.9], [-79.4, 35.0], [-80.3, 34.3], [-80.9, 33.7], [-81.5, 33.9],
  [-82.0, 34.5]];
// The Cherokee: the Overhill towns of East Tennessee, the Valley and Middle towns of western North Carolina, and the Lower towns of
// northwestern South Carolina and northeastern Georgia.
const CHEROKEE = [[-85.5, 35.0], [-84.7, 35.9], [-84.0, 36.3], [-83.0, 36.5], [-82.0, 36.4], [-81.6, 36.0], [-81.95, 35.3], [-82.0, 34.5], [-82.6, 34.2],
  [-83.4, 34.0], [-84.4, 34.3], [-85.4, 34.4]];
// The Muscogee (Creek): the Coosa, the Tallapoosa, the Chattahoochee, and the Ocmulgee; and from the Yamasee War, Georgia east to the
// Savannah, which the confederacy claimed as its hunting land until the cessions.
const CREEK_W = [[-88.2, 32.5], [-87.6, 33.6], [-86.6, 34.2], [-85.4, 34.4], [-84.4, 34.3], [-83.4, 34.0], [-83.1, 33.2], [-83.2, 32.0], [-83.6, 31.2],
  [-85.0, 31.1], [-86.5, 31.3], [-88.0, 31.6]];
const CREEK = [[-88.2, 32.5], [-87.6, 33.6], [-86.6, 34.2], [-85.4, 34.4], [-84.4, 34.3], [-83.4, 34.0], [-82.6, 34.2], [-82.0, 33.6], [-81.3, 32.8],
  [-81.1, 32.1], [-81.5, 31.0], [-82.2, 30.6], [-84.9, 30.7], [-86.5, 31.0], [-88.0, 31.3]];
// The Yamasee in South Carolina, between the Savannah and the Combahee (the Port Royal country), from about 1685.
const YAMASEE_SC = [[-81.1, 32.1], [-81.3, 32.8], [-80.6, 32.9], [-80.4, 32.5], [-80.7, 32.2]];
// The Seminole: Alachua, the old Apalachee fields, and the Florida peninsula to Tampa Bay, from about 1750.
const SEMINOLE = [[-84.9, 30.7], [-82.2, 30.6], [-81.5, 30.6], [-81.2, 29.5], [-81.0, 28.5], [-81.5, 27.5], [-82.6, 27.5], [-82.9, 28.6], [-83.6, 29.6],
  [-84.5, 29.9]];
// The Plains: the Lakota on the prairie of the upper Minnesota River before 1700, between the James and the Missouri to about 1775; the
// Kiowa in the Black Hills in the eighteenth century; the Wichita at Quivira on the Arkansas (Coronado, 1541); El Cuartelejo and the
// plains of southeastern Colorado (the Plains Apache's, then the Comanche's); and the Llano Estacado and the Texas plains (the Lipan
// Apache's until the Comanche drove them south about 1750).
const LAKOTA_E = [[-97.3, 46.4], [-96.4, 46.4], [-95.9, 45.6], [-96.2, 44.6], [-97.2, 44.4], [-97.6, 45.4]];
const LAKOTA_MID = [[-100.3, 46.0], [-98.3, 46.0], [-97.2, 45.2], [-97.3, 43.8], [-98.6, 43.4], [-100.0, 43.8]];
const BLACK_HILLS = [[-104.6, 45.0], [-103.0, 45.0], [-102.6, 44.0], [-103.3, 43.2], [-104.6, 43.4]];
const QUIVIRA = [[-99.2, 38.6], [-97.4, 38.9], [-96.6, 38.2], [-97.0, 37.3], [-98.3, 37.2], [-99.3, 37.8]];
const CUARTELEJO = [[-102.1, 39.6], [-100.0, 39.6], [-99.4, 38.4], [-99.3, 37.8], [-100.0, 37.0], [-102.05, 37.0]];
const COMANCHE_N = [[-105.0, 40.0], [-102.1, 39.6], [-102.05, 37.0], [-104.0, 37.0], [-104.9, 37.6], [-104.8, 38.8]];
const LLANO = [[-104.0, 36.8], [-100.0, 36.6], [-99.0, 35.0], [-98.8, 33.3], [-99.4, 31.4], [-100.6, 30.9], [-102.4, 31.2], [-103.6, 32.0], [-104.0, 33.5]];
// Dinétah, the Navajo's land on the upper San Juan before they spread west in the 1750s; and the Rio Grande pueblos from Taos to Socorro,
// with Acoma, Laguna, Jemez, Pecos, and the Galisteo basin.
const DINETAH = [[-108.6, 37.0], [-106.9, 37.0], [-106.6, 36.4], [-107.2, 35.8], [-108.3, 35.9], [-108.7, 36.4]];
const PUEBLOS = [[-105.95, 36.55], [-105.45, 36.4], [-105.6, 35.6], [-105.75, 35.0], [-106.5, 34.2], [-106.6, 33.9], [-107.1, 33.9], [-107.0, 34.6],
  [-107.7, 34.9], [-107.7, 35.15], [-106.9, 35.4], [-106.5, 36.0], [-106.2, 36.5]];

const m = (map, name, o = {}) => ({ map, name, ...o });
const r = (ring, o = {}) => ({ ring, ...o });

// The table, in order: where two spans would meet on the same land in the same years, the earlier keeps it. Each span is
// [first, last, parts, options]; a comment gives the event that begins or ends it.
export const NATIONS = [
  // The Arctic and the far north. The Thule people's descendants held the Arctic coast and Greenland from before 1445; in Greenland the
  // Norse settlements had ended (the last record of the Eastern Settlement is of 1408). Hans Egede's mission and trading post at Godthåb
  // (3 July 1721) began the Danish colony, which the builder draws from 1721 on the whole island.
  { name: "Inuit", spans: [
    [1445, 1885, [m(1600, "T'atsaot'ine", { within: [r(TUNDRA)] }), m(1492, "Inuit"), m(1492, "Inuvialuit"), m(1492, "Thule")].map((p) => ({ ...p, without: [{ ne: "GRL" }] }))],
    [1445, 1720, [{ ne: "GRL" }]]] },
  { name: "Dene", spans: [
    [1445, 1885, [m(1600, "T'atsaot'ine", { without: [r(TUNDRA)] }), m(1600, "Athabaskan"), m(1600, "Athabascan"), m(1700, "Sahtu"),
      m(1492, "Dënéndeh"), m(1492, "Tłı̨chǫ Ndè"), m(1492, "Denendeh (Dënësųłinë́ Nëné)"), m(1492, "Akaitcho"), m(1492, "Dehcho Dene"),
      m(1492, "K’asho Got’ine"), m(1492, "Sahtú Got’ine")].map((p) => ({ ...p, without: (p.without || []).concat([r(TUNDRA), m(1492, "Inuit"), m(1492, "Inuvialuit"), m(1492, "Thule")]) }))]] },

  // The Haudenosaunee: Cliopatria draws them as a state from 1450 to 1782, with the lands they emptied and held by conquest from 1653 to the
  // Great Peace of Montreal (1701), which the builder keeps. The table adds the years before (Cliopatria's shape of 1450) and 1783, the year
  // between Cliopatria's last and the United States' line of the Treaty of Paris (the Seneca country of Cliopatria's last shape).
  { name: "Haudenosaunee", state: true, spans: [
    [1445, 1449, [{ clio: "Haudenosaunee", year: 1450 }]],
    // Cliopatria draws only the Seneca country from 1769; the confederacy kept its land in New York until the Sullivan Expedition burnt its
    // towns (1779), and its people went to Fort Niagara.
    [1763, 1779, [{ clio: "Haudenosaunee", year: 1762, without: [r(TUSC_NY)] }]],
    [1783, 1783, [{ clio: "Haudenosaunee", year: 1781 }]]] },
  // Tuscarora War, 1711 to 1713 (the fall of Fort Neoheroka, March 1713): most of the Tuscarora went north to the Haudenosaunee, who
  // took them in as the sixth nation in 1722, on the Oneida's land, until the Sullivan Expedition (1779).
  { name: "Tuscarora", spans: [
    [1445, 1713, [r(TUSC_NC)]],
    [1714, 1779, [r(TUSC_NY)], { part: "Haudenosaunee" }]] },

  // The St. Lawrence and the lower Great Lakes. Cartier found the St. Lawrence Iroquoians at Stadacona and Hochelaga (1535); when
  // Champlain came up the river (1603) they were gone, by about 1580.
  { name: "St. Lawrence Iroquoians", spans: [[1445, 1579, [r(STL, { without: [{ clio: "Haudenosaunee", year: 1450 }] })]]] },
  { name: "Algonquin", spans: [[1445, 1885, [r(ALGONQUIN)]]] },
  // The Haudenosaunee dispersed the Wendat (the fall of Taenhatentaron and Sainte-Marie burnt, March to June 1649), the Petun (December
  // 1649), and the Neutral (1650 to 1651), and destroyed the Erie (1654 to 1656). The Wendat who went west settled at Detroit (1701) and on
  // Sandusky Bay (about 1740), as the Wyandot.
  { name: "Wendat", spans: [[1445, 1648, [r(HURONIA)]], [1740, 1783, [r(SANDUSKY)]]] },
  { name: "Petun", spans: [[1445, 1649, [r(PETUN)]]] },
  { name: "Neutral", spans: [[1445, 1650, [r(NEUTRAL)]]] },
  { name: "Erie", spans: [[1445, 1655, [m(1600, "Erie", { within: [r(ERIE_CUT)] })]]] },
  // The Susquehannock, broken by the Haudenosaunee and by Maryland and Virginia: they left the Susquehanna for the Potomac in 1674 and
  // were besieged there in 1675.
  { name: "Susquehannock", spans: [[1445, 1674, [m(1600, "Susquehanna")]]] },
  // The Lenape: the Delaware valley (Lenapehoking); from the Great Peace (1701), when the Haudenosaunee's conquests ended, the Susquehanna
  // valley too, where they settled under the Haudenosaunee's protection with the Shawnee, the Conoy, and the Nanticoke; only the
  // Susquehanna from the Walking Purchase of 1737 (Wyoming and Shamokin, until Teedyuscung's death in 1763); and the Muskingum and the
  // Tuscarawas in the Ohio country from about 1751.
  { name: "Lenape", spans: [[1445, 1701, [m(1600, "Delaware")]], [1702, 1736, [m(1600, "Delaware"), m(1600, "Susquehanna", { without: [r(PEQUEA)] })]],
    [1737, 1762, [m(1600, "Susquehanna", { without: [r(PEQUEA)] })]], [1751, 1885, [r(MUSKINGUM)]]] },
  // The Shawnee: in the middle Ohio valley until the Haudenosaunee drove them out in the 1660s, and on the Cumberland to about 1715;
  // scattered, on the
  // Savannah River (about 1680 to 1707) and on the lower Susquehanna at Pequea (1697 to the late 1720s) among other places; back on the
  // upper Ohio and the Scioto by the 1730s.
  { name: "Shawnee", spans: [[1445, 1669, [r(SHAWNEE_OHIO, { without: [m(1600, "Miami")] })]], [1445, 1714, [r(CUMBERLAND)]], [1680, 1706, [r(SAVANNAH_R)]], [1697, 1729, [r(PEQUEA, { without: [m(1600, "Delaware")] })]],
    [1730, 1885, [r(SCIOTO)]]] },
  { name: "Mingo", spans: [[1745, 1885, [r(MINGO, { without: [m(1600, "Susquehanna")] })]]] },

  // The upper Great Lakes in the French period. The Odawa on Manitoulin and the Bruce Peninsula until the Haudenosaunee drove them west
  // (1649 to 1650), in northern Lower Michigan from about 1700. The Ojibwe spread from the Sault along Lake Superior's south shore
  // (Chequamegon, 1680s), into southern Ontario as the Mississauga (about 1700), and took Mille Lacs from the Dakota (about 1745).
  { name: "Odawa", spans: [[1445, 1649, [r(MANITOULIN), r(BRUCE)]], [1700, 1885, [r(ODAWA_MI)]]] },
  { name: "Ojibwe", spans: [
    [1445, 1679, [r(OJIBWE_E)]],
    [1680, 1699, [r(OJIBWE_E), r(SUPERIOR_S)]],
    [1700, 1744, [r(OJIBWE_E), r(SUPERIOR_S), r(MISSISSAUGA)]],
    [1745, 1885, [r(OJIBWE_E), r(SUPERIOR_S), r(MISSISSAUGA), r(MILLE_LACS), m(1600, "Obiwa", { without: [m(1600, "Santee")] })]]] },
  { name: "Dakota", spans: [[1445, 1744, [m(1600, "Santee")]], [1745, 1885, [m(1600, "Santee", { without: [r(MILLE_LACS)] })]]] },
  // The Potawatomi in Lower Michigan (the map of 1600's shape) until the wars of the 1640s drove them to Green Bay; back round the south
  // end of Lake Michigan (the St. Joseph River) from the 1690s.
  { name: "Potawatomi", spans: [[1445, 1640, [m(1600, "Potawatomi")]], [1641, 1694, [r(POTA_GB)]],
    [1695, 1719, [r(POTA_SJ, { without: [m(1600, "Illinois")] })]], [1720, 1885, [r(POTA_SJ)]]] },
  // The Miami: in Indiana (the map of 1600's shape) until the 1650s, in Wisconsin and at Chicago after; on the Maumee and the Wabash from
  // the late 1690s.
  { name: "Miami", spans: [[1445, 1653, [m(1600, "Miami"), m(1600, "Erie", { within: [r(ERIE_WEST)] })]], [1696, 1885, [r(MIAMI_W)]]] },
  { name: "Kickapoo", spans: [[1720, 1885, [r(KICKAPOO)]]] },
  { name: "Illinois", spans: [[1445, 1719, [m(1600, "Illinois")]], [1720, 1885, [r(ILLINOIS_S)]]] },
  // The Meskwaki on the Fox River of Wisconsin until the Fox Wars (1712 to 1733), after which they went with the Sauk to the Rock River
  // and across the Mississippi (1735).
  { name: "Meskwaki", spans: [[1445, 1734, [m(1600, "Fox")]], [1735, 1885, [r(MESKWAKI_IA)]]] },

  // The coast. Southern New England: the Pequot War (1636 to 1637, Mystic, May 1637); King Philip's War (June 1675 to August 1676), after
  // which the Wampanoag and the Narragansett were broken and their land the colonies'. The Powhatan paramount chiefdom until
  // Opechancanough's capture and the treaty of 1646.
  { name: "Pequot", spans: [[1445, 1636, [r(PEQUOT)]]] },
  // After the war Uncas's Mohegan held the Pequot country (the Treaty of Hartford, 1638).
  { name: "Mohegan", spans: [[1637, 1885, [r(PEQUOT)]]] },
  { name: "Narragansett", spans: [[1445, 1676, [r(NARRAGANSETT)]]] },
  { name: "Wampanoag", spans: [[1445, 1676, [r(WAMPANOAG)]]] },
  { name: "Powhatan", spans: [[1445, 1646, [r(POWHATAN)]]] },
  // After 1646 the chiefdom's tributary nations, the Pamunkey first among them, kept land on the York and the Pamunkey under the treaties of
  // 1646 and 1677 (Middle Plantation), wherever the colony had not yet settled.
  { name: "Pamunkey", spans: [[1647, 1885, [r(POWHATAN)]]] },

  // The Southeast. The Catawba: the Siouan nations of the piedmont, drawn together on the Catawba River after the Yamasee War (1715 to
  // 1717). The Cherokee in the southern Appalachians throughout. The Muscogee (Creek) confederacy, and its claim east to the Savannah
  // after the Yamasee War. The Yamasee in South Carolina from about 1685 to the war of 1715, after which they fled to Florida.
  { name: "Cherokee", spans: [[1445, 1885, [r(CHEROKEE)]]] },
  // The Yuchi of the Tennessee valley, broken by the Cherokee at Chestowee (1714), after which they lived among the Creek.
  { name: "Yuchi", spans: [[1445, 1714, [m(1600, "Yuchi", { without: [r(CHEROKEE), r(CUMBERLAND)] })]]] },
  { name: "Nottoway", spans: [[1445, 1885, [r(NOTTOWAY)]]] },
  { name: "Catawba", spans: [[1445, 1713, [r(PIEDMONT), m(1600, "Catawba")].map((p) => ({ ...p, without: [r(TUSC_NC), r(NOTTOWAY), r(POWHATAN), r(CHEROKEE)] }))],
    [1714, 1885, [r(PIEDMONT), m(1600, "Catawba")].map((p) => ({ ...p, without: [r(NOTTOWAY), r(POWHATAN), r(CHEROKEE)] }))]] },
  { name: "Yamasee", spans: [[1685, 1715, [r(YAMASEE_SC)]]] },
  { name: "Muscogee", spans: [[1445, 1715, [r(CREEK_W), m(1600, "Muskogee"), m(1600, "Hitchiti")].map((p) => ({ ...p, without: [m(1600, "Apalachee"), m(1600, "Timucua"), r(CHEROKEE), r(PIEDMONT), r(SAVANNAH_R), r(YAMASEE_SC)] }))],
    [1716, 1885, [r(CREEK), m(1600, "Muskogee"), m(1600, "Hitchiti")].map((p) => ({ ...p, without: [r(CHEROKEE), r(SEMINOLE), r(PIEDMONT)] }))]] },
  // The Natchez revolt (28 November 1729), after which the French destroyed the Natchez (January 1731). The Apalachee's missions were
  // destroyed by Carolina's raid of 1704; the Timucua's towns by the raids of 1702 to 1706; the Calusa were broken by the raids of the
  // Yamasee and the Creek, and their last went to Cuba in 1711. The Seminole, Creek who settled Alachua and the old Apalachee fields from
  // the 1740s, in Florida from about 1750.
  { name: "Natchez", spans: [[1445, 1730, [m(1600, "Natchez")]]] },
  { name: "Apalachee", spans: [[1445, 1703, [m(1600, "Apalachee")]]] },
  { name: "Timucua", spans: [[1445, 1705, [m(1600, "Timucua")]]] },
  { name: "Calusa", spans: [[1445, 1710, [m(1600, "Caloosahatchee culture")]]] },
  { name: "Seminole", spans: [[1750, 1885, [r(SEMINOLE)]]] },

  // The Southwest. The Pueblos throughout (the colony of Santa Fe de Nuevo México, drawn over them from 1599, is gone during the revolt of
  // 1680 to 1692); the Navajo in Dinétah until they spread west in the 1750s.
  { name: "Pueblos", spans: [[1445, 1885, [r(PUEBLOS)]]] },
  { name: "Navajo", spans: [[1445, 1749, [r(DINETAH)]], [1750, 1885, [m(1600, "Navaho", { without: [r(PUEBLOS)] })]]] },

  // The Plains. The Comanche, first recorded at Taos with the Ute in 1706, took the plains of southeastern Colorado, El Cuartelejo from
  // the Apache by about 1720, and the southern Plains (Comanchería) by about 1750, driving the Lipan Apache south to the Edwards Plateau and
  // the Rio Grande (the San Sabá mission for them, 1757) and the Jicarilla into the mountains. The Kiowa, in the Black Hills in the
  // eighteenth century, came south about 1790, when they made peace with the Comanche. The Wichita, at Quivira on the Arkansas when
  // Coronado came (1541), moved south to the Red River by the 1750s. The Lakota, on the prairie east of the Missouri, crossed it and took
  // the Black Hills about 1775 (the winter count's 1776).
  { name: "Comanche", state: true, spans: [
    [1706, 1719, [r(COMANCHE_N, { without: [m(1600, "Jicarilla")] })]],
    [1720, 1749, [r(COMANCHE_N, { without: [m(1600, "Jicarilla")] }), r(CUARTELEJO)]],
    [1750, 1789, [m(1600, "Comanche"), m(1600, "Kiowa"), r(COMANCHE_N), r(CUARTELEJO), r(LLANO)].map((p) => ({ ...p, without: [m(1600, "Jicarilla"), m(1600, "Lipan"), m(1600, "Wichita")] }))],
    [1790, 1885, [m(1600, "Comanche"), r(COMANCHE_N), r(CUARTELEJO), r(LLANO)].map((p) => ({ ...p, without: [m(1600, "Jicarilla"), m(1600, "Lipan"), m(1600, "Wichita"), m(1600, "Kiowa")] }))]] },
  { name: "Lipan Apache", spans: [[1445, 1749, [r(LLANO, { without: [m(1600, "Jicarilla")] })]], [1750, 1885, [m(1600, "Lipan")]]] },
  { name: "Jicarilla Apache", spans: [[1445, 1719, [m(1600, "Jicarilla"), r(CUARTELEJO)]], [1720, 1885, [m(1600, "Jicarilla")]]] },
  { name: "Kiowa", spans: [[1700, 1774, [r(BLACK_HILLS)]], [1790, 1885, [m(1600, "Kiowa")]]] },
  { name: "Wichita", spans: [[1445, 1749, [r(QUIVIRA)]], [1750, 1885, [m(1600, "Wichita")]]] },
  { name: "Lakota", spans: [[1445, 1699, [r(LAKOTA_E, { without: [m(1600, "Santee")] })]], [1700, 1774, [r(LAKOTA_MID, { without: [m(1600, "Santee")] })]],
    [1775, 1885, [m(1600, "Teton")]]] }
];
// The Haudenosaunee's conquests of 1653 to 1701 (Cliopatria's shape) stop at the Allegheny Front and the Susquehanna: the land east of
// this line, south of New York (the Delaware valley, the Susquehannock's country, the Shenandoah), is taken out of their state.
export const CONQUEST_FROM = 1653, CONQUEST_TO = 1701;
export const NOT_CONQUERED = [[-79.6, 42.0], [-79.0, 41.5], [-78.4, 40.6], [-78.9, 39.7], [-79.5, 38.6], [-80.4, 37.4], [-80.4, 36.0], [-74, 36], [-74, 42.0]];
export const TABLE_NAMES = new Set(NATIONS.map((n) => n.name));

// Every source shape the table and the base read: [map, name].
export const tableRefs = () => {
  const out = [];
  const walk = (p) => { if (p.map) out.push([p.map, p.name]); if (p.clio) out.push(["clio", p.clio, p.year]); (p.within || []).forEach(walk); (p.without || []).forEach(walk); };
  for (const n of NATIONS) for (const [, , parts] of n.spans) parts.forEach(walk);
  return out;
};

// A ring drawn by hand, closed.
export const closeRing = (ring) => (ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring : ring.concat([ring[0]]));

// A shape (a list of parts) as polygons. env: { clip (polygon-clipping), rewind, hb(map, name) → polygons or null, clio(name, year) →
// polygons or null, ne(a3) → polygons or null }. A part whose source shape is missing is left out and reported (env.missing).
export function shapeOf(parts, env) {
  const one = (p) => {
    let polys;
    if (p.ring) polys = [[closeRing(p.ring)]];
    else if (p.map) polys = env.hb(p.map, p.name);
    else if (p.clio) polys = env.clio(p.clio, p.year);
    else if (p.ne) polys = env.ne(p.ne);
    if (!polys || !polys.length) { if (env.missing) env.missing(p); return []; }
    if (p.within) { const w = shapeOf(p.within, env); polys = w.length ? env.clip.intersection(polys, w) : []; }
    if (p.without && polys.length) { const w = shapeOf(p.without, env); if (w.length) polys = env.clip.difference(polys, w); }
    return polys;
  };
  const all = parts.map(one).filter((x) => x.length);
  if (!all.length) return [];
  return env.rewind(all.length === 1 ? all[0] : env.clip.union(...all));
}

// The table's spans as shapes: [{ name, wiki, first, last, polys, state, part, hand }], in the table's order. hand: drawn by hand alone.
export function tableSpans(env) {
  const out = [];
  for (const n of NATIONS) for (const [first, last, parts, o = {}] of n.spans) {
    const polys = shapeOf(parts, env);
    if (!polys.length) continue;
    out.push({ name: n.name, wiki: WIKI[n.name] || n.name, first, last, polys, state: !!n.state, part: o.part || "", hand: parts.every((p) => p.ring) });
  }
  return out;
}

// The base: each nation of BASE_MAPS (then of FALLBACK_1492) in the region and not in the table, under its one name, on the land the maps
// before it leave blank. env.feats(map) → [{ name, polys, people }], each a nation or state of the map; km2(polys). Returns
// [{ name, polys, from: [maps] }] and the names left out because they have no one name.
export function baseNations(env) {
  const placed = [], byName = new Map(), unnamed = new Set();
  const middle = (polys) => {
    let best = null, a = -1;
    for (const p of polys) { const k = env.km2([p]); if (k > a) { a = k; best = p[0]; } }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of best) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  };
  const fallback = new Set(FALLBACK_1492);
  for (const map of BASE_MAPS.concat([1492])) {
    const feats = env.feats(map).filter((f) => f.polys.length && (map !== 1492 || fallback.has(f.name)) && inRegion(middle(f.polys)));
    const add = [];
    // Of the map of 1492's nations, which overlap, the smaller first.
    if (map === 1492) feats.sort((a, b) => env.km2(a.polys) - env.km2(b.polys));
    for (const f of feats) {
      const c = middle(f.polys);
      if (BASE_DROP.some(([y, n, b]) => y === map && n === f.name && c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3])) continue;
      if (!f.people) continue;
      const one = oneName(f.name);
      if (!one) { unnamed.add(map + " " + f.name); continue; }
      if (TABLE_NAMES.has(one)) continue;
      let rest = f.polys;
      const blockers = placed.concat(map === 1492 ? add : []);
      if (blockers.length) { try { rest = env.rewind(env.clip.difference(rest, ...blockers)); } catch (e) { continue; } }
      for (const [n, ring] of BASE_CUT) if (n === one && rest.length) { try { rest = env.rewind(env.clip.difference(rest, [[closeRing(ring)]])); } catch (e) { /* keep */ } }
      if (map === 1492) rest = rest.filter((p) => env.km2([p]) >= FALLBACK_KM2);
      if (!rest.length) continue;
      add.push(rest);
      if (!byName.has(one)) byName.set(one, { name: one, parts: [], from: new Set() });
      const b = byName.get(one);
      b.parts.push(rest);
      b.from.add(map);
    }
    placed.push(...add);
  }
  const out = [];
  for (const b of byName.values()) {
    let polys = b.parts.length === 1 ? b.parts[0] : null;
    if (!polys) { try { polys = env.rewind(env.clip.union(...b.parts)); } catch (e) { polys = b.parts.flat(); } }
    out.push({ name: b.name, wiki: WIKI[b.name] || null, polys, from: [...b.from] });
  }
  return { base: out, unnamed: [...unnamed] };
}
