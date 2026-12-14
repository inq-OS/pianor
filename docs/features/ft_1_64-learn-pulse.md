---
id: "ft_1_64"
title: "Learn layer 2: Pulse"
scope: "The second Learn layer of a piece: its chunks, joins and the whole piece played on the following clock at the student's own pace with no click, each note's onset judged against where its written length puts it in percent of a beat; a bar played evenly earns a quarter rest, a chunk played evenly its whole rest, the whole piece played evenly twice the piece's own time signature, each in gold, silver or bronze by how steady it was"
effort: "large"
status: "slices 1 to 3 built: the pure core and its tunables; the Pulse run on the practice screen opened from the piece map's gate (beat-lane colours and arrows, the uneven bars' brackets); the prize column (time signature, bar rests, chunk rests), the won time signature flying onto the book's card and standing in the map's prize row; slice 4 open"
completeness: 75
depends_on: ["ft_1_32", "ft_1_62", "core_01", "core_13", "ft_1_63"]
---
# ft_1_64: Learn layer 2: Pulse

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d369](../decisions/game.md#d369). The layer is slice 4 of the piece map ([ft_1_62](ft_1_62-piece-map.md)); the first layer is Notes ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)).

Pulse trains one skill: playing the learned piece in time, at a pace the student chooses. Speed is not this layer's: taking the piece up to its written tempo is the Autotrainer's rising tempo ([ft_1_35](ft_1_35-autotrainer.md)), held until the maintainer starts it.

AX-0: every run is read from the staff and played; a wrong key is waited for, never played past. AX-1: a run counts only when every bar is even, and gold asks the tightest band. AX-2: the reward is a rest value and the piece's time signature, and the numbers are measured facts.

## Rules

1. **Where it opens.** The Pulse gate on the room's strip and on the piece map (ft_1_62) opens the layer for the piece in hand. Nothing is locked: it opens on any piece, also before Notes is won; there, wrong keys keep runs from counting.
2. **The steps.** Notes' step plan without its growing steps (`learnPlan` in `src/core/learn/plan.ts`): each chunk (the player's chunk size), the joins as they double, then the whole piece until it counts `PULSE_RULES.wholeRuns` times. A piece of one chunk has only the whole-piece runs.
3. **A run.** The following clock in its Pulse form (rule 4), started by the first note, no count-in and no click. The whole piece stays on the staff with the bars outside the step faint (ft_1_32 rule 20). Both hands play as written.
4. **The clock locks on, then holds.** The Pulse clock (`pulseRun` in `src/core/learn/pulse.ts`) is the following clock of core_01 rule 20 run over the student's keys in a Wait-mode run. It starts at the pace of the player's last counted Pulse run of the piece, else the piece's Notes baseline (ft_1_32 rule 8), else the first gap played. For the first `PULSE_FOLLOW.lockBars` bars, and at least `PULSE_FOLLOW.lockGaps` gaps (so a first bar of one long note still locks), it takes `PULSE_FOLLOW.lockGain` of each difference to the pace just played; it then locks onto the middle (median) of those paces, within `PULSE_FOLLOW.lockBand` of its start, so one hesitation neither moves it nor hides, and the lock-on's notes are judged against that pace. Then it follows with the following clock's own gain and band (`DEFAULT_FOLLOW_RULES`) around the pace it locked onto. Every step puts the clock on its first press, and a late step is waited for without limit. `AX-3 provisional:` the median lock and `lockGaps`.
5. **A note in time.** A note's deviation is the gap since the step before it, less its written length at the clock's beat length at that note, in percent of a beat (the meter's beat, d332). A step's time is the middle of each hand's first right key, so hands a little apart do not make every change between a one-hand and a two-hand step uneven. It is in time within the band, or within `PULSE_RULES.floorMs`, whichever is wider. Only onsets are judged: a rest is judged through the gap to the next onset, and how long a key is held belongs to the Touch layer. Not judged: the run's first note, a gap under a fermata, a grace note, and a bar with a slowing written without a number (the chart format has no such mark yet, so none is skipped).
6. **An even bar** has every note in time within `PULSE_RULES.bandBronze`, no stop (a wait of `TEMPO_RULES.haltFactor` times the note's length, which the clock does not follow) and no wrong key (`pulseBars`, one pure verdict the Autotrainer can reuse). A bar with no judged note of its own (a first bar of one long note, a bar of rests) takes the gap that runs through it.
7. **A wrong key does not stop the run.** The clock waits for the right key and the wrong key stays on the staff; the run is measured but does not count.
8. **A run counts** when every note was right the first time, every bar is even, and the tempo drifted by less than `PULSE_RULES.driftMax` from the run's start to its end (the Theil-Sen drift of ft_1_32 rule 9). Its medal is the tightest band every note met: `bandGold` gold, `bandSilver` silver, `bandBronze` bronze. An uneven or uncounted run loses nothing and the step is asked again.
9. **Prizes** ([d369](../decisions/game.md#d369)). A bar's quarter rest is painted the first time the bar is even in any Pulse run, in the medal of the band its notes met; a steadier later run raises it. A chunk's rest of its length (a whole rest for four bars, a half rest for two, a dotted half rest for three) is painted when the chunk's own step counts, in that run's medal. The piece's own time signature, as the piece writes it (C stays C), is painted when the whole piece has counted `wholeRuns` times, in the lowest of those medals; a later steadier counted whole run raises it. They stand in the prize column at the sheet's top right as Notes' prizes do (ft_1_32 rule 19): the time signature on top, the chunk's quarter rests in a row as a bar of rests, a rest per chunk two to a row; faint until earned, the ones the run is for in a soft box. Once Pulse was played on a piece, its card in the book shows the time signature before the clef; won, it grows and drops onto it as the clef does (ft_1_32.AC22).
10. **Help when stuck.** After `PULSE_RULES.helpAfter` uneven or uncounted runs of the same step, the click at the pace the clock locked onto comes on for the next run; a run with the click counts at bronze at most, and the click goes off again for the next step. The teacher switches this help off per player (a player setting, an optional save field).
11. **Recall.** On a later day than the last run, the last counted step is played once and counted before the next step, as in Notes (ft_1_32 rule 4). Once the layer is won, the gate plays the whole piece again, which can raise the rests and the time signature.
12. **Symbols only, Kiur quiet** (d312, ft_1_32 rule 22). While playing, each note's dot on the beat lane (core_13) is green in time, amber beyond the band, red beyond twice the band, with a short arrow for early or late. After a run an uneven bar has a red bracket under it, from bar line to bar line, kept until the next run's first key. The slim strip shows the pace and spread when the player has turned it on (ft_1_32 rule 18).
13. **What is kept.** Every measured Pulse run leaves a record like Notes' measured runs (ft_1_32 rule 9), marked as Pulse, so the learning stats screen and the teacher's view filter it. The Pulse progress is an optional save field per piece (d069.3, no save bump).
14. **The gate.** The Pulse gate's mark is the piece's time signature, in its medal once won. Its numbers (ft_1_62 rule 4): the bars even of the piece's bars, and the spread of the latest counted run in percent of a beat (`7/16`, `±7%`).
15. **Back and won.** Back returns to the map or the room. When the piece is won, the time signature grows on the sheet, then drops onto the piece's time signature in the book, as the clef does (d287); the piece book shows each piece's time signature prize beside its clef.
16. `AX-3 provisional:` every number below, the lock-on, the help step and the medals by band. `PULSE_RULES` and `PULSE_FOLLOW` live in a new src/core/learn/pulse.ts and are tunables in the Learn group of the System config page (ft_1_63): `bandGold` 0.10, `bandSilver` 0.15, `bandBronze` 0.20 (shares of a beat, rising from gold to bronze, which the page keeps), `floorMs` 30, `driftMax` 0.10, `wholeRuns` 2, `helpAfter` 3; `lockGain` 0.6, `lockBand` 0.5, `lockBars` 1, `lockGaps` 3. Beside the bands the page shows each player's own spread in their steady Notes runs (`notesSpread`), to set the bands against.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | This file and d369 (built) | small |
| 1 | Pure core: each note's deviation, bar and run verdicts, medals by band, the step plan, Pulse progress and prizes, the gate's status and numbers; `PULSE_RULES` and `PULSE_FOLLOW` on the System config page; the layer's prize named the time signature; the bands checked against the player's own Notes records; tests first and a simulated-player sweep (d349) (built) | medium |
| 2 | The clock's lock-on and hold and the bounce guard (core_01's TODO); the Pulse run on the practice screen with the beat-lane colours and arrows, the uneven bar's mark, wrong keys waited for, steps and recall; the gate built and lit on the strip and the map (built; Pulse runs in Wait mode, whose double-press guard keeps a bounce from being a note, so core_01's TODO stays for Tempo mode only) | large |
| 3 | The prizes drawn: the rest column, the chunk's rest, the time signature growing and dropping into the book, its place on the book's cards (built; the bars under a gate are dots for a short piece, ft_1_62 rule 4) | medium |
| 4 | The help step and the teacher's switch; Pulse runs in the learning stats and the teacher's view | medium |

- TODO(R2): slice 4.
- IDEA: the run's first key (not judged) as a hollow dot, and the red dot in its own shape for a colour-blind player (ergonomics review).
- TODO(painter, R2): the rests, the time signature prize and the gate's mark are plain shapes until painted.
- NEEDS-HUMAN: a short tap run in the timing lab to measure the EZ-220's note-to-note jitter (the `floorMs` above).
- NEEDS-HUMAN: after slice 2, the student plays a chunk on the EZ-220 and the maintainer watches whether the bands feel fair.
- IDEA: a chunk's Pulse step opening as soon as its Notes are confirmed, so a wrong rhythm is caught before the joins rehearse it; ask the maintainer after the student has played Pulse.
- IDEA: a Tempo layer after Pulse that takes the piece up to its written speed, through the Autotrainer (ft_1_35) once the maintainer starts it.

## Acceptance criteria

- **ft_1_64.AC1** A note's deviation is its gap less its written length at the clock's beat length, in percent of a beat; it is in time within the band or the floor in milliseconds, whichever is wider; a constant delay on every key changes no deviation (slice 1).
- **ft_1_64.AC2** A bar is even when every judged note is within the bronze band and the clock never stopped in it; the run's first note, fermatas, grace notes and unnumbered slowings are not judged (slice 1).
- **ft_1_64.AC3** A run counts only with every note right first time, every bar even and the drift within the limit; its medal is the tightest band every note met (slice 1).
- **ft_1_64.AC4** The Pulse steps are Notes' plan without growing steps, ending with the whole piece counted twice; a one-chunk piece has only whole runs (slice 1).
- **ft_1_64.AC5** A bar's quarter rest comes the first time it is even, a chunk's rest when its step counts, the piece's own time signature when the whole piece counted twice, each raised by a steadier later run and never lowered (slice 1 core, slice 3 screen).
- **ft_1_64.AC6** The clock locks onto the student's pace in the first bar, then holds within the following clock's band around it; a student steady at a pace 30% above the Notes baseline has every note in time (slice 2).
- **ft_1_64.AC7** From the room's strip, the Pulse gate opens a run of the piece in hand; an even chunk played on the virtual keyboard earns its rests, an uneven one does not and is asked again; a wrong key is waited for and the run does not count (slice 2).
- **ft_1_64.AC8** The Pulse gate shows the time signature, the bars even of the piece's bars and the latest spread; won, it shows its medal (slice 2 core numbers, slice 3 mark).
- **ft_1_64.AC9** After the set number of uneven runs of a step the click comes on for the next run, which counts at bronze at most; with the teacher's switch off it never comes (slice 4).
- **ft_1_64.AC10** The learning stats screen and the teacher's view filter Pulse runs (slice 4).
- **ft_1_64.AC11** The student plays Pulse on the EZ-220 and the bands are judged fair by the maintainer. [human]
