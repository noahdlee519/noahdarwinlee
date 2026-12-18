# Second pass: what the first pass left without a choice

Read `states.md` (for a `states-*` task) or `places.md` (for a `cities-*` task) first, and follow it exactly. This note changes only where things are, and adds one thing to write.

- **Your input** is `/home/claude/work/own/tasks2/<task>.tsv`, with the same columns as the brief describes. Every row is one the first pass gave no name: a state, or a city's historical name. Many were left out on purpose then (ancient and little-attested states, states of unwritten languages, English-language states, names in doubt), and you should leave those out again by the same rules. Others were missed, and those are what this pass is for: Kingdom of Spain (Reino de España), Swedish Empire, Ethiopian Empire, Kingdom of Cambodia, Oporto (Porto), Rangoon (Yangon), Canton (Guangzhou).
- **A city row's key** is `q|<the city's Wikidata item>|<the historical name>` (for example `q|Q36433|Oporto`). The column "historical" says which city it is and from when the name is shown. Name it as the brief's rule 5 says: the own-language name of that period, in the language its rulers and people then used. An English or other foreign form of a name the place itself wrote differently is not that (Oporto is Porto, Canton is Guangzhou, Rangoon is Yangon); a real name of its own time is (Leningrad, Königsberg, Danzig when German, Batavia).
- **Write your names** to `/home/claude/work/own/done2/<task>.json`, in the brief's form.
- **Also write** `/home/claude/work/own/done2/<task>-out.json`: one JSON object, `{ "<key>": "<reason>", ... }`, for EVERY row you leave out, with one of these reasons: `ancient` (no well-established own name), `unwritten` (a people or state of an unwritten language), `english` (an English-language state, or the own name is the English), `same` (the own name is the name on the map), `unsure` (you are not sure enough), `wrong item` (the table's item is another place or subject). Every row of your input is in exactly one of the two files.
- **Your notes** go to `/home/claude/work/own/done2/<task>.md`, as the brief says.
- To look up a state's labels: `python3 /home/claude/work/own/labels.py your-file.json`, as the states brief says.

Before you finish, check with a script that both files parse, that together they hold every key of your input exactly once, and that every name is in Latin letters.
