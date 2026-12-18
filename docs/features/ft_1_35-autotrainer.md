---
id: "ft_1_35"
title: "Autotrainer"
scope: "Learn's Tempo layer: one director that takes a learned piece up to its written tempo with no bar left behind, on the Pulse clock and its bar verdict; a bar with a wrong note is looped until clean and the pass goes on from that bar, bars that clearly lose the pace are walked with the click and the beat lane, the tempo rises only when every bar holds; medals by the share of the written tempo every bar holds, a metronome mark as the piece's prize; every aid switched per player by the teacher"
effort: "large"
status: "designed, held until the maintainer starts it; refined as Learn's Tempo layer on the piece map"
completeness: 0
depends_on: ["ft_1_32", "ft_1_62", "ft_1_64", "ft_1_63", "core_01", "core_03", "core_08", "core_10", "core_13", "ft_Y_06"]
---
# ft_1_35: Autotrainer

Index: [FEATURES.md](FEATURES.md). The autotrainer is the Tempo layer of Learn on the piece map ([ft_1_62](ft_1_62-piece-map.md)): Notes ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)) teaches the notes, Pulse ([ft_1_64](ft_1_64-learn-pulse.md)) the steady beat at the student's own pace, Tempo takes that steady piece up to its written speed. It adds one thing to what is built: a director that decides, bar by bar, which built tool the student needs next (a looped section, core_03; the click, core_02; the beat lane, core_13; key lights, ft_Y_06).

AX-0: every lap is read from the staff and played; a mistake is fixed at once, so it is never rehearsed at speed. AX-1: a bar holds only by clean, even plays, and the tempo rises only when the whole piece holds. AX-2: what the student sees is a measured fact per bar (the tempo it holds), shown as symbols, never praise (d312).

## Rules

1. **A layer, never a lock.** The Tempo gate on the strip and the piece map opens the layer for the piece in hand (`LEARN_LAYERS` gets `tempo` with the prize `metronomeMark`). Nothing is locked: it opens before Notes or Pulse is won, where wrong keys simply send more bars into a fix. `AX-3 provisional:` the layer sits right after Pulse (notes, pulse, tempo, touch, ...); a pass on a piece not won in Notes runs exactly as on a learned one. `TODO(R2)`: the maintainer's word on the order.
2. **Four states.** The director (a new pure folder src/core/autotrain, fed judge events and the transport's ticks) is in one of: **pass** (the piece played through), **fix** (one bar with a wrong note, looped), **walk** (bars that lost the pace, looped with the click), **plateau** (the session stops with the bar that will not hold named). No state plays the piece for the student.
3. **The start tempo.** The first pass starts at the pace of the player's last counted Pulse run of the piece, else the Notes baseline (ft_1_32 rule 8), else the piece's last tempo percent (core_04), never above 100%.
4. **The pass.** The piece from its first bar on the Pulse clock (ft_1_64 rule 4), whose lock-on starts at the pass tempo. One bar of the click at the pass tempo counts in, then the click is silent. `AX-3 provisional:` a one-bar count-in (the only way to say which tempo is asked without words); `TODO(R2)`: the maintainer's word. Each bar's verdict is Pulse's (`pulseBars`, ft_1_64 rule 6): even, with a stop, or with a wrong key. A bar is also **at tempo** when the pace the clock locked or followed in it is no slower than `slowBy` below the pass tempo. A bar much faster than the pass tempo (beyond `rushBy`) is the rushing stop of ft_1_32 rule 12: asked again, nothing lost. Every pass is written to the practice log (core_10) and the problem-notes record (ft_1_51).
5. **Fix: a wrong note.** The first wrong key stops the pass after the key is waited for (Pulse's wait, ft_1_64 rule 7). The bar is looped as a section (`sliceChart`, core_03) on the same clock and tempo until it is clean and even `fixLaps` times in a row; a wrong key in a lap starts the count again and loses nothing. After `fixWaitAfter` laps with a wrong key, one lap is played in Wait mode at no tempo (the error is in the reading, not the speed; AX-0), then the laps at tempo go on. The pass then goes on **from the bar that failed**, so the fixed bar is played once more in its place.
6. **Key lights inside a fix.** Where the teacher's policy and the device allow them (ft_Y_06), the awaited key lights after the player's N wrong presses on the same note; a lap with a lit key does not count toward `fixLaps`.
7. **Walk: the pace lost.** One uneven bar is a wobble (d281): it is noted and the pass goes on. The student **clearly struggles** at a stop or when `struggleBars` uneven or slow bars fall within the last four (the struggle rule, a pure function shared with the close-ups of ft_1_38). The pass stops at the end of the bar and the director walks: the struggling bars (at most four; when more, the hardest for this player by core_08's measured bar difficulty, falling back to its estimate) become a section in strict Tempo mode with the click and the beat lane, from `proposeStartPercent` (never above the pass tempo), ramped by `rampAfterLap` on clean laps (core_03 rule 6). A clean lap at the pass tempo ends the walk; the click and the lane go off again, and the pass resumes at the section's first bar.
8. **The helpers come and go.** The director brings in the click and the beat lane only for a walk, unless the player keeps one on for every play (core_13 settings), and key lights only inside a fix. What it brought in it takes away, so the student keeps the steady beat on their own.
9. **The tempo moves as one piece.** A bar is **held** at a tempo when it was clean, even and at tempo in each of its last `holdPasses` passes at that tempo or faster (fix and walk laps never count). A bar played more than once (repeats unrolled) holds only when every playing of it holds. When every bar holds, the next pass is `tempoStep` percent faster, up to the target (rule 11). The tempo never rises while one bar is not held. When a pass needed a walk in more than a third of its bars, the next pass is one step slower, never below the start tempo: help, not a penalty (nothing earned is taken away).
10. **Plateau.** When `plateauPasses` passes at one tempo add no held bar, the director stops with the facts: the bars not held, marked on the staff, and the tempo every other bar holds. Those bars go to the teacher's view and the problem-notes ranking (ft_1_51); the next session starts one step slower. No loop runs forever.
11. **The target.** The piece's written tempo is 100%. The teacher may set a lower target per player and piece (the school teacher's homework mark) on the teacher's Learn help page; the layer is won at the target, and a later raise of the target opens the climb again.
12. **Medals and prizes** (like the clef and the time signature, ft_1_32 rule 19, ft_1_64 rule 9). The piece's prize is its metronome mark (♩ = N at the target), drawn in the prize column's top cell; each bar's cell is a small tick tinted by the share of the target it holds. Medal by the share every bar holds: bronze at `bronzeFrom`, silver at `silverFrom`, gold at 100%; the layer counts as won at bronze. A later faster hold raises the medal; nothing is ever taken away. The won mark flies onto the piece's card in the book. `AX-3 provisional:` medals by share; `TODO(R2)`: the maintainer's word.
13. **What the student sees.** The bar ticks in the column, the pass tempo as ♩ = N on the strip, a fix's laps as core_03's lap marks (`↻2`), a walk's ramp as `♩77▲`, plateaued bars with Pulse's red bracket. No sentences while playing; Kiur is quiet (ft_1_32 rule 22). The gate's numbers (ft_1_62 rule 4): bars held of the piece's bars and the tempo all of them hold (`12/16`, `♩ 84`).
14. **Recall.** On a later day than the last pass, the first pass is one `tempoStep` below the last tempo every bar held, and must hold before the climb goes on (as Notes' recall, ft_1_32 rule 4). Once won, the gate plays one whole pass at the target, which can raise the medal.
15. **XP.** A pass played to its end earns as any whole play (core_04, ft_1_13); fix and walk laps are sections and earn nothing (core_03).
16. **Every aid is the teacher's.** On the teacher's Learn help page, per player: key lights in a fix, the walk's click and lane, the Wait lap in a fix, the slower step after a hard pass, and the target (rule 11). With an aid off, the director goes on without it.
17. **Stop and come back.** The student can leave at any time; nothing is lost. The holds are read back from the practice log; the pass tempo and target are an optional Tempo progress field per player and piece (d069.3, no save bump).
18. **Not in** a draft preview, a character's challenge or the teacher's check-up. The auto-player (ft_1_57) can drive it: that is how the numbers are first set (rule 19).
19. `AX-3 provisional:` every number lives in `AUTOTRAIN_RULES`, a tunable in the Learn group of the System config page (ft_1_63): `slowBy` 0.05, `rushBy` 0.15, `fixLaps` 2, `fixWaitAfter` 3, `struggleBars` 2, `holdPasses` 2, `tempoStep` 5, `plateauPasses` 3, `bronzeFrom` 0.8, `silverFrom` 0.9. Evenness uses `PULSE_RULES`'s bands, so the two layers judge a bar alike. Before the student plays it, an auto-player sweep over every grade and the bundled pieces reports passes and minutes to win; the numbers are set so grade 3 wins a 16-bar piece in a few sessions.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Pure core, test first: the at-tempo verdict over `pulseBars`, the director's states and moves, holds with repeats, the tempo step, plateau, recall, medals; `AUTOTRAIN_RULES` on System config; the auto-player sweep (every run ends; the tempo never rises with a bar not held) | medium |
| 2 | The Tempo gate and the pass on the practice screen: the count-in, the fix as a looped section with its Wait lap and the resume from the failed bar, the lap marks, the saved Tempo progress | large |
| 3 | The walk: strict clock, click, beat lane and ramp brought in and taken away | medium |
| 4 | Prizes: the metronome mark and the bar ticks in the column, the gate's numbers, the mark into the book | medium |
| 5 | The teacher's switches and target, key lights inside a fix, plateaued bars on the teacher's view | medium |

## Acceptance criteria

- **ft_1_35.AC1** A bar is at tempo when Pulse's verdict calls it even and its pace is no slower than `slowBy` below the pass tempo; the verdict is a pure function of the bar's judge events (slice 1).
- **ft_1_35.AC2** A wrong key in a pass loops that bar until it is clean twice in a row, with one Wait-mode lap after three failed laps; then the pass goes on from that same bar; a wrong key in a lap takes nothing away (slice 1 core, slice 2 screen).
- **ft_1_35.AC3** A stop, or two uneven or slow bars within four, starts a walk: the bars looped in strict Tempo mode with the click and the beat lane, from a tempo no faster than the pass, ramped on clean laps; a clean lap at the pass tempo ends it, takes away what it brought and resumes the pass at the section's first bar (slice 1 core, slice 3 screen).
- **ft_1_35.AC4** The pass tempo rises by one step only when every bar, every playing of it, holds; never above the target; fix and walk laps never count toward a hold (slice 1).
- **ft_1_35.AC5** Three passes at one tempo with no new held bar stop the session with those bars named, and the next session starts one step slower; no auto-player grade runs without end (slice 1).
- **ft_1_35.AC6** The medal is the share of the target every bar holds (bronze 80%, silver 90%, gold 100%); a medal is never lowered (slice 1 core, slice 4 screen).
- **ft_1_35.AC7** Leaving and opening the layer again keeps every hold, the pass tempo and the target; on a later day the first pass is one step below (slice 2).
- **ft_1_35.AC8** With an aid switched off on the teacher's page, the director runs without it; inside a fix with key lights allowed, the awaited key lights after N wrong presses and that lap does not count (slice 5).
- **ft_1_35.AC9** The student plays the EZ-220 through the Tempo layer and the walk's helpers can be followed by eye. [human]

## TODO

Building waits for the maintainer's word; no slice starts before it.

- TODO(Later): slice 1, the pure core (a new src/core/autotrain), test first; then slices 2 to 5 in order.
- TODO(R2): the maintainer's word on the layer's place after Pulse (rule 1), the count-in (rule 4) and medals by share of the tempo (rule 12).
- TODO(painter, R2): the metronome mark, the bar ticks and the gate's mark are plain shapes until painted; a sketch is shown before the controls are built.
- IDEA: a fix of a two-hand bar whose mistakes are all in one hand plays one lap of that hand alone first (ft_1_32 rule 13).
- IDEA: a bar that plateaus becomes the bar of Kiur's own challenge move (the sore bar).
- IDEA: a piece longer than 16 bars passes by halves at each tempo, then whole, if whole passes prove too long for one sitting.
- NEEDS-HUMAN: try the Tempo layer on one learned piece on the real keyboard: does the fix feel short enough, and does the walk come in when it should?
