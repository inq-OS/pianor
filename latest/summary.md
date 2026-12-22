# Test audit 2026-12-22 (ba879d5)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| autoplay-templates | 56.8% | new | 4808 | 2168 | 1494 |
| core-rest | 74.5% | new | 5044 | 836 | 890 |
| editor-text | 80.9% | from 2026-12-22 | 6278 | 1328 | 156 |
| import-trainer | 76.5% | from 2026-12-22 | 8747 | 2454 | 231 |
| io | 64.6% | from 2026-12-22 | 2708 | 944 | 540 |
| judge-learn | 83.7% | new | 5497 | 967 | 101 |
| layout | 72.2% | from 2026-12-22 | 8672 | 3104 | 231 |
| piece-abc | 88.1% | from 2026-12-22 | 1894 | 216 | 40 |
| piece-errands | 84.9% | from 2026-12-22 | 3905 | 581 | 112 |
| progression-chart | 84.7% | from 2026-12-22 | 3607 | 553 | 101 |
| tools-rest | 55.2% | from 2026-12-22 | 5384 | 2298 | 2074 |
| world | 78.2% | from 2026-12-22 | 7793 | 1671 | 497 |

No result this run: layout, editor-text, import-trainer, progression, chart, piece-abc-1, piece-abc-2, piece-errands, world, difficulty, concepts, io, tools-import, tools-rest. The lists of tests below come from the other areas alone.

## Survivors: changes no test noticed

Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts). Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/admin/adminLock.ts` | 17 | ConditionalExpression | `false` | 6 |
| `src/core/admin/adminRecord.ts` | 43 | ConditionalExpression | `false` | 15 |
| `src/core/admin/adminRecord.ts` | 47 | BlockStatement | `{}` | 2 |
| `src/core/admin/adminRecord.ts` | 50 | ConditionalExpression | `false` | 5 |
| `src/core/admin/adminRecord.ts` | 52 | ConditionalExpression | `false` | 5 |
| `src/core/admin/adminRecord.ts` | 52 | ConditionalExpression | `false` | 4 |
| `src/core/admin/adminRecord.ts` | 52 | StringLiteral | `"Stryker was here!"` | 4 |
| `src/core/admin/adminSettings.ts` | 63 | ConditionalExpression | `false` | 19 |
| `src/core/admin/adminSettings.ts` | 67 | BlockStatement | `{}` | 1 |
| `src/core/admin/adminUsers.ts` | 42 | LogicalOperator | `action === 'import' && row === null` | 1 |
| `src/core/admin/adminUsers.ts` | 42 | ConditionalExpression | `false` | 1 |
| `src/core/admin/adminUsers.ts` | 42 | StringLiteral | `""` | 1 |
| `src/core/admin/adminUsers.ts` | 42 | ConditionalExpression | `false` | 1 |
| `src/core/admin/castDefaults.ts` | 35 | ConditionalExpression | `false` | 3 |
| `src/core/admin/castDefaults.ts` | 40 | ConditionalExpression | `false` | 4 |
| `src/core/admin/castDefaults.ts` | 44 | BlockStatement | `{}` | 1 |
| `src/core/admin/castDefaults.ts` | 50 | ConditionalExpression | `false` | 3 |
| `src/core/admin/powerUsers.ts` | 45 | ConditionalExpression | `false` | 7 |
| `src/core/admin/powerUsers.ts` | 49 | BlockStatement | `{}` | 2 |
| `src/core/admin/powerUsers.ts` | 52 | ConditionalExpression | `false` | 7 |
| `src/core/admin/powerUsers.ts` | 54 | ConditionalExpression | `true` | 6 |
| `src/core/admin/powerUsers.ts` | 54 | StringLiteral | `"Stryker was here!"` | 6 |
| `src/core/admin/profileLocks.ts` | 45 | ConditionalExpression | `false` | 4 |
| `src/core/admin/profileLocks.ts` | 56 | ConditionalExpression | `false` | 9 |
| `src/core/admin/profileLocks.ts` | 56 | LogicalOperator | `typeof value !== 'object' && value === null` | 9 |
| `src/core/admin/profileLocks.ts` | 56 | ConditionalExpression | `false` | 9 |
| `src/core/admin/profileLocks.ts` | 56 | ConditionalExpression | `false` | 9 |
| `src/core/admin/profileLocks.ts` | 58 | ConditionalExpression | `true` | 9 |
| `src/core/admin/profileLocks.ts` | 58 | ConditionalExpression | `true` | 9 |
| `src/core/admin/profileLocks.ts` | 58 | ConditionalExpression | `true` | 9 |
| `src/core/admin/profileLocks.ts` | 58 | StringLiteral | `"Stryker was here!"` | 9 |
| `src/core/admin/profileLocks.ts` | 66 | ConditionalExpression | `false` | 13 |
| `src/core/admin/profileLocks.ts` | 70 | BlockStatement | `{}` | 1 |
| `src/core/admin/profileLocks.ts` | 73 | ConditionalExpression | `false` | 10 |
| `src/core/admin/profileLocks.ts` | 75 | ConditionalExpression | `false` | 10 |
| `src/core/admin/profileLocks.ts` | 75 | ConditionalExpression | `false` | 10 |
| `src/core/autoplay/autotrain.ts` | 83 | BlockStatement | `{}` | 0 |
| `src/core/autoplay/autotrain.ts` | 84 | UpdateOperator | `endless--` | 0 |
| `src/core/autoplay/autotrain.ts` | 103 | UpdateOperator | `risesUncounted--` | 0 |
| `src/core/autoplay/awaited.ts` | 11 | ConditionalExpression | `true` | 2 |
| `src/core/autoplay/awaited.ts` | 14 | CallExpression | `;` | 1 |
| `src/core/autoplay/awaited.ts` | 33 | ArithmeticOperator | `chart.notes[last]!.tick + chart.notes[last]!.dur + n.tick` | 2 |
| `src/core/autoplay/awaited.ts` | 63 | ConditionalExpression | `false` | 2 |
| `src/core/autoplay/awaited.ts` | 71 | MethodExpression | `Math.min(...state.awaiting.map(i => soundingTicks(chart, i))` | 2 |
| `src/core/autoplay/awaited.ts` | 74 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 75 | ConditionalExpression | `true` | 1 |
| `src/core/autoplay/awaited.ts` | 75 | EqualityOperator | `state.stepIndex + 1 <= ticks.length` | 1 |
| `src/core/autoplay/awaited.ts` | 75 | ArithmeticOperator | `state.stepIndex - 1` | 1 |
| `src/core/autoplay/awaited.ts` | 77 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 78 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 78 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 78 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 78 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 82 | ConditionalExpression | `true` | 1 |
| `src/core/autoplay/awaited.ts` | 82 | EqualityOperator | `state.stepIndex + 1 <= ticks.length` | 1 |
| `src/core/autoplay/awaited.ts` | 82 | ArithmeticOperator | `state.stepIndex - 1` | 1 |
| `src/core/autoplay/awaited.ts` | 84 | ArithmeticOperator | `msOf(tick) + msOf(tickOf(state.stepIndex - 1))` | 1 |
| `src/core/autoplay/awaited.ts` | 84 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/awaited.ts` | 84 | ArithmeticOperator | `msOf(tick) + msOf(handTick)` | 1 |
| `src/core/autoplay/grades.ts` | 57 | StringLiteral | ```` | 1 |
| `src/core/autoplay/grades.ts` | 81 | StringLiteral | ```` | 0 |
| `src/core/autoplay/grades.ts` | 81 | ConditionalExpression | `false` | 19 |
| `src/core/autoplay/grades.ts` | 89 | ArithmeticOperator | `(mirror[key] - v) * 2` | 17 |
| `src/core/autoplay/grades.ts` | 92 | ArrowFunction | `() => undefined` | 19 |
| `src/core/autoplay/grades.ts` | 92 | ConditionalExpression | `false` | 19 |
| `src/core/autoplay/grades.ts` | 93 | ConditionalExpression | `false` | 19 |
| `src/core/autoplay/grades.ts` | 93 | LogicalOperator | `shared(below) && shared(above)` | 19 |
| `src/core/autoplay/grades.ts` | 93 | BlockStatement | `{}` | 17 |
| `src/core/autoplay/grades.ts` | 123 | EqualityOperator | `Math.abs(onGrid * step - player[key]) <= step / 1000` | 1 |
| `src/core/autoplay/grades.ts` | 123 | EqualityOperator | `direction >= 0` | 1 |
| `src/core/autoplay/human.ts` | 69 | ConditionalExpression | `true` | 0 |
| `src/core/autoplay/human.ts` | 69 | ConditionalExpression | `false` | 0 |
| `src/core/autoplay/human.ts` | 69 | EqualityOperator | `a.kind !== 'off'` | 0 |
| `src/core/autoplay/human.ts` | 69 | StringLiteral | `""` | 0 |
| `src/core/autoplay/human.ts` | 69 | UnaryOperator | `+1` | 0 |
| `src/core/autoplay/human.ts` | 91 | ArrayDeclaration | `["Stryker was here"]` | 1 |
| `src/core/autoplay/human.ts` | 92 | ArrayDeclaration | `["Stryker was here"]` | 1 |
| `src/core/autoplay/human.ts` | 96 | StringLiteral | `""` | 0 |
| `src/core/autoplay/human.ts` | 96 | StringLiteral | `""` | 0 |
| `src/core/autoplay/human.ts` | 96 | StringLiteral | ```` | 1 |
| `src/core/autoplay/human.ts` | 96 | ConditionalExpression | `true` | 1 |
| `src/core/autoplay/human.ts` | 96 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/human.ts` | 96 | EqualityOperator | `fault.type !== 'NoteMissed'` | 1 |
| `src/core/autoplay/human.ts` | 96 | StringLiteral | `""` | 1 |
| `src/core/autoplay/human.ts` | 96 | StringLiteral | `""` | 1 |
| `src/core/autoplay/human.ts` | 97 | StringLiteral | `""` | 0 |
| `src/core/autoplay/human.ts` | 97 | UnaryOperator | `+1` | 0 |
| `src/core/autoplay/human.ts` | 97 | StringLiteral | `""` | 0 |
| `src/core/autoplay/human.ts` | 97 | ConditionalExpression | `true` | 1 |
| `src/core/autoplay/human.ts` | 97 | StringLiteral | `""` | 1 |
| `src/core/autoplay/human.ts` | 97 | ArithmeticOperator | `fault.bar - 1` | 1 |
| `src/core/autoplay/human.ts` | 97 | ArrayDeclaration | `["Stryker was here"]` | 1 |
| `src/core/autoplay/human.ts` | 97 | ConditionalExpression | `true` | 1 |
| `src/core/autoplay/human.ts` | 97 | ConditionalExpression | `false` | 1 |
| `src/core/autoplay/human.ts` | 97 | EqualityOperator | `mode !== 'follow'` | 1 |
| `src/core/autoplay/human.ts` | 97 | StringLiteral | `""` | 1 |
| `src/core/autoplay/human.ts` | 97 | StringLiteral | `"Stryker was here!"` | 1 |
| `src/core/autoplay/laps.ts` | 46 | ObjectLiteral | `{}` | 0 |
| `src/core/autoplay/laps.ts` | 46 | UnaryOperator | `+1` | 0 |
| `src/core/autoplay/laps.ts` | 46 | ArrowFunction | `() => undefined` | 3 |
| ... and 6356 more | | | | |

## Tests that ran mutated code and caught nothing (87)

- src/config.test.ts :: the actors switch (ft_1_24.AC3) > ft_1_24.AC3 stands the demo cast in the scenes with ?actors=1, in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > steps the game loop on a timer with ?loop=timer in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > turns the small-window guard off with ?anysize=1 in a dev build only
- src/config.test.ts :: the autoplay switch (dev only) > asks for the scenario in the address (none: the dev code plays its default), and uses the virtual keyboard
- src/config.test.ts :: the autoplay switch (dev only) > is off unless ?autoplay=1, also in a dev build
- src/config.test.ts :: the autoplay switch (dev only) > reads the piece, speed and seed overrides and leaves out numbers that are not numbers
- src/config.test.ts :: the band is the default (ft_1_20.AC10) > ft_1_20.AC10 has no band switch any more: the band is drawn on every screen, whatever the URL says
- src/config.test.ts :: the debug log switch (ft_Y_15) > keeps the debug log with ?debug=1, in a production build too (npm run start:local)
- src/config.test.ts :: the learning switch > learns a new piece bar by bar unless ?learn=0, and never under autoplay
- src/config.test.ts :: the scenery's motion (d127) > moves unless the page asks for ?motion=still, in a dev and a production build alike
- src/config.test.ts :: the staff demo view > reads the view settings from the address; a missing, zero or non-number value is left to the scene
- src/config.test.ts :: the start command > hides draft pieces in the start mode, also in a dev server, and shows them in the plain dev server
- src/core/chart/schema.test.ts :: chartSchema > never throws on garbage, it reports errors
- src/core/concepts/studentLevel.test.ts :: a reading level also needs its new keys read without long hesitation (core_22.AC21) > core_22.AC21 with too few times, or no keys two levels below, speed says nothing
- src/core/dialogue/talkWorld.test.ts :: a conversation and the player's world (ft_1_22.AC1) > does not change the world it was given
- src/core/generate/theory.test.ts :: composeCadence > ends the piece on one long note that fills the rest of the bar
- src/core/generate/theory.test.ts :: composeCadence > fills the bar and ends with the longest note (property)
- src/core/generate/theory.test.ts :: fitRhythm > refuses when no rhythm exists (too many notes for the bars, or too few)
- src/core/generate/theory.test.ts :: walkTo > refuses what cannot be done
- src/core/judge/tempo.fairness.test.ts :: timingOf scaled to the cut window > core_01.AC2 a full window keeps the old scores
- src/core/judge/timing.test.ts :: timingOf: how far off a Tempo-mode press is > uses the default windows when none are given
- src/core/knowledge/pieceEvidence.test.ts :: a piece marked retained (core_12, core_14 rule 3) > core_14.AC3 a retained piece whose first retained play wrote no record (note names shown, a failed save) is marked by the next play kept
- src/core/knowledge/pieceEvidence.test.ts :: a piece marked retained (core_12, core_14 rule 3) > core_14.AC3 is the first play kept while core_12 says the piece is retained, and no later one once the mark is kept
- src/core/knowledge/pieceEvidence.test.ts :: a piece marked retained (core_12, core_14 rule 3) > reads the expected level of the piece in the player's curriculum, else core_12's base
- src/core/knowledge/tally.test.ts :: the answers of one round (core_14.AC2) > takes the rule's word for a first try when it takes a miss back
- src/core/layout/learnPrizes.test.ts :: prizeColumn > a finished chunk shows no quarters: they became its whole note
- src/core/layout/learnPrizes.test.ts :: prizeColumn > ft_1_32.AC19 draws its heads larger than a staff note head, the heads on one side of the stem never touching
- src/core/layout/learnPrizes.test.ts :: prizeColumn > is faint until earned, takes its medal when earned, and lights the prize the run is for
- src/core/plans/give.test.ts :: giving a plan to a player (core_16 rule 6, the teacher's Plans page) > an assignment that breaks the format is refused (a priority out of 1 to 10, a bad day)
- src/core/progression/migrate.test.ts :: practice log in the save (core_10, d092, version 16) > a profile with an invalid bar play (midi 200) is rejected
- src/core/progression/migrate.test.ts :: profile migration > reports a malformed old save as an error instead of throwing
- src/core/progression/playXp.test.ts :: a lesson item, a question or a test item pays once by its line, never by its notes (ft_0_10.AC10, d356) > ft_0_10.AC10 a halting read pays less than an even one; a single note pays its point
- src/core/progression/playXp.test.ts :: a lesson item, a question or a test item pays once by its line, never by its notes (ft_0_10.AC10, d356) > ft_0_10.AC10 a line of wide leaps pays several times a line of steps
- src/core/progression/playXp.test.ts :: a lesson item, a question or a test item pays once by its line, never by its notes (ft_0_10.AC10, d356) > ft_0_10.AC10 each wrong key halves the pay, as in the ear trainer
- src/core/progression/playXp.test.ts :: a lesson item, a question or a test item pays once by its line, never by its notes (ft_0_10.AC10, d356) > ft_0_10.AC10 sixteen notes of C, D and E read evenly pay a few XP, not one a note
- src/core/progression/playXp.test.ts :: a play is paid by its difficulty at the tempo played and its steadiness (ft_0_10.AC9) > ft_0_10.AC12 the gap rule's weight multiplies a play's pay, and never makes it negative
- src/core/progression/playXp.test.ts :: a play is paid by its difficulty at the tempo played and its steadiness (ft_0_10.AC9) > ft_0_10.AC9 four bars of C in quarters at an uneven beat pay at most 2 XP
- src/core/progression/playXp.test.ts :: a play is paid by its difficulty at the tempo played and its steadiness (ft_0_10.AC9) > ft_0_10.AC9 the pass grade scales the pay, and nothing is ever below 0
- src/core/progression/profile.test.ts :: recordAttempt > a later change of the rules does not rewrite the player XP awarded before
- src/core/progression/skillChart.test.ts :: the skill chart on today's data (ft_1_47) > ft_1_47.AC1 reading ignores plays that showed note names, and needs three plays to show
- src/core/progression/skillChart.test.ts :: the skill chart on today's data (ft_1_47) > ft_1_47.AC1 rhythm reads Tempo plays only, and technique the both-hands notes sounding together
- src/core/progression/skillChart.test.ts :: the skill chart on today's data (ft_1_47) > ft_1_47.AC2 the best never falls and the current value may: three clean plays, then a bad stretch
- src/core/progression/trainerXp.test.ts :: a finished lesson line is paid once by its line and how new or due its item is (ft_0_10.AC10) > ft_0_10.AC10 records the item and adds the line's XP; a line read again and again the same day pays less each time
- src/core/progression/trainerXp.test.ts :: a finished lesson line is paid once by its line and how new or due its item is (ft_0_10.AC10) > ft_0_10.AC10 thirty reads of an easy line pay little, never per note
- src/core/recall/credit.test.ts :: core_15.AC3: credit down the encompassing links > core_15.AC3 a recall review credits the cards its topic encompasses, never the card it reviewed a second time
- src/core/recall/fit.test.ts :: core_15 slice 4: fitting the initial stabilities to the player's log > core_15.AC6 the fit changes only a card's first review: no card moves, a reviewed card's next review is the same
- src/core/recall/recall.test.ts :: core_15 rule 7: the review log, and the evidence it writes for the ladder > a wrong first try, or a right one after a hint, is not a first try in the evidence
- src/core/recall/recall.test.ts :: core_15 rule 7: the review log, and the evidence it writes for the ladder > adding cards keeps the ones held as they are: a better medal later never resets a schedule
- src/core/recall/recall.test.ts :: core_15 rule 7: the review log, and the evidence it writes for the ladder > core_14.AC4 three reviews passed on separate days make the card's topic proficient, and the rung stays after those reviews fold
- src/core/recall/recall.test.ts :: core_15 rule 7: the review log, and the evidence it writes for the ladder > keeps each review with its time, rating and answer time, and writes one recall record with the card's topic
- src/core/recall/recall.test.ts :: core_15 rule 7: the review log, and the evidence it writes for the ladder > keeps the log under its cap, dropping the oldest reviews; their evidence stays counted
- src/core/recall/recall.test.ts :: core_15.AC4: the daily queue > core_15.AC4 counts the cards answered today against the day; a card not asked stays due, with no debt the next day
- src/core/recall/recall.test.ts :: core_15.AC5: a missed card loses nothing earned > core_15.AC5 a wrong answer lowers no medal, removes no evidence and lowers no topic's totals; it only reschedules its card
- src/core/sky/sun.test.ts :: solarElevation (ft_1_14.AC1) > depends only on the instant: the same ms value always gives the same number
- src/core/trainer/chordRecord.test.ts :: the chord trainer's answers and the kinds side by side (ft_1_51.AC8) > ft_1_51.AC8: chords rank, drill and empty on their own, apart from notes
- src/core/trainer/earStats.test.ts :: ft_1_10.AC19 the ear stats > is empty for an empty record, and respects the days read
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > counts the cards due today
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > ft_1_51.AC3: add puts new cards in, due at once; a card held keeps its schedule; empty takes them out and keeps the record
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > ft_1_51.AC5: a due card's first answer of the day reschedules it; a second one that day does not
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > ft_1_51.AC5: a wrong first answer is rated again and comes back sooner than a right one
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > ft_1_51.AC5: an answer to a card not due changes no schedule, but counts in the record
- src/core/trainer/noteDrill.test.ts :: the drill deck (ft_1_51.AC3, AC5) > ft_1_51.AC5: answers in the plain trainer review no card
- src/core/trainer/noteDrill.test.ts :: the drill queue (ft_1_51.AC4) > ft_1_51.AC4: due cards first, most overdue first, then the weakest, up to drillSize
- src/core/trainer/noteDrill.test.ts :: trouble (ft_1_51.AC2) > ft_1_51.AC2: a note asked fewer than minAsked times is listed but not ranked
- src/core/trainer/trainerItems.test.ts :: ear and scale items (ft_1_51.AC10) > ft_1_51.AC10: a scale or triad is its key, mode, shape and hand, and back
- src/game/pieceCatalogue.test.ts :: PieceCatalogue > a change to the own pieces builds the list again, laying out only the new piece
- src/game/pieceCatalogue.test.ts :: PieceCatalogue > lays out each piece once: a second call, and find, reuse the list
- src/game/soundEffects.test.ts :: the sound effects on the piano (ft_1_42) > ft_1_42.AC1 plays the figure's notes in their order, on the song clock
- src/game/teacher/learnHelpForm.test.ts :: the teacher's Learn help page > ft_1_67.AC4 sets the player's lowest counting medal over the student's, or leaves it to the student, and says it changed
- src/io/admin/powerUserLock.test.ts :: the power user's lock (ft_Y_20) > shuts at once when another player becomes active or the player stops being a power user
- src/io/admin/powerUserLock.test.ts :: the power user's lock (ft_Y_20) > shuts on the lock button
- src/io/audio/ambience/plan.test.ts :: the plan of a place's sound (ft_1_40) > silence plans nothing
- src/io/audio/music/MusicPlayer.test.ts :: the music player (ft_1_41) > ft_1_41.AC4 fetches nothing and starts no tune while the music is off
- src/io/createInputs.test.ts :: createKeyboardInputs > dispose removes the on-screen keyboard and stops listening to the computer keyboard
- src/io/createInputs.test.ts :: createKeyboardInputs > ft_Y_06.AC12 lights the keys again when the keyboard is switched off and on, its output coming back after its keys
- src/io/createInputs.test.ts :: createKeyboardInputs > ft_Y_06.AC4 lights the virtual EZ-220's keys silently on channel 0 and on the on-screen keyboard at once
- src/io/createInputs.test.ts :: createKeyboardInputs > is playable at once with the on-screen and computer keyboards, before MIDI is ready
- src/io/createInputs.test.ts :: createKeyboardInputs > with the virtual EZ-220 opens it as MIDI and merges its keys into the one keyboard
- src/io/createInputs.test.ts :: createKeyboardInputs > without Web MIDI (as in Node) reports "unsupported" as a status and keeps the other inputs
- tests/progression/repository.test.ts :: damaged saves > copies a damaged save aside again when it has changed since the last copy
- tests/progression/repository.test.ts :: damaged saves > copies an unreadable save aside before anything can replace it, and says what was wrong
- tests/progression/repository.test.ts :: damaged saves > copies aside a save that parses but is invalid
- tests/progression/repository.test.ts :: export and import > cannot export a profile that does not exist
- tests/progression/repository.test.ts :: profiles > reports a profile that does not exist
- tests/progression/saveDocuments.test.ts :: core_11.AC2: the one-time move from the single profile record > a damaged record is copied aside and not moved
- tests/progression/saveDocuments.test.ts :: core_11.AC3: export and import carry every document > refuses a version 2 export without a profile document
- tools/corpus/corpus.test.ts :: the corpus of old books as folders (core_08.AC23) > core_08.AC24 lists an open score file kept in a book, and says why one cannot be read

## Merge candidates

None proposed: a test may make its only catch in an area without a result.

A set of 753 of the 2327 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 10061 |
| Run something no other test runs | 2642 |
| Exact twins (same lines and branches) | 1951 in 640 groups |
| A strict part of one other test | 4012 |
| Smallest set with the same coverage | 3195 |
| Run no measured code | 703 |
| Make no `expect` call | 33 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
