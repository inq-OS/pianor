---
id: "core_16"
title: "Curriculum plans: the teacher's ordered sets and trees, assignments, tests and grading"
scope: "Pure core: a plan is a graph of nodes (lesson with its variant, piece, test, review, milestone, group) and links (needs, suggests, a test on a link) with no loop of needs; templates to copy; assignments of a plan or a node to a player with opening day, due day, priority and grading; the student's road computed from the plan and the evidence (done, ready, suggested, due, ahead of its needs); nothing locked"
effort: "large"
status: "planned: designed in the curriculum programme; nothing built"
completeness: 0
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

## Acceptance criteria

- **core_16.AC1** A plan with a loop of `needs` links, or a link to an unknown node, fails its check with the nodes named; a loop of `suggests` links is allowed.
- **core_16.AC2** Every node of a plan can be opened at every level and at any point of the road.
- **core_16.AC3** A node done before its needs keeps its medal and XP but counts as done for the plan only once its needs are done (soft gate).
- **core_16.AC4** The road marks each node done, ready, suggested, due, ahead or open from the plan, the assignments and the evidence, and the suggested node is the ready node in the lowest group, ties broken by the earliest due day, then the plan's order.
- **core_16.AC5** A test on a link passes at the content's first-try share and may be taken again; a failed test takes nothing away.
- **core_16.AC6** A curriculum document written before plans existed reads as before, its pieces as piece nodes (golden test, no version step).

## TODO

- TODO(builder, R3): slice 1 after core_14 slice 1, test first.
