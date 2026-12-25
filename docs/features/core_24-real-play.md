---
id: "core_24"
title: "Guessed numbers held against real play"
scope: "One register of the game's guessed numbers that steer what the student is asked or paid, each with today's value, what it was meant to bring about and a reader that measures it in a player's backup or in the timing lab's recordings; one command that says which numbers play supports, which it says to change and which need more play; and the simulated learners fitted to the same backup"
effort: "medium"
status: "slice 1 built: the register with 25 numbers read from a player's backup, shown to find what was planted in invented students, and the command play:report; slice 2 built: 4 numbers read from the timing lab's recordings; slice 3 built: the simulated learners fitted to a backup (learner-fit-cli, ft_1_71); slice 4 built: a record of every round of the quests and trainers (rule 6); slices 5 to 7 built: the report reads them, and what the game calls known; no real backup or recording read yet"
completeness: 90
depends_on: ["core_22", "ft_1_32", "ft_1_71"]
---
# core_24: Guessed numbers held against real play

Release R2. Index: [FEATURES.md](FEATURES.md). Many numbers of the game are first guesses, marked `AX-3 provisional`, that only a
student's play can judge. This feature reads that play in one step the day there is some (AX-0: the student is asked neither too
little nor too much), so nothing waits on a tool then.

## Rules

1. **A register, like a table of limits for a test bench** (`tools/analysis/guessedNumbers.ts`): each entry has an id, the file that
   holds the guess, today's value read from the code (never copied), what is measured in plain words, the range it was meant to
   bring about, what to change when play lies under or over it, and a pure reader of a player's backup. The guess's own file names
   the entry beside the number. Entries read from the timing lab's CSV files (`logs/playlogs`, ft_Y_27 rule 1) are in
   `timingNumbers.ts`; the command takes backups, CSV files and folders of them together, and a
   System config export (or `logs/system-config`), whose newest file says which numbers the student played by last.
2. **Only a number whose value matters gets an entry:** it steers what the student is asked, how often, or what it pays, and another
   value would change that by much. The others keep their value and have no tag: those that only store, sort or show; the chord
   change's time limits and the tempo a lesson's line is priced at, whose pay `xp.trainers` or a small line of a lesson carries; how
   many cards a day or a drill asks, which is a choice of the student's time that no play could prove wrong; in which order and how
   soon the note drill and the recall schedule bring a card back, since simulated learners keep as much with plain turn-taking
   (ft_1_71); and the links' and axes' weights of core_14, which one student's play could not tell apart.
3. **How sure a measure is counts days (or pieces), not answers** (`tools/analysis/realPlay.ts`): a hundred answers of one day say
   little more than that day. Each measure has the range where the true value lies 95 times in 100, and a verdict from it: it holds
   (the whole range is inside what was meant), it is under or over (the whole range is outside), it is not settled yet, or there is
   too little play. A bad day is rare, so days that all went alike are not taken as proof that there are none: near 100 in 100 it
   takes two to six months of days to say that a number asks too little; until then it says "not settled".
4. **It reports, a person decides.** Nothing changes a number by itself. In the recordings only keys of a MIDI keyboard count. Of a
   backup the auto-player's bars and rounds are left out; its passes and answers carry no mark, so the report warns when it played on the profile.
5. **A backup is a player's own data:** it and its report never enter the repository, a pull request or a test. Tests plant
   synthetic students.

6. **What is not written down while the student plays is lost** (`src/core/progression/roundLog.ts`). Every round of a quest or trainer
   that no other list keeps leaves one small record in the profile (`rounds`): its kind and step, the piece and what it asked,
   how much was answered and right at once, wrong answers, whether it counted, its time, the XP it moved on, how often what is asked
   sounded again, how often its bars were played until right, the character who asked for it, and the auto-player's mark. A round left with
   something answered is kept as `left`; one only looked at is none. Fox ear, Mend, transposing, endings, major and minor have it
   from their two base scenes (`FourBarsScene`, `TuneRoundsScene`), so a quest built on either has it with nothing to add; the
   Touch quest keeps a record a run, and a missed note's loop (`note-loop`) or a hard bar's (`bar-loop`; Pulse's hard bars `pulse-loop`, `asked` their first bar) one when it ends (`asked` its tick, and the hand when one plays alone; `of` its laps, `right` the clean ones in a row at
   its end). A new activity on neither writes its own (`ProfileService.logRound`). The newest 300 of a kind are kept (some 60 KB);
   they are not in the practice log, which is many times the profile's size and is written with every bar.
   A First sight passage and an exchange keep the time they took (`ms`) in their own records.

`AX-3 provisional:` every range a number was meant to bring about (`meant`), the least answers, and five days or pieces.

## Slices

| # | What | State |
|---|---|---|
| 1 | The register, the command `npm run play:report`, 25 numbers read from the backup | built |
| 2 | The timing lab's recordings: second touches judged wrong, neighbour keys struck beside a right one, the jitter on the way to the game, keys judged early or late in Tempo mode | built |
| 3 | The simulated learners' numbers fitted to the same backup ([ft_1_71](ft_1_71-simulated-learner.md) rule 10) | built |
| 4 | The round log of rule 6, and the time a passage and an exchange took | built |
| 5 | Read from it: how many rounds count, by quest and step (`rounds.counted`), a looped note after its loop (`learn.loop`), what the placing round found after its day (`placing.held`), and the pay of quests, passages and exchanges beside the trainers' (`xp.trainers`) | built |
| 6 | The time of what the student knows against the time that counts as quick in an exercise (`xp.quick`, ft_0_10) | built |
| 7 | What the game calls known against the days after the call: a learned piece (`piece.retained`, core_12), a practised topic (`topic.practised`, core_14); called too late it cannot tell | built |

## Acceptance criteria

- **core_24.AC1** Every entry of the register finds what was planted in a synthetic student: a number that does what it was meant to is never asked to change, one far off is named on its side.
- **core_24.AC2** The true value lies inside a measure's range at least nine times in ten, also over few days that differ among themselves.
- **core_24.AC3** The report says first what to change, with today's value; a number with too little play says how much is missing; a file that is no backup is refused with the reason, and entries of one that the game cannot read are counted.
- **core_24.AC4** The file that holds a guess names its entry.
- **core_24.AC5** The timing lab's CSV gives back the sessions the game wrote; another file is refused.
- **core_24.AC6** A round of a quest or trainer played to its end or left half way is in the player's save, one only looked at is not; the save keeps the newest of each kind, a save from before it opens as ever, and a broken record costs only itself.

## TODO

- NEEDS-HUMAN: once the keyboard is there, two weeks or more of ordinary play, a quarter of an hour on most days: a new piece through Learn (Notes, then Pulse), some rounds of a quest or a tune trainer, First sight, and a sitting in the timing lab. Then the player's export and the folders `logs/playlogs` and `logs/system-config` go to `npm run play:report`; the export also to `tools/analysis/play-difficulty-cli.ts` (core_08 rule 23), whether the bars turned out as hard as their score says, and to `tools/analysis/learner-fit-cli.ts` (ft_1_71 rule 10), what the simulated learners should be like.
