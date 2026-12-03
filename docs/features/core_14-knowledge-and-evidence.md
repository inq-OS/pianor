---
id: "core_14"
title: "Knowledge and evidence: what the student knows, topic by topic"
scope: "Pure core: the topics of the learning catalog and the teacher's own topics as a graph with needs and encompassing links; evidence from every piece bar, trainer answer, lesson step, recall answer, test and teacher mark tied to its topics, with first-try share and answer time; a mastery ladder per topic that is never lowered; the skill axes as aggregates; a per-player knowledge document"
effort: "large"
status: "slice 1 built: the topic graph with its loop check, the knowledge document, evidence from lessons and from the note-name, ear and scales and chords trainers; pieces, the ladder and the axes are next"
completeness: 25
depends_on: ["core_10", "core_11", "core_12", "ft_1_39"]
---
# core_14: Knowledge and evidence

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d325](../decisions/game.md#d325)). Index: [FEATURES.md](FEATURES.md). Pieces are measured by the practice log; lessons and trainers write evidence per topic into the knowledge document (slice 1). This feature gives every measured thing a topic, so the plan, the recall schedule, the reports and the skill chart read one source.

AX-0: a topic counts only by what was read and played. AX-1: the ladder rises by clean first tries and is never lowered. AX-2.2: every number shown comes from evidence.

## Rules

1. **Topics.** A topic is a catalog id ([learning-catalog.md](../theory/learning-catalog.md)) or a teacher's own topic (`t-<slug>`, in the studio document, core_17). Topics are joined by `needs` (from the lessons and plans, no loops) and by `encompasses` with a weight (practising a seventh chord exercises the triad under it, 0.5).
2. **Evidence.** Each source writes one record per finished unit, with its topics, the items asked, the first tries and, where measured, the median answer time:
   - a piece: per whole play or section, its topics from the piece analysis (core_05, core_08) of the bars played, found once per piece version;
   - a trainer (note names, ear, scales and chords, circle of fifths): per round, the topic of its setting;
   - a lesson: per step with a play, the lesson's topic; the check gives the medal;
   - recall (core_15), a link's test (core_16), and a teacher's mark 1 to 4 for what the game cannot hear (touch, posture, expression).
3. **Mastery ladder** per topic: `new`, `seen` (a lesson shown or a first item answered), `practised` (a lesson medal, or 20 first-try answers at 80 percent), `proficient` (three recall reviews passed on separate days, or a piece retained that encompasses it), `mastered` (a link's test passed, or the teacher marks it). `AX-3 provisional:` the numbers, in a new content/curriculum/knowledge.json. Never lowered.
4. **Recall strength** is separate from the ladder: core_15's retrievability, which fades with time.
5. **Skill axes** (a new content/curriculum/skills.json): each axis names the topics and measures that feed it and how they fold into 0..100. `AX-3 provisional:` six axes: reading (note naming from the staff, first-try share in pieces), rhythm (Tempo onset spread per hand), technique (scales and chords trainer, hands together, evenness), ear (ear trainer, `hear` cards), theory (ladder over areas D to N), repertoire (pieces retained, by level). Each axis has a best value (never lower) and a current value (weighted by recall strength).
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
- The `knowledge` save document (`src/core/save/documents.ts`, version 1, fixture `tests/fixtures/saves/documents/knowledge.v1.json`): the kept records, oldest first; a summary per topic and source that the oldest records fold into (records, items, first tries, first and last time, best first-try share, the teacher's best mark), so `topicTotals` gives the same totals whatever was folded; and the lesson medals by lesson id. It is exported and imported with the other documents; an export from before it imports with an empty one; a damaged one is copied aside and the player (and an export) goes on with an empty one; one the store cannot read at all is never written over. `AX-3 provisional:` 100 records a topic and 2000 in all (`KNOWLEDGE_CAP`).
- Writers: `LessonRun.takeEvidence` gives one record per finished step with a play (`<lesson>#<step>`, the lesson's topic); the lesson screen keeps them and the check's medal. The note-name trainer (a round per three lives), the ear trainer (a question is its round), the chord from its name and the scale, triad and switcher rounds write one record each when the round ends or is left (`RoundEvidence`, `src/game/trainerEvidence.ts`). The topics of each setting are `content/curriculum/trainer-topics.json` (`src/core/knowledge/trainerTopics.ts`), which needs a row for every note-name step and chord step. `AX-3 provisional:` that table's first mapping.
- `AX-3 provisional:` a step or round left halfway writes nothing for a lesson step, and writes what was tried for a trainer round.

## Acceptance criteria

- **core_14.AC1** The topic graph is built from the catalog, the lessons' needs and the encompassing links; a loop or an unknown id fails content loading with the ids named.
- **core_14.AC2** A finished trainer round writes one evidence record with its topic, items, first tries and median answer time.
- **core_14.AC3** A whole play of a piece writes evidence for the topics of the bars played.
- **core_14.AC4** A topic's ladder rises by the content's rules and never falls, whatever later evidence says (a test with a bad run after a mastered topic).
- **core_14.AC5** Each skill axis is a pure function of evidence and the content table, 0..100, with a best value that never falls.
- **core_14.AC6** The knowledge document has `schemaVersion` 1, golden fixtures, and stays under its cap by folding old records into summaries that give the same ladder.

## TODO

- TODO(builder, R3): the circle of fifths has no rounds, so it writes no evidence; when it asks questions (E3, E4, E5, E7), each round writes one record.
- TODO(builder, R3): slice 2, test first: the topics of a piece's bars and their evidence.
- TODO(architect, R3): the ladder (slice 3) is built only from `topicTotals` and the medals, so a fold never changes it; the encompassing weights and the trainer topics table wait for the first players' data.
- TODO(architect, R3): set the ladder's numbers and the axes' weights from the first players' data.
