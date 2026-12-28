# Test audit 2026-12-28 (8b46164)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| autoplay-templates | 56.8% | from 2026-12-22 | 4808 | 2168 | 1494 |
| concepts | 75.9% | from 2026-12-22 | 1381 | 389 | 50 |
| core-rest | 74.5% | from 2026-12-22 | 5044 | 836 | 890 |
| difficulty | 88.9% | from 2026-12-27 | 941 | 114 | 4 |
| editor-text | 73.3% | from 2026-12-27 | 6951 | 2339 | 192 |
| fingering | 86.4% | from 2026-12-22 | 671 | 93 | 13 |
| import-trainer | 76.5% | from 2026-12-22 | 8747 | 2454 | 231 |
| io | 66.0% | from 2026-12-27 | 4222 | 1505 | 666 |
| judge-learn | 83.7% | from 2026-12-22 | 5497 | 967 | 101 |
| layout | 72.2% | from 2026-12-22 | 8672 | 3104 | 231 |
| phrases | 79.7% | +0.3 | 425 | 105 | 3 |
| piece-abc | 88.1% | from 2026-12-22 | 1894 | 216 | 40 |
| piece-errands | 84.9% | from 2026-12-22 | 3905 | 581 | 112 |
| progression | 86.5% | from 2026-12-27 | 3013 | 441 | 29 |
| tools-analysis | 69.3% | from 2026-12-22 | 5601 | 1890 | 587 |
| tools-import | 62.5% | from 2026-12-27 | 2423 | 1105 | 351 |
| tools-rest | 55.2% | from 2026-12-22 | 5384 | 2298 | 2074 |
| variation | 76.3% | from 2026-12-22 | 2932 | 860 | 52 |
| world | 78.2% | from 2026-12-22 | 7793 | 1671 | 497 |

No result this run: layout, editor-text, import-trainer, progression, chart, piece-abc-1, piece-abc-2, piece-errands, judge-learn, autoplay, templates, world, difficulty, fingering, concepts, variation, core-rest, io, tools-import, tools-analysis, tools-rest. The lists of tests below come from the other areas alone.

## Survivors: changes no test noticed

Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts, and those named in the areas job). Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/phrases/phrases.ts` | 59 | MethodExpression | `chart.tracks` | 440 |
| `src/core/phrases/phrases.ts` | 59 | ConditionalExpression | `true` | 440 |
| `src/core/phrases/phrases.ts` | 60 | OptionalChaining | `(play.find(t => t.hand === 'RH') ?? play[0]).id` | 440 |
| `src/core/phrases/phrases.ts` | 60 | ArrowFunction | `() => undefined` | 440 |
| `src/core/phrases/phrases.ts` | 60 | ConditionalExpression | `true` | 440 |
| `src/core/phrases/phrases.ts` | 60 | ConditionalExpression | `false` | 440 |
| `src/core/phrases/phrases.ts` | 60 | StringLiteral | `""` | 440 |
| `src/core/phrases/phrases.ts` | 67 | LogicalOperator | `t.role === 'play' && t.id !== melody \|\| plays(t.id)` | 23 |
| `src/core/phrases/phrases.ts` | 67 | ConditionalExpression | `true` | 23 |
| `src/core/phrases/phrases.ts` | 67 | LogicalOperator | `t.role === 'play' \|\| t.id !== melody` | 23 |
| `src/core/phrases/phrases.ts` | 67 | ConditionalExpression | `true` | 23 |
| `src/core/phrases/phrases.ts` | 67 | ConditionalExpression | `true` | 23 |
| `src/core/phrases/phrases.ts` | 81 | LogicalOperator | `chart.meterMap.filter(m => m.tick <= bar.startTick).at(-1) &` | 136 |
| `src/core/phrases/phrases.ts` | 81 | MethodExpression | `chart.meterMap` | 136 |
| `src/core/phrases/phrases.ts` | 81 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 81 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 81 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 81 | EqualityOperator | `m.tick < bar.startTick` | 136 |
| `src/core/phrases/phrases.ts` | 81 | EqualityOperator | `m.tick > bar.startTick` | 136 |
| `src/core/phrases/phrases.ts` | 81 | UnaryOperator | `+1` | 136 |
| `src/core/phrases/phrases.ts` | 84 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 85 | UnaryOperator | `+1` | 136 |
| `src/core/phrases/phrases.ts` | 87 | LogicalOperator | `last?.tieNext && notes.some(n => n.tick === lastTick && n.ti` | 136 |
| `src/core/phrases/phrases.ts` | 87 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 87 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 87 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 87 | EqualityOperator | `n.tick !== lastTick` | 136 |
| `src/core/phrases/phrases.ts` | 87 | ObjectLiteral | `{}` | 23 |
| `src/core/phrases/phrases.ts` | 87 | BooleanLiteral | `false` | 23 |
| `src/core/phrases/phrases.ts` | 89 | ConditionalExpression | `true` | 35 |
| `src/core/phrases/phrases.ts` | 89 | LogicalOperator | `r.track === melody \|\| r.voice === 1` | 35 |
| `src/core/phrases/phrases.ts` | 89 | ConditionalExpression | `true` | 35 |
| `src/core/phrases/phrases.ts` | 89 | ConditionalExpression | `true` | 34 |
| `src/core/phrases/phrases.ts` | 89 | EqualityOperator | `r.tick >= lastTick` | 32 |
| `src/core/phrases/phrases.ts` | 91 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 91 | LogicalOperator | `last !== null \|\| notes.filter(n => n.tick === lastTick).ev` | 136 |
| `src/core/phrases/phrases.ts` | 91 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 91 | MethodExpression | `notes.filter(n => n.tick === lastTick).some(n => n.dur >= LO` | 136 |
| `src/core/phrases/phrases.ts` | 91 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 91 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 91 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 91 | ArithmeticOperator | `LONG_NOTE_PULSES / pulse` | 136 |
| `src/core/phrases/phrases.ts` | 94 | LogicalOperator | `pulses === 4 \|\| offset === 2 * pulse` | 136 |
| `src/core/phrases/phrases.ts` | 94 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 94 | ConditionalExpression | `true` | 129 |
| `src/core/phrases/phrases.ts` | 95 | EqualityOperator | `restAfter > REST_PULSES * pulse` | 136 |
| `src/core/phrases/phrases.ts` | 95 | ArithmeticOperator | `REST_PULSES / pulse` | 136 |
| `src/core/phrases/phrases.ts` | 97 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 98 | ConditionalExpression | `false` | 129 |
| `src/core/phrases/phrases.ts` | 98 | ObjectLiteral | `{}` | 9 |
| `src/core/phrases/phrases.ts` | 98 | StringLiteral | `""` | 9 |
| `src/core/phrases/phrases.ts` | 98 | BooleanLiteral | `false` | 9 |
| `src/core/phrases/phrases.ts` | 98 | BooleanLiteral | `true` | 9 |
| `src/core/phrases/phrases.ts` | 98 | ArithmeticOperator | `chart.bars.length + 1` | 129 |
| `src/core/phrases/phrases.ts` | 105 | ArithmeticOperator | `first.endTick + first.startTick` | 135 |
| `src/core/phrases/phrases.ts` | 111 | MethodExpression | `chart.tracks` | 113 |
| `src/core/phrases/phrases.ts` | 111 | ConditionalExpression | `true` | 113 |
| `src/core/phrases/phrases.ts` | 112 | MethodExpression | `chart.notes.filter(n => play.has(n.track) && n.bar >= span.f` | 113 |
| `src/core/phrases/phrases.ts` | 116 | StringLiteral | `""` | 113 |
| `src/core/phrases/phrases.ts` | 122 | ConditionalExpression | `true` | 112 |
| `src/core/phrases/phrases.ts` | 132 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 133 | MethodExpression | `[...new Set(notes.map(n => n.tick))]` | 136 |
| `src/core/phrases/phrases.ts` | 133 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 133 | ArithmeticOperator | `a + b` | 136 |
| `src/core/phrases/phrases.ts` | 134 | MethodExpression | `notes.filter(n => n.tick === tick)` | 136 |
| `src/core/phrases/phrases.ts` | 134 | ArithmeticOperator | `b.midi + a.midi` | 25 |
| `src/core/phrases/phrases.ts` | 134 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 135 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 135 | StringLiteral | ```` | 136 |
| `src/core/phrases/phrases.ts` | 135 | StringLiteral | `""` | 136 |
| `src/core/phrases/phrases.ts` | 136 | StringLiteral | `"Stryker was here!"` | 136 |
| `src/core/phrases/phrases.ts` | 136 | StringLiteral | `""` | 136 |
| `src/core/phrases/phrases.ts` | 162 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 167 | ConditionalExpression | `true` | 24 |
| `src/core/phrases/phrases.ts` | 172 | ArithmeticOperator | `spans[k]!.from - (k === 0 ? pick : 0)` | 114 |
| `src/core/phrases/phrases.ts` | 172 | ConditionalExpression | `true` | 114 |
| `src/core/phrases/phrases.ts` | 172 | ConditionalExpression | `false` | 114 |
| `src/core/phrases/phrases.ts` | 172 | EqualityOperator | `k !== 0` | 114 |
| `src/core/phrases/phrases.ts` | 174 | ConditionalExpression | `true` | 49 |
| `src/core/phrases/phrases.ts` | 174 | EqualityOperator | `paired >= 0` | 49 |
| `src/core/phrases/phrases.ts` | 182 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 184 | MethodExpression | `empty` | 136 |
| `src/core/phrases/phrases.ts` | 185 | ConditionalExpression | `true` | 136 |
| `src/core/phrases/phrases.ts` | 185 | EqualityOperator | `sounding >= 0` | 136 |
| `src/core/phrases/phrases.ts` | 185 | EqualityOperator | `Math.max(0, ...counts.values()) / sounding > UNIFORM_SHARE` | 136 |
| `src/core/phrases/phrases.ts` | 196 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 200 | ArrowFunction | `() => undefined` | 136 |
| `src/core/phrases/phrases.ts` | 200 | ConditionalExpression | `false` | 136 |
| `src/core/phrases/phrases.ts` | 210 | BooleanLiteral | `true` | 0 |
| `src/core/phrases/phrases.ts` | 210 | ObjectLiteral | `{}` | 47 |
| `src/core/phrases/phrases.ts` | 210 | StringLiteral | `""` | 47 |
| `src/core/phrases/phrases.ts` | 210 | BooleanLiteral | `true` | 47 |
| `src/core/phrases/phrases.ts` | 212 | MethodExpression | `empty` | 66 |
| `src/core/phrases/phrases.ts` | 222 | OptionalChaining | `found.grids` | 70 |
| `src/core/phrases/phrases.ts` | 235 | ArrayDeclaration | `["Stryker was here"]` | 0 |
| `src/core/phrases/phrases.ts` | 235 | ConditionalExpression | `false` | 71 |
| `src/core/phrases/phrases.ts` | 242 | ConditionalExpression | `false` | 66 |
| `src/core/phrases/phrases.ts` | 242 | LogicalOperator | `!found.sounds(q) && !found.sounds(a)` | 66 |
| `src/core/phrases/phrases.ts` | 258 | MethodExpression | `twos` | 56 |
| `src/core/phrases/phrases.ts` | 258 | MethodExpression | `fours` | 18 |
| ... and 8 more | | | | |

## Tests that ran mutated code and caught nothing (180)

- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 follows a repeat and a section to their own bars
- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 goes on to the end of a song longer than the backing's screen, and is none where the meter changes
- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 lets the last chord ring where the song ends, and goes on where it goes round
- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 plays the song's chords in the bars of the piece, inside them
- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 takes the chords, the way of playing and the sound the player kept, in the key and the swing of the page
- src/core/backing/songBand.test.ts :: the band under a song (ft_1_81 rule 16) > ft_1_81.AC15 waits through a pick-up, which only a tune of its own plays, and gives a short last bar no more than its beats
- src/core/backing/songBand.test.ts :: the chords of a song along its page (ft_1_81 rule 19) > ft_1_81.AC19 a chord read from the notes is a guess where the reading is unsure, one the player set never
- src/core/backing/songBand.test.ts :: the chords of a song along its page (ft_1_81 rule 19) > ft_1_81.AC19 written chords stand on their beats, after a pick-up too, and are sure
- src/core/byear/byear.test.ts :: a round of notes by ear (ft_1_92 rules 2 to 4) > ft_1_92.AC1 lacks one note, then two, then every note of a bar, and one always stands before the first
- src/core/byear/byear.test.ts :: a round of notes by ear (ft_1_92 rules 2 to 4) > ft_1_92.AC2 comes from a learned tune, never the piece in hand, and never the same bars twice running where there are others
- src/core/byear/byear.test.ts :: a round of notes by ear (ft_1_92 rules 2 to 4) > ft_1_92.AC3 the way is told from the melody, not from a second voice that enters between
- src/core/byear/byear.test.ts :: a round of notes by ear (ft_1_92 rules 2 to 4) > ft_1_92.AC3 the way to a missing note is told from the note before it, and after wrong keys from the key played
- src/core/chart/chordSymbols.test.ts :: chord symbols (core_09.AC104) > are not printed over a line that moved to another key or mode
- src/core/chart/chordSymbols.test.ts :: chord symbols (core_09.AC104) > are what the band plays, the nearest chord it knows for one it does not
- src/core/chart/clefs.test.ts :: clef changes inside a staff (core_09.AC90) > core_09.AC90 a hand that goes to the bass clef gives the same side quests as one that starts there
- src/core/ending/ending.test.ts :: a tune that stopped before its end (ft_1_75 rule 2) > ft_1_75.AC1 draws the same round for the same seed, and none where the tune does not serve the step
- src/core/ending/ending.test.ts :: which keys are right (ft_1_75 rule 4) > ft_1_75.AC3 the tune's own ending is always right
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > a fallen note lies on a staff of its own, in the clef, signature and length of the missing one
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 a fallen note carries no hairpin of its bars
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 asks no four bars with a silent one
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 asks one note, then two in one bar or bars side by side, then a whole bar but never the first
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 leaves a bar whole that has one key only, two notes, a chord or a tie over its bar line
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 leaves a bar whole that stands elsewhere among the four, to be copied, or that goes too fast to follow
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 neither the height nor the place of a fallen note tells which is the missing one
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is a letter its bar has with another sign
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is many lines over its staff
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is one of two keys struck together
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is outside the key
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is right after a chord
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is right before the same key again
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is the same key as the one before
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is tied
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is too short to hear alone
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is under a grace note
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 never asks a note that is under a voice that moves
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 no fallen note is one its bar writes with another sign, or the same key by another name
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 the judge waits for the missing notes alone, and the staff has them under the same index
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > ft_1_68.AC7 three notes fall in the first two steps, first far from the missing one and then close, and none after
- src/core/learn/mendQuest.test.ts :: a round of the Mend quest (ft_1_68 rule 6) > is the same for the same seed, and never asks the gap of the round before
- src/core/learn/mendQuest.test.ts :: the steps of a piece (ft_1_68 rule 6) > ft_1_68.AC9 leaves out a step with too few different answers, and a piece with fewer than two steps has no quest
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > core_09.AC88 a word goes along with the bar it stands in, also on its first beat
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 a bar of three beats has no halves, and a piece with no four bars to mix has none either
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 each part played moves to its place, the others keep the order they lay in, and the last leaves the page as written
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 every note keeps its index, so the judge and the staff agree, and the page is a sound chart
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when a bar begins with a chord
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when a bar has nothing to play
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when a bar is a run no ear can order
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when a bar only repeats a key after a rest
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when a note is tied into the next bar
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when all but one bar are one long note
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when one bar goes on where another ends
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when two bars are the same
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 leaves four bars whole when two bars have the same keys in another rhythm
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 sounds four bars as written and lays every one of them somewhere else
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 the keys count once the first part was heard
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > ft_1_68.AC10 the last step mixes the halves of two bars that follow each other and leaves the other two standing
- src/core/learn/mixQuest.test.ts :: a round of the mixed-up bars (ft_1_68 rule 6) > is the same for the same seed, and takes another phrase than the round before while there is one
- src/core/learn/mixQuest.test.ts :: ft_1_68.AC9 the mixed bars are steps of the Mend quest between those of the fallen notes, where the piece has a phrase to mix
- src/core/learn/pieceMap.test.ts :: the side quests of a piece (ft_1_68 rule 1) > ft_1_68.AC1 shows a side quest only on a piece it fits, and only beside a stage that has a gate
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 a key is right when it is a note of a wrong letter as it sounded, in any order; its octave is no answer and no slip
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 a letter found stands with its own sign, and with the last one the signature is right and the page as written
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 a letter is shown by a note next to one the page has right, before it when only a sign or two are wrong
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 a sign or two wrong first, then a far key, then a sign or two again
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when a bar is silent
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when a note has a grace
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when a wrong letter does not sound
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when it follows a chord, not a note the page has right
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when it sounds both ways
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when it sounds only before every other note
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when it sounds only inside a chord
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when it sounds only too fast to hear
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 is not asked when the key changes on the way
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 sounds as written under another signature, which puts every note of its wrong letters a semitone off and no other
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 the keys count from the first note that shows a wrong letter, and what is played at the end holds every wrong note
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > ft_1_68.AC11 the two signatures differ in the asked letters alone, so what sounds tells the right one whole
- src/core/learn/signQuest.test.ts :: a round of the wrong signature (ft_1_68 rule 6) > is the same for the same seed, and takes another page than the round before
- src/core/learn/signQuest.test.ts :: its steps > ft_1_68.AC11 never prints sharps over a note that keeps its flat
- src/core/learn/signQuest.test.ts :: its steps > ft_1_68.AC11 the last step has no letter wrong every time, and draws each answer as often as another
- src/core/learn/signQuest.test.ts :: its steps > ft_1_68.AC11 the last step is left out where one note of the tune would be the answer every time
- src/core/learn/signQuest.test.ts :: its steps > ft_1_68.AC9 stand among the others of Mend; a tune with one possible page in its own key has the last step too, in other keys
- src/core/learn/slipQuest.test.ts :: a round of the Ear quest (ft_1_68 rule 4) > a pick-up counts with the bar after it, and a repeat inside the four bars is played once
- src/core/learn/slipQuest.test.ts :: a round of the Ear quest (ft_1_68 rule 4) > ft_1_68.AC5 asks no phrase where another bar has a key of its own outside the key, or no note to hear
- src/core/learn/slipQuest.test.ts :: a round of the Ear quest (ft_1_68 rule 4) > ft_1_68.AC5 plays four bars with exactly one note changed, while the staff stands as written
- src/core/learn/slipQuest.test.ts :: a slip in time (ft_1_68 rule 4) > ft_1_68.AC12 no slip in time on a tie, a grace, a tuplet, under a swing or in a bar of two notes
- src/core/learn/slipQuest.test.ts :: the steps of a piece (ft_1_68 rule 4) > ft_1_68.AC6 a piece with fewer than two steps or four bars has no Ear quest
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 does not ask an upbeat for a chord of its own
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 finds a chord from outside the key that leads nowhere, not one that falls a fifth
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 finds a half step held against the left hand that never moves on by step, not one that resolves
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 finds a leap past an octave and back, a bar three times in a row, and a slip off the beat
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 finds a note outside the key met once, not one the tune leans on by half step
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 finds nothing in a plain tune that comes home
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 reads a last note tied over the bar line against what lies under it there, or before where nothing does
- src/core/musicality/musicality.test.ts :: places worth a second look (core_25 rule 4) > core_25.AC3 tells an end at home, an end on the fifth and an end nowhere apart
- src/core/musicality/musicality.test.ts :: the harmony of a passage (core_25 rule 2) > a tied note is heard once, over its whole length
- src/core/musicality/musicality.test.ts :: the harmony of a passage (core_25 rule 2) > core_25.AC1 names the chord of each bar from both hands, broken chords too
- src/core/musicality/musicality.test.ts :: the harmony of a passage (core_25 rule 2) > core_25.AC1 tells a chord that is heard from one guessed from the tune alone
- src/core/musicality/musicality.test.ts :: the lines a reviewer reads (core_25 rules 5 and 6) > core_25.AC4 counts the share of passages with a finding, not the findings
- src/core/musicality/musicality.test.ts :: the lines a reviewer reads (core_25 rules 5 and 6) > core_25.AC4 says how many real passages of the style hold a finding, and marks a rare one
- src/core/musicality/musicality.test.ts :: where a bar begins and what lies on (core_25 rules 1 and 6) > core_25.AC1 marks every chord of a tune alone as guessed, moving or not
- src/core/musicality/musicality.test.ts :: where a bar begins and what lies on (core_25 rules 1 and 6) > core_25.AC5 counts a pick-up back from its bar line and gives its notes their own length
- ... and 80 more (details.json)

## Merge candidates

None proposed: a test may make its only catch in an area without a result.

A set of 14 of the 260 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 19036 |
| Run something no other test runs | 3976 |
| Exact twins (same lines and branches) | 3227 in 1006 groups |
| A strict part of one other test | 7761 |
| Smallest set with the same coverage | 4832 |
| Run no measured code | 1744 |
| Make no `expect` call | 151 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
