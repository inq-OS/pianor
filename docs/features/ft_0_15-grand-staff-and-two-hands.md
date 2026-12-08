---
id: "ft_0_15"
title: "Grand staff and two hands"
scope: "Grand staff layout, two-hand steps, the together bonus"
effort: "done"
status: "done; real two-hand play open (Human)"
completeness: 100
---
# ft_0_15: Grand staff and two-hand play

Treble and bass are drawn together on a grand staff, and playing both hands at once is rewarded. Done; the real-keyboard items are open. Bonus up to +50 percent, together window 300 ms, part of the MVP because a beginner's curriculum requires two hands. Index: [FEATURES.md](FEATURES.md).

## Rules

1. **Layout** (`core/layout`, pure): a treble and a bass staff per system joined by a brace and shared bar lines, notes by their track's clef, x aligned across both staves on one time axis, ledger lines and stems per staff, auto-sized (target 1366x768). Lines on one page share one cursor-arrow room between them (the arrow under one line and the one over the next meet tip to tip, as only one line has the cursor), so the notes take that room; a piece with a dynamic mark under the bass staff, and the editor (whose notes are still to come), keep both rooms (`lineGap`). `layoutStaff` refuses more than two played tracks; the piece picker hides undrawable charts. The view highlights every awaited note (one per hand). Look at 13 px between lines: d022.
2. **Judge:** each step knows its hands (`track.hand`). A two-hand step needs both RH and LH notes. Wait mode never fails a note; for the bonus the judge records whether the step was played together: all notes within 300 ms (tunable) and no wrong key first. MIDI cannot tell the hand, so together means nearly the same time. Results (bar, phrase, piece) carry `bothHands: { notes, together }`; the judge event version stays 1.
3. **Multiplier** (`core/scoring`): `bothHandsMultiplier(stats) = 1 + MAX_BONUS * together / notes`, `MAX_BONUS` 0.5. It only adds: no penalty, no effect on stars. XP (ft_0_10) uses it, shown on the results screen.
4. **Content:** level 4 hands alternate, level 5 and up may play together (linter rule `hands-together`, ft_0_04). Samples: `content/pieces/both-hands`, `tests/fixtures/anchors/take-turns`, `tests/golden/hands-together.chart.json`. The ABC compiler emits one track per voice with `hand` and `clef`.
5. **Input:** the on-screen keyboard tracks every pointer separately (tested with synthetic pointer events only); the computer keyboard is awkward for two hands, a dev fallback. The virtual player has `hands`, `handOrder`, `handGapMs` in `composePerformance` (`tests/e2e/twohands.spec.ts`).
6. **One hand in practice:** on a piece with notes for both hands, the mode cell's menu has a second row of hands under the ways to play: the left hand alone, both hands, the right hand alone, in the order the hands lie on the keys (the hand pictures; their words only in tooltips). The strip has no cell of its own for it: it holds eight cells, and More must stay. With one hand the other hand's notes stay on their own staff in grey and are never awaited or judged, in Wait and Tempo mode, in a section too; bars where the picked hand or the other has no notes play as written. One hand is practice like a section: a pass wraps to bar 1 with no score, no XP and no score screen, and leaves no topic evidence; only both hands play the piece. The choice lasts through the restarts of the visit and is never saved; the check-up, the intro, learning (its own hands apart) and a snippet (its teacher's hand) have no hand row. AX-3 provisional: the row's place, the order of the choices, that the resting hand is silent, and no XP for one hand. TODO(R2): confirm with the maintainer after playing it.
7. Not verified (needs human): two hands on the EZ-220, multi-touch on the tablet, whether a beginner reads the grand staff at 13 px.

## Acceptance criteria

- **ft_0_15.AC1** A two-hand sample piece is drawn on a grand staff without overlap at 1366x768, 1280x720 and 1024x600.
- **ft_0_15.AC2** Wait mode asks for both hands and the cursor shows every awaited note.
- **ft_0_15.AC3** Replay and property tests cover pressing the hands together, apart, in either order, with wrong keys between.
- **ft_0_15.AC4** The multiplier is 1 for single-hand pieces, rises only with together-first-try notes, never drops below 1, and is covered by unit and property tests.
- **ft_0_15.AC5** The results screen can show the bonus and the XP rule uses it.
- **ft_0_15.AC6** The maintainer reviews the level at which two hands together is introduced (AX-0.4: decided on AX-0, not by a school). [human]
- **ft_0_15.AC7** Each hand of every bundled two-hand piece, played alone the likely ways a person plays (d349), is judged right in Wait mode and both Tempo clocks, and only that hand is awaited.
- **ft_0_15.AC8** On the practice screen the hand choices of the mode menu play the right or the left hand alone with the other grey and never awaited, a pass loops with no score or XP, both hands plays the piece as written again, a one-hand piece has no hand row, and More stays in the strip.
