# Build and performance check

A review of the production build, the dependencies, start-up, the per-frame work in the scenes and the
path from a MIDI key to the judge and the piano sound. Measured in a Linux cloud container with the virtual EZ-220; nothing
here was measured on the real keyboard or the target tablet (that part needs a human).

## In one paragraph

The hot paths are in good shape. A key press goes from `MIDIMessageEvent` to the judge in one synchronous call chain,
with the event's own timestamp moved onto the audio clock, so frame rate never adds latency to judging. The per-frame work
is one playhead line in Tempo mode and nothing at all in Wait mode. The cost is at start: Phaser is 83% of the shipped
JavaScript. Dependencies have no known vulnerabilities and are at most a patch behind. In C/C++ terms: the ISR is short
and timestamped at the source, the main loop is idle, and the image is mostly the vendor library.

## Build output

`npm run build` (18 MB `dist`, 6.4 MB gzipped; a cold paint of the pictures takes about 65 s, a warm one a few seconds):

| Part | Size | Gzipped | What it is |
| --- | --- | --- | --- |
| `main` | 1,848 kB | 530 kB | the game, zod and the other libraries |
| `phaser` | 1,367 kB | 357 kB | the engine, its own chunk so it stays cached |
| 32 picture chunks | about 11 MB | about 5.5 MB | 8 places at 4 hours of the sky, each loaded when a scene shows it (d143) |
| `pdf` + `pdf.worker` | 1.7 MB | about 0.45 MB | pdf.js, fetched only when a PDF is chosen in the piece maker |
| `studio`, `manager`, `spike` | 41 kB | 15 kB | small pages of their own (the spike page is left out of the release zip) |
| piano samples | 1.4 MB | (mp3) | 21 Salamander samples, fetched in parallel after start |

While the scripts load the page shows its own splash (`#splash` in `index.html`: the game's sign and a running line, no words since neither the font nor the language is in yet, d288); the game's first picture takes its place.

The dev demos and autoplay are `import.meta.env.DEV` only and are not in the production build.

## What runs as a separate program

A feature is a separate program (the game's server starts it when asked) when it is heavy, rarely used and works on
files, not on the live game: Audiveris reads sheet music, the audio import turns a recording into a piece. A
feature stays in the game when it is small or needed while playing. Measured, and left in: the page, studio and
manager screens (41 kB), zod, `ts-fsrs`, `uqr` and the crypto packages (together under 150 kB in the bundle).

- **Picture format.** Pictures are LZ-packed palette indexes in base64, inside JS modules. Stored as indexed PNG instead
  they come out 5% (port), 17% (knoll), 21% (map) and 41% (room) smaller after gzip, about 1 MB of the 5.5 MB in all.
  Not worth a new loader and a second format (the game needs raw palette indexes, not canvas pixels). Reconsider only if
  the release zip size becomes a problem.
- **Painting cost.** The painted pictures are cached in `node_modules/.cache/pianor-keri` (one file for each picture, keyed on the files that picture is painted from, `PICTURE_ENTRIES` in `tools/vite-keri.ts`: a change to one scene's art paints that scene only)
  and in CI (`ci.yml`, paint cache). Only a clean clone or a changed painter pays the cold 65 s.

## Proposals and issues

- **Phaser's size.** The prebuilt `phaser.esm.js` cannot be tree-shaken, so physics,
  tilemaps and the rest ship. Recommendation: measure time to menu on the target tablet first (ft_0_14), then decide
  between leaving it and a custom Phaser build.
- **zod is in every page.** It is 89 kB (most of a 31 kB gzipped chunk) and only checks loaded data. Fine for now; if size matters later,
  validated content can be checked at build time and the game can trust the compiled JSON.
- **Offline and install (ft_0_14).** There is no web app manifest or service worker yet, so the game needs the network on
  every start and the 1.4 MB of samples are fetched each time the browser cache drops them. ft_0_14 covers it.

## Dependencies

- `npm audit`: 0 vulnerabilities.
- Unused dependencies: none (`npm run analyze:unused`, knip, passes).

## Hot paths, read and judged

- **MIDI in** (`src/io/midi/WebMidiKeyboard.ts`, `parse.ts`): one handler per input, no allocation beyond the
  `NoteEvent`, active sensing and clock bytes dropped at the first check. Time is `event.timeStamp` moved to the audio
  clock (`clock.fromDomTime`), not the time the handler ran, so a late frame does not make a note late.
- **Judge and view**: the controller judges inside the event; the scene redraws the notes' Graphics once per judged note
  (`StaffView.applyProgress`), not per frame. A text change makes a new small texture and frees the old one
  (`PixelImage.setBitmap`), and `PixelText.setText` skips unchanged text.
- **Per frame** (`PracticeScene.update`): returns at once in Wait mode. In Tempo mode it advances the clock, moves the
  playhead (one cleared and redrawn line) and turns the page only when the page changes.
- **Sound**: samples load in parallel; a note picks the nearest of 21 samples (a loop of 21, negligible). The
  `AudioContext` uses `latencyHint: 'interactive'`.
- **Metronome** (`src/io/audio/Metronome.ts`): a look-ahead scheduler on the audio clock, the standard pattern.

## Measured on the built game

Playwright's Chromium at 1536x864, scale 1.25, with a save from a simulated year (six days a week, about 220 bars a day,
run through the real save code). "Quarter speed" is the browser's own CPU brake (4x). The container draws without a
graphics card, so drawing looks slower here than on any real machine; the saves were timed with the drawing stopped.

| What | Full speed | Quarter speed |
| --- | --- | --- |
| Start to the main menu, new player | 1.1 to 1.3 s | 3.1 to 4.2 s |
| Start to the main menu, a year's save | 2.0 to 2.3 s (before the two save fixes) | 4.1 to 5.0 s (was 5.9 to 7.0 s) |
| Open a screen, slowest (the piece list) | | 1.0 s |
| Work a frame, Wait mode, short piece | | 5.6 ms median, 12 ms p95 (a frame is 16.7 ms) |
| Work a frame, the game plays 617 notes in 35 bars | | 13 ms median, 24 ms p95 |
| A finished bar saved, a year's save: the page stands still | | 37 to 49 ms (was 313 to 364 ms, the first one 1.6 s) |

- **The save** grows only by the practice log: about 350 bytes a bar, 13 MB after a year, 39 MB after three. How it is
  written without costing more each day: [core_11](../features/core_11-save-documents.md).
- **Memory:** eight screens opened 20 times each: heap 26 to 33 MB, the number of textures flat.
- **Sound:** the game adds 2 ms before a piano note is heard (it was 6 to 17 ms, ft_0_07.AC5) and 6 ms in the compressor
  that keeps chords from clipping; the browser's own delay comes on top.

Not checked here: frame times on a real graphics card and on the tablet, a real disk, the sound's whole way to the ear,
and the EZ-220's own MIDI latency (ft_0_01 spike). They need a human or the device.

## TODO

Work tags ([how-we-work.md](../how-we-work.md)); the closed issue in brackets keeps the earlier discussion.

- NEEDS-HUMAN (maintainer): may PDF import require the separate helper? If yes, pdf.js (1.7 MB, two dependencies) can leave the game: Audiveris already reads the PDF, and the helper would draw the page pictures.
- NEEDS-HUMAN: the cold time to the menu on a modest laptop at 1920x1080. A trimmed Phaser build is reconsidered only if it is over about 3 seconds. The painted pictures load per picture and hour (d143), so measure with the first scene's.
- TODO(R3): Phaser sends the staff's still parts (lines, heads, stems) to the graphics card as shapes again every frame; its shape drawing is about two thirds of the 13 ms above. Kept as one picture until something changes, a long piece costs what a short one does. Waits on the maintainer's laptop: whether a long piece drops frames there at all.
