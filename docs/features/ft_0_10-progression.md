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
- Consistency: a piece pays a bonus once (`consistencyBonus`, 30 piece XP), on the pass with which core_12's retained status is first reached and the piece has clean passes on at least 3 separate days (`src/core/progression/consistency.ts`; AX-3 provisional: core_12's default expected level, the passes' grades; TODO(architect, R3): settle the bonus and the days).
- A miss bite of the XP bank stops at its floor, so many misses on one note cannot drain the bank; only idle clicks bite below it.

## Acceptance criteria

- **ft_0_10.AC1** XP and level rules are unit-tested.
- **ft_0_10.AC2** Saves survive a reload.
- **ft_0_10.AC3** No punishing loss of XP.
- **ft_0_10.AC4** A second profile has separate progress.
- **ft_0_10.AC5** A migration test runs from a v1 fixture.
- **ft_0_10.AC6** Export then import reproduces the state.

## Reward signals

What the rewards answer to today, checked against what a growing reader should be paid for:

- **Farming a familiar piece pays little.** Since d098 practice pays the player no XP; a repeat that brings no new star pays its piece 30 % of the base (`replayFactor`), and the two-hands bonus multiplies only piece XP. Repeating a known piece raises only that piece's level.
- **Drilling a trainer pays by difficulty and newness.** The note-name, shape and chord trainers and a lesson pay a right answer 10 XP a note times the step's difficulty (`stepDifficulty`: 0.3 at the easiest step up to 1 at the hardest) times how new or due its item is (`familiarity`): a new item, and a known one's first two right answers of a day, pay in full; each further right answer that day pays half the one before (`src/core/progression/trainerReward.ts`, the profile's `trainerItems`). XP already earned stays. AX-3 provisional: the easiest share, the new and due counts, and "due" as the first answers of a day until core_15 schedules items; TODO(architect, R2): settle them, or read core_15's schedule once it is built.
- **Rhythm counts in Tempo mode.** A Tempo pass's accuracy part and its stars come from core_12's play score; Wait mode is pitch only.
- **Helps cost XP** (`hintFactor`, `applyHelpFactors`): kept.
- **Days of practice** pay the consistency bonus once per piece.
- **Unfamiliar music and continuity after a mistake** are not measured for a reward; first sight measures and pays them ([ft_1_49](ft_1_49-first-sight.md) rules 7 and 12).

