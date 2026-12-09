---
id: "core_22"
title: "Concept ladders: small levels per musical concept, one ladder for every pillar"
scope: "Pure core and content: one ladder file per concept (reading notes, note values and rests, steps and leaps, keys, chords, hands, ...), each level adding one new thing with its sources and a contested mark where the sources disagree; the checks a schema cannot make; what a level allows; the finding rules that give the level a passage needs, the profile of a passage and where it stretches a student; a printed sheet per ladder for a teacher to read; the level-rise rule from what was played"
effort: "large"
status: "slices 1.1 to 1.3 built: the content contract and its checks, three ladders drafted from books (reading notes, 54 levels; note values and rests, 17; steps and leaps, 15), the finding rules, the demand of a passage on each ladder and its profile beside the load, printed by piece:lint, and a sheet per ladder with an example per level; the reading sheet waits on the maintainer; the stretch (1.4) and the level-rise rule are planned"
completeness: 45
depends_on: ["core_08", "core_14", "ft_0_17"]
---
# core_22: Concept ladders

Each musical concept is a ladder of small levels shared by every pillar ([d355](../decisions/game.md#d355), [pillars.md](../architect/pillars.md) section 5): the concept's trainer asks at the student's level, its concept character asks phrases at it, a teacher's plan may set a target level on it, and the difficulty estimator says which level of each ladder a passage needs ([program-difficulty.md](../architect/program-difficulty.md) sections 4.1 to 4.3, phase 1). Index: [FEATURES.md](FEATURES.md).

## Rules

1. **A ladder per concept, one file each** in `content/ladders/<id>.json`, read by `parseLadder` in `src/core/concepts` (its one door is `index.ts`). A file has a `schemaVersion`, an `id`, a `kind`, a `title`, a `status`, its `sources` (id, name, what of it the ladder follows) and its levels.
2. **A level adds one new thing**: a note, a note value, an interval, a key, a hand. Its line says what in words (`adds`), names the sources that put it there, and holds a `rule` of the ladder's kind, the data its finding rule reads. A level may add a small set that a beginner meets together (C4 and D4; the black keys of one region as sharps).
3. **The checks a schema cannot make** (`ladderProblems`): at least one level, numbered 1, 2, 3 ... with no gap, each adds something no lower level holds, every source it names is listed, no source listed twice. Every ladder in `content/` holds them, in a unit test.
4. **Where a ladder's order comes from** (program-difficulty section 4.3): drafted from printed teaching, each level naming its sources. Where the sources differ the draft picks one order and marks the level `contested` with the other in words; the sheet prints both. A ladder is `drafted` until a teacher has read its sheet, then `read`.
5. **What a level allows** is everything of its ladder up to and including it (`readingAllowed` for reading: the notes met on each staff and whether both staves are read). Level 0 allows nothing; past the top, everything the ladder holds.
6. **The reading ladder first** (`content/ladders/reading.json`, 54 levels, drafted): the white keys around middle C on the treble staff, then the bass staff down to C3, both staves at once, the black keys from C3 to C5 (the note trainer's third step), the notes each staff writes across middle C, then the rest of each staff and the notes beyond it out to the keyboard's ends (C2 to C7), and their black keys. At its top it holds every key of the keyboard. It replaces the note trainer's four steps once the trainer reads it ([ft_0_17](ft_0_17-note-trainer.md)).
7. **Nothing locks** (d355, d113): a level is where the game starts and what a character asks, never a gate.
8. **The other two ladders of phase 1:** note values and rests (`values.json`, 17 levels: quarter, half and whole notes, their rests, the dotted half, the eighth, the tie, the dotted quarter, syncopation, the sixteenth, the dotted eighth, the triplet, the dotted rests), and steps and leaps (`intervals.json`, 15 levels: the same note again, a step, a skip, then each wider interval to two octaves). Both are drafted from the books and the starter level table, with their contested places marked.
9. **Finding rules** (`demandOf`, `findThings` in `src/core/concepts/find.ts`): a passage's things are named by the same keys as a level's rule, so a level means exactly what its rule says. The demand on a ladder is the highest level whose new thing the passage holds, with the thing and the first bar that set it; 0 when it holds nothing of that ladder. A thing no level holds is reported as beyond the ladder, never given a level. Only the play tracks count.
   - **Reading:** each note and grace note as spelled on the staff its track is written on; both staves once notes stand on a treble and a bass staff.
   - **Values:** each written length of a note and of a rest; a rest of a whole bar is a whole rest in any meter; a note or rest inside a tuplet is a triplet (three in the time of two) or a named tuplet, never an odd length; a tie; syncopation, a note that starts off the pulse (`pulseTicks`, from the end of a pick-up bar) and sounds, with its ties, past the next pulse.
   - **Intervals:** the distance on the staff from one note to the next in each hand, in the bar it lands in; a chord is no step and the line starts afresh after it, as core_08 counts leaps; a tied-on note is no new note; wider than two octaves is reported.
10. **The profile of a passage** (`profileOf(chart, ladders, ranges?)` in `src/core/difficulty`, program-difficulty sections 4.1 and 4.2): its demand, the things that set it and what is beyond the ladders, at the bars as written, beside its load (core_08's score split by dimension, its points) and `fitted: false` until phase 2 fits the load. Bar ranges are played one after the other, so a jump across a seam counts (`passageChart`, shared with `difficultyOfPassage`). `piece:lint` prints each piece's demand under its line.
11. **A sheet per ladder** (program-difficulty section 4.3, `tools/analysis/ladderSheet.ts`, `npx tsx tools/analysis/ladder-sheet-cli.ts`): one page with every level, what it adds, its sources by name, its contested mark and one example on the staff, drawn by the review board's pinned abcjs. The example is made by rule (`ladderExamples.ts`), so a new level has one at once: a reading level puts its new notes between up to three known white keys of its staff, a values level two bars that use its value with only lower ones, an intervals level the step out from C4 and back. Every example compiles and has exactly its level, in the content test (rule 9, AC8), so the sheet shows what the level means.
12. **Imports run one way:** `src/core/concepts` imports neither the difficulty estimator nor the templates, which build on it; `src/core/difficulty` imports concepts through its door and never the templates; the rest of core reaches concepts only through its door. The lint holds it.

AX-0: a level is true by construction, so a reward for reading above one's level pays for real reading. AX-3 provisional: every ladder's order until a teacher has read its sheet, and the size of each step.

## Acceptance criteria

- **core_22.AC1** A ladder file is read by a zod schema with a `schemaVersion`; a rule of another kind than its ladder, or a note that is not spelled, is refused; `ladderProblems` finds a gap in the numbering, a level that adds nothing new and an unknown source; every file in `content/ladders/` reads with no problem, in a unit test.
- **core_22.AC2** `readingAllowed` gathers the notes of every level up to the one asked, by staff, and whether both staves are read; the shipped reading ladder starts with the white keys from C4 to G4 on the treble staff and at its top holds every key from C2 to C7.
- **core_22.AC3** The lint keeps `src/core/concepts` free of the difficulty estimator and the templates, and the rest of core reaches it only through `index.ts`.
- **core_22.AC4** `demandOf` gives each ladder the highest level whose new thing a passage holds, with its thing and bar, 0 for a ladder it holds nothing of, and reports a thing no level holds; every shipped piece gets a demand, and every note it reads (bar double sharps and flats, E sharp, B sharp, C flat and F flat) is on the reading ladder.
- **core_22.AC5** The reading finder reads each note on the staff of its track, a note spelled another way as another thing, and both staves when both hands play.
- **core_22.AC6** The values finder finds note and rest lengths, a whole bar's rest in any meter as a whole rest, a tie, syncopation (and a dotted quarter and eighth as none), and a triplet as one thing.
- **core_22.AC7** The intervals finder counts the distance on the staff from note to note per hand, never through a chord or across the hands, in the bar the step lands in.
- **core_22.AC8** Each level of every shipped ladder, made into a tiny passage from its own rule, has a demand of exactly that level on its ladder and nothing beyond it.
- **core_22.AC9** `profileOf` gives a passage's demand beside core_08's load, score and points, `fitted` false; of bar ranges it gives the demand of those bars only, at the bars as written, and a jump across a seam counts.
- **core_22.AC10** `lintPieces` gives each piece its demand on the ladders it finds beside the pieces folder (none when there are none), and `piece:lint` prints it in one line with what is beyond them.
- **core_22.AC11** A ladder's sheet holds every level with what it adds, its sources by name, its contested mark and its example (no title or tempo line), loads the pinned abcjs with its fingerprint, and no text of a ladder can end its script; an example writes an accidental only where its bar needs one and puts the new notes between known white keys.
- **core_22.AC12** [human] The maintainer looks over the reading ladder's sheet and decides whether a teacher is asked to read the sheets (program-difficulty section 7).

## TODO

- TODO(R2): the demand in the piece preview's difficulty panel (`src/dev/difficultyPanel.ts`), with the thing and bar that set each level.
- TODO(R3): settle the shapes of the sheet examples (`AX-3 provisional` in `tools/analysis/ladderExamples.ts`) when a teacher reads the sheets.
- NEEDS-HUMAN: read the reading ladder's sheet (published to the maintainer as a private page; make it again with `npx tsx tools/analysis/ladder-sheet-cli.ts reading`) and decide whether a teacher reads the sheets (AC12).
- TODO(R2): slice 1.4, `stretch(demand, levels)`: where a passage is above a student's levels, for the gap bonus of ft_0_10.
- TODO(R3): the level-rise rule of pillars.md section 5.2 rule 3 and the student's level per ladder in the knowledge document (core_14); the note trainer reads the reading ladder in place of its steps.
- TODO(R3): sources from printed teaching for the reading ladder beyond the game's own docs (piano methods, an exam board's tables), before a teacher reads its sheet.
