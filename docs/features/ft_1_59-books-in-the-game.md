---
id: "ft_1_59"
title: "The books in the game: the old teaching books as pieces, grades and phrases"
scope: "The public-domain teaching books of content/corpus (about 400 numbers of eleven books, their profiles from the difficulty evaluator) become part of the game: checked as the game plays them, graded by the accepted fit, offered to the student on a shelf with the next number at their levels marked, learned bar by bar, and read by the trainers, the characters and the teacher"
effort: "large"
<<<<<<< HEAD
status: "in progress: slice 1 built (the books checked as the game plays them); slice 2's fit passes the books (fitted on first halves, Beyer's floor waived) and its weights and cut-offs are in the game, the private collection's check still to run; slice 6's band of load built; slices 3 to 5 and 7 planned"
=======
status: "in progress: slice 1 built (the books checked as the game plays them); slice 2's fit passes the books (fitted on first halves, Beyer's floor waived), the private collection and the weights in the game still to come; slice 6's band of load built; slices 3 to 5 and 7 planned"
>>>>>>> origin/main
completeness: 18
depends_on: ["core_08", "core_21", "core_22", "ft_1_32", "ft_1_57"]
---
# ft_1_59: The books in the game

Index: [FEATURES.md](FEATURES.md). The corpus and its rules: [core_08](core_08-difficulty-estimator.md) rules 19 to 22. The evaluator's plan: [program-difficulty.md](../architect/program-difficulty.md).

AX-0: the books are a few hundred numbers of real music written by people who taught beginners, the largest store of reading the game has; today the student reads 35 pieces, only 7 of them at levels 1 to 4. Their grades order what the student meets next, so every number read is one the student can just play. AX-1: the number marked next is the hardest the student's levels allow, never an easier one.

## Where it stands

- The corpus is closed for now: Czerny Op. 599 and Gurlitt Op. 82 complete, Beyer Op. 101 74 of 109 (the rest held by the importer), the Handstücke as typed (15 of each book), seven later books as far as open files have them. More is imported only if a slice below runs short of easy numbers at some level (core_08 rule 22).
- The game reads only `content/pieces/` and a production build holds approved pieces only ([d262](../decisions/workflow.md#d262)); every corpus number is a draft.
- Slice 1 is built: `npm run books:check` writes the book index `content/corpus/books.index.json` (each number's verdict, the reasons, how it was fitted to the keys, its profile) and prints the per-book report (`npm run books:check -- --report` reads it from the index). Nearly every number plays; most refusals are fingers no hand can play, read from outside files that stacked a chord's fingers the other way.
- Slice 6's band is built ([core_21](core_21-templates.md) rule 25): the 2,908 phrases found in the numbers that play hold each made pair to the load of the books' phrases at its level and company where the tools make pairs (the made-pair sheet, the by-ear board, the auto-player's check; the game serves no made pair yet); the bank of found phrases for the characters waits on the maintainer's word.
<<<<<<< HEAD
- The evaluator gives every number a profile (demand on each ladder, load, points). Slice 2's acceptance is built (`npx tsx tools/analysis/fit-books-cli.ts --accept`): on the numbers the check plays, joining bars by their plain mean orders held-out books best (pooled 0.84, today's half way to the hardest bar 0.83, the hardest bar 0.82). Fitted on the first halves of the other books, the weights pass 4.4 on the first halves of Czerny Op. 599 (0.84 against today's 0.76) and Gurlitt Op. 82 (0.89 against 0.83), and Beyer Op. 101 (0.67 against today's 0.63, counting notes 0.73) passes against today's weights with its floor waived (`ACCEPT_WAIVED`, program-difficulty 4.4). The books too short to decide go both ways: Schumann, Czerny Op. 821 and Burgmüller rise, Lemoine (0.59 against 0.71), Duvernoy and Türk's second book fall. The fitted weights are in `DIFFICULTY_WEIGHTS`, multiplied by 1.23 so a score keeps its size, bars joined by their plain mean; the cut-offs are refitted so each keeps the share of content's pieces below it (all nine Beginner anchors stay in their bands; the Bach invention candidate falls from 61 to 43 points, below its one grader's 55 to 61), and the book index and the band of load are read again (409 numbers still play).
=======
- The evaluator gives every number a profile (demand on each ladder, load, points). Slice 2's acceptance is built (`npx tsx tools/analysis/fit-books-cli.ts --accept`): on the numbers the check plays, joining bars by their plain mean orders held-out books best (pooled 0.84, today's half way to the hardest bar 0.83, the hardest bar 0.82). Fitted on the first halves of the other books, the weights pass 4.4 on the first halves of Czerny Op. 599 (0.84 against today's 0.76) and Gurlitt Op. 82 (0.89 against 0.83), and Beyer Op. 101 (0.67 against today's 0.63, counting notes 0.73) passes against today's weights with its floor waived (`ACCEPT_WAIVED`, program-difficulty 4.4). The books too short to decide go both ways: Schumann, Czerny Op. 821 and Burgmüller rise, Lemoine (0.59 against 0.71), Duvernoy and Türk's second book fall.
>>>>>>> origin/main

## Slices

Each slice is one pull request and leaves the game working. Order is the order below; 4 waits on where the student meets them.

| Slice | What | The maintainer sees after it | Effort |
|---|---|---|---|
| 1 (built) | **Checked as the game plays them.** Every corpus number through the game's compiler and linter (no level limits), fitted to the keyboard's range where it enters the game (the corpus keeps the print's range), played through by the auto-player's check ([ft_1_57](ft_1_57-power-user-autoplay.md)) whole and hand by hand in Wait and Tempo mode, and profiled; a generated book index holds each number's profile and verdict | a one-page report: how many numbers of each book play and judge right, and why the others do not | medium |
| 2 (acceptance built; not accepted) | **The fit accepted** (program-difficulty slices 2.3 and 2.4): run on the closed corpus, the acceptance report, the weights as a content file, the cut-offs set on the anchors | every piece's stars as the fitted grade, and which books the fit learned | medium |
| 3 | **Books reach the build.** The build reads the corpus' approved numbers beside `content/pieces/`; the dev server and a power user see every number; each number that passes slice 1 approved by a reviewer agent reading its notes ([d262](../decisions/workflow.md#d262)) | the books on the dev server, the approved numbers in the build | medium |
| 4 | **The shelf.** The student meets the approved books (where: open); each number with its grade and the next number at the student's levels marked (rule 1); an unseen number opens in learning ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)), its first play counts as a first sight ([ft_1_49](ft_1_49-first-sight.md) slice 3), and it pays by its points | the student picks a book number and learns it bar by bar | large |
| 5 | **Learning sized by the books:** ft_1_32 slice 5 (step size from a difficulty budget) tuned on the books' hundreds of numbers, and slice 6 (Kiur's review) bringing learned book numbers back | steps that fit the student's level; old numbers coming back | medium |
| 6 (the band built) | **Found phrases** (program-difficulty slice 3.1, the bank): phrases cut from the books with their profiles; the band of load per level taken from them holds the made pairs ([core_21](core_21-templates.md)); characters ask found phrases where the student's own pieces hold too few (open) | the made-pair sheet with the band; characters' phrases from the books | large |
| 7 | **The teacher:** each book as a shipped plan in print order ([core_16](core_16-curriculum-plans.md)) a teacher can give; piece sets per player ([ft_Y_26](ft_Y_26-piece-sets-per-player.md)) draw from the books by points | a book given as a plan on the student's road | medium |

## Rules (planned)

1. **The next number** in a book is the first one in print order the student has not learned whose demand is at most one level above the student on one ladder and at or below elsewhere (`stretch`, core_22) and whose load is inside the band of their level. `AX-3 provisional:` one level on one ladder; TODO(R2) set it from the share right at first try (program-difficulty 4.8) once students play the books. Nothing locks: any number opens (d113).
2. **The corpus keeps the print.** What the game needs (the keyboard's range, a repeat played out) is made where a number enters the build, never written back into `content/corpus/`. A number outside the 61 keys moves whole by the fewest octaves that fit it; one no whole octave fits keeps its height and only its notes outside the keys move by octaves (`fitToKeyboard`, a grace or ornament note with its main note). `AX-3 provisional:` octaves before folding; TODO(R2) an 8va sign instead once the game draws one ([ft_Y_04](ft_Y_04-piece-import.md)).
3. **A number the check of slice 1 refuses** stays out of the game and in the report, with its reason; it is mended in the importer or by hand against the print (core_08 rule 22), never by editing the chart to pass.

## Acceptance

- **ft_1_59.AC1** (slice 1): a number that fits the 61 keys is left as it is; one that fits once moved moves whole by the fewest octaves; one no whole octave fits has only its notes outside the keys folded in by octaves.
- **ft_1_59.AC2** (slice 1): every corpus number is checked as the game plays it (fitted, written as ABC and compiled back, linted at the last level with the book's own fingers and no length or leap limit, played by the auto-player whole and each hand alone in Wait and Tempo mode with the likely ways of playing right and timing truth) and profiled; the book index holds a verdict for every number of the corpus, and the report gives per book how many play and why the others do not.
- **ft_1_59.AC3** (slice 1): a number a check refuses is refused with its reason (rule 3), never mended to pass.
- **ft_1_59.AC4** (slice 2): the fit is accepted only when, each book held out in turn, the weights fitted on the first halves of the others order the first half of every book long enough to tell (at least `ACCEPT_MIN_PAIRS` pairs, `AX-3 provisional:` 100) at 0.75 or more, 0.05 above counting notes and no lower than today's weights (program-difficulty 4.4); a book named in `ACCEPT_WAIVED` with its reason is held only to today's weights; otherwise today's weights stay and the books that failed are named.

Planned, tagged per slice as each is built: every number in the build plays right whole and hand by hand under the auto-player; the next number is never above the student by more than rule 1 allows; a production build holds only approved numbers.

## TODO

- An amount-of-music term, tried for Beyer (slice 2): the notes counted, their log, the log capped at 64 to 200 notes, the notes of the fuller and of the lighter hand, notes per bar and per beat, seconds and beats at the printed tempo, and the log of the notes scaled by how easy the bars are. Each enters the held-out fit at weight 0 or near it: on what the score already explains, the later numbers of Czerny Op. 599 and Gurlitt Op. 82 have fewer notes, as do Beyer's own short later numbers (Nos. 51, 53 and 54). Fitting on the first halves only, weighting the books equally, a smaller pull or starting the term at weight 1 lift Beyer's first half to 0.72 at most (today's 0.63, the note count 0.73, 4.4 asks 0.78). Fitted on Beyer's first half alone the same features reach 0.83, with the notes term near 1, the leaps near 0 and the hands in unison above the other hand movements: the books disagree, no feature is missing. No code kept; today's weights stay and the cut-offs (program-difficulty 2.4) wait.
<<<<<<< HEAD
- TODO(R2): the private collection's check of 4.4 (`bench-cli.ts --mikrokosmos`, on the maintainer's machine): no stretch worse than the weights before the fit; until it runs the scorers say `fitted: false`.
- TODO(R2): the tail above Beginner refitted on CIPI's Henle levels (core_08 rule 13, the maintainer's machine) with the new weights.
=======
>>>>>>> origin/main
- TODO(R2): Beyer's waiver (`ACCEPT_WAIVED`) is revisited when another first-year book long enough to decide joins the corpus: then the fit must meet the floor and the margin there.

- TODO(R2): the 14 numbers refused for fingers (slice 1 report): look whether the importer can read a chord's fingers stacked the other way (core_08 rule 22), with a regression test from the real file.

- TODO(R2): the maintainer chooses where the student meets the books (slice 4).
- TODO(R2): a piece reviewer agent for d262 (like `board-reviewer`, reading one piece's notes: fine, weak or refuse) before slice 3.
- TODO(R2): the maintainer's word on found phrases in the characters' exchanges (program-difficulty section 7 item 3) before slice 6.
- TODO(R2): with the corpus closed, the printed signs not shown yet (tenuto, hairpins, 8va lines, breath marks, cross-hand slurs; [ft_Y_04](ft_Y_04-piece-import.md)) are put to the maintainer with their tally.
