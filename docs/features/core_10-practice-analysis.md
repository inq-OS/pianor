---
id: "core_10"
title: "Practice analysis"
scope: "A per-bar practice log, the Analyze screen: bar heat gradient, progress graph, the 3 weakest sections with a start tempo and ramp, the notes the student stops at"
effort: "large"
status: "built: log (v16), recorder, pure analysis, recording and the Analyze screen; numbers provisional"
completeness: 90
---
# core_10: Practice analysis

Release R2. Decision: [d092](../decisions/saves.md#d092). Next to core_03 and core_04. Code: `core/progression/practiceLog.ts`, `recordBars.ts`, `core/analysis/barHeat.ts`, `sectionPlan.ts`, `core/layout/analyzeLayout.ts`, `game/AnalyzeScene.ts` (the Analyze button beside Free play), `game/practice/BarRecorder.ts`, `ProfileService.recordBarPlays`.

The practice screen's **Analyze** button shows, for the piece being practised, where it goes wrong and what to do about it.

## Rules

1. **Bar heat:** a colour gradient over the staff, bar by bar, from how well each bar has been played. Warm reds with Kiur's friendly "!!!" for tricky spots; never a cross or a count of mistakes on the staff.
2. **Progress graph:** per bar, how it was played over time against the ideal. AX-3 provisional: the ideal is the piece's own tempo with every note right on the first try (no data in the piece maker; a hand-drawn curve may come later as an optional meta field).
3. **The 3 weakest sections:** highlighted, each with a proposed practice session: a section with a proposed starting tempo from how it was played (first-try accuracy and timing) and a tempo ramp (core_03.AC5) towards the piece's tempo. The first is chosen; a tap on another's bars chooses it, and only the chosen one has the Practice button, so no two buttons read alike.
4. **One store:** every bar of every play is logged (`profile.practice`, save v16). Section plays never count towards the piece stats. Heat decays with recent clean plays, so a spot cools down by itself. Part stars (core_06, slice B) read the same log.
5. **Where the student stops:** a bar can have every key right and still halt each time while the student looks for a note. A stop is a gap three times its written length at the pace of the play so far, or longer (`stopsInBar`, `src/core/learn/stops.ts`; the same measure as Learn's stops, ft_1_32 rule 8), in Wait mode and with the following clock (core_01 rule 20). A chord stands at its last key, so one whose other hand is looked for is the stop itself. A gap with a wrong key in it is a slip already counted, a note under a fermata may be held at will, a minute or more is the student gone, and neither the time at Kiur's door nor a play's first gaps (fewer than three) say anything; strict Tempo never waits. The bar's log entry keeps the note waited for (`stops`, its tick in the bar). `AX-3 provisional:` a note stopped at in two or more of the bar's latest five plays (`STOPPED`, `src/core/analysis/stoppedAt.ts`) is marked on the Analyze staff with an hourglass and how many times ("×3"), its bar is tinted (half the share of plays stopped in) and so becomes one of the weakest sections. A stop at a bar's first note takes the bar before into the section, since the way into the note is what needs the practice; the hourglass stands beside such a section's button too. The teacher's This week and the Tempo layer's most missed bars still count misses alone.

## Acceptance criteria

- **core_10.AC1** A finished play (whole piece or section, Wait or Tempo mode) adds one entry per bar to the practice log, with the misses by musical address; the log survives a reload.
- **core_10.AC2** Section plays carry their bar range and never change the piece stats of core_04.
- **core_10.AC3** A v15 save migrates to v16 with an empty log (frozen step fixture), and a v16 save round-trips.
- **core_10.AC4** The log keeps at most `MAX_BAR_PLAYS_PER_PIECE` entries per piece, dropping the oldest.
- **core_10.AC5** Heat per bar is a pure function of the log; clean recent plays cool a bar down (unit and property tests).
- **core_10.AC6** The 3 weakest sections are a pure function of the heat; a piece played cleanly has none.
- **core_10.AC7** The proposed start tempo is a pure function of the section's plays, never above the piece's tempo.
- **core_10.AC8** The Analyze button opens the screen with the heat gradient, the graph and the weakest sections; a piece not played yet shows its plain staff with no line of text. A long piece opens on the page of the chosen section, the page and the number of pages written beside the title ("2/5"); choosing another section turns to its page; Back opens the piece with the section, hand and tempo it was being practised with.
- **core_10.AC9** From the teacher's This week (ft_1_26.AC12) the screen shows the plays of the player looked at, active or not, the player's name before the title; Practice opens that player first (through their password when they have one), Back returns to This week.
- **core_10.AC10** A stop before a note then played right is kept with its bar in the practice log, in Wait mode and with the following clock, against the student's own pace; a slow even play, a slip, the time away and strict Tempo leave none, and older saves load as before.
- **core_10.AC11** Analyze marks each note the student keeps stopping at with an hourglass and the count, says in how many plays, and offers its bars to practise, with the bar before when the stop is at a bar's first note; clean plays take the mark away.

## TODO

- NEEDS-HUMAN: the maintainer reads the Estonian wording of the `analyze.*` strings (`src/core/text/strings.et.ts`).
