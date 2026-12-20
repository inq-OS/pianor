# Test audit 2026-12-20 (83ce07e)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| editor-text | 80.9% | new | 6272 | 1325 | 155 |
| import-trainer | 76.2% | new | 8416 | 2400 | 230 |
| tools-rest | 59.2% | new | 5658 | 2084 | 1819 |
| world | 80.2% | new | 8290 | 1724 | 320 |

## Survivors: changes no test noticed

Each is a missing check, or code that does nothing. Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/editor/abc.ts` | 64 | LogicalOperator | `!wholeTie \|\| chord.length > 1` | 88 |
| `src/core/editor/abc.ts` | 64 | ConditionalExpression | `true` | 88 |
| `src/core/editor/abc.ts` | 64 | EqualityOperator | `chord.length >= 1` | 88 |
| `src/core/editor/abc.ts` | 70 | ConditionalExpression | `true` | 88 |
| `src/core/editor/abc.ts` | 113 | LogicalOperator | `options.contentVersion && 1` | 64 |
| `src/core/editor/abc.ts` | 119 | ArrayDeclaration | `[]` | 64 |
| `src/core/editor/abc.ts` | 119 | StringLiteral | `""` | 64 |
| `src/core/editor/arcs.ts` | 30 | ObjectLiteral | `{}` | 0 |
| `src/core/editor/arcs.ts` | 30 | BooleanLiteral | `true` | 0 |
| `src/core/editor/arcs.ts` | 30 | StringLiteral | `""` | 0 |
| `src/core/editor/arcs.ts` | 30 | ConditionalExpression | `false` | 4 |
| `src/core/editor/arcs.ts` | 30 | LogicalOperator | `chordTied(piece, ref) && slurHolds(piece, ref)` | 4 |
| `src/core/editor/arcs.ts` | 36 | MethodExpression | `piece.notes` | 4 |
| `src/core/editor/arcs.ts` | 36 | ConditionalExpression | `true` | 4 |
| `src/core/editor/arcs.ts` | 36 | LogicalOperator | `n.hand === note.hand && n.bar === note.bar \|\| n.start === ` | 4 |
| `src/core/editor/arcs.ts` | 36 | ConditionalExpression | `true` | 4 |
| `src/core/editor/arcs.ts` | 36 | LogicalOperator | `n.hand === note.hand \|\| n.bar === note.bar` | 4 |
| `src/core/editor/arcs.ts` | 36 | ConditionalExpression | `true` | 4 |
| `src/core/editor/arcs.ts` | 36 | ConditionalExpression | `true` | 4 |
| `src/core/editor/arcs.ts` | 36 | ConditionalExpression | `true` | 4 |
| `src/core/editor/arcs.ts` | 52 | StringLiteral | `""` | 1 |
| `src/core/editor/arcs.ts` | 54 | ConditionalExpression | `false` | 3 |
| `src/core/editor/arcs.ts` | 56 | ConditionalExpression | `true` | 3 |
| `src/core/editor/arcs.ts` | 56 | EqualityOperator | `into.size >= 0` | 3 |
| `src/core/editor/arcs.ts` | 58 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 59 | ObjectLiteral | `{}` | 1 |
| `src/core/editor/arcs.ts` | 74 | ConditionalExpression | `true` | 8 |
| `src/core/editor/arcs.ts` | 74 | LogicalOperator | `a && b \|\| soundingMidi(a) === soundingMidi(b)` | 8 |
| `src/core/editor/arcs.ts` | 74 | ConditionalExpression | `true` | 8 |
| `src/core/editor/arcs.ts` | 74 | LogicalOperator | `a \|\| b` | 8 |
| `src/core/editor/arcs.ts` | 74 | ConditionalExpression | `true` | 8 |
| `src/core/editor/arcs.ts` | 76 | ConditionalExpression | `true` | 5 |
| `src/core/editor/arcs.ts` | 76 | LogicalOperator | `a \|\| b` | 5 |
| `src/core/editor/arcs.ts` | 88 | ArithmeticOperator | `from - LENGTH_TICKS[a.length]` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 5 |
| `src/core/editor/arcs.ts` | 89 | LogicalOperator | `(a.hand !== b.hand \|\| soundingMidi(a) !== soundingMidi(b) ` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 5 |
| `src/core/editor/arcs.ts` | 89 | LogicalOperator | `(a.hand !== b.hand \|\| soundingMidi(a) !== soundingMidi(b))` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 5 |
| `src/core/editor/arcs.ts` | 89 | LogicalOperator | `a.hand !== b.hand && soundingMidi(a) !== soundingMidi(b)` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 5 |
| `src/core/editor/arcs.ts` | 89 | ConditionalExpression | `false` | 2 |
| `src/core/editor/arcs.ts` | 89 | EqualityOperator | `end > to` | 2 |
| `src/core/editor/arcs.ts` | 90 | MethodExpression | `piece.notes` | 2 |
| `src/core/editor/arcs.ts` | 90 | ConditionalExpression | `true` | 2 |
| `src/core/editor/arcs.ts` | 91 | ConditionalExpression | `true` | 2 |
| `src/core/editor/arcs.ts` | 91 | ConditionalExpression | `true` | 2 |
| `src/core/editor/arcs.ts` | 92 | ConditionalExpression | `false` | 2 |
| `src/core/editor/arcs.ts` | 92 | LogicalOperator | `(!single(a) \|\| !single(b)) && hand.some(n => at(n) > from ` | 2 |
| `src/core/editor/arcs.ts` | 92 | LogicalOperator | `!single(a) && !single(b)` | 2 |
| `src/core/editor/arcs.ts` | 92 | ConditionalExpression | `false` | 2 |
| `src/core/editor/arcs.ts` | 92 | MethodExpression | `hand.every(n => at(n) > from && at(n) < to)` | 2 |
| `src/core/editor/arcs.ts` | 92 | ArrowFunction | `() => undefined` | 2 |
| `src/core/editor/arcs.ts` | 92 | ConditionalExpression | `false` | 2 |
| `src/core/editor/arcs.ts` | 95 | ConditionalExpression | `true` | 2 |
| `src/core/editor/arcs.ts` | 95 | ConditionalExpression | `false` | 2 |
| `src/core/editor/arcs.ts` | 95 | EqualityOperator | `i !== 0` | 2 |
| `src/core/editor/arcs.ts` | 98 | ArrowFunction | `() => undefined` | 2 |
| `src/core/editor/arcs.ts` | 98 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 98 | LogicalOperator | `(r.hand !== a.hand \|\| at(r) + LENGTH_TICKS[r.length] <= en` | 1 |
| `src/core/editor/arcs.ts` | 98 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 98 | LogicalOperator | `r.hand !== a.hand && at(r) + LENGTH_TICKS[r.length] <= end` | 1 |
| `src/core/editor/arcs.ts` | 98 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 98 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 98 | EqualityOperator | `at(r) + LENGTH_TICKS[r.length] < end` | 1 |
| `src/core/editor/arcs.ts` | 98 | ConditionalExpression | `false` | 1 |
| `src/core/editor/arcs.ts` | 98 | EqualityOperator | `at(r) > to` | 1 |
| `src/core/editor/bars.ts` | 39 | ConditionalExpression | `true` | 2 |
| `src/core/editor/bars.ts` | 39 | LogicalOperator | `Number.isInteger(range.from) && Number.isInteger(range.to) \` | 2 |
| `src/core/editor/bars.ts` | 39 | LogicalOperator | `Number.isInteger(range.from) \|\| Number.isInteger(range.to)` | 2 |
| `src/core/editor/bars.ts` | 39 | ConditionalExpression | `true` | 2 |
| `src/core/editor/bars.ts` | 39 | ConditionalExpression | `true` | 2 |
| `src/core/editor/bars.ts` | 39 | EqualityOperator | `range.from < range.to` | 2 |
| `src/core/editor/bars.ts` | 54 | ObjectLiteral | `{}` | 0 |
| `src/core/editor/bars.ts` | 54 | ConditionalExpression | `true` | 35 |
| `src/core/editor/bars.ts` | 54 | ConditionalExpression | `false` | 35 |
| `src/core/editor/bars.ts` | 54 | EqualityOperator | `piece.unit === undefined` | 35 |
| `src/core/editor/bars.ts` | 58 | ObjectLiteral | `{}` | 0 |
| `src/core/editor/bars.ts` | 58 | ArithmeticOperator | `r.bar + range.from` | 0 |
| `src/core/editor/bars.ts` | 58 | MethodExpression | `placedRests(piece)` | 35 |
| `src/core/editor/bars.ts` | 58 | ArrowFunction | `() => undefined` | 35 |
| `src/core/editor/bars.ts` | 58 | ArrowFunction | `() => undefined` | 35 |
| `src/core/editor/bars.ts` | 78 | ConditionalExpression | `true` | 15 |
| `src/core/editor/bars.ts` | 78 | ConditionalExpression | `false` | 15 |
| `src/core/editor/bars.ts` | 78 | EqualityOperator | `range.from !== 0` | 15 |
| `src/core/editor/bars.ts` | 80 | EqualityOperator | `bar >= range.to` | 15 |
| `src/core/editor/bars.ts` | 82 | BooleanLiteral | `inRange(r.bar, range)` | 0 |
| `src/core/editor/bars.ts` | 82 | MethodExpression | `placedRests(piece)` | 15 |
| `src/core/editor/bars.ts` | 82 | ArrowFunction | `() => undefined` | 15 |
| `src/core/editor/bars.ts` | 83 | ObjectLiteral | `{}` | 15 |
| `src/core/editor/bars.ts` | 87 | ObjectLiteral | `{}` | 0 |
| `src/core/editor/bars.ts` | 87 | ArrowFunction | `() => undefined` | 15 |
| `src/core/editor/bars.ts` | 94 | BooleanLiteral | `inRange(r.bar, range)` | 0 |
| `src/core/editor/bars.ts` | 94 | MethodExpression | `placedRests(piece)` | 3 |
| `src/core/editor/bars.ts` | 94 | ArrowFunction | `() => undefined` | 3 |
| `src/core/editor/bars.ts` | 106 | UnaryOperator | `+1` | 30 |
| `src/core/editor/bars.ts` | 106 | ArrowFunction | `() => undefined` | 30 |
| `src/core/editor/bars.ts` | 119 | BooleanLiteral | `hands.includes(r.hand)` | 0 |
| `src/core/editor/bars.ts` | 119 | ArrowFunction | `() => undefined` | 30 |
| ... and 9957 more | | | | |

## Tests that ran mutated code and caught nothing (174)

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
- src/core/chart/tempoLabel.test.ts :: the tempo label > adds the effective BPM when the tempo percent is not 100
- src/core/chart/tempoLabel.test.ts :: the tempo label > rounds a fractional BPM
- src/core/chart/tempoLabel.test.ts :: the tempo label > shows the piece BPM alone at 100 percent (Wait mode too)
- src/core/editor/help.test.ts :: the piece maker help as pictures (ft_1_33) > ft_1_33.AC3 the keys tour shows the cursor, then its bar, then the band, and every word is a string
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 has an Estonian entry for every English key, and no extra ones
- src/core/text/language.test.ts :: the Estonian catalog (ft_0_18) > ft_0_18.AC2 keeps the placeholders of each English string, so `t` fills the same names
- src/core/text/strings.test.ts :: t > returns the text for a key
- src/game/adventure/backpack.test.ts :: the things in the backpack > gives every kept thing a picture and names it in its tooltip
- src/game/adventure/backpack.test.ts :: the things in the backpack > piles coins by how many are kept: two copper coins are a different picture from one
- src/game/practice/clickSpeed.test.ts :: the strip's BPM in the beat of the meter (core_09.AC74) > core_09.AC74 shows 6/8 at 90 quarters a minute as 60, at a tempo percent and with the click moved
- src/game/practice/hotkeys.test.ts :: hotkeyLabel: the key in brackets after a name > keeps a letter key as its letter
- src/game/practice/hotkeys.test.ts :: the focus key (ft_0_09 rule 1) > ft_0_09.AC5 K shows the staff alone, plain (K is no key of the computer-keyboard piano)
- src/game/practice/modeText.test.ts :: the play mode chooser > core_01.AC10 gives each mode its own tooltip, so Tempo does not repeat what Wait says
- src/game/teacher/learnHelpForm.test.ts :: the teacher's Learn help page > ft_1_64.AC9 has the help click on unless the teacher turns it off, and an on leaves it out of the save
- src/game/ui/pixel/cornerArt.test.ts :: the top left corner shows where Back goes (ft_1_20 rule 3) > ft_1_20.AC30 the door, the map and the arrow are three different pictures, each with its own tooltip
- src/game/ui/pixel/estonianFont.test.ts :: the pixel font for Estonian letters (ft_0_18, d086) > ft_0_18.AC2 every Estonian string, as drawn, has no missing-glyph block
- src/game/ui/pixel/estonianFont.test.ts :: the pixel font for Estonian letters (ft_0_18, d086) > ft_0_18.AC3 d086 a text with Õ Ä Ö Ü is as tall as one without, and its marks start on the top row
- src/game/ui/pixel/estonianFont.test.ts :: the pixel font for Estonian letters (ft_0_18, d086) > ft_0_18.AC3 d086 an uppercase letter is a full capital, a lowercase letter a small capital two rows lower
- src/game/ui/pixel/estonianFont.test.ts :: the pixel font for Estonian letters (ft_0_18, d086) > ft_0_18.AC3 Õ Ä Ö Ü Š Ž each have a glyph with the mark inside the seven-row capital height
- src/game/ui/pixel/nameFit.test.ts :: a name on the main menu > the longest name the name box takes, in its widest letters, fits a line of the sheet whole (et)
- src/game/ui/pixel/talkArt.test.ts :: a scene script's line colour (ft_1_24) > ft_1_24.AC6 Kiur speaks in his gold, a character in its own colour found by its actor, anyone else in the fallback
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > a character without a colour of its own still speaks, in the fallback colour
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > a page with more pages after it ends in a small arrow in its colour, outlined, the rows as tall as before
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > a spoken line is its colour inside a one-pixel ink outline, and nothing else (no box)
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > every speaker has their own colour, as in MI2: the student white, Kiur gold, each character its own
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > the board fills the band's rows, in the band's own wood and a dark board
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > the choices' ink belongs to no speaker, as in MI2 (art review 1: Kiur's gold was the lit choice's)
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > the note is as tall as a capital, so it stands on the first row's line, and leaves a gap before the words
- src/game/ui/pixel/talkArt.test.ts :: the conversation's look (ft_1_22.AC1, take A2) > two rows are centred on each other
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs au-clair-de-la-lune
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs bach-invention-08-bwv779
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs bach-prelude-in-c-bwv846
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-01
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-01-part2
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-02
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-02-part2
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-03
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-04
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-05
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-06
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-07
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-08
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-09
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs beyer-op101-10
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs both-hands
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs breeze-run
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-01-la-candeur
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-02-arabesque
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-04-petite-reunion
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-05-innocence
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-06-progres
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs burgmuller-op100-10-tendre-fleur
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs cave-rumble
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-coda-1
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-coda-2
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-intro
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-runs
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-song-1
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-song-2
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-song-3
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-song-4
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-theme-1
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-theme-2
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chopin-fantaisie-impromptu-waves
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs chord-steps
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-01
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-02
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-03
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-04
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-05
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-06
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-07
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-08
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-09
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs czerny-op599-10
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs echo-giant
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs evening-bell
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs evening-chords
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs fern-path
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs fisherman-1
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs fisherman-3
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs gentle-tide
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs impromptu-c-minor-answer-1
- tests/content/phrases.test.ts :: phrases and pairs of the shipped pieces > core_18.AC6 cuts and pairs impromptu-c-minor-answer-2
- ... and 74 more (details.json)

## Merge candidates (505)

Every mutant each kills is killed by another test, and another test runs all its lines; none names a criterion. Merge into a table-driven test, or keep with a reason (docs/testing.md section 12).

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
- src/core/editor/playEntry.test.ts :: spellKey > a white key is a natural in any key
- src/core/editor/playEntry.test.ts :: spellKey > in C major, MIDI 61 is C sharp (sharps for black keys)
- src/core/editor/playEntry.test.ts :: spellKey > in C major, MIDI 70 is A sharp
- src/core/editor/playEntry.test.ts :: spellKey > in F major (one flat), MIDI 70 is B flat
- src/core/editor/playEntry.test.ts :: spellKey > in F major, MIDI 61 is D flat
- src/core/editor/playEntry.test.ts :: staffFor > auto puts B3 on the left hand and middle C on the right
- src/core/editor/recordTake.test.ts :: runLengths > splits a run into the longest lengths first
- src/core/editor/staff.test.ts :: the highlight of selected bars > draws one box per bar in range, spanning both staves of its system
- src/core/editor/staff.test.ts :: the highlight of selected bars > puts a bar on the next page on that page
- src/core/editor/staff.test.ts :: the lasso picks the bars it touches > takes the corners in any order
- src/core/exchange/tug.test.ts :: exchangeResult (contract A.10) > refuses a tug still going
- src/core/generate/abcWriter.test.ts :: writeAbc > writes a header, one line of music and a closing bar
- src/core/generate/abcWriter.test.ts :: writeAbc > writes eighths, rests, whole-bar rests and fingerings
- src/core/generate/lines.test.ts :: both hands: in turn, then together > plays the hands one bar each, then together, in the key of -1 fifths
- src/core/generate/lines.test.ts :: both hands: in turn, then together > plays the hands one bar each, then together, in the key of 1 fifths
- src/core/generate/lines.test.ts :: notes in a key > alters the hand position by the key signature and keeps it in the level range
- src/core/generate/lines.test.ts :: notes in a key > makes a line in the key of -3 fifths that passes the linter at level 1
- src/core/generate/lines.test.ts :: notes in a key > makes a line in the key of 0 fifths that passes the linter at level 1
- src/core/generate/lines.test.ts :: notes in a key > makes a line in the key of 2 fifths that passes the linter at level 1
- src/core/generate/lines.test.ts :: notes in a key > makes a line in the key of 6 fifths that passes the linter at level 1
- src/core/generate/lines.test.ts :: notes in a key > makes a line in the key of 7 fifths that passes the linter at level 1
- src/core/generate/theory.test.ts :: beats and note lengths > counts quarter notes in a bar
- src/core/generate/theory.test.ts :: composeBar > can be asked for more rests
- src/core/generate/theory.test.ts :: composeBar > is the same for the same seed, and never starts a bar with a rest
- src/core/generate/theory.test.ts :: fitRhythm > gives every note a length so that whole bars are filled exactly, with long notes where asked
- src/core/generate/theory.test.ts :: fitRhythm > is the same for the same seed
- src/core/generate/theory.test.ts :: handNotes > is every natural note of the hand's side of middle C within the level range, for a scale
- src/core/generate/theory.test.ts :: handNotes > is the hand position the level fingers: C4 to G4 for the right hand, C3 to G3 for the left
- src/core/generate/theory.test.ts :: handNotes > uses the register when the level lists no fingering for the hand
- src/core/generate/theory.test.ts :: shiftDegrees > moves every note by the same number of steps, or says it cannot
- src/core/generate/theory.test.ts :: walkTo > favours runs in one direction in the "runs" style
- src/core/generate/theory.test.ts :: walkTo > repeats a note only when asked to (leaps of 0 are weighted by repeat)
- src/core/layout/eighths.test.ts :: a pair of eighths on a beat > is horizontal and takes the longer stem of the two, so both heads keep a full stem
- src/core/layout/eighths.test.ts :: a pair of eighths on a beat > puts the second note half a beat after the first on the time axis
- src/core/layout/eighths.test.ts :: a pair of eighths on a beat > sits the beam on the side of the stem tips: below the tips for stems up, above them for stems down
- src/core/layout/eighths.test.ts :: a single eighth > a pair that starts on a later beat is beamed too, and an eighth that starts off the beat is flagged
- src/core/layout/eighths.test.ts :: a single eighth > does not mark half, quarter and whole notes
- src/core/layout/eighths.test.ts :: a single eighth > gets a flag, not a beam, when no eighth follows it half a beat later
- src/core/layout/eighths.test.ts :: an eighth rest > sits on the middle line like a quarter rest
- src/core/layout/eighths.test.ts :: eighth notes > have a filled head and a stem like a quarter note
- src/core/layout/eighths.test.ts :: pieces with eighths > leave less room for bars than quarters do, so the notes stay readable instead of crowding
- src/core/layout/grandStaff.test.ts :: a grand staff for a piece with two played tracks > centres a whole note in its bar when the other hand also holds a whole note
- src/core/layout/grandStaff.test.ts :: a grand staff for a piece with two played tracks > draws a single staff when one track is named, as before
- ... and 405 more (details.json)

A set of 1457 of the 3422 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 9235 |
| Run something no other test runs | 2420 |
| Exact twins (same lines and branches) | 1874 in 606 groups |
| A strict part of one other test | 3756 |
| Smallest set with the same coverage | 2926 |
| Run no measured code | 676 |
| Make no `expect` call | 33 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
