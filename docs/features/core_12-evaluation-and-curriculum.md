---
id: "core_12"
title: "Evaluation of plays and the curriculum model"
scope: "Pure core: the play score and its parts per hand, the level of a piece (median of the last plays), the consistency rule, standard deviation and histogram data, Theil-Sen extrapolation to a deadline with a band, expected level from base and priority, urgency, colours and medals; the curriculum per player (pieces, deadlines, priorities, rules) as a versioned document"
effort: "large"
status: "in progress: the model as pure functions, statuses, the curriculum document and the practice log's share per hand with onset deviation are built; a wrong key's onset is not counted yet"
completeness: 75
depends_on: ["core_04", "core_10", "core_11"]
---
# core_12: Evaluation of plays and the curriculum model

Stage 1 or 2 of the [characters and teacher programme](../architect/program-characters-teacher.md). Index: [FEATURES.md](FEATURES.md).

Plan F11 and section 4. Later slices: requirement rules per bar and hand with AND/OR (F12), the test (4.7), spaced repetition and the memory trainer (F13).

## Rules

- The model of d139 is pure functions in `src/core/curriculum/evaluate.ts` with defaults in `content/curriculum/evaluation.json` (AC1, AC3 to AC8). `playResultsFromLog` (`src/core/curriculum/fromLog.ts`) reads the practice log as plays. The teacher's screen reads `curriculumStatuses` (ft_1_26, ft_1_26).
- Each bar in the practice log keeps its share per hand (`hands` on `BarPlay`, by the hand of each note's track): notes, first tries, and in Tempo mode the notes on time and the signed onset deviation of every note pressed in time, as count, sum and sum of squares in ticks at the written tempo (AC2). `playResultsFromLog` sums them into each play's `hands` (A.11 `HandMeasure`, exact mean and spread); a play with a bar kept before this has no hands. An optional field: older saves read as before, no version step (d069.3). In Wait mode each hand keeps the judge's interval error of each step's first key instead (`intervals`, whole ms), read as the play's `intervalMeanMs` and `intervalSpreadMs`.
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

- TODO(builder, R3): a wrong key's onset counted for rhythm (core_12.AC2's last words): `WrongNoteJudged` carries no timing, so today only the notes pressed right (first try or later) give onsets. Needs a judge event change (`docs/futureproofing.md` 1.3, the event version as in d093): ask the architect first.
- TODO(builder, R3): one meaning of timing in the play score: `playScore` counts notes on time while `runScore` (`fromLog.ts`) uses the 0..100 bar timing score; test the same data both ways ([program-curriculum.md](../architect/program-curriculum.md) section 5).
- TODO(builder, R3): keep a short summary per whole play beside the bars, so the 600 bar plays a piece keep (about nine whole plays of a 64-bar piece) never cut the evaluator's window of 10.
- TODO(builder, R3): a level says its mode; Wait and Tempo plays are not mixed in one level unless the window asks for it.
- TODO(builder, R3): a whole play with a restarted bar counts as a play, with the restart kept as a fact (`wholePiecePlays`).
- TODO(builder, R3): cap the expected level at 100, so gold stays reachable with base 100 and priority 10.
- TODO(builder, R3): keep Wait mode's interval error per hand in `HandBar` as an optional field (d069.3); the judge measures it and it is dropped today.
- The wrong key's onset (the first tag above) is approved as an optional field on `WrongNoteJudged` ([d325](../decisions/game.md#d325)).
- ft_1_26 (released early): the teacher's first screen reads this feature's statuses (ft_1_26); the query part is tagged there.
- Later (stage 3): requirement rules per bar and hand with AND/OR, the test, spaced repetition and the memory trainer.
