# Maintenance sweep

What is open in the structure of the code, and the ideas for it that wait. The layering holds and lint keeps it: `src/core` imports no Phaser, DOM, Web MIDI or Web Audio, and nothing outside itself but zod, ts-fsrs and content; `src/io` uses `core`; `src/game` never imports the MIDI, audio, storage, file or mock code of `io`; the composition root builds everything. In C/C++ terms the hardware layer is clean, and the application layer has grown by copying functions between files.

## Open

| Item | What | Size |
|---|---|---|
| 11 | Trainer scenes: Note, Chord and Shape repeat one round loop (the key listener, the again pause, the XP delta, the level reached, the result line, about 30 lines each) | medium |
| 12 | Large scenes: `EditorScene`, `PracticeScene` and `ProfileDashboardScene`, about 3,000 to 4,500 lines each; no function is above the complexity limit, so the size is many medium methods in one class | large |
| 13 | One writer per player is kept by each method of `ProfileService`, not by the store it writes to | medium |
| 14 | Percent, share (0 to 1) and beats a minute are all plain numbers: a mix-up compiles | medium |
| 15 | The practice log is a capped list of the newest bar plays and also the only source of facts that must outlive it | small |
| 16 | A played gap is held against its written length in five places (`wait.ts`, `pulse.ts`, `tempo.ts`, `livePace.ts`, `playXp.ts`) | small |
| 17 | The teacher's pages are copies: Snippet and Helper share about 80 lines, and Key lights, Young, Learn help and Start levels one "rows, Save, back" page | small |

- TODO(R2): item 13: a player's store that takes the lock, reads again and writes in one step, so no caller can write what it read too early; `ProfileService` keeps only what the screens show. With it goes the app folder below.
- TODO(R3): an app folder under `src/` with its own lint boundary (no Phaser, no DOM; `core` and `io` interfaces only) and the coverage gate, holding `ProfileService`, `OwnPieces` and the practice session classes that import no Phaser: the layer between the scenes and the core.
- TODO(R3): no `index.ts` barrels under `src/core/`: a core module's interface is its file's exports, kept small by knip's unused-export check and the lint boundaries; remove the barrels and let their importers import the file.
- TODO(R2): item 14: named number types for a whole percent, a share and a pace, each made by one function that rounds or checks, taken first by the save format and the judge's settings; then a fraction of a percent handed to the save does not compile.
- TODO(R2): item 15: facts beside the log, not read from it: a gold bar kept when it is won (about 130 rounds of four bars of a learned 32-bar piece push the other bars' plays out and their gold fades, `goldenBars`); a new feature that reads the log says what it does when a play is dropped.
- TODO(R3): item 16: one function gives a play's gaps (moments, chords, ties, swing, fermata, time away), and the five read it.
- TODO(R3): item 17: one base page for the teacher's settings (the draft, Save that says when it failed, back), taken by a page when it is next changed.
- TODO(R3): item 11: a round driver in `src/core/trainer/` (lives, again pause, XP delta, level reached) and one trainer base scene; first sight (ft_1_49) and the scales and chords trainer (ft_1_29) build on it.
- TODO(R3): item 12: split by what the screen holds, never in one pass: the practice screen's learning view, results and toolbar into `game/practice/` parts, first what a pass measures (onsets, time away, bars played: a page opened over the piece once cost XP because each page had to be remembered by hand); the editor's bubble, circle and band drawers into `game/editor/`. Each split keeps the screenshots unchanged.

## Ideas

Not planned; listed so they are not lost.

- IDEA: `baseBite` in `src/core/scoring/xpBank.ts` returns at least 1 even when `bitePercentByLevel` says 0, which the content schema allows, so content cannot switch the bite off: `min(1)` in the schema, or 0 from the code.
- IDEA: a section is known by its id (`isSection` looks for `#bars-` in the chart id), and that decides whether XP is paid. A field on the chart, or `sliceChart` returning `{ chart, section }`, would be sturdier; it touches the chart schema.
- IDEA: a canonical chart fixture for each of rests, eighths, dotted half notes and chords (there are two charts), so the golden and replay tests reach further.
- IDEA: a small table test of the rooms above the staff (`staffRooms` in `src/core/layout/staff.ts`) for each clef and range; swapping the treble and bass room failed no unit test, only a screenshot would tell.
- IDEA: `CompositeKeyboard` out of `src/io/mock/`: it merges the real MIDI input, so it is production code.
- IDEA: the complexity limit of `eslint.config.js` from 30 to 20, the usual threshold in C metrics tools, now that no function is above 30.
- IDEA: the clef and brace boxes in `src/core/layout/staff.ts` (bare numbers in staff spaces) in one named table. Otherwise numbers stay as they are: a value that means something and stands in more than one place is named; pixel layouts, palettes and theory tables are data.
- IDEA: the switches of [url-switches.md](../url-switches.md) as a generated table; `keys` (`src/main.ts`), `lesson` and `step` (`src/studio/preview.ts`) are still read outside `createConfig`.
- IDEA: one home for the semitones of the seven letters, `STEP_SEMITONES` in `src/core/chart/pitch.ts`: the table stands again in `templates/instantiate.ts`, `generate/theory.ts`, `import/audioPiece.ts`, `import/beginner.ts`, `sight/passage.ts` and `young/colours.ts` under `src/core/`, and in `src/game/editor/bookTool.ts`, `src/game/EarSessionScene.ts` and `src/studio/stage.ts`.
- IDEA: `npm run check` runs its steps side by side, as the Stop hook does.
- IDEA: Playwright's own container image for the CI browser jobs: `playwright install --with-deps` runs apt in every shard, about a minute each. The image's version must follow `package-lock.json`.
