---
id: "ft_1_29"
title: "Scales and chords trainer"
scope: "The rest of the theory trainer under Practice theory: play a scale or chord of a chosen key from the staff, play a chord from its name, a scale switcher, and a chord namer for the keys pressed"
effort: "large"
status: "slices A to D built: a scale or triad of a chosen key and hand, a chord from its name in eight steps (one with a note on the staff, four of two chords in a row), the scale switcher, and the chord namer; verified on the virtual device only"
completeness: 90
depends_on: ["ft_0_17", "ft_1_28"]
---
# ft_1_29: Scales and chords trainer

Release R2 (build them now). Index: [FEATURES.md](FEATURES.md). The first part of the theory trainer, the note-name trainer, is ft_0_17; these slices sit beside it under "Practice theory" (the stand's panel in the room, ft_1_08.AC11), on the same rules: three lives where there are lives, a wrong press says why (`classifyWrongNote`), XP is kept on a loss (AX-1.1), no time limits (slice E's change time earns a bonus and never takes anything away).

AX-0: each slice makes the student play the notes, not only see them. Key data (spelling, relative minors) comes from ft_1_28's pure layout and `src/core/editor/key.ts`.

## Slices

| Slice | What | Effort |
|---|---|---|
| A | **Play a scale or chord.** Pick a key (major or minor) and a shape: the scale one octave up and down, or the triad. It is shown on the grand staff and played in Wait mode like a piece (a generated chart, the `scale` generator's rules); names on the notes only after a wrong press (ft_0_17.AC1) | simple |
| B | **Chord from its name.** A chord name stands large (C, Am, G, then sevenths); the student plays it, any inversion, any octave in the level's range, the notes held together. A wrong press shows which note is not in the chord, crossed on a paper chip beside the chord name ("C#✗", d312). Steps as content: triads on white keys first, then all twelve, then sevenths; a later step shows one note on the staff that must be in the chord (the key must be part of the chord, read from the staff instead of a light, AX-0.1) | medium |
| C | **Scale switcher.** The student plays a scale up and down without stopping; every bar the name changes (first around the circle, C to G to D, then at random) and the cursor waits for the next note of the new scale | medium |
| D | **Chord namer.** A pure `nameChord(pitches)` with the chord dictionary as content (`schemaVersion`), shown live for the keys held on slice A's screen and for the chord under the cursor in the piece maker (names like Em7♭5; letters follow the B or H setting) | medium |
| E | **Two chords in a row.** Steps of the chord trainer that ask a pair (Am → C): the student plays the first, then the second, and how quickly the change comes decides the bonus; four steps (white triads at 4 s, 2.5 s and 1.5 s, then more keys at 2.5 s), as content (`progression: { limitMs, bonus }`) | medium |

Key names in Estonian follow the way Estonian music teaching writes them (C-duur, a-moll, Fis-duur, B-duur with H naming; d087); the key button and the switcher's header show the whole name.

## Slice A as built

- The stand's panel has a third picture, three steps with a note on each (`scaleSteps` in `standArt.ts`), which opens `ShapeTrainerScene`; the rules are `src/core/trainer/shapeTrainer.ts` (`shapeChart`, `ShapeRound` around `WaitMode`).
- The toolbar holds the key (the circle of fifths opened to choose), the shape (scale or triad) and the hand (the hand's picture with Right or Left); each change starts a new round. A wrong key flashes the awaited note, puts the names on the notes and draws the key played as a named ghost note beside it, with an 8 after it for a wrong octave (d312: a mark, no words); when the round ends, won or lost, the right notes and the XP show as numbers, "9/15  +90 XP" (`roundResultLine` in `src/core/trainer/trainerResult.ts`, kept general so the note-name trainer can share it), and a level the XP reached shows as its badge and number until the next round; the round's XP (AC9) goes to the trainer XP of ft_0_17, which the player's card now calls XP from theory.
- `AX-3 provisional:` the scale is one octave up and down in quarters with a long last tonic, the natural minor for a minor key; the triad is its three notes one by one, then together. The right hand plays from octave 4 on the treble staff, the left hand on the bass staff from octave 3 (tonics C to E) or 2 (F to B), one staff at a time rather than the grand staff. IDEA(Later): the harmonic and melodic minor, both hands together, the grand staff.

## Slice B as built

- A fourth picture on the stand's panel, three notes on one stem (`chordBoard`, a first sketch), opens `ChordTrainerScene`; the rules are `src/core/trainer/chordTrainer.ts` (`loadChordContent`, `parseChord`, `chordLabel`, `ChordRound`), the chords `content/trainer/chords.json` (`schemaVersion` 2; a version 1 file, with small letters for minor and step names as text, is migrated on load by `migrateChordContent`).
- A chord name is a capital root letter, an optional `b` or `#` and a suffix the dictionary knows (`m` for minor, `7`, `m7`, `maj7`, `6`, `m6`, `dim`, `m7b5`): Am, F#m, Dm7, never a small letter, which a child reads as a note name. A step with a name the dictionary does not know fails to load. Steps, each named by a string key the step button shows after its stairs, as every trainer's step reads: triads on white keys, all twelve major and minor triads, seventh chords.
- The chord counts once every one of its pitch classes is among the keys pressed for it and still down, in any octave or inversion; a key still down from the last chord counts when it is in the new one (keeping a common tone), and one that is not counts for nothing and costs nothing. A key outside the chord costs a life and is named, spelled on the side of the chord's key (`wrongKeySpelling`: the key signature of its root as a major or minor key, flats for F, Bb, Cm or Dm, sharps otherwise). XP is paid per right chord out of what the chord holds (AC10), kept on a loss. After the last life one line says how many chords were played and the XP; a level the XP reached shows as "Level N" until the next round.
- The third step, Triads with a note (`staffNote` on the step in the content, an optional field), draws one of each chord's notes as a whole note on the treble staff under its name (`ChordRound.staffNote`); the chord counts only once that key itself is held, the others in any octave, so the note is read from the staff (AX-0.1). `AX-3 provisional:` the note is in octave 4 (middle C to the B above), spelled on the side of the chord's key as a wrong key is; the step asks the white-key majors and minors and Bb.
- Slice E: a step with `progression` (`limitMs`, `bonus`; the steps p1 to p4) draws a pair in `ChordTrainerScene` (the first chord, an arrow, the second; the one to play white, the other dim) with the faint timer bar under it; `ChordRound.pair()` is the pair, `ChordRound.press` returns the change (`ChordTransition`: its time in ms from the first chord's last key to the second's, whether it was in time, the bonus paid) from the keys' own clock, so it is tested without a screen. The pair holds the bonus, under the item key `pair:<a>><b>`, and pays all of it the first time the change is in time, half for each wrong key before it. `AX-3 provisional:` the limits 4 s, 2.5 s, 1.5 s and 2.5 s and the bonuses 1, 2, 3 and 3; the fourth step uses the thirteen chords of the note step. The limits decide only the bonus.
- `AX-3 provisional:` any key of the keyboard counts, not only the level's range; the pixel font has no sharp sign, so a sharp is written #.

## Slice C as built

- The scale switcher is the third choice of slice A's shape button (`switcherChart` in `src/core/trainer/scaleSwitcher.ts`, judged by `ShapeRound`): twelve bars of eighths, each the major scale of its key, up in one bar and down in the next. The first six keys go round the circle from C (C, G, D, A, E, B), the rest are seeded at random within six signs, never the same key twice in a row. The name of the cursor's bar's key stands above the staff.
- `AX-3 provisional:` the staff stays in C major and each note carries its own sign, (a key change at a bar line is drawn since core_09.AC57, so the switcher could draw each bar's signature); major keys only; twelve bars. IDEA(Later): the switcher draws the new signature each bar, and has minor keys.

## Slice D as built

- `nameChord(content, keys, hint?)` in `src/core/trainer/chordNamer.ts` names the chord the keys make from slice B's dictionary, now with the diminished and augmented triads, the half-diminished and diminished sevenths and the major and minor sixths (`dim`, `+`, `m7b5` shown as m7♭5, `dim7`, `6` and `m6`: C6, Cm6); nothing for a set it does not know or for fewer than three pitch classes. Of the roots that fit, the lowest key's wins, so a symmetric chord is named from its bass and C E G A over C is C6 while over A it is Am7.
- The root is spelled as the chord's root note is written where the notes are written (on the staff and in the piece maker: D# F# A# is D#m, Gb Bb Db is Gb), else from the key on screen (the trainer's chosen key, or the switcher's bar), its scale first and then the key's side (sharps or flats).
- Shown live at the left above the staff on slice A's screen for the keys held, and in the piece maker as a message when a selected note's column (both hands) is a chord, once per column and set of notes.
- `AX-3 provisional:` where neither the notes nor a key tell it (C major and a minor, a root written with two signs), each root is spelled as it is most often taught (Db, Eb, F#, Ab, Bb; C#m, Ebm, F#m, G#m, Bbm).

## Acceptance criteria

- **ft_1_29.AC1** Slice A: a chosen key and shape is shown on the staff and judged in Wait mode; a wrong press costs a life and shows why on the staff; XP earned is kept on a loss.
- **ft_1_29.AC2** Slice B: every chord of a step is accepted in any inversion and any octave of the keyboard (a name asks for no place; where the staff shows a note, that key itself is asked, AC6), and only with all its notes held; a wrong note names itself.
- **ft_1_29.AC3** Slice C: after each bar the scale name changes and the next awaited note belongs to the new scale.
- **ft_1_29.AC4** Slice D: `nameChord` names every triad and seventh chord of the dictionary in every inversion (property test), and says nothing for a set it does not know.
- **ft_1_29.AC5** Steps and the dictionary are validated content; adding a step needs no code change; no save change beyond the trainer XP of ft_0_17.
- **ft_1_29.AC6** Slice B's staff-note step: each chord shows one of its notes on the staff, and the chord counts only once that key, in that octave, is held with the others.
- **ft_1_29.AC9** A scale or triad round pays once, when it ends or is left. Each shape in each hand holds the pay ruler's score of its chart (ft_0_10.AC14) times 3 (so more sharps or flats hold more): about 10 XP for C major, about 25 for the hardest key. A clean round counts as three right answers in a row and each wrong key as one fewer (ft_0_10.AC11), by the notes played right and by how even the beat was (full to a spread of 0.1, a quarter from 0.5, never nothing); three clean, even rounds with never a miss pay all of it (d343). Leaving shows the session's summary with the tempo evenness (ft_0_10.AC7).
- **ft_1_29.AC10** A chord holds 10 XP for a triad on white keys only, 20 when a black key is among its notes, 30 for a chord of four notes (`chordXp` times what a note holds), and pays them out by ft_0_10.AC11: a tenth for the first right answer, all of it for three quick ones; found after wrong keys it pays a first right answer halved for each (d343).
- **ft_1_29.AC11** Slice E, two chords in a row: a step with `progression` asks a pair, the first chord, an arrow and the second, and the clock of the change runs from the first being complete to the second being complete. A change within the step's limit pays its bonus on top of the two chords (the pair holds 1 XP on the slow step, 2 on the middle, 3 on the fast, once); a slower one pays the chords alone, never a lost heart. The time the change may take is a faint bar under the pair, with no number: empty before the first chord is complete, then filling from the left at the clock's pace so its end is the limit; after the pair it stays at the time the change took, gold with a tick and the bonus when in time, white and full when late, until the next pair's first chord is complete.
- **ft_1_29.AC12** The chord trainer asks by need, as the note trainer does (ft_0_17.AC15): a missed chord comes back once three others were asked, and the chords often missed or slow come more often, as the first and as the second of a pair (`src/core/trainer/askByNeed.test.ts`).

## TODO

- TODO(painter, R2): the stand panel's pictures for the new trainers (scale, chord, switcher), from the free packs first; slice A's three steps (`scaleSteps`) are a first sketch to repaint.
- NEEDS-HUMAN: play a scale and a triad on the EZ-220 in the trainer, both hands, a few chords from their names, the scale switcher, and the chord names for held keys.
- IDEA: the scale's or chord's keys lit on the piano for every player, on a switch; a young player's light after a wait (ft_1_61 rule 20).
- IDEA(Later): the step button cycles eight steps one way; a way back (a right-click in the bubble, d282) or a step number on the button once the steps pass a dozen.
- IDEA(Later): longer progressions (I IV V I in a key, each change timed) after the two-chord steps have been played for a while; a step that asks a named inversion (C/E, G/B) so the student learns the voicing and not only the notes; the chord in a given key (the V of G); the left hand's root with the right hand's chord, one key each; a quick drill of the same change back and forth (Am to C and again) with the time shown each round, so the student sees it fall.
- IDEA(Later): a two-player game with the keyboard split in half. Not now: it needs two profiles at once and a save answer for whose XP it is.
