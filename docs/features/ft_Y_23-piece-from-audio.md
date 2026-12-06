---
id: "ft_Y_23"
title: "A piece from a recording"
scope: "Import a piece from an audio file (mp3, wav, ogg, m4a: a solo piano, or the tune of a band recording) into the piece maker: a model finds the notes, a quantiser puts them in bars, and the person fixes the rest by hand with the recording playing beside the staff"
effort: "large"
status: "experimental: the audio source of the import studio is built as a utility of its own (`npm run audio-import`, a program beside the game): model in the browser, lead line, quantiser, preview, piece file download; not in the piece maker yet, and the MIDI reader is open"
completeness: 45
depends_on: ["ft_Y_04", "ft_1_02b", "ft_Y_19", "ft_Y_24"]
---
# ft_Y_23: A piece from a recording

Index: [FEATURES.md](FEATURES.md). The audio source of the [import studio](ft_Y_24-import-studio.md). Builds on piece import ([ft_Y_04](ft_Y_04-piece-import.md): the chart, `fromChart`, the list of bars to fill by hand), the piece maker ([ft_1_02b](ft_1_02b-own-pieces-as-files.md)) and the manager's piece maker ([ft_Y_19](ft_Y_19-managers-piece-maker.md): the queue and the readiness number).

AX-0: students want to play what they hear, and a score from a recording is one more way to put it on the staff. The same rules as a photo: the piece is an own piece (licence `NaN`, private, never committed, d165), a person checks it against the original, and the save is the approval. Audio files and the pieces made from them never enter the repository.

## Verdict (evaluated)

Possible, in three separate jobs of very different difficulty:

1. **Audio to notes** (pitch, start, end): solved well enough by open models for a solo piano recording, poor for a mix with voice, drums or a band.
2. **Notes to bars** (tempo, meter, quantised rhythm, key, spelling, hands): the weak step. A performance is never on the grid, and the guess of tempo, bar line and meter is wrong often (a 6/8 read as 4/4, tempo at double or half).
3. **Checking and fixing** against the recording: the existing piece maker, with the recording in place of the photo.

So it is a **draft generator with heavy review**, like the photo import, not an 80 percent reading. A clean solo piano recording of a beginner piece can come close; a phone recording or a full song will need most bars fixed. The cheaper, surer first step is a **MIDI file** import (jobs 2 and 3 only, with exact notes), which ft_Y_04 already lists as open and which many beginner songs exist as.

## What was found (checked against the sources, not memory)

| Option | Licence | Size and runtime | What it is good for |
|---|---|---|---|
| Spotify basic-pitch (ICASSP 2022 model) | Apache-2.0, model included | ONNX file 230 KB, TFLite 204 KB; also an npm port (`@spotify/basic-pitch`, TensorFlow.js); runs in a browser or Node; 22.05 kHz mono; 0.2 to 0.5 s for 15 s of audio on this build machine's CPU | Any one instrument, several notes at once; "works best on one instrument at a time"; generic, not piano-trained, so more false notes |
| Kong et al. (ByteDance) high-resolution piano model | code Apache-2.0; the checkpoint's licence is not stated on the repository | about 170 MB checkpoint, PyTorch, Python (the repository says Linux and Mac, Windows not tested; archived read-only); no browser build found | Piano only, the published onset F1 is 96.7 percent on MAESTRO (clean concert-piano recordings) |
| Transkun | MIT code; weights' licence not stated | Python, `pip install transkun`, CPU by default; weights hosted outside the repository | Piano only, onset F1 98.3 percent on MAESTRO V3, but offsets and velocity weaker, and about 0.55 to 0.79 (onset plus offset) on MAPS and SMD |
| Aria-AMT (EleutherAI) | Apache-2.0 code; weights' licence not stated | Python 3.11, GPU oriented, weights marked preliminary | Piano; too heavy for a modest laptop |
| Onsets and Frames (Magenta) | Apache-2.0 | TensorFlow.js model in magenta-js, about 75 MB at best (a TFLite figure from the project's forum); the repository is inactive | Older (onset F1 94.8 percent on MAESTRO); superseded |
| PM2S (performance MIDI to score) | MIT | Python 3.8, PyTorch 1.12 | Beats, quantised times, key, meter, hands from performance MIDI; reported better than commercial software, but its own demo shows a 6/8 read as 4/4 and a doubled tempo |

MAESTRO is a set of concert-grand recordings made on a player piano; a phone in a room is harder, so those figures are the best case. Hosts for the Kong and Transkun checkpoints and the papers could not be reached from the build session, so the checkpoint licences and sizes above are **not verified**: check them before choosing either.

**A measurement of the small model** (`synthetic`, one run, not a benchmark; the script lives outside the repo): a 38-note two-hand passage (right-hand melody, left-hand triads) rendered from the game's own piano samples, read by basic-pitch with its ONNX model, notes matched by pitch and start within 50 ms:

| Recording | Onset F1 (default settings) | Onset F1 (stricter thresholds) |
|---|---|---|
| exactly on the beat, clean | 0.80 | 0.82 |
| human timing, plus or minus 25 ms | 0.67 | 0.75 |
| human timing, room echo and noise | 0.43 | 0.55 |

Typical errors: extra notes (precision 0.54 to 0.74), mostly echoes and overtones read as notes. Read it as a floor for a generic model on easy material; a piano-trained model should do better, a real phone recording worse. It means even the best case needs a person to fix notes, and a recording with an echo needs many fixes.

## What is built (experimental, AX-3 provisional)

A program of its own, `npm run audio-import` (its page at `tools/audio-import/`, on its own port; nothing of it is in the game's code, bundle or release zip). The piece maker opens its output through the ordinary Import. Drop a recording; it is read in the browser, nothing leaves the computer. The page draws the notes the model heard (grey), the lead line chosen (blue) and the draft as it would be written (orange outlines on the bar lines), with the tempo, the first beat, the meter, swing, the pitch range, the onset strictness, the lead share and the key to put right (the first six are guessed); Play recording and Play draft to compare by ear; **Download the piece file** writes an own piece (licence `NaN`, private) that the piece maker's Import takes. The preview comes before anything is saved (d286).

- **The model** ([Basic Pitch](https://github.com/spotify/basic-pitch), Apache-2.0, 230 KB ONNX in `src/io/audio/basicPitch/` with its licence and notice) runs in the browser through `onnxruntime-web` (MIT, one thread, so no cross-origin isolation is needed; `src/io/audio/transcribe.ts`). The browser decodes the file (mp3, wav, ogg, m4a, flac). The runtime is a dev dependency about 15 MB of WebAssembly and is not in the production build.
- **Notes** (`src/core/import/audioNotes.ts`, pure): the windows, the join and the note picking are a port of Basic Pitch's own, without its second "melodia" pass (fewer false notes, AX-0). Checked against the Python original on the same answers (a constructed matrix in the test) and on a rendered piano passage run in Chromium: 43 notes of 43, starts within 8 ms.
- **Lead line** (`src/core/import/melody.ts`): the highest of a moment's strong notes (at least 0.8 of the strongest), a lower note starting under a sounding lead is accompaniment, the pitch range G3 to C7 by default. The other notes of a moment stay in the preview as `others`.
- **Quantiser** (`src/core/import/audioPiece.ts`): the grid from a guessed tempo (the notes' starts line up best, 60 to 260 beats a minute) and first beat, the person's meter and swing (a swung pair, two thirds of a beat apart, as two straight eighths), starts and ends to the sixteenth, a gap of an eighth or less after a note closed by lengthening the note, notes across bar lines as ties, the key by the scale that holds most of the notes, right hand only, everything that did not fit listed (before the first bar, past the last, off the keyboard, no room, two notes in one sixteenth: the stronger stays).
- **Measured** on a rendered two-hand passage (synthetic piano from the game's samples, 80 beats a minute, human timing): tempo found exactly, 14 lead notes for the 14 melody notes, about 9 to 10 of them the right pitch: the model missed some notes (about the same as the Python original), and a left-hand note near the tune's pitch is sometimes taken as the tune. A real band recording is not measured (NEEDS-HUMAN below).

## Plan (the slices)

**Slice 0 (prerequisite, useful alone, not built): MIDI to chart.** A pure standard MIDI file reader that gives the same lead-line input, so a `.mid` file imports as a draft piece (ft_Y_04 "MIDI open") and the quantiser is measured on exact notes. Built on the studio's `midi` source.

**Slices 1 and 2 (built):** the quantiser and audio to notes, above.

**Slice 3 (partly built): the recording beside the staff.** The utility plays the recording and the draft; in the piece maker the import should write a bar map (the second where each bar starts) so a key plays the original from the bar under the cursor, as the photo lies behind the staff (ft_Y_04 slice 4). Needs the studio in the piece maker (ft_Y_24 steps 2 and 3).

**Slice 4 (later, only for solo piano recordings, and only if the measured readiness is too low): a piano-trained model** (Kong or Transkun) as an optional local program like Audiveris, giving the same notes list. Needs its checkpoint licence and size checked first (above), and a decision on whether a 170 MB download fits (d068).

**Out of scope for now:** full songs with voice and drums beyond the lead line; source separation; pedal; velocity as dynamics; tempo and meter changes inside the piece (the piece maker refuses them already); a pick-up (set the first beat a bar early and the pick-up falls in a bar of rests); half-time (enter half the tempo); chord symbols from the other notes (the idea of the section below); a recording from the teacher's phone (ft_Y_18); ornaments.

## Effort

Large, about 6 to 8 sessions, in this order, each worth stopping at: MIDI reader (1), quantiser with its tests on MIDI (2), model in the browser plus preview (1 to 2), recording behind the staff (1 to 2), measuring on real recordings and tuning (1). The model is the cheap part; the quantiser and the checking are the work.

## Risks

- **Quality:** a wrong note on the staff teaches the wrong thing. The mitigation is the same as for photos: a preview, the readiness number, the recording beside the staff, and a person's save as the only approval.
- **Rhythm:** tempo and meter guesses fail on rubato, a pick-up and 6/8. Asking for tempo and meter first avoids the worst.
- **Real recordings are harder than the tests:** the 0.43 to 0.82 above is from synthetic, clean-ish audio; the real number is unknown until measured.
- **Licences of weights:** only basic-pitch's is confirmed (Apache-2.0); the piano models' checkpoints are not.
- **Copyright:** a recording of protected music gives a protected score; it stays an own piece with licence `NaN` and is never committed, as photo imports.

## What the maintainer wants it for

The recordings to bring in are mostly **band or ensemble recordings, not solo piano**, for example a jazz-manouche standard such as Django Reinhardt's "Minor Swing" (guitars, violin, bass). The wish is the tune and its harmony on the staff, to learn it ([ft_Y_22](ft_Y_22-style-and-artist-courses.md) is the course that would use such heads). So the target of the MVP is a **melody draft**, not a two-hand score (AX-0: a beginner plays the tune first).

What that changes (AX-3 provisional):
- **Melody mode first.** The model reads every note of the mix; the draft keeps one line, the lead (the highest strong note at each moment, a pitch range for the instrument, a minimum length), and drops the rest. The rest of the mix is not thrown away: its notes feed only the **chord symbols** (the chords of the bar from the pitch classes under the tune), so the harmony can be shown as symbols, never as invented left-hand notes.
- **The generic model is the right start** (it is not piano-trained, and a piano-only model would do worse on guitars and violin); a piano model would not help here, so slice 4 below is dropped for this use.
- **Swing is not straight eighths.** A swung pair is nearer a triplet pair than two eighths; the quantiser takes a "swing" choice per piece (straight, or swung read as straight eighths), since the piece maker holds no triplets of eighths on a free grid (ft_Y_04 TODO on `(3`). Fast tempos (about 200 beats a minute and over) are counted in half-time bars for the same reason; the person picks.
- **Lead and rhythm guitar play the same pitches** at once in such music; a lead picked by loudness alone will jump between them, so the person gets the draft with its alternatives (a second candidate note at the same moment) shown in the preview.
- **Not measured.** Nothing in the measurement above is a band recording; no recording was available to this work (and none belongs in the repository). The real figure is unknown until measured on one, so a measurement on the wished-for recording comes before any building (the spike in the TODO below).
- **Copyright:** the piece stays an own piece (licence `NaN`, private). Whether such a tune may ship in a course depends on its authors' dates and on the player's country; "Minor Swing" is credited to two people, so this is **not settled**, and nothing is shipped until the maintainer says (ft_Y_22 keeps its rule: public domain or our own writing only).

## Open questions

The technical ones (model, runtime, quantiser) are decided above.

- NEEDS-HUMAN: try the utility on a real band recording (`npm run audio-import`, open the address it prints, drop the file; the recording stays on the computer and is never committed) and say how many of the tune's notes came out right, and what the draft got wrong first (the tempo, the lead picked, the rhythm).
- NEEDS-HUMAN: is a **melody plus chord symbols** draft the right result, or should the draft carry a left-hand part too?

## Acceptance criteria

- **ft_Y_23.AC1** The notes picked from the model's answers equal those of Basic Pitch's own picking (inferred onsets on, melodia pass off): a note starts at a peak of a pitch's onset curve and lasts while its frames stay lit; too-short notes, weak onsets and pitches outside the range are left out; a later note cuts an earlier one of the same pitch (`src/core/import/audioNotes.test.ts`).
- **ft_Y_23.AC2** The recording is cut into the model's windows (silence in front, an overlap) and the answers are joined by dropping the frames at the windows' edges, cut to the recording's length (`src/core/import/audioNotes.test.ts`).
- **ft_Y_23.AC3** The lead line is the highest strong note of each moment; a lower note under a sounding lead does not cut it, a higher or near one does; a lead ends where the next begins; notes outside the range and leads too short are dropped (`src/core/import/melody.test.ts`).
- **ft_Y_23.AC4** A lead line on a grid becomes a right-hand piece: starts and ends on the sixteenth, small gaps closed, bar lines crossed by ties in the lengths the piece maker has, a swung pair as two straight eighths when swing is on, black keys spelled by the key, the tempo rounded into the piece maker's, and the notes before the first bar, past the last bar or off the keyboard listed (`src/core/import/audioPiece.test.ts`).
- **ft_Y_23.AC5** The tempo and first beat are guessed from where the notes start (none for fewer than four notes), and the key from the scale that holds most of the notes, major or minor (`src/core/import/audioPiece.test.ts`).
- **ft_Y_23.AC6** In the utility a dropped recording is read in the browser, the draft is shown and downloaded as an own piece file (licence `NaN`) starting on the tune's first note, and a changed tempo changes the draft (`tests/e2e/audio-import.spec.ts`, a synthetic recording made in the test). A real band recording: needs human.

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- TODO(R3): slice 0, the MIDI reader, as the `midi` source of [ft_Y_24](ft_Y_24-import-studio.md).
- TODO(R3): the audio source in the piece maker's Import (ft_Y_24 step 3), after the maintainer sees a sketch of its control (d282).
- IDEA(Later): chord symbols over the draft from the pitch classes under the tune, so the harmony shows as symbols and never as invented left-hand notes.
- IDEA(Later): a pick-up and a half-time choice in the grid; a swing guess from the notes' spacing.
