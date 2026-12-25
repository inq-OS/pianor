---
id: "core_25"
title: "Judging music: facts, sourced rules and a tested reviewer"
scope: "Whether written music sounds good, judged by agents who hear nothing: the harmony of each bar and what each tune note does against it worked out by code; the places worth a second look with how often real music of the style has one; a page of sourced rules and a skill that judges by them; a hidden test of real music mixed with spoiled copies, which any judge must pass before it is used; later, ratings by a teacher or student that correct the limits"
effort: "done (preliminary)"
status: "all slices built: the facts and findings, the rates of the old books, the rules page and the judge-music skill, the hidden test, and the piece-reviewer agent judging by them, since they beat its old way on longer pieces and tie on short passages; the generator refuses a bar that leans on a clash with a held left hand (slice 6); an importer names the bars that are another bar but for one note (slice 7); jazz, blues and other styles are read by their own rules and by the chords written with the music (slice 8); a page plays 14 pieces to a person and takes marks the same score reads (slice 5); the limits stay as they are until a teacher has given marks"
completeness: 100
depends_on: ["core_18", "core_21", "ft_1_59"]
---
# core_25: Judging music

Index: [FEATURES.md](FEATURES.md). An agent reads notes and hears nothing, yet agents write, import and approve most of the music the student plays (d262). A wrong note in a piece teaches a wrong note, and a dull tune is not played again (AX-0, AX-2). This feature gives a judge what an ear would: facts worked out by code, rules with a source, and a test of the judge itself. The rules: [what-sounds-good.md](../knowledge/theory/what-sounds-good.md). What was searched, and why no ready skill or server was taken: [tools-tried.md](../knowledge/tools-tried.md) and the [research library](../knowledge/research-library.md), section 2.

## Rules

1. **What sounds** (`src/core/musicality/sounding.ts`): the played notes with ties joined, the tune (the top note of the melody's hand, of the other hand where that one rests), and the pulses of the meter. `src/core/musicality/index.ts` is the one door.
2. **The harmony of each pulse** (`harmony.ts`): the row of chords that explains best what sounds over the whole passage, nine kinds of chord on twelve roots; a change costs more off the first beat. A chord with nothing under the tune, or fewer than three different notes in all, is marked as guessed. A pick-up, or an upbeat inside a piece, is counted back from its bar line.
3. **What each tune note does** (`tune.ts`): it belongs to the chord, or it is named by how the tune comes to it and leaves it (passing, neighbour, held, leapt to, escape, repeated, hanging). That is what makes a rub sound meant or wrong.
4. **Findings** (`findings.ts`) are places worth a second look, never verdicts: a half step held against the other hand that nothing resolves, a hanging note, a note outside the key met once, a bar whose notes no chord explains, a chord that leads nowhere, a leap out and back, outer voices moving in the same fifths, a bar off the beat, one bar three times in a row, an end away from home; in a style with colours (rule 10), a long note that is neither the chord's nor a colour and that no step leaves. The limits are `AX-3 provisional:`.
5. **Rates beside findings** (`content/bank/musicality-rates.json`, written by `judge-board-cli.ts rates`): the share of real passages of a style that hold each finding. One under 5 in 100 is marked `RARE` and must be cleared by name. 56 in 100 real book passages have some finding, 1 to 3 in 100 a rub, a hanging or a foreign note. The books' rates count every passage of the corpus, for the books differ: those the limits were tuned on have about half the findings of the others. The rates of folk (37 passages), jazz tunes (174), jazz solos (367), blues (165), ragtime (193) and klezmer (378) came from collections that stay out of the repository, so only their counts are here. How a style's pieces end is counted on whole passages alone, and left out where there are under 20. Jazz, solos and blues were counted over their written chords, so their rates are not shown for a tune whose chords are guessed.
6. **The facts as text** (`factSheet.ts`, `music-facts-cli.ts`): bar by bar, so a judge never works out an interval or a chord. Models do that badly from ABC, and well from facts.
7. **A judge is tested before it is used** (`judge-board-cli.ts`, `judgeTest.ts`, `spoils.ts`): real passages or pieces from books nothing was tuned on, mixed with copies spoiled in one of 14 known ways and with harmless copies (another key, a passing note added). Each passage is real on one board and spoiled on its twin; five ways of spoiling are kept off the boards one tunes on. A reader marks at most 14 tunes and never sees the key. A new way of judging replaces the old one only when it wins here, and the test is run again when the model, its effort or the skill changes.

   | Read by Opus 5.6, medium | Spoiled caught | Good passed | Good refused |
   |---|---|---|---|
   | Two sets of 54 pieces of 14 to 25 bars (longer ones their first 16), notes alone | 14 and 17 of 24 | 26 and 25 of 30 | 1 and 1 |
   | the same, with facts and skill | **23 and 22 of 24** | 24 and 23 of 30 | 1 and 2 |
   | 82 passages of 4 to 12 bars: notes alone | 30 of 36 | 33 of 46 | 3 |
   | the same, with facts and skill | 26 of 36 | 38 of 46 | 2 |

   | 56 jazz and blues passages of 8 bars, chords named: notes alone | 15 of 25 | 29 of 31 | 0 |
   | the same, with the facts as they were before rule 10 | 14 of 25 | 27 of 31 | 1 |
   | the same, with facts and skill by rule 10 | 17 of 25 | 27 of 31 | 0 |
   | Two sets of jazz tunes, 58 of 24 bars, chords named: notes alone | 10 of 14 and 10 of 12 | 17 of 18 and 11 of 14 | 0 and 2 |
   | the same, with facts and skill by rule 10 | **13 of 14 and 10 of 12** | **18 of 18 and 13 of 14** | 0 and 0 |

   So the facts and the skill are for pieces; on short passages they only make a reader milder, and the board-reviewer keeps its own way. Splitting the boards helps both: 41 other tunes of the same kinds, read in one go, gave 21 and 19 of 36 caught. One reading each, so a difference of a few tunes means nothing; the one on pieces does (15 spoiled pieces only the new way caught, 1 only the old), at the price of four more good pieces of 60 marked weak or refused. The facts of the passages and of the first set were read before upbeats and held notes were put right, and all of them still called out the end of a piece that was cut. Both ways call the same few book pieces wrong, and at least one of those looks like a misread note in an unchecked score (the tags below). The findings alone, with no reader, caught 56 to 78 in 100 but called 25 to 56 in 100 good ones wrong, and in jazz they were of no use before rule 10. In jazz too the facts pay on whole tunes and not on short passages: over the two sets four wrong marks of 58 against ten, and the tunes with ties leave only five ways of spoiling them easily. No whole piece of blues, ragtime or klezmer was tried, nor any other style. A piece's facts cost its reader about 4,000 tokens more.
8. **People's ears come last and count most.** `judge-board-cli.ts make --page` writes a board as a page (`judgePage.ts`) that plays each piece, asks whether something in it is wrong and where, and tells nothing of what was done to it, in its data neither; the picks it copies are read by the same `score`. Up to a hundred marks correct how strict the limits and the pass mark are, a third held back to check; they cannot mend a judge that puts tunes in the wrong order. The first board waits for its marks, an agent's are ready beside it; changing the limits is done by hand once there are marks to change them by.
9. **Sound-based judging is left out:** no model that listens is shown to notice a wrong note in solo piano (research library, section 11).
10. **A style's own rules** (`styles.ts`, `--style`): the notes that may stay beside each kind of chord (its colours: in jazz ninths, thirteenths, a major chord's seventh, a minor one's fourth; a dominant's flat ninth and thirteenth where the key has them, and the seventh of a plain G in C, for lead sheets write it so), the notes beside the key's own (the blues' flat third, fifth and seventh, klezmer's raised ones), and an end on the fourth or fifth step of a minor signature where the style has it. A colour a half step or a ninth from a note held under it is still called a rub: it is the step after it that clears it. A style nobody counted is held against the rates of the nearest one, which the line names. Jazz, solos, blues, ragtime and klezmer are counted ([what-sounds-good.md](../knowledge/theory/what-sounds-good.md), rules 24 to 28); tango, dark jazz, manouche, bossa nova, choro, musette, chanson and flamenco rest on practice, `AX-3 provisional:`. A labajalg is read as an old book's tune.
    - **Chords written with the music stand over guessed ones** (`chords` in the meta file, or `--chords`): a bar for each whole bar, one meter, sixth chords too; a pick-up goes with the first chord, and a note that comes in early with the chord it sounds over longest; the last note is home where the chord it sounds over longest or the one it stops over is. Nothing is said of where a written chord goes, for a person chose it. A passing note is no word against a written chord. Text that does not fit the bars is left aside with a message.
    - With both, 75 in 100 real jazz tunes have nothing called out (20 without), blues 20 (0 without), and a planted clash, wrong sign or shifted left hand still adds a line in 85 to 100 of 100 jazz tunes. A solo keeps two or three lines, as solos lean on half steps; the reader clears them.
    - A note planted as a clash, a wrong sign, a wrong end or a drift is never one the style is at home with over the written chord, and written chords move with the notes. The jazz boards above were read before that held for drifts: some notes of their six drifts were no faults.

## Slices

| Slice | What | State |
|---|---|---|
| 1 | Facts, findings and rates in core (rules 1 to 6) | built |
| 2 | The rules page and the `judge-music` skill | built |
| 3 | The hidden test (rule 7) | built |
| 4 | The piece-reviewer judges by facts and skill; boards read in parts of 14 | built |
| 5 | A page for a person's marks, read by the same score (rule 8); the marks themselves, and what they change in the limits, wait on a teacher | built |
| 6 | Made phrases, in a character's voice too, refused for a bar that leans on a clash with a held left hand ([core_21](core_21-templates.md) rule 38). Rubs and hanging notes as such stay pointers: refusing them all showed no gain on 28 pairs; a foreign note was met in none of 1,925 made pairs | built |
| 7 | An importer's report names where a misread note is likeliest: not by the findings, which name 2 to 19 in 100 planted misreadings, but by the bars that are another bar but for one note, which name 41 to 45 ([ft_Y_04](ft_Y_04-piece-import.md)) | built |
| 8 | Jazz and other styles: a style's own rules, chord names given instead of guessed, rates from six collections, the hidden test on jazz (rule 10; for ft_1_58 and ft_1_94) | built |

## Acceptance criteria

- **core_25.AC1** The chord of each bar is named from both hands, broken chords too, and one guessed from the tune alone says so.
- **core_25.AC2** A tune note outside its chord is named by how the tune comes to it and leaves it.
- **core_25.AC3** Each kind of finding is found where it is planted; a rub resolved by step, a chromatic neighbour, a chord that falls a fifth and a plain tune are not called out.
- **core_25.AC4** Each finding says how many real passages of its style hold one, and a rare one is marked.
- **core_25.AC5** The facts name every tune note with its beat, degree, length and move, and what sounds under it, held notes and pick-ups too.
- **core_25.AC6** Passages of books nothing was tuned on seldom hold a rub, a hanging or a foreign note.
- **core_25.AC7** Every way of spoiling gives another valid passage of the same bars; a harmless copy keeps the tune.
- **core_25.AC8** No board shows a passage twice or tells what was done to it; it comes in parts of at most 14 tunes, and says so when too few passages can be spoiled.
- **core_25.AC9** The score counts good tunes passed and spoiled ones caught, and leaves out a tune nobody marked.
- **core_25.AC11** Chords written with the music stand over the notes from the first whole bar, sixth chords and early notes too, are never called out for where they go, and are left aside where they do not fit the bars.
- **core_25.AC12** In a style, its colours, its own notes and its ends are not called out, and a long note that is none of them and leaves by a leap is.
- **core_25.AC13** A note planted as a clash, a wrong sign, a wrong end or a drift is never one the style is at home with over the written chord, and written chords move with the notes.
- **core_25.AC14** A part of a board can be played on a page that takes a person's mark for each piece, tells nothing of what was done to it, and gives picks the score reads.
- **core_25.AC10** [human] A teacher's or a student's marks on one board beside the reviewer's.

## Tags

- NEEDS-HUMAN: a piano teacher marks the page "14 pieces by ear" (about 20 minutes; `judge-board-cli.ts make --seed teacher --long --page --count 13`, part `teacher-a1`) and sends the copied picks back; until then no person has checked a verdict. An agent then scores them beside its own marks and corrects the limits where the two differ.
- TODO(R2): compare with a print the corpus bars that differ from a like bar only by a sharp or flat, on the computer that has the prints: `czerny-op599-49` bars 2 and 6, `czerny-op840-05` 30 and 38, `duvernoy-op176-07` 20 and 24, `-13` 13 and 16, `-18` 22, 23 and 30, `gurlitt-op82-32` 14, `-47` 1, 2 and 6, `-49` 7 and 22, `-63` 13, `lemoine-op37-12` 6 and 22, `-16` 3 and 11, `-25` 34, `-26` 26 and 31, `-42` 38 and 39, `schumann-op68-14` 38, 43, 56 and 60. Also `lemoine-op37-33` bar 6 (an E held four beats against the E flat of the next chord, where the bars around hold two), `burgmuller-op100-07` bar 8 and `duvernoy-op176-16` bars 16 and 18, which both ways of judging refused.
- IDEA: the hidden test on whole pieces of the other styles, once there are enough with chord names: blues choruses, rags, and the tunes made for ft_1_94.
- IDEA: count what tango and bossa nova hold over their chords from the free sets in the research library (section 12), to replace practice in rule 10.
- IDEA: reviewers with no facts marked real one-hand book phrases below made ones of the same difficulty: are drills and accompaniment figures judged fairly?
- IDEA: the outside test marked by five folk music experts (60 made slängpolskor, research library section 2): does our judge put tunes in their order?
- IDEA: kern text beside ABC for the reader; one study found models read it better.
