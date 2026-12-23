---
id: "ft_1_74"
title: "The placing round: a student who already reads starts at their level"
scope: "About five minutes of short new tunes, each picked by how the last ones went, that set a student's first levels on the reading branches, note values and steps and leaps, so one who already reads does not climb from nothing for months; never a test, with no score and nothing to fail; Kiur brings it, the teacher starts it, switches it off or takes its levels back"
effort: "medium"
status: "slices 1 to 3 built: Kiur offers the round in the room, the student plays it, the teacher's page starts it, switches it off and takes levels back; tried on simulated students only, painting to come"
completeness: 85
depends_on: ["core_22", "core_21", "ft_1_71"]
---
# ft_1_74: The placing round

Release R2. Index: [FEATURES.md](FEATURES.md). The levels: [core_22](core_22-concept-ladders.md); the tunes: [core_21](core_21-templates.md).

A level rises by twenty right answers on what it adds, over two days (core_22 rule 14). That is right for a learner and slow for a reader: on simulated students one who reads all 17 levels of note values stands at 4 after thirty days and 6 after sixty. This round finds where the student's reading ends and starts the levels there.

AX-0: the made phrases, the characters and the trainers then ask at the edge of what the student reads. AX-1: a level is given on the careful side, and only for tunes played at sight. AX-2.1: nothing is scored, praised or lost.

## Rules

1. **New tunes, one after another.** Each is a pair the phrase generator makes for one ladder and level (core_21), read at sight and played in Wait mode to its end. Of the tunes made for a level the one that asks what the level adds most often for its length is played, counted only where the play can answer (`pickTune`). Its notes are practice like any other.
2. **The climb** (`nextAsk` in `src/core/placing/round.ts`): not every level in order. The first tune is in the first position (reading C4, level 3); after it the round asks the ladder and level whose answer would tell the most, so it goes up in leaps and halves the gap after a miss. A reading branch is asked once what it grows from is read (core_22 rule 19), note values and leaps once C4 to G4 are. A level is asked at most twice, and none that the student has less than three chances in ten to read.
3. **What a tune tells** (`src/core/placing/answers.ts`, `belief.ts`): for every step, what it asks on each ladder (the note as written on its staff, both staves, the step or leap that lands on it) and whether its key came right at once, slowly (worked out, against the student's own pace, read only from tunes played to their end) or after a wrong one; and for every gap between two steps, whether it was as long as written, one answer however many things are written in it. The first key has nothing to time it by, so it is only right or wrong. The round keeps, for each ladder, how likely each level is to be the one the student reads up to. A wrong key is laid to what is not yet known to be read. One thing met many times in a tune counts as three answers, and one tune changes how likely a level is ten times at most, so one lucky tune does not carry the round.
4. **The end.** After five minutes no new tune is asked; earlier when every ladder that can be asked is settled, or when the student's reading ends below G4: a beginner plays two or three tunes. Left early, what was found stays.
5. **The level given** (`placedLevels`) is the highest one the student reads up to with nine chances in ten, and never above the highest that came out right in a tune. It is never below the level held. A round another day goes on from the levels held and finds more. Nothing locks (d113).
6. **Tried on simulated students** (`src/core/autoplay/placed.ts`, `npx tsx tools/analysis/placing-trial-cli.ts`): eleven kinds of student, forty of each, on the generator's tunes. One round gives a student past a first book 30 of 34 levels and one who reads everything 69 of 90; a second round on another day brings that to about 80. One who reads nothing is done in about two tunes and given next to none. Of the levels given 3 in 100 are too high, 1 in 100 by more than one. A second round raises both (6 and 2 in 100), so a third is not worth it. From the level it gives, a full reader of note values reaches the top in about thirty days, against 6 of 17 levels in sixty from nothing. The students are invented: this tells one design from another, not what a real student gets.
7. **When it comes** (`src/core/placing/offer.ts`; the maintainer's choice): Kiur offers it by himself once a student plays clean and quick above their levels, so a beginner does not see it: at least eight notes above the levels met within seven days, nine in ten right the first time and over that day, the usual time to a key at most a second and a half, measured on four keys or more (`OFFER_RULES`; one side of middle C is enough). He asks in the room, once; put off, or left before its end, the tunes wait on his board there. When the time ran out with nearly every tune still coming out well he offers one more round on another day. The teacher can bring it on the next visit, for any student and again, or never.
   On simulated students playing three approved pieces a day (`placing-trial-cli.ts --offers`) the readers get the offer on day 2 and the slow reader on day 4, none who reads nothing gets it in two weeks, one in twenty of those in their first weeks does, and about half of those who read the treble staff alone.
8. **Found is not earned** (`placing` in the profile, `heldLevels` and `earnedLevels` in `src/core/progression/profile.ts`). A found level counts everywhere a level counts: the player level, what the characters and the trainers ask. It is kept apart, half gold on the player's card, until ordinary play passes it or the one above by core_22's rule 14; then it and all below it are earned. The teacher can take the found levels back; earned ones stay.
9. **On the screen** (`src/game/KiurTunesScene.ts`): the tune on the staff, Kiur and a pile of sheets that grows by one a tune; no score, count or sentence (d312). The next tune comes by itself; tunes are made ahead in the generator's worker, for a tune that comes out well and for one that does not. A page can be turned before its end: what was played counts, and what it asked counts as not read at once; until a key is pressed it can be turned back. A tune pays XP as a line read. At the end, or on leaving, each ladder that rose is shown with its found levels, not with how many are left; when none rose the student is back in the room.
10. **The teacher's page** (`src/game/TeacherStartLevelsScene.ts`, "Starting levels"): when the tunes come (Kiur decides, next visit, never), the last round's day, minutes and tunes, the levels found and not yet earned, and a button to remove them, all kept on Save.

`AX-3 provisional:` `PLACING_RULES` (held against play as `placing.held`, [core_24](core_24-real-play.md)), `PLACING_LIKELY`, `ANSWER_RULES`, `OFFER_RULES`, `PLACING_RUN`, the simulated students.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The climb, the answers and the belief in the core; the trial on simulated students | medium |
| 2 | (built) The round on the screen: Kiur's offer, a tune after another with a page to turn, what was found; the levels found kept apart from those earned | medium |
| 3 | (built) The teacher's page: when the round comes, what it found, take the levels back | simple |

- TODO(painter, R2): Kiur's tunes: the pile of sheets, the offer with Kiur holding them, and the panel of what was found are plain shapes; paint them.
- TODO(R2): ergonomics sweep: a wrong or stray key makes a page turned by accident final; only the first right key of the new tune should.
- IDEA: from the ergonomics sweep: after a long stall or several wrong keys on one note the page button moves a little, as only the mouse turns the page; and a round that found nothing ends on Kiur with the played pile, not straight in the room.
- NEEDS-HUMAN: a real student's round: whether the tunes feel like playing and not like a test, and whether the levels fit.
- IDEA: a found level that ordinary play contradicts for days sinks by itself; until then the teacher takes it back.

## Acceptance criteria

- **ft_1_74.AC1** A tune played in Wait mode gives an answer a step: right at once, slowly or wrongly, on the ladders and levels it asks; a tune worked out note by note is slow from its second key on; a gap is one answer, right only as written; a thing met many times counts as three answers; the tune picked for a level asks it.
- **ft_1_74.AC2** A right answer makes the levels that hold it likelier and a wrong one less; a wrong key is laid to what is not yet known to be read; one tune changes how likely a level is ten times at most.
- **ft_1_74.AC3** The round starts in the first position, ends within three tunes for a student who reads nothing, leaps up for one who reads everything, asks a branch only once its ground is read, asks no level more than twice and no new tune after five minutes, and gives a student who plays steadily no level above what they read.
- **ft_1_74.AC4** A round goes on from the levels held, finds more, and never gives less than them.
- **ft_1_74.AC5** On simulated students of eleven kinds more reading is given more levels, a student who reads nothing is done in a few tunes, and few levels are given more than one too high.
- **ft_1_74.AC6** Kiur offers the round to a student who meets many new notes in days and reads each at once, on one side of middle C or both, and not to one who guesses or works them out; he asks once, the tunes then wait in the room, and once more where the time ran out with more to find; the teacher can bring it or switch it off.
- **ft_1_74.AC7** Found levels count as held and not as earned; play that passes one, or the one above, earns it; taken back, they leave the earned ones.
- **ft_1_74.AC8** The next tune is made ahead; a page turned can be turned back until a key is pressed; left early, what was found is shown and kept and the round waits to go on.
- **ft_1_74.AC9** The student gets from the room through the tunes to the levels found, with no words or numbers of a score while playing.
- **ft_1_74.AC10** The teacher's page sets when the tunes come and removes the found levels, only once saved.
