---
id: "ft_Y_13"
title: "Menu by keyboard"
scope: "Move, select and go back in the menus with the PC keyboard (arrows, Enter or Space, Esc), with a visible focus outline"
effort: "medium"
status: "built (focus model, PixelScene support, menu-like screens)"
completeness: 85
depends_on: ["ft_0_06", "ft_0_13"]
---
# ft_Y_13: Menu by keyboard

The PC keyboard moves through the menus, so the player need not reach for the mouse. Index: [FEATURES.md](FEATURES.md).

## Rules

1. **Keys:** the arrow keys move the focus to the nearest enabled button in that direction (wrapping round at the edge), Enter or Space presses the focused button, Esc goes back. The first key pressed only shows the focus outline, so nothing is pressed or moved by surprise and a mouse user never sees an outline. A focus model in `src/core/layout/focus.ts` works on button rectangles and abstract directions (pure, unit tested). On a screen of rows and columns a move keeps its row; over a picture whose things stand in no rows (the room and the map, `FOCUS_LAYOUT.picture`) Left and Right go through the things in their order across the screen, and a corner's sign, or a thing far above or below, comes only when nothing else lies that way (AX-3 provisional: the weights). On the main menu (`FOCUS_LAYOUT.list`) Up and Down go round the names alone, so a step past them never stands on the door that leaves the game; Left and Right reach the corners.
2. **Where it applies:** the menu, pieces list, settings, credits, rundown, and results screens, all `PixelScene` buttons, so one place (`keyboardNavigation` in `PixelScene`) gives every screen the behaviour. A focused button is drawn with a ring of light gold inside an ink line, so it shows on parchment and on a dark ground alike. Screens that already bind Esc keep their own target; credits and both results screens go back to the menu.
3. **Not during play:** on the practice and editor screens the keys have their own meaning, so navigation is off there (practice has its own hotkeys, core_03).
4. **The book:** on the piece list the mouse wheel moves the focus ring along the pieces in reading order (down the left page, then the right), turning the page past its last or first piece; Ctrl + wheel, Page Down and Page Up turn the page and keep the ring's place on it. The first notch only shows the ring. The list stops at its ends and never wraps (`stepItem` in `src/core/layout/paging.ts`).
5. **The piano's own keys** go round the same buttons by another way, a note on each thing and no focus to move: [ft_1_90](ft_1_90-piano-navigation.md).
6. **On to what comes next:** wherever something is over and waits (a round of a trainer or a quest, a lesson's step, a line at the end of an exchange), Space and Enter go on, as the strip's button for it does (`goesOn` of its item), on the screens without a focus too. With a focus outline shown they press what it stands on. While the student plays they do nothing.

## Acceptance criteria

- **ft_Y_13.AC1** The focus model is unit tested: move by direction to the nearest enabled button, wrap or clamp, skip disabled buttons, activate, initial focus, focus kept or reset after a redraw.
- **ft_Y_13.AC2** End-to-end with the virtual EZ-220: from the menu a piece is chosen and the practice screen opened and left again using only the keyboard.
- **ft_Y_13.AC3** The focused button is visible in a screenshot (baseline per platform).
- **ft_Y_13.AC5** In the book the wheel moves the focus one piece a notch across the pages, Ctrl + wheel and Page Down / Page Up turn the page keeping the place, and the browser does not zoom (unit tested in `paging.test.ts`, end to end in `keyboard-navigation.spec.ts`).
- **ft_Y_13.AC6** In the book the arrows reach the page corners, Enter on one turns the page and back with the ring kept on the corner, and the screen keeps drawing with no error (end to end in `keyboard-navigation.spec.ts`).
- **ft_Y_13.AC7** At the end of a round Space brings the next one, on a quest and in a trainer, and never while the student still plays (`endings.spec.ts`, `note-trainer.spec.ts`, `goOnByKey.test.ts`).
