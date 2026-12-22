# The interface: the painter's notes

The game has no band: actions sit in the bubble round the pointer, pinned things on a slim strip, and what the student holds in the backpack ([ft_1_20](../../../docs/features/ft_1_20-action-and-inventory-strip.md), d282); the painter's work on them is tagged there. This note keeps what was measured of the 1991 band and the warm palette every screen's frames are drawn in.

Pictures are in the painter's local folder, never in git (d223).

## What the band of 1991 measures (from the screenshots, 320 x 200)

| Part | Size | Look |
|---|---|---|
| The band | 56 of 200 rows | black ground, cut off from the picture by nothing but the change of colour |
| Sentence line | 8 rows | one line, centred, in the letters' violet |
| Verbs | three rows of 16, three columns of unequal width, 143 wide in all | words, left in their cell; a dark violet cell, violet letters, the chosen verb brighter |
| Arrows | a column about 14 wide | two cells, one over the other |
| Items | four by two, each about 40 x 24 | larger and richer than anything in the picture, a dark line round each, a glint; the cell's ground stays dark |

## A thing pointed at

A thing that can be clicked shows a contour under the pointer: a light line two fine pixels wide with a dark one (the room's ink) outside it, so it reads on white plaster and on dark wood. It comes from the room's group layer (`layers.group` in `paint/painter.ts`; the groups are `G` in `keri/roomSet.ts`; ft_1_20.AC14). Later each such thing has two states that change on hover (the piano lid opens, the door opens): each state is the room painted once more with one thing changed, and only the pixels that differ are kept.

## The palette and the looks

- **The palette** has 79 colours: 53, Kiur's 16, and 10 for the warm screens. `night`, `panel`, `panelLight`, `panelDark`, `dim` and `lock` are warm browns (0x2b1e17, 0x4b3625, 0x6d5136, 0x35261b, 0xcdb894, 0x6a5440); `groove` 0x1e1410 is the line cut round every panel, then `panelLit` 0x644a30, `honey` 0xdcbc82, `honeyDark` 0x8a6c44.
- **Cold tones used as paint keep names of their own**, so nothing painted changes: `duskDeep`, `duskDark`, `dusk`, `duskLight` (the portrait in the room, the room's palette) and `silverDark`, `silver` (the silver rank, the portrait's hair, the mug's steam, Kiur's "z").
- **The looks** (`LOOKS` in `frames.ts`): a panel is the board with `groove` round it; a button is the palette's brown ramp; a card is the board with a `honeyDark` line, `honey` under the pointer; gold stays for what is on, cream for the bubble. The shadow under the screens' letters and the edge of a bar are `groove`, not the navy `ink`. The page's own ground (`main.ts`, `index.html`) is `night`.
- **Left as it is, on purpose:** the staff (paper, ink, the blue pointer, the blue duration helpers, and the settings pictures that show them), the name field of the piece maker, the dots and lines of the results and analyse graphs, the rank colours, the navy `ink` outline of every sprite.
- **Tests:** `art.test.ts` holds every sprite ramp's mid shade off from `dusk`, `duskLight`, the ground and from `night` and `panel`; `frames.test.ts` holds the looks.
