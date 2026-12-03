---
id: "ft_1_45"
title: "The student's road: the plan drawn as nodes and links"
scope: "The student's assigned plan drawn as a road of nodes and links, first as a path page in the lesson book, later on the sea chart and the island: each node shows its kind and state by symbols (done with its medal, ready, suggested, due, ahead), a link shows its test; a press opens any node; the next suggested node is one press from the room"
effort: "medium"
status: "planned: designed in the curriculum programme; nothing built"
completeness: 0
depends_on: ["core_16", "ft_1_39"]
---
# ft_1_45: The student's road

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). The lesson book is the map of everything (d303); the road is the teacher's route through it.

AX-0: the road is one press from the keys and never stands between the student and playing. AX-2: symbols and counts, no sentences (d312); a medal shows what was played.

## Rules

1. **Where.** `AX-3 provisional:` a path page in the lesson book, the first page it opens on when the player has a plan; the book's areas stay behind it. The sea chart ([ft_Y_16](ft_Y_16-sea-chart-beyond-keri.md)) and the close-ups ([ft_1_38](ft_1_38-close-ups-on-keri.md)) may draw the same road later (a group an islet, a test a crossing).
2. **Nodes** are drawn from the plan's data (no picture per node), by kind (a book for a lesson, a clef for a piece, a gate for a test, a circling arrow for a review, a chest for a milestone) and state from core_16's road: done (its medal's colour), ready, suggested (Kiur's mark beside it), due (a count of due cards or the days left), ahead (opened before its needs: a neutral sign, never one that reads as forbidden or faint), open.
3. **Links** are drawn as lines; a `needs` link solid, a `suggests` link dotted, a test a small gate on the line, filled when passed.
4. **Any node opens** with one press, whatever its state (d305). A test opens as a check; a review as the due cards.
5. **From the room** the suggested node is one press (the lesson book's stand, and Kiur's offer as with pieces, ft_1_27).
6. **A long plan** scrolls along its groups; a closed group is one node with its count done.

## Acceptance criteria

- **ft_1_45.AC1** Every node of the assigned plan is drawn with its kind and its state from the road, and every node opens with one press.
- **ft_1_45.AC2** The suggested node is marked, and is one press from the room.
- **ft_1_45.AC3** No sentence is drawn on the road; states are symbols and numbers only.
- **ft_1_45.AC4** A player with no plan opens the lesson book on its areas as before; the path page is first only for a player with a plan.

## TODO

- TODO(builder, R3): after core_16 slice 2; previews and the ergonomics review first (d293).
- NEEDS-HUMAN: where the road lives first: a path page in the lesson book (provisional), the island and the sea chart from the start, or a chart on the room's wall.
