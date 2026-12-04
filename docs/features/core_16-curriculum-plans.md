---
id: "core_16"
title: "Curriculum plans: the teacher's ordered sets and trees, assignments, tests and grading"
scope: "Pure core: a plan is a graph of nodes (lesson with its variant, piece, test, review, milestone, group) and links (needs, suggests, a test on a link) with no loop of needs; templates to copy; assignments of a plan or a node to a player with opening day, due day, priority and grading; the student's road computed from the plan and the evidence (done, ready, suggested, due, ahead of its needs); nothing locked"
effort: "large"
status: "slices 1 to 4 built in the core: the plan format with its checks, the road, the lesson book's tree as the first shipped plan; assignments in the curriculum document, the pieces as the default plan, due days on the road, the telephone's and Kiur's reading of assignments; tests on links and as nodes read from the knowledge document, milestones and their prizes as data; template metadata, the starter and the copy; the room's wiring, a test's screen, the backpack's prizes and the starter's screen are next"
completeness: 65
depends_on: ["core_12", "core_14", "core_17", "ft_1_39"]
---
# core_16: Curriculum plans

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d325](../decisions/game.md#d325)). Index: [FEATURES.md](FEATURES.md). The teacher's curriculum today is a list of pieces with deadline and priority (core_12.AC9). A plan generalises it: any mix of lessons, pieces, tests and reviews, ordered as sets or as a tree, assigned to players. The lesson book's skill tree (d305) becomes the first shipped plan.

AX-0: every node ends in playing. AX-1: a node counts only when its needs are done (soft gate), and a link's test asks for the calibration line. Nothing is locked or hidden (d305).

## Rules

1. **Nodes:** `lesson` (a lesson and the variant to teach, core_17), `piece` (a piece from the book or the teacher's own, with the core_12 numbers), `test` (a check of items from topics, or written), `review` (a block of due cards of chosen topics, core_15), `milestone` (a prize and what it needs), `group` (a unit or stage; a node names its group, and a closed group is drawn as one box). A test's items are a test spec: topics to draw from and how many, or written steps, and its pass share.
2. **Links:** `needs` (structure: the road suggests the node after what it needs; no loop, checked on every edit with the loop named), `suggests` (a softer order; loops allowed). A link may carry a test: the next node is suggested once the test is passed.
3. **Soft gate.** Every node opens at any time. One opened before its needs are done runs whole and keeps its medal and XP; the plan counts it done (its milestone, its prize, the teacher's done) only once its needs are done too, and the road marks it ahead. `AX-3 provisional` (programme section 4).
4. **Done** by kind: a lesson by its medal (any colour, or the colour the assignment asks); a piece by core_12's retained at its expected level; a test at a first-try share of 90 percent (`AX-3 provisional`), retaken any time; a review when its cards are answered; a milestone when what it needs is done.
5. **The road** is a pure function of the plan, the assignments and the evidence: each node is `done`, `ready` (its needs done), `suggested` (the ready node in the lowest group; a tie goes to the earliest due day, then the plan's order), `due` (a review or an assignment's due day reached), `ahead` (opened before its needs; drawn with a neutral sign, never one that reads as forbidden) or `open` (none of these).
6. **Assignments:** a plan or a node, a player (or a group of players on the install), the day it opens, the due day, priority 1 to 10, grading (`medal`, `score`, `teacher`, `none`). Opening means it shows on the road and the telephone rings (ft_1_34); before that it is still openable from the book. Due days feed the urgency of core_12 and Kiur's reminders (ft_1_27). No countdown inside a test (AX-1.2).
7. **Templates** are plans in a new content/curricula/ folder the teacher copies; a copy is the teacher's own plan in the studio document (core_17), tagged with the template and version it came from.
8. **The curriculum document** gains `plans` (plan ids and per-player overrides) and `assignments` as optional fields (d069.3); its pieces with deadline and priority stay and read as piece nodes of the player's default plan.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The plan format with its checks (no loop of needs, every ref known), the road function, the lesson book's tree (d305) as the first shipped plan | medium |
| 2 | Assignments in the curriculum document; pieces with deadlines read as a plan; the telephone and Kiur's reminders read assignments | medium |
| 3 | Tests on links and as nodes; milestones and prizes (with the backpack, ft_1_20) | medium |
| 4 | Templates and the starter (who, how many weeks, the goal) that copies the nearest | simple |

## Slice 1 as built

- The plan format (`src/core/plans/plan.ts`): `Plan`, `PlanNode`, `PlanLink` and `TestSpec` of the contract as zod schemas, `schemaVersion` 1. `loadPlan` validates a plan and `checkPlan` checks it: every node named once; every link and every node's group names a node, and a group is a group; a lesson, piece or test names its ref, and each lesson, piece and test ref the caller knows the kind of is known (a link's test too); groups hold no loop; the needs links, with the needs a node takes from every group holding it, form no loop. Each failure names the ids; a loop of `suggests` links passes. The loop finder is the topic graph's (`findLoop` in `src/core/knowledge/topics.ts`). A link's `from` is done before its `to`.
- The road (`src/core/plans/road.ts`): a pure function of a checked plan and `RoadProgress` (the medals by lesson id, the ids of pieces, tests and reviews the caller found done, due days and today). A lesson is done by any medal; a piece, test or review by the caller; a milestone by its needs; a group by its needs and the nodes it holds. A node counts done for the plan only when its needs count (the soft gate), so a node done before them is `ahead`, and so is a node after it that is done. Each node is `done`, `ahead`, `suggested`, `due`, `ready` or `open`, in that order of precedence; there is no locked state. The suggested node is a ready lesson, piece, test or review in the lowest group, then the earliest due day, then the plan's order.
- The first shipped plan is `content/curricula/lesson-book.json`: the three written lessons and the needs links their own needs make (`lessonTreeLinks` in `src/core/lessons/path.ts`; a test keeps the two equal). It loads with the lessons (`LESSON_BOOK_PLAN` in `src/game/lessonContent.ts`), every lesson ref checked, and the lesson book's suggested lesson is the one its road suggests (`suggestedLesson`), the same three suggestions as before.
- `AX-3 provisional:` the lesson book's plan has one group, `stage-1`, since the lessons carry no stage yet (d305's stages).
- `AX-3 provisional:` a node in no group comes after every group in the suggestion; a node that is suggested and due shows `suggested`; a lesson, piece or test must name its ref, a review and a milestone need not.
- `AX-3 provisional:` a test passes at a first-try share of 0.9 unless its spec names its own (`TEST_PASS_SHARE`); the spec's written steps are kept untyped until the lesson format 2 of core_17.

## Slice 2 as built

- Assignments (`src/core/plans/assignment.ts`): `Assignment` of the contract as a zod schema (a priority 1 to 10, a grading of four, days as `YYYY-MM-DD`, players or a group named). The curriculum document keeps `plans` (`{ plan }` per plan on the player's road) and `assignments` as optional fields of version 1 (d069.3); a document without them reads as before (golden fixtures `curriculum.v1.pieces.json`, `curriculum.v1.plans.json`).
- The default plan (`defaultPlan`, id `default`): the curriculum's pieces as piece nodes named by their piece id, by deadline, the higher priority first on the same day; a piece is done for the road when retained at its expected level (`piecesDone`), and its deadline is its due day. `roadPlanIds` lists the plans on the player's road: the default plan, the listed plans, then those of an opened assignment.
- `assignedNodes` gives the nodes of the assignments opened by today for one player (by id, or a group the caller says they are in): a node, a group with the nodes it holds, or a whole plan; a plan or node the caller does not know is passed over; a node given twice keeps its earliest due day and highest priority. `dueDays` is the road's `due` from them (and the pieces' deadlines in the default plan), the earliest winning. Before an assignment opens it adds nothing to the road; its node still opens from the book.
- The telephone (`lessonCall`, `telephoneCall` in `src/core/curriculum/phoneCall.ts`) rings for an assigned lesson with no medal: one named by its assignment whatever its needs, or one of a whole plan once its needs are done; of a ringing piece and lesson, the one due first, then the higher priority, then the piece. Kiur (`assignedReminder` in `src/core/island/kiur.ts`) picks the opened assigned lesson, test or review not done with the earliest due day, then the higher priority, with the days to it.
- `AX-3 provisional:` an assignment with no priority comes after those with one; a lesson counts as begun only once it has a medal; a whole plan rings only for lessons whose needs are done; of a piece and a lesson ringing on the same day and priority, the piece first; Kiur reminds of an assignment from the day it opens, before its due day too, and of a piece node only by its gap.
- The room still calls `phoneCall` and `kiurAdvice` alone: no screen makes an assignment yet (ft_1_43), and answering a lesson's call opens a different screen, a change of a control.

## Slice 3 as built

- A test's sitting (`src/core/knowledge/assessment.ts`, with core_14 slice 4): a test answered whole writes one `test` record (its spec's topics, items, first tries, answer time) and keeps its best first-try share by test id in the knowledge document (`tests`, an optional field of version 1, d069.3, fixture `knowledge.v1.tests.json`), never lowered and never folded, so a test passed stays passed and a failed one takes nothing away (core_16.AC5). `testsPassed` gives the ids of the tests whose best share reaches their pass share (`passShare`: the spec's own, else 0.9); the road reads them as `RoadProgress.tests`. `ProfileService.addTestResult` keeps one; no screen asks a test yet.
- The road (`src/core/plans/road.ts`): a test node is done once its ref is passed (or the caller names it done); a needs link that carries a test is crossed once the node before it is done and the test is passed, also for a link into a group, so the node after it is ready, suggested and counted done only then (a node done before is `ahead`). `Road.tests` gives each tested needs link `passed`, `ready` (the node before it done), `suggested` or `open`; a ready link's test stands just before the node it leads to, in its group and with its due day, and when it wins, `Road.suggestedTest` names it and `suggested` is null.
- Milestones and prizes: a milestone is done when what it needs is done (slice 1); `checkPlan` now fails a milestone that needs nothing (its own needs or its groups'), a prize on a node that is not a milestone, and a prize not among the item ids the caller knows (`PlanRefs.prizes`). `earnedPrizes` (`src/core/plans/prize.ts`) gives the prize of each milestone the road counts done with the nodes it needed, what was played to earn it (AX-2.2); `newPrizes` those the student does not hold yet. Data only: nothing gives them to the backpack.
- `AX-3 provisional:` a test left before its last item keeps nothing (as a lesson step); a test that draws from no topic keeps its share and writes no record; a test passed counts wherever its spec is used, on a link or as a node, and a test passed before the node before its link is done still waits for that node; a link's ready test is suggested in its next node's place; a test on a `suggests` link holds nothing back, as the road reads no `suggests` link; one spec on two links is one test.

## Slice 4 as built

- Template metadata on a plan (`src/core/plans/plan.ts`), all optional so older plans read as before: `version`, and `fit` (`ages` and `levels` as from-to pairs, `weeks`, `goal` of `reading`, `technique`, `pieces` or `theory`), checked by zod (a range runs low to high, weeks at least 1). A copy carries `template` and `templateVersion`. The lesson book's plan is the first template (version 1, ages 6 to 99, levels 1 to 5, 4 weeks, goal `theory`).
- `src/core/plans/template.ts`: `loadTemplate` (a plan that must name version and fit), `templateDistance` and `nearestTemplate` (the starter: age and level optional, weeks and goal given), `copyTemplate` (the same nodes and links under a new id, tagged, no longer a template). The distance is who (years outside the ages over 5, plus levels outside the levels) plus weeks (the difference over the larger) plus 1 for a missed goal; a tie goes to the lower id.
- A copy is kept as the optional `own` plan of an entry of the curriculum document's `plans` (golden fixture `curriculum.v1.own-plan.json`).
- `AX-3 provisional:` the goal list, the distance weights, and keeping a copy in the curriculum document until the studio document (core_17) exists; TODO(architect, R3): review them, and core_17 moves the copy.
- TODO(builder, R3): the starter's screen (who, weeks, goal; a picture of the copy before it commits, d286) once the font and symbol layer plan lands; more templates once the base course is mapped.

## Acceptance criteria

- **core_16.AC1** A plan with a loop of `needs` links, or a link to an unknown node, fails its check with the nodes named; a loop of `suggests` links is allowed.
- **core_16.AC2** Every node of a plan can be opened at every level and at any point of the road.
- **core_16.AC3** A node done before its needs keeps its medal and XP but counts as done for the plan only once its needs are done (soft gate).
- **core_16.AC4** The road marks each node done, ready, suggested, due, ahead or open from the plan, the assignments and the evidence, and the suggested node is the ready node in the lowest group, ties broken by the earliest due day, then the plan's order.
- **core_16.AC5** A test on a link passes at the content's first-try share and may be taken again; a failed test takes nothing away.
- **core_16.AC6** A curriculum document written before plans existed reads as before, its pieces as piece nodes (golden test, no version step).
- **core_16.AC7** The starter picks the template nearest the age or level, weeks and goal by the stated distance, and a copy is a plan of the teacher's own tagged with the template and version it came from.
- **core_16.AC8** A milestone is done when what it needs is done, and only then gives its prize, naming what was played to earn it; a milestone that needs nothing, or a prize on another node, fails the plan's check.

## TODO

- TODO(builder, R3): a test's screen once the font and symbol layer plan lands: it draws the spec's items from its topics' generators (or the teacher's written steps), counts first tries and answer time with no countdown (AX-1.2), and calls `ProfileService.addTestResult`; the lesson book's road reads `testsPassed` over the shipped and the studio's test specs, and draws `Road.tests` on the links; with an ergonomics review (d293).
- The room gives the backpack the prizes `newPrizes` names once a milestone is done, into the world's items (ft_1_45, `givePrizes`: only items the catalogue knows, each once). TODO(builder, R3): the prize's tooltip naming what was played (AX-2.2), which needs `earnedBy` kept beside the item; `PlanRefs.prizes` from `content/items/items.json` when a plan is loaded.
- TODO(architect, R3): review slice 3's `AX-3 provisional:` choices: a test left halfway keeps nothing; a link's test suggested in its next node's place; a test on a `suggests` link holds nothing back; whether an assignment's `teacher` grading reads the teacher's marks.
- TODO(builder, R3): wire slice 2 into the room once the studio (ft_1_43) or the teacher's screen can make an assignment: the telephone calls `telephoneCall` and a lesson's call opens the lesson; Kiur says `assignedReminder` with a line of its own (`write-ui-text`); the lesson book's road takes `dueDays`; with an ergonomics review (d293).
- TODO(architect, R3): name the per-player overrides a curriculum's `plans` entry holds (rule 8), and review slice 2's `AX-3 provisional:` choices.
- TODO(builder, R3): the base course's year 1 as a plan in `content/curricula/`, once the architect has mapped its strands to topic ids ([base-curriculum.md](../architect/base-curriculum.md) section 3).
- TODO(architect, R3): review slice 1's `AX-3 provisional:` choices: one stage for the lesson book; a node in no group comes after every group; suggested shows over due.
