# The piece book to 1000

The target the maintainer set: 1000 pieces in the game. This is the map of what to cover, where it comes from, what stands in the way and in which order. What is thin today by kind of music and difficulty: `npm run piece:coverage`.

AX-0: more real music the student can just play is more reading and playing; a number reached by padding is worth nothing, so the count is strict.

## What counts

`AX-3 provisional:` all of this section.

- **One piece of music counts once:** its easier version, its parts, its rounds and its arrangements for other hands are the same piece. A movement of a sonatina is a piece; a song learned in parts is one.
- **A study counts only when a reviewer hears a tune in it.** Pure drills stay on the shelf of books (ft_1_59) and are not counted.
- **A book number counts once,** whether it is reached from the piece book or from the shelf; it is the same piece with the same id and progress.
- Pieces in `private/`, the student's own and the parts of the band's tunes are not counted.

By this rule the 367 approved entries are **about 296 pieces**: 36 are parts of 4 songs, 19 are easier versions, 9 are the same tune or number again and 12 are drills.

## The areas

| Area | Now | Goal | To add | Where from |
|---|---|---|---|---|
| Known songs and folk tunes | 70 | 210 | 140 | the Nottingham database, the note examples in Wikipedia and old prints for the tune, our own left hand |
| Dances and marches | 19 | 80 | 61 | the same; Playford, O'Neill, Sousa's themes |
| Christmas and other holidays | 19 | 40 | 21 | tunes long free; PDMX has a clean file for most |
| Estonian, Nordic and Baltic | 4 | 40 | 36 | songs whose writers died over 70 years ago (Kunileid, Hermann, Härma, Läte), folk dances from old prints; the hardest to source |
| Famous themes made easy | 23 | 110 | 87 | opera, ballet and symphony themes, arranged by us |
| Classics as written | 37 | 140 | 103 | Mutopia first, then PDMX |
| Numbers of the old teaching books | 51 | 240 | 189 | `content/corpus`, already typed |
| Jazz, blues, ragtime, tango | 8 | 60 | 52 | songs free in the US and the EU (d365), Joplin's rags as written and made easier |
| Made for the game | 65 | 80 | 15 | only for a gap no real music fills |
| **All** | **296** | **1000** | **704** | |

The cut is by what a student looks for in a book, so that a missing area is seen by a student, not only by a table. Hands, meter and key are not areas: every batch fills them from the heatmap's thin cells. Real music goes first, because too many of our own tunes share one shape.

Difficulty, by the points behind the stars (not by `level`, which says which notes and page a piece needs). The drills are counted in the first column only.

| Points | Pieces now | Goal |
|---|---|---|
| under 10 | 79 | 200 |
| 10 to 19 | 110 | 330 |
| 20 to 29 | 83 | 280 |
| 30 and more | 32 | 190 |

Easy pieces are not few today; what is few is easy pieces that people know. The book numbers fill mostly the two upper rows, so the songs, dances and themes are written mostly under 20.

## The old teaching books

425 numbers are typed in `content/corpus`; 53 are in the piece book already, 372 wait, 15 of them refused by the check. A rule of thumb (one note length and one bar pattern nearly all through is a drill) splits the 372 into about 254 with a tune and 118 drills; only a reviewer's reading decides.

| Book | Waiting | Likely tunes | Likely drills |
|---|---|---|---|
| Gurlitt Op. 82 | 98 | 55 | 43 |
| Czerny Op. 599 | 89 | 70 | 19 |
| Beyer Op. 101 (before its last 25 numbers came in) | 73 | 48 | 25 |
| Lemoine Op. 37 | 35 | 24 | 11 |
| Türk, both parts | 22 | 17 | 5 |
| Czerny Op. 821 and 840 | 27 | 19 | 8 |
| Duvernoy Op. 176 | 16 | 9 | 7 |
| Schumann Op. 68 | 9 | 9 | 0 |
| Burgmüller Op. 100 | 3 | 3 | 0 |

**"Plays" does not mean "matches the print".** The check of ft_1_59 says a number can be played, not that its notes are right: a machine-read number of Czerny Op. 599 held a left-hand note the print does not have. Of the 372, 134 were read by machine (Czerny, Gurlitt, Beyer) and 92 come from open files nobody compared with a print (Lemoine, Duvernoy, Schumann, Burgmüller, Czerny Op. 821 and 840); 146 were typed by hand. Czerny Op. 599 has since been compared with its scan, all 100 numbers: 38 had a bar that is not as printed, typed numbers as often as the others (14 of 33, 24 of 67), and most of those bars came from the second edition itself ([tools-tried.md](../knowledge/tools-tried.md)). So a second edition is no substitute for the scan where the book is to be shown as printed, and typed numbers need the comparison too. Gurlitt Op. 82 has been compared as well: six numbers, all typed, had a bar that is not as printed. So have the 75 pieces of Beyer Op. 101: no wrong note, but four first endings and three ties were missing. Of the 18 open files of Burgmüller Op. 100, ten had notes that are not as printed and three did not have the print's bars; of the 30 typed pieces of Türk, eight had a mistake; of Duvernoy's 16 open files, 14 had. Every number not tagged `print-checked` is compared bar by bar with its print, or with a second independent file where no scan is at hand, before its reviewer reads it.

Czerny Op. 599 and Gurlitt Op. 82 come in with the shelf (ft_1_59), the others with the piece book. The rest of Türk (about 90 numbers) exists only as scans; importing scans stays shelved, and the target does not need it.

## The next books, ranked

Books of short real pieces come before books of exercises. All are free in the EU and the US by their year and author; the edition a scan shows is checked again when it is taken. "In the Internet Archive" means a scan was found there and reads well.

| Rank | Book | Why | Source |
|---|---|---|---|
| 1 | Kuhlau, twelve sonatinas Op. 20, 55 and 59 | the next step after Clementi Op. 36 | Schirmer 1893, in the Internet Archive; being typed, Op. 55 first |
| 2 | Gretchaninov, Children's Book Op. 98 (15 pieces) | short, easy, free in the EU from 2027 | no scan in the Internet Archive; one is wanted (IMSLP) |
| 3 | Maykapar, Biryulki Op. 28 (26 pieces) | short pictures at the same level as Tchaikovsky Op. 39 | no scan in the Internet Archive; one is wanted (IMSLP) |
| 4 | Gurlitt Op. 107, Buds and Blossoms (12 pieces) | follows Op. 101 | in the Internet Archive, too coarse (91 dots an inch): a better scan is wanted |
| 5 | Gurlitt Op. 117 and Op. 140 | the easiest little pieces of Gurlitt | not in the Internet Archive whole; scans are wanted (IMSLP) |
| 6 | Diabelli Op. 151 and 168, Beethoven's two easy sonatinas | beside Clementi and Kuhlau | Sonatina Album, Schirmer 1893, in the Internet Archive |
| 7 | Bach, 23 easy pieces, ed. Mugellini | little preludes and dances | in the Internet Archive; its ornaments are written out above the staff, so typing is slow |
| 8 | Schytte Op. 108, Reinecke Op. 206, Kunz Op. 14 (canons) | easy reading; more exercise than piece | Reinecke is not in the Internet Archive; the others not looked up yet |

## The free collections, tried

- **PDMX** (254,077 scores): 36,933 are piano files of 8 to 200 bars, each music once, with no conflict of licence. Of a random 6,751, 42% are for two hands, and half of those go through the importer today. So thousands could be taken, but few should be: about half are hymns nobody here knows, and the free mark is often wrong (film songs marked CC0). Use: search it by title for a tune whose rights we looked up ourselves, never take it in bulk.
- **Mutopia:** 264 pieces for piano alone are marked public domain. Most of the easy ones are in the book already; what is left is mostly Beethoven, Chopin, Schubert, Joplin and other harder music.
- **OpenScore Lieder** (over 1,300 songs, CC0): a source of tunes with a real accompaniment; not tried.
- **Wikipedia's note examples:** about 700 English articles hold one (search `insource:"score sound" song`), many of them folk songs, nursery rhymes, carols and marches; read as text (`action=raw`), one page in four seconds. The tune is taken, its rights looked up by name, the left hand is ours.
- Collections marked non-commercial or share-alike stay out.

## What to build first

1. TODO(R2): **the refused book numbers read again:** the mend for ten of the 15 is built, only the reading is left (ft_1_59's TODO).
2. TODO(R2): **the piece tests run on what a pull request changed,** the whole book nightly: `tests/content/pieces.test.ts` takes 47 s today, about 2.5 minutes at 1000; compiling the pieces takes 17 s, then 55 s.
3. TODO(R2): **finding a piece** in a book three times as long: a search by title and a "well known" mark beside the style and composer filters. It touches the screen the cards' redesign is changing, so it is built after that is merged.

The importer needs nothing before the start. Of the 1,412 two-hand files it refused in the sample, about 1,050 split one bar in two (3/4 and 1/4, each with its own time signature), but nearly all of those are hymns (1,095 of the 1,131 refused for a time signature name no composer, and a search by title finds "classics" among them only because hymn titles hold the same words); hardly one is a piece the book wants, so joining such bars is not built.

Not in the way either: a *Fine* or jump inside a bar (core_09.AC92; no file of the sample was refused for it), a third voice in one hand (about 100 files of the sample, mostly hymns), and the piece maker, which bundled pieces do not pass through. The game's start does not grow with the book either: whether the staff can draw a piece is asked when the game is built (ft_0_11.AC5). Compressed, the pieces weigh 0.5 MB, then 1.6 MB.

## Order

1. Known songs, holidays and dances under 20 points: what a new student looks for first.
2. Build 1.
3. The Czerny trial of the shelf, then the other book numbers with a tune, 14 to a reviewer.
4. Famous themes and classics as written.
5. Estonian and Nordic songs, and jazz, as sources are found.

**Cost:** a batch is about 14 pieces with two readings by a reviewer agent. Six batches, 90 pieces, were once made in one day by one thread. The 704 are about 50 batches; the book numbers need no typing, but 283 of the 372 (all but Czerny Op. 599) still need the comparison with the print first, so they are not assumed to go faster. The two readings of a batch of known songs cost the reviewers about 200,000 tokens; choosing, writing and mending is not measured.

**Quality at this pace:** at most 14 pieces to a reader, a fresh reader for every mended piece, every classic compared with a second source, the rights of every tune looked up by name (writer, year, arranger), and at most one tune in ten our own.
