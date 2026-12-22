---
id: "ft_1_74"
title: "The placing round: a student who already reads starts at their level"
scope: "About five minutes of short new tunes, each picked by how the last ones went, that set a student's first levels on the reading branches, note values and steps and leaps, so one who already reads does not climb from nothing for months; never a test, with no score and nothing to fail; Kiur brings it, the teacher starts it, switches it off or takes its levels back"
effort: "medium"
status: "slice 1 built (the climb in the core, tried on simulated students, no screen yet)"
completeness: 35
depends_on: ["core_22", "core_21", "ft_1_71"]
---
# ft_1_74: The placing round

Release R2. Index: [FEATURES.md](FEATURES.md). The levels: [core_22](core_22-concept-ladders.md); the tunes: [core_21](core_21-templates.md).

A level rises by twenty right answers on what it adds, over two days (core_22 rule 14). That is right for a learner and slow for a reader: on simulated students one who reads all 17 levels of note values stands at 4 after thirty days and 6 after sixty. This round finds where the student's reading ends and starts the levels there.

AX-0: the made phrases, the characters and the trainers then ask at the edge of what the student reads. AX-1: a level is given on the careful side, and only for tunes played at sight. AX-2.1: nothing is scored, praised or lost.

## Rules

1. **New tunes, one after another.** Each is a pair the phrase generator makes for one ladder and level (core_21), read at sight and played in Wait mode to its end. Of the tunes made for a level the one that asks what the level adds most often for its length is played, counted only where the play can answer (`pickTune`). Its notes are practice like any other.
2. **The climb** (`nextAsk` in `src/core/placing/round.ts`): not every level in order. The first tune is in the first position (reading C4, level 3); after it the round asks the ladder and level whose answer would tell the most, so it goes up in leaps and halves the gap after a miss. A reading branch is asked once what it grows from is read (core_22 rule 19), note values and leaps once C4 to G4 are. A level is asked at most twice, and none that the student has less than three chances in ten to read.
3. **What a tune tells** (`src/core/placing/answers.ts`, `belief.ts`): for every step, what it asks on each ladder (the note as written on its staff, both staves, the step or leap that lands on it) and whether its key came right at once, slowly (worked out, against the student's own pace) or after a wrong one; and for every gap between two steps, whether it was as long as written, one answer however many things are written in it. The first key has nothing to time it by, so it is only right or wrong. The round keeps, for each ladder, how likely each level is to be the one the student reads up to. A wrong key is laid to what is not yet known to be read. One thing met many times in a tune counts as three answers, and one tune changes how likely a level is ten times at most, so one lucky tune does not carry the round.
4. **The end.** After five minutes no new tune is asked; earlier when every ladder that can be asked is settled, or when the student's reading ends below G4: a beginner plays two or three tunes. Left early, what was found stays.
5. **The level given** (`placedLevels`) is the highest one the student reads up to with nine chances in ten, and never above the highest that came out right in a tune. It is never below the level held. A round another day goes on from the levels held and finds more. Nothing locks (d113).
6. **Tried on simulated students** (`src/core/autoplay/placed.ts`, `npx tsx tools/analysis/placing-trial-cli.ts`): eleven kinds of student, forty of each, on the generator's tunes. One round gives a student past a first book 30 of 34 levels and one who reads everything 69 of 90; a second round on another day brings that to about 80. One who reads nothing is done in about two tunes and given next to none. Of the levels given 4 in 100 are too high, 1 in 100 by more than one. A second round raises both (5 and 2 in 100), so a third is not worth it. From the level it gives, a full reader of note values reaches the top within thirty days. The students are invented: this tells one design from another, not what a real student gets.
7. **When it comes** (planned, slice 2; the maintainer's choice): Kiur offers it once a student plays clean and quick above their levels, from the first lesson on, so a beginner never sees it. The teacher can start it any time.

`AX-3 provisional:` `PLACING_RULES`, `PLACING_LIKELY`, `ANSWER_RULES`, the simulated students.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The climb, the answers and the belief in the core; the trial on simulated students | medium |
| 2 | The round on the screen: Kiur's offer, a tune after another with a page to skip, what was found; the tunes made ahead in the generator's worker; the levels given kept apart from those earned | medium |
| 3 | The teacher's page: when the round comes, what it found, take the levels back | simple |

- TODO(R2): try `placing-trial-cli` again once every level's tunes ask each key the level adds (core_22's TODO on keys never asked), and set the numbers of rule 6 from it.

## Acceptance criteria

- **ft_1_74.AC1** A tune played in Wait mode gives an answer a step: right at once, slowly or wrongly, on the ladders and levels it asks; a tune worked out note by note is slow from its second key on; a gap is one answer, right only as written; a thing met many times counts as three answers; the tune picked for a level asks it.
- **ft_1_74.AC2** A right answer makes the levels that hold it likelier and a wrong one less; a wrong key is laid to what is not yet known to be read; one tune changes how likely a level is ten times at most.
- **ft_1_74.AC3** The round starts in the first position, ends within three tunes for a student who reads nothing, leaps up for one who reads everything, asks a branch only once its ground is read, asks no level more than twice and no new tune after five minutes, and gives a student who plays steadily no level above what they read.
- **ft_1_74.AC4** A round goes on from the levels held, finds more, and never gives less than them.
- **ft_1_74.AC5** On simulated students of eleven kinds more reading is given more levels, a student who reads nothing is done in a few tunes, and few levels are given more than one too high.
