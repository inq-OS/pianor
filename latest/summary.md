# Test audit 2026-12-22 (68541d4)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| autoplay-templates | 56.8% | from 2026-12-22 | 4808 | 2168 | 1494 |
| concepts | 75.9% | new | 1381 | 389 | 50 |
| core-rest | 74.5% | from 2026-12-22 | 5044 | 836 | 890 |
| difficulty | 86.4% | new | 735 | 109 | 7 |
| editor-text | 80.9% | from 2026-12-22 | 6278 | 1328 | 156 |
| fingering | 86.4% | new | 671 | 93 | 13 |
| import-trainer | 76.5% | from 2026-12-22 | 8747 | 2454 | 231 |
| io | 64.6% | from 2026-12-22 | 2708 | 944 | 540 |
| judge-learn | 83.7% | from 2026-12-22 | 5497 | 967 | 101 |
| layout | 72.2% | from 2026-12-22 | 8672 | 3104 | 231 |
| phrases | 79.4% | new | 416 | 105 | 3 |
| piece-abc | 88.1% | from 2026-12-22 | 1894 | 216 | 40 |
| piece-errands | 84.9% | from 2026-12-22 | 3905 | 581 | 112 |
| progression-chart | 84.7% | from 2026-12-22 | 3607 | 553 | 101 |
| tools-analysis | 69.3% | new | 5601 | 1890 | 587 |
| tools-import | 62.1% | new | 2385 | 1106 | 350 |
| tools-rest | 55.2% | from 2026-12-22 | 5384 | 2298 | 2074 |
| variation | 76.3% | new | 2932 | 860 | 52 |
| world | 78.2% | from 2026-12-22 | 7793 | 1671 | 497 |

No result this run: layout, editor-text, import-trainer, progression, chart, piece-abc-1, piece-abc-2, piece-errands, judge-learn, autoplay, templates, world, core-rest, io, tools-rest. The lists of tests below come from the other areas alone.

## Survivors: changes no test noticed

Each is a missing check, code that does nothing, or caught only by a slow test left out of this run (tools/test-audit/slowTests.ts). Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `src/core/analysis/barHeat.ts` | 38 | ArithmeticOperator | `plays.length + 1` | 7 |
| `src/core/analysis/barHeat.ts` | 40 | ConditionalExpression | `false` | 7 |
| `src/core/analysis/barHeat.ts` | 63 | ConditionalExpression | `true` | 7 |
| `src/core/analysis/barHeat.ts` | 77 | ArithmeticOperator | `a.first + b.first` | 3 |
| `src/core/analysis/barHeat.ts` | 84 | EqualityOperator | `bar < last` | 1 |
| `src/core/analysis/partStars.ts` | 27 | MethodExpression | `run` | 6 |
| `src/core/analysis/partStars.ts` | 27 | ConditionalExpression | `true` | 6 |
| `src/core/analysis/partStars.ts` | 27 | LogicalOperator | `b.bar >= first \|\| b.bar <= last` | 6 |
| `src/core/analysis/partStars.ts` | 27 | ConditionalExpression | `true` | 6 |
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
| `src/core/concepts/branches.ts` | 11 | OptionalChaining | `a.branch.order` | 108 |
| `src/core/concepts/branches.ts` | 11 | OptionalChaining | `b.branch.order` | 108 |
| `src/core/concepts/branches.ts` | 16 | LogicalOperator | `ladder.branch?.after && {}` | 5 |
| `src/core/concepts/branches.ts` | 16 | OptionalChaining | `ladder.branch.after` | 5 |
| `src/core/concepts/branches.ts` | 16 | ConditionalExpression | `true` | 3 |
| `src/core/concepts/branches.ts` | 16 | EqualityOperator | `(levels[id] ?? 0) > level` | 3 |
| `src/core/concepts/branches.ts` | 22 | ConditionalExpression | `true` | 8 |
| `src/core/concepts/branches.ts` | 23 | ConditionalExpression | `true` | 8 |
| `src/core/concepts/branches.ts` | 51 | ConditionalExpression | `false` | 2 |
| `src/core/concepts/branches.ts` | 51 | EqualityOperator | `student <= at.level` | 2 |
| `src/core/concepts/branches.ts` | 53 | ConditionalExpression | `true` | 1 |
| `src/core/concepts/coldCheck.ts` | 22 | ArrowFunction | `() => undefined` | 1 |
| `src/core/concepts/coldCheck.ts` | 23 | EqualityOperator | `asked <= COLD_RULES.minAsked` | 5 |
| `src/core/concepts/coldCheck.ts` | 41 | ConditionalExpression | `false` | 4 |
| `src/core/concepts/coldCheck.ts` | 41 | ArrayDeclaration | `["Stryker was here"]` | 4 |
| `src/core/concepts/coldCheck.ts` | 46 | StringLiteral | `""` | 4 |
| `src/core/concepts/coldCheck.ts` | 46 | ConditionalExpression | `false` | 2 |
| `src/core/concepts/coldCheck.ts` | 46 | ArrayDeclaration | `["Stryker was here"]` | 1 |
| `src/core/concepts/find.ts` | 98 | ConditionalExpression | `false` | 115 |
| `src/core/concepts/find.ts` | 100 | ArrayDeclaration | `["Stryker was here"]` | 115 |
| `src/core/concepts/find.ts` | 101 | ConditionalExpression | `true` | 115 |
| `src/core/concepts/find.ts` | 104 | MethodExpression | `chart.tracks` | 115 |
| `src/core/concepts/find.ts` | 104 | ConditionalExpression | `true` | 115 |
| `src/core/concepts/find.ts` | 105 | MethodExpression | `chart.notes` | 115 |
| `src/core/concepts/find.ts` | 120 | BlockStatement | `{}` | 8 |
| `src/core/concepts/find.ts` | 122 | ConditionalExpression | `true` | 8 |
| `src/core/concepts/find.ts` | 122 | ConditionalExpression | `false` | 8 |
| `src/core/concepts/find.ts` | 124 | StringLiteral | `""` | 110 |
| `src/core/concepts/find.ts` | 124 | MethodExpression | `Math.min(clefsAt.get('treble')!, clefsAt.get('bass')!)` | 110 |
| `src/core/concepts/find.ts` | 124 | StringLiteral | `""` | 110 |
| `src/core/concepts/find.ts` | 135 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 135 | LogicalOperator | `t.track === track && t.voice === voice \|\| tick >= t.startT` | 41 |
| `src/core/concepts/find.ts` | 135 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 135 | LogicalOperator | `t.track === track \|\| t.voice === voice` | 41 |
| `src/core/concepts/find.ts` | 135 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 135 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 135 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 136 | StringLiteral | ```` | 0 |
| `src/core/concepts/find.ts` | 136 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 136 | LogicalOperator | `t.actual === 3 \|\| t.normal === 2` | 41 |
| `src/core/concepts/find.ts` | 136 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 136 | ConditionalExpression | `true` | 41 |
| `src/core/concepts/find.ts` | 137 | StringLiteral | ```` | 0 |
| `src/core/concepts/find.ts` | 143 | ArithmeticOperator | `span.endTick + full` | 9 |
| `src/core/concepts/find.ts` | 158 | ArithmeticOperator | `n.dur - soundsOn(chart, n)` | 105 |
| `src/core/concepts/find.ts` | 161 | ConditionalExpression | `false` | 93 |
| `src/core/concepts/find.ts` | 165 | CallExpression | `;` | 11 |
| `src/core/concepts/find.ts` | 165 | ConditionalExpression | `false` | 93 |
| `src/core/concepts/find.ts` | 166 | ConditionalExpression | `true` | 93 |
| `src/core/concepts/find.ts` | 166 | LogicalOperator | `r.tick === span.startTick \|\| r.dur === span.endTick - span` | 93 |
| `src/core/concepts/find.ts` | 166 | ConditionalExpression | `true` | 93 |
| `src/core/concepts/find.ts` | 166 | ConditionalExpression | `true` | 69 |
| `src/core/concepts/find.ts` | 175 | ConditionalExpression | `false` | 119 |
| `src/core/concepts/find.ts` | 176 | ArrowFunction | `() => undefined` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `false` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 176 | LogicalOperator | `n.track === at.track && n.voice === at.voice \|\| n.midi ===` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 176 | LogicalOperator | `n.track === at.track \|\| n.voice === at.voice` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 176 | EqualityOperator | `n.track !== at.track` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 176 | EqualityOperator | `n.midi !== at.midi` | 11 |
| `src/core/concepts/find.ts` | 176 | EqualityOperator | `n.voice !== at.voice` | 11 |
| `src/core/concepts/find.ts` | 176 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 176 | ArithmeticOperator | `at.tick - at.dur` | 11 |
| `src/core/concepts/find.ts` | 177 | BooleanLiteral | `next` | 11 |
| `src/core/concepts/find.ts` | 177 | ConditionalExpression | `true` | 11 |
| `src/core/concepts/find.ts` | 177 | ConditionalExpression | `false` | 11 |
| `src/core/concepts/find.ts` | 178 | AssignmentOperator | `extra -= next.dur` | 11 |
| `src/core/concepts/find.ts` | 211 | StringLiteral | `""` | 5 |
| `src/core/concepts/hands.ts` | 25 | ObjectLiteral | `{}` | 1 |
| `src/core/concepts/hands.ts` | 26 | StringLiteral | `""` | 1 |
| `src/core/concepts/hands.ts` | 27 | StringLiteral | `""` | 1 |
| `src/core/concepts/hands.ts` | 28 | StringLiteral | `""` | 1 |
| `src/core/concepts/hands.ts` | 29 | StringLiteral | `""` | 1 |
| `src/core/concepts/hands.ts` | 31 | ArrayDeclaration | `[]` | 1 |
| `src/core/concepts/hands.ts` | 31 | StringLiteral | `""` | 1 |
| ... and 5514 more | | | | |

## Tests that ran mutated code and caught nothing (92)

- src/core/judge/tempo.test.ts :: TempoMode: a perfect run > ends done, with a timing for every note
- src/core/learn/pulse.test.ts :: the Pulse gate (ft_1_64 rule 14) > ft_1_64.AC10 long searches at every note are stops in the statistics, never an even run
- src/core/learn/pulse.test.ts :: the Pulse gate (ft_1_64 rule 14) > ft_1_64.AC6 a run of long searches for the right key keeps the pace learned before it
- src/io/audio/Metronome.test.ts :: Metronome > connects clicks to the destination through a gain
- src/io/audio/Metronome.test.ts :: Metronome > frees click nodes when they finish
- src/io/audio/Metronome.test.ts :: Metronome > stops: no more clicks, no more timers, no late beat callbacks
- tests/editor/abc.test.ts :: the BPM of an own piece (ft_1_02d.AC5) > own piece keeps its BPM through ABC and chart
- tests/editor/abc.test.ts :: the dotted half (ft_1_02d.AC1) > is written as 6 eighths, compiles to 1440 ticks in 3/4 and is drawn with a dot
- tests/editor/compiledStaffHits.test.ts :: hit testing > finds the note under the pointer, on its head
- tests/editor/keySignature.test.ts :: the key and accidentals in ABC (core_09.AC8) > gives the chart the key of the piece and the spelling and sounding pitch of every note
- tests/editor/ownPieceFiles.test.ts :: own pieces moved between devices as files > a piece file with no notes is not added (a piece needs notes)
- tests/editor/ownPieceFiles.test.ts :: own pieces moved between devices as files > an import is a new piece: it never replaces one that is there, and a file with no export is null
- tests/editor/ownPieceFiles.test.ts :: own pieces moved between devices as files > ft_1_02a.AC15 an imported piece whose title is taken, by an own piece or a piece of the game, in any case, gets a free one
- tests/editor/ownPieceFiles.test.ts :: own pieces moved between devices as files > ft_1_02b.AC2 refuses a bad file with a message and changes nothing; a bundled id cannot be claimed
- tests/editor/ownPieceFiles.test.ts :: own pieces moved between devices as files > ft_1_02b.AC9 a deleted own piece is gone after a reload, and Undo puts it back under its own id
- tests/editor/ownPieceFormat.test.ts :: own pieces saved before the key (core_09.AC8) > saving it again writes format 2
- tests/editor/ownPieces.test.ts :: an own piece with a dotted half (ft_1_02d.AC1) > fits a level and has no note-value error
- tests/editor/ownPieces.test.ts :: own pieces on this device > keeps the piece for this session and says so when storage fails
- tests/editor/ownPieces.test.ts :: own pieces on this device > removes a piece
- tests/editor/ownPieces.test.ts :: own pieces on this device > saves a long title whose first 30 letters end on a space (found 1998-11-21: it was refused as not drawable)
- tests/editor/ownPieces.test.ts :: own pieces on this device > saves a piece, offers it as an approved piece open from level 1, and loads it again
- tests/editor/ownPieces.test.ts :: own pieces on this device > saving again keeps the id and raises the version; a new piece with the same title gets its own id
- tests/practice/click-speed.test.ts :: the click speed > the Wait mode start uses the offset, Tempo mode never starts it here
- tools/board/board.test.ts :: applyPicks > ft_0_11.AC3 approves a piece the maintainer picked on the board and keeps a "not yet" piece a draft with its note
- tools/generate/run.test.ts :: piece:generate --regenerate > refuses a piece a generator did not make, and one that does not exist
- tools/piece/check.test.ts :: checkPiece > checks the folder name against the id only for a saved piece
- tools/piece/check.test.ts :: checkPiece > keeps linter errors apart from the rest and marks the piece not ok
- tools/piece/check.test.ts :: checkPiece > names its files after the folder, or "scratch" when the text is not saved yet
- tools/piece/license.test.ts :: the licence rule for own pieces (NaN) > checkPiece takes the same rule as an option for text that is not in a folder
- tools/piece/lint.test.ts :: a chart that did not come from ABC (the seam for importers) > lints clean at the level it was written for, with no source positions at all
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > accidental: a sharp fails where accidentals are off and passes where they are on (the compiler cannot write one yet, so the chart is edited)
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > accidental: in G major a C sharp is out of the key and fails where accidentals are off
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > bar-length: a bar that is not filled exactly fails (the compiler never produces one, so the chart is edited)
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > clef: a bass-clef piece fails at a treble level and passes at a bass level
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC21 bar-length: a pick-up and a short last bar pass; a short bar anywhere else fails
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC25 after a pick-up a finding names the printed bar, in its text and its number
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC38 a dotted quarter and its eighth pass where the level has both, and fail with note-value before it
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC38 a dotted quarter rest passes where the level has dotted quarters, and a dotted sixteenth is refused
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC42 sixteenths and a dotted eighth with its sixteenth pass at level 5 and fail with note-value before it
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC51 a triplet length outside a triplet fails note-value at every level, and an eighth triplet needs eighths in the level
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC51 eighth and quarter triplets pass at a level with the tuplets switch, and fail with note-value at one without it
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC64 an ornament sign passes where the level switch is on (every level) and fails with ornament where a teacher turns it off; a grace group passes
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC72 levels 5 to 7 allow 2/2, 3/8, 6/8, 9/8 and 12/8, and a level without eighths does not
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC76 thirty-seconds, a dotted sixteenth and double dots pass at the top level and fail with note-value below it
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC78 a meter change inside a piece passes where the level allows both meters, and fails meter where it does not
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 1
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 2
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 3
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 4
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 5
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 6
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > a G-major piece (F sharp, a natural F) has no key or accidental error at level 7
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 1
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 2
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 3
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 4
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 5
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 6
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > core_09.AC9: accidentals and key signatures are always available > an F-major piece (B flat) has no key or accidental error at level 7
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > key: a key signature the level allows passes, and one it does not allow fails; a sharp that is in the key is not an accidental
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > leap
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > meter
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > note-value
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > phrase-length
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > piece-length
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > range
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > rest
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > rest-value
- tools/piece/lint.test.ts :: every hard rule has a failing and a passing piece > tie
- tools/piece/lint.test.ts :: messages say where and why > caps repeated reports of one rule and says how many were left out
- tools/piece/lint.test.ts :: messages say where and why > describes a leap with its interval, the notes, and what the level allows
- tools/piece/lint.test.ts :: messages say where and why > keeps hard errors and review warnings apart
- tools/piece/lint.test.ts :: messages say where and why > points at the note in the ABC file with line and column, and names bar and beat
- tools/piece/lint.test.ts :: styles come from the closed list in content/pieces/styles.json > a style the list does not have is an error that names the list
- tools/piece/lint.test.ts :: styles come from the closed list in content/pieces/styles.json > every style of the list passes, and more than one style is fine
- tools/piece/lint.test.ts :: warnings for a human to review > a bar repeated three or more times in a row
- tools/piece/lint.test.ts :: warnings for a human to review > a clean piece has none
- tools/piece/lint.test.ts :: warnings for a human to review > a committed piece with no style; an own piece in private/pieces needs none
- tools/piece/lint.test.ts :: warnings for a human to review > a licence that is not on the known list
- tools/piece/lint.test.ts :: warnings for a human to review > a part of a song may end open: no cadence is asked of a piece tagged song-part
- tools/piece/lint.test.ts :: warnings for a human to review > every note the same length
- tools/piece/lint.test.ts :: warnings for a human to review > mostly repeated bars
- tools/piece/lint.test.ts :: warnings for a human to review > no cadence on the tonic
- tools/piece/lint.test.ts :: warnings for a human to review > no phrases defined
- tools/piece/lint.test.ts :: warnings for a human to review > the tonic is the key's own: D in D minor, A in A minor
- tools/piece/previewApi.test.ts :: changePieceStatus > can send an approved piece back to draft
- tools/piece/previewApi.test.ts :: changePieceStatus > counts the warnings a human should have looked at
- tools/piece/previewApi.test.ts :: changePieceStatus > ft_0_11.AC4 approves a private piece without the level limits, the shared folder first
- tools/piece/previewApi.test.ts :: changePieceStatus > refuses to approve a piece with lint errors, and leaves the file alone
- tools/piece/previewApi.test.ts :: previewHandler over HTTP > changes a status on request from the page and answers with the result
- tools/piece/previewApi.test.ts :: previewHandler over HTTP > ft_0_11.AC4 writes the game's approval the same way, answering a refusal with 200 and its result
- tools/piece/previewApi.test.ts :: previewHandler over HTTP > refuses a request from another site: a wrong Origin, or a form post that is not JSON

## Merge candidates

None proposed: a test may make its only catch in an area without a result.

A set of 585 of the 1930 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 10364 |
| Run something no other test runs | 2714 |
| Exact twins (same lines and branches) | 1957 in 644 groups |
| A strict part of one other test | 4105 |
| Smallest set with the same coverage | 3281 |
| Run no measured code | 725 |
| Make no `expect` call | 33 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
