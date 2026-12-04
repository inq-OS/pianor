---
id: "ft_1_48"
title: "Chord wheel: the circle of fifths regrown into the chords of a key"
scope: "A press on the hub of the circle of fifths regrows the same helm into a chord wheel with the chosen key at the top: major chords on the inner ring, minor chords in half cells on the middle ring (ii iii vi over IV I V), the diminished chords on the rim's plates, a frame round the key's seven chords with their numerals and sevenths, the chords leading into the key marked beside it; the staff shows the key's chords; a chord clicked or played lights its cell"
effort: "medium"
status: "built: hub switch, three rings with the key at the top, the framed pyramid with numerals and sevenths, II and III marked, chord staff, a played triad or seventh lit, every word of the circle in the sharp text (d338), the sharp icons of the sharp screens and the settings' pictures; open: the maintainer's look in the game"
completeness: 85
depends_on: ["ft_1_28", "ft_1_29"]
---
# ft_1_48: Chord wheel

Release R2. Index: [FEATURES.md](FEATURES.md).

A supplement to the circle of fifths (ft_1_28) on the same helm, never a second wheel: the hub "expands" the circle into the chords of a key, in the manner of the classic music-theory chord wheel, painted as our own helm. AX-0: the student sees why a key's chords are its neighbours on the circle, reads them on the staff with their numerals, and plays them.

## Rules

1. **Switch.** A press on the hub (the helm's brass boss; a little past it still counts, the same reach on the circle and the chord wheel, `HUB_REACH`) regrows the wheel into the chord wheel, with the boss drawn pressed in, and plays the key's chords; a second press goes back to the circle and its scale, in silence. AX-3 provisional: the circle opens as the circle every time; the hub's reach.
2. **Rings, key at the top.** The chosen key is turned to the top (a minor key's relative major). The major chords stand on the inner ring, one a step as on the circle; the minor chords on the middle ring in half steps, over each major its iii and between a major and its dominant its vi, so every minor stands twice; the diminished chords on brass plates on the rim, each over the major it is the vii° of. A paper disc round the hub holds the key's plate under the I with its count of sharps or flats. Names outside the frame have fewer signs (B, not C flat; f°, not e#°), the bottom step on the key's side. `chordWheelLayout` in `src/core/layout/chordWheel.ts`; painted by `paintChordWheel` in `src/game/ui/pixel/chordWheelArt.ts`.
3. **The frame.** A frame in the wood's dark line holds the key's seven chords as a pyramid: IV I V, ii iii vi over them, vii° on the top plate; the cells outside it are a tone darker. A minor key uses the same cells named from its own tonic (i iv v, III VI VII, ii°; the natural minor, AX-3 provisional). Each framed cell shows three lines: its seventh's suffix as the key gives it (maj7, m7, 7, m7b5), its name (a capital for major, a small letter for minor, ° for diminished, spelled from the key, B or H naming), its Roman numeral in the bow's dark red.
4. **Chords leading in.** A major key's II and III (V of V, V of vi) and a minor key's V (the harmonic minor's dominant) are edged in red beside the frame with their numerals; they play as major chords and their seventh is the dominant seventh.
5. **The staff.** Beside the wheel the key's chords stand in place of its scale: eight quarter-note triads in two bars (I to vii°, then I an octave up) with the key signature, each with its numeral under it (`keyChordChart`, `circleChordLayout`). Turning the wheel never moves or resizes that staff.
6. **Playing.** A framed or marked cell clicked plays its chord and lights it gold (a framed one with the cursor on the staff); a click on a framed cell's seventh label plays the seventh. A cell outside the frame clicked turns the wheel to its key (a major's major key, a minor's minor key). Listen or Enter play the row of the key's chords; the arrows work as on the circle. Keys played on the piano that make a framed or marked chord or its seventh, in any inversion and octave, light its cell; the game plays nothing over them, and a single key does not choose a key while the chord wheel is on. Nothing is judged or saved.
7. **Text.** The wheel's words are symbols (d312) in the shipped clear font, not the pixel font (d288); the circle and chord wheel are of the application layer (d338), so the key's name, the helm's names and counts and the buttons' words and tooltips are sharp too (`sharpText` in `PixelScene`, `SharpText`), a flat or sharp sign inside a line keeping its pixel glyph; the buttons' icons, the signature ticks and the signs beside the counts are sharp icons (`src/game/ui/sharp/`). No save change and no new string key.

## Acceptance criteria

- **ft_1_48.AC1** A press on the hub regrows the circle into the chord wheel with the key at the top and its seven chords framed as a pyramid with names and numerals; a second press shows the circle again (`src/core/layout/chordWheel.test.ts`, `tests/e2e/circle-of-fifths.spec.ts`).
- **ft_1_48.AC2** The chords of every one of the thirty keys are the triads of its scale with the key's signature and the right quality and numeral (`src/core/trainer/keyChords.test.ts`).
- **ft_1_48.AC3** The staff shows the key's chords with their numerals and stands still from key to key (`src/core/trainer/staffFrame.test.ts`).
- **ft_1_48.AC4** A click on a framed or marked cell plays its chord and lights it; a chord played on the piano lights its cell; a click outside the frame turns the wheel to that key (`src/core/layout/chordWheel.test.ts`, `tests/e2e/circle-of-fifths.spec.ts`).
- **ft_1_48.AC5** Each framed chord shows its seventh, a click on it plays the seventh, and a seventh played on the piano lights its cell (`src/core/trainer/keyChords.test.ts`, `src/core/layout/chordWheel.test.ts`, `tests/e2e/circle-of-fifths.spec.ts`).

## TODO

- TODO(architect, R2): AX-3 provisional: the chord wheel off at every opening; the natural minor's chords for a minor key, with only its V marked; the marked cells show no seventh label (played on the piano they light).
- TODO(architect, R2): AX-3 provisional: the sharp text (`SharpText`, d338) has capitals as tall as the pixel font's (7 cells) and its lines 11 cells apart, so a screen switched keeps its layout; it is drawn as written in Estonian too, with no small capitals (d086 is the pixel font's); its shadow is one fine pixel; the frame's words (toolbar, corners, band, bubble) stay pixel on a sharp screen. Switched so far: the password gates and changes, settings, credits, the circle and chord wheel.
- TODO(architect, R2): AX-3 provisional: the sharp icons (`src/game/ui/sharp/`, d338) are own flat shapes in each pixel icon's box and colours, no icon pack; on a sharp screen every button with a sharp shape for its icon draws it, the frame's too (back, gear, the toolbar's items, the bubble's), the rest keep their pixel icon; the settings' pictures use the practice staff's note heads, brace, rest and signs. Drawn so far: the icons of the sharp screens and every settings picture; the practice screen's, the trainers' and the band's other icons follow as their screens switch.
- TODO(architect, R2): a key on the computer keyboard (or a played gesture) that turns the chord wheel on and off, so a student at the piano need not reach for the mouse; the letters and Tab are taken by the computer keyboard's piano and the focus keys.
- IDEA(architect, Later): the wheel turning to the new key in a short animation; a hover look on the hub that says it switches the chords; ninths and other extensions on a second press of the seventh's label.
