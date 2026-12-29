---
id: "au12"
summary: "The adventure's parts (`content/story/*.story`): puzzles, clues and bottlenecks as a text file, and the check that nobody gets stuck"
---
# au12: A part of the adventure

Part of [piece authoring](AUTHORING.md). The rules are those of [ft_1_84](../features/ft_1_84-story-in-parts.md); this page is how a part is written.

One part is one text file in `content/story/`, any name ending in `.story`. It reads like an `.ini` file: a name in square brackets begins a section, `key = value` lines fill it, `#` begins a remark. The files are read in the order of their names.

```ini
[part boat]                        # first in every file, a name of its own
version = 1                        # of this format; may be left out
open = no                          # yes: students meet it; no: only a power user

[puzzle shed-marks]
at      = plaza 170 228 62 38      # scene, then x, y, width, height in its picture
tool    = lamp 1                   # the tool that helps, and the step it helps from
play    = rhythm 1 1 2 | 1 1 1 r1  # what opens it
clue.et = Siin on märgid.
clue.en = There are marks here.
done.et = See avanes.              # said afterwards; may be left out
done.en = It opened.

[wait fog]                         # the bottleneck
at      = plaza 400 100 60 40
after   = shed-marks               # what must be behind the student first
clue.et = Merel on udu.
clue.en = There is fog on the sea.
```

## The lines

- **`at`**: the scenes are those of `content/world/keri.json`; every picture is 640 wide and 360 high, counted from its upper left corner. Two things may share a spot (a door and what is behind it) when one names the other in its `after`.
- **`after`**: one name or several with spaces between; all of them must be behind the student. Without it the thing is there from the start. A name may stand in another file.
- **`tool`** (may be left out): `lamp` (reading), `mallet` (rhythm), `rope` (technique), `shell` (ear), `flags` (theory), `tune-book` (pieces), then the step 1, 2 or 3, reached at that skill's level 2, 4 or 7. Below the step the puzzle is harder, never closed. The lamp helps with a rhythm or notes, the mallet with a rhythm (it knocks the beat), the shell with notes (it sounds them), the rope with notes that have a reach of a sixth or more (it gives the fingers), the flags with chords (they write them out), the tune book with a piece (it keeps the place).
- **`play`**, bars between `|`, lengths in quarter notes (0.5, 1, 1.5, 2, 3, 4), `r1` a rest of one:
  - `rhythm 1 1 2`: the lengths, on any key; three notes at least;
  - `notes C4 F#4:2 Bb3`: the keys, middle C is C4; a note without `:2` is one quarter note long; the lowest is C2, the highest C7; `C4+A4:2` is two at once, an octave apart at most;
  - `chords C:2 G7:2`: names, each shown over its lowest note alone, counted from middle C up: a letter, then nothing (major), `m`, `7`, `m7`, `maj7`, `dim` or `+`;
  - `piece twinkle-twinkle`: a whole piece, by its folder in `content/pieces/`; approved, 32 bars at most with its repeats, its meter its own.
- **`meter`** (may be left out): `2/4`, `3/4` or `4/4`, which is the one used without it. Every bar must be full.

## Holding the players, and letting them on

End what is written with a `[wait ...]`. It holds for as long as nothing comes after it. To go on, write the next file and put the wait's name in the `after` line of its first puzzle: the bottleneck lifts for everybody by itself, and nothing in the old file changes. Its clue should read as waiting (fog, a boat due back), not as something to solve.

Keep the names of puzzles students have already solved: the save remembers them by name, so a renamed one has to be solved again.

## Check it

A part still closed is played by a power user: start the game, open the scene, and press the place with the two joined notes.

`npm run story:check` names every mistake with its file and line and says where a student could get stuck. When all is well it prints what comes after what and draws it in `test-logs/story.svg`. A note that nothing else is open beside a puzzle is advice: two or three puzzles open side by side leave a stuck student somewhere else to go.

## Sketching it as a chart

`npm run story:chart` writes the puzzles as a chart for [DepDoodle](https://github.com/Fulviuus/depdoodle) (0.4.0 or later), a free program of its own that is no part of the game. A box is a puzzle, a gate is a wait, an arrow is an `after`, and a box's memo holds its other lines. Move things about, add boxes and try it with "Simulate playthrough", then save. `npm run story:chart -- <that file>` tells what differs from the `.story` files. It changes nothing: what is wanted is written into them by hand and checked with `npm run story:check`.
