---
id: "ft_1_02f"
title: "Writing a piece by playing, and the new piece card"
scope: "A choice of what a played key does in the piece maker (sound only, a step at the cursor, or in time with the click), a take that writes the keys as they are played onto both staves, snapped to a grid, and a card on a new piece that asks its title, time, pick-up, key and tempo at once"
effort: "done"
status: "built: the write choice, the take after the last written bar or over the selected bars, at the tempo or slower, the click in three strengths or off, and the new piece card; the try on the EZ-220 is on the maintainer's board"
completeness: 100
depends_on: ["ft_1_02d"]
---
# ft_1_02f: Writing a piece by playing, and the new piece card

Part of ft_1_02. The author plays a piece on the keyboard and the piece maker writes it: a key at a time at the cursor (the step entry of [ft_1_02d](ft_1_02d-editor-extras.md) rule 7), or as it is played, in time with the click. A new piece first asks what a piece needs before its notes. Index: [FEATURES.md](FEATURES.md).

## Rules

1. **The write choice** (`WRITE_MODES` in `src/game/EditorScene.ts`): on the piece maker's settings bar (ft_1_20.AC31), offered while a piano can play (a MIDI keyboard or the on-screen keys). Sound only; step with a short tap a quarter or an eighth (ft_1_02d.AC10); in time on a grid of quarters, eighths or sixteenths, with the click off, soft, middle or loud (loud by default; off, the take is silent and still snaps to its tempo) and the take at 100, 75 or 50 percent of the piece's tempo. The mode in use is lit; its own choices stand in a column of their own beside the three modes, and the click and the tempo each step with a press, their value under their picture. A second press on the button steps the modes only. Kept per device in the entry preferences (`writeMode`, `takeGrid`, `takeClick`, `takeClickLevel`, `takePercent`, optional fields, no version bump; absent is step, the eighth, the loud click and the piece's tempo). U still turns the short tap. `AX-3 provisional:` the menu's order, its three grids, the click's strengths (`CLICK_LEVELS`) and the tempos (`TAKE_PERCENTS`).
2. **A take** (`src/core/editor/recordTake.ts`, pure): in time, the first key starts it. With no bars selected it writes from the bar after the last bar that holds a note or a placed rest (`takeStartBar`), so a take never writes over what is written; there is no count-in, the first key is the first beat (the maintainer's call); the click (when on) starts with that key at the piece's tempo, its first beat on the key (a pick-up's clicks are a whole bar's last beats). Keys are timed on the song clock and turned into ticks (`takeTick`).
3. **Snapping** (`writeTake`): a start and an end go to the nearest grid step, a note is at least one step; a key half a step or more before the take's first bar line is left out; keys of a hand that snap to one start are a chord as long as its longest key; a note ends where the next of its hand starts (a legato overlap is never two voices); a key from middle C up goes on the treble staff, below it on the bass staff, or all on the staff the staff option fixes (ft_1_02d.AC9). A run is cut at bar lines into tied notes, and inside a bar so that the beats can be seen (`runLengths`): a start off the beat is filled up to the next beat first (eighth tied to quarter), then the whole beats, then what is left; a dotted note from a beat stays one note, and so does a quarter between two eighths, except over the middle of a bar of four. In 6/8, 9/8 and 12/8 the beat is the dotted quarter. `AX-3 provisional:` all of this. The sustain pedal is not read.
4. **Live.** After each grid step, or a key down or up, the take is written again from the piece before it, a held key up to now, and the staff drawn on the page of the bar being played, the keyboard cursor at the place played.
5. **The end.** A red dot stands on the settings bar's write mode while a take runs; each beat with no key takes a slice off it, whole again at the next key. Two whole bars with no key (`TAKE_SILENT_BARS`, `AX-3 provisional`; the dot is then empty), Esc, Space or Enter, a press anywhere or the wheel, or Stop (the strip's Listen while a take runs) end it; the click stops; while it runs no other key of the computer edits anything (the piece under the take never changes); leaving the piece maker or Try it writes the take first; the whole take is one undo step; a key that could not be written is counted in the message. Changing the write choice ends a take.
6. **Bars.** The piece grows four bars at a time as the take goes on, never past `MAX_BARS`; a key past the last bar is left out and counted. When the take ends the bars are fitted (ft_1_02a.AC18): one free bar after the last written one.
7. **The new piece card.** A new piece (not one opened, nor a song's blank part, which takes the song's values) opens with the time panel showing and the typing in the title field. The panel has two lines: the time and its pick-up; the key (its button steps round the circle of fifths, the mode kept; the circle on the clef still picks any key) and the tempo, each one button (ft_1_20.AC33); on the card also a pin (asked on every new piece, or not, kept per device as `askOnNew`, absent is on) and a tick that closes it. Enter in the title gives the keys to the panel: left and right choose the time, pick-up, key or tempo (`src/core/editor/timePanelKeys.ts`), up and down step it, digits type the time, pick-up or tempo, Enter or Esc close it. `AX-3 provisional:` the card is the time panel over the staff's foot, not a dialog of its own.
8. **Bars played again** (`writePunch`). With bars selected, the take is of those bars and takes the place of what they held; their band is red instead of blue, with a red dot over the first one the page shows, before a key is played, and the message at the end names the undo. It ends by itself at their end, not after silence. Only a staff that got a key is written again, so the tune is played again and the left hand kept (Delete empties both). Stopped early, the bars it has not reached stay. The bars stay selected, so the same bars can be played once more; keys played on past their end only sound until a beat with no key down (`playOn`), so running on into the next bar never starts over what was just written. `AX-3 provisional:` no bar is played before them as a lead-in: the first key is the first beat, as in any take.
9. **A slower take** (`takeBpm`). The click and the snapping run at the percent; the piece's tempo does not change, and never below the slowest click.
10. Verified on the virtual device only (unit tests, a browser run with timed virtual keys).

## Acceptance criteria

- **ft_1_02f.AC1** What a played key does is one choice kept on the device: sound only, step (a short tap a quarter or an eighth) or in time on a quarter, eighth or sixteenth grid; a record from before reads as step and the eighth, a mistyped value as its default.
- **ft_1_02f.AC2** In time, the first key starts a take on the bar after the last written bar, with the click at the piece's tempo from that key.
- **ft_1_02f.AC3** A take snaps starts and ends to the grid, makes keys of a hand that start together a chord, cuts a note at the next of its hand, ties a note over a bar line, fills a pick-up bar first, puts keys on the staves by middle C (or the fixed staff), and the same keys always give the same piece.
- **ft_1_02f.AC4** While a take runs, the staff shows what is played so far after every grid step, a held key up to now.
- **ft_1_02f.AC5** The whole take is one undo step, and nothing written before its first bar changes.
- **ft_1_02f.AC6** A take ends after two silent bars, on Esc, Space or Enter, a press, the wheel, or Stop, and no other key of the computer edits the piece while it runs, which the strip and the red dot on the write mode show while it runs, the dot emptying beat by beat in silence (`silenceLeft`); the click stops with it; keys left out are counted in the message.
- **ft_1_02f.AC7** A take adds bars four at a time up to the most a piece has, and counts the keys past it as left out.
- **ft_1_02f.AC8** A new piece opens with the time panel showing the time, pick-up, key and tempo, and the typing in the title; the pin keeps it from being asked (per device), the tick or Enter closes it; a piece opened, or a song's blank part, opens without it.
- **ft_1_02f.AC9** With the click off (per device), a take starts no click and is written on the same grid at the piece's tempo.
- **ft_1_02f.AC10** A run that starts off the beat, or that no one length holds, is written as tied notes that meet on the beats of the meter, in a pick-up bar too.
- **ft_1_02f.AC11** With bars selected a take writes those bars again and ends at their end: the bars round them, the staff no key was played on and, when stopped early, the bars not reached stay as they were; a note held over the end is cut there and a tie into the bars goes; it is one undo step.
- **ft_1_02f.AC12** A take at 75 or 50 percent runs its click and its snapping at that tempo and leaves the piece's tempo as it was.
- **ft_1_02f.AC13** After bars played again end by themselves, keys played on write nothing until a beat with no key down.
- **ft_1_02f.AC14** The click of a take is off, soft, middle or loud, on the speakers and on the keyboard's drums, kept per device; no other click changes.

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- TODO(R3): from the ergonomics review of the write mode's menu: its own choices stand as close to the lengths as neighbours do, so a length and the click both look chosen from one set; a wider gap or a line between the two columns.
- IDEA(Later): the sustain pedal holds the notes it holds.
- IDEA(Later): the key velocity of a take as dynamic marks (core_23).
- IDEA(Later): two voices in one hand from overlapping keys, once the piece maker writes voices.
- NEEDS-HUMAN: a take on the real EZ-220: whether the first key setting the beat feels right, the eighth grid for a beginner's playing, and the two silent bars.
