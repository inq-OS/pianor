---
id: "core_21"
title: "Templates: the patterns phrases are made of, read back from written music"
scope: "Pure core and content: the template repository of d358 (rhythm cells, figures, later cadences, textures, harmony plans and forms) as content with a schema per kind; the shape of a bar; reflection, which matches written music to the templates; the first templates mined from the game's pieces; later instantiation under a ladder level, the checks of an instance and its derivation, so the phrase bank and the generator to a target are made of them"
effort: "large"
status: "slices 3.1 and 3.2 built in a first form: templates mined from the game's 75 pieces with reflection; `poolFor` makes checked question-and-answer pairs in C, G, F, D and B♭ major, one hand, at 78 of 86 levels of the reading, values and intervals ladders (75 with the bank's 20 pairs); the made-pair sheet shows them with sound and the by-ear board waits on the maintainer's ear; the corpus of the old books, two hands, the other kinds, the change rule and the bank are planned"
completeness: 38
depends_on: ["core_22", "core_08", "core_18"]
---
# core_21: Templates

Phrases, drills and pieces are instances of a repository of patterns that combine, constrain and change, and written music is read back into the same patterns ([d358](../decisions/game.md#d358), [program-difficulty.md](../architect/program-difficulty.md) section 4.6, phase 3). This feature holds the repository and its two directions: reflection (music to templates) now, instantiation (templates to music) next. Index: [FEATURES.md](FEATURES.md).

## Rules

1. **One file per kind** in `content/templates/<kind>.json` with a `schemaVersion`, read by `parseTemplates` in `src/core/templates` (its one door is `index.ts`). A template has an id, its shape and where it was read (`from`: in how many pieces, and up to five places as piece and bar). `templateProblems` checks what a schema cannot: the id is the shape's own name, a rhythm cell fills a whole bar of its meter, no shape twice.
2. **The shape of a bar** (`barShapes`): for each hand that plays, voice 1, each bar's lengths in order (a chord one length, a rest marked) and its figure, each note in steps of the scale from the first, counted in letters, so a key or an accidental keeps the shape. A bar with a chord or under two notes has no figure. The names are the shapes (`4-4-q-q-h`, `fig-0-u1-d2`), so one shape has one name wherever it is read.
3. **Reflection, the matching half** (`reflect`): each bar matched to the rhythm cell and the figure whose shape it is exactly, and the share of bars each matched. In core, because the game reads pieces written at home too.
4. **The first templates are mined** (`tools/analysis/template-mine-cli.ts`): a bar's rhythm or figure met in at least three pieces of `content/pieces` (`MIN_PIECES`, AX-3 provisional) becomes a template, most met first; the tool prints the share of bars matched per book. A pattern of one composer's habit stays out; a template a ladder level needs but no music shows enters by hand with that level as its reason (TODO).
5. **Imports run one way** (program-difficulty 4.9): templates build on concepts, difficulty and phrases ([core_18](core_18-phrases-pairs-and-concepts.md)), through their doors; the rest of core reaches templates only through `index.ts`.
6. **The question-and-answer form** (`pairShapes`, `reflectPairs`): each pair of a piece (core_18) is read as a form, its bars per phrase and whether the answer opens with the question's first bar (`qa-2-new`, `qa-4-repeated`), and as the cadence of each phrase, its last two notes in degrees of the scale by role (`cad-q-3-2` a question ending on the second degree, `cad-a-7-1` an answer on the home note). Forms and cadences are mined and matched as cells and figures are; the tool prints the share of pairs matched.
7. **Figures shorter than a bar** (`beatShapes`): each beat of the meter (a dotted quarter in 6/8) with two notes or more, one at a time and no rest between them, is a figure of its own in `beat-figures.json` (a beat's run, a neighbour and back), mined and placed by bar as the others are.

8. **Instantiation** (`poolFor`, program-difficulty 4.6 items 3 to 6): a request names a ladder (reading, values or intervals; the ear ladder is asked by ear), a level, the student's levels on the others, a count and a seed (made safe for an id). A pair is drawn in two passes: a form, then a rhythm cell per bar (a closing bar likelier on a long note, a bar inside a phrase likelier without one, one bar of the question holding the new value), then pitches, a figure of the whole bar or one per beat placed where every note is readable and every move an allowed step, the new note or step drawn likelier, each phrase's last two notes on a cadence of the repository readable at that level. The same request gives the same pairs.
9. **The company** where no student is known is `DEFAULT_COMPANY` (reading 4, values 3, intervals 3); a level whose new interval the readable notes cannot hold raises reading up the treble staff until it can, unless the student's reading level is given. Where no mined question cadence is readable (the first reading levels), the question ends on any readable note but the home note (`cad-q-free`). The key is drawn from `MADE_KEYS` (C, G, F, D and B♭ major, C three times as likely as each other): another key only where a note its signature alters is readable at these levels, and a pair in it must play such a note; a new sharp or flat of the reading ladder is shown in a key that spells it. One hand, the staff of the asked notes; tempo `MADE_BPM`.
10. **Each instance is checked** before it is given, and drawn again from the same seed when it fails: `checkPiece` without an error; its demand found on the notes (`profileOf`) is the asked level on its ladder and at most the levels made to on the others, with nothing beyond any ladder; the phrase rules (core_18 `pairsForPlay`) read it back as exactly one sure pair, the question ending away from home and the answer on it; the tune checks (`tuneProblems`: a leap of a fourth or more followed by a step back, no note four times in a row); no double in the pool; no eight notes of a piece to avoid. The refused draws are counted by reason, so a level that cannot be served says what the repository lacks.
11. **A made pair** (`MadePair`) is what the exchange takes from a learned piece too, a core_18 `Pair` and its chart (program-concepts stage 2), with its ABC, profile, load and derivation (form, meter, hand, levels, cell and figures per bar, cadences, seed and attempt). Its id starts `made-`.
12. **The load is read through a swappable scorer** (`LoadScorer`, today's estimator until the fit of phase 2 replaces it) and a band, when given, keeps only pairs inside it. The made-pair sheet (`tools/analysis/made-pair-sheet-cli.ts`) makes twenty pairs at every level and shows two of each on the staff with sound, the checks each passed and a table of the levels that fall short.
13. **The by-ear board** (`made-pair-sheet-cli.ts --board`): twenty made pairs spread evenly over every level served, one a level, each with Play and *sounds fine* or *refuse*; the page keeps the picks in the browser, tallies them against the pass mark (no more than four of twenty refused, program-difficulty 4.6) and copies them as text to paste back. Made pairs reach play only after a board passes; the picks and the result are written here.

AX-0: a phrase made of patterns read from real beginner music looks like that music. AX-3 provisional: the company, the keys and their weights, the cadence of the first levels, `FIT_WEIGHT`, `SHOW_WEIGHT`, the tune checks and `MADE_BPM` of rules 8 to 10 (TODO(R2) below). AX-3 provisional: a figure is a whole bar's or one beat's shape (the worked example of 4.6 reads one per bar); three pieces make a template.

## Acceptance criteria

- **core_21.AC1** A templates file is read by a zod schema with a `schemaVersion`; another kind, another version, a figure not starting at 0 and a template with no place are refused; `templateProblems` finds an id that is not its shape's name, a cell that does not fill its bar and a shape twice; the files in `content/templates/` hold none of these, in a unit test.
- **core_21.AC2** `barShapes` reads each bar of a hand as its lengths and its figure; a key or an accidental keeps the figure, a rest is part of the cell, a chord has no figure, the hands are apart.
- **core_21.AC3** `reflect` matches a bar to the cell and figure of exactly its shape and gives the share matched; every shipped template is found at each place it names.
- **core_21.AC4** Mining keeps a shape met in at least three pieces with its count and first places, writes only templates the rules accept, and prints the share matched per book.
- **core_21.AC5** The lint lets the rest of core reach `src/core/templates` only through its door.
- **core_21.AC6** `pairShapes` reads each pair as its form and its two cadences, the same in any key; an answer opening with the question's first bar is `repeated`; the repository refuses a form or cadence whose id is not its shape or a degree outside 1 to 7; `reflectPairs` gives the share matched.
- **core_21.AC7** Mining keeps a form or cadence met in at least three pieces, placed at the question's first bar and the phrase's last bar, and prints the share of pairs matched per book; every shipped form and cadence is found at each place it names.
- **core_21.AC8** `beatShapes` reads each beat with two notes or more as a figure, by the meter's beat, and none for a beat with a chord or a rest between its notes; mining keeps beat figures met in three pieces in their own kind and prints the share of beats matched; each is found at the places it names.

- **core_21.AC9** A made pair needs exactly the asked level on its ladder and at most the levels it was made to on the others, nothing beyond any ladder, and passes `checkPiece`, at every level the repository serves; a student's levels widen the company and are never passed.
- **core_21.AC10** The phrase rules read each made pair back as exactly the one sure pair it carries; the same request gives the same pairs byte for byte, another seed others; every cell and figure of a derivation is in the repository.
- **core_21.AC11** The tune checks hold on every made pair, the pool holds no double, and a pair that would repeat eight notes of a tune to avoid is refused with that reason.
- **core_21.AC12** The load is the given scorer's (the estimator by default) and a band keeps only pairs inside it; the ear ladder, an unknown ladder and an unknown level are refused, and a level that cannot be served gives no pair and the reasons.
- **core_21.AC13** The made-pair sheet holds every level asked with how many pairs were made of those asked and why fewer, and each pair shown with its sound, its checks and what it is made of.
- **core_21.AC14** The by-ear board holds pairs of distinct levels spread over every ladder asked, the same for the same seed, and carries the pass mark it is tallied against.
- **core_21.AC15** A pair is in C major where no altered note is readable; a pair in another key plays a note its signature alters; a new flat of the reading ladder is shown in a flat key with its demand exact.

## TODO

- TODO(R2): settle the AX-3 provisional numbers of rules 8 to 10 when the by-ear board has run (program-difficulty 4.6).
- TODO(R2): intervals 10 to 15 (a tenth and wider) are made seldom, a wide leap rarely being followed by a step back in the draws: 12 or 13 of 20 pairs at 10, 12 and 15; draw the step back with the leap.
- TODO(R2): made pairs with two hands (a texture template), so reading 15 is served; minor keys.
- TODO(R3): rhythm templates entered by hand for the values levels no mined cell shows (the tie, the eighth rest, syncopation, the sixteenth alone, the triplet, the sixteenth rest), and a pair for intervals level 1 (the same note only cannot end away from home).
- NEEDS-HUMAN: the maintainer marks the first by-ear board (rule 13); a refused pair's templates are then looked at.
- TODO(R2): the band of load from found phrases (4.5).

- TODO(R2): read the corpus of the old books (program-difficulty slice 2.2) and mine again.
- TODO(R3): a template a ladder level needs but no music shows, entered by hand with that level as its reason.
