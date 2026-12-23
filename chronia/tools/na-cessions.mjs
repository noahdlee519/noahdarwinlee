// The Native nations' land inside the claims of states, from the Peace of Paris of 1763 to 1885 (Noah, 21 December 2026: "run through
// the rest of the world across history to find areas that were claimed but not controlled, starting with US expansion out west from
// colonial times on"). Until then the United States held all the land of a treaty or a purchase from its year (the whole of the
// Louisiana Purchase in 1804), Mexico all of its north from 1822, and the nations' land was drawn with no claim on it before.
// Now, inside today's United States, a nation's land stays the nation's for as long as it was, with the state that claimed it as its
// claimant (the hatching, the card's "Claimed by", and the tooltip, as in the partition of Africa):
//
//  - Great Britain east of the Mississippi from 1764 to 1783, Spain's Louisiana west of it to 1803, and Spain beyond Louisiana to 1821;
//  - Mexico from 1822 to the Mexican Cession and the Gadsden Purchase, and the Republic of Texas in Texas from 1836 to 1845;
//  - the United States from each acquisition's year, until the land was ceded.
//
// The cessions are Royce's (C. C. Royce, "Indian Land Cessions in the United States", Bureau of American Ethnology, Eighteenth Annual
// Report, part 2, 1899), as the USDA Forest Service drew his 67 maps ("Tribal Lands Ceded to the United States", CC BY 4.0), read into
// tools/na-cessions.json by tools/na-cessions.py: 717 numbered areas, each with its last date in Royce's Schedule. An area with several
// dates is a reserve made on the first and given up on the last, or land several nations gave up in turn, so the last is the day from
// which none of it was a nation's. Under the United States, a nation's land in no area not yet ceded is the United States': it was
// never ceded to it (most of the thirteen states, most of Texas) or is not on Royce's maps, and it is the United States' from the
// claim's first year, as all of it was before.
//
// This file is the table of claims, the reading of the cessions, and the laying of one nation's shape; build-eras.mjs (naClaims) gives
// it the builder's shapes and geometry.
import { readFileSync } from "node:fs";

export const CLAIMS_FROM = 1764, CLAIMS_TO = 1885;
// The claims on each region of today's United States (the regions are usAcquisitions' in build-eras.mjs: coarse outlines of each
// acquisition). An entry is [first year, last year, claimant, how]: "tag" keeps all of the nation's land there with the claimant on
// it; "cede" keeps the part in Royce's areas not yet ceded; a null claimant keeps the land with no claim on it (the Oregon Country, which
// two states claimed at once, and one claimant is all a row can carry). In the years of no entry the nation's land is as the builder
// laid it. MEXICO stands for Mexico's name in the year (the First Mexican Empire, the Federated Republic, Centralist Mexico).
export const MEXICO = "@mexico";
export const REGION_CLAIMS = {
  "Treaty of Paris": [[1764, 1783, "Kingdom of Great Britain", "tag"], [1784, CLAIMS_TO, "United States", "cede"]],
  "Florida": [[1821, CLAIMS_TO, "United States", "cede"]],
  "Louisiana Purchase": [[1764, 1803, "Spanish Louisiana", "tag"], [1804, CLAIMS_TO, "United States", "cede"]],
  "Red River basin": [[1819, CLAIMS_TO, "United States", "cede"]],
  "Texas": [[1764, 1821, "Spanish Empire", "tag"], [1822, 1835, MEXICO, "tag"], [1836, 1845, "Republic of Texas", "tag"], [1846, CLAIMS_TO, "United States", "cede"]],
  "Oregon": [[1819, 1845, null, "tag"], [1846, CLAIMS_TO, "United States", "cede"]],
  "Mexican Cession": [[1764, 1821, "Spanish Empire", "tag"], [1822, 1847, MEXICO, "tag"], [1848, CLAIMS_TO, "United States", "cede"]],
  "Gadsden Purchase": [[1764, 1821, "Spanish Empire", "tag"], [1822, 1853, MEXICO, "tag"], [1854, CLAIMS_TO, "United States", "cede"]],
  "Alaska": [[1868, CLAIMS_TO, "United States", "cede"]],
};

// The tribes of Royce's Schedule as the atlas names its nations (tools/na-nations.mjs). An area's nations are those its tribes map to,
// and for a nation the atlas draws on a piece of land the areas over it are of two kinds:
//   - its own: the area names it, or names no nation the atlas draws (the bands of California's unratified treaties). The nation
//     keeps the land until the area's last date, and where its own areas lie over one another, until the latest (a reserve kept
//     inside a cession).
//   - another's: the area names only other nations. Where none of the nation's own areas lies, it keeps the land until the area's
//     first date, and where several such areas lie over one another, until the latest of their first dates: the last time the
//     United States took the land from someone or set it aside for someone. The atlas's outlines and Royce's tribes do not always
//     agree, and a cession on paper by a nation that did not hold the land moved no one: the Wichita stand on land the Quapaw ceded
//     in 1818, and stay until the Leased District; the Kiowa stand on land the Osage ceded in 1825.
// So a nation's own cession ends its hold whatever came after: the Kaw and the Osage, who ceded Kansas in 1825 and Missouri in 1808,
// do not hold them on through the reserves made there for the Lenape, the Shawnee, the Kickapoo, and the Potawatomi, nor through the
// Cherokee's and the Muscogee's land in the Indian Territory. That land is the United States' from the nation's cession, until the
// nations moved there are drawn (not yet: see the README).
// Royce's "Sioux" is any of the four the atlas draws, his "Apache" any of its five, and his "Gros Ventre" on the Missouri are the
// Hidatsa, whom the atlas draws with the Mandan and the Arikara.
export const ROYCE_NATIONS = [
  [/^Chippewa|Ojibw|Pembina|Pillager/i, ["Ojibwe"]], [/^Ottawa/i, ["Odawa"]], [/^Pot+awat/i, ["Potawatomi"]],
  [/^Miami|^Eel River|^Wea\b|^Piank[ia]shaw/i, ["Miami"]], [/^Kaskaskia|^Peoria|^Cahokia|^Mitchigamia|^Tamaroa|^Illinois/i, ["Illinois"]],
  [/^Kickapoo/i, ["Kickapoo"]], [/Shawnee/i, ["Shawnee"]], [/^Delaware|^Munsee/i, ["Lenape"]], [/^Wyandot/i, ["Wendat"]],
  [/Senec?ka|Seneca|^Six Nations|New York Indians|^Oneida|^Onondaga|^Cayuga|^Mohawk/i, ["Haudenosaunee", "Mingo"]], [/^Tuscarora/i, ["Tuscarora"]],
  [/^Sauk|^Sac\b|^Fox\b/i, ["Meskwaki"]], [/^Winnebago/i, ["Ho-Chunk"]], [/^Menomin/i, ["Menominee"]], [/^Iowa\b/i, ["Ioway"]],
  [/^Otoe?\b/i, ["Otoe"]], [/^Missouri\b/i, ["Missouria"]], [/^Omaha/i, ["Omaha"]], [/^Pon[ck]a/i, ["Ponca"]], [/Pawnee/i, ["Pawnee"]],
  [/^Kansas\b|^Kaw\b/i, ["Kaw"]], [/Osage/i, ["Osage"]], [/^Quapaw/i, ["Quapaw"]], [/^Caddo/i, ["Caddo"]],
  [/^Cherokee/i, ["Cherokee"]], [/^Creek/i, ["Muscogee"]], [/^Choctaw/i, ["Choctaw"]], [/^Chickasaw/i, ["Chickasaw"]], [/^Seminole|^Florida tribes/i, ["Seminole"]],
  [/^Comanche/i, ["Comanche"]], [/^Kiowa/i, ["Kiowa"]], [/^Apache/i, ["Mescalero Apache", "Western Apache", "Chiricahua", "Jicarilla Apache", "Lipan Apache", "Apache"]],
  [/^Nava[hj]o/i, ["Navajo"]], [/\bUta\b|^Ute\b/i, ["Ute"]], [/Shoshon|^Bannock|^Snake/i, ["Shoshone", "Northern Paiute"]],
  [/^Pai-?ute|^Pah-?ute/i, ["Northern Paiute", "Southern Paiute", "Chemehuevi"]], [/\bCrow\b/i, ["Crow"]], [/Blackfoot|^Blood\b|^Piegan/i, ["Blackfoot"]], [/Fort Peck/i, ["Assiniboine", "Yanktonai", "Lakota"]],
  [/^Gros Ventre/i, ["Gros Ventre", "Mandan", "Arikara"]], [/^Assiniboin/i, ["Assiniboine"]], [/^Arikara|^Arickaree/i, ["Arikara"]], [/^Mandan/i, ["Mandan"]],
  [/Cheyenne/i, ["Cheyenne"]], [/Arapaho/i, ["Arapaho"]],
  [/^Sioux|Wahpeton|Sisseton|M[e]?dewakanton|Wahp[ea]kuta|^Yankton|^Teton|^Brul|^Oglala|^Santee/i, ["Dakota", "Lakota", "Yankton", "Yanktonai"]],
  [/^Flathead/i, ["Bitterroot Salish"]], [/Kootenay|Kutenai/i, ["Ktunaxa"]], [/Pend d.Or|^Kalispel/i, ["Kalispel"]], [/^Nez Perc/i, ["Nez Perce"]],
  [/^Yak[ia]ma/i, ["Yakama"]], [/^Cayuse/i, ["Cayuse"]], [/^Umatilla/i, ["Umatilla"]], [/^Walla/i, ["Cayuse", "Umatilla"]], [/^Klamath/i, ["Klamath"]], [/^Modo[ck]/i, ["Modoc"]],
  [/^Spokan/i, ["Spokane"]], [/Coeur d.Al/i, ["Coeur d'Alene"]],
  [/Dwamish|Suquamish|Skagit|Lummi|Nisqually|Puyallup|Clallam|Sklallam|Makah|Quinaielt|Quillehute|Snohomish|Skokomish|Chehalis|Cowlitz|Chinook/i, ["Coast Salish", "Chehalis", "Cowlitz", "Chinook"]],
  [/Calapooia|Willamette/i, ["Kalapuya"]], [/Umpqua/i, ["Umpqua"]], [/Molal/i, ["Molalla"]], [/Rogue River/i, ["Takelma"]], [/middle Oregon/i, ["Tenino"]],
  [/^Maricopa/i, ["Maricopa", "Akimel O'odham"]], [/^Pima/i, ["Akimel O'odham"]], [/^Papago/i, ["Tohono O'odham"]], [/^Mo[hj]ave/i, ["Mohave"]], [/^Yuma/i, ["Quechan"]],
  [/[HW]ualapai|Walapai/i, ["Hualapai"]], [/^Moqui|^Moki|^Hopi/i, ["Hopi"]], [/Okanagan|Methow|Colville/i, ["Syilx"]], [/^Diegue/i, ["Kumeyaay"]], [/Pueblo/i, ["Pueblos"]], [/Washo/i, ["Washoe"]],
  [/^Wichita|^Waco\b|^Tawakoni|^Keechi/i, ["Wichita"]], [/^Tonkawa/i, ["Tonkawa"]], [/^Catawba/i, ["Catawba"]],
];
export const royceNations = (tribes) => {
  const out = new Set();
  for (const t of (tribes || "").split(";").map((x) => x.trim()).filter(Boolean)) for (const [re, names] of ROYCE_NATIONS) if (re.test(t)) names.forEach((n) => out.add(n));
  return out;
};

// The first year a cession counts from: in force on 1 July, as the builder counts every year before 1886.
export const controlYear = (iso) => { const y = +iso.slice(0, 4); return iso.slice(5) <= "07-01" ? y : y + 1; };

// Land held after the paper that ceded it (23 December 2026; Noah, 23 December 2026: "please work on applying the next regions"):
// areas added to Royce's, each a ring drawn by hand with the day the nation's hold ended on the ground. A nation named here keeps
// its land in the ring to that day, whatever Royce's areas under it say (its own areas count to their latest date).
//   - The Llano Estacado and the Texas Panhandle. Royce's areas 478 and 511 end the Comanche's and the Kiowa's title there with the
//     treaties of the Little Arkansas (18 October 1865) and Medicine Lodge (21 October 1867), and Texas made no treaties of its own;
//     the Kwahadi Comanche held the plains until the Red River War, and came in to Fort Sill on 2 June 1875 (the Encyclopedia of
//     Oklahoma History and Culture, "Red River War"; the Texas Historical Commission, "Red River War of 1874–1875"). The ring runs
//     from the New Mexico line to the 100th meridian, and from 32° N to the Panhandle's northern line.
export const HELD_LATER = [
  { n: "llano", d: "1875-06-02", tribes: "Comanche; Kiowa", st: "TX", polys: [[[[-103.04, 32.0], [-100.0, 32.0], [-100.0, 36.5], [-103.04, 36.5], [-103.04, 32.0]]]] },
];

// The areas with their years, the latest first. `to` is the last year the builder's dated files hold (1885): an area ceded later is the
// nation's to that year's end, and the United States' from 1886, when the map is CShapes'. `extra` adds areas to Royce's (HELD_LATER).
export function readCessions(path, to, boxOf, extra = []) {
  const raw = JSON.parse(readFileSync(path, "utf8")).cessions.concat(extra);
  return raw.map((c) => ({ n: c.n, from: Math.min(controlYear(c.d), to + 1), from0: Math.min(controlYear(c.d0 || c.d), to + 1), d: c.d, tribes: c.tribes, names: royceNations(c.tribes), polys: c.polys, box: boxOf(c.polys) })).sort((a, b) => b.from - a.from);
}

// One nation's span, laid over the claims. `name` is the nation's; `parts` are the nation's land by region, [{ key, polys }], and `rest` its land outside
// them all (abroad); `first` and `last` the span's years; `cess` the areas (readCessions); `mexico(y)` Mexico's name in a year.
// Gives null when no claim touches the span, or the span's pieces, [{ first, last, polys, claimant }] (claimant null for land with no
// claim on it): for each stretch of years in which nothing changes, the land with no claim as one piece and the land under each
// claimant as one piece. `ops` are the builder's: intersect(a, b), union(list), boxOf, boxHit. `keep(polys)` drops what is too small
// to draw of a piece. `claims` is the table of claims by region: REGION_CLAIMS here, or Canada's (tools/ca-treaties.mjs), whose
// entries are all "treaty".
export function layNation({ name, parts, rest, first, last, cess, mexico, ops, keep = (p) => p, claims = REGION_CLAIMS }) {
  // The atoms: a shape, its years, and its claimant.
  const atoms = [];
  const add = (polys, a, b, claimant) => { if (polys.length && a <= b) atoms.push({ polys, a, b, claimant }); };
  let touched = false;
  if (rest && rest.length) add(rest, first, last, null);
  for (const part of parts) {
    const eras = (claims[part.key] || []).filter(([a, b]) => a <= last && first <= b).sort((x, y) => x[0] - y[0]);
    let y = first;
    for (const [ea, eb, who, how] of eras) {
      const a = Math.max(first, ea), b = Math.min(last, eb);
      if (y < a) add(part.polys, y, a - 1, null);
      y = b + 1;
      touched = true;
      if (how === "tag") {
        if (who !== MEXICO) { add(part.polys, a, b, who); continue; }
        // Mexico's name changes within the era: one atom for each run of years under one name.
        let s0 = a;
        for (let yy = a + 1; yy <= b + 1; yy++) if (yy > b || mexico(yy) !== mexico(s0)) { add(part.polys, s0, yy - 1, mexico(s0) || null); s0 = yy; }
        continue;
      }
      const box = ops.boxOf(part.polys);
      if (how === "treaty") {
        // Land with a claimant on all of it (tools/ca-treaties.mjs): the nation's until an area's year, where one lies over it (the
        // earliest, where several do), and to the era's end everywhere else. Areas already in force when the era begins are cut out.
        let left = part.polys;
        for (const c of cess.filter((k) => k.from <= b && ops.boxHit(k.box, box)).sort((x, z) => x.from - z.from)) {
          if (!left.length) break;
          const got = ops.intersect(left, c.polys);
          if (!got.length) continue;
          if (c.from > a) add(got, a, c.from - 1, who);
          left = ops.subtract(left, [c.polys]);
        }
        add(left, a, b, who);
        continue;
      }
      // Ceded land: each area's part of this land, the nation's until the area's year.
      const own = [], others = [];
      for (const c of cess) if (ops.boxHit(c.box, box)) (c.names && c.names.size && !c.names.has(name) ? others : own).push(c);
      // The nation's own areas (and no known nation's): its land until each area's last date. Those already ceded when the era
      // begins are cut only if another's area may need them taken out of it.
      const taken = [];
      for (const c of own) {
        if (c.from <= a && !others.length) continue;
        const got = ops.intersect(part.polys, c.polys);
        if (!got.length) continue;
        taken.push({ polys: got, box: ops.boxOf(got) });
        if (c.from > a) add(got, a, Math.min(b, c.from - 1), who);
      }
      // Another's areas: what lies outside the nation's own areas is the nation's until the area's first date.
      for (const c of others) {
        const until = c.from0 || c.from;
        if (until <= a) continue;
        let got = ops.intersect(part.polys, c.polys);
        if (!got.length) continue;
        const gb = ops.boxOf(got), over = taken.filter((t) => ops.boxHit(t.box, gb)).map((t) => t.polys);
        if (over.length) got = ops.subtract(got, over);
        if (got.length) add(got, a, Math.min(b, until - 1), who);
      }
    }
    if (y <= last) add(part.polys, y, last, null);
  }
  if (!touched) return null;
  return joinAtoms(atoms, first, last, ops, keep);
}

// Atoms ({ polys, a, b, claimant }: a shape, its years, and its claimant or null) as the pieces of one span from `first` to `last`:
// the stretches of years, and in each the atoms in force, joined by claimant. A stretch's shapes are worked out once for each set
// of atoms. (Australia's frontier uses it too: tools/australia.mjs.)
export function joinAtoms(atoms, first, last, ops, keep = (p) => p) {
  const starts = [...new Set([first, ...atoms.flatMap((t) => [t.a, t.b + 1])])].filter((y) => y >= first && y <= last).sort((x, y) => x - y);
  const memo = new Map(), out = [];
  const open = new Map();
  starts.forEach((s, i) => {
    const e = i + 1 < starts.length ? starts[i + 1] - 1 : last;
    const by = new Map();
    atoms.forEach((t, k) => { if (t.a <= s && s <= t.b) { const key = t.claimant || ""; if (!by.has(key)) by.set(key, []); by.get(key).push(k); } });
    for (const [who, ids] of by) {
      const key = who + "|" + ids.join(",");
      let polys = memo.get(key);
      if (polys === undefined) { polys = keep(ids.length === 1 ? atoms[ids[0]].polys : ops.union(ids.map((k) => atoms[k].polys)), who); memo.set(key, polys); }
      if (!polys.length) continue;
      const prev = open.get(who);
      // One shape through two stretches is one piece, whether by the same atoms or by two atoms of one shape (the years on either
      // side of a claim's first year that carries no claimant).
      if (prev && prev.piece.last === s - 1 && (prev.key === key || prev.piece.polys === polys)) { prev.piece.last = e; prev.key = key; continue; }
      const piece = { first: s, last: e, polys, claimant: who || null };
      out.push(piece);
      open.set(who, { key, piece });
    }
  });
  return out;
}
