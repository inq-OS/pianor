---
id: "au03"
summary: "The compiled chart the game reads (the canonical definition)"
---
# au03: Compiled chart (what the game reads)

Part of [piece authoring](AUTHORING.md).

The shape below is generated from the zod schema in `src/core/chart/schema.ts`, so it cannot drift from what the game accepts (`?` marks an optional field, `>=0` and `>0` are limits):

<!-- docs:schema chart -->
```text
{
  schemaVersion: 2
  id: string
  contentVersion: int>0
  title: string
  titles?: { et?: string }
  level: int>0
  ppq: 480
  tempoMap: [{ tick: int>=0, bpm: number>0 }]
  meterMap: [{ tick: int>=0, num: int>0, den: int>0, groups?: [int>0], sign?: "common" | "cut" }]
  keyMap: [{ tick: int>=0, fifths: int>=-7, mode: "major" | "minor", colour?: "lydian" | "mixolydian" | "dorian" | "phrygian" | "locrian" }]
  tracks: [{ id: string, role: "play" | "accompaniment" | "click", hand: "RH" | "LH" | null, clef: "treble" | "bass" }]
  notes: [{ tick: int>=0, dur: int>0, midi: int>=0, spelling: { step: "C" | "D" | "E" | "F" | "G" | "A" | "B", alter: int>=-2, octave: int>=-1 }, track: string, voice: int>=1, bar: int>=0, finger?: int>=1, tieNext?: boolean, dynamic?: "pp" | "p" | "mp" | "mf" | "f" | "ff", sudden?: "sf" | "sfz" | "fp", articulations?: ["staccatissimo" | "staccato" | "tenuto" | "accent" | "marcato" | "fermata"], rolled?: true, courtesy?: true, leaning?: true, gliss?: int>=-9007199254740991, text?: string }]
  rests?: [{ tick: int>=0, dur: int>0, track: string, voice: int>=1, bar: int>=0 }]
  bars: [{ index: int>=0, startTick: int>=0, endTick: int>=0 }]
  phrases: [{ name: string, startBar: int>=0, endBar: int>=0 }]
  pairs?: [{ question: { startBar: int>=0, endBar: int>=0 }, answer: { startBar: int>=0, endBar: int>=0 } }]
  chords?: string
  repeats?: [{ startBar: int>=0, endBar: int>=0, endings?: { first: { startBar: int>=0, endBar: int>=0 }, second: { startBar: int>=0, endBar: int>=0 } } }]
  roadMap?: [{ sign: "segno" | "coda" | "toCoda" | "fine" | "D.C." | "D.C. al Fine" | "D.C. al Coda" | "D.S." | "D.S. al Fine" | "D.S. al Coda", bar: int>=0, upbeat?: int>0 }]
  barRepeats?: [{ track: string, bar: int>0 }]
  restRuns?: [{ startBar: int>=0, endBar: int>=0 }]
  dynamicsBefore?: [{ track: string, dynamic: "pp" | "p" | "mp" | "mf" | "f" | "ff" }]
  leadBefore?: int>=0
  swingFrom?: int>=0
  slurs?: [{ track: string, voice: int>=1, startTick: int>=0, endTick: int>=0 }]
  graces?: [{ track: string, voice: int>=1, tick: int>=0, pitch: { midi: int>=0, spelling: { step: "C" | "D" | "E" | "F" | "G" | "A" | "B", alter: int>=-2, octave: int>=-1 } }, slash: boolean }]
  ornaments?: [{ track: string, voice: int>=1, tick: int>=0, kind: "trill" | "upperMordent" | "lowerMordent" | "turn", upper?: { midi: int>=0, spelling: { step: "C" | "D" | "E" | "F" | "G" | "A" | "B", alter: int>=-2, octave: int>=-1 } }, lower?: { midi: int>=0, spelling: { step: "C" | "D" | "E" | "F" | "G" | "A" | "B", alter: int>=-2, octave: int>=-1 } } }]
  swing?: true
  tuplets?: [{ track: string, voice: int>=1, startTick: int>=0, endTick: int>=0, actual: int>=2, normal: int>=1 }]
  directions?: [{ track: string, kind: "crescendo" | "diminuendo" | "words" | "chord" | "pedal" | "handSlur" | "breath" | "8va" | "8vb" | "15ma" | "15mb", startTick: int>=0, endTick: int>=0, text?: string }]
  clefChanges?: [{ track: string, tick: int>=0, clef: "treble" | "bass" }]
  range: { low: int>=0, high: int>=0 }
}
```
<!-- /docs:schema -->

Bars, notes and phrases are **0-based** in the chart (`bar`, `startBar`, `endBar`); the meta file's `phrases[].bars` is 1-based and inclusive for humans, and the compiler converts. `rests` are explicit so the renderer does not have to infer them. `octave` is -1 to 9 so every MIDI number has a spelling. Implemented and validated in `src/core/chart/schema.ts`.

`keyMap[].colour` (optional) names the old mode of a key that is neither plain major nor plain minor: `mode` is then the one of the two with its third (D Dorian is `{ fifths: 0, mode: "minor", colour: "dorian" }`), and `fifths` stays the signature. The home note comes from all three: read it with `homeStep` or `homeClass` (`src/core/chart/key.ts`), never from `fifths` and `mode` alone. The piece maker keeps the plain mode only. No `schemaVersion` bump.

`slurs` (optional, core_09.AC26, d120) lists written slurs as `{ track, voice, startTick, endTick }`: legato from the note starting at `startTick` to the note starting at `endTick`, in one track and voice. Both ends must be notes of that voice, the slur spans two or more different onsets, and slurs of one voice do not overlap. `unrollRepeats` copies a slur into each pass of a repeat, and computer playback holds each slurred note to the next note's onset. The file has no `schemaVersion` bump: older charts without `slurs` read unchanged.

`graces` (optional, core_09.AC31, d121) lists grace notes as `{ track, voice, tick, pitch, slash }`, `tick` the start of the note they go before; several on one note are a group (at most six, core_09.AC60, [d306](../decisions/notation.md#d306)) in the order they are played, as they stand in the list. Two in a row differ in pitch, and the last differs from its note.

A note's `rolled` (optional, core_09.AC95) stands on every note of a chord with the wavy line before it, and `courtesy` (optional, core_09.AC96) on a note whose accidental is printed in brackets as a reminder. `leaning` (core_09.AC97) marks the small note of a long appoggiatura, both its notes standing at the length they are played, and `gliss` (core_09.AC98) a note with a glissando to the next of its voice, by how many half steps up or down it goes. The others are `true` or absent.

`ornaments` (optional, core_09.AC60, [d306](../decisions/notation.md#d306)) lists ornament signs as `{ track, voice, tick, kind, upper?, lower? }` on the single note of that track and voice starting at `tick`, one a note: `kind` is `trill`, `upperMordent`, `lowerMordent` or `turn`, and `upper` and `lower` are the spelled neighbours it uses (a trill and an upper mordent the upper one, a lower mordent the lower one, a turn both), above and below the note. `unrollRepeats` copies them into each pass, and a section keeps those of its notes. No `schemaVersion` bump.

`tuplets` (optional, core_09.AC49, [d163](../decisions/notation.md#d163)) lists written tuplets as `{ track, voice, startTick, endTick, actual, normal }`: the notes and rests of one track and voice from the one starting at `startTick` to the one starting at `endTick` (both members) are `actual` in the time of `normal`, so each note's `dur` is its played length, `normal / actual` of its written one (an eighth triplet: 160 ticks, written as an eighth). Both ends must start a note or rest of that voice and tuplets of one voice do not overlap. Triplets, runs in a beat group, and 2:3 and 4:3 (core_09.AC101) are compiled and drawn. `unrollRepeats` copies a tuplet into each pass, and a section keeps the tuplets of its bars. No `schemaVersion` bump: older charts without `tuplets` read unchanged.

`directions` of the kinds `8va`, `8vb`, `15ma` and `15mb` (core_09.AC103) are octave lines from `startTick` to `endTick`: the notes under them keep the pitch they sound. One of the kind `chord` (core_09.AC104) is a chord symbol at `startTick` with its name in `text`, in English letters (`Bbmaj7`, `F#m7b5`, `C/E`, `N.C.`). A meter's `sign` (`common` or `cut`, core_09.AC102) prints 4/4 or 2/2 as its sign.

The schema deliberately allows more than the MVP renders or judges (accidentals, ties, several tracks, tempo changes). The linter rejects features a level does not allow. Reasons are in `docs/futureproofing.md`.

The core `Chart` type and its zod schema live in `src/core/chart/`; the compiler is `src/core/piece/compile.ts`.
