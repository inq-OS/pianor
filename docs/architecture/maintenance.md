# Maintenance sweep

A whole-codebase review: the static analysis added in d063, three read-only audits (core and
tools; game, io and dev; docs and tests), and what they found. This file lists
what is open and the proposals. Larger items are numbered below.

## In one paragraph

The architecture holds. `src/core` imports no Phaser, DOM, Web MIDI or Web Audio; time runs in ticks on an injected
clock; the judge talks to the tug, progression and the scenes only through versioned events; every persisted format has a
schema, a `schemaVersion` and a migration path; there are no import cycles (348 modules). The debt is of two kinds:
**copy-paste** of small things (music primitives in core, building blocks in scenes), and **async edges** in the scenes,
where a promise was started and nobody handled its failure or a second click. In C/C++ terms: the hardware layer is
clean, the application layer has grown by copying functions between files, and a few callbacks had no
re-entrancy guard.

## Open

| Item | What | Size |
|---|---|---|
| 1 | Profile migrations read today's defaults, so changing a default rewrites old saves | small, save format |
| 4 | Scenes: speech bubble, results panel, option rows, top bar and typed scene keys as shared blocks | small each |
| 5 | Core: one home for music primitives; split `lintPiece`, `parseAbc`, `layoutStaff`, `generatePiece` | medium to large |
| 6 | English in the editor's status line and the tag ids on the info card | small |
| 7 | Tests and docs tooling: untagged core features, path check scope | small each |
| 8 | Start-up: `void startGame()` in `src/main.ts` has no `.catch`, so a failed store, piece load or font load leaves a blank page; and no `unhandledrejection` handler exists outside the opt-in debug capture | small |
| 9 | Silent saves: `saveWorld` (`AdventureScene`, `ProfileDashboardScene`), `ownSongs.save` (`SongScene`, `EditorScene`) and `addTrainerXp` (the trainer scenes) return `false` on a failed save and nobody reads it; `BeatLanesScene` already shows `saveFailed` | small |
| 10 | Stuck screens: `.then` with no `.catch` on `learn.startOver` and `learn.finish` (`PracticeScene`), a bubble choice's `onPick` (`PixelScene.openBubble`), setting writes (`PiecesScene`, `EarTrainerScene`); check that every promise `PracticeScene.leave` waits for settles | small |
| 11 | Trainer scenes: Note, Chord and Shape repeat one round loop (the key listener, the again pause, the XP delta, the level reached, the result line, about 30 lines each) | medium |
| 12 | Large scenes: `EditorScene` (4170 lines), `PracticeScene` (2704), `ProfileDashboardScene` (1808); no function is above the complexity limit, so the size is many medium methods in one class | large |

- TODO(builder, R2): items 8 to 10: one start-up `.catch` and a global `unhandledrejection` handler that log and show a plain symbol notice; a symbol notice where a save returns `false`, as `BeatLanesScene` does; a `.catch` on each listed `.then`, and `Promise.allSettled` where a screen waits before it leaves. A failure must never leave a blank or frozen screen, nor lose a save without a sign.
- TODO(builder, R3): item 11: a round driver in `src/core/trainer/` (lives, again pause, XP delta, level reached) and one trainer base scene; first sight (ft_1_49) and the scales and chords trainer (ft_1_29) build on it.
- TODO(builder, R3): item 12: split by what the screen holds, never in one pass: the practice screen's learning view, results and toolbar into `game/practice/` parts; the editor's bubble, circle and band drawers into `game/editor/`. Each split keeps the screenshots unchanged.

## Proposals and ideas not filed

These are judgement calls or questions for the maintainer rather than defects; listed so they are not lost.

- **XP bank bite.** `baseBite` in `src/core/scoring/xpBank.ts` returns at least 1 even when the configured `bitePercent`
  is 0, which the content schema allows, so the bite cannot be switched off from content. Either the schema says
  `min(1)` or the code returns 0. The maintainer's call.
- **Sections are recognised by their id** (`isSection` looks for `#bars-` in the chart id), and that decides whether XP is
  paid. A field on the chart, or `sliceChart` returning `{ chart, section }`, would be sturdier; it touches the chart
  schema, so it is an architect question.
- **Localised text in the data layer.** `core/chart/tempoLabel.ts` and `core/editor/pieceFile.ts` return English strings;
  returning keys and parameters would keep the chart model free of UI text.
- **Fixtures.** `docs/testing.md` aims for a canonical fixture per level and notation feature; there are two. A fixture
  each for rests, eighths, dotted half notes and chords would make the golden and replay tests broader.
- **Coverage outside the gate.** Only `src/core` and `tools/` are gated at 90%; a gate on `src/io` is proposal 1 in
  [test-coverage.md](test-coverage.md).
- **Move `CompositeKeyboard`** out of `src/io/mock/`: it is production code (it merges the real MIDI input).
- **Complexity limit.** Once the hotspots in [static-analysis.md](static-analysis.md) are split, lower the limit from 30
  to 20, the usual threshold in C metrics tools.
