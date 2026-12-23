---
id: "ft_1_08"
title: "Organic menus: staff-line vine, icon buttons, a real room"
scope: "Softer, more musical menus in three slices: a vine whose stalks are staff lines in the screen corners of the menu screens; icon buttons with a delayed tooltip; the player room as a real room whose objects are the buttons"
effort: "done"
status: "built: slices 1 to 5 (icon buttons, the room as objects, the room lives, the stand panel); the maintainer's look on the laptop (AC8) open"
completeness: 100
depends_on: ["ft_0_13", "ft_1_07", "ft_0_18"]
---

# ft_1_08: Organic menus: staff-line vine, icon buttons, a real room

Softer, more musical menus: icon buttons with a delayed tooltip, and a player room whose objects are the buttons (preview B chosen). Index: [FEATURES.md](FEATURES.md).

## Rules

1. Slices: 1 vine corners, 2 icon buttons and tooltip, 3 the room as a real room, 4 the room lives, 5 the stand panel (AC11). All built.
2. The room is one painted picture ([d111](../decisions/art.md#d111)); nothing is laid over a painting. Placement is `core/layout/room.ts`, unit tested at 320 x 180 (d110), 342 x 192, 384 x 216 and 400 x 225 cells.
3. The room's objects are the buttons (AC7). Today they are the piano (practice songs, key `room.piano`, "Klaver"), the door (the map of Keri) and the stand (the easel, key `room.stand`, "Exercises", "Harjutused"). All non-piano trainers and minigames go through the stand. The book on the lectern is hidden (art and layout stay). Name, level and XP are at the top left, Settings and Quit are icon buttons at the top right.
4. Reduced motion is `config.theme.reducedMotion`, set by `?motion=still`. The system setting is not read (d127: the scenes move even where Windows animations are off). No in-game switch yet.
5. The name bubble's 0.6 s delay runs on the game's clock, which runs slow when the frame rate drops (software WebGL), so end-to-end tests wait for it generously.
6. Not on the book. Free packs for later screens are mapped in the `use-free-art-packs` skill; level badges belong to the rank diploma. Tablet check of label-less room objects: Later pool.
7. Not verified (needs human, AC8): the look on the laptop's real screen and the screenshot baselines of the room (slice 4 changed it; needs the "Update screenshot baselines" workflow).

## Acceptance criteria

- **ft_1_08.AC4** `PixelButton` takes an optional icon (a kit bitmap): icon and short text where the text fits, the icon alone only where it does not. Icons: piece maker, free play, new player, credits, admin, settings, quit; from the Kenney 1-Bit Pack (CC0) mapped to the palette with the ink outline (d084), each in `docs/assets.md`. (`iconArt.ts`, `PixelButton` `icon` and `iconOnly`; tests `iconArt.test.ts`, `icon-buttons.spec.ts`, `button-fit.spec.ts`.)
- **ft_1_08.AC5** A tooltip with the button's full text (a string key) appears after the pointer rests about 0.6 s and goes when it leaves; never the only way to know what a button does (tablets have no hover), except the room's objects (AC7). Settings and Quit in the room are icon-only (gear, door with an arrow). (`PixelButton` `tooltip`, `core/layout/tooltip.ts`, `icon-buttons.spec.ts`.)
- **ft_1_08.AC6** The player room (`ProfileDashboardScene`) is the warden's living room on Keri ([ft_1_18](ft_1_18-keri-island.md).AC3): piano between two sea windows, lighthouse window on the left wall, fireplace and door on the right wall, the bed with Kiur for the sofa; the chest under the lighthouse window keeps a quiet spyglass and a rolled chart. Its buttons are the piano, the door and the stand; the ear trainer (ft_1_10) is reached only through the stand (AC11). (`core/layout/room.ts`, `room.spec.ts`.)
- **ft_1_08.AC7** The room's objects are the buttons. Arrow keys move between them (ft_Y_13) with a clear highlight; an object's name shows in a bubble above it on hover and with keyboard focus, not all the time (revisit after a tablet playtest). (`PixelButton` `picture`, `tooltipBox` `above`, `room.spec.ts`.)
- **ft_1_08.AC8** [human] The maintainer looks at the menus and the room on the laptop (1920x1080 at 125%) and on the screenshot baselines (d289).
- **ft_1_08.AC9** AX-3 provisional: the room lives (details wait for the maintainer's look). Painted, not swapped palette colours (d111): the stove's light is three whole looks of the room that breathe, the flames lick behind the stove's glass in one smooth loop of drawings (ft_1_19.AC11), the sea glints in the windows softly in no set rhythm, dust drifts in the window's light by day, window light on the planks is warm in dawn and day and cool at dusk and night (ft_1_14), the tea steams on the piano in short wisps the game draws as it runs (blocks of two by two, gone before they reach what stands behind the mug), the metronome ticks on the piano at 60 bpm, the note plant stands on the desk and Kiur breathes on the bed in breaths of uneven length, a "z" floating up with each breath out (`src/game/ui/pixel/wisps.ts`; mugs steam and Kiur sleeps with a rising z). None of it is a button or covers one; nothing is saved; with reduced motion everything stands on its first frame. (`src/game/ui/pixel/keri/roomLife.ts`, `roomPicture.ts`, `src/game/motion.ts`, `room.spec.ts`.)
- **ft_1_08.AC10** A private portrait ([d107](../decisions/art.md#d107)). When the build machine has `private/room/portrait.json` (gitignored; rows of letters with a legend of palette colour names, at most 66 x 80 fine pixels with its frame), the room shows it in the portrait's place; otherwise, and whenever the file is not a sound picture, the drawn portrait. It hangs over the piano; a wider one moves left, clear of the rank shield. The repository ships no private picture. (`src/game/room/privatePortrait.ts`, read by `tools/vite-keri.ts`; rule in `core/layout/room.ts`.)
- **ft_1_08.AC11** AX-3 provisional: the stand opens every trainer and minigame that is not the piano. Pressing it opens a panel over the room (no new scene, nothing darkens the picture) with one picture per trainer the player can open now: the note-name trainer (ft_0_17, a note in a spyglass's cross hairs) and the ear trainer (ft_1_10, an ear with sound running into it). No locked pictures (AX-2: a tease can be added later). A picture's name is a string key shown in the delayed bubble, never as text under it. Esc, Back or a press outside closes the panel; while open the keyboard reaches only its pictures. The choices are one data list (`standChoices.ts`), so a new minigame is one entry. Three pictures to a row, four once the rows would reach the small buttons along the room's top. (`core/layout/standPanel.ts`, `standArt.ts`, `src/game/room/standChoices.ts`; e2e in `room.spec.ts`, `note-trainer.spec.ts`, `ear-trainer.spec.ts`.)
