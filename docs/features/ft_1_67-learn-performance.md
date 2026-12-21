---
id: "ft_1_67"
title: "Learn stage 4: Performance"
scope: "The last Learn stage of a piece: the whole piece played from the staff on the strict clock at the tempo won in Tempo, nothing waiting for a wrong key, counted when it reaches the end with no breakdown and no more slips than the player allows (0 to 3); the run's medal from its slips, the stage's medal from counted runs on separate days; its prize the piece's final double barline; every slip in it, and the earlier stages' slips, counted per stage at its spot so the student can grind the mistakes on a screen of proposed A-to-B loops"
effort: "large"
status: "slices 1 to 3 built: the pure core in src/core/learn/performance.ts and the auto-player sweep; the run on the practice screen from the gate (src/game/practice/PerformanceSession.ts: the whole piece in Tempo mode on the strict clock at the tempo won earlier, one bar of click counting in, no auto reset, its numbers and a bracket under each slipped bar after it, saved to the learning progress), the allowed-slips step on the settings bar and the teacher's number on the Learn help page; the final barline prize in the prize column (src/core/layout/performancePrizes.ts), its flight onto the book card when the stage medal is won or raised, and its mark on the piece map, as plain shapes; the mistakes per stage (slice 4) are not built; nothing tried on the real keyboard"
completeness: 45
depends_on: ["ft_1_32", "ft_1_35", "ft_1_49", "ft_1_51", "ft_1_62", "ft_1_63", "ft_1_64", "core_01", "core_03"]
---
# ft_1_67: Learn stage 4: Performance

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d373](../decisions/game.md#d373). The stages are Notes ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)), Pulse ([ft_1_64](ft_1_64-learn-pulse.md)), Tempo ([ft_1_35](ft_1_35-autotrainer.md)) and Performance, on the piece map ([ft_1_62](ft_1_62-piece-map.md)); the side quests are [ft_1_68](ft_1_68-learn-side-quests.md).

Performance trains one skill: playing the whole learned piece from the staff at its tempo without stopping, and getting back on the beat after a slip. Tempo's final pass waits for a wrong key and proves the speed; Performance never waits and proves the student keeps going.

AX-0: every run reads the whole piece from the staff, and its slips send the student back to the bars that need it. AX-1: the run is the harder setting of what Tempo asked, and clean runs on separate days earn the best medal. AX-2: the numbers are counts of steps.

## Rules

1. **Where it opens.** The Performance gate on the strip and the map, after Tempo. Nothing locks: it opens on any piece.
2. **The tempo.** The tempo Tempo won (its target, or the teacher's lower target); before Tempo is won, the fastest tempo every bar holds in Tempo, else the last counted Pulse pace, else the Notes baseline, else the written tempo; never above the written tempo. Each run keeps its tempo, and the medal shows it (♩ 84) when it is below the written tempo.
3. **A run is the whole piece.** One bar of click counts in (a pick-up from its own beat), then the click is silent. Tempo mode on the strict clock (core_01): a wrong or missed note goes by. Repeats are played as written, each played bar mapped to its written bar, as in Tempo.
4. **A step** is right when every key of it, both hands, is right inside its playing window (Tempo mode's `correct`, early or late; with the keyboard's delay taken off as calibrated, `MIDI_LATENCY`); a wrong or missing key makes it a slip. Not judged: a step under a fermata and grace notes, as in Pulse. The run's numbers: the steps right, the slips recovered (the next judged step right; a slip on the last step has none and is left out of the `↶` count), and a **breakdown**, `breakdownSteps` judged steps in a row slipped. The run has ended when every judged step is over.
5. **A run counts** when it reaches the end with no breakdown and no more slips than the player's **allowed slips** (0 to 3, default 1). The student sets it on the Performance screen's settings bar; the teacher may set it per player on the Learn help page, and then the teacher's value holds and the student's control shows it greyed with the teacher's hat.
6. **Medals.** A counted run's medal is by its slips: none gold, one silver, two or three bronze; so 0 allowed is the strict judge. The stage's medal: bronze on the first counted run, silver on `silverDays` different days with silver runs or better, gold on `goldDays` different days with clean runs. A medal is raised by later runs, never lowered; any number of runs a day.
7. **While playing** the notes take Tempo mode's timing colours; Kiur is quiet (d312). **After the run**, symbols with numbers by the staff: the steps right (`48/50`), the slips recovered (`↶ 2/2`), and a red bracket under each bar with a slip, as in Pulse.
8. **The prize** is the piece's final double barline in its medal, at the end of the staff in the prize column, dropped onto the piece's card in the book as the clef is (d287). The gate's number: the days with a clean run of `goldDays` (`2/3`), the count that leads to gold.
9. **Mistakes counted per stage.** Each slip is counted at its spot (the bar and the beat) under the stage that trains its cause: a wrong key under Notes; the right key early or late beyond Pulse's band while the notes round it keep the pace, under Pulse; the right key too late or missed in a run of fast notes, or a breakdown, under Tempo. Every stage feeds the ones before it: a wrong key in a Pulse run counts for Notes; in a Tempo run a wrong key counts for Notes and an uneven bar for Pulse; Performance feeds all three. A right play of the spot in a later run of that stage or a later one clears it. Wrong keys also join the player's problem notes (ft_1_51). The spots are the piece's sore bars with their cause: the one list Tempo's plateau writes and Kiur's challenge move reads (d351).
10. **The count on the gate.** A stage's gate carries a pin with the number of mistakes counted under it (`7`). A press on a gate with mistakes offers two symbols: play the stage again, or grind the mistakes. Nothing starts by itself; the lit next gate stays as the map decides.
11. **Grind the mistakes.** A screen with the whole piece on the staff, each spot highlighted with its cause's symbol and its count; spots listed by stage (Notes, then Pulse, then Tempo), then by count. Each spot has a proposed setup, shown as the A-to-B loop's own controls already set (core_03), which the student may change before starting: a Notes spot loops the bar and its landing note in Wait mode with no click; a Pulse spot loops it at the student's own pace with the beat lane, judged as Pulse judges; a Tempo spot loops it with the click from one step below the Performance tempo, rising as laps hold (Tempo's walk). Start runs the first spot; when a spot holds `missionRuns` laps in a row the director goes to the next (Tempo's fix and walk, pointed at the piece's own mistakes); any spot can be picked. A cleared spot loses its highlight and its stage's count drops; no new prize, and no medal changes.
12. **What is kept.** An optional `performance` field in the learning progress of a player and piece (d069.3, no save bump): the counted days, the medal, the run records (filtered as Performance on the learning stats screen and the teacher's view); the spots in one sore-bar record per piece, beside Tempo's.
13. `AX-3 provisional:` every number, the medal by slips and days, the causes' boundaries and the proposed setups. `PERFORMANCE_RULES` are tunables in the Learn group of the System config page (ft_1_63): `allowedSlips` 1 (the default; per player as rule 5), `silverDays` 2, `goldDays` 3, `breakdownSteps` 4, `missionRuns` 2. An auto-player sweep (ft_1_57) over the bundled pieces checks them before the student plays, and that a steady player collects no mistakes.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | This file, ft_1_68, d373, the stages and side quests in ft_1_62 (built) | small |
| 1 | Pure core: a step's verdict, the run's numbers, its count and medal, the counted days, progress, the gate's number, `PERFORMANCE_RULES`; tests first, then the auto-player sweep (built) | medium |
| 2 | The run on the practice screen from the gate: strict clock with count-in, the numbers and brackets after it, the allowed-slips control and the teacher's override; `performance` built in `LEARN_LAYERS` (built) | medium |
| 3 | The final barline drawn in the prize column and dropped onto the book card; its mark on the piece map (built) | small |
| 4 | Mistakes per stage: each slip's cause and spot from every stage, the shared sore-bar record, the counts on the gates, the two-choice press, the grind screen with its proposed loops and the director; a sketch and an ergonomics review first | large |

- TODO(R2): a fermata stops the strict clock until the student plays on (core_09's open fermata TODO); no bundled piece has one yet, and until then a fermata's step is only left unjudged.
- TODO(R2): the keyboard's delay drifts between sessions (up to 52 ms, docs/hardware-notes.md) and Tempo mode cuts a step's window to half the gap to its neighbour, so a lag left after calibration slips fast notes: the sweep finds a steady player clean with 30 ms left over where steps are 150 ms apart or more, but not in the Fantaisie-Impromptu at its written tempo, even at 10 ms. Proposed: the run takes off the student's own steady offset as well (the median timing error of their latest Performance run), a phase the silent clock cannot hear.
- TODO(painter, R2): the final barline prize, the three cause symbols and the count pin are plain shapes until painted.
- TODO(painter, R2): the allowed-slips step on the settings bar (the markers icon with its digit, the teacher's hat with theirs when greyed) and the `↶` mark are plain until painted.
- IDEA: a Keri character as the audience, so a counted performance is also a showcase; the teacher's switch for a click through the run.
- NEEDS-HUMAN: the student's first Performance runs on the EZ-220, and whether one allowed slip feels right.
- TODO(R2): the allowed slips (rule 5) are read per hundred notes by ft_1_32's gate rule, so the same setting asks the same accuracy of a short and a long piece (outside review, point 7). Until then the run's allowance is a count for the whole piece, behind `runAllowance` in src/core/learn/performance.ts, the one place to change.

## Acceptance criteria

- **ft_1_67.AC1** A step is right only when every key of it is right in its window; a fermata's step and grace notes are not judged; a breakdown is `breakdownSteps` slipped steps in a row (slice 1).
- **ft_1_67.AC2** A run counts only when it reaches the end with no breakdown and no more slips than allowed; its medal is gold with none, silver with one, bronze with two or three; with 0 allowed only a clean run counts (slice 1).
- **ft_1_67.AC3** The stage is bronze after one counted run, silver after silver runs on two different days, gold after clean runs on three; a medal never drops (slice 1).
- **ft_1_67.AC4** A teacher's allowed slips override the student's, and the student's control shows it greyed (slice 2).
- **ft_1_67.AC5** From the room's strip, the Performance gate plays the whole piece on the strict clock after a one-bar count-in; a run on the virtual keyboard with one wrong note goes on, ends with its numbers and a bracket under that bar, and counts at silver with the default (slice 2).
- **ft_1_67.AC6** A slip is counted under the stage of its cause, also from Pulse and Tempo runs; a later right play clears it; the gate's pin shows the count (slice 4).
- **ft_1_67.AC7** Grind the mistakes shows each spot with its cause and count and a proposed loop; a spot that holds its laps is cleared and the director goes to the next (slice 4).
- **ft_1_67.AC8** The student plays Performance on the EZ-220 and the maintainer judges the allowed slips fair. [human]
- **ft_1_67.AC9** A run that wins or raises the stage's medal shows the final barline in that medal in the prize column; a key then opens the book, where it drops onto the piece's card; the map's Performance stage shows it (slice 3).
