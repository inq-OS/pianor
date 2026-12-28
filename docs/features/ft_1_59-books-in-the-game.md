---
id: "ft_1_59"
title: "The books in the game: the old teaching books as pieces, grades and phrases"
scope: "The public-domain teaching books of content/corpus (about 400 numbers of eleven books, their profiles from the difficulty evaluator) become part of the game: checked as the game plays them, graded by the accepted fit, offered to the student on a shelf with the next number at their levels marked, learned bar by bar, and read by the trainers, the characters and the teacher"
effort: "large"
status: "in progress: slice 1 built (the books checked as the game plays them); slice 2's fit passes the books (Beyer's floor waived) and its weights and cut-offs are in the game, the private collection's check, fair to a better score only since core_08 rule 18, has to be run again (core_08 TODO); slice 3 half built (the build reads approved numbers, none is approved yet); slice 4 half built (the stack in the room, the title page, the open book and the move of Czerny's ten studies; the rest of rule 10 open); slice 6's band of load built; slices 5 and 7 planned; 22 studies approved into the student's book ahead of the shelf"
completeness: 40
depends_on: ["core_08", "core_21", "core_22", "ft_1_32", "ft_1_57"]
---
# ft_1_59: The books in the game

Index: [FEATURES.md](FEATURES.md). The corpus and its rules: [core_08](core_08-difficulty-estimator.md) rules 19 to 22. The evaluator's plan: [program-difficulty.md](../architect/program-difficulty.md).

AX-0: the books are a few hundred numbers of real music written by people who taught beginners, the largest store of reading the game has; without them the student reads 70 pieces, 13 of them at levels 1 to 4. Their grades order what the student meets next, so every number read is one the student can just play. AX-1: the number marked next is the hardest the student's levels allow, never an easier one.

## Where it stands

- The corpus is closed for now: Czerny Op. 599 and Gurlitt Op. 82 complete, Beyer Op. 101 74 of 109 (the rest held by the importer), the Handstücke as typed (15 of each book), seven later books as far as open files have them. More is imported only if a slice below runs short of easy numbers at some level (core_08 rule 22).
- **The build reads the approved numbers** beside `content/pieces/` (rule 7), as a list of their own (`bookNumbers` of `virtual:pieces`): found by their id and on their book's pages, never among the pieces. Every corpus number is still a draft: Czerny Op. 599 is being compared with its print first.
- **The trial book is Czerny Op. 599**, the one book that is whole. It opens from the stack in the room (`OriginalBookScene`): its title page with eleven chapters, then its numbers, five a page; chapters and remarks are in `content/books/czerny-op599.json`, the words in the string tables. Nos. 1 to 10 and 42 open today; the other numbers stand pale until they are approved.
- Slice 1 is built: `npm run books:check` writes the book index `content/corpus/books.index.json` (each number's verdict, the reasons, how it was fitted to the keys, its profile) and prints the per-book report (`npm run books:check -- --report` reads it from the index). Nearly every number plays; most refusals are fingers no hand can play, read from outside files that stacked a chord's fingers the other way.
- Slice 6's band is built ([core_21](core_21-templates.md) rule 25): the 2,908 phrases found in the numbers that play hold each made pair to the load of the books' phrases at its level and company where the tools make pairs (the made-pair sheet, the by-ear board, the auto-player's check; the game serves no made pair yet); the found phrases in the characters' exchanges come with their cast (TODO below).
- **22 studies are in the game**: Beyer Op. 101 Nos. 1 to 10 (Nos. 1 and 2 in two parts, one a meter) in the piece book and Czerny Op. 599 Nos. 1 to 10 in their own book on the shelf (rule 11), all in `content/pieces/`, each marked as an exercise (rules 4 and 5). Their stars run from 1.75 to 4.25 of the beginner's five (7 to 17 points of 100), beside the easy tunes of levels 4 to 6. Both prints are free: Peters 1895 (its editor died in 1934) and Schirmer 1893 (1914).
- The evaluator gives every number a profile (demand on each ladder, load, points). Slice 2's acceptance is built (`npx tsx tools/analysis/fit-books-cli.ts --accept`): on the numbers the check plays, joining bars by their plain mean orders held-out books best (pooled 0.85, half way to the hardest bar 0.85, the hardest bar 0.84). Fitted on the other books, the weights of core_08 rule 24 pass 4.4 on the first halves of Czerny Op. 599 (0.89, counting notes 0.68) and Gurlitt Op. 82 (0.88, counting notes 0.75), and Beyer Op. 101 (0.73, counting notes 0.73) passes against today's weights with its floor waived (`ACCEPT_WAIVED`, program-difficulty 4.4). They are in `DIFFICULTY_WEIGHTS` at the size that keeps the median piece's score, with the limits set on the anchors, and the book index and the band of load are read again (409 numbers still play).

## Slices

Each slice is one pull request and leaves the game working. Order is the order below.

| Slice | What | The maintainer sees after it | Effort |
|---|---|---|---|
| 1 (built) | **Checked as the game plays them.** Every corpus number through the game's compiler and linter (no level limits), fitted to the keyboard's range where it enters the game (the corpus keeps the print's range), played through by the auto-player's check ([ft_1_57](ft_1_57-power-user-autoplay.md)) whole and hand by hand in Wait and Tempo mode, and profiled; a generated book index holds each number's profile and verdict | a one-page report: how many numbers of each book play and judge right, and why the others do not | medium |
| 2 (built; the private check open) | **The fit accepted** (program-difficulty slices 2.3 and 2.4): run on the closed corpus, the acceptance report, the weights as a content file, the cut-offs set on the anchors | every piece's stars as the fitted grade, and which books the fit learned | medium |
| 3 (the build's part built) | **Books reach the build.** The build reads the corpus' approved numbers beside `content/pieces/` (built, rule 7); each number compared with its print and tagged so; each number that passes slice 1 approved by the `piece-reviewer` agent (`.claude/agents/piece-reviewer.md`) reading its notes ([d262](../decisions/workflow.md#d262)) | nothing yet: the numbers wait for their shelf | medium |
| 4 | **The shelf.** The student meets the books as the stack by the room's door (rules 8 to 10), never on a screen of play, so it clutters nothing; the studies move out of the piece book (rule 11, the steps below); the next number at the student's levels marked (rule 1); an unseen number opens in learning ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)), its first play counts as a first sight ([ft_1_49](ft_1_49-first-sight.md) slice 3), and it pays by its points | the student picks a book number and learns it bar by bar | large |
| 5 | **Learning sized by the books:** ft_1_32 slice 5 (step size from a difficulty budget) tuned on the books' hundreds of numbers | steps that fit the student's level | medium |
| 6 (the band built) | **Found phrases** (program-difficulty slice 3.1, the bank): phrases cut from the books with their profiles; the band of load per level taken from them holds the made pairs ([core_21](core_21-templates.md)); characters whom the old books suit (a historian, an archaeologist, a player of the classics) ask found phrases beside the made ones | the made-pair sheet with the band; characters' phrases from the books | large |
| 7 | **The teacher:** each book as a shipped plan in print order ([core_16](core_16-curriculum-plans.md)) a teacher can give; piece sets per player ([ft_Y_26](ft_Y_26-piece-sets-per-player.md)) draw from the books by points | a book given as a plan on the student's road | medium |

## Rules (planned)

1. **The next number** in a book is the first one in print order the student has not learned whose demand is at most one level above the student on one ladder and at or below elsewhere (`stretch`, core_22). `AX-3 provisional:` one level on one ladder; the load of the notes is not asked. Where every number left asks more, the first one not learned is marked, so a book always has a next one. Nothing locks: any number opens (d113).
2. **The corpus keeps the print.** What the game needs is made where a number enters the build (`gameNumber`, the same for the check of slice 1 and the build), never written back into `content/corpus/`. Its printed repeats get their signs back from the meta's `repeats` (`withPrintedRepeats`); where the signs stand inside a bar, which the game cannot write, the repeats are played out, and the number still scores as its print, every bar once. A number outside the 61 keys moves whole by the fewest octaves that fit it; one no whole octave fits keeps its height and only its notes outside the keys move by octaves (`fitToKeyboard`, a grace or ornament note with its main note). `AX-3 provisional:` octaves before folding; IDEA(Later): the notes moved by octaves printed where the book has them, under the octave sign the staff draws (core_09).
3. **A number the check of slice 1 refuses** stays out of the game and in the report, with its reason; it is mended in the importer or by hand against the print (core_08 rule 22), never by editing the chart to pass.
4. **A study is marked as one:** a piece with the style `exercise` carries a small dumbbell on its card in the piece book, and stands after the tunes at its place in the list.
5. **A study without a tune stays out of what needs a tune:** the rounds of transposing, endings and major and minor, the colour row, and a visitor's or carrier's wish for a piece the student learned. One the reviewer heard a tune in has a second style beside `exercise` (`classical`, `folk`) and is drawn like any tune: Beyer Nos. 1, 8, 9 and 10, Czerny Nos. 1, 4, 7 and 9.
6. **Level and place of a study:** `level` is the lowest one whose notes, length and page hold it (6 or 7: the hands lie an octave higher than the first levels' position), which says nothing about how hard it is; `unlockLevel` places it by its measured difficulty, 5 up to 12 points and 6 above.
7. **Which numbers the build takes:** those whose meta says `approved`, which asks for the tag `print-checked` (its notes, repeats and tempo compared with the print bar by bar), the check of slice 1 passed on the notes as they are now, and the `piece-reviewer`'s word. One the game cannot hold fails the build. A number is one piece with one id and one progress wherever it is reached from: one that `content/pieces/` holds already, under the book's id or a title of its own, comes from there, and its meta says which it is (`generator.params`: `book`, `number`, `part`). So Czerny Nos. 1 to 10 and 42 (Waltz in F) are the piece book's. The index keeps a hash of each number's notes, so a change after the check shows.
8. **Where the books are:** whole books stand in the room as the stack by the door. Good numbers of a book we hold only in part go to the piece book as pieces ([piece-book-1000.md](../architect/piece-book-1000.md)).
9. **The open book:** the title page has the chapters with their numbers and how many are learned; a page shows each number as its first bars, with its medal, and the next number marked. Each number has three dots, always shown, never behind a press and hold; they open the worksets 1, 2 and 3 and the details, as the three dots of the piece book's card do.
10. **The book's words:** a chapter's heading stands on the page. A remark on a number is a button where it can be done ("also a semitone higher" moves the number up), else an asterisk whose press shows one short line. A theory page is a link to our own lesson, the preface is one page at the front, and no words show while the student plays.
11. **The studies move out of the piece book** when their book opens on the shelf. Any number can be put into a workset, and stands in the piece book there.

## Moving the 22 studies

Built for Czerny's ten; Beyer's twelve wait for his book.

Nothing in a save moves. Learning, stars, XP, records, worksets, pins, plans and the teacher's pieces all name a piece by its id, and the ids stay; what changes is which list shows the piece. The parts of a song are kept the same way already: pieces of the catalogue that the book's lists leave out and a workset shows ([ft_1_36](ft_1_36-songs.md) rule 13, [ft_1_65](ft_1_65-book-worksets.md) rule 6). So no format changes and no migration is needed.

A piece learns its place in a book from its meta (`bookPlace`), the approved numbers join the catalogue, and a study whose book is on the shelf is shelved (`PieceCatalogue.numbers`); `all()` is every piece, the shelved ones last. What each reader of the catalogue then does:

| Where | A shelved number |
|---|---|
| Piece book: All, its orders, its filters | not listed |
| Piece book: worksets | listed as any piece; what a player had put in stays |
| Piece book: the teacher's bookmark | listed while the teacher has set it, so homework is found where it always was |
| A pinned one | keeps its pin and stands at the top of All until the player lets it go: the pin was the player's own word |
| The piece in hand, on the room's map | stays in hand and opens as before |
| Play next ([core_26](core_26-next-suggestion.md)) | of each book only its next number (rule 1) may be suggested; every number known still counts for where the student stands. So ninety new numbers cannot crowd the tunes out, and a book is met in its order. `AX-3 provisional:`, tried on the simulated students against today's choice before it lands |
| Tune trainers, colour row, wishes | as today (rule 5): one with a tune serves them, once learned where they ask that |
| Drawers of all pieces, the teacher's and the cast's pickers | after the pieces, a book's numbers together in print order; the drawers have some of each book's own |
| Turned off in the drawers of all pieces | its place on the page stays, pale, with the sign of a piece turned off |
| The guard that keeps one piece on (`bookPieces`) | does not count it, as it does not count a song's part, so the piece book never goes empty |
| Plans and the statistics | unchanged: they find a piece by its id |

**Beyer Nos. 1 to 10 stay in the piece book** until Beyer's own book opens: a study leaves only for a page it can be found on. With these ten we hold 84 of Beyer's 109 numbers, so his book opens either when the other 25 are in, or with their places left empty, which is the maintainer's choice once Czerny's book has been tried.

The switch is the list of books on the shelf (`ORIGINAL_BOOKS`): a book on it takes its studies out of the lists, a book off it gives them back.

## Acceptance

- **ft_1_59.AC1** (slice 1): a number that fits the 61 keys is left as it is; one that fits once moved moves whole by the fewest octaves; one no whole octave fits has only its notes outside the keys folded in by octaves.
- **ft_1_59.AC2** (slice 1): every corpus number is checked as the game plays it (fitted, written as ABC and compiled back, linted at the last level with the book's own fingers and no length or leap limit, played by the auto-player whole and each hand alone in Wait and Tempo mode with the likely ways of playing right and timing truth) and profiled; the book index holds a verdict for every number of the corpus, and the report gives per book how many play and why the others do not.
- **ft_1_59.AC3** (slice 1): a number a check refuses is refused with its reason (rule 3), never mended to pass.
- **ft_1_59.AC4** (slice 2): the fit is accepted only when, each book held out in turn, the weights fitted on the others order the first half of every book long enough to tell (at least `ACCEPT_MIN_PAIRS` pairs, `AX-3 provisional:` 100) at 0.75 or more, 0.05 above counting notes and not clearly worse than today's weights, luck aside (program-difficulty 4.4); a book named in `ACCEPT_WAIVED` with its reason is held only to today's weights; otherwise today's weights stay and the books that failed are named.
- **ft_1_59.AC5** A study stands in the student's book after the tunes at its place, a book's numbers in the order they count, its card carries the study's sign, and a press opens it.
- **ft_1_59.AC6** Only a study with a style beside `exercise` is drawn where a tune is needed.
- **ft_1_59.AC7** (slice 3) A number has its printed repeats in the game: signs at the bar lines, first and second endings too, played twice; a repeat from inside a bar is played out with every bar whole, and scores as its print; repeats that do not fit the number refuse it with the reason.
- **ft_1_59.AC8** (slice 3) The build gives the approved numbers beside the pieces and never among them, no draft, and none that `content/pieces/` holds under any id; an approved number the game cannot hold fails a production build; one not compared with its print, or changed since the check of the books, fails the tests.
- **ft_1_59.AC9** (slice 4) An old book's pages hold every number of the print once, in its order, five a page, each chapter from a new opening; a number the game has shows its first bars, its medal and its dots, one it has not stands pale and says so when pressed. A number cut in two stands once.
- **ft_1_59.AC10** (slice 4) The next number (rule 1) is marked on its page and in the chapters; the book opens at it once something is learned, at the title page before, and Enter turns to it, then opens it.
- **ft_1_59.AC11** (slice 4) A press on the stack in the room opens the book; a chapter leads to its numbers, a number not learned opens to be learned and a learned one to be played, and Back, the end of learning and the results lead to the page the number stands on. The arrows walk every press of a page, and of the open dots alone.
- **ft_1_59.AC12** (slice 4) A number's three dots open the details and the worksets 1, 2 and 3, and a workset with a number in it shows it in the piece book; a remark of the book shows in one line at a press on its asterisk (rule 10).
- **ft_1_59.AC13** (slice 4) A study of a book on the shelf leaves the piece book's list and stands on its book's page with the stars, learning, worksets, pin and teacher's date it had; the piece book shows it in its worksets, while pinned and while it is homework; every other reader of the pieces still finds it; of each book only the next number may be suggested. A piece out of a book that is no study stays in both.

## TODO

- An amount-of-music term, tried for Beyer (slice 2): the notes counted, their log, the log capped at 64 to 200 notes, the notes of the fuller and of the lighter hand, notes per bar and per beat, seconds and beats at the printed tempo, and the log of the notes scaled by how easy the bars are. Each enters the held-out fit at weight 0 or near it: on what the score already explains, the later numbers of Czerny Op. 599 and Gurlitt Op. 82 have fewer notes, as do Beyer's own short later numbers (Nos. 51, 53 and 54). Fitting on the first halves only, weighting the books equally, a smaller pull or starting the term at weight 1 lift Beyer's first half to 0.72 at most (today's 0.63, the note count 0.73, 4.4 asks 0.78). Fitted on Beyer's first half alone the same features reach 0.83, with the notes term near 1, the leaps near 0 and the hands in unison above the other hand movements: the books disagree, no feature is missing. No code kept; today's weights stay and the cut-offs (program-difficulty 2.4) wait.
- TODO(R2): the game plays a D.C. al Fine: a number whose meta has `fine` (Czerny Nos. 48, 53, 56 and 66) is played to its end, then from bar 1 to that bar without repeats.
- TODO(R2): Czerny No. 74 as printed: the first two grace notes of bar 7, and in bar 11 the sharp over the trill and two fingers.
- TODO(R2): Beyer's waiver (`ACCEPT_WAIVED`) is revisited when another first-year book long enough to decide joins the corpus: then the fit must meet the floor and the margin there.

- TODO(R2): the 14 numbers refused for fingers (slice 1 report): the importer now turns over a chord's fingers read from the wrong end (`src/core/import/chordFingers.ts`), which is all that is wrong in ten of them (Lemoine Nos. 12, 19, 22, 28, 34, 36, 39 and 49, Schumann Op. 68 Nos. 1 and 4). Read the open files again (`open-import-cli.ts`, on the computer that has them), then make the book index, the found loads and the tonal model anew in the same pull request, since ten more numbers move them. The other four (Lemoine Nos. 2, 35 and 42, Czerny Op. 821 No. 11) give two notes one finger or cross them: compare them with a print.

- TODO(R2): Beyer No. 2 (both parts) and Czerny Nos. 3 and 6 are written in C and come to rest on G, so the linter says they miss the tonic: read the print's key and tell a home from the written key (core_18) before any of them serves a tune trainer.
- TODO(painter, R2): the study's dumbbell on the card (`DUMBBELL` in `iconArt.ts`) is a plain sketch.
- TODO(painter, R2): the stack of books by the room's door (slice 4).
- TODO(R2): Beyer's 12 studies move when his own book opens (Moving the 22 studies).
- TODO(R2): the rest of rule 10 (slice 4): a remark that can be done (the number a semitone higher too) as a button that moves the number; the remarks on Czerny Nos. 74 and 80, which are small staves and are left out so far; the theory pages as links to our lessons; the preface.
- TODO(R3): found phrases in the exchanges (slice 6): the characters who ask them, such as a historian, an archaeologist or a player of the classics, proposed to the maintainer as a cast before any is built.
