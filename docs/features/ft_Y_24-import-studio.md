---
id: "ft_Y_24"
title: "The import studio"
scope: "One place between the piece maker and the readers that turn a photo, a PDF, a score file, a MIDI file or a recording into notes: every source goes through the same steps (choose, prepare, read, check, open), ends as the same draft, and shares the check (key, clefs, how much came in whole) and the own piece file"
effort: "large"
status: "started: the shared model (sources, steps, draft, check, own piece file) is built and the audio source uses it in a utility of its own (`npm run audio-import`); the photo and PDF tools, the manager's queue and the piece maker's Import are not moved onto it yet"
completeness: 25
depends_on: ["ft_Y_04", "ft_Y_19", "ft_1_02b"]
---
# ft_Y_24: The import studio

Index: [FEATURES.md](FEATURES.md). Generalises what the photo tool and the PDF tool of [ft_Y_04](ft_Y_04-piece-import.md) and the queue of [ft_Y_19](ft_Y_19-managers-piece-maker.md) each did their own way, so the next source (a MIDI file, a recording: [ft_Y_23](ft_Y_23-piece-from-audio.md)) adds only what is its own.

AX-0: the student gets pieces to play sooner when bringing one in is the same few steps whatever it comes from, and a draft is always checked before it is kept (d286). Everything in the studio is the application's look, a plain page (d338), never the adventure's.

## Rules

1. **Sources.** A source is a kind of file by its ending: `photo` (jpg, png), `pdf`, `score` (musicxml, xml, mxl), `midi` (mid, midi) and `audio` (mp3, wav, ogg, m4a, flac). One table (`SOURCES` in `src/core/import/studio.ts`) holds each source's endings, its steps, whether reading needs a program on the computer (Audiveris reads photos and PDFs; the others read in the browser) and whether it is built; `sourceOf(name)` answers from it, and the piece maker's Import uses it to choose the tool.
2. **Steps** (the table is built; the pages are planned, plan 2). Every source is chosen, then (when it has something to set) prepared, read, checked and opened: photo turns and crops, a PDF chooses its pages, audio sets the tempo, meter, swing and range, a score file needs nothing. A step is a place in a plain page over the piece maker, with Esc and Close leaving the piece maker as it was.
3. **One draft.** A source ends as a draft (`Draft`): a piece of the piece maker, the places it could not hold (`ImportProblem`, with bar, beat and hand) and what was left out, said in words. Nothing is dropped silently.
4. **One check** (the counting is built and the audio page shows it; the key and clef fixes work in the photo and PDF tools only, plan 2). The check step shows the draft's bars, the bars with something to fix and the share that came in whole (`checkOf`, `readiness.ts`), and puts right what a reading most often gets wrong: the key signature and a hand's clef (`photoFix.ts`), whatever the source. The result is previewed before it is kept.
5. **One file.** A kept draft is an own piece (licence `NaN`, private, never committed) written by one function (`ownPieceFile`): the photo importer and the audio page both use it, and the piece maker's Import takes it back unchanged.
6. **The manager's queue** (planned, plan 4) (ft_Y_19) holds a row of any source, with its readiness and the same Fix.

## Plan

1. Built: the model above (`src/core/import/studio.ts`), used by the photo importer's file writing, the piece maker's choice of tool and the audio page.
2. TODO(R3): one plain page frame (the header, the steps, the foot message, Esc and Close) that the photo tool, the PDF tool and the audio tool all sit in, instead of three copies; move the photo and PDF tools onto it with their end-to-end tests unchanged (`src/game/editor/photoTool.ts`, `bookTool.ts`).
3. TODO(R3): the audio source in the piece maker's Import where the game's local server offers the model and the runtime (about 15 MB, kept out of the release zip: d068, size). Needs a sketch of the control for the maintainer first (d282).
4. TODO(R3): the MIDI source (ft_Y_23 slice 0), and audio and MIDI rows in the manager's queue.
5. TODO(R3): the text of the studio's pages goes through string keys (write-ui-text) when it moves into the piece maker; the audio utility is English, as the other tools are.
6. IDEA(Later): the readiness of a draft counts a recording's uncertain notes (low strength, others at the same moment) as places to check, so the same Fix goes to them.

## Acceptance criteria

- **ft_Y_24.AC1** A file name is read as a source by its ending whatever the case (a photo, a PDF, a score, a MIDI file, a recording) and as nothing else otherwise; no ending belongs to two sources; every source is chosen first, read, checked and opened last (`src/core/import/studio.test.ts`).
- **ft_Y_24.AC2** The check step gives a draft's bars, its bars with a problem in order and the share that came in whole; an audio draft's notes left out are problems of their bars (`src/core/import/studio.test.ts`, `src/core/import/audioPiece.test.ts`).
- **ft_Y_24.AC3** Any draft is written as an own piece file (licence `NaN`) that the piece maker's Import takes back as the same piece (`src/core/import/studio.test.ts`, `tools/import/photo.test.ts`).
