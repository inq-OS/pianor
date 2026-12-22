---
id: "ft_1_71"
title: "Simulated learners"
scope: "Simulated students who get better with practice, forget with days away and never stop slipping, under three rival theories of memory, living weeks and months with the game's own rules, so a change to levels, XP, the drill or Learn's gates can be tried on learners before a student meets it; the numbers behind them sit in one file that real play replaces when there is some"
effort: "medium"
status: "slices 1 to 6 built: the learner, its numbers and published checks, the trial of levels, XP, a holiday and the note drill (learner-trial-cli), what a branch changes against main (--against), and whole pieces through Learn's Notes, Pulse and Tempo stages (piece-trial-cli), with the finding on Learn's gates; not built: the fit to real play, habits"
completeness: 80
depends_on: ["ft_1_57", "ft_1_51", "ft_1_32"]
---
# ft_1_71: Simulated learners

Release R2. Index: [FEATURES.md](FEATURES.md). The auto-player ([ft_1_57](ft_1_57-power-user-autoplay.md)) finds where the game breaks; its players are as good on the last day as on the first. This feature finds what the game does to someone who learns.

AX-0: it is a tool for whoever tunes the game, so that a rule that does not teach is found before a student spends weeks on it. AX-3 provisional: every number marked `invented` in `content/dev/learners.json` and every line of `TRIAL_RULES`.

## Rules

1. **The learner** (`src/core/autoplay/learner.ts`, pure, seeded): each thing it is asked (a note, a length, an interval; a bar) has a memory of its own that grows with each practice and fades with days. Being right and being steady grow apart. However well a thing is known, a few first presses in a hundred go wrong. A crowd's learners differ in where they start and in how fast they learn.
2. **Three rival theories of memory** play the same crowd: every practice leaves a trace that fades (`fading`); a quick store that empties in days and a slow one that keeps (`two-store`); a thing is known or it is not (`known-or-not`). A trial answers a question only where the three agree; where they do not it says `split`, and only real play can settle it.
3. **No circle:** the learner never uses the game's recall formula (FSRS, which runs the note drill), and what it knows is counted per thing, never read off the game's own level or difficulty score.
4. **The numbers are one file** (`content/dev/learners.json`, `schemaVersion` 1), each with where it is from: `invented`, `published` (the study named) or `fitted`. Fitted numbers replace the others with no change of code. A learner writes the game's own practice record, so the reports that read real play read it too; simulated and real answers are never pooled.
5. **Published checks:** the learner keeps reproducing what studies found, whoever tunes it: beginners' gain in one session, most of a week's gain still there after two weeks and less after eight, half of it gone between two and fourteen months, practice spread over days kept at least as well as the same practice in one. The start and learning numbers were set from the first and third of these; the others are checks.
6. **The trial** (`src/core/autoplay/trial.ts`, `npx tsx tools/analysis/learner-trial-cli.ts`): a crowd is served made phrases at its level and the next (as ft_1_57 rule 11), with the game's judge, practice record, level rule and XP; it plays for weeks, goes away and comes back; the same crowd then takes only the easiest phrases. It tells the level held against the level read, XP a minute against what was learned, and the first day back. The note drill (ft_1_51) is held against the same number of questions asked note after note and all in the first days. What a level adds and no phrase asks is listed too: that needs no learner.
7. **A change against main** (`learner-trial-cli --against origin/main`): the same learners play the game as it is on another ref and on the branch, so only the game differs. The report says what moved up or down for all three theories, apart from what moved for some only, and which answers turned. The theories meet the same phrases, so a move counts only when it is bigger than what drawing other phrases alone makes (measured with `--pool`).
8. **A piece through Learn's Notes stage** (`src/core/autoplay/pieceTrial.ts`, `piece-trial-cli`): the learner keeps a memory of every step of the piece and plays the runs the game asks (`learnPlan`, `currentRun`, the recall check of a new day, the measured runs, the rushing stop), a fixed number of steps a day, until the piece is learned or the days are up. The same crowd goes through four gates: every run perfect, and the silver accuracy line (ft_1_67 rule 6) on the last whole play, on the joins too (the game's own gate, `GAME_GATE`, ft_1_32 rule 3), and on every run. The page tells the days, how much of the piece comes right the day after and a week later, and the steps that hold learners. How much of a piece comes right at first sight is set (`--first-sight`), and a bar can be planted harder; neither is read off the game's difficulty score. What a learner played can be written as a player's export (`--exports`), which the reports of real play read. The loop of a note missed twice (ft_1_32 rule 24) is played as the game plays it; `--no-loop` leaves it out, to hold the game against itself. AX-3 provisional: `PIECE_TRIAL_RULES`.
9. **The stages after the notes** (`src/core/autoplay/stageTrial.ts`, `piece-trial-cli --stage pulse` and `--stage tempo`): the same learner, with the notes learned by the gentlest gate or left after the same number of days (no stage is locked, and the page tells how many), plays Pulse (ft_1_64) by the game's own clock, plan and recall check, by the four gates of rule 8, a run read by the line as the game reads a long one (`pulseByLine`, ft_1_64 rule 8). What is held against the days is the share of the piece right and with no stop to think. Tempo (ft_1_35), whose passes the game already reads by the line, is played as built (`autotrainJourney`): days, the climb, and why bars failed. The learner has a pace it keeps up with, quicker in bars it knows; where the game sets no tempo it takes none above it, and at a clock that is faster it errs more. How often a learner stops to think and how even its fingers are rests on invented numbers, so an answer about these stages is tried again with other values (`--set thinkShareKnown=0.005`) and holds only where it does not turn.
10. **What it cannot tell:** whether a feature is fun or clear, how many real days a thing takes, what hands, posture or a teacher change, and which review schedule is best (each theory favours its own). It ranks two designs and finds faults.

## Slices

| Slice | What | State |
|---|---|---|
| 1 | The learner, its numbers and the published checks | built |
| 2 | The trial of levels, XP, a holiday and the note drill | built |
| 3 | The same trial on a branch and on main, and what changed | built |
| 4 | A piece through Learn's Notes stage: runs, days, where a learner gets stuck, how the piece goes the next day | built |
| 5 | The Pulse and Tempo stages (`autotrain.ts` keeps its journey and takes this learner as its player) | built |
| 6 | The report on Learn's gates: a perfect run against the accuracy lines (the finding is in ft_1_32 rule 3 and ft_1_64 rule 8, built from it) | built |

- TODO(R2): the fitting tool, first shown to find numbers planted in a simulated learner's own log, then used on a real export once there are weeks of play on the keyboard; it passes when it foretells the next week's first answers better than last week's share right does.
- TODO(R2): habits: a learner who hunts easy XP, skips days, tires within a sitting or stops after repeated failure.
- TODO(R2): two outside sources for the invented numbers until the keyboard's own play is there: a study that tested adult beginners on a piano melody after an hour, a day and a week (Swarbrick 2020, https://doi.org/10.3389/fpsyg.2020.02154), as one more published check of rule 5; and the Rach3 practice recordings, over 750 hours of MIDI with one beginner among four pianists (https://zenodo.org/records/17811417 is the paper; where the MIDI is and its licence come first), for the fitting tool.

## Acceptance criteria

- **ft_1_71.AC1** Under each theory a learner gets better with practice of a thing, on that thing alone, never past its slips, forgets with days away, and is the same learner for the same seed; a crowd differs in start and speed.
- **ft_1_71.AC2** Under each theory the published findings of rule 5 hold.
- **ft_1_71.AC3** The learner's numbers are read from the file, each with where it is from, and a fitted number takes effect with no change of code.
- **ft_1_71.AC4** A trial answers yes or no only where the three theories agree.
- **ft_1_71.AC5** The level trial plays the game's own phrases, judge, record, level rule and XP over weeks with a holiday, and names what a level adds and no phrase asks.
- **ft_1_71.AC6** The note drill is held against the same number of questions asked otherwise.
- **ft_1_71.AC7** The trial of a branch is held against the same learners' trial on another ref: a measure has moved up or down only where all three theories' crowds moved that way, by more than other phrases for the same game would move them.
- **ft_1_71.AC8** A learner goes through a piece by Learn's own plan and rules and writes the game's own practice record; the trial tells the days each gate takes, what is left the day after, and names the step that holds the crowd.
- **ft_1_71.AC9** The same learner goes on through Pulse by each gate and through Tempo as built, a day's music a day from the day the stage before ended; one who plays right and in time takes each step of Pulse's plan as often as it asks, one who stops to think never wins it; repeats are played twice; any of the learner's numbers can be set otherwise for a trial.
