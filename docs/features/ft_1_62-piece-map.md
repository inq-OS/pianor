---
id: "ft_1_62"
title: "The piece map: the piece in hand and its gates"
scope: "The student's piece in hand lies as a flat strip at the foot of the warden's room with its title and a packed roadmap of gates, one per built Learn layer; the lit next gate starts its layer for the piece in one press, any other press pulls the piece's map out over the room: the gates with their state, medal and own numbers, the prize row, and a swap to another piece. Nothing is locked; the map is a torn paper laid flat as on a table, tucked half off the room's foot and pulled out over its lower middle"
effort: "large"
status: "slices 0 to 3 built as a trial: the rules, the gates from data, the pulled-out map, the strip in the room with the piece in hand kept per player; the paper tucked and pulled out painted, flat as on a table, with its pull-out; the map's stages inked as a strategic map with the player's totem, the strip's gate marks still plain; slice 4 (Pulse, ft_1_64) playable from its gate, its time signature in the prize row; the later layers open"
completeness: 40
depends_on: ["ft_1_32", "ft_1_18"]
---
# ft_1_62: The piece map: the piece in hand and its gates

Release R2. Index: [FEATURES.md](FEATURES.md). Where it lives: [pillars.md](../architect/pillars.md) section 2.6 (the warden's room). The layers are the TODO "Learn masters one piece in layers" of [ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md).

The maintainer asked for it: the student grinds one piece for days, so the walk Kiur, Learn, the book, the piece every day is too long, and the room shows nothing of how far that piece has come. The school's set pieces, the hardest work, become the most visible and the most game-like thing in the room, each its own scoped minigame. The maintainer chose the trial shape: a flat strip at the room's foot over the floor as painted, no repaint, the strip showing only the title and a packed roadmap, a press pulling the map out into the detailed view.

AX-0: every gate is a way to read and play the piece more. AX-1: the suggested gate is the next layer not won; nothing is skipped by it and nothing is locked. AX-2: the map is objective (medals won, true numbers), and the strip brings the student back to the piece in one press.

## Rules

1. **The piece in hand.** One piece per player: the piece last opened in learning through the room's empty sheet, a gate, the teacher's call, or picked on the map's swap (in the book or on a song page). A piece learned from Kiur's board in the room is a one-off: it leaves the piece in hand as it is (`takesInHand` in `src/core/learn/pieceMap.ts`) (`inHand` in the profile, an optional field, d069.3). Before any is chosen, the teacher's week piece (the assigned piece with the nearest due day not past, `weekPiece` in `src/core/exchange/picker.ts`) lies there; with neither, the strip is an empty sheet (an open music book and a plus) that opens Kiur's Learn book. A piece no longer in the library is as none. `AX-3 provisional:` the student's own last choice wins over a newer week piece (`pieceInHand` in `src/core/learn/pieceMap.ts`). TODO(R2): the week piece as a mark on the map's swap control.
2. **Layers as data.** The Learn layers are a list in order (`LEARN_LAYERS`): notes, pulse, touch, home, ear, read ahead, hands, each with its prize. Only a built layer gives a gate, so a gate is never dead; the pulled-out map sketches in a stage for each layer still to come (the maintainer's call, rule 6), which is not pressed. Built now: notes (the clef, ft_1_32).
3. **Gates, never locks.** A gate is numbered by its place among the built layers and has a state: won (its medal: gold, silver or bronze), started, or ahead. The next gate is the first in order that is not won (`AX-3 provisional:`, no more director than that; choosing bars inside a layer stays with the Autotrainer, ft_1_35). Every gate opens its layer for the piece with one press, whatever its state; a won Notes gate learns the piece again (ft_1_32 rule 23).
4. **True numbers, no words** (d312). Under a gate on the map are its prize and its own measured numbers. Notes: the bars secured of the piece's bars, as one dot per bar filled when secured for a piece of up to 16 bars (so the count never reads as a time signature beside Pulse's prize), as one filled bar for a longer one (TODO(painter, R2): a plain track and fill until painted) (a learned bar is one with its quarter in the prize column) and, once measured, the piece's own tempo (`♩84`, the baseline of ft_1_32 rule 8).
5. **The strip.** At the room's bottom middle, the map lies tucked half off the screen: a torn paper (the staff's sheet, d119; the adventure layer) laid flat as on a table and seen from above at an angle, never held up in front of the eye, and lying slightly turned, its far edge rising to the right (the maintainer's call; `core/layout/table.ts`). It is drawn as an old chart, not bare paper: a slightly rough skin, a compass rose, fold lines, faint rhumb lines and wear, its far left corner curled a little up off the table (the maintainer's call; `paint/mapPaper.ts`), with written on it in the application look (d338) the piece's title on one line and its gates in small, numbered, won ones in their medal, the next one lit with a play triangle in place of its number. A press on the lit gate (its press reaches a little past its mark, and it is the strip's first keyboard stop) starts its layer for the piece; a press anywhere else on the strip pulls the map out. With every gate won none is lit and the whole strip pulls the map out. The strip leaves the room's objects, Kiur on the bed, the telephone and the doorway free. The room's other ways in stay as they are (Kiur's Learn and Tug, the piano's book); the strip is a shortcut and a display, never the only way.
6. **The map.** Pulled out over the room's lower middle, from the books at the left to the pile of sheets at the right, drawn up from where it lay tucked (at once with reduced motion), the same paper flat and turned on the same table, what is on it going through the table's view (words upright on the sheet, turned with it, only smaller further off): the title, the prize row along the top (one place per built layer, its prize in its medal once won), the gates in order as a strategic map's places (the maintainer's pick): each inked on the paper as a hill with a landmark, joined by a dashed trail that zig-zags from stage to stage, its number in a seal (in its medal once won), and on the next one, in place of its landmark, the player's totem standing up off the map (driftwood, a brass treble clef, carved waves, rope: of the sea and of music), a blue ring round its foot, pressed to play; after the built gates, a stage sketched in for each layer not built yet (a dotted hill with a bare stake, no number, never pressed); round it all an inked frame, and terrain over what the marks leave free (a coast, the sea's waves, a ship and a serpent, ridges, trees and grass); and the swap control. Back, or a press on the room over it, rolls it up into the room.
7. **Into a layer and back.** A gate pressed on the map opens its layer for the piece; Back, or the piece learned (after the clef lands in the book), returns to the map. The lit gate pressed on the strip returns to the room the same way.
8. **Swap.** The swap control opens the piece book titled for the piece in hand; the piece picked becomes the piece in hand and the map comes back with it. The old piece keeps everything it won.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | This file, the rules from the maintainer's choice (built) | small |
| 1 | Core: the layers as data, the gates of a piece from its progress, the piece in hand; tests first (built) | small |
| 2 | The map screen: gates from data, a gate opens its layer, Back returns to the map, the swap (built) | medium |
| 3 | The strip at the room's foot: the piece in hand kept per player, the packed roadmap, the lit gate, the pull-out (built, a trial) | medium |
| 4 | Layer 2 Pulse, its gate and prize: its own feature, [ft_1_64](ft_1_64-learn-pulse.md) (d369) | large |
| 5 | The prize row on the piece book's cards; the same map read only for the teacher and a superuser (as ft_1_32 rule 10) | small |
| 6+ | One slice per further layer: touch (with ft_1_60), ear (with ft_1_10), read ahead (First sight, ft_1_49), hands, home | medium to large each |
| P0 | The painter paints the strip as a map tucked half off the screen's foot, and the full map pulled out over the room's lower middle, flat as on a table (built: the paper, the pull-out, the stages and the totem on the map; the strip's marks to come) | large (art) |

- TODO(R2): the pulled-out map's stats and trinkets (the maintainer's sketch: stats at the lower left, trinkets at the lower right of the paper).
- TODO(R2): the pulled-out map as a layer of the room, so the room lives on under it (its fire, visitors, the desk at work); the map's screen draws the room's still picture under it now.
- TODO(painter, R2): the map rolled back down into the room on Back (it is drawn up only now).
- The map holds the student's road too (d329, ft_1_45, built plain): with a road the strip pulls out the road screen, where a piece opens this piece map; TODO(painter, R2): the road drawn on the pulled-out sheet itself, flat on the table as the piece's map is.
- TODO(painter, R2): the strip's gate marks in the map's look (inked hills and the totem, small); they are plain shapes in `pieceMapShapes.ts` now.
- TODO(painter, R2): a landmark of its own for each layer; `AX-3 provisional:` a stage's landmark goes round a short list (tower, lighthouse, hut, grove) by its place on the road (`paint/mapStages.ts`).
- TODO(painter, R2): the prize row's symbols per layer: the clef and Pulse's time signature exist (`clefPrize`, `signaturePrize`); the later layers' prizes to come.
- TODO(R2): the planning room picture that holds every school piece as its own map, after the maintainer confirms it and names its place in the warden's house (KERI-TODO).
- TODO(R2): the ergonomics review's further points: a long title is cut on one line (its whole in the strip's tooltip and on the map; two lines would need a taller strip); the strip's own pressed and focus look as the corner buttons'; with many gates the lit one stays the largest mark; the week piece's mark on the swap (rule 1).
- The strip does not become a table: the maintainer chose the tucked and pulled-out map.

## Acceptance criteria

- **ft_1_62.AC1** The piece in hand is the student's last chosen piece, else the teacher's week piece, else none; a piece missing from the library is as none.
- **ft_1_62.AC2** Only built layers give gates, numbered in order; a gate is won with its medal, started or ahead; the next gate is the first not won, and none once every gate is won.
- **ft_1_62.AC3** The Notes gate counts the bars secured of the piece's bars and shows the piece's own tempo once measured.
- **ft_1_62.AC4** A piece opened in learning becomes the piece in hand and is kept in the save; an old save without it loads as none.
- **ft_1_62.AC5** The room shows the piece in hand as a strip at its foot with its title and gates, clear of the room's buttons; with no piece in hand an empty sheet that opens Kiur's Learn book.
- **ft_1_62.AC6** The lit gate on the strip opens the piece in learning, and Back returns to the room.
- **ft_1_62.AC7** A press elsewhere on the strip opens the map; a gate there opens its layer for the piece, Back from it returns to the map, Back on the map to the room.
- **ft_1_62.AC8** The map's swap opens the book for the piece in hand; the piece picked becomes the piece in hand and the map shows it.
- **ft_1_62.AC9** A piece learned from Kiur's board in the room leaves the piece in hand as it is; the swap also takes a song's piece from its song page.
