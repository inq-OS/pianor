# Test audit 2026-12-22 (1009d3c)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| editor-text | 80.9% | +0.0 | 6278 | 1328 | 156 |
| import-trainer | 76.5% | +0.3 | 8747 | 2454 | 231 |
| io | 64.6% | new | 2708 | 944 | 540 |
| layout | 72.2% | new | 8672 | 3104 | 231 |
| piece-abc | 88.1% | new | 1894 | 216 | 40 |
| piece-errands | 84.9% | new | 3905 | 581 | 112 |
| progression-chart | 84.7% | new | 3607 | 553 | 101 |
| tools-rest | 55.2% | -4.0 | 5384 | 2298 | 2074 |
| world | 78.2% | -2.0 | 7793 | 1671 | 497 |

## Survivors: changes no test noticed

Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts). Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/chart/articulations.ts` | 44 | ConditionalExpression | `true` | 6 |
| `src/core/chart/articulations.ts` | 44 | LogicalOperator | `s.track === n.track \|\| s.voice === n.voice` | 6 |
| `src/core/chart/articulations.ts` | 44 | ConditionalExpression | `true` | 6 |
| `src/core/chart/articulations.ts` | 44 | ConditionalExpression | `true` | 6 |
| `src/core/chart/articulations.ts` | 50 | BooleanLiteral | `true` | 0 |
| `src/core/chart/key.ts` | 17 | StringLiteral | ```` | 1 |
| `src/core/chart/key.ts` | 74 | ConditionalExpression | `true` | 21 |
| `src/core/chart/migrate.ts` | 74 | StringLiteral | `""` | 28 |
| `src/core/chart/migrate.ts` | 88 | ConditionalExpression | `false` | 8 |
| `src/core/chart/ornaments.ts` | 33 | EqualityOperator | `index >= 6` | 17 |
| `src/core/chart/ornaments.ts` | 34 | EqualityOperator | `index <= 0` | 16 |
| `src/core/chart/ornaments.ts` | 72 | ArithmeticOperator | `dur * 4` | 2 |
| `src/core/chart/parts.ts` | 14 | ConditionalExpression | `true` | 0 |
| `src/core/chart/parts.ts` | 14 | EqualityOperator | `a.endBar < b.endBar` | 0 |
| `src/core/chart/parts.ts` | 14 | EqualityOperator | `a.endBar > b.endBar` | 0 |
| `src/core/chart/parts.ts` | 30 | ConditionalExpression | `true` | 1 |
| `src/core/chart/parts.ts` | 30 | EqualityOperator | `p.endBar - p.startBar <= phrases[best]!.endBar - phrases[bes` | 1 |
| `src/core/chart/parts.ts` | 30 | ArithmeticOperator | `phrases[best]!.endBar + phrases[best]!.startBar` | 1 |
| `src/core/chart/parts.ts` | 38 | ArithmeticOperator | `b.endBar + a.endBar` | 1 |
| `src/core/chart/pitch.ts` | 61 | StringLiteral | ```` | 1 |
| `src/core/chart/pitch.ts` | 74 | StringLiteral | ```` | 1 |
| `src/core/chart/pitch.ts` | 81 | StringLiteral | ```` | 2 |
| `src/core/chart/pitch.ts` | 116 | UnaryOperator | `+2` | 481 |
| `src/core/chart/pitch.ts` | 118 | ConditionalExpression | `true` | 457 |
| `src/core/chart/playback.ts` | 43 | ConditionalExpression | `false` | 5 |
| `src/core/chart/playback.ts` | 43 | ArithmeticOperator | `ARTICULATION_PLAYBACK.staccatoShare * 2` | 1 |
| `src/core/chart/playback.ts` | 43 | StringLiteral | `""` | 5 |
| `src/core/chart/playback.ts` | 64 | ArrayDeclaration | `["Stryker was here"]` | 38 |
| `src/core/chart/playback.ts` | 87 | ObjectLiteral | `{}` | 0 |
| `src/core/chart/playback.ts` | 87 | ArithmeticOperator | `last.tick + last.dur + note.tick` | 2 |
| `src/core/chart/playback.ts` | 91 | ConditionalExpression | `false` | 2 |
| `src/core/chart/playback.ts` | 91 | ArithmeticOperator | `parts.length + 1` | 2 |
| `src/core/chart/playback.ts` | 94 | ConditionalExpression | `false` | 2 |
| `src/core/chart/playback.ts` | 99 | ArrayDeclaration | `["Stryker was here"]` | 35 |
| `src/core/chart/playback.ts` | 101 | ConditionalExpression | `true` | 4 |
| `src/core/chart/playback.ts` | 101 | MethodExpression | `graceList` | 4 |
| `src/core/chart/playback.ts` | 101 | LogicalOperator | `o.track === g.track && o.voice === g.voice \|\| o.tick === g` | 4 |
| `src/core/chart/playback.ts` | 101 | ConditionalExpression | `true` | 4 |
| `src/core/chart/playback.ts` | 101 | LogicalOperator | `o.track === g.track \|\| o.voice === g.voice` | 4 |
| `src/core/chart/playback.ts` | 101 | ConditionalExpression | `true` | 4 |
| `src/core/chart/playback.ts` | 101 | ConditionalExpression | `true` | 4 |
| `src/core/chart/playback.ts` | 101 | ConditionalExpression | `true` | 4 |
| `src/core/chart/playback.ts` | 106 | ArithmeticOperator | `a.midi + b.midi` | 2 |
| `src/core/chart/playback.ts` | 115 | ArrayDeclaration | `["Stryker was here"]` | 37 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | LogicalOperator | `n.track === slur.track && n.voice === slur.voice && n.tick >` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | LogicalOperator | `n.track === slur.track && n.voice === slur.voice \|\| n.tick` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | LogicalOperator | `n.track === slur.track \|\| n.voice === slur.voice` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 116 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 117 | MethodExpression | `[...new Set(inSlur.map(({   n }) => n.tick))]` | 3 |
| `src/core/chart/playback.ts` | 117 | ArrowFunction | `() => undefined` | 3 |
| `src/core/chart/playback.ts` | 117 | ArithmeticOperator | `a + b` | 3 |
| `src/core/chart/playback.ts` | 121 | ArithmeticOperator | `a + b` | 0 |
| `src/core/chart/playback.ts` | 121 | MethodExpression | `chart.rests.filter(r => r.track === n.track && r.voice === n` | 3 |
| `src/core/chart/playback.ts` | 121 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 121 | MethodExpression | `chart.rests` | 3 |
| `src/core/chart/playback.ts` | 121 | LogicalOperator | `r.track === n.track && r.voice === n.voice \|\| r.tick >= n.` | 1 |
| `src/core/chart/playback.ts` | 121 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 121 | LogicalOperator | `r.track === n.track \|\| r.voice === n.voice` | 1 |
| `src/core/chart/playback.ts` | 121 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 121 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 121 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 121 | ArithmeticOperator | `n.tick - n.dur` | 1 |
| `src/core/chart/playback.ts` | 121 | ArrowFunction | `() => undefined` | 3 |
| `src/core/chart/playback.ts` | 122 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 122 | LogicalOperator | `rest !== undefined \|\| rest < next` | 3 |
| `src/core/chart/playback.ts` | 122 | ConditionalExpression | `true` | 3 |
| `src/core/chart/playback.ts` | 122 | ConditionalExpression | `true` | 1 |
| `src/core/chart/playback.ts` | 122 | EqualityOperator | `rest <= next` | 1 |
| `src/core/chart/repeats.ts` | 31 | ArithmeticOperator | `a.startBar + b.startBar` | 0 |
| `src/core/chart/repeats.ts` | 31 | MethodExpression | `[...(chart.repeats ?? [])]` | 179 |
| `src/core/chart/repeats.ts` | 31 | ArrayDeclaration | `["Stryker was here"]` | 135 |
| `src/core/chart/repeats.ts` | 31 | ArrowFunction | `() => undefined` | 179 |
| `src/core/chart/repeats.ts` | 41 | ConditionalExpression | `true` | 179 |
| `src/core/chart/repeats.ts` | 41 | EqualityOperator | `next <= chart.bars.length` | 179 |
| `src/core/chart/repeats.ts` | 42 | MethodExpression | `out` | 179 |
| `src/core/chart/repeats.ts` | 42 | ConditionalExpression | `true` | 179 |
| `src/core/chart/repeats.ts` | 49 | LogicalOperator | `[...map].reverse().find(e => e.tick <= s.writtenStart) && ma` | 42 |
| `src/core/chart/repeats.ts` | 49 | MethodExpression | `[...map]` | 42 |
| `src/core/chart/repeats.ts` | 49 | ArrayDeclaration | `[]` | 42 |
| `src/core/chart/repeats.ts` | 49 | ArrowFunction | `() => undefined` | 42 |
| `src/core/chart/repeats.ts` | 49 | ConditionalExpression | `true` | 42 |
| `src/core/chart/repeats.ts` | 49 | ConditionalExpression | `false` | 42 |
| `src/core/chart/repeats.ts` | 49 | EqualityOperator | `e.tick > s.writtenStart` | 42 |
| `src/core/chart/repeats.ts` | 49 | EqualityOperator | `e.tick < s.writtenStart` | 42 |
| `src/core/chart/repeats.ts` | 50 | ConditionalExpression | `true` | 0 |
| `src/core/chart/repeats.ts` | 50 | EqualityOperator | `e.tick <= s.writtenEnd` | 0 |
| `src/core/chart/repeats.ts` | 50 | EqualityOperator | `e.tick >= s.writtenEnd` | 0 |
| `src/core/chart/repeats.ts` | 50 | MethodExpression | `map` | 42 |
| `src/core/chart/repeats.ts` | 50 | ArrowFunction | `() => undefined` | 42 |
| `src/core/chart/repeats.ts` | 50 | ConditionalExpression | `true` | 42 |
| `src/core/chart/repeats.ts` | 50 | ConditionalExpression | `false` | 42 |
| `src/core/chart/repeats.ts` | 50 | LogicalOperator | `e.tick > s.writtenStart \|\| e.tick < s.writtenEnd` | 42 |
| `src/core/chart/repeats.ts` | 50 | ConditionalExpression | `true` | 42 |
| `src/core/chart/repeats.ts` | 50 | EqualityOperator | `e.tick >= s.writtenStart` | 42 |
| ... and 17031 more | | | | |

## Tests that ran mutated code and caught nothing (218)

- src/config.test.ts :: the actors switch (ft_1_24.AC3) > ft_1_24.AC3 stands the demo cast in the scenes with ?actors=1, in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > steps the game loop on a timer with ?loop=timer in a dev build only
- src/config.test.ts :: the any-size switch (d105, dev only) > turns the small-window guard off with ?anysize=1 in a dev build only
- src/config.test.ts :: the autoplay switch (dev only) > asks for the scenario in the address (none: the dev code plays its default), and uses the virtual keyboard
- src/config.test.ts :: the autoplay switch (dev only) > is off in a production build, whatever the address says
- src/config.test.ts :: the autoplay switch (dev only) > is off unless ?autoplay=1, also in a dev build
- src/config.test.ts :: the autoplay switch (dev only) > reads the piece, speed and seed overrides and leaves out numbers that are not numbers
- src/config.test.ts :: the band is the default (ft_1_20.AC10) > ft_1_20.AC10 has no band switch any more: the band is drawn on every screen, whatever the URL says
- src/config.test.ts :: the debug log switch (ft_Y_15) > keeps the debug log with ?debug=1, in a production build too (npm run start:local)
- src/config.test.ts :: the learning switch > learns a new piece bar by bar unless ?learn=0, and never under autoplay
- src/config.test.ts :: the scenery's motion (d127) > moves unless the page asks for ?motion=still, in a dev and a production build alike
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > ft_1_14.AC9 reads ?wind= as a number or a sea state in a dev build, and never in a production build
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > ignores both in a production build
- src/config.test.ts :: the sky switches (ft_1_14 AC6, dev only) > reads ?sky= (a known phase only) and ?now= (an ISO instant) in a dev build
- src/config.test.ts :: the staff demo view > reads the view settings from the address; a missing, zero or non-number value is left to the scene
- src/config.test.ts :: the start command > hides draft pieces in the start mode, also in a dev server, and shows them in the plain dev server
- src/core/autoplay/grades.test.ts :: more ways to go wrong (ft_1_57 rule 8) > two keys at once: a slipping player presses the neighbour with the right key, the neighbour first
- src/core/autoplay/player.test.ts :: the auto-player (ft_1_57) > ft_1_57.AC1 a wrong key is really wrong, on the keyboard, and the right keys always follow it
- src/core/autoplay/player.test.ts :: the auto-player (ft_1_57) > ft_1_57.AC1 each grade is about as accurate as it says, and lower grades are less accurate
- src/core/autoplay/player.test.ts :: the auto-player (ft_1_57) > ft_1_57.AC1 in Wait mode a player slows to a pace they keep up with, so a fast piece costs them no accuracy
- src/core/autoplay/player.test.ts :: the auto-player (ft_1_57) > ft_1_57.AC1 steadiness and skill: a lower grade is slower and spreads its timing wider
- src/core/autoplay/player.test.ts :: the auto-player (ft_1_57) > is the same move for the same random source, and nothing for no awaited key
- src/core/chart/schema.test.ts :: chartSchema > rejects finger 6
- src/core/editor/help.test.ts :: the piece maker help as pictures (ft_1_33) > ft_1_33.AC3 the keys tour shows the cursor, then its bar, then the band, and every word is a string
- src/core/fingering/preset.test.ts :: finger marks filled from the auto-fingering (ft_1_44 rule 2) > a repeated key is one mark, and more than five keys keep the first five with fingers 1 to 5 in order
- src/core/fingering/preset.test.ts :: finger marks filled from the auto-fingering (ft_1_44 rule 2) > the chords before it are kept as written, so the move from the last one is weighed
- src/core/fingering/search.test.ts :: chords (ft_1_30.AC5) > fingers a chord progression with the hand kept in shape
- src/core/fingering/search.test.ts :: fingers the author wrote (ft_1_30.AC3) > a slice whose written fingers cannot be played together is left as written and the line goes on
- src/core/fingering/search.test.ts :: fingers the author wrote (ft_1_30.AC3) > are kept, and the rest of the line is fitted around them
- src/core/fingering/search.test.ts :: fingers the author wrote (ft_1_30.AC3) > cost at least as much as the free best, never less
- src/core/fingering/search.test.ts :: notes to slices (ft_1_30.AC5) > a tied key keeps the finger it was struck with
- src/core/fingering/search.test.ts :: the best fingering of a line (ft_1_30.AC2) > keeps one finger on a key struck again, so a beginner does not change fingers on a repeated note
- src/core/fingering/search.test.ts :: the best fingering of a line (ft_1_30.AC2) > never puts one finger on two keys in a row of a stepwise line
- src/core/fingering/search.test.ts :: the best fingering of a line (ft_1_30.AC2) > plays the five-finger position with one finger per key
- src/core/fingering/search.test.ts :: the cost as a measure (ft_1_30.AC6) > a wide-leaping line costs more than a stepwise one
- src/core/fingering/search.test.ts :: the cost as a measure (ft_1_30.AC6) > fingeringCost of the best fingering is the best cost, step by step
- src/core/fingering/search.test.ts :: the cost of one move (ft_1_30.AC1) > charges a crossing of two long fingers far more than a thumb going under
- src/core/fingering/search.test.ts :: the cost of one move (ft_1_30.AC1) > charges the same finger on two different keys, and nothing for a repeated key
- src/core/fingering/search.test.ts :: the cost of one move (ft_1_30.AC1) > eases every move after a rest, when the hand has time to move
- src/core/judge/dotted.test.ts :: dotted quarter notes in the judge (core_09.AC39) > core_09.AC39 Wait mode refuses the eighth before the dotted quarter it follows
- src/core/judge/keyBash.test.ts :: passHeldFor: grace notes (core_09.AC33, d121) > core_09.AC33 previous note held, grace held, main note pressed: the main note passes at once
- src/core/judge/restsOnly.test.ts :: a chart with nothing to play ends at once > Wait mode completes every bar and the piece on the first moment it is given
- src/core/judge/restsOnly.test.ts :: a chart with nothing to play ends at once > a key pressed in a chart of rests is no note and the piece still ends
- src/core/judge/steps.test.ts :: classifyWrongNote > anything else is a wrong letter
- src/core/judge/steps.test.ts :: classifyWrongNote > compares with the closest awaited note when several are awaited
- src/core/judge/steps.test.ts :: classifyWrongNote > core_09.AC58 in a chord, a key with the letter of an awaited note in another octave is that note's wrong octave, even when another note is closer
- src/core/judge/triplets.test.ts :: triplets in the judge (core_09.AC51) > core_09.AC51 Wait mode refuses the second note of a triplet before the first
- src/core/judge/voices.test.ts :: two voices in Wait mode (core_09.AC54) > core_09.AC54 every note of both voices that starts on a tick is one step, like a chord
- src/core/judge/wait.test.ts :: WaitMode with moveOnWrong: a tug from memory (level 1) > without the option a wrong key still waits (the default Wait mode)
- src/core/judge/wait.test.ts :: WaitMode: chords > keeps waiting while the chord is incomplete and reports what is still awaited
- src/core/judge/wait.test.ts :: WaitMode: cursor and wrong notes > a wrong key does not advance, carries a reason, and is gentle
- src/core/judge/wait.test.ts :: WaitMode: cursor and wrong notes > pressing the next note early (a later note) is just a wrong note, not a skip
- src/core/judge/wait.test.ts :: WaitMode: cursor and wrong notes > waits on the first note and exposes it to views
- src/core/judge/wait.test.ts :: WaitMode: note-off and velocity > a note-on with velocity 0 is a note-off: no judgement, no advance, no mistake
- src/core/layout/autoPlayPanel.test.ts :: the auto-player panel (ft_1_57 rule 5) > hangs centred under the top bar, on the screen, at width 320
- src/core/layout/autoPlayPanel.test.ts :: the auto-player panel (ft_1_57 rule 5) > hangs centred under the top bar, on the screen, at width 480
- src/core/layout/room.test.ts :: the warden's room: the plan and its camera (ft_1_18.AC3) > ft_1_08.AC7 every button, the telephone's too, and its focus ring is inside the picture, and no ring lies on another button
- src/core/learn/grind.test.ts :: each chip has its proposed setup (ft_1_67 rule 11) > ft_1_67.AC7 Notes loops the bar and its landing note in Wait mode with no click
- src/core/learn/grind.test.ts :: each chip has its proposed setup (ft_1_67 rule 11) > ft_1_67.AC7 Pulse is judged on the Pulse clock at the student's pace, with the beat lane and no click
- src/core/learn/grind.test.ts :: each chip has its proposed setup (ft_1_67 rule 11) > ft_1_67.AC7 Tempo starts one step below Performance's tempo with the click and its count-in
- src/core/learn/grind.test.ts :: each chip has its proposed setup (ft_1_67 rule 11) > the last bar has no landing note
- src/core/learn/grind.test.ts :: the director goes from chip to chip (ft_1_67 rule 11) > ft_1_67.AC7 a Tempo chip rises a step with a lap held, keeps its tempo after one that is not, and is cleared at Performance's tempo
- src/core/learn/grind.test.ts :: the director goes from chip to chip (ft_1_67 rule 11) > ft_1_67.AC7 a lap that does not hold starts the row again and writes nothing
- src/core/learn/grind.test.ts :: the director goes from chip to chip (ft_1_67 rule 11) > ft_1_67.AC7 it is over when the last chip is cleared
- src/core/learn/grind.test.ts :: the director goes from chip to chip (ft_1_67 rule 11) > ft_1_67.AC7 two laps held in a row clear the chip from the record and the next one comes up
- src/core/learn/grind.test.ts :: the grind lists the counted mistakes as chips (ft_1_67 rule 11) > ft_1_67.AC7 merges the spots of one bar under one stage, by stage and then the most mistakes
- src/core/learn/grind.test.ts :: the grind lists the counted mistakes as chips (ft_1_67 rule 11) > ft_1_67.AC7 opens at the first chip of the gate pressed, and not at all with no mistake left in the piece
- src/core/learn/grind.test.ts :: the student changes the setup or the chip (ft_1_67 rule 11) > a Tempo chip's tempo steps down and up to Performance's, and starting lower asks for more laps
- src/core/learn/grind.test.ts :: the student changes the setup or the chip (ft_1_67 rule 11) > any chip can be picked, its laps from none at its own setup
- src/core/learn/grind.test.ts :: the student changes the setup or the chip (ft_1_67 rule 11) > the loop marked by hand always holds the chip's bar and stays in the piece
- src/core/learn/progress.test.ts :: learnRewards > a recall check never takes a note away
- src/core/learn/progress.test.ts :: the step size a piece is learned in > ft_1_32.AC2 a piece started keeps the step size it began with, so its step index never points elsewhere
- src/core/piece/difficulty.test.ts :: difficultyOfPassage > refuses an empty passage and a range outside the bars
- src/core/progression/migrate.test.ts :: practice log in the save (core_10, d092, version 16) > a profile without the practice field is rejected
- src/core/progression/modifiers.test.ts :: core_07 difficulty factor table (content/curriculum/modifiers.json) > loads and validates the shipped table
- src/core/progression/pieceSwitch.test.ts :: turning a piece off and on > does not change the settings it is given
- src/core/progression/practiceLog.test.ts :: piecePlays (core_10.AC1) > does not change the log it reads
- src/core/progression/profile.test.ts :: profile schema > rejects bad stars, accuracy, negative XP and an empty name
- src/core/progression/profile.test.ts :: profile schema > rejects pieces settings that are not a list of ids, or missing
- src/core/progression/profile.test.ts :: profile schema > rejects staff settings that are not offered, or missing settings
- src/core/properties/info.test.ts :: pieceInfo > has no stars for a piece the linter has not scored, and no tags when the meta has none
- src/core/properties/info.test.ts :: pieceInfo > leaves out blank and repeated tags
- src/core/properties/info.test.ts :: pieceInfo > names the styles the closed list knows, and none without a list
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 has an Estonian entry for every English key, and no extra ones
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 keeps the placeholders of each English string, so `t` fills the same names
- src/core/text/strings.test.ts :: t > returns the text for a key
- src/core/transport/transport.test.ts :: Transport: tempo percent > refuses a tempo that is not a positive number
- src/core/transport/transport.test.ts :: Transport: the count-in > starts once: a second start is ignored until a reset
- src/game/adventure/backpack.test.ts :: the things in the backpack > gives every kept thing a picture and names it in its tooltip
- src/game/adventure/backpack.test.ts :: the things in the backpack > piles coins by how many are kept: two copper coins are a different picture from one
- src/game/practice/GrindSession.test.ts :: GrindSession > ft_1_67.AC7 a piece with no mistake counted has nothing to grind
- src/game/practice/hotkeys.test.ts :: hotkeyLabel: the key in brackets after a name > keeps a letter key as its letter
- src/game/practice/hotkeys.test.ts :: the focus key (ft_0_09 rule 1) > ft_0_09.AC5 K shows the staff alone, plain (K is no key of the computer-keyboard piano)
- src/game/practice/modeText.test.ts :: the play mode chooser > core_01.AC10 gives each mode its own tooltip, so Tempo does not repeat what Wait says
- src/game/teacher/learnHelpForm.test.ts :: the Tempo layer on the teacher's Learn help page (ft_1_35 rule 18) > ft_1_35.AC8 a number is kept within its tunable's bounds and its order
- src/game/teacher/learnHelpForm.test.ts :: the Tempo layer on the teacher's Learn help page (ft_1_35 rule 18) > ft_1_35.AC8 a number set for one player changes the rules for that player only; blank shows the live System config value
- src/game/teacher/learnHelpForm.test.ts :: the Tempo layer on the teacher's Learn help page (ft_1_35 rule 18) > ft_1_35.AC8 has a Yes and No line for every aid of the layer, on unless the teacher turns it off for that player only
- src/game/teacher/learnHelpForm.test.ts :: the teacher's Learn help page > ft_1_64.AC9 has the help click on unless the teacher turns it off, and an on leaves it out of the save
- src/game/teacher/learnHelpForm.test.ts :: the teacher's Learn help page > ft_1_67.AC4 sets the player's lowest counting medal over the student's, or leaves it to the student, and says it changed
- src/game/ui/pixel/cornerArt.test.ts :: the top left corner shows where Back goes (ft_1_20 rule 3) > ft_1_20.AC30 the door, the map and the arrow are three different pictures, each with its own tooltip
- ... and 118 more (details.json)

## Merge candidates (760)

Every mutant each kills is killed by another test, and another test runs all its lines; none names a criterion. Merge into a table-driven test, or keep with a reason (docs/testing.md section 12).

- src/core/chart/key.test.ts :: key signature alterations > C major and A minor have no alterations
- src/core/chart/key.test.ts :: key signature alterations > every fifths value from -7 to 7 alters exactly |fifths| letters, all one way
- src/core/chart/key.test.ts :: key signature alterations > flat keys add flats in the order B E A D G C F
- src/core/chart/key.test.ts :: key signature alterations > sharp keys add sharps in the order F C G D A E B
- src/core/chart/key.test.ts :: the tonic of a key > is the letter of the major or minor key the signature names
- src/core/chart/migrate.test.ts :: chart migration > applies a chain of migrations in order
- src/core/chart/parts.test.ts :: crossingParts > counts a part that ends on the bar where the next starts as overlapping
- src/core/chart/parts.test.ts :: crossingParts > lets parts nest and sit side by side
- src/core/chart/parts.test.ts :: crossingParts > reports two parts that overlap without one holding the other
- src/core/chart/parts.test.ts :: partTree > gives every bar of a piece with no parts no part
- src/core/chart/pitch.test.ts :: ledger lines > middle C in bass sits on one ledger line above
- src/core/chart/pitch.test.ts :: ledger lines > middle C in treble sits on one ledger line; A3 needs two
- src/core/chart/pitch.test.ts :: ledger lines > needs none inside the staff or in the first spaces outside
- src/core/chart/pitch.test.ts :: pitch classes and key colour > agrees with the step table and with every octave, negative numbers included
- src/core/chart/pitch.test.ts :: pitch classes and key colour > names the white and black keys of one octave
- src/core/chart/pitch.test.ts :: spelling and MIDI > handles octave-crossing spellings (B#3 and Cb4)
- src/core/chart/pitch.test.ts :: spelling and MIDI > middle C is MIDI 60 and A4 is 69
- src/core/chart/pitch.test.ts :: staff position > C# shares the position of C but Db is a step higher
- src/core/chart/pitch.test.ts :: staff position > bass: bottom line G2 is 0, top line A3 is 8, middle C is the first ledger line above (10)
- src/core/chart/pitch.test.ts :: staff position > moves up by zero or one step per semitone (property)
- src/core/chart/pitch.test.ts :: staff position > the same pitch is 12 positions apart across the two clefs (property)
- src/core/chart/pitch.test.ts :: staff position > treble: bottom line E4 is 0, top line F5 is 8, middle C is the first ledger line below (-2)
- src/core/chart/playback.test.ts :: playbackNotes > measures the whole piece, including a final rest, to the end of the last bar
- src/core/chart/playback.test.ts :: playbackNotes > turns notes into start and end times from the tempo
- src/core/chart/playback.test.ts :: playbackNotes > uses one velocity for the whole piece, which can be changed
- src/core/chart/repeats.test.ts :: unrollRepeats > the compiled chart keeps the written bars once, with the repeat
- src/core/chart/schema.test.ts :: chartSchema > accepts C# and Db as different spellings of the same key
- src/core/chart/schema.test.ts :: chartSchema > accepts a note and a rest that end exactly on the last bar line
- src/core/chart/schema.test.ts :: chartSchema > accepts the little-steps fixture (the example in docs/authoring/au01-piece-files.md)
- src/core/chart/schema.test.ts :: chartSchema > defaults rests to an empty list
- src/core/chart/section.test.ts :: sectionHasNotes > is false for a section with nothing for the player to press, so it is refused instead of never finishing
- src/core/chart/section.test.ts :: sliceChart > any section is a valid chart with exactly the notes of its bars, in the same order
- src/core/chart/section.test.ts :: sliceChart > names a one-bar section by its bar
- src/core/chart/section.test.ts :: sliceChart > the whole piece as a section is the piece with another id
- src/core/chart/tempoLabel.test.ts :: the tempo label > adds the effective BPM when the tempo percent is not 100
- src/core/chart/tempoLabel.test.ts :: the tempo label > rounds a fractional BPM
- src/core/chart/tempoLabel.test.ts :: the tempo label > shows the piece BPM alone at 100 percent (Wait mode too)
- src/core/chart/ties.test.ts :: tieLinks > only looks at the tracks asked for
- src/core/chart/time.test.ts :: msPerBeat > is a minute divided by the beats in it
- src/core/chart/time.test.ts :: note lengths > names a length among all or among the allowed ones
- src/core/chart/time.test.ts :: tick and millisecond conversion > 120 bpm: a quarter note is 500 ms
- src/core/chart/time.test.ts :: tick and millisecond conversion > is monotonic (property)
- src/core/chart/time.test.ts :: ticksPerBar > computes common meters at 480 ppq
- src/core/editor/bars.test.ts :: copying bars > copies the notes of the range, counted from its first bar, and leaves the piece as it was
- src/core/editor/bars.test.ts :: cutting bars > a cut of bars with no notes still takes them out
- src/core/editor/bars.test.ts :: cutting bars > inserting the clip where it was cut brings the notes back
- src/core/editor/bars.test.ts :: cutting bars > never leaves fewer than 4 bars: empty bars are added at the end
- src/core/editor/bars.test.ts :: cutting bars > takes the cut bars out, so the later bars move back and the piece gets shorter
- src/core/editor/bars.test.ts :: inserting blank bars > makes the piece longer only when its content needs the room
- src/core/editor/bars.test.ts :: inserting blank bars > moves repeat signs with their bars; a repeat around the insert gets longer
- src/core/editor/bars.test.ts :: pasting and inserting bars > a piece with content grows only by the bars its content needs
- src/core/editor/bars.test.ts :: pasting and inserting bars > drag-repeat: three more copies after the selection
- src/core/editor/bars.test.ts :: pasting and inserting bars > seven pastes after a one-bar copy make eight bars (the screen moves the selection each time)
- src/core/editor/bars.test.ts :: pasting and inserting bars > uses up the empty bars at the end first, so an 8-bar piece stays 8 bars
- src/core/editor/bars.test.ts :: pasting bars > after a fresh copy or paste, inserts right after the selection and selects the pasted bars
- src/core/editor/bars.test.ts :: pasting bars > seven fresh pastes turn one bar into eight equal bars (the piece keeps its eight bars)
- src/core/editor/entryMachine.test.ts :: entry: auto-repeat and bars > a second key down of a held key changes nothing
- src/core/editor/entryMachine.test.ts :: entry: backspace > removes the last entry and the cursor moves back
- src/core/editor/entryMachine.test.ts :: entry: chords > keys 200 ms apart are two notes
- src/core/editor/entryMachine.test.ts :: entry: rests > a dotted half held becomes a half rest
- src/core/editor/entryMachine.test.ts :: entry: single notes > two quarter taps in the right hand are two quarters at 0 and 480
- src/core/editor/entryPrefs.test.ts :: the piece maker entry preferences > reads back a true setting after a roundtrip
- src/core/editor/entryPrefs.test.ts :: the piece maker entry preferences > reads back the default after a roundtrip
- src/core/editor/history.test.ts :: editor undo history > a new edit after an undo drops what could be redone
- src/core/editor/history.test.ts :: editor undo history > starts with nothing to undo or redo
- src/core/editor/key.test.ts :: Estonian key names (d087) > keeps English key names English with H naming: F# major, not Fis
- src/core/editor/key.test.ts :: Estonian key names (d087) > names all fifteen major keys the Estonian way with H naming: the letter and is or es, with Es, As and B for the flats
- src/core/editor/key.test.ts :: Estonian key names (d087) > names all fifteen minor keys the Estonian way with H naming, in small letters
- src/core/editor/key.test.ts :: Estonian key names (d087) > writes the whole key name with -duur and -moll in Estonian
- src/core/editor/model.test.ts :: an empty piece > has its hands, meter and bars, and no notes
- src/core/editor/model.test.ts :: an empty piece > is all rest: one whole-bar rest per bar and hand
- src/core/editor/model.test.ts :: automatic length > a note in an empty bar has the selected length, never a longer one
- src/core/editor/model.test.ts :: changing a note > makes it longer step by step until the next note is in the way
- src/core/editor/model.test.ts :: changing a note > refuses a length that crosses the bar line
- src/core/editor/model.test.ts :: placing notes > lets the two hands play at the same time in a piece for both hands
- src/core/editor/model.test.ts :: placing notes > never changes the piece it was given
- src/core/editor/model.test.ts :: placing notes > puts a note where there is room, and keeps notes in time order
- src/core/editor/model.test.ts :: placing notes > refuses a hand the piece does not have, a bar it does not have, and a start off the eighth grid
- src/core/editor/model.test.ts :: placing notes > refuses a note that would cross the bar line or run into another note
- src/core/editor/model.test.ts :: placing notes > refuses black keys never (the model has none), and keys the EZ-220 does not have
- src/core/editor/model.test.ts :: rests > a half rest sits on the half bar, a whole bar with no note of the hand is one bar rest
- src/core/editor/model.test.ts :: rests > do not depend on the order of the notes (an imported piece file can list them in any order)
- src/core/editor/model.test.ts :: rests > fill the time between notes: an eighth up to the next beat, then the largest rest that starts on its own beat
- src/core/editor/model.test.ts :: rests placed by the author, and the places a note can go > an older piece with no rests reads as before
- src/core/editor/model.test.ts :: the hands a piece is played with > keep everything else of the piece, notes included
- src/core/editor/model.test.ts :: the shape of the piece > a piece holds four bars at the fewest; taking bars away drops the notes in the bars that go
- src/core/editor/mouse.test.ts :: mouse buttons in the piece editor > Alt + the left button places too, for a touchpad without a middle button
- src/core/editor/mouse.test.ts :: mouse buttons in the piece editor > other buttons (back, forward) do nothing
- src/core/editor/mouse.test.ts :: mouse buttons in the piece editor > the middle button places (adds notes and rests, lengthens a note)
- src/core/editor/pieceFile.test.ts :: a file that cannot be used is refused with a reason, never a throw > never throws, whatever the text is (property)
- src/core/editor/pieceFile.test.ts :: exporting and importing a piece file > a piece at 500 BPM, the highest, survives export and import with no file version bump
- src/core/editor/pieceFile.test.ts :: exporting and importing a piece file > writes a readable file that says what it is and which version it is
- src/core/editor/playEntry.test.ts :: cursorOf > an empty hand starts at bar 0, tick 0
- src/core/editor/playEntry.test.ts :: ensureBars > adds four bars when the bar is past the end
- src/core/editor/playEntry.test.ts :: ensureBars > returns the piece as it is when the bar exists
- src/core/editor/playEntry.test.ts :: ensureBars > stops at MAX_BARS
- src/core/editor/playEntry.test.ts :: lengthForHold > a short tap is a quarter when the toggle is off
- src/core/editor/playEntry.test.ts :: lengthForHold > a short tap is an eighth when the toggle is on
- src/core/editor/playEntry.test.ts :: restLengthFor > a dotted half rest is written as a half rest
- src/core/editor/playEntry.test.ts :: restLengthFor > other lengths stay as they are
- ... and 660 more (details.json)

A set of 2746 of the 6101 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 9962 |
| Run something no other test runs | 2607 |
| Exact twins (same lines and branches) | 1940 in 637 groups |
| A strict part of one other test | 3965 |
| Smallest set with the same coverage | 3159 |
| Run no measured code | 698 |
| Make no `expect` call | 33 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
