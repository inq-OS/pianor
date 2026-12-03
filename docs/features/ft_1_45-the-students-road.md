---
id: "ft_1_45"
title: "The student's road: the plan drawn as nodes and links"
scope: "The student's assigned plan drawn as a road of nodes and links, first as a chart on the room's wall that opens it full screen, later on the sea chart and the island too: each node shows its kind and state by symbols (done with its medal, ready, suggested, due, ahead), a link shows its test; a press opens any node; the next suggested node is one press from the room"
effort: "medium"
status: "planned: designed in the curriculum programme; nothing built"
completeness: 0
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

- TODO(builder, R3): after core_16 slice 2; previews and the ergonomics review first (d293).
- TODO(painter, R3): the chart on the room's wall: where on the wall it hangs and its look, painted in the room's manner (d111); the road on it is drawn from data over the painted frame.
