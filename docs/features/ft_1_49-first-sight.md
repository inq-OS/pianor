---
id: "ft_1_49"
title: "First sight: reading new music without stopping"
scope: "A trainer of sight-reading: a short passage the student has never seen, composed on the spot from the level table and a chosen focus (intervals, rhythm cells, a key, both staves), looked at as long as wanted, then played once in Tempo mode on the strict clock, which never waits and never stops; a cover over the beat or bar being played trains reading ahead; true numbers after each passage (notes right on time, pulse kept, recovery after a mistake, the shape read right); only the first sight counts for evidence and XP; a staircase raises the next passage's difficulty"
effort: "large"
status: "in progress: slices 1 and 2 built (the passages from the phrase generator of core_21 in every focus and a piece's own; the measures, the staircase and the XP; the screen with the cover, the numbers, the per-player log and the baseline set, reached from the stand); slices 3 and 4 next"
completeness: 60
depends_on: ["core_01", "core_21", "ft_0_15", "core_14"]
---
# ft_1_49: First sight

Release R2 (slices 1 and 2), R3 (slices 3 and 4). Index: [FEATURES.md](FEATURES.md). The `Q3 Sight-reading` topic of the [learning catalog](../theory/learning-catalog.md); the reading strand of the [base curriculum](../architect/base-curriculum.md) section 4.

Learning a piece bar by bar ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)) and Wait mode ([ft_0_08](ft_0_08-judge-and-wait-mode.md)) take a piece in without rehearsing a mistake: the music waits, and a learning run ends at the first wrong key. They stay as they are. A reader also needs the opposite skill: to keep going through music never seen, by reading ahead and recognising shapes (steps, skips, chords, rhythm cells) rather than naming every note. This feature trains that skill in the one place where the music never waits. It is a supporting tool ([d335](../decisions/game.md#d335)): the game's goal is playing and getting better, and reading at sight serves it by making each new piece, a school piece above all, quicker to take in and less of a chore.

AX-0: the student reads more new music, and reads it ahead of the hands. AX-1: a passage pays only once, at first sight, and the staircase makes the next one harder; a weak passage loses nothing. AX-2.1: the numbers after a passage are measured facts, never a grade or a word of praise.

## Rules

1. **New music every time.** A passage is composed on the spot by the phrase generator ([core_21](core_21-templates.md)): a question and an answer on the books' rhythm cells, figures and cadences, ending at home, checked as every made pair is. Its frame is a row of the level table (`content/curriculum/levels.json`: hands, clefs, range, note values, meters, leaps) and the focus of rule 6, said to the generator as levels of the concept ladders with one of them asked for. A passage is an exercise, like the note trainer's notes: never saved as a piece, never in the book, never approved one by one. Its seed is kept with its result, so the teacher can replay the very passage. `AX-3 provisional:` composed passages rather than a fixed approved bank, because sight-reading needs more fresh music than any approval queue can give (AX-0).
2. **Short.** 4 bars by default, 8 by the player's setting: two phrases of two bars or of four, the lengths the phrase generator writes.
3. **Look, then play.** The whole passage is on the staff, all its lines in view whatever number of lines the player likes for pieces. The student looks as long as they like (no countdown, [program-curriculum](../architect/program-curriculum.md) choice 6); the first key starts the one-bar count-in ([core_01](core_01-tempo-mode.md) rule 8).
4. **The music never waits.** Tempo mode on the strict clock (core_01 rules 3 and 20): a wrong key is a wrong note and time goes on, a step not played in its window is missed, and nothing restarts or stops. Wait mode, the following clock and the auto reset are off here. The click is on by default.
5. **The cover: reading ahead.** A setting with three pictures: no cover, the beat, the bar. With the beat or the bar chosen, a card in the sheet's colour slides over the notes at the playhead and behind it, so the notes being played are already hidden and the student must have read them before. The notes ahead are never covered (the staff stays the main view). `AX-3 provisional:` off by default; the staircase (rule 10) does not switch it on.
6. **A focus** (pictures, no words, d312): any; **the piece being learned** (the key, meter, range, note values and rhythm cells of the student's current piece, never its bars, as a warm-up before its learning runs; a piece all on one staff is read on that staff, and where nothing can be made like the piece the passage is any music in its key at the student's own level; `AX-3 provisional:` the default focus while a piece is being learned); **intervals** (steps, skips or leaps up to a chosen widest interval, both directions; the first note of each phrase may be lit, so the rest is read by its distance); **rhythm cells** (a passage keeps to a few of the books' bars of the level's note values, so the student starts to know them at a glance); **a key** (any of the 15 key signatures, with a setting for chromatic neighbour notes); **both staves** (hands in turn, then together). The focus picks the generator's options; nothing is locked at any level ([d305](../decisions/game.md#d305)).
7. **What is measured** from the judge's events (true numbers, no grade):
   - **right on time:** the notes right at the first try inside the on-time window, of all notes;
   - **pulse kept:** of the beats that start a note, the share where a key of that beat was pressed in its window, right or wrong (the student played on rather than stopping);
   - **recovery:** after a wrong or missed step, the share where the next step was played right in its window;
   - **shape read:** of the wrong keys, the share whose direction and distance from the previous note were right within a step (the interval was read, the landing missed);
   - **per bar:** each bar's right-on-time share, for the strip of rule 8.
8. **After the passage** the staff keeps its timing colours (core_01 rule 6), and beside it stand symbols with numbers: a note with "14/16", a pulse symbol with a percentage, a recovery arrow with "3/4", and a strip of the bars tinted by their share. No character speaks (d312). Two pictures: a new passage (also any key) and the same passage again.
9. **Only the first sight counts.** A passage's first play writes the evidence and pays the XP. The same passage again is practice: measured and shown, never counted for rule 11 or rule 12. A piece of the book counts as a first sight once, on the first play of it ever (slice 3).
10. **The staircase** (AX-1). After each counted passage, when 3 of the latest 5 at this frame had at least 90 % right on time and 95 % pulse kept (the calibration line), the next passage is one step harder: the tempo by 5, then 8 bars for 4, then the next level's frame at 4 bars; when 3 of the latest 5 were under 60 % right on time, one step easier. The student or the teacher may set any frame and tempo at any time. `AX-3 provisional:` the shares and the order of steps, in a content table.
11. **Evidence** ([core_14](core_14-knowledge-and-evidence.md) rule 2): each counted passage writes one record to `Q3` and to the topics of its focus (an interval of area F, a rhythm topic, the key's topic), with its notes, the right-on-time notes, the pulse and the recovery. The skill chart ([ft_1_47](ft_1_47-skill-chart.md)) gains a **sight-reading** axis by content only (program-curriculum choice 7): the median right-on-time share of the latest 20 counted passages, scaled by the level of their frame. Until core_14 is built the results are kept in an optional per-player log (`sight`, the latest 200, d069.3, no version step).
12. **XP** (see [ft_0_10](ft_0_10-progression.md), reward signals): a counted passage pays the player XP by its frame's level times right on time times pulse kept, at least 1. **Gain:** when the median of the latest 10 counted passages at a level is above the best such median before, a bonus once per new best (improvement in reading unfamiliar music, from evidence, AX-2.2). **Days:** the first 5 counted passages of a day pay in full, later ones half (consistency across days counts more than one long sitting; AX-1, nothing taken away). `AX-3 provisional:` the numbers, in `content/curriculum/progression.json`.
13. **Where.** The trainer panel of the stand in the room gets a new picture, an eye over a staff (`AX-3 provisional`). The teacher can assign a focus and a number of passages a day through the curriculum plan ([core_16](core_16-curriculum-plans.md)).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Core, test first: the generators in `src/core` with the focus options, which they lack today ([au06](../authoring/au06-generators.md): key of C only, one hand at a time, no rhythm cells): every key signature, both hands together, rhythm cells; the measures of rule 7 from judge events; the staircase; the XP of rule 12 | medium |
| 2 | The screen: a passage per round on the practice screen's staff in Tempo mode on the strict clock, the cover, the numbers and strip after it, the two pictures; the stand's picture | medium |
| 3 | The `sight` log in the save, a book piece's first play as a first sight, the skill chart's axis | medium |
| 4 | The teacher: a focus and a count assigned in a plan, a passage replayed by its seed on the teacher's screen | simple |

## Acceptance criteria

- **ft_1_49.AC1** The same seed, frame and focus give the same passage; every passage passes `piece:lint` with no error and holds only the notes, steps and note values of its frame and focus (an interval focus one hand's line with no step wider, a key with chromatic neighbours at least one, in all 15 keys); no passage repeats eight notes of a hand-written piece.
- **ft_1_49.AC2** A passage plays in Tempo mode on the strict clock: a wrong key never stops or restarts it, an unplayed step is missed, and the passage ends at its last bar whatever was played.
- **ft_1_49.AC3** With the cover on the beat or the bar, the notes at and behind the playhead are hidden and the notes ahead are not.
- **ft_1_49.AC4** The measures of rule 7 are pure functions of the judge's events, with tests for a clean run, a stop of two beats, a wrong note followed by a right one, and a wrong key a step off in the right direction.
- **ft_1_49.AC5** Only the first play of a passage writes evidence and pays XP; the same passage again is shown but not counted.
- **ft_1_49.AC6** The staircase steps up after 3 of the latest 5 passages at the line, down after 3 of 5 under 60 %, and never locks a frame the student chooses.
- **ft_1_49.AC7** XP: a counted passage pays at least 1, the gain bonus is paid once per new best median, passages past the fifth of a day pay half, and no XP is ever taken away.
- **ft_1_49.AC8** After a passage, only symbols and numbers stand by the staff; no sentence is shown while the student plays (d312).
- **ft_1_49.AC9** A counted passage writes one evidence record to `Q3` and to its focus topics (with core_14), and the skill chart shows a sight-reading axis from content alone.

## Where it is built

- `src/core/sight/`: `passage.ts` composes a passage from a seed, a frame and a focus (`composePassage`, `passageLevel`, `pieceTraits` for passages like a piece): each try trims the reading ladders to the staff the row reads (`sightLadders`), picks what is asked, one place for the tune, a few rhythm cells, one form and two cadences, and draws one pair of `poolFor`; after 30 tries it asks less of a piece, after 60 any music of the row in the same key, so a passage always comes. `src/game/generatorContent.ts` gives it the generator's content; `measures.ts` the measures of rule 7; `staircase.ts` rule 10; `xp.ts` rule 12; `log.ts` the per-player log of rule 11 and the baseline set; `rules.ts` reads `content/trainer/sight.json` (the frame to start at, the limits, the staircase's lines, the baseline). The XP numbers are `sight` in `content/curriculum/progression.json`.
- `src/core/sight/round.ts`: a passage played, counted on its first play only (its record, the staircase's next frame, the XP, a baseline set closed), the frame the student sets, the piece being learned for the default focus, and the strip's marks. `src/core/layout/sightCover.ts` the cover's spans over the staff, which `StaffView.cover` lays as the sheet itself.
- `src/game/FirstSightScene.ts`: the screen on the stand (picture `eyeOverStaff`, symbols in `ui/pixel/sightArt.ts`). The strip: the focus (any music, like my piece, intervals up to 2 to 8, rhythm patterns, one key from the circle of fifths with a switch for chromatic neighbours, both hands), the cover, the level, bars and tempo of the frame, the click, the baseline set, the same passage again and a new passage (also any key after a passage). The log is the optional `sight` of the profile (d069).
- The baseline set: ten counted passages at the frame it starts at, any music, no cover; its medians go to the log's `baselines`, and the ruler on the strip is lit again 28 days after the latest.
- A key passage at a low level keeps the level's range: the hand's place takes the key's alterations (C D E F# G in G major at level 1), and reaches down to the key's home note and to a note the signature alters where it holds none.

## TODO

- TODO(painter, R2): the stand's eye picture, the cover card, the focus pictures and the pulse and recovery symbols.
- TODO(R3): slices 3 (a book piece's first play as a first sight, the skill chart's axis; the log is in the save already) and 4.
- TODO(R2): a side measure, never the game's goal (d335): once slice 2 is built, the student's first playtest of it records a baseline (10 counted passages at the student's level, no cover), asked again after four weeks of ordinary use; with it, whether new pieces are learned in fewer runs (ft_1_32's records). Notes stay in the gitignored playtest notes (d165); only a rule comes into the repo.
- TODO(R3): of 5,000 passages in every key, focus and level half took under 0.05 s to compose on the build machine, one in a hundred over 0.7 s, the slowest (level 7, 8 bars, chromatic neighbours) 2.7 s, on the page itself: where a slow laptop shows it, compose in the workbench's worker (ft_1_69) or ahead, while the numbers of the last passage are read.
- TODO(R3): set the staircase and XP numbers of rules 10 and 12 from two weeks of the student's passages; a passage of 8 bars pays as one of 4 today, though it is twice the reading.
- IDEA(R4): a character on Keri who brings new music on every visit and plays a tug at first sight; KERI-TODO: who and where is the maintainer's to tell.
