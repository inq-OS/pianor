---
id: "ft_1_47"
title: "The skill chart: a radar of what the student can do"
scope: "A radar chart of the skill axes (reading, first sight, rhythm, technique, ear, theory, repertoire) from core_14: a solid shape of the best values, which never shrinks, and a dotted ring of today's values as recall fades; on the teacher's screen; the student sees the same axes as skills with levels (ft_1_79)"
effort: "simple"
status: "built: fed from the knowledge document (core_14) with today's estimate for axes it has not measured"
completeness: 90
depends_on: ["core_14", "ft_1_20", "ft_1_26"]
---
# ft_1_47: The skill chart

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). One picture of where the student stands across the parts of musicianship that graded exams test separately (pieces, technique, sight-reading, ear, theory).

AX-2.2: every value comes from evidence; AX-1.1: the solid shape never shrinks. AX-0: an axis opens the trainer or lessons that raise it.

## Rules

1. **Axes** from a new content/curriculum/skills.json (core_14 rule 5), six to start and first sight ([ft_1_49](ft_1_49-first-sight.md)) since, more by content only.
2. **Two shapes:** the solid shape of each axis's best value (never lower), the dotted ring of its current value (recall strength); the gap between them is what to review.
3. **Where:** the teacher's screen, per player. On the player's card the axes are skills with levels ([ft_1_79](ft_1_79-six-skills.md)), so one number never stands beside another for the same thing; first sight is on the chart only, its XP is reading's.
4. **An axis's feeder:** the trainer or the road's due cards for it, which its skill on the player's card opens.
5. **The picture** is a pure layout in `src/core/layout/` (plain shapes, no library), drawn by Phaser in the game and SVG in the studio.
6. `AX-3 provisional:` until core_14 is built, the chart may be fed from what exists (note-name and chord trainer XP, ear points, pieces retained, learning tests), each axis marked as estimated on the teacher's screen.

## Acceptance criteria

- **ft_1_47.AC1** The chart draws one axis per entry of the skills table, each 0..100 from core_14.
- **ft_1_47.AC2** The solid shape never shrinks; the dotted ring may.
- **ft_1_47.AC3** Every axis names what feeds it (`standChoices.test.ts`).

## TODO

- **Built (rule 6):** `core/progression/skillChart.ts` (six axes from the attempt log, the trainer counters and learned pieces; best replayed from the log so it never falls; `SKILL_RULES` hold the AX-3 provisional numbers), `core/layout/skillChart.ts` (the radar's geometry), `game/ui/pixel/skillArt.ts` (the picture, light on the card, ink on the paper) and `TeacherSkillsScene` (the toolbar's Skills: a line an axis, now / best). Tests: `skillChart.test.ts` in both folders, `tests/e2e/skill-chart.spec.ts`.
- **Built (rules 1, 4):** `knowledgeSkillChart` (`core/progression/skillChart.ts`) draws one axis per entry of `content/curriculum/skills.json`, its best from `skillBest` and its current value from `currentSkills` (faded by recall); `ProfileService.skillChartOf` reads it for the teacher's page. Each axis's `opens` in the table names what trains it (`feederScene` in `game/room/standChoices.ts`: a stand trainer, or `piano` for the piece list). `AX-3 provisional:` an axis the document has not measured yet (best 0) shows the estimate of rule 6, marked `~` on the teacher's page; the estimate's best is the floor of a measured axis's best, so the shape does not shrink when the chart moves over (AC2). Tests: `skillChart.test.ts`, `standChoices.test.ts`, `tests/e2e/skill-chart.spec.ts`.
- TODO(R3): a clearer Pieces symbol (it reads like Theory's book at this size) and a larger ear; move `SKILL_RULES` into skills.json with core_14.
