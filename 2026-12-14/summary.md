# Test audit 2026-12-14 (de75630)

## Mutation score by area

| Area | Caught | Change (points) | Killed | Survived | No test |
| --- | --- | --- | --- | --- | --- |
| tools-rest | 59.1% | new | 5631 | 2088 | 1807 |

## Survivors: changes no test noticed

Each is a missing check, or code that does nothing. Worst files first in details.json.

| File | Line | Change | To | Tests that ran it |
| --- | --- | --- | --- | --- |
| `tools/art/colourRuns.ts` | 36 | EqualityOperator | `s <= 0` | 34 |
| `tools/art/colourRuns.ts` | 37 | EqualityOperator | `c.chroma > GREY_CHROMA` | 34 |
| `tools/art/colourRuns.ts` | 38 | EqualityOperator | `chromatic.length <= 2` | 34 |
| `tools/art/colourRuns.ts` | 45 | EqualityOperator | `c.chroma >= labs[peak]!.chroma` | 34 |
| `tools/art/colourRuns.ts` | 51 | LogicalOperator | `grey && span <= 0` | 34 |
| `tools/art/colourRuns.ts` | 51 | ConditionalExpression | `false` | 27 |
| `tools/art/colourRuns.ts` | 51 | EqualityOperator | `span < 0` | 27 |
| `tools/art/diff.ts` | 37 | ArithmeticOperator | `y * p.width / 3` | 1 |
| `tools/art/diff.ts` | 37 | ArithmeticOperator | `y / p.width` | 1 |
| `tools/art/diff.ts` | 37 | ArithmeticOperator | `1 - p.width * 3` | 1 |
| `tools/art/diff.ts` | 37 | ArithmeticOperator | `y / (1 + p.width * 3)` | 1 |
| `tools/art/diff.ts` | 37 | ArithmeticOperator | `p.width / 3` | 1 |
| `tools/art/diff.ts` | 46 | StringLiteral | `""` | 0 |
| `tools/art/diff.ts` | 46 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 46 | MethodExpression | `SIGNATURE.every((b, i) => bytes[i] !== b)` | 1 |
| `tools/art/diff.ts` | 46 | ArrowFunction | `() => undefined` | 1 |
| `tools/art/diff.ts` | 46 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 57 | StringLiteral | `""` | 0 |
| `tools/art/diff.ts` | 57 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 57 | LogicalOperator | `(body[8] !== 8 \|\| body[9] !== 2) && body[12] !== 0` | 1 |
| `tools/art/diff.ts` | 57 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 57 | LogicalOperator | `body[8] !== 8 && body[9] !== 2` | 1 |
| `tools/art/diff.ts` | 57 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 57 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 57 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 58 | ConditionalExpression | `true` | 1 |
| `tools/art/diff.ts` | 62 | ArithmeticOperator | `width / height` | 1 |
| `tools/art/diff.ts` | 64 | ArithmeticOperator | `y / (1 + width * 3)` | 1 |
| `tools/art/diff.ts` | 64 | ArithmeticOperator | `1 - width * 3` | 1 |
| `tools/art/diff.ts` | 64 | ArithmeticOperator | `width / 3` | 1 |
| `tools/art/diff.ts` | 65 | StringLiteral | ```` | 0 |
| `tools/art/diff.ts` | 65 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 66 | ArithmeticOperator | `y * width / 3` | 1 |
| `tools/art/diff.ts` | 66 | ArithmeticOperator | `y / width` | 1 |
| `tools/art/diff.ts` | 73 | ConditionalExpression | `false` | 3 |
| `tools/art/diff.ts` | 74 | ArithmeticOperator | `after.width / after.height` | 1 |
| `tools/art/diff.ts` | 76 | UnaryOperator | `+1` | 3 |
| `tools/art/diff.ts` | 76 | UnaryOperator | `+1` | 3 |
| `tools/art/diff.ts` | 77 | EqualityOperator | `y <= after.height` | 3 |
| `tools/art/diff.ts` | 78 | EqualityOperator | `x <= after.width` | 3 |
| `tools/art/diff.ts` | 80 | LogicalOperator | `before.rgb[i] === after.rgb[i] && before.rgb[i + 1] === afte` | 3 |
| `tools/art/diff.ts` | 80 | ConditionalExpression | `true` | 3 |
| `tools/art/diff.ts` | 80 | LogicalOperator | `before.rgb[i] === after.rgb[i] \|\| before.rgb[i + 1] === af` | 3 |
| `tools/art/diff.ts` | 80 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 80 | ConditionalExpression | `true` | 3 |
| `tools/art/diff.ts` | 80 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 94 | ConditionalExpression | `false` | 3 |
| `tools/art/diff.ts` | 94 | EqualityOperator | `i >= width * height` | 3 |
| `tools/art/diff.ts` | 94 | ArithmeticOperator | `width / height` | 3 |
| `tools/art/diff.ts` | 94 | ArrayDeclaration | `[]` | 3 |
| `tools/art/diff.ts` | 94 | ArithmeticOperator | `i / 3` | 3 |
| `tools/art/diff.ts` | 100 | EqualityOperator | `sy <= box.h` | 3 |
| `tools/art/diff.ts` | 101 | EqualityOperator | `sx <= box.w` | 3 |
| `tools/art/diff.ts` | 103 | ConditionalExpression | `true` | 3 |
| `tools/art/diff.ts` | 103 | LogicalOperator | `fx < from.width \|\| fy < from.height` | 3 |
| `tools/art/diff.ts` | 103 | ConditionalExpression | `true` | 3 |
| `tools/art/diff.ts` | 103 | EqualityOperator | `fx <= from.width` | 3 |
| `tools/art/diff.ts` | 103 | EqualityOperator | `fy <= from.height` | 3 |
| `tools/art/diff.ts` | 103 | ConditionalExpression | `true` | 3 |
| `tools/art/diff.ts` | 105 | ArrayDeclaration | `[]` | 0 |
| `tools/art/diff.ts` | 107 | EqualityOperator | `dy <= zoom` | 3 |
| `tools/art/diff.ts` | 107 | EqualityOperator | `dx <= zoom` | 3 |
| `tools/art/diff.ts` | 126 | MethodExpression | `Math.min(before.width, after.width)` | 2 |
| `tools/art/diff.ts` | 126 | MethodExpression | `Math.min(before.height, after.height)` | 2 |
| `tools/art/diff.ts` | 127 | ArithmeticOperator | `720 * (rows.length * crop.h)` | 2 |
| `tools/art/diff.ts` | 127 | ArithmeticOperator | `rows.length / crop.h` | 2 |
| `tools/art/diff.ts` | 129 | EqualityOperator | `GAP + 3 * (tw + GAP) < MAX_WIDTH` | 2 |
| `tools/art/diff.ts` | 129 | ArithmeticOperator | `tw - GAP` | 2 |
| `tools/art/diff.ts` | 130 | ArithmeticOperator | `tw - GAP` | 1 |
| `tools/art/diff.ts` | 132 | MethodExpression | `Math.min(...tiles.map(t => t.w))` | 2 |
| `tools/art/diff.ts` | 135 | ArrayDeclaration | `[]` | 1 |
| `tools/art/diff.ts` | 135 | ArithmeticOperator | `t.th - GAP` | 1 |
| `tools/art/diff.ts` | 136 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 136 | ConditionalExpression | `false` | 2 |
| `tools/art/diff.ts` | 136 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 136 | LogicalOperator | `t.before.width === t.after.width \|\| t.before.height === t.` | 2 |
| `tools/art/diff.ts` | 136 | EqualityOperator | `t.before.width !== t.after.width` | 2 |
| `tools/art/diff.ts` | 136 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 136 | EqualityOperator | `t.before.height !== t.after.height` | 2 |
| `tools/art/diff.ts` | 140 | ArithmeticOperator | `fy * t.after.width - fx` | 2 |
| `tools/art/diff.ts` | 140 | ArithmeticOperator | `(fy * t.after.width + fx) / 3` | 2 |
| `tools/art/diff.ts` | 140 | ArithmeticOperator | `fy / t.after.width` | 2 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 141 | LogicalOperator | `(!same \|\| t.before.rgb[i] !== c[0] \|\| t.before.rgb[i + 1` | 2 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `false` | 2 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `false` | 2 |
| `tools/art/diff.ts` | 141 | LogicalOperator | `(!same \|\| t.before.rgb[i] !== c[0]) && t.before.rgb[i + 1]` | 2 |
| `tools/art/diff.ts` | 141 | BooleanLiteral | `same` | 2 |
| `tools/art/diff.ts` | 141 | LogicalOperator | `!same && t.before.rgb[i] !== c[0]` | 2 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 141 | EqualityOperator | `t.before.rgb[i + 1] === c[1]` | 1 |
| `tools/art/diff.ts` | 141 | ArithmeticOperator | `i - 1` | 1 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `false` | 1 |
| `tools/art/diff.ts` | 141 | EqualityOperator | `t.before.rgb[i + 2] === c[2]` | 1 |
| `tools/art/diff.ts` | 141 | ArithmeticOperator | `i - 2` | 1 |
| `tools/art/diff.ts` | 141 | ConditionalExpression | `false` | 2 |
| `tools/art/diff.ts` | 141 | EqualityOperator | `t.before.rgb[i] === c[0]` | 2 |
| `tools/art/diff.ts` | 142 | ConditionalExpression | `true` | 2 |
| `tools/art/diff.ts` | 143 | ArithmeticOperator | `(c[0] + c[1] + c[2]) / 3 / 0.35` | 1 |
| `tools/art/diff.ts` | 143 | ArithmeticOperator | `(c[0] + c[1] + c[2]) * 3` | 1 |
| ... and 3795 more | | | | |

## Tests that ran mutated code and caught nothing (2)

- tools/analysis/madePairSheet.test.ts :: the made-pair sheet (core_21.AC13) > core_21.AC13 holds every level asked with the pairs made of those asked, each with its sound, its checks and what it is made of
- tools/vite-pieces.test.ts :: the preview tool's requests on the preview server > are answered only for the end-to-end tests, so a student's own build (start:local) can never change a piece

## Merge candidates (86)

Every mutant each kills is killed by another test, and another test runs all its lines; none names a criterion. Merge into a table-driven test, or keep with a reason (docs/testing.md section 12).

- tests/content/pieceDifficulty.test.ts :: difficulty of the real pieces > orders Puuvaim's three phrases as their tug levels, and a one-hand tune below the two-hand pieces
- tests/content/pieceFeatures.test.ts :: features of the real pieces > finds the rests and the eighth notes that the pieces are about
- tests/content/pieceFeatures.test.ts :: features of the real pieces > knows the two-hand pieces from the one-hand ones
- tools/art/colourRuns.test.ts :: runStats > gives the hue turn per 10 L* with its sign: a red-brown run that warms to orange turns positive
- tools/art/colourRuns.test.ts :: runStats > leaves a near-black end out of the hue turn: its hue is noise
- tools/art/colourRuns.test.ts :: runStats > names where the most saturated colour sits, as a fraction of the run
- tools/art/colourRuns.test.ts :: runStats > turns negative when a blue run goes from violet to cyan
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > ash turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > bush turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > cloud turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > dry turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > earth turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > far turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > grass turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > sea turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > sky turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > smoke turns towards the light and keeps its highlight pale
- tools/art/paletteRules.test.ts :: Keri palette keeps the measured colour rules > stone turns towards the light and keeps its highlight pale
- tools/art/parchmentRules.test.ts :: the parchment keeps the rules of colour of a painted picture (d119) > names its runs, and they are sound
- tools/art/parchmentRules.test.ts :: the parchment keeps the rules of colour of a painted picture (d119) > the run of the desk has small steps, turns its hue towards the light and keeps a pale highlight
- tools/art/parchmentRules.test.ts :: the parchment keeps the rules of colour of a painted picture (d119) > the run of the skin has small steps, turns its hue towards the light and keeps a pale highlight
- tools/art/parchmentRules.test.ts :: the parchment keeps the rules of colour of a painted picture (d119) > under practice it is painted from its runs with no coarse dither
- tools/art/png.test.ts :: a painted picture as a PNG file, to look at outside the game (docs/art-direction.md) > shows each index in its palette colour; index 0 and an index the palette lacks show as the backdrop
- tools/art/png.test.ts :: a painted picture as a PNG file, to look at outside the game (docs/art-direction.md) > takes 16-bit indexes, for a sheet of more than 256 colours
- tools/art/sceneChecks.test.ts :: cloudFindings > does not place the head of a fat heap (under 3 times as long as high): its bulk sits near the middle
- tools/art/sceneChecks.test.ts :: cloudFindings > passes a cloud with a head inside the measured ranges
- tools/art/sceneChecks.test.ts :: runFindings > passes a long material run whose hue turns towards yellow as it lightens, saturated in the middle
- tools/board/board.test.ts :: boardPieces > plays both hands of a two-hand piece
- tools/board/humanBoard.test.ts :: the board of what waits on the maintainer > puts an item in the first group whose need it names, outside access before everything
- tools/ci/branchName.test.ts :: the name of a branch an agent makes (d042) > refuses a level that is not readable lowercase words in kebab-case, or a level too many
- tools/docs/blocks.test.ts :: expandBlocks > allows several blocks and blocks without arguments
- tools/docs/blocks.test.ts :: expandBlocks > is idempotent
- tools/docs/blocks.test.ts :: expandBlocks > replaces what is between the markers and keeps the rest
- tools/docs/completeness.test.ts :: completeness in the front matter > accepts an integer from 0 to 100
- tools/docs/completeness.test.ts :: rate and summarize > derives a split parent from its parts, weighted by their effort
- tools/docs/completeness.test.ts :: rate and summarize > is 0 for a parent without parts
- tools/docs/completeness.test.ts :: rate and summarize > summarizes each iteration, counting parts and not their parent
- tools/docs/completeness.test.ts :: rendering > puts the derived value of a parent and the human count in the table
- tools/docs/completeness.test.ts :: rendering > renders the summary with a bar
- tools/docs/completeness.test.ts :: the generated docs > keeps the hand-written text around the blocks
- tools/docs/completeness.test.ts :: weights and the mean > is the weighted mean, and 0 for nothing
- tools/docs/completeness.test.ts :: weights and the mean > knows parts and groups
- tools/docs/completeness.test.ts :: weights and the mean > weighs trivial 1, simple 2, medium 4, large 8, and a done feature like a simple one
- tools/docs/criteria.test.ts :: criteria > reads criteria from feature files, outside fences, with the human flag
- tools/docs/frontmatter.test.ts :: parseFrontMatter > reads JSON values and returns the body
- tools/docs/frontmatter.test.ts :: parseFrontMatter > rejects a value that is not JSON
- tools/docs/frontmatter.test.ts :: parseFrontMatter > reports a file without front matter as none
- tools/docs/generate.test.ts :: classify and readItem > knows the four kinds by folder and file name
- tools/docs/generate.test.ts :: classify and readItem > leaves index files and other docs alone
- tools/docs/generate.test.ts :: classify and readItem > reads a valid item
- tools/docs/generate.test.ts :: docs:include > takes the language from the second argument
- tools/docs/generate.test.ts :: rendering > escapes a backslash before a pipe so the pipe stays inside its cell
- tools/docs/generate.test.ts :: rendering > shows "none yet" while there are no playtests
- tools/docs/generate.test.ts :: rendering > writes the header, links to the file and escapes pipes
- tools/docs/ledgerChecks.test.ts :: lintLedgerChecks (d165) > refuses a note of how an entry used to read (d151)
- tools/docs/ledgerChecks.test.ts :: lintLedgerChecks (d165) > still needs a check on a rule that only talks about retiring things
- tools/docs/mergeDriver.test.ts :: the merge driver of generated docs blocks > puts back the bodies of our side by the block they belong to
- tools/docs/mergeDriver.test.ts :: the merge driver of generated docs blocks > still reports a conflict in the hand-written text
- tools/docs/misc.test.ts :: custom blocks > renders the level table from levels.json
- tools/docs/misc.test.ts :: scan > numbers lines of a file without front matter from 1
- tools/docs/misc.test.ts :: schema blocks > renders a zod object one field per line
- tools/docs/oldWords.test.ts :: the words of the old vision (d290) > leaves alone a word that only contains one, and HP or RPG in small letters
- tools/docs/privacy.test.ts :: an age (d165) > finds a person's age, not seven metres or seven letters
- tools/docs/privacy.test.ts :: long hostile lines (d165) > reads an unclosed quote full of backslashes and a long word in linear time
- tools/docs/privacy.test.ts :: time of day and dates (d165) > finds a clock time or am/pm in markdown, not inside a code span
- tools/docs/schemaVersions.test.ts :: docs:schema-versions > the real formats render from this repository, save data and chart first
- tools/e2e/areas.test.ts :: the e2e area table > names only spec files that exist, and unique area names
- tools/e2e/areas.test.ts :: the e2e area table > puts every spec file in exactly one area
- tools/e2e/runLog.test.ts :: run log > counts each area
- tools/home/protocol.test.ts :: the home protocol: Node (npm run start:local) > SEC-15 refused calls, pairings and the switch go into the security log, never a key
- tools/home/protocol.test.ts :: the home protocol: PowerShell (the Windows release) > SEC-15 refused calls, pairings and the switch go into the security log, never a key
- tools/home/rules.test.ts :: signed calls on the home port (SEC-07) > a call signed with the key passes once; the same nonce again does not
- tools/home/rules.test.ts :: the home port rules (ft_Y_17 Security) > keys are 32 hex digits, kept only as their SHA-256
- tools/home/securityLog.test.ts :: the home port's security log (SEC-15) > cuts a long or odd path to 200 printable characters
- tools/home/securityLog.test.ts :: the home port's security log (SEC-15) > lives beside the home file
- tools/home/securityLog.test.ts :: the home port's security log (SEC-15) > never stops the server: a log that cannot be written is skipped
- tools/piece/cliArgs.test.ts :: parseBuildArgs > reads the two folders
- tools/piece/license.test.ts :: the licence rule for own pieces (NaN) > knows a private pieces folder by its last two path segments, relative or absolute
- tools/piece/lint.test.ts :: levels.json > loads the provisional starter table without problems, in order
- tools/piece/lint.test.ts :: levels.json > switches all notation on at every level: chords, rests, ties, triplets, ornaments, two voices a hand and hands together
- tools/piece/previewApi.test.ts :: changePieceStatus > approves a clean draft and changes nothing else in the file
- tools/piece/previewApi.test.ts :: previewHandler over HTTP > changes a status on request from the page and answers with the result
- tools/piece/previewApi.test.ts :: the pieces folder is not created by asking > does not make folders for ids that do not exist
- tools/vite-pieces.test.ts :: a piece with an error > fails a production build, and only warns in the end-to-end tests' bundle as on the dev server
- tools/vite-pieces.test.ts :: the end-to-end tests' own pieces > come only into the tests' bundle, never into the game
- tools/vite-pieces.test.ts :: virtual:pieces > a build in mode development (the end-to-end tests' bundle) keeps the drafts, as the dev server does

A set of 294 of the 569 killing tests kills every killed mutant.

## Per-test coverage

| Measure | Tests |
| --- | --- |
| Tests recorded | 8820 |
| Run something no other test runs | 2319 |
| Exact twins (same lines and branches) | 1827 in 598 groups |
| A strict part of one other test | 3630 |
| Smallest set with the same coverage | 2803 |
| Run no measured code | 616 |
| Make no `expect` call | 26 |

Twins are often the same code with different data and answers: coverage alone never justifies a deletion.
