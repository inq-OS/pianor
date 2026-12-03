# The teacher's curriculum: plan, parts and contracts

The plan for the curriculum system ([d325](../decisions/game.md#d325)): the teacher builds what the student learns and in what order, from the theory repository, the pieces and the teacher's own lessons; the game measures what the student knows and can play, brings it back before it is forgotten, and shows the road ahead. A core feature, as important as the gameplay. Its parts are named by their features (d275) and taken when their area is the shortest stave (d283, [roadmap.md](roadmap.md)). Index: [FEATURES.md](../features/FEATURES.md).

AX-0: everything here exists to make the student read and play more, in a better order, and to keep what was learned. AX-1: a node of the plan counts by measured play, a test on a link asks for more correct answers, and nothing earned is taken away. AX-2: the student sees a road, a medal, a count and a chart, never praise. Nothing is locked or hidden ([d305](../decisions/game.md#d305), the level rule of au04): the curriculum structures and suggests; the student may open anything.

## 1. What the system does

| For the teacher | For the student |
|---|---|
| Picks topics and pieces and puts them in ordered sets and trees by drag and drop, with links that say what needs what, and a test on a link | Sees a road of nodes and links: done, ready, suggested next, due for review, ahead of its needs |
| Writes lessons, or copies a shipped one, and keeps variants: one master, intermediate variants (beginner, adult), student variants (a class, one player) | Gets the variant made for them, taught step by step with the same six-step runner the lesson book uses |
| Draws on pieces and on the keyboard step by step: finger marks in slots, fading earlier chords, tie lines, arrows, strokes; sounds that play but are not shown | Plays every step on the keys from the staff, with the marks as help that fades |
| Writes one-off pieces for a lesson that never enter the common piece book | Plays them in the lesson only |
| Dispatches: assigns, sets dates and deadlines, grades, sets tests, reads reports and the skill chart | Answers Kiur's short recall questions on the shoulder; a miss brings the lesson's short form |
| Starts from shipped templates and curricula | Earns medals, prizes and room changes from what was played |

## 2. Parts

| Feature | What | Stage |
|---|---|---|
| [core_14](../features/core_14-knowledge-and-evidence.md) | The knowledge model: topics as a graph, evidence from every play, answer and lesson tied to topics, a mastery ladder per topic, the skill axes | 1 |
| [core_15](../features/core_15-spaced-recall.md) | Spaced recall: an FSRS schedule per recall card, ratings from what was played, credit that flows down the topic graph | 1 |
| [core_16](../features/core_16-curriculum-plans.md) | Curriculum plans: a graph of nodes and links with tests, groups and templates; assignments with dates, grading and assessments; the student's road computed from it | 1 |
| [core_17](../features/core_17-lesson-sources-and-variants.md) | Lesson sources: the master lesson as blocks with conditions, variants as overlays, versions, the teacher's own pieces, the short form | 1 |
| [ft_1_43](../features/ft_1_43-lesson-studio.md) | The lesson studio: the teacher's editor for lessons, variants and plans, with a preview of what a student sees, and a live mode for teaching at the laptop | 2 |
| [ft_1_44](../features/ft_1_44-marks-on-keys-and-staff.md) | Marks on the keyboard and the staff: finger slots, the fade by step, tie lines, strokes, hidden sounds; add, replace or fade from step to step | 2 |
| [ft_1_45](../features/ft_1_45-the-students-road.md) | The student's road: the plan drawn as nodes and links in the lesson book, later on the island | 2 |
| [ft_1_46](../features/ft_1_46-kiur-asks-on-the-shoulder.md) | Kiur asks on the shoulder: due recall cards answered on the keys, a miss brings the short form | 2 |
| [ft_1_47](../features/ft_1_47-skill-chart.md) | The skill chart: a radar of the skill axes on the player's card and the teacher's screen | 2 |
| [ft_Y_22](../features/ft_Y_22-style-and-artist-courses.md) | Style and artist courses: a plan whose lessons follow a style or a musician through time, with listening, motifs and what never changed | 3 |

Stage 1 is the pure core and the documents (no screen depends on a guess); stage 2 the screens; stage 3 the content that rides on all of it. Sharing a plan or a lesson as a file is [ft_Y_07](../features/ft_Y_07-content-packs-and-sync.md)'s.

### What changes in what exists

- **The lesson book** ([ft_1_39](../features/ft_1_39-theory-lessons.md)): its lessons become master lessons in the format of core_17 (a version step of `content/lessons/`, migrated, the six steps kept as the default template); its skill tree (d305) is the first shipped plan of core_16; its planned reviews after 1, 3, 7 and 21 days become core_15's schedule; its medals are kept in core_14's store.
- **Who teaches** ([d304](../decisions/game.md#d304), [d326](../decisions/game.md#d326)): Kiur teaches the shipped lessons, word for word as shipped; words the teacher writes are said by the teacher character, never by Kiur (AX-4: what Kiur says about music is always right, and the game cannot check the teacher's words).
- **The curriculum document** ([core_12](../features/core_12-evaluation-and-curriculum.md).AC9): gains plans and assignments as optional fields (d069.3); the pieces with deadline and priority stay as they are and become one kind of node.
- **The teacher's screen** ([ft_1_26](../features/ft_1_26-teachers-screen.md)): gains Plans, the report per topic and the skill chart; the studio opens from it behind the same gate.
- **The evaluator and the logs** (core_10, core_12): the gaps of section 5 are fixed as evidence for core_14.
- **The telephone** ([ft_1_34](../features/ft_1_34-curriculum-telephone.md)): also rings for a newly assigned lesson.
- **The teacher's check-up** ([ft_1_27](../features/ft_1_27-the-teacher-and-reminders.md)): can hold a link's test as well as a piece.

## 3. Contracts

Pure types in `src/core/` (no Phaser, DOM, Web MIDI or Web Audio), each content and save format with `schemaVersion` and a zod schema, as in the [characters programme's appendix](program-characters-teacher.md#appendix-contracts) A.1. Names and meanings bind; file paths and helpers are the builder's. A contract changes only through a `TODO(architect)` tag.

```ts
// core_14: topics and evidence
type TopicId = string;                       // a learning-catalog id, 'G1', or a teacher's own topic 't-<slug>'
type SkillAxis = 'reading' | 'rhythm' | 'technique' | 'ear' | 'theory' | 'repertoire';   // grows by content
type Encompasses = { from: TopicId; to: TopicId; weight: number };   // practising `from` exercises `to` (0..1)
type Evidence = {
  at: string;                                // ISO time
  topics: readonly TopicId[];
  source: 'piece' | 'trainer' | 'lesson' | 'recall' | 'test' | 'teacher';
  ref: string;                               // piece id, lesson id and variant, trainer item, card id
  items: number; firstTry: number;           // answers or notes asked, right the first time
  latencyMs?: number;                        // median answer time where the source measures one
  teacherMark?: 1 | 2 | 3 | 4;               // a mark the teacher gives for what the game cannot hear
};
type Mastery = 'new' | 'seen' | 'practised' | 'proficient' | 'mastered';   // a ladder, never lowered

// core_15: recall
type RecallCard = {
  id: string; topic: TopicId;
  ask: { kind: 'name' | 'play' | 'hear' | 'spot'; generator: string; args?: unknown };   // answered on the keys
  fsrs: { due: string; stability: number; difficulty: number; reps: number; lapses: number; last?: string };
};
type Rating = 1 | 2 | 3 | 4;                 // again, hard, good, easy: derived, never asked of the student

// core_16: plans
type NodeKind = 'lesson' | 'piece' | 'test' | 'review' | 'milestone' | 'group';
type PlanNode = { id: string; kind: NodeKind; ref?: string; variant?: string; group?: string; title?: string; x?: number; y?: number; prize?: string };   // `group`: the id of the group node holding it
type PlanLink = { from: string; to: string; kind: 'needs' | 'suggests'; test?: string };   // `needs` links form no loop; `test`: a TestSpec id
type TestSpec = { id: string; topics: readonly TopicId[]; items: number; generated?: boolean; written?: readonly Step[]; pass?: number };   // a test node's `ref` names one too
type Plan = { schemaVersion: 1; id: string; nodes: readonly PlanNode[]; links: readonly PlanLink[]; template?: string };
type Assignment = {
  plan: string; node?: string;               // a whole plan or one node
  players: readonly string[]; group?: string;   // players by id, or a named group of players on the install
  opens?: string; due?: string; priority?: number;
  grading?: 'medal' | 'score' | 'teacher' | 'none';
};

// core_17: lessons
type Condition = { audience?: readonly ('child' | 'teen' | 'adult')[]; level?: readonly string[]; group?: readonly string[]; player?: readonly string[] };
type Block = { id: string; kind: 'say' | 'note' | 'staff' | 'keys' | 'marks' | 'sound' | 'task'; when?: Condition; short?: boolean; teacherOnly?: boolean; data: unknown };
type Step = { id: string; kind: 'recap' | 'show' | 'copy' | 'pitfall' | 'try' | 'playAlong' | 'check' | 'listen' | 'explain'; marksMode?: 'add' | 'replace' | 'fade'; blocks: readonly Block[] };
type LessonSource = { schemaVersion: 2; id: string; version: number; from?: { lesson: string; version: number }; topic: TopicId; needs: readonly TopicId[]; encompasses?: readonly Encompasses[]; steps: readonly Step[]; pieces?: readonly string[] };
type Variant = { id: string; of: string; basedOn?: string; pinned?: number; when: Condition; ops: readonly VariantOp[] };
type VariantOp =
  | { op: 'hide'; step?: string; block?: string }
  | { op: 'text'; block: string; text: string; against: string }   // `against`: a hash of the master text it replaced
  | { op: 'add'; after: string; step?: Step; block?: Block };
```

Save documents (core_11, [d136](../decisions/saves.md#d136)): one new per-player document, `knowledge` (evidence, mastery, recall cards; capped and summarised as the practice log is). What the profile already keeps stays there and is read, never copied: XP stays in the profile, learning medals in `learning` (ft_1_32); lesson medals were never saved before, so they start in `knowledge` with nothing to move; one new per-install document, `studio` (the teacher's lessons, variants, plans and own pieces, with their versions). The curriculum document gains `plans` and `assignments` as optional fields. Each new document starts at `schemaVersion` 1 with golden fixtures; no existing document needs a version step. Plans and tests are kept in the `studio` document (the teacher's) or in content (shipped).

## 4. Choices made under the axioms

Each is `AX-3 provisional` until the maintainer or a playtest says otherwise; each sits where the work is reviewed.

1. **Soft gates.** A node opened before its needs runs whole and keeps its medal and XP; the plan counts it done (its milestone, its prize, the teacher's done) only once its needs are done too. Nothing is locked, and racing ahead earns nothing the plan gives (AX-1). The road marks such a node with a neutral sign (never one that reads as forbidden), and it opens at one press like any other.
2. **A test on a link** is a check of items drawn from the topics before the link (or written by the teacher); it passes at a first-try share of 90 percent, the AX-1 calibration line; it may be taken again any time, nothing lost. A link without a test is passed when the node before it is done.
3. **Recall is for knowing, the evaluator for playing.** FSRS schedules recall cards (names, intervals, chords, keys, signs, short phrases); a piece's playing stays on core_12's level and trend. Spacing studies on piano are mixed and interleaving looks better, so pieces are not put on a flashcard clock; a played piece still gives its topics review credit (core_15).
4. **The ladder never falls; recall strength does.** A topic's mastery is never lowered (AX-1.1); its recall strength fades with time and shows as a second, dotted ring on the skill chart.
5. **Teacher's words are the teacher's.** See section 2 and d326. That holds for a lesson's short form too: a short form holding the teacher's words is shown on the teacher's card, never said by Kiur.
6. **No countdowns.** Timed means scheduled (opens, due); answer time is measured and shown to the teacher, never a clock that pushes the student (AX-1.2).
7. **Six skill axes** in version 1: reading, rhythm, technique, ear, theory, repertoire; the axes and what feeds them are content, so an axis (sight-reading, two hands, expression from teacher marks) is added without code.
8. **Finger slots.** A white key has five places for a finger mark along its length and a black key three, so marks of several chords on one key never cover each other, and the place says where on the key the finger sits (deeper between black keys). The auto-fingering ([ft_1_30](../features/ft_1_30-auto-fingering.md)) fills the presets; the teacher drags to change.

## 5. Gaps found in the measuring code

A review of the judge, the practice log, the evaluator, the learning stats and the trainers, as input to core_14. Each is a tag in the file of the feature it belongs to.

| Gap | Where | Fix, and in which feature |
|---|---|---|
| Nothing is kept per topic; trainers keep only XP counters, no answers, no dates, no answer time | `src/core/trainer/`, `profile.trainerXp` | core_14: every answer becomes evidence with its topic and time |
| A lesson's medal is never saved | `src/core/lessons/run.ts` | ft_1_39 slice 2 writes it to core_14's store |
| A piece's bars carry no topics, so a play cannot count for a skill | chart, `BarPlay` | core_14: topics found by the piece analysis (core_05, core_08) per bar, stored once per piece version |
| Wrong-note reasons are dropped after the play | judge events, `BarPlay.misses` | core_14: counted per bar as an optional field (d069.3) |
| Wait mode keeps no timing per hand, though the judge measures it | `recordBars.ts` `handsOf` | core_12 tag: keep it, as an optional field |
| A wrong key's onset never counts for rhythm | `WrongNoteJudged` | core_12's existing tag; an optional field on the event, approved here (d325) |
| Two meanings of timing feed the play score (a count in `playScore`, a 0..100 score in `runScore`) | `curriculum/evaluate.ts`, `curriculum/fromLog.ts` | core_12 tag: one meaning, with a test of the same data both ways |
| 600 bar plays a piece keep only about nine whole plays of a 64-bar piece, under the evaluator's window of 10 | `practiceLog.ts` | core_12 tag: keep a short summary per whole play beside the bars |
| Wait and Tempo plays mix in one level | `selectPlays` | core_12 tag: the level says its mode; the skill chart reads Tempo plays for rhythm only |
| A whole play with a restarted bar is not counted as a play | `wholePiecePlays` | core_12 tag: count it, with its restart as a fact |
| The expected level can be 110 and gold unreachable | `evaluation.json` base plus priority | core_12 tag: cap expected at 100 |
| Learning step medals keep no date | `learn/progress.ts` | ft_1_32 tag: a day per medal, optional field |

## 6. Shipped templates and curricula

Content in a new content/curricula/ folder and `content/lessons/`, our own words only; the order of graded syllabi may be followed, never their text ([d304](../decisions/game.md#d304)).

- **Lesson templates:** concept (the six steps), chord progression (recap, listen, one chord at a time with fading marks, the progression played, check), piece study (listen, hands apart by section, together, check), listening and history (listen, spot, play a motif, check), style study (a motif across eras).
- **Plans:** the lesson book's tree (d305) as the first; a first year for a young beginner; an adult beginner; chords and accompaniment; ear and rhythm. Each a stage plan the teacher copies and changes.
- **A starter** asks three things (who, how many weeks, the goal) and copies the nearest plan, so the teacher never starts from a blank page.

## 7. The adventure

Kept small (AX-2): the road shows what is next, and the island never stands between the student and the keys.

- The road starts in the lesson book (a path page); the sea chart ([ft_Y_16](../features/ft_Y_16-sea-chart-beyond-keri.md)) and the close-ups ([ft_1_38](../features/ft_1_38-close-ups-on-keri.md)) can draw the same plan later, an area an islet, a test a crossing.
- Kiur's recall comes to the shoulder in the room and in the scenes (ft_1_46), as his reminders do (ft_1_27).
- The teacher character holds a link's test on her visit, and says the teacher's own words in a lesson.
- Prizes of a plan's milestones go into the backpack ([ft_1_20](../features/ft_1_20-action-and-inventory-strip.md)) or change the room for good; each names what was played to earn it (AX-2.2).

## 8. References

What the design takes from outside, ideas only (no code or text copied):

- FSRS, the open spaced-repetition scheduler (stability, difficulty, retrievability; ratings 1 to 4), in `ts-fsrs` (MIT).
- Math Academy's fractional implicit repetition: practising a topic gives part of a review to the topics it encompasses, so fewer separate reviews are due.
- Khan Academy's mastery ladder (attempted, familiar, proficient, mastered; a unit test promotes to mastered).
- Duolingo's change from a tree to one path: a single fixed route took away choice; Pianor suggests one route and keeps every node open.
- DITA's conditional processing: one source whose blocks carry conditions, and a profile that filters it, the shape of core_17's variants.
- IMS CASE (competency items and their associations) for the topic graph, and xAPI's statement (who, did, what, result) for evidence.
- Graded syllabi (ABRSM, RCM): practical exams split into pieces, technique, sight-reading and ear, with theory beside them, the source of the skill axes.
- Melodics' stages, which test and do not teach, like a link's test.
- No piano app found shows a chart of skills; ft_1_47 is new ground.

## 9. Open for the maintainer

Each is also a `NEEDS-HUMAN` tag in its feature; until answered, the provisional choice above stands.

- Who says the teacher's own words in a lesson (ft_1_43, d326).
- Where the student's road lives first (ft_1_45).
- How the studio looks: a plain page or the teacher's register (ft_1_43).
