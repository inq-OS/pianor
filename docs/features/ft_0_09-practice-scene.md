---
id: "ft_0_09"
title: "Practice scene"
scope: "Practice screen, results and stars, end-to-end tests"
effort: "done"
status: "done; playtest open (Human)"
completeness: 100
---
# ft_0_09: Practice scene

Index: [FEATURES.md](FEATURES.md).

Pick a piece, play it in Wait mode with the staff on a mock or real keyboard, gentle feedback, a results screen with stars (combines ft_0_05 to ft_0_08). Built in two slices, ft_0_09a (thin slice: one chart, staff, Wait mode, no audio; d013) and ft_0_09b (audio, results, full flow; d289). The real-keyboard playtest is open.

## Rules

1. **Focus: the staff alone.** The Focus cell in the strip (four corner arrows pointing outward, last before More, its key K in its tooltip; not in the intro's lesson) or K shows the staff alone on the whole screen: the strip, the door, the gear, the piano's and backpack's pictures, Kiur and his bubble, the song map, the stats pane and the ramp panel are gone, and the staff is laid out again for every row at the player's own lines setting, so the notes grow; only a faint sign of the way back stands in the paper's top right corner (four corner arrows pointing inward, 40% solid), which is no button. The play goes on as it was: the piano keys, the judging, the cursor, the hints that are on, the marks and the beat lanes. A click or a tap anywhere brings the rest back and does nothing else (no bar, button or bubble under it is pressed), except in the first 300 ms after entering, so the second click of a double click on the cell stays in the focus; K and Esc bring it back too, Esc before any other meaning; a piano key never does. The focus lasts through the restarts of this visit (a lap, a tempo change, a learning run) and ends with the visit (the score screen, the door); it is never saved. AX-3 provisional: the cell's place, the K key, the sign's place and faintness, and the 300 ms. TODO(R2): confirm them with the maintainer after the ergonomics review.

2. **The piece's title and composer.** Over the staff, in the strip's room between Kiur and the page buttons, the piece's title stands centred (a section's title, cut to the room, gives way to the piece's own), and its composer, smaller, under it, ending where the title ends; a piece with no composer (folk, our own) shows the title alone. Both give way while Kiur's bubble says something, and the focus (rule 1) hides them with the rest. AX-3 provisional: in the strip, where they cost the staff no room, rather than on the paper as a printed score has them; TODO(R2): the maintainer's pick between the strip and the paper.

## Acceptance criteria

- **ft_0_09.AC1** A Playwright test plays a whole piece with the mock keyboard and checks the results screen.
- **ft_0_09.AC2** A screenshot test covers the staff at two sizes.
- **ft_0_09.AC3** Hints (note names, finger numbers) toggle and are recorded in results.
- **ft_0_09.AC4** A real-keyboard session with the student, written up as a session file in `docs/playtests/`. [human]
- **ft_0_09.AC5** The Focus cell (its tooltip naming K) gives the staff every row of the screen with nothing drawn round it but the faint sign, a double click on the cell stays in the focus, and a click anywhere (on a bar, where the door stood) brings the rest back without pressing what is under it.
- **ft_0_09.AC7** The practice strip shows the piece's title, and under it its composer when the meta file names one; Kiur's bubble saying something hides both, and they come back when it is empty.
- **ft_0_09.AC6** In the focus the piano keys are played and judged and the focus stays (also over a start again); Esc brings the rest back before it goes to the door.
