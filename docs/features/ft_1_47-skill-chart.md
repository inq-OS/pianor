---
id: "ft_1_47"
title: "The skill chart: a radar of what the student can do"
scope: "A radar chart of the skill axes (reading, rhythm, technique, ear, theory, repertoire) from core_14: a solid shape of the best values, which never shrinks, and a dotted ring of today's values as recall fades; on the player's card in the room and on the teacher's screen, with each axis opening what feeds it"
effort: "simple"
status: "first slice built on today's data (rule 6: the card and the teacher's Skills page); core_14's skills table and axes are built, the chart is not yet fed from them"
completeness: 30
depends_on: ["core_14", "ft_1_20", "ft_1_26"]
---
# ft_1_47: The skill chart

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). One picture of where the student stands across the parts of musicianship that graded exams test separately (pieces, technique, sight-reading, ear, theory).

AX-2.2: every value comes from evidence; AX-1.1: the solid shape never shrinks. AX-0: an axis opens the trainer or lessons that raise it.

## Rules

1. **Axes** from a new content/curriculum/skills.json (core_14 rule 5), six to start, more by content only.
2. **Two shapes:** the solid shape of each axis's best value (never lower), the dotted ring of its current value (recall strength); the gap between them is what to review.
3. **Where:** the player's card (the shield in the room opens it, ft_1_20.AC13) and the teacher's screen per player. On the card, numbers by each axis's symbol, no words (d312).
4. **An axis pressed** opens its feeder: the trainer or the road's due cards for that axis.
5. **The picture** is a pure layout in `src/core/layout/` (plain shapes, no library), drawn by Phaser in the game and SVG in the studio.
6. `AX-3 provisional:` until core_14 is built, the chart may be fed from what exists (note-name and chord trainer XP, ear points, pieces retained, learning tests), each axis marked as estimated on the teacher's screen.

## Acceptance criteria

- **ft_1_47.AC1** The chart draws one axis per entry of the skills table, each 0..100 from core_14.
- **ft_1_47.AC2** The solid shape never shrinks; the dotted ring may.
- **ft_1_47.AC3** Pressing an axis opens what feeds it.

## TODO

- **Built (rule 6):** `core/progression/skillChart.ts` (six axes from the attempt log, the trainer counters and learned pieces; best replayed from the log so it never falls; `SKILL_RULES` hold the AX-3 provisional numbers), `core/layout/skillChart.ts` (the radar's geometry), `game/ui/pixel/skillArt.ts` (the picture, light on the card, ink on the paper), the chart on the player's card beside the stats (numbers by symbols, `~` for estimated) and `TeacherSkillsScene` (the toolbar's Skills: a line an axis, now / best). Tests: `skillChart.test.ts` in both folders, `tests/e2e/skill-chart.spec.ts`.
- TODO(builder, R2): rule 4 (an axis pressed opens its feeder).
- TODO(builder, R3): a clearer Repertoire symbol (it reads like Theory's book at this size) and a larger ear; the numbers are on the outer side of each symbol; move `SKILL_RULES` into skills.json with core_14.
- TODO(architect, R3): set `SKILL_RULES` (window 10, minimum 3 plays, half-value points) from the first players' data.
