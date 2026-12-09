---
id: "core_22"
title: "Concept ladders: small levels per musical concept, one ladder for every pillar"
scope: "Pure core and content: one ladder file per concept (reading notes, note values and rests, steps and leaps, keys, chords, hands, ...), each level adding one new thing with its sources and a contested mark where the sources disagree; the checks a schema cannot make; what a level allows; the finding rules that give the level a passage needs, the profile of a passage and where it stretches a student; a printed sheet per ladder for a teacher to read; the level-rise rule from what was played"
effort: "large"
status: "slice 1.1 built: the content contract, its checks, what a reading level allows, and the reading ladder drafted from books (48 levels); the finding rules and the profile (1.2), the ladder sheets (1.3), the stretch (1.4) and the level-rise rule are planned"
completeness: 10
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
6. **The reading ladder first** (`content/ladders/reading.json`, 48 levels, drafted): the white keys around middle C on the treble staff, then the bass staff down to C3, both staves at once, the black keys from C3 to C5 (the note trainer's third step), then the rest of each staff and the notes beyond it out to the keyboard's ends (C2 to C7), and their black keys. At its top it holds every key of the keyboard. It replaces the note trainer's four steps once the trainer reads it ([ft_0_17](ft_0_17-note-trainer.md)).
7. **Nothing locks** (d355, d113): a level is where the game starts and what a character asks, never a gate.
8. **Imports run one way:** `src/core/concepts` imports neither the difficulty estimator nor the templates, which build on it; the rest of core reaches it only through its door. The lint holds it.

AX-0: a level is true by construction, so a reward for reading above one's level pays for real reading. AX-3 provisional: every ladder's order until a teacher has read its sheet, and the size of each step.

## Acceptance criteria

- **core_22.AC1** A ladder file is read by a zod schema with a `schemaVersion`; a rule of another kind than its ladder, or a note that is not spelled, is refused; `ladderProblems` finds a gap in the numbering, a level that adds nothing new and an unknown source; every file in `content/ladders/` reads with no problem, in a unit test.
- **core_22.AC2** `readingAllowed` gathers the notes of every level up to the one asked, by staff, and whether both staves are read; the shipped reading ladder starts with the white keys from C4 to G4 on the treble staff and at its top holds every key from C2 to C7.
- **core_22.AC3** The lint keeps `src/core/concepts` free of the difficulty estimator and the templates, and the rest of core reaches it only through `index.ts`.

## TODO

- TODO(R2): slice 1.2, the finding rules and `profileOf` (program-difficulty section 4.2) with three ladders: reading notes, note values and rests, steps and leaps; a check that each level's rule fires on its example and on no example of a lower level (program-difficulty section 5.1).
- TODO(R2): slice 1.3, a printed sheet per ladder (every level, what it adds, one example phrase on the staff, its sources, its contested marks); the reading ladder's sheet goes to the maintainer first (program-difficulty section 7).
- TODO(R2): slice 1.4, `stretch(demand, levels)`: where a passage is above a student's levels, for the gap bonus of ft_0_10.
- TODO(R3): the level-rise rule of pillars.md section 5.2 rule 3 and the student's level per ladder in the knowledge document (core_14); the note trainer reads the reading ladder in place of its steps.
- TODO(R3): sources from printed teaching for the reading ladder beyond the game's own docs (piano methods, an exam board's tables), before a teacher reads its sheet.
