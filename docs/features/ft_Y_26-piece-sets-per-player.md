---
id: "ft_Y_26"
title: "Piece sets per player"
scope: "Named sets of the pieces the characters play, level by level, made on the admin's character dashboard (for example a harder set for a student who already has lessons elsewhere, a gentler one for a student who learns alone), one set given to each player; a player meets the set's pieces in place of the device's defaults, and the teacher's cast still goes over them"
effort: "medium"
status: "planned: the seam is built (the cast is merged in layers, ft_1_50, d342)"
completeness: 0
depends_on: ["ft_1_50", "ft_1_37", "core_08"]
---
# ft_Y_26: Piece sets per player

Planned: two students start at the same level 1 but not at the same place. One who already has lessons elsewhere would race through most level 1 pieces, so their pieces should be harder; one who learns alone starts simpler. Index: [FEATURES.md](FEATURES.md). Decision: [d342](../decisions/game.md#d342).

## Rules (planned)

- A **piece set** has a name and, per character, a piece for each level it teaches (and so may make one level harder without the others), in the shape of the cast's settings. The admin makes, renames and removes sets on the character dashboard ([ft_1_50](ft_1_50-character-dashboard.md)), and gives each player one set or none.
- The record of the device's defaults (`pianor-admin/cast`) gains the sets and the players' choices as optional fields, with no version step (d069.3).
- A player meets the layers merged (`layeredCast`): the device's defaults, then their set, then the teacher's cast for them. Nothing is locked: a set only chooses which pieces the characters bring (no level locks anything, d113).
- AX-1: the harder set is the one a strong player gets; the difficulty points (core_08, d157) order the pieces, and the dashboard shows them.

## Acceptance criteria

- **ft_Y_26.AC1** [human] The maintainer says whether the sets cover what the players need before it is built.

## Parts

- TODO(R3): build it when the maintainer asks: the sets on the dashboard, a piece per level in the cast's settings, the player's choice, the layer in `layeredCast`.
