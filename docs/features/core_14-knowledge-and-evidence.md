---
id: "core_14"
title: "Knowledge and evidence: what the student knows, topic by topic"
scope: "Pure core: the topics of the learning catalog and the teacher's own topics as a graph with needs and encompassing links; evidence from every piece bar, trainer answer, lesson step, recall answer, test and teacher mark tied to its topics, with first-try share and answer time; a mastery ladder per topic that is never lowered; the skill axes as aggregates; a per-player knowledge document"
effort: "large"
status: "slices 1 to 4 built in the core: the topic graph, the knowledge document, evidence from lessons, the trainers and piece plays (the topics of a piece's bars, the first play kept while retained marked), wrong keys per bar by reason, the mastery ladder and the skill axes kept never lower, both reading the newest answers (measured on simulated learners, no real play yet), a test's sitting and a teacher's mark as evidence; the road's test screen and the teacher's Marks page"
completeness: 88
depends_on: ["core_10", "core_11", "core_12", "ft_1_39"]
---
# core_14: Knowledge and evidence

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d325](../decisions/game.md#d325)). Index: [FEATURES.md](FEATURES.md). Lessons and trainers (slice 1) and piece plays (slice 2) write evidence per topic into the knowledge document, which keeps each topic's rung and each axis's best value (slice 3); the practice log keeps a piece's bars. This feature gives every measured thing a topic, so the plan, the recall schedule, the reports and the skill chart read one source.

AX-0: a topic counts only by what was read and played. AX-1: the ladder rises by clean first tries and is never lowered. AX-2.2: every number shown comes from evidence.

## Rules

1. **Topics.** A topic is a catalog id ([learning-catalog.md](../knowledge/theory/learning-catalog.md)) or a teacher's own topic (`t-<slug>`, in the studio document, core_17). Topics are joined by `needs` (from the lessons and plans, no loops) and by `encompasses` with a weight (practising a seventh chord exercises the triad under it, 0.5).
2. **Evidence.** Each source writes one record per finished unit, with its topics, the items asked, the first tries and, where measured, the median answer time:
   - a piece: per whole play or section, its topics from the piece analysis (core_05, core_08) of the bars played, found once per piece version;
   - a trainer (note names, ear, scales and chords, circle of fifths): per round, the topic of its setting;
   - a lesson: per step with a play, the lesson's topic; the check gives the medal;
   - recall (core_15), a link's test (core_16), and a teacher's mark 1 to 4 for what the game cannot hear (touch, posture, expression).
3. **Mastery ladder** per topic: `new`, `seen` (a lesson shown or a first item answered), `practised` (a lesson medal, or 20 first-try answers at 85 percent among the newest 80), `proficient` (three recall reviews passed on separate days, or a piece retained that encompasses it), `mastered` (a link's test passed, or the teacher marks it). `AX-3 provisional:` the numbers, in a new content/curriculum/knowledge.json. Never lowered.
4. **Recall strength** is separate from the ladder: core_15's retrievability, which fades with time.
5. **Skill axes** (a new content/curriculum/skills.json): each axis names the topics and measures that feed it and how they fold into 0..100. `AX-3 provisional:` six axes: reading (note naming from the staff and tests on it, first-try share in pieces), rhythm (Tempo onset spread per hand), technique (scales and chords trainer, hands together, evenness), ear (ear trainer, `hear` cards, tests by ear), theory (ladder over areas D to N), repertoire (pieces retained, by level). Each axis has a best value (never lower) and a current value (weighted by recall strength).
6. **The document.** `knowledge`, per player, `schemaVersion` 1 (core_11): evidence (capped per topic, older records folded into a per-topic summary), the ladder, the recall cards and their review log. Nothing new in the profile.
7. **Statements.** An evidence record has the shape of a learning statement (who, did, what, result), so a later export (ft_Y_07) needs no new model.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The topic graph from the catalog and lessons with its loop check; the knowledge document; evidence from lessons (the medals of ft_1_39 slice 2) and from the four trainers, with answer times | medium |
| 2 | Topics of a piece's bars from the piece analysis; evidence per whole play and section; wrong-note reasons per bar | medium |
| 3 | The ladder and the skill axes as pure functions over evidence, with content tables | medium |
| 4 | Teacher's marks and a link's test as evidence (with core_16) | simple |

## Slice 1 as built

- The topic graph (`src/core/knowledge/topics.ts`): the catalog's ids, the lessons' `needs` and their optional `encompasses` links (from the lesson's own topic, a weight 0 to 1). A loop of either kind or an unknown id fails lesson loading with the ids named (`lessonTopicGraph` in `src/core/lessons/lesson.ts`, `TOPIC_GRAPH` in `src/game/lessonContent.ts`). `AX-3 provisional:` the major scale encompasses the half and the whole step at 0.5.
- Evidence (`src/core/knowledge/evidence.ts`) in the contract's shape; `asStatement` maps a record to who, did, what and result (rule 7). `AnswerTally` (`src/core/knowledge/tally.ts`) counts a round's items, first tries and median answer time, from each item asked to its answer.
- The `knowledge` save document (`src/core/save/documents.ts`, version 1, fixture `tests/fixtures/saves/documents/knowledge.v1.json`): the kept records, oldest first; a summary per topic and source that the oldest records fold into (records, items, first tries, first and last time, best first-try share, the teacher's best mark), so `topicTotals` gives the same totals whatever was folded; and the lesson medals by lesson id. It is exported and imported with the other documents; an export from before it imports with an empty one; a damaged one is copied aside and the player (and an export) goes on with an empty one; one the store cannot read at all is never written over. `AX-3 provisional:` 100 records a topic from one source and 2000 in all (`KNOWLEDGE_CAP`), so a trainer's many rounds never fold a topic's recall reviews away.
- Writers: `LessonRun.takeEvidence` gives one record per finished step with a play (`<lesson>#<step>`, the lesson's topic); the lesson screen keeps them and the check's medal. The note-name trainer (a round per three lives), the ear trainer (a question is its round), the chord from its name and the scale, triad and switcher rounds write one record each when the round ends or is left (`RoundEvidence`, `src/game/trainerEvidence.ts`). The topics of each setting are `content/curriculum/trainer-topics.json` (`src/core/knowledge/trainerTopics.ts`), which needs a row for every note-name step and chord step. `AX-3 provisional:` that table's first mapping.
- `AX-3 provisional:` a step or round left halfway writes nothing for a lesson step, and writes what was tried for a trainer round.

## Slice 2 as built

- The topics of a piece's bars (`src/core/knowledge/pieceTopics.ts`): `barFacts` names what each bar holds, from core_08's bar features (notes, skips, five-finger shifts, chords, accidentals, two voices, hands together, grace notes) and the chart (clefs, ledger lines, key, meter, pick-up, rests, dotted notes, ties, tuplets); `content/curriculum/piece-topics.json` turns the facts into catalog topics (every id checked as content loads, `PIECE_TOPICS` in `src/game/lessonContent.ts`). `PieceTopicCache` finds them once per piece version (id, content version and a fingerprint of what the analysis reads); never saved. `AX-3 provisional:` the table's first mapping.
- A bar is also read as the old books' numbers are (`factBars` of [ft_1_59](ft_1_59-books-in-the-game.md) rule 12), in every piece: a clef change, eighth, sixteenth and thirty-second notes, 3/8 time, double dots, notes off the beat, other tuplets, two against three, odd meters, a dominant seventh, broken chords, the left hand's accompaniment figures, the five-finger position, fingers crossing, scale runs and long arpeggios. So a number played well counts for 85 of 100 lessons it leads to (50 before). `AX-3 provisional:` what has to be named (which minor, a triad or its inversion, the chromatic scale) and the signs for the way through give no topic, as a play does not show the student knows them and would put their recall cards off. Measured with `tools/analysis/recall-trial-cli.ts` on invented learners, a piece with five of these topics (P3, G5, G14, H13, C20) played every day for 90 days: those lessons and the two under them are kept as well as without them (61 to 73 percent either way), as only plays that read credit a card.
- Evidence (`src/core/knowledge/pieceEvidence.ts`): a play that reached its end writes one record, whole piece (ref the piece id) or section (ref `<piece>:<first>-<last>`, bars 0-based as the log keeps them): the topics of the bars played, items the notes asked, first tries the notes right the first time, no answer time. The table's `tempoOnly` topics (area C, and P7) come only from Tempo plays. The first whole play kept while core_12 says the piece is retained (`marksRetained`: retained now, and no record with the mark kept yet, so a retained play that wrote no record does not lose the mark) ends its ref in `#retained`; the check reads the knowledge in the same write. A `#retained` record is never folded and stays outside the cap (`marksPieceRetained`), so a piece once retained stays so. The practice screen keeps the play's bars and calls `ProfileService.addPlayEvidence`, which raises the ladder and the axes; nothing shows.
- Wrong keys per bar: a bar of the practice log keeps its wrong keys by the judge's reason (`reasons`, an optional field of the practice log's version 1, d069.3, fixture `practiceLog.v1.reasons.json`), also for the bar a learning run stopped in.
- `AX-3 provisional:` one record per play, so each of its topics gets the play's first-try share (not only the bars that hold it); a play with note names shown, with no note right, or a learning run stopped by a wrong key writes none; a piece not in the player's curriculum is measured for retained at core_12's base with no priority, as the consistency bonus is.

## Slice 3 as built

- The ladder (`src/core/knowledge/ladder.ts`) from `content/curriculum/knowledge.json`, rule 3's numbers: a topic's rung is the highest whose rule holds over its totals (`topicTotals`), its newest answers (`recentByTopic`), its kept recall and piece records and the medals of its lessons (by each lesson's topic). The knowledge document keeps each topic's rung reached (`ladder`, an optional field of version 1, d069.3, fixture `knowledge.v1.ladder.json`); `addEvidence` and `keepMedal` raise it before old records fold, so it never falls and a fold never lowers it (`rungOf`).
- The skill axes (`src/core/knowledge/skills.ts`) from `content/curriculum/skills.json`: each axis the weighted mean of its feeds, 0 to 100 to a tenth; a feed is a first-try share over some sources and topics grown by the items answered up to a full count (a feed with no items is left out; of trainers, lessons, recall and tests the share is that of the newest answers, `recent` in the table: 100 answers and 10 rounds of each topic and source; a piece's notes are read whole), the mean rung of some topics, or the pieces retained. `skillValues` gives the current value, weighted by a recall strength per topic when one is given; the document keeps each axis's best value (`skillBest`, optional), raised with the ladder and never lowered. The game raises both as it adds evidence and medals (`KNOWLEDGE_RULES`, `src/game/lessonContent.ts`); the skill chart (ft_1_47) reads both, and each axis may name what it `opens` on the chart.
- `AX-3 provisional:` seen is any item answered, a lesson record or a medal; practised counts first tries of trainer, lesson and recall records (a piece's notes are not answers), among the newest 80 (whole rounds, so a few more; folded records fill in where the kept ones do not reach); recall reviews pass at a first-try share of 80 percent, a day is the record's UTC date; a piece is retained when a piece record's ref ends in `#retained`; a test passes at 90 percent (program-curriculum choice 2); the teacher's mark counts at 3 or 4; a topic's rung is the highest rule met, so a teacher's mark alone can master a topic.
- `AX-3 provisional:` the axes' feeds: reading from trainer, lesson and recall answers on area B and from pieces on area B; first sight from passages and pieces' first plays on Q3; rhythm from pieces on area C; technique from trainer rounds on areas E and G and pieces on area P; ear from trainer and recall on area O; theory the mean rung over areas D to N; repertoire the pieces retained, nine for 100 (three a year for three years, the base course); a share is full at 200 items.

- **Practised and the axes, measured** (`npx tsx tools/analysis/known-trial-cli.ts`, `src/core/autoplay/knownTrial.ts`, simulated learners whose true share is known, [ft_1_71](ft_1_71-simulated-learner.md)). `AX-3 provisional:` 85 percent of the newest 80, and the axes' 100 answers and 10 rounds, our choice. Read over a whole life, the first clumsy answers held a student down for months. On two crowds the numbers were not chosen on, 300 learners a theory:

  | | whole life, 80 percent | newest answers |
  |---|---|---|
  | called practised, but under 75 percent right the next day | 1 to 10% | 2 to 4% |
  | answers from truly at 80 percent to the call, the middle student | 63 to 462 | 51 to 80 |
  | the same, nine students in ten | 440 to 1116 | 152 to 196 |
  | an axis's share against the true one | 4.5 to 7.7 points too low | 1.4 to 2.5 points off |

  The axis measured is the current value; the best value kept is the highest of these, so it holds on to a lucky stretch and was not measured. Left as it is: proficient by three recall reviews is reached with a true share mostly under 80 percent, but no rule on so few single answers did better; a retained piece reaches it too. The notes of pieces were not measured. A real player's backup answers for practised with `topic.practised` (core_24).

## Slice 4 as built

- A test (`src/core/knowledge/assessment.ts`, with core_16 slice 3): a test answered whole writes one `test` record of its spec's topics, its items and first tries and the median answer time (ref the spec's id), and keeps its best first-try share by test id (`tests`, an optional field of version 1, d069.3, fixture `knowledge.v1.tests.json`), never lowered and never folded, which the road reads. A teacher's mark writes one `teacher` record of its topics and what was marked (a node, a piece, or a quality such as `touch`), no items, the mark 1 to 4; a topic that is not a topic id is refused before it is saved. `ProfileService.addTestResult` and `addTeacherMarks` keep them with the ladder and the axes raised and the recall cards they encompass pushed back, in one write; the test screen (core_16) and the teacher's Marks page call them.
- The ladder: a test at the content's share (90 percent) or a mark of 3 or 4 masters each of its topics, as slice 3 built; a test's answers count toward practised with the trainer's, the lesson's and recall's (`content/curriculum/knowledge.json`); a mark of 1 or 2 has the topic seen. The axes read neither yet.
- `AX-3 provisional:` a test's first tries count as answers toward practised (AX-0: they are notes read and played at the first try, as a trainer's are; AX-1: the same 20 answers at 85 percent); a teacher's mark of any value has the topic seen (the teacher heard it played); a mark alone can still master a topic, as rule 3 says (AX-2: the teacher judges what the game cannot hear, and the mark is shown as the teacher's, never as the game's measure).

## A play's record is not split by topic

Each topic of a play gets the whole play's first-try share. Giving it only the notes of its own bars was measured before building, on 125 approved pieces held out from writing the test, with 600 simulated students who are weak on one topic, and left out: a bar was set first, and one of its two parts failed.

- **What did not get better:** the share a topic is given for a play lies 5.1 to 5.5 points from the student's true one when split, 4.1 to 4.7 today, because a topic's own bars hold few notes; over 24 plays together it is 1.8 to 1.9 points against 1.6 to 2.4 (30 percent nearer was asked). An axis of the skill chart moves by under 1 point, the credit a played piece gives a recall card by 2 to 3 points in 100.
- **What did:** over 24 plays the weak topic is among the three lowest 90 to 97 times in 100 when split, 59 to 68 today. Over the last three results, which the teacher's Marks page shows, 60 to 73 against 31 to 33. Nothing in the game looks for a weak topic yet.

## The weakest topic steers nothing

A finder of the student's weakest topic (the practice log's first tries on the bars that hold each topic, newest days first) was tried with two users before building, and left out. 103 simulated students a theory of memory, not tuned on, each with one topic that comes hard and is learned slowly, lived 60 days with the game's choice of the next piece; then came their wrong first tries on the weak topic's bars in pieces never offered to them (15 percent fewer was asked, under all three theories):

| What the finder steers | weak topic's bars | all bars |
|---|---|---|
| A character's questions: two of four book pairs hold the topic | 0 to 1% fewer | the same |
| The next piece: of those within two levels of the nearest, the one with most of the topic | 2 to 6% fewer | 4 to 7% fewer |
| The same, told the true weak topic | 7 to 8% fewer | 8 to 10% fewer |
| The same with a topic drawn by lot | 7 to 9% fewer | 7 to 11% fewer |

A topic drawn by lot does at least as well, so what helps is the somewhat bigger step (2.3 to 2.5 levels in place of 2.0), not the topic: the pieces hold most topics anyway. The finder named the planted topic for only 19 to 26 of 100 students, since ordinary practice evens a weak topic out. The learners are invented, and what is learned of a topic is taken to carry over to other pieces.

## Acceptance criteria

- **core_14.AC1** The topic graph is built from the catalog, the lessons' needs and the encompassing links; a loop or an unknown id fails content loading with the ids named.
- **core_14.AC2** A finished trainer round writes one evidence record with its topic, items, first tries and median answer time.
- **core_14.AC3** A whole play of a piece writes evidence for the topics of the bars played.
- **core_14.AC4** A topic's ladder rises by the content's rules and never falls, whatever later evidence says (a test with a bad run after a mastered topic).
- **core_14.AC5** Each skill axis is a pure function of evidence and the content table, 0..100, with a best value that never falls.
- **core_14.AC6** The knowledge document has `schemaVersion` 1, golden fixtures, and stays under its cap by folding old records into summaries that give the same ladder.
- **core_14.AC7** A test answered whole and a teacher's mark each write one evidence record (a `test` record with its topics, items and first tries; a `teacher` record with its mark), and a test's best first-try share is kept, never lowered, after its records are folded.

## TODO

- The teacher's Marks page (`TeacherMarksScene`, `teacherMarks`, from the teacher's toolbar): per topic of the player's plans (`planTopics`), its rung, its last three first-try shares with a trend sign and the answer time (`topicReport` in `src/core/knowledge/report.ts`), and a mark 1 to 4 for touch, posture and expression, shown beside the mark kept before until Keep writes them into that player's knowledge (`ProfileService.addTeacherMarks`, by player id). `AX-3 provisional:` a trend step of 5 points; the marks are per topic, not per node; the page reads the kept records only.
- TODO(R3): the axes do not read the teacher's marks (an expression axis, programme choice 7); a test whose own pass share is below the ladder's 0.9 passes on the road without mastering its topics.
- TODO(R3): each round of the circle of fifths writes one record of evidence (E3, E4, E5, E7); waits on ft_1_28 "a trainer on the circle that asks questions in rounds".
- IDEA: the teacher's screen and the mistake markers (ft_1_32) show which reason a bar's mistakes have; nothing reads the wrong keys per bar yet.
- TODO(R3): the ladder does not yet climb by encompassing links, and repertoire counts pieces retained, not yet by level, from the kept `#retained` records, which no fold removes.
