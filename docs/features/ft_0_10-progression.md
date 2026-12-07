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
- Since ft_1_13 ([d098](../decisions/game.md#d098)) a piece has its own XP and level, a new practice pass gives the player 0 XP, and player levels lock no piece. Saved XP and stars are never recomputed; only a v0 save, replayed on migration, gets new numbers. Each pass saves the XP it earned its piece (`pieceXp`); a pass saved before that is worked out by the rules of its time, frozen in `src/core/progression/legacyPieceXp.ts`, so a changed number never lowers a piece's XP (`pieceXp.golden.test.ts`). The piece and player level curves are read as they are today.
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

## Reward signals

What the rewards answer to today, checked against what a growing reader should be paid for:

- **Farming a familiar piece pays little.** Since d098 practice pays the player no XP; a repeat that brings no new star pays its piece 30 % of the base (`replayFactor`), and the two-hands bonus multiplies only piece XP. Repeating a known piece raises only that piece's level.
- **Drilling a trainer pays by what it asks** ([d343](../decisions/game.md#d343)). The note-name and ear trainers pay a right answer by its place in a run of right answers: 1 XP, then 2, up to 10, and a wrong answer pays nothing and starts the run again (`streakXp`, ft_0_17.AC13, ft_1_10.AC14). A scale or triad pays once, when the round ends or is left: core_08's score of its chart times 3, by the notes played right, by the evenness of the beat (`evennessFactor`) and by how new or due the shape is (ft_1_29.AC9). A right chord pays 1 XP for a triad on white keys, 2 for a triad with a black key and 3 for a chord of four notes, times how new or due the chord is (`chordXp`, ft_1_29.AC10); in a step of two chords in a row a quick change adds 1, 2 or 3 (ft_1_29.AC11). A lesson pays a right answer 10 XP a note times the step's difficulty (`stepDifficulty`: 0.3 at the easiest step up to 1 at the hardest) times how new or due its item is (`familiarity`, which prices the chords, the scales and the pair bonuses too): a new item, and a known one's first two right answers of a day, pay in full; each further right answer that day pays half the one before (`src/core/progression/trainerReward.ts`, the profile's `trainerItems`). XP already earned stays. AX-3 provisional: the easiest share, the new and due counts, and "due" as the first answers of a day until core_15 schedules items; TODO(R2): settle them, or read core_15's schedule once it is built.
- **XP sources at a glance** (the player's XP; level 2 needs 100 XP, level 3 250, level 4 450). Practice of a piece: none for the player. A tug won: 30, 45 or 60 by level. Note-name and ear trainer: 1 to 10 a right answer by the run. Scale or triad: about 10 for a clean even C major, up to about 18. Chord: 1, 2 or 3 a chord, and 1 to 3 more for a quick change of two. First sight: 5 times the frame's level a counted passage, at least 1. A lesson, Kiur's question or the test: 3 to 10 a right note by the lesson's place. TODO(R2): the ceilings are not alike. A clean run of 10 right answers in a row pays 10 XP an answer, so a minute of fluent note reading can pay more than a won tug, and a lesson note pays more than a streak's first answers; settle whether the streak's top, the lessons' note pay or a daily soft cap should come down. NEEDS-HUMAN: the maintainer decides where the economy should sit.
- **A session ends in a summary** (ft_0_10.AC7). The note-name, ear, scale and chord trainers keep each visit of five or more items as a session record (`TrainerSession`, `core/trainer/session.ts`; the profile's optional `trainerSessions`, the latest 120, no save version bump) and, on leaving, show one overlay (`TrainerSummaryScene`) of symbols and numbers: the XP, the items asked, the share right the first time, the longest run in a row and, for scales and triads, how even the tempo was; once the player has two earlier sessions of that trainer each value stands beside the average of their latest ten (▲ above it, ▼ below it, = within 5 %). AX-3 provisional: the five items, the ten sessions, the 5 % band; TODO(R2): settle them after a playtest. First sight and the lessons show their own results; the circle of fifths has no round.
- **Rhythm counts in Tempo mode.** A Tempo pass's accuracy part and its stars come from core_12's play score; Wait mode is pitch only.
- **Helps cost XP** (`hintFactor`, `applyHelpFactors`): kept.
- **Days of practice** pay the consistency bonus once per piece.
- **Unfamiliar music and continuity after a mistake** are not measured for a reward; first sight measures and pays them ([ft_1_49](ft_1_49-first-sight.md) rules 7 and 12).

