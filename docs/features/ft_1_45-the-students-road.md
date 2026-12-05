---
id: "ft_1_45"
title: "The student's road: the plan drawn as nodes and links"
scope: "The student's assigned plan drawn as a road of nodes and links, first as a chart on the room's wall that opens it full screen, later on the sea chart and the island too: each node shows its kind and state by symbols (done with its medal, ready, suggested, due, ahead), a link shows its test; a press opens any node; the next suggested node is one press from the room"
effort: "medium"
status: "built plain: the road full screen and the chart on the room's wall, a test's screen, a review opening Kiur's asking, and Kiur's offer of the next step; the painter's look and the sea chart are not"
completeness: 75
depends_on: ["core_16", "ft_1_39", "ft_1_18"]
---
# ft_1_45: The student's road

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). The lesson book is the map of everything (d303); the road is the teacher's route through it.

AX-0: the road is one press from the keys and never stands between the student and playing. AX-2: symbols and counts, no sentences (d312); a medal shows what was played.

## Rules

1. **Where** ([d329](../decisions/game.md#d329)). A chart hangs on the wall of the student's room, always in sight; on it the road is drawn small from the plan's data, with the suggested node marked. A press opens the road full screen, where every node can be pressed. The lesson book stays the map of everything, unchanged. The sea chart ([ft_Y_16](ft_Y_16-sea-chart-beyond-keri.md)) and the close-ups ([ft_1_38](ft_1_38-close-ups-on-keri.md)) may draw the same road later (a group an islet, a test a crossing).
2. **Nodes** are drawn from the plan's data (no picture per node), by kind (a book for a lesson, a clef for a piece, a gate for a test, a circling arrow for a review, a chest for a milestone) and state from core_16's road: done (its medal's colour), ready, suggested (Kiur's mark beside it), due (a count of due cards or the days left), ahead (opened before its needs: a neutral sign, never one that reads as forbidden or faint), open.
3. **Links** are drawn as lines; a `needs` link solid, a `suggests` link dotted, a test a small gate on the line, filled when passed.
4. **Any node opens** with one press, whatever its state (d305). A test opens as a check; a review as the due cards.
5. **From the room** the suggested node is one press on the wall chart's mark, and Kiur may offer it as with pieces (ft_1_27).
6. **A long plan** scrolls along its groups; a closed group is one node with its count done.

## Acceptance criteria

- **ft_1_45.AC1** Every node of the assigned plan is drawn with its kind and its state from the road, and every node opens with one press.
- **ft_1_45.AC2** The suggested node is marked, and is one press from the room.
- **ft_1_45.AC3** No sentence is drawn on the road; states are symbols and numbers only.
- **ft_1_45.AC4** The room's wall shows the chart with the assigned plan drawn small; a press opens it full screen. A player with no plan sees the chart blank, and the lesson book opens as before.

## TODO

- **Built (plain, d338's application layer):** `playerRoads` (`core/plans/playerRoad.ts`: the default plan of the teacher's pieces, then each plan the curriculum lists or an opened assignment gives, the teacher's own copy over a shipped plan; a plan with no nodes passed over), `roadLayout` (`core/layout/road.ts`: a column a step of needs, a closed group one node with its count, paged by columns at the suggested step's page), `roadPicture` (`game/ui/sharp/roadShapes.ts`: sharp rings and symbols, numbers only), `RoadScene` (`road`: every node a button, its name only in the tooltip; arrows and Left/Right page, a numbered button a plan, Enter opens the suggested node, Esc the room) and the chart in the room (`ProfileDashboardScene.roadChart`: the first plan drawn small right of the shield, its press opens the road, the gold mark at its corner the suggested node). The room puts a milestone's prize into the backpack once the road counts it done (`givePrizes` in `core/plans/prize.ts`, only items the catalogue knows). Tests: `playerRoad.test.ts`, `road.test.ts`, `roadShapes.test.ts`, `tests/e2e/road.spec.ts`.
- A test node and a link's gate open the test (core_16's test screen, `openRoadNode`, `openTest`), and the wall chart's mark opens a link's test when it is the step to take next (`openSuggested`).
- A review node opens Kiur's asking (ft_1_46's screen) with the due cards of the topics it reviews (`reviewTopics` in `src/core/plans/review.ts`: the lessons linked into it, a group by what it holds, else every lesson of its plan), and leaving goes back to the road; it is done once every topic it reviews holds a card and none is due (`cardTopics`, `PlayerRoadInput.cards`). The first steps plan holds one. With nothing else to say on the day's first visit, Kiur names the next step of the first plan of lessons and tests (`roadOffer`; the teacher's pieces are offered by the telephone and his reminders already), and his line read to the end opens it (rule 5).
- `AX-3 provisional:` a review's topics as above; a review with no card due opens the lesson book, and so does a test whose spec the game does not ship; a milestone's press shows its prize beside it; the plan's own `x` and `y` are not read yet; where the chart hangs. TODO(architect, R3): review these.
- TODO(architect, R3): read the plan's `x` and `y` when the studio (ft_1_43) writes them.
- TODO(painter, R3): the chart on the room's wall: where on the wall it hangs and its look, painted in the room's manner (d111); the road on it is drawn from data over the painted frame (today a plain paper rectangle right of the shield with a gold triangle for the mark). The road screen's look (plain sharp rings on the sky), Kiur's own mark in place of the gold pointer.
