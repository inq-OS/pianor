---
id: "ft_0_08"
title: "Judge and Wait mode"
scope: "Wait-mode judge, wrong-note reasons, bar, phrase and piece results"
effort: "done"
status: "done"
completeness: 100
---
# ft_0_08: Judge and wait mode (core)

Index: [FEATURES.md](FEATURES.md).

## Rules

`src/core/judge`: input is abstract `NoteEvent`s; output is domain events (`NoteJudged`, `BarCompleted`, `PhraseCompleted`, `PieceCompleted`). Play mode is a `PlayMode` strategy interface; Wait is the first implementation (see `docs/futureproofing.md` 1.2 and 1.3). Wait mode: cursor on the current note (or chord); right key advances; wrong key produces a verdict with a reason (wrong octave, neighbour key, wrong letter; "other hand's range" only for two-hand pieces, since MIDI cannot tell which hand played). Per-bar and per-piece results (accuracy, mistakes, hints used). Rhythm tracked but not punishing.

On the staff a note right at the first try turns green; one right only after a wrong key in its step stays pale green (d384), so a pass with misses never looks perfect (AX-2.1). The judge marks it in `PlayState.retried`; `StaffView` draws `theme.retried`. A note still waited for stays black after a wrong key: the wrong key itself is red (ft_1_12 rule 5). A tied note goes with the note it is tied from: right when that key was pressed.

One key, one press. A press of a key sooner than `PRESS_RULES.doubleMs` (80 ms) after its last press is that press sent twice
(a bounce, a light second touch) and is ignored, in Wait and Tempo mode; where the music repeats the awaited key sooner
than that (a repeated-note study, notes 70 ms apart), 40% of the written gap from the last note on the key, never below
`PRESS_RULES.bounceMs` (25 ms) (`doublePressMs`). A contact's bounce is no press of its own, so the time runs from the press it followed; what comes within `PRESS_RULES.bounceMs` of a bounce is one more bounce. AX-3 provisional: held against the timing lab's recordings as `press.double` ([core_24](core_24-real-play.md)). A key written in two voices or hands at once is
pressed once (`PlayStep.unisons`). A key the open step already has, pressed again later while another key of the step (often
the other hand's) is still awaited, is no mistake: when the next step has that key it is kept and judged as the next step's
note at its own time, once the open step is played, so a repeated note played before the other hand came in still counts.

An ornament sign played as written (d306) is never wrong: its keys stay open after its note until a right key outside them,
so the return to the main note after a neighbour that is also the next note is ignored (`openOrnament`); in Tempo mode a
sign begun on its neighbour key (a turn) in its note's window plays that note.

Every bundled piece is played right by a simulated person (`tests/helpers/humanPlay.ts`: hands up to 60 ms apart, uneven
presses, legato, rolled chords, keys sent twice; in Tempo mode at the written tempo hands within 30 ms) and must be judged
right in Wait mode and both Tempo clocks (AC5); each musical element has its own small charts in
`src/core/judge/elements.*.test.ts` (d349). A new piece is covered by being in `content/pieces/`. The auto-player's check
plays the same likely ways (`humanRuns`, no press straying more than a third of the gap to its neighbours, so in dense music the hands come closer than the 60 ms) over every
bundled and corpus piece and each hand alone in CI (`npm run autoplay:check`).

IDEA: a fourth reason for a wrong key, "right shape, wrong place": the student plays the written interval or figure but from the wrong key (a shape read without its notes, the common slip of a reader taught by shapes first). It would be found over the last two or three keys, not one, and shown as its own symbol by the staff.

## Acceptance criteria

- **ft_0_08.AC1** Deterministic unit, property and replay tests with scripted and recorded event sequences, including chords in any press order, repeated notes, wrong-then-right, and note-off handling.
- **ft_0_08.AC2** A second dummy `PlayMode` in tests proves the interface is not Wait-specific.
- **ft_0_08.AC4** A repeated note pressed before the other hand's key of its step came in counts for the next step at its own
  time; a key sent twice within 80 ms is one press; a repeat is kept only for a next step that has its key; a key written for both hands at once needs one press.
- **ft_0_08.AC5** Every bundled piece played right by the simulated person is judged with no wrong or missed note and
  completes, in Wait mode and in Tempo mode with either clock.
- **ft_0_08.AC3** The judge has no import of any UI or io code (enforced by the lint boundary for `src/core`).
