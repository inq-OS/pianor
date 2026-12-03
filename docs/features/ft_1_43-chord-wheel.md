---
id: "ft_1_43"
title: "Chord wheel: the chords of a key on the circle of fifths"
scope: "A press on the hub of the circle of fifths turns the same wheel into a chord wheel: a frame round the chosen key's seven chords (IV I V on the major ring, ii vi iii on the minor ring, vii° one step on), each named with its Roman numeral; the staff beside it shows the key's chords; a cell played or clicked lights its chord"
effort: "simple"
status: "built: hub switch, framed chords with numerals, chord staff, a played chord lit; open: the maintainer's look in the game"
completeness: 85
depends_on: ["ft_1_28", "ft_1_29"]
---
# ft_1_43: Chord wheel

Release R2. Index: [FEATURES.md](FEATURES.md).

A supplement to the circle of fifths (ft_1_28) on the same wheel, never a second one. AX-0: the student sees why a key's chords are its neighbours on the circle, reads them on the staff with their numerals and plays them.

## Rules

1. **Switch.** A press on the hub (the helm's brass boss) turns the chord wheel on, and a second press turns it off (the scale again). The boss is drawn pressed while it is on; a press a little past the boss still counts, short of any name or numeral (`onHub`). Turning it on plays the key's chords; turning it off is silent. AX-3 provisional: the circle opens with the chord wheel off every time, and the hub's reach.
2. **The window.** The chosen key's seven chords are framed on the wheel in the wood's dark line and the cells outside the frame are a tone darker, their names in mid brown. A major key's I, IV and V are its own step and the steps either side on the major ring, its ii, vi and iii the same three steps on the minor ring, its vii° the minor ring one step further clockwise. A minor key uses the same cells, named from its own tonic: i, iv and v inside, III, VI and VII outside, ii° beyond (the natural minor, as the circle shows it; AX-3 provisional). `chordWindow` in `src/core/layout/chordWheel.ts`, built on `keyChords` in `src/core/trainer/keyChords.ts`.
3. **Names and numerals.** A framed cell names its chord as the circle names keys (a capital for major, a small letter for minor, a small letter and ° for diminished), spelled from the key and in the player's B or H naming, with its Roman numeral in the bow's dark red: under the name on the major ring, nearer the hub on the minor ring (`chordCellPlaces`). The numerals have their own narrow letters so "vii°" fits a cell.
4. **The staff.** Beside the wheel the key's chords stand in place of its scale: eight quarter-note triads in two bars (I to vii°, then I an octave up) with the key signature, each with its numeral under it (`keyChordChart`, `circleChordLayout`). Turning the wheel to another key never moves or resizes that staff.
5. **Playing.** Turning the chord wheel on, a key chosen with it on, Listen or Enter play the row of chords with the cursor and the lit cell on each. A click on a framed cell plays that chord and lights it on the wheel and the staff; a click outside the frame chooses that key, so the frame turns there; the arrows work as on the circle. Chords played on the piano that make one of the key's chords in any inversion and octave light its cell and the cursor; the game plays nothing over them, and a single key does not choose a key while the chord wheel is on. Nothing is judged or saved.
6. No save change and no new player text: the numerals and chord names are symbols (d312).

## Acceptance criteria

- **ft_1_43.AC1** A press on the hub frames the chosen key's seven chords on the circle with their names and numerals, the rest darker; a second press shows the scale again (`src/core/layout/chordWheel.test.ts`, `tests/e2e/circle-of-fifths.spec.ts`).
- **ft_1_43.AC2** The chords of every one of the thirty keys are the triads of its scale with the key's signature and the right quality and numeral (`src/core/trainer/keyChords.test.ts`).
- **ft_1_43.AC3** The staff shows the key's chords with their numerals and stands still from key to key (`src/core/trainer/staffFrame.test.ts`).
- **ft_1_43.AC4** A click on a framed cell plays its chord and lights it; a chord played on the piano lights its cell; a click outside the frame turns it to that key (`tests/e2e/circle-of-fifths.spec.ts`).

## TODO

- TODO(architect, R2): AX-3 provisional: the chord wheel off at every opening; the natural minor's chords for a minor key (the harmonic minor's V and vii° later, with ft_1_29).
- TODO(architect, R2): a key on the computer keyboard (or a played gesture) that turns the chord wheel on and off, so a student at the piano need not reach for the mouse; the letters and Tab are taken by the computer keyboard's piano and the focus keys.
- IDEA(architect, Later): a hover look on the hub that says it switches the chords, and seventh chords on a second press.
