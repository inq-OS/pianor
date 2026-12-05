---
id: "ft_Y_23"
title: "A piece from a recording"
scope: "Import a piece from an audio file (mp3, wav, ogg, m4a of piano playing) into the piece maker: a model finds the notes, a quantiser puts them in bars, and the person fixes the rest by hand with the recording playing beside the staff"
effort: "large"
status: "idea, shelved: evaluated, nothing built; the MIDI reader of ft_Y_04 comes first"
completeness: 0
depends_on: ["ft_Y_04", "ft_1_02b", "ft_Y_19"]
---
# ft_Y_23: A piece from a recording

Index: [FEATURES.md](FEATURES.md). Builds on piece import ([ft_Y_04](ft_Y_04-piece-import.md): the chart, `fromChart`, the list of bars to fill by hand), the piece maker ([ft_1_02b](ft_1_02b-own-pieces-as-files.md)) and the manager's piece maker ([ft_Y_19](ft_Y_19-managers-piece-maker.md): the queue and the readiness number).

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

## MVP design (AX-3 provisional until tried)

**Where it runs.** The game runs on the player's own machine and is never hosted (d068), so nothing is sent away. The MVP uses basic-pitch's ONNX model **in the browser** through `onnxruntime-web` (MIT): 230 KB of model, no server, no Python, works in the release zip too (unlike photo import, which needs Audiveris and the dev server). The browser decodes mp3, wav, ogg and m4a itself (Web Audio `decodeAudioData`, then resample to 22.05 kHz mono). The note-building step after the model (peaks to notes) is a small port of its published algorithm, in pure TypeScript in `src/core/import/` (no Phaser, DOM or Web Audio there; the model call stays in `src/io/`). Only `onnxruntime-web` is a new dependency (to record in `docs/dependencies.md`). The later piano-specific model (below) is an optional local program found like Audiveris, never bundled.

**Slice 0 (prerequisite, useful alone): MIDI to chart.** A pure standard MIDI file reader and the quantiser below, so a `.mid` file imports as a draft piece (ft_Y_04 "MIDI open"). It is measured on exact notes, so the quantiser's errors are separated from the model's.

**Slice 1: the quantiser** (a new pure module in `src/core/import/`, tests first). Input: notes in seconds (from MIDI or from the model). Steps:
1. Tempo and bar line: the person gives the tempo and meter in the check step (a tap, a typed BPM, or "use the guess"); the guess takes the grid whose beat positions leave the smallest total error, with the first beat chosen the same way. The guess is shown with its error and is never used silently (d286). AX-3 provisional: asking is simpler and more reliable than a neural beat tracker, and the piece maker already asks for meter (`meterGuess`).
2. Starts snap to the nearest sixteenth of that beat; ends snap to the lengths the piece maker holds (`fromChart` already lists what it cannot: triplets, thirty-seconds, off-grid starts). A start with no close grid point is listed, not moved far.
3. Key: the key signature with the best fit to the pitch classes; spelling follows the key (a wrong spelling is a one-key fix in the piece maker).
4. Hands: pitches split at a point that moves with the music (a gap rule, middle C as the default); notes the rule cannot place are listed, as `fromChart` lists notes on no hand.
5. Out comes a chart, so `fromChart`, the readiness number of ft_Y_19 and the list of bars to fix work unchanged.

**Slice 2: audio to notes.** The decode, the model, thresholds that favour fewer false notes (an extra note costs the student more than a missing one, AX-0: every shown note must be playable and right), and a piano-roll **preview picture before anything is saved** (d286): the notes found, the bar lines the quantiser chose, and the notes dropped as too short or too quiet.

**Slice 3: the recording behind the staff.** Where the photo lies behind the staff (ft_Y_04 slice 4), the recording plays beside it: the import writes a bar map (the second where each bar starts), and a key plays the original from the bar under the cursor, as Listen plays the piece, so the person hears the difference and fixes it. Bars are fixed in the piece maker as for a photo (the list of bars to fill, B to the next).

**Slice 4 (later, only if the measured readiness is too low): a piano-trained model** (Kong or Transkun) as an optional local program like Audiveris, giving the same notes list. Needs its checkpoint licence and size checked first (above), and a decision on whether a 170 MB download fits (d068).

**Out of scope for the MVP:** full songs with voice and drums (a melody-only mode that keeps the top line would be the first thing to try, AX-0: a beginner plays the tune); source separation; pedal; velocity as dynamics; tempo changes and meter changes inside the piece (the piece maker refuses them already); a recording from the teacher's phone (ft_Y_18, after the file version works); ornaments.

## Effort

Large, about 6 to 8 builder sessions, in this order, each worth stopping at: MIDI reader (1), quantiser with its tests on MIDI (2), model in the browser plus preview (1 to 2), recording behind the staff (1 to 2), measuring on real recordings and tuning (1). The model is the cheap part; the quantiser and the checking are the work.

## Risks

- **Quality:** a wrong note on the staff teaches the wrong thing. The mitigation is the same as for photos: a preview, the readiness number, the recording beside the staff, and a person's save as the only approval.
- **Rhythm:** tempo and meter guesses fail on rubato, a pick-up and 6/8. Asking for tempo and meter first avoids the worst.
- **Real recordings are harder than the tests:** the 0.43 to 0.82 above is from synthetic, clean-ish audio; the real number is unknown until measured.
- **Licences of weights:** only basic-pitch's is confirmed (Apache-2.0); the piano models' checkpoints are not.
- **Copyright:** a recording of protected music gives a protected score; it stays an own piece with licence `NaN` and is never committed, as photo imports.

## Open questions

The technical ones (model, runtime, quantiser) are decided above. The ones that are the maintainer's:

- NEEDS-HUMAN: what kind of recordings will be brought: solo piano (the MVP's target), or songs with singing and a band (then a melody-only draft is the realistic goal)?
- NEEDS-HUMAN: is a **melody-only draft** (the top line, no left hand) a useful result for a young beginner, or is a two-hand score the only thing worth importing?
- NEEDS-HUMAN: two or three real recordings (kept local, never committed) to measure the readiness on, when this is picked up.

## Acceptance criteria

None until planned.

## TODO

Work tags ([todo-tags.md](../automation/todo-tags.md)).

- IDEA(architect, Later): slice 0 first, the MIDI reader and quantiser of ft_Y_04, then slices 1 to 3 as above; take the criteria from this file when the maintainer unshelves it.
- IDEA(architect, Later): ask the maintainer the questions above once, when it is unshelved; record the answers as plain rules (d165).
