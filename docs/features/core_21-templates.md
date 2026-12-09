---
id: "core_21"
title: "Templates: the patterns phrases are made of, read back from written music"
scope: "Pure core and content: the template repository of d358 (rhythm cells, figures, later cadences, textures, harmony plans and forms) as content with a schema per kind; the shape of a bar; reflection, which matches written music to the templates; the first templates mined from the game's pieces; later instantiation under a ladder level, the checks of an instance and its derivation, so the phrase bank and the generator to a target are made of them"
effort: "large"
status: "slice 3.1 built on the game's pieces: rhythm cells, figures of a bar and of a beat, question-and-answer forms and cadences as content with their schema and checks, the shape of a bar and of a pair, reflection with the share matched, and the first 25 cells, 35 figures, 16 beat figures, 3 forms and 11 cadences mined from the game's 75 pieces; the corpus of the old books, the other kinds, instantiation and the bank are planned"
completeness: 18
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

AX-0: a phrase made of patterns read from real beginner music looks like that music. AX-3 provisional: a figure is a whole bar's or one beat's shape (the worked example of 4.6 reads one per bar); three pieces make a template.

## Acceptance criteria

- **core_21.AC1** A templates file is read by a zod schema with a `schemaVersion`; another kind, another version, a figure not starting at 0 and a template with no place are refused; `templateProblems` finds an id that is not its shape's name, a cell that does not fill its bar and a shape twice; the files in `content/templates/` hold none of these, in a unit test.
- **core_21.AC2** `barShapes` reads each bar of a hand as its lengths and its figure; a key or an accidental keeps the figure, a rest is part of the cell, a chord has no figure, the hands are apart.
- **core_21.AC3** `reflect` matches a bar to the cell and figure of exactly its shape and gives the share matched; every shipped template is found at each place it names.
- **core_21.AC4** Mining keeps a shape met in at least three pieces with its count and first places, writes only templates the rules accept, and prints the share matched per book.
- **core_21.AC5** The lint lets the rest of core reach `src/core/templates` only through its door.
- **core_21.AC6** `pairShapes` reads each pair as its form and its two cadences, the same in any key; an answer opening with the question's first bar is `repeated`; the repository refuses a form or cadence whose id is not its shape or a degree outside 1 to 7; `reflectPairs` gives the share matched.
- **core_21.AC7** Mining keeps a form or cadence met in at least three pieces, placed at the question's first bar and the phrase's last bar, and prints the share of pairs matched per book; every shipped form and cadence is found at each place it names.
- **core_21.AC8** `beatShapes` reads each beat with two notes or more as a figure, by the meter's beat, and none for a beat with a chord or a rest between its notes; mining keeps beat figures met in three pieces in their own kind and prints the share of beats matched; each is found at the places it names.

## TODO

- TODO(R2): read the corpus of the old books (program-difficulty slice 2.2) and mine again.
- TODO(R2): instantiation under a ladder level: requirements, the two-pass sampler and the checks of an instance (slice 3.2).
- TODO(R3): a template a ladder level needs but no music shows, entered by hand with that level as its reason.
