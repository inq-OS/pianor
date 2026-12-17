---
id: "ft_0_10"
title: "Progression"
scope: "XP, levels, several players, versioned saves"
effort: "done"
status: "done; numbers provisional"
completeness: 100
---
# ft_0_10: Progression

XP and levels from results, several players, versioned saves. Levels lock and turn off nothing. Decision: [d021](../decisions/saves.md#d021).

## Rules

- `src/core/progression`: XP from results (accuracy, completion, hint cost, the two-hands multiplier of ft_0_15), and levels, driven by domain events. Save and load through an `io/storage` interface (IndexedDB or localStorage): versioned, `profileId`-scoped, attempt event log, JSON export and import.
- Numbers are provisional, in `content/curriculum/progression.json`, with the harder defaults of the difficulty review: two stars from 75%, three from 95% (`src/core/scoring/stars.ts`), a plain repeat earns 30% of the base, each hint kind costs up to 40% (never more than half in total), the XP bank bites 2% at every level (`content/curriculum/xpBank.json`).
- Since ft_1_13 ([d098](../decisions/game.md#d098)) a piece has its own XP and level, a new practice pass gives the player the XP of AC9, and player levels lock no piece. Saved XP and stars are never recomputed; only a v0 save, replayed on migration, gets new numbers. Each pass saves the XP it earned its piece (`pieceXp`); a pass saved before that is worked out by the rules of its time, frozen in `src/core/progression/legacyPieceXp.ts`, so a changed number never lowers a piece's XP (`pieceXp.golden.test.ts`). The piece and player level curves are read as they are today.
- A pass's grade (`passGrade`, `src/core/scoring/grade.ts`) gives its stars and the accuracy part of its XP: in Wait mode the first-try share, in Tempo mode core_12's play score (pitch 60, timing 30, tempo 10), saved as the attempt's `grade`. A first pass's completion and first-time bonus scale by the first-try share, so a piece finished by sweeping keys pays little (`computePassXp`).
- Consistency: a piece pays a bonus once (`consistencyBonus`, 30 piece XP), on the pass with which core_12's retained status is first reached and the piece has clean passes on at least 3 separate days (`src/core/progression/consistency.ts`; AX-3 provisional: core_12's default expected level, the passes' grades; TODO(R3): settle the bonus and the days).
- A miss bite of the XP bank stops at its floor, so many misses on one note cannot drain the bank; only idle clicks bite below it.

## Acceptance criteria

- **ft_0_10.AC1** XP and level rules are unit-tested.
- **ft_0_10.AC2** Saves survive a reload.
- **ft_0_10.AC3** No punishing loss of XP.
- **ft_0_10.AC4** A second profile has separate progress.
- **ft_0_10.AC5** A migration test runs from a v1 fixture.
- **ft_0_10.AC6** Export then import reproduces the state.
- **ft_0_10.AC7** Leaving a trainer after five or more items shows a summary of the session with the XP earned, the items, the first-try share and the longest run, each against the average of the player's latest sessions once there are two; the session is kept on the profile once.
- **ft_0_10.AC8** The trainers, lessons, Kiur's questions and the test pay their XP through a buffer: a fraction of an XP waits there, saved with the profile, and whole XP moves on to the player; nothing in it is lost or taken away ([d356](../decisions/game.md#d356)).
- **ft_0_10.AC9** A finished practice pass pays the player XP by the difficulty of the piece at the tempo played (never above the written tempo), times the pass's grade and the steadiness of the beat, less for the same piece played many times a day, through the buffer: four bars of C in quarters at an uneven beat pay about 1 and never above 2, two clean bars of eighth triplets in 3/4 at 90 bpm about 10 (d356).
- **ft_0_10.AC10** A finished item of a lesson, a card of Kiur's questions or an item of the test pays once, by the difficulty of its notes read as a line (a quarter a note at 60 bpm, at the pace played and never above it), times the steadiness of that pace, halved for each wrong key, times how new or due the item is, through the buffer; never per note: sixteen notes of C, D and E read evenly pay at most 4, a line of wide leaps several times that (d356).
- **ft_0_10.AC11** A streak answer of the note-name or ear trainer, and a character's tug, are priced by how new or due their item is today (`note:<midi>`, `ear:...`, `tug:<character>:<piece>`, `familiarity`): five keys answered at the top of the streak all day pay under a tenth of the unguarded sum, a wider step pays more for the same answers, and a character's tug won again the same day pays less, a lost one keeping its small pay (d356); the day is the player's own.
- **ft_0_10.AC12** A note of the note-name trainer pays by the gap between its reading demand and the student's reading level (core_22.AC14), a question of the ear trainer by its ear demand against the ear level (core_22.AC15): a tenth more for each level above it, up to ten; in full down to five levels below; half for each further five; a practice pass gets the largest bonus of its reading, note values and steps demands above the student's levels there, never less (d360).
- **ft_0_10.AC13** The player's card shows the player level as the sum of the student's levels on the concept ladders, the XP as the rank beside it, and a row of dots per ladder with the level reached; a new player is level 0 and rank 1 (`src/core/concepts/playerLevel.test.ts`, `tests/e2e/skill-chart.spec.ts`).

## Where XP is going ([d356](../decisions/game.md#d356))

- **The buffer** (built, AC8): `addTrainerXp` keeps the part of an XP that is not yet whole in the profile's optional `xpCarry` (no save version bump, d069); the screens show the whole XP it moved on. The ear trainer pays a question found after wrong keys 1 XP halved for each (`missedXp`): four questions each found on the third try make 1 XP.
- **Pieces pay by what was played** (built, AC9): a practice pass pays the player core_08's difficulty points of the piece at the tempo the student actually played (never above the written tempo), times the pass's grade, times the steadiness of the beat (`playMeasure`, `playXp` in `src/core/progression/playXp.ts`, one XP a point), times how new or due the piece is today (`piece:<id>`, as a trainer item), times the hints and helps, through the buffer. Four bars of C in quarters at an uneven beat pay about 1, two clean bars of eighth triplets in 3/4 at 90 bpm 10; a hard piece crawled through in Wait mode pays as a slow one. The piece's own XP keeps its rule (ft_1_13).
- **Lessons, Kiur's questions and the test pay by the line** (built, AC10): a finished item pays once (`lineXp`, `readingLine` in `src/core/progression/playXp.ts`; `payLine` in the profile): its notes as an even line of quarters at `READING_BPM` (60), the difficulty taken at the pace the student read it (never above), times the steadiness of that pace, halved for each wrong key as in the ear trainer, times how new or due the item is (`lesson:<id>:<notes>`, `recall:<card>`, `test:<test>:<item>`), through the buffer. AX-3 provisional: the reading tempo; TODO(R2): tune after a playtest.
- **The easiest step is bounded** (built, AC11): a streak answer pays `streakXp` times how new or due its key is today (`payStreak` in the profile), so the few keys of an easy step come back often and soon pay little, while a wider step's keys stay due longer; a character's tug pays its prize the same way. AX-3 provisional: a stopgap until the gap rule below reads the student's level per ladder.
- TODO(R2): a phrase of an exchange pays as a line (AC10).
- **The player level is the sum of the concept levels** (built, AC13, [d361](../decisions/game.md#d361); `playerLevel`, `ladderRows` in `src/core/concepts/playerLevel.ts`): the student's levels on the reading, note values, steps and leaps and ear ladders (core_22) added up. The player's card shows it first, then the XP rank, and under the stats a row per ladder: its symbol, a dot per level (gold reached, a gold ring the next, faint after) and the level reached; a ladder's name is never written (d312). XP keeps its own rank on the shield (ft_1_09): every XP level in words is the rank ("Rank 3", "Rank up!"). Nothing locks.
- TODO(painter, R2): a reading symbol for the card's reading row (and the skill chart's reading axis) that does not look like the rhythm symbol at card size; today both are a note with a stem (`TOOL_ICONS.noteNames`, `TOOL_ICONS.tempo` in `src/game/ui/pixel/skillArt.ts`). The maintainer asked for it.
- TODO(painter, R2): the painted look of d361, a tree on the player's card (the page the shield opens), not in the room, with a branch per concept and a leaf per level, the player level on its trunk; it replaces or joins the card's rows when the maintainer has seen it.
- TODO(R2): the card's rows open the ladder's next level (its sheet example) on a press, after an ergonomics review.
- **The gap rule** (built for reading, AC12; `gapFactor` in `src/core/concepts/studentLevel.ts`): a reward weighs what the student is expected to know, the demand of the item or the bars against the student's level on that ladder (core_22.AC14). Above it pays a tenth more for each level, up to ten; more than five levels below it pays half for each further five. A note of the note-name trainer weighs both ways against the reading level, and a question of the ear trainer against the ear level (core_22 rule 15), each one thing on its ladder, exact; a practice pass takes only the bonus, the largest of its reading, note values and steps demands against the student's levels there (note values and steps once the student has a level on them, so a record with no rhythm answers yet pays no bonus for that alone), since a piece easy on its ladders may still be hard to play. AX-3 provisional: the numbers (`GAP_RULE`).
- TODO(R3): with every ladder holding a student level (core_22), weigh again whether the same-day stopgap of AC11 is still needed.

## Farming map

Every way XP could be gathered with little reading or playing, and what guards it. `open` is a gap the TODO tags above close.

| Source | The cheap way | Guard today | Status |
|---|---|---|---|
| Note-name trainer | choose step 1 (five white keys) and run the streak to 10 XP a name, about one second each | each key pays less the more it is answered that day, so five keys bound a day's pay; a name shown after a wrong press pays 0 (AC11) | guarded: a note far below the reading level pays half for each five levels past five (AC12) |
| Ear trainer | choose row 1 (three keys) and run the streak | a wrong key halves the XP (AC8); each question pays less the more it is answered that day (AC11) | bounded: as the note-name trainer |
| Lessons, Kiur's questions, the test | play a lesson with many notes; repeat it | an item pays once by its line's difficulty, not its notes, and less each time the same day (AC10) | guarded |
| Tugs | tug a tiny piece of two bars of C | Kiur's practice tug pays no XP; a character's tug is on its own piece, after it is learned and practised, and pays less when played again the same day (AC11) | guarded |
| Own pieces | write many tiny pieces in the piece maker; each first pass pays its piece about 70 XP | the player is paid by difficulty, so a tiny piece pays about 1 (AC9); the piece's own XP still pays 70 | guarded for the player |
| A written-hard own piece crawled in Wait mode | write chromatic sixteenths at a fast tempo, then play them slowly | the difficulty is taken at the tempo played (AC9) | guarded |
| One piece played over and over | loop a known piece all afternoon | the first two passes of a day pay in full, each more half the one before (AC9) | guarded |
| Scales and triads | repeat the easiest shape | XP by the chart's difficulty and evenness; a shape repeated the same day halves | guarded |
| Chords | repeat white-key triads | 1 XP a chord and the same-day halving | guarded |
| First sight | stay on the lowest frame | the frame rises by itself; full XP for five passages a day, then half | guarded |
| Consistency bonus | | once per piece, needs three days | guarded |

## Reward signals

What the rewards answer to today, checked against what a growing reader should be paid for:

- **Farming a familiar piece pays little.** The player is paid by AC9, a piece played many times a day paying less each time; a repeat that brings no new star pays its piece 30 % of the base (`replayFactor`), and the two-hands bonus multiplies only piece XP. Repeating a known piece raises only that piece's level.
- **Drilling a trainer pays by what it asks** ([d343](../decisions/game.md#d343)). The note-name and ear trainers pay a right answer by its place in a run of right answers: 1 XP, then 2, up to 10, and a wrong answer pays nothing and starts the run again (`streakXp`, ft_0_17.AC13, ft_1_10.AC14). A scale or triad pays once, when the round ends or is left: core_08's score of its chart times 3, by the notes played right, by the evenness of the beat (`evennessFactor`) and by how new or due the shape is (ft_1_29.AC9). A right chord pays 1 XP for a triad on white keys, 2 for a triad with a black key and 3 for a chord of four notes, times how new or due the chord is (`chordXp`, ft_1_29.AC10); in a step of two chords in a row a quick change adds 1, 2 or 3 (ft_1_29.AC11). A finished item of a lesson, of Kiur's questions or of the test pays once by its line (AC10), times how new or due it is: a new item, and a known one's first two right answers of a day, pay in full; each further right answer that day pays half the one before (`familiarity`, which prices the chords, the scales and the pair bonuses too; `src/core/progression/trainerReward.ts`, the profile's `trainerItems`). XP already earned stays. AX-3 provisional: the easiest share, the new and due counts, and "due" as the first answers of a day until core_15 schedules items; TODO(R2): settle them, or read core_15's schedule once it is built.
- **XP sources at a glance** (the player's XP; level 2 needs 100 XP, level 3 250, level 4 450). Practice of a piece: its difficulty points at the tempo played, by grade and steadiness (AC9). A character's tug won: 30, 45 or 60 by level, less when played again the same day (AC11). Note-name and ear trainer: 1 to 10 a right answer by the run, times how new or due its key is that day (AC11); the ear trainer 1 halved for each wrong key. Fractions wait in the buffer (AC8). Scale or triad: about 10 for a clean even C major, up to about 18. Chord: 1, 2 or 3 a chord, and 1 to 3 more for a quick change of two. First sight: 5 times the frame's level a counted passage, at least 1. A lesson item, Kiur's question or a test item: its line's difficulty points, about 1 to 3 for a line of steps, more for leaps (AC10). One ceiling is left: a clean run of 10 right answers in a row pays 10 XP an answer, so a minute of fluent note reading can pay more than a won tug (the maintainer's own streak rule, left as it is). TODO(R2): settle after a playtest whether the streak's top needs a daily soft cap.
- **A session ends in a summary** (ft_0_10.AC7). The note-name, ear, scale and chord trainers keep each visit of five or more items as a session record (`TrainerSession`, `core/trainer/session.ts`; the profile's optional `trainerSessions`, the latest 120, no save version bump) and, on leaving, show one overlay (`TrainerSummaryScene`) of symbols and numbers: the XP, the items asked, the share right the first time, the longest run in a row and, for scales and triads, how even the tempo was; once the player has two earlier sessions of that trainer each value stands beside the average of their latest ten (▲ above it, ▼ below it, = within 5 %). AX-3 provisional: the five items, the ten sessions, the 5 % band; TODO(R2): settle them after a playtest. First sight and the lessons show their own results; the circle of fifths has no round.
- **Rhythm counts in Tempo mode.** A Tempo pass's accuracy part and its stars come from core_12's play score; Wait mode is pitch only.
- **Helps cost XP** (`hintFactor`, `applyHelpFactors`): kept.
- **Days of practice** pay the consistency bonus once per piece.
- **Unfamiliar music and continuity after a mistake** are not measured for a reward; first sight measures and pays them ([ft_1_49](ft_1_49-first-sight.md) rules 7 and 12).

