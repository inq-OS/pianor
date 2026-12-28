---
id: "ft_1_45"
title: "The student's road: the plan drawn as nodes and links"
scope: "The student's assigned plan drawn as a road of nodes and links, in the room's map that opens it full screen, later on the sea chart and the island too: each node shows its kind and state by symbols (done with its medal, ready, suggested, due, ahead), a link shows its test; a press opens any node; the next suggested node is one press from the room"
effort: "medium"
status: "built plain: the road full screen and in the room's map, a test's screen, a review opening Kiur's asking, and Kiur's offer of the next step; the painter's look and the sea chart are not"
completeness: 75
depends_on: ["core_16", "ft_1_39", "ft_1_18"]
---
# ft_1_45: The student's road

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). The lesson book is the map of everything (d303); the road is the teacher's route through it.

AX-0: the road is one press from the keys and never stands between the student and playing. AX-2: symbols and counts, no sentences (d312); a medal shows what was played.

## Rules

1. **Where** ([d329](../decisions/game.md#d329)). The road lives in the room's one map at the lower left, the piece map's (ft_1_62): tucked, it shows the suggested node; pulled out, the whole road, where every node can be pressed and a piece's node opens its stages; with every step done the map opens the piece in hand, and its legend the road (core_26 rule 12). The lesson book stays the map of everything, unchanged.
2. **Nodes** are drawn from the plan's data (no picture per node), by kind (a book for a lesson, a clef for a piece, a gate for a test, a circling arrow for a review, a music stand for a trainer, a chest for a milestone) and state from core_16's road: done (its medal's colour), ready, suggested (Kiur's mark beside it), due (a count of due cards or the days left), ahead (opened before its needs: a neutral sign, never one that reads as forbidden or faint), open.
3. **Links** are drawn as lines; a `needs` link solid, a `suggests` link dotted, a test a small gate on the line, filled when passed.
4. **Any node opens** with one press, whatever its state (d305). A test opens as a check; a review as the due cards.
5. **From the room** the suggested node is one press on the tucked map's mark, and Kiur may offer it as with pieces (ft_1_27). The step is that of the first plan that still has one. With no plan's step the mark opens the piece suggested beside the one in hand ([core_26](core_26-next-suggestion.md)).
6. **A long plan** scrolls along its groups; a closed group is one node with its count done.

## Acceptance criteria

- **ft_1_45.AC1** Every node of the assigned plan is drawn with its kind and its state from the road, and every node opens with one press.
- **ft_1_45.AC2** The suggested node is marked, and is one press from the room; a piece opens at its first gate not won, where its learning was left, and becomes the piece in hand.
- **ft_1_45.AC3** No sentence is drawn on the road; states are symbols and numbers only.
- **ft_1_45.AC4** The room's tucked map shows the assigned plan's next step; pulled out, it shows the whole road. A player with no plan sees the piece in hand, or the one suggested (core_26), and the lesson book opens as before.

## TODO

- **Built (plain, d338's application layer):** `playerRoads` (`core/plans/playerRoad.ts`: the default plan of the teacher's pieces, then each plan the curriculum lists or an opened assignment gives, the teacher's own copy over a shipped plan; a plan with no nodes passed over), `roadLayout` (`core/layout/road.ts`: a column a step of needs, a closed group one node with its count, paged by columns at the suggested step's page), `roadPicture` (`game/ui/sharp/roadShapes.ts`: sharp rings and symbols, numbers only), `RoadScene` (`road`: every node a button, its name only in the tooltip; arrows and Left/Right page, a numbered button a plan, Enter opens the suggested node, Esc the room) and the room's map (`ProfileDashboardScene.pieceStrip`: with a road its press pulls out `RoadScene`, a piece node there takes the piece in hand and opens its stages on the piece map, Back returning to the road; the gold mark at the strip's corner is the suggested node, `nextStepMark`). The room puts a milestone's prize into the backpack once the road counts it done (`givePrizes` in `core/plans/prize.ts`, only items the catalogue knows). Tests: `playerRoad.test.ts`, `road.test.ts`, `roadShapes.test.ts`, `tests/e2e/road.spec.ts`.
- A test node and a link's gate open the test (core_16's test screen, `openRoadNode`, `openTest`), and the tucked map's mark opens a link's test when it is the step to take next (`openSuggested`).
- A review node opens Kiur's asking (ft_1_46's screen) with the due cards of the topics it reviews (`reviewTopics` in `src/core/plans/review.ts`: the nearest lessons before it, through the pieces between, a group by what it holds; with nothing before it, every lesson of its plan that does not wait for it), and leaving goes back to the road; it is done once every topic it reviews holds a card and none is due (`cardTopics`, `PlayerRoadInput.cards`). The first steps plan holds one. With nothing else to say on the day's first visit, Kiur names the next step of the first plan of lessons and tests (`roadOffer`; the teacher's pieces are offered by the telephone and his reminders already), and his line read to the end opens it (rule 5).
- `AX-3 provisional:` a review's topics as above; a review with no card due opens the lesson book, and so does a test whose spec the game does not ship; a milestone's press shows its prize beside it; the plan's own `x` and `y` are not read (the plans desk writes none: its boxes hold no places, ft_1_43); where the chart hangs.
- TODO(painter, R2): the road painted on the room's map, tucked and pulled out flat on the table as the piece's map is (ft_1_62's two states), its nodes and links drawn from data as sharp symbols (d338).
