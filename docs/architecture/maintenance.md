# Maintenance sweep

A whole-codebase review: the static analysis added in d063, three read-only audits (core and
tools; game, io and dev; docs and tests), and what they found. This file lists
what is open and the proposals. Larger items are numbered below.

## In one paragraph

The architecture holds. `src/core` imports no Phaser, DOM, Web MIDI or Web Audio; time runs in ticks on an injected
clock; the judge talks to the tug, progression and the scenes only through versioned events; every persisted format has a
schema, a `schemaVersion` and a migration path; there are no import cycles (348 modules). The debt is mostly
**copy-paste** of small things (music primitives in core, building blocks in scenes). In C/C++ terms: the hardware layer
is clean, and the application layer has grown by copying functions between files.

## Open

| Item | What | Size |
|---|---|---|
| 1 | Profile migrations read today's defaults, so changing a default rewrites old saves | small, save format |
| 4 | Scenes: speech bubble, results panel, option rows, top bar and typed scene keys as shared blocks | small each |
| 5 | Core: one home for music primitives; split `lintPiece`, `parseAbc`, `layoutStaff`, `generatePiece` | medium to large |
| 6 | English in the editor's status line and the tag ids on the info card | small |
| 7 | Tests and docs tooling: untagged core features, path check scope | small each |
| 11 | Trainer scenes: Note, Chord and Shape repeat one round loop (the key listener, the again pause, the XP delta, the level reached, the result line, about 30 lines each) | medium |
| 12 | Large scenes: `EditorScene` (4622 lines), `PracticeScene` (3810), `ProfileDashboardScene` (2815); no function is above the complexity limit, so the size is many medium methods in one class | large |
| 13 | One writer per player is kept by each method of `ProfileService`, not by the store it writes to | medium |
| 14 | Percent, share (0 to 1) and beats a minute are all plain numbers: a mix-up compiles | medium |
| 15 | The practice log is a capped list of the newest bar plays and also the only source of facts that must outlive it | small |
| 16 | A played gap is held against its written length in five places (`wait.ts`, `pulse.ts`, `tempo.ts`, `livePace.ts`, `playXp.ts`) | small |

- TODO(R2): item 13: a player's store that takes the lock, reads again and writes in one step, so no caller can write what it read too early; `ProfileService` keeps only what the screens show. With it, the app folder of [architecture-review.md](architecture-review.md) point 2.
- TODO(R2): item 14: named number types for a whole percent, a share and a pace, each made by one function that rounds or checks, taken first by the save format and the judge's settings; then a fraction of a percent handed to the save does not compile.
- TODO(R2): item 15: facts beside the log, not read from it: a gold bar kept when it is won (about 130 rounds of four bars of a learned 32-bar piece push the other bars' plays out and their gold fades, `goldenBars`); a new feature that reads the log says what it does when a play is dropped.
- TODO(R3): item 16: one function gives a play's gaps (moments, chords, ties, swing, fermata, time away), and the five read it.
- TODO(R3): item 11: a round driver in `src/core/trainer/` (lives, again pause, XP delta, level reached) and one trainer base scene; first sight (ft_1_49) and the scales and chords trainer (ft_1_29) build on it.
- TODO(R3): item 12: split by what the screen holds, never in one pass: the practice screen's learning view, results and toolbar into `game/practice/` parts, first what a pass measures (onsets, time away, bars played: a page opened over the piece once cost XP because each page had to be remembered by hand); the editor's bubble, circle and band drawers into `game/editor/`. Each split keeps the screenshots unchanged.

## Proposals and ideas not filed

These are judgement calls or questions for the maintainer rather than defects; listed so they are not lost.

- **XP bank bite.** `baseBite` in `src/core/scoring/xpBank.ts` returns at least 1 even when the configured `bitePercent`
  is 0, which the content schema allows, so the bite cannot be switched off from content. Either the schema says
  `min(1)` or the code returns 0. The maintainer's call.
- **Sections are recognised by their id** (`isSection` looks for `#bars-` in the chart id), and that decides whether XP is
  paid. A field on the chart, or `sliceChart` returning `{ chart, section }`, would be sturdier; it touches the chart
  schema, so it is a design question.
- **Localised text in the data layer.** `core/chart/tempoLabel.ts` and `core/editor/pieceFile.ts` return English strings;
  returning keys and parameters would keep the chart model free of UI text.
- **Fixtures.** `docs/testing.md` aims for a canonical fixture per level and notation feature; there are two. A fixture
  each for rests, eighths, dotted half notes and chords would make the golden and replay tests broader.
- **Coverage outside the gate.** Only `src/core` and `tools/` are gated at 90%; a gate on `src/io` is proposal 1 in
  [test-coverage.md](test-coverage.md).
- **Move `CompositeKeyboard`** out of `src/io/mock/`: it is production code (it merges the real MIDI input).
- **Complexity limit.** Once the hotspots in [static-analysis.md](static-analysis.md) are split, lower the limit from 30
  to 20, the usual threshold in C metrics tools.
