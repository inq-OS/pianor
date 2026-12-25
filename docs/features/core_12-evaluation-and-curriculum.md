---
id: "core_12"
title: "Evaluation of plays and the curriculum model"
scope: "Pure core: the play score and its parts per hand, the level of a piece (median of the last plays), the consistency rule, standard deviation and histogram data, Theil-Sen extrapolation to a deadline with a band, expected level from base and priority, urgency, colours and medals; the curriculum per player (pieces, deadlines, priorities, rules) as a versioned document"
effort: "large"
status: "in progress: the model as pure functions, statuses, the curriculum document and the practice log's share per hand with onset deviation, a wrong key's first try among them, are built, and every criterion is met; the numbers of retained measured on simulated learners, no real play yet; requirement rules (F12) and the memory trainer (F13) not begun"
completeness: 85
depends_on: ["core_04", "core_10", "core_11"]
---
# core_12: Evaluation of plays and the curriculum model

Stage 1 or 2 of the [characters and teacher programme](../architect/program-characters-teacher.md). Index: [FEATURES.md](FEATURES.md).

Plan F11 and section 4. Later slices: requirement rules per bar and hand with AND/OR (F12) and the memory trainer (F13); spaced repetition is [core_15](core_15-spaced-recall.md), the test the road's ([ft_1_45](ft_1_45-the-students-road.md)).

## Rules

- The model of d139 is pure functions in `src/core/curriculum/evaluate.ts` with defaults in `content/curriculum/evaluation.json` (AC1, AC3 to AC8). `playResultsFromLog` (`src/core/curriculum/fromLog.ts`) reads the practice log as plays. The teacher's screen reads `curriculumStatuses` (ft_1_26, ft_1_26).
- Each bar in the practice log keeps its share per hand (`hands` on `BarPlay`, by the hand of each note's track): notes, first tries, and in Tempo mode the notes on time and the signed onset deviation of every note pressed in time, as count, sum and sum of squares in ticks at the written tempo (AC2). `playResultsFromLog` sums them into each play's `hands` (A.11 `HandMeasure`, exact mean and spread); a play with a bar kept before this has no hands. An optional field: older saves read as before, no version step (d069.3). In Wait mode each hand keeps the judge's interval error of each step's first key instead (`intervals`, whole ms), read as the play's `intervalMeanMs` and `intervalSpreadMs`.
- **A wrong key tells when it was pressed** (AC2): a wrong try's event carries its interval error (Wait mode, for the first key of a step) or its onset error (Tempo mode) as the optional `intervalErrorMs` on `WrongNoteJudged` ([d325](../decisions/game.md#d325), event version 3). `recordBars` measures a note's rhythm by its first try, right or wrong, so a key corrected late no longer reads as a late onset. The notes on time are still only those pressed right.
- **Retained, measured** (`npx tsx tools/analysis/known-trial-cli.ts`, `src/core/autoplay/knownTrial.ts`, simulated learners whose true level is known, [ft_1_71](ft_1_71-simulated-learner.md)). `AX-3 provisional:` Y = 3, Z = 3, B = 30, our choice, not confirmed by the maintainer; a piece whose Y, Z or B the teacher set before keeps the three it was saved with, and the consistency bonus has its own (ft_0_10). With the numbers before (3, 2, 15) one bad play kept a known piece from counting for ten plays. On two crowds the numbers were not chosen on, 300 learners a theory, at the expected level 85:

  | | before | now |
  |---|---|---|
  | called retained, but more than 5 points under the level the next day | 0 to 1% | 0 to 3% |
  | plays from truly there to the call, the middle student | 9.5 to 11 | 5 to 8 |
  | the same, nine students in ten | 23 to 29 | 14 to 16 |
  | plays by a student who is there, after which the game does not say so | 23 to 41% | 8 to 16% |

  Tried and left: asking for two or three different days changed nothing; a moving average did no better than the count; a B of 40 let a piece half wrong count. Where a student's days differ much (7 points up or down instead of 3) wrong calls about double. A real player's backup answers it with `piece.retained` (core_24).
- **One meaning of timing.** The play score's timing part is the notes on time over the notes (`barOnTime` in `src/core/progression/playRuns.ts`), the same from the log (`runScore`, `playResultsFromLog`) as from the hands (`playScore`); only a bar kept before the hands falls back to its 0 to 100 timing score over its notes.
- **A play is cut the same everywhere** (`barRuns`): bars of one mode and tempo, each the next bar or one played again (a play started again from a bar, core_03 rule 8); bar 0 starts a new play, a skipped bar breaks it. A whole play that went back keeps how often (`restarts`) and its score counts every bar played, the ones played again too (AX-1).
- **No whole play is lost to the bar cap.** When the cap of 600 bar plays drops the first bar of a run that began at bar 0, `appendBarPlays` keeps the run as one summary in the log's `wholePlays` (at most 300 per piece, AX-3 provisional; optional, d069.3), and `playResultsFromLog`, `cleanPlaysSince` and `cleanPlayDays` read the summaries with the bars.
- **A level says its mode.** `pieceStatus` measures the window's mode, `both` only when the window asks for it, else the mode of the newest play (`levelMode`, AX-3 provisional), and says it as `mode`.

## Acceptance criteria

All AX-3 provisional until built and tried; numbers are content, not code.

- **core_12.AC1** A play gives a measured result with its parts shown separately: pitch accuracy per hand, timing per hand (Tempo mode: mean and spread of onset deviation), tempo reached, misses by reason, must-hit notes kept; the play score folds them by weights from content (default pitch 60, timing 30, tempo 10 in Tempo mode; pitch 100 in Wait mode).
- **core_12.AC2** The practice log gains the onset deviation of each note per hand (a document change under core_11) so rhythm steadiness per hand can be measured, wrong notes counted for rhythm.
- **core_12.AC3** The level of a piece is the median of its last X plays (default 10); one play of 100 after ten of 60 does not make it retained (a test with this example).
- **core_12.AC4** Retained: of the last X plays at least Y (default 3) reach the expected level A, at most Z fall below it, none by more than B points; X, Y, Z, B per piece with defaults from content.
- **core_12.AC5** Statistics for the teacher: mean, median, standard deviation and a histogram of play scores, filtered by the last N plays or days, mode and tempo.
- **core_12.AC6** Extrapolation: Theil-Sen trend over the last N practice days projected to the deadline, capped at 100, with a band from the spread; no projection under 3 plays.
- **core_12.AC7** Expected level = base (default 85) + priority (1 to 10), at most 100; urgency ranks pieces as in [d139](../decisions/game.md#d139), with the example A: priority 2, B: priority 8, B first, as a test.
- **core_12.AC8** Colour (purple, scaled green, strong green) and medal (bronze 85 to 95, silver 96 to 105, gold above, of achieved over expected; a perfect level of 100 is gold, so gold stays reachable at an expected level of 100) are pure functions with tests.
- **core_12.AC9** The curriculum document per player (core_11): curriculum pieces with deadline, priority, overrides of the numbers, calendar entries and notes; only the teacher's screen writes it.

## Parts

- ft_1_26 (released early): the teacher's first screen reads this feature's statuses (ft_1_26); the query part is tagged there.
- Later (stage 3): requirement rules per bar and hand with AND/OR and the memory trainer.
