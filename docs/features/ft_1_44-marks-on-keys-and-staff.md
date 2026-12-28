---
id: "ft_1_44"
title: "Marks on the keyboard and the staff, step by step"
scope: "What a lesson or a teacher draws over the staff and the on-screen keyboard: finger marks in slots on each key (five on a white key, three on a black) with number and hand colour, filled from auto-fingering presets; a fade by step so earlier chords dim and the current one is bright with its index; tie lines between the same finger in successive chords; arrows, brackets, boxes and free strokes; sounds played but not shown; each step adds to, replaces or fades the marks before it"
effort: "large"
status: "partly built: finger marks on a keyboard at the foot of the lesson screen, step by step (fade, add, replace, ties, rings, the step's index), put on the keys in the studio and filled from the auto-fingering; hidden sounds; the lessons' own marks put on the staff in the studio; arrows, boxes, colours on a head, free strokes and the range setting are next"
completeness: 52
depends_on: ["ft_1_30", "ft_1_12", "ft_0_05", "core_17"]
---
# ft_1_44: Marks on the keyboard and the staff

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). A chord progression lesson shows the first chord's notes and fingers on the keyboard; on the second chord the first chord's fingers dim, the second's are bright, and lines tie each finger to where it goes; on the third the first dims further. The same marks serve the shipped lessons, the teacher's lessons and live teaching.

AX-0: the marks help the student find and finger the notes read on the staff; they never replace the staff (the notes stay on it). Symbols over words (d312): a mark is a number, a colour, a line, never a sentence.

## Rules

1. **Finger slots.** Each key has places for a mark along its length: five on a white key (front edge to between the black keys), three on a black key. A mark is a finger number 1 to 5 in its hand's colour (right and left, colour-blind safe, and the number always shown so colour is never the only cue). `AX-3 provisional:` two marks of different steps on one key take different slots, so neither covers the other; the slot also says where the finger sits (deeper between black keys when the chord holds a black key).
2. **Presets.** Placing a chord fills its marks from the auto-fingering ([ft_1_30](ft_1_30-auto-fingering.md)): a hand, the fingers and the slots by the chord's shape; the teacher drags a mark to another slot or key (it snaps to the nearest slot), or clicks it to step through its key's slots, and changes its number.
3. **Step index.** Each mark belongs to the step that placed it; the current step's index shows by its marks (a small numeral over the group).
4. **Fade.** In a step with `marksMode: fade` the marks of earlier steps dim by how many steps back they are. `AX-3 provisional:` full, then 70, 50 and 35 percent, never below 35 (readable on a projector); a lesson may set its own steps, and the teacher can hide all earlier marks instead.
5. **Tie lines** join the same finger of the same hand from one step's mark to the next step's, drawn faint behind the marks; a finger that stays on its key shows a ring instead (a common tone). Drawn by the layout from the marks; one click on a line turns it off.
6. **Add, replace, fade.** A step's marks add to those before it (`add`, a growing picture), replace them (`replace`, one picture after another), or fade them (`fade`).
7. **Staff marks:** a bracket or box over notes, an arrow from one note to another, a numeral by a note, a colour on a note head, a free stroke (smoothed by perfect-freehand), each in the step that placed it and fading as the keyboard's marks do.
8. **Hidden sounds.** A `sound` block can play notes with nothing drawn (an ear example: progressions that hold the chord being learned), or light what it plays.
9. **One layout.** Marks are laid out by a pure function in `src/core/layout/` from the lesson's data and the keyboard and staff layouts; Phaser (the lesson screen) and SVG (the studio) only draw it. Colours from the palette, each with one meaning in every lesson (ft_1_39 rule 4).
10. **How much keyboard.** A setting: the default is C4 and an octave each way; `auto` shows only as much keyboard as the marks need (one key of margin), so the keys and the marks come out larger; or the player sets the range by hand. A mark off the keyboard gets a symbolic warning: an arrow at that edge with the marks' finger numbers (no words, d312); `keyboardRangeFor` and `marksOffKeyboard` in `src/core/layout/fingerMarks.ts`.
11. **Hand shadow.** A toggle draws a simple grey area over the keys the newest chord's marks span, under the marks, so the teacher shows where the hand sits over the keyboard (`handSpan` in `src/core/layout/fingerMarks.ts`).

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | Previews of the three-chord example (add, fade) on the keyboard and staff; the ergonomics review (d293) | simple |
| 1 | The pure layout: slots, finger marks, fade, tie lines, step index; drawn in the lesson screen | medium |
| 2 | Presets from auto-fingering; staff marks; hidden sounds | medium |
| 3 | Free strokes and the studio's drawing tools (with ft_1_43) | medium |

## Acceptance criteria

- **ft_1_44.AC1** Two marks of different steps on one key are laid out in different slots and never overlap.
- **ft_1_44.AC2** In fade mode a mark from n steps back is drawn at the content's opacity for n, never below its floor; in replace mode it is not drawn.
- **ft_1_44.AC3** The same finger of the same hand in two successive steps is joined by a tie line, and a finger that stays on its key shows a ring.
- **ft_1_44.AC4** A chord placed with a preset gets the auto-fingering's fingers in slots by its shape.
- **ft_1_44.AC5** A sound block marked hidden plays and draws nothing.

## Built

- **The format** (core_17): a `fingers` block holds a step's marks (key, finger 1 to 5, hand, slot) and its `mode` (`add`, `replace`, `fade`); `src/core/lessons/source.ts`. Every step that holds one is one chord of the progression; `LessonRun.fingers()` gives the chords, the step in focus and the mode of the last step that placed marks, and a step with none of its own keeps that picture (`src/core/lessons/run.ts`).
- **The layout** (rule 9): `fingerView` in `src/core/layout/fingerMarks.ts` (slots, fade, ties, rings, step), and `lessonKeys` in `src/core/layout/lessonKeys.ts` lays the keys and the marks in a box, each mark's size letting a key's slots stand apart (AC1), with the fingers of marks off the range named at that edge. Sketched by `npm run art:finger-marks`.
- **The lesson screen** draws the keyboard at the foot of the main area when the lesson has marks, the staff above it: a disc in the finger's colour (`FINGER_COLOURS`, Okabe-Ito) with its number, the step's index small at its corner, older steps faded, ties and rings; a mark off the keyboard is an arrow at that edge with its fingers.
- **The studio** (ft_1_43's desk): the rail's Fingers block; a press on a key puts the next free finger there, a press on a key with a mark moves it to the key's next slot (`pressFingerKey` in `src/core/studio/edit.ts`); the block's tools set each mark's finger and hand, take a mark off, set how the marks before show (fade, stay, go) and fill the marks from the staff's notes (rule 2). A new block on a step with a staff starts from that preset. The stage draws the marks of the steps so far as the lesson screen does.
- **Marks on the staff** (rule 7, the lessons' own kinds): a note chosen on the studio's staff offers every mark that is true from it to the next note, over its chord, on it alone or up to a note the teacher picks (half and whole steps, intervals, chord names, places in the key, scales, cadences); a press puts one on or takes it off, a mark under the pointer is shown faint first, and a false mark is never put (`src/core/studio/staffMarks.ts`). The desk draws them as the lesson screen does, with the same words and colours (`src/game/markText.ts`, `drawMarks` in `src/studio/staffSvg.ts`); a mark the notes no longer bear out is not drawn.
- **Presets** (rule 2, AC4): `presetFingers` in `src/core/fingering/preset.ts` runs ft_1_30's search over the chords placed before (kept as written) and the new one.
- **Hidden sounds** (rule 8, AC5): a sound block not shown is asked back by ear; nothing is drawn or lit for it.
- `AX-3 provisional:` a step's marks fade the ones before unless it says otherwise; a left hand's mark is a rounded square (shape, not only colour); the keyboard spans C3 to C5 widened to every mark of the lesson; on a step that also lights keys, the stage's key presses go to the finger marks.
- Tests: `src/core/layout/fingerMarks.test.ts`, `src/core/layout/lessonKeys.test.ts`, `src/core/fingering/preset.test.ts`, `src/core/lessons/run.test.ts`, `src/core/lessons/source.test.ts`, `src/core/studio/edit.test.ts`, `src/core/studio/staffMarks.test.ts`, `tests/e2e/studio.spec.ts` (marks put in the studio, played in the lesson screen).

## TODO

- TODO(R3): the staff marks a teacher draws freely (rule 7: box, arrow, numeral of their own, colour on a note head), free strokes and the studio's drawing tools (slice 3).
- TODO(R3): the keyboard range as a setting (rule 10: default, auto, by hand) and the hand shadow's toggle (rule 11) in the lesson screen; both are in the layout.
- IDEA(Later): a mark dragged to another key or slot in the studio (now presses).
