// The Index's hand-kept tables, read by build-index.mjs (see "The Index" in chronia/README.md).

// The modern map's disputed and occupied areas, which are not entries of their own: each counts toward the country
// named here, its land is part of that country's in the line rule, and its own form goes into that country's line (so
// "Crimea, see Ukraine"). Checked by hand on 30 November 2026 against every live row of data/modern.json with status 6
// (disputed) and its claimants (row[7]). The country is the internationally recognised one where the world's
// recognition is plain (Crimea and the four oblasts: UN General Assembly resolutions 68/262 and ES-11/4; the Golan
// Heights: Security Council resolution 497; the West Bank and Gaza: the State of Palestine, which the data has as a
// claimant but not as a row, so it becomes an entry of its own whose land is these two); and otherwise, where no
// recognition settles it, the country that administers the area (the parts of Kashmir, Aksai Chin, the Shaksam Valley,
// Arunachal Pradesh, the Siachen Glacier, the Southern Kurils, the Halaib and Ilemi triangles, Guayana Esequiba), and
// for Abyei, administered jointly, Sudan, of which the 2005 agreement keeps it a part until its referendum.
// Left as entries, though the data marks them disputed: the breakaway states (Abkhazia, South Ossetia, Transnistria,
// Northern Cyprus, Somaliland, and Kosovo), which the atlas draws as states, and Western Sahara, a territory whose
// status is undecided and which no recognised country holds in the world's eyes (the data's claimants are Morocco and
// the Sahrawi Republic).
export const DISPUTED = {
  "Crimea": "Ukraine",
  "Donetsk Oblast": "Ukraine",
  "Luhansk Oblast": "Ukraine",
  "Zaporizhzhia Oblast": "Ukraine",
  "Kherson Oblast": "Ukraine",
  "Golan Heights": "Syria",
  "West Bank": "Palestine",
  "Gaza Strip": "Palestine",
  "Jammu and Kashmir": "India",
  "Azad Kashmir": "Pakistan",
  "Gilgit-Baltistan": "Pakistan",
  "Siachen Glacier": "India",
  "Aksai Chin": "China",
  "Shaksam Valley": "China",
  "Arunachal Pradesh": "India",
  "Southern Kuril Islands": "Russia",
  "Halaib Triangle": "Egypt",
  "Abyei": "Sudan",
  "Ilemi Triangle": "Kenya",
  "Guayana Esequiba": "Guyana",
};

// [form, line]: a form put into a line, or taken out of one, whatever the rule says. Noah's answers to the borderline
// list go here.
export const ADD = [
  // The Korea tag ends in no country of today, since it splits into two: its forms (with Goryeo before them, which the
  // rule joins to both already) go into both countries' lines (controller's ruling, 30 November 2026).
  ...["Goryeo", "Joseon", "Korean Empire", "Korea"].flatMap((f) => [[f, "South Korea"], [f, "North Korea"]]),
];
// A line of "*" is every line but the form's own.
export const DROP = [
  // The design's own example of a state in no line (Part 2): the rule joined it to China, Kazakhstan, and Mongolia.
  ["Mongol Empire", "*"],
  // Likewise the Western Roman Empire, which is not in Rome's tag, so the rule joined it to France, Italy, Spain, and
  // Bosnia-Herzegovina; it stays an entry of its own (controller's ruling, 30 November 2026).
  ["Western Roman Empire", "*"],
];

// The entry name of a country tag that ends in no country of today, where its latest form is not the best-known name.
export const NAME = {
  "Rome": "Roman Empire",
  "Transvaal": "South African Republic",
  "Orange Free State": "Orange Free State",
  "Bukhara": "Emirate of Bukhara",
};

// Names in the data that are not states, peoples, or places, and are left out of the Index: "Disputed land", the
// name of the land two states claim where the data gives it no name of its own.
export const OMIT = ["Disputed land"];
