# Test audit 2026-12-27 (29b7c4a)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| autoplay-templates | 56.8% | from 2026-12-22 | 4808 | 2168 | 1494 |
| concepts | 75.9% | from 2026-12-22 | 1381 | 389 | 50 |
| core-rest | 74.5% | from 2026-12-22 | 5044 | 836 | 890 |
| difficulty | 88.9% | +2.5 | 941 | 114 | 4 |
| editor-text | 73.3% | -7.6 | 6951 | 2339 | 192 |
| fingering | 86.4% | from 2026-12-22 | 671 | 93 | 13 |
| import-trainer | 76.5% | from 2026-12-22 | 8747 | 2454 | 231 |
| io | 66.0% | +1.4 | 4222 | 1505 | 666 |
| judge-learn | 83.7% | from 2026-12-22 | 5497 | 967 | 101 |
| layout | 72.2% | from 2026-12-22 | 8672 | 3104 | 231 |
| phrases | 79.4% | from 2026-12-22 | 416 | 105 | 3 |
| piece-abc | 88.1% | from 2026-12-22 | 1894 | 216 | 40 |
| piece-errands | 84.9% | from 2026-12-22 | 3905 | 581 | 112 |
| progression | 86.5% | new | 3013 | 441 | 29 |
| tools-analysis | 69.3% | from 2026-12-22 | 5601 | 1890 | 587 |
| tools-import | 62.5% | +0.4 | 2423 | 1105 | 351 |
| tools-rest | 55.2% | from 2026-12-22 | 5384 | 2298 | 2074 |
| variation | 76.3% | from 2026-12-22 | 2932 | 860 | 52 |
| world | 78.2% | from 2026-12-22 | 7793 | 1671 | 497 |

No result this run: layout, import-trainer, chart, piece-abc-1, piece-abc-2, piece-errands, judge-learn, autoplay, templates, world, fingering, phrases, concepts, variation, core-rest, tools-analysis, tools-rest. The lists of tests below come from the other areas alone.

## Survivors: changes no test noticed

Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts). Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/analysis/barHeat.ts` | 38 | ArithmeticOperator | `plays.length + 1` | 13 |
| `src/core/analysis/barHeat.ts` | 40 | ConditionalExpression | `false` | 12 |
| `src/core/analysis/barHeat.ts` | 63 | ConditionalExpression | `true` | 14 |
| `src/core/analysis/barHeat.ts` | 77 | ArithmeticOperator | `a.first + b.first` | 3 |
| `src/core/analysis/barHeat.ts` | 84 | EqualityOperator | `bar < last` | 1 |
| `src/core/analysis/missedWhere.ts` | 23 | ConditionalExpression | `false` | 3 |
| `src/core/analysis/missedWhere.ts` | 23 | ConditionalExpression | `true` | 3 |
| `src/core/analysis/partStars.ts` | 27 | MethodExpression | `run` | 6 |
| `src/core/analysis/partStars.ts` | 27 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 27 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 27 | LogicalOperator | `b.bar >= first \|\| b.bar <= last` | 6 |
| `src/core/analysis/partStars.ts` | 27 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 28 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 28 | EqualityOperator | `b.bar !== first` | 6 |
| `src/core/analysis/partStars.ts` | 36 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 36 | LogicalOperator | `a.mode === b.mode && a.tempoPercent === b.tempoPercent \|\| ` | 6 |
| `src/core/analysis/partStars.ts` | 36 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 36 | LogicalOperator | `a.mode === b.mode \|\| a.tempoPercent === b.tempoPercent` | 6 |
| `src/core/analysis/partStars.ts` | 36 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 36 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 36 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 47 | EqualityOperator | `stars >= best` | 5 |
| `src/core/analysis/sectionPlan.ts` | 65 | ConditionalExpression | `false` | 9 |
| `src/core/analysis/sectionPlan.ts` | 66 | MethodExpression | `Math.min(...well.map(p => p.tempoPercent))` | 4 |
| `src/core/analysis/weekPlay.ts` | 34 | EqualityOperator | `heat <= HEAT.minHeat` | 4 |
| `src/core/analysis/weekPlay.ts` | 34 | EqualityOperator | `heat <= OFTEN` | 3 |
| `src/core/analysis/weekPlay.ts` | 44 | UnaryOperator | `+1` | 5 |
| `src/core/analysis/weekPlay.ts` | 44 | ArrayDeclaration | `["Stryker was here"]` | 5 |
| `src/core/difficulty/estimator.ts` | 61 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 64 | ObjectLiteral | `{}` | 1 |
| `src/core/difficulty/estimator.ts` | 65 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 66 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 67 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 68 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 69 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 70 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 71 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 72 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 73 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 74 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 75 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 76 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 77 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 80 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 81 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 82 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 186 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 200 | MethodExpression | `tieChain(ties, chart.notes.indexOf(n)).map(i => chart.notes[` | 24 |
| `src/core/difficulty/estimator.ts` | 200 | ConditionalExpression | `true` | 23 |
| `src/core/difficulty/estimator.ts` | 208 | EqualityOperator | `plain > PPQ / 16` | 7 |
| `src/core/difficulty/estimator.ts` | 223 | ConditionalExpression | `true` | 22 |
| `src/core/difficulty/estimator.ts` | 223 | StringLiteral | `""` | 3 |
| `src/core/difficulty/estimator.ts` | 246 | ArithmeticOperator | `bars[0]!.whole + bars[0]!.length` | 19 |
| `src/core/difficulty/estimator.ts` | 286 | CallExpression | `;` | 97 |
| `src/core/difficulty/estimator.ts` | 376 | ConditionalExpression | `true` | 150 |
| `src/core/difficulty/estimator.ts` | 376 | ConditionalExpression | `false` | 150 |
| `src/core/difficulty/estimator.ts` | 376 | LogicalOperator | `b.score - a.score && a.index - b.index` | 150 |
| `src/core/difficulty/estimator.ts` | 376 | ArithmeticOperator | `b.score + a.score` | 150 |
| `src/core/difficulty/estimator.ts` | 376 | ArithmeticOperator | `a.index + b.index` | 61 |
| `src/core/difficulty/estimator.ts` | 379 | ArithmeticOperator | `a + b` | 150 |
| `src/core/difficulty/estimator.ts` | 420 | StringLiteral | `""` | 2 |
| `src/core/difficulty/estimator.ts` | 432 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 433 | ArrowFunction | `() => undefined` | 1 |
| `src/core/difficulty/estimator.ts` | 505 | StringLiteral | `""` | 1 |
| `src/core/difficulty/estimator.ts` | 505 | ConditionalExpression | `false` | 37 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 507 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 508 | ConditionalExpression | `true` | 36 |
| `src/core/difficulty/estimator.ts` | 508 | EqualityOperator | `map.length >= 0` | 36 |
| `src/core/difficulty/estimator.ts` | 509 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 516 | ArithmeticOperator | `entry.tick - tick` | 36 |
| `src/core/difficulty/estimator.ts` | 519 | ObjectLiteral | `{}` | 4 |
| `src/core/difficulty/estimator.ts` | 519 | ArithmeticOperator | `r.tick - tick` | 4 |
| `src/core/difficulty/estimator.ts` | 519 | ArithmeticOperator | `r.bar - bar` | 4 |
| `src/core/difficulty/estimator.ts` | 520 | ObjectLiteral | `{}` | 0 |
| `src/core/difficulty/estimator.ts` | 520 | ArithmeticOperator | `g.tick - tick` | 0 |
| `src/core/difficulty/estimator.ts` | 520 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 520 | ArrowFunction | `() => undefined` | 36 |
| `src/core/difficulty/estimator.ts` | 521 | ObjectLiteral | `{}` | 2 |
| `src/core/difficulty/estimator.ts` | 521 | ArrayDeclaration | `["Stryker was here"]` | 36 |
| `src/core/difficulty/estimator.ts` | 521 | ArithmeticOperator | `t.startTick - tick` | 2 |
| `src/core/difficulty/estimator.ts` | 521 | ArithmeticOperator | `t.endTick - tick` | 2 |
| `src/core/difficulty/estimator.ts` | 522 | ArithmeticOperator | `b.startTick - tick` | 36 |
| `src/core/difficulty/estimator.ts` | 522 | ArithmeticOperator | `b.endTick - tick` | 36 |
| `src/core/difficulty/estimator.ts` | 526 | ObjectLiteral | `{}` | 1 |
| `src/core/difficulty/estimator.ts` | 546 | ConditionalExpression | `false` | 13 |
| `src/core/difficulty/learnedModel.ts` | 24 | MethodExpression | `d.bars` | 9 |
| `src/core/difficulty/learnedModel.ts` | 24 | ConditionalExpression | `true` | 8 |
| `src/core/difficulty/learnedModel.ts` | 24 | EqualityOperator | `b.features.presses >= 0` | 8 |
| `src/core/difficulty/learnedModel.ts` | 25 | ConditionalExpression | `false` | 9 |
| `src/core/difficulty/learnedModel.ts` | 25 | ArithmeticOperator | `played.reduce((sum, b) => sum + b.score, 0) * played.length` | 8 |
| `src/core/difficulty/learnedModel.ts` | 27 | ConditionalExpression | `false` | 9 |
| `src/core/difficulty/learnedModel.ts` | 27 | ArithmeticOperator | `played.filter(b => b.score >= mean * 1.25 && b.score > 0).le` | 8 |
| `src/core/difficulty/learnedModel.ts` | 27 | MethodExpression | `played` | 8 |
| `src/core/difficulty/learnedModel.ts` | 27 | ArrowFunction | `() => undefined` | 8 |
| `src/core/difficulty/learnedModel.ts` | 27 | ConditionalExpression | `true` | 8 |
| ... and 6646 more | | | | |

## Tests that ran mutated code and caught nothing (212)

- src/config.test.ts :: the actors switch (ft_1_24.AC3) > ft_1_24.AC3 stands the demo cast in the scenes with ?actors=1, in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > steps the game loop on a timer with ?loop=timer in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > turns the small-window guard off with ?anysize=1 in a dev build only
- src/config.test.ts :: the autoplay switch (dev only) > asks for the scenario in the address (none: the dev code plays its default), and uses the virtual keyboard
- src/config.test.ts :: the autoplay switch (dev only) > is off in a production build, whatever the address says
- src/config.test.ts :: the autoplay switch (dev only) > is off unless ?autoplay=1, also in a dev build
- src/config.test.ts :: the autoplay switch (dev only) > reads the piece, speed and seed overrides and leaves out numbers that are not numbers
- src/config.test.ts :: the band is the default (ft_1_20.AC10) > ft_1_20.AC10 has no band switch any more: the band is drawn on every screen, whatever the URL says
- src/config.test.ts :: the debug log switch (ft_Y_15) > keeps the debug log with ?debug=1, in a production build too (npm run start:local)
- src/config.test.ts :: the learning switch > ft_1_32.AC30 plays a new piece first unless a test switches it off with ?hear=0, never in a production build
- src/config.test.ts :: the learning switch > learns a new piece bar by bar unless ?learn=0, and never under autoplay
- src/config.test.ts :: the scenery's motion (d127) > moves unless the page asks for ?motion=still, in a dev and a production build alike
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > ft_1_14.AC9 reads ?wind= as a number or a sea state in a dev build, and never in a production build
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > ignores both in a production build
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > reads ?sky= (a known phase only) and ?now= (an ISO instant) in a dev build
- src/config.test.ts :: the staff demo view > reads the view settings from the address; a missing, zero or non-number value is left to the scene
- src/config.test.ts :: the start command > hides draft pieces in the start mode, also in a dev server, and shows them in the plain dev server
- src/core/autoplay/screenRun.test.ts :: the auto-player on a screen that waits for keys, headless (ft_1_57 rule 9) > ft_1_57.AC8 grade 5 finds every note of a note trainer round with no life lost; grade 1 loses lives
- src/core/autoplay/screenRun.test.ts :: the auto-player on a screen that waits for keys, headless (ft_1_57 rule 9) > ft_1_57.AC8 sweeps the chord trainer over every step: no findings, and accuracy rises with the grade
- src/core/autoplay/screenRun.test.ts :: the auto-player on a screen that waits for keys, headless (ft_1_57 rule 9) > ft_1_57.AC8 sweeps the note trainer over every step: no findings, and accuracy and notes found rise with the grade
- src/core/autoplay/trainerTrial.test.ts :: ft_0_17.AC15 the note trainer under simulated learners > by need more notes come right after four weeks than chosen evenly, in every theory of memory, with no round shorter than ten notes
- src/core/chart/chordSymbols.test.ts :: chord symbols (core_09.AC104) > on a rest a tuplet begins with are written back, and one on a later rest of it is counted as left out
- src/core/chart/tempoLabel.test.ts :: the tempo label > adds the effective BPM when the tempo percent is not 100
- src/core/chart/tempoLabel.test.ts :: the tempo label > rounds a fractional BPM
- src/core/chart/tempoLabel.test.ts :: the tempo label > shows the piece BPM alone at 100 percent (Wait mode too)
- src/core/editor/help.test.ts :: the piece maker help as pictures (ft_1_33) > ft_1_33.AC3 the keys tour shows the cursor, then its bar, then the band, and every word is a string
- src/core/exchange/answer.test.ts :: the exchange rules (ft_1_21.AC23) > core_22.AC24 the record says for which ladder and level a question was made, and nothing for a pair of the book
- src/core/help/help.test.ts :: a button found by its words > ft_1_97.AC3 in either language, also in capitals
- src/core/help/help.test.ts :: a button found by its words > ft_1_97.AC3 whatever number stands in it, but not a longer text around it
- src/core/help/help.test.ts :: the words of the help > ft_1_97.AC2 a topic says more than its title
- src/core/help/help.test.ts :: the words of the help > ft_1_97.AC2 every topic has a title, its three rows and a line for each thing it points at, in both languages
- src/core/help/help.test.ts :: the words of the help > ft_1_97.AC2 no words are left over from a topic or a thing that is gone
- src/core/help/help.test.ts :: what is said of one thing > ft_1_97.AC3 a thing with a screen of its own is told with what to do there and how it ends, another in one line
- src/core/help/help.test.ts :: what is said of one thing > ft_1_97.AC7 every exercise and every main stage of the map is told that way
- src/core/help/help.test.ts :: what the colours of the notes mean > ft_1_97.AC3 every topic told of them points at its staff, which the words stand with
- src/core/import/beginner.test.ts :: a beginner arrangement (ft_1_58 rule 8) > ft_1_58.AC9 says when the chords and the bars do not match, and the arrangement still writes and reads back
- src/core/import/toAbc.test.ts :: runs of five and six and mixed triplets (core_09.AC81) > core_09.AC81 reads a MusicXML tuplet from its time modification, mixed lengths too
- src/core/import/toAbc.test.ts :: voices the score has more of than the game writes (ft_Y_04.AC32) > ft_Y_04.AC32 three voices sounding at once are still refused
- src/core/import/toAbc.test.ts :: what the game piece cannot hold (ft_Y_04.AC10) > ft_Y_04.AC10 asks which part a hand plays when the score has two for it, and leaves the others out with a warning
- src/core/lessons/rhythm.test.ts :: a lesson on rhythm (ft_1_39.AC13) > ft_0_10.AC17 a bar is paid once, by its lengths
- src/core/lessons/rhythm.test.ts :: a lesson on rhythm (ft_1_39.AC13) > ft_0_10.AC17 the same lengths in another meter, or with the click gone, are another bar
- src/core/lessons/run.test.ts :: a lesson on chords (ft_1_39.AC12) > ft_1_39.AC12 ft_0_10.AC17 a chord pays under one name in whatever order it is struck
- src/core/lessons/run.test.ts :: a lesson runs its six steps in order (ft_1_39.AC3) > ft_0_10.AC10 a finished item is paid once by the pay of the run, by the lesson and its notes, with its wrong keys
- src/core/progression/migrate.test.ts :: practice log in the save (core_10, d092, version 16) > a profile without the practice field is rejected
- src/core/progression/modifiers.test.ts :: core_07 difficulty factor table (content/curriculum/modifiers.json) > loads and validates the shipped table
- src/core/progression/pieceSwitch.test.ts :: turning a piece off and on > does not change the settings it is given
- src/core/progression/practiceLog.test.ts :: piecePlays (core_10.AC1) > does not change the log it reads
- src/core/progression/profile.test.ts :: profile schema > rejects bad stars, accuracy, negative XP and an empty name
- src/core/progression/profile.test.ts :: profile schema > rejects pieces settings that are not a list of ids, or missing
- src/core/progression/profile.test.ts :: profile schema > rejects staff settings that are not offered, or missing settings
- src/core/recall/shoulder.test.ts :: Kiur asks on the shoulder (ft_1_46) > ft_1_46 an ask lights no key; a card pays once as a line, and the short form after a miss pays with the miss counted (ft_0_10.AC10)
- src/core/song/change.test.ts :: a changed value of a song goes into its pieces (ft_1_36 rule 4) > ft_1_36.AC16 a meter is never written into a piece
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 has an Estonian entry for every English key, and no extra ones
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 keeps the placeholders of each English string, so `t` fills the same names
- src/core/trainer/askByNeed.test.ts :: ft_0_17.AC15 the note trainer asks by need > a missed note comes back after three others, though the round was lost on it
- src/core/trainer/askByNeed.test.ts :: ft_0_17.AC15 the note trainer asks by need > a round with no miss brings in new notes as it goes, first those of the next levels, with no life lost
- src/core/trainer/askByNeed.test.ts :: ft_1_29.AC12 the chord trainer asks by need > a missed chord comes back after three others at the latest
- src/core/trainer/chordRecord.test.ts :: the chord drill (ft_1_51.AC9) > ft_1_51.AC9: asks the queue in order with no lives; a chord with a wrong key comes back returnGap chords later; over when empty
- src/core/trainer/chordTrainer.test.ts :: ChordRound (ft_1_29.AC2) > a doubled note is fine; a seventh chord needs its four notes
- src/core/trainer/chordTrainer.test.ts :: ChordRound (ft_1_29.AC2) > a key still held from the last chord that belongs to the next one counts: a common tone may stay down
- src/core/trainer/chordTrainer.test.ts :: ChordRound (ft_1_29.AC2) > a key still held from the last chord that is not in the next one neither counts nor costs a life
- src/core/trainer/chordTrainer.test.ts :: ChordRound (ft_1_29.AC2) > a note let go before the chord is complete must be pressed again
- src/core/trainer/chordTrainer.test.ts :: ChordRound (ft_1_29.AC2) > never asks the same chord twice in a row when the step has another, and the same seed asks the same chords
- src/core/trainer/chordTrainer.test.ts :: a chord whose keys were lit (ft_1_61 rule 20) > ft_1_61.AC25 a pair whose first chord was lit pays no bonus
- src/core/trainer/chordTrainer.test.ts :: a chord whose keys were lit (ft_1_61 rule 20) > ft_1_61.AC25 a pair whose second chord was lit pays no bonus
- src/core/trainer/chordTrainer.test.ts :: a chord whose keys were lit (ft_1_61 rule 20) > ft_1_61.AC25 comes back in a drill
- src/core/trainer/chordTrainer.test.ts :: a chord with one of its notes on the staff (ft_1_29.AC6) > ft_1_29.AC6 each chord shows a key of its own chord, and the same seed shows the same keys
- src/core/trainer/chordTrainer.test.ts :: a chord with one of its notes on the staff (ft_1_29.AC6) > ft_1_29.AC6 the chord counts only once the key on the staff itself is held; its other notes may be in any octave
- src/core/trainer/chordTrainer.test.ts :: chord content (ft_1_29.AC5) > core_26.AC9 the chords the piece asks come every other time from the first on, among the others of the step
- src/core/trainer/chordTrainer.test.ts :: chord content (ft_1_29.AC5) > ft_1_61.AC25 the keys a chord lights are right on a piano of 25 keys too, in every step
- src/core/trainer/chordTrainer.test.ts :: the keys a chord awaits (ft_1_57.AC5) > ft_1_57.AC5 are one voicing of the chord that the round takes as right, holding the staff note where the step shows one
- src/core/trainer/chordTrainer.test.ts :: two chords in a row (ft_1_29.AC11) > ft_1_29.AC11 after a pair a new pair starts whose first chord is not the last one played; a wrong key costs a life but not the clock
- src/core/trainer/chordTrainer.test.ts :: two chords in a row (ft_1_29.AC11) > ft_1_29.AC11 asks the first and the second chord of a pair, the second a chord other than the first
- src/core/trainer/noteTrainer.test.ts :: a named note earns no XP (ft_0_17.AC9) > ft_0_17.AC9: a right press after a wrong one moves on with 0 XP
- src/core/trainer/noteTrainer.test.ts :: a note whose key was lit (ft_1_61 rule 20) > ft_1_61.AC25 is found with no life lost and no XP, and in a drill comes back
- src/core/trainer/noteTrainer.test.ts :: a slipped chord is one press (ft_0_17.AC8) > ft_0_17.AC8: a key with a right one is not judged again
- src/core/trainer/noteTrainer.test.ts :: a slipped chord is one press (ft_0_17.AC8) > ft_0_17.AC8: the right key slipped with the last life's wrong one keeps the round going
- src/core/trainer/noteTrainer.test.ts :: a slipped chord is one press (ft_0_17.AC8) > ft_0_17.AC8: two keys at one moment are one press, though the clock read them a little out of order
- src/core/trainer/noteTrainer.test.ts :: note-name trainer rules > the third lost life ends the round and keeps the XP earned
- src/core/trainer/noteTrainer.test.ts :: white keys only (ft_0_17.AC10) > ft_1_51.AC4: a drill asks its queue in order, a wrong press costs no life and the missed note comes back
- src/core/trainer/noteTrainer.test.ts :: white keys only (ft_0_17.AC10) > ft_1_51.AC4: a right key slipped with a wrong one in a drill is right at once (ft_0_17.AC8)
- src/core/trainer/noteTrainer.test.ts :: white keys only (ft_0_17.AC10) > ft_1_51.AC4: many wrong presses never end a drill; it ends when every note has left the queue
- src/core/trainer/readingRound.test.ts :: the note-name trainer on the reading ladder (ft_0_17.AC14) > ft_0_17.AC15 a record read just after the round began counts at once: the first right answer changes neither the notes nor the XP they hold
- src/game/adventure/backpack.test.ts :: the things in the backpack > ft_1_52.AC4 a thing that lies on a backing lies bare once it shines, so the light goes round the thing and not round a box
- src/game/adventure/backpack.test.ts :: the things in the backpack > gives every kept thing a picture and names it in its tooltip
- src/game/adventure/backpack.test.ts :: the things in the backpack > piles coins by how many are kept: two copper coins are a different picture from one
- src/game/humming.test.ts :: how a character plays written music (ft_1_82.AC15) > follows the hour and the wind it feels
- src/game/humming.test.ts :: how a character plays written music (ft_1_82.AC15) > ft_1_82.AC34 the fiddler plays softer in the rain
- src/game/humming.test.ts :: how a character plays written music (ft_1_82.AC15) > goes by the dials the admin turned for it, and by its own for the rest
- src/game/humming.test.ts :: how a character plays written music (ft_1_82.AC15) > is its own: the oak spirit asks slower and softer than the fisherman
- src/game/humming.test.ts :: how a character plays written music (ft_1_82.AC15) > is plain for one with no voice
- src/game/humming.test.ts :: the tune a character was humming (ft_1_82) > ft_1_82.AC21 a tune played with others of the band is told by its title
- src/game/humming.test.ts :: the tune a character was humming (ft_1_82) > ft_1_82.AC33 a tune in a style is told by its name, played alone or by two
- src/game/lessonContent.test.ts :: every lesson comes back (core_15 rule 1) > core_15 rule 1: a teacher's step card says which step it asks, as the lesson does
- src/game/practice/clickSpeed.test.ts :: the strip's BPM in the beat of the meter (core_09.AC74) > core_09.AC74 a press of the click keys moves the shown click by 5 in every meter
- src/game/practice/clickSpeed.test.ts :: the strip's BPM in the beat of the meter (core_09.AC74) > core_09.AC74 shows 6/8 at 90 quarters a minute as 60, at a tempo percent and with the click moved
- src/game/practice/hotkeys.test.ts :: hotkeyLabel: the key in brackets after a name > keeps a letter key as its letter
- src/game/practice/hotkeys.test.ts :: the focus key (ft_0_09 rule 1) > ft_0_09.AC5 K shows the staff alone, plain (K is no key of the computer-keyboard piano)
- src/game/practice/hotkeys.test.ts :: the versions key (ft_1_80 rule 4) > ft_1_80.AC13 Shift+V opens the versions, and V alone stays a key of the computer-keyboard piano
- src/game/practice/modeText.test.ts :: the play mode chooser > core_01.AC10 gives each mode its own tooltip, so Tempo does not repeat what Wait says
- ... and 112 more (details.json)

## Merge candidates

None proposed: a test may make its only catch in an area without a result.

A set of 1096 of the 4021 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 18732 |
| Run something no other test runs | 3928 |
| Exact twins (same lines and branches) | 3782 in 1112 groups |
| A strict part of one other test | 7896 |
| Smallest set with the same coverage | 4783 |
| Run no measured code | 1705 |
| Make no `expect` call | 151 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
