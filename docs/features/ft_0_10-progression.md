---
id: "ft_0_10"
title: "Progression"
scope: "XP, levels, several players, versioned saves"
effort: "done"
status: "done; numbers provisional"
completeness: 100
---
# ft_0_10: Progression

XP and levels from results, several players, versioned saves. Levels lock and turn off nothing. Decision: [d021](../decisions/saves.md#d021).

## Rules

- `src/core/progression`: XP from results (accuracy, completion, hint cost, the two-hands multiplier of ft_0_15), and levels, driven by domain events. Save and load through an `io/storage` interface (IndexedDB or localStorage): versioned, `profileId`-scoped, attempt event log, JSON export and import.
- Numbers are provisional, in `content/curriculum/progression.json`, with the harder defaults of the difficulty review: two stars from 75%, three from 95% (`src/core/scoring/stars.ts`), a plain repeat earns 30% of the base, each hint kind costs up to 40% (never more than half in total).
- Since ft_1_13 ([d098](../decisions/game.md#d098)) a piece has its own XP and level, a new practice pass gives the player the XP of AC9, and player levels lock no piece. Saved XP and stars are never recomputed; only a v0 save, replayed on migration, gets new numbers. Each pass saves the XP it earned its piece (`pieceXp`); a pass saved before that is worked out by the rules of its time, frozen in `src/core/progression/legacyPieceXp.ts`, so a changed number never lowers a piece's XP (`pieceXp.golden.test.ts`). The piece and player level curves are read as they are today.
- A pass's grade (`passGrade`, `src/core/scoring/grade.ts`) gives its stars and the accuracy part of its XP: in Wait mode the first-try share, in Tempo mode core_12's play score (pitch 60, timing 30, tempo 10), saved as the attempt's `grade`. A first pass's completion and first-time bonus scale by the first-try share, so a piece finished by sweeping keys pays little (`computePassXp`).
- Consistency: a piece pays a bonus once (`consistencyBonus`, 30 piece XP), on the pass with which core_12's consistency rule is first met by the bonus's own, stricter numbers (3 of the last 10 passes at the level, 2 at most below it, none by more than 15 points; kept apart from core_12's, since the passes are played again to see whether it was paid) and the piece has clean passes on at least 3 separate days (`src/core/progression/consistency.ts`; AX-3 provisional: core_12's default expected level, the passes' grades, the bonus and the days).

## Acceptance criteria

- **ft_0_10.AC1** XP and level rules are unit-tested.
- **ft_0_10.AC2** Saves survive a reload.
- **ft_0_10.AC3** No punishing loss of XP.
- **ft_0_10.AC4** A second profile has separate progress.
- **ft_0_10.AC5** A migration test runs from a v1 fixture.
- **ft_0_10.AC6** Export then import reproduces the state.
- **ft_0_10.AC7** Leaving a trainer after five or more items shows a summary of the session with the XP earned, the items, the first-try share and the longest run, all but the XP against the average of the player's latest sessions once there are two (an exercise's XP runs out as it is learned, so less of it is no worse session); the session is kept on the profile once.
- **ft_0_10.AC8** The trainers, lessons, Kiur's questions and the test pay their XP through a buffer: a fraction of an XP waits there, saved with the profile, and whole XP moves on to the player; nothing in it is lost or taken away ([d356](../decisions/game.md#d356)).
- **ft_0_10.AC9** A finished practice pass pays the player XP by the difficulty of the piece at the tempo played (never above the written tempo), times the pass's grade and the steadiness of the beat (uneven all through pays down to a quarter, one stop costs a tenth however long it is, in a line of five notes or more), less for the same piece played many times a day, through the buffer: four bars of C in quarters at an uneven beat pay about 1 and never above 2, two clean bars of eighth triplets in 3/4 at 90 bpm about 10 (d356).
- **ft_0_10.AC10** A finished item of a lesson, a card of Kiur's questions or an item of the test pays once, by the difficulty of its notes read as a line (a quarter a note at 60 bpm, at the pace played and never above it), times the steadiness of that pace, halved for each wrong key, through the buffer; one of Kiur's questions times how new or due it is, the others as AC17 says; never per note: sixteen notes of C, D and E read evenly pay at most 4, a line of wide leaps several times that (d356).
- **ft_0_10.AC11** Each item of the note-name, ear, chord, scale and touch trainers holds a fixed amount of XP and pays it out as the student shows they know it, then it is used up: an answer pays only what it adds to the best its item has paid for before; a mistake pays nothing, takes nothing and refills nothing ("The exercises are a finite source" below). An exchange's questions pay less from the third time answered in a day (ft_1_21.AC28); the day is the player's own.
- **ft_0_10.AC12** A practice pass gets a bonus for music above the student's levels: the largest gap of its reading, note values and steps demands against the student's levels there (core_22.AC14), a tenth more for each level, up to ten, never less than the full pay (d360).
- **ft_0_10.AC13** The player's card shows, under each skill (ft_1_79), a row of dots per concept ladder with the level reached, a row for each reading branch (`src/core/concepts/ladderRows.test.ts`, `tests/e2e/skills.spec.ts`).
- **ft_0_10.AC14** What a play, a line, a scale or a triad is worth is measured by the pay ruler (`src/core/progression/payRuler.ts`): core_08's features under weights and limits of their own, so a new fit of the difficulty score moves no XP; a clean C major scale pays 9 to 10 and the hardest key at most three times that, a single black key read alone no more than 2. A play is paid by the points before they are rounded, so one a hair under the written tempo pays a hair less.
- **ft_0_10.AC15** The note-name, ear, chord, scale, touch and tune trainers show at the top left what the items of the step in use have paid of all they hold, as two numbers over a gold bar that fills and never empties, with a tick once it is all paid; another step shows its own. A drill, which draws from many steps, shows none.
- **ft_0_10.AC16** Each part of a piece (its chunk of bars) secured in Learn pays once, when its confirmation play counts: its share of ten clean plays of the piece at the pace the student learned it, never above the written tempo, through the buffer; of a two-hand piece the play of one hand alone pays none, as it earns no prize (ft_1_32 rule 13, AX-3 provisional); the XP stands on the screen for a moment. Started over or learned again a part pays nothing more, and a piece learned before this rule pays none for its parts. Whole plays pay as before (AC9).
- **ft_0_10.AC17** Transposing, endings, major or minor and the steady beat pay by the step, not the tune: each step holds 20 XP and pays them out by AC11's rule, a round that counts as a right answer (`stepAnswer`). A lesson's line and a place in the test pay once; played again they pay only what the answer is better by.
- **ft_0_10.AC18** A cleared step of a tune trainer that still holds XP comes back for one round, first, on a later day (`stepToAskAgain`), until three later days have paid the rest; that round, asked cold, counts as a whole row, and the row of the step now waits. The repeat sign stands before its number. A visit asks one such step; a missed one waits for another day; a step that paid all, or one cleared before AC17, never comes back. A character's rounds ask none.
- **ft_0_10.AC19** A press on a ladder's row of the player's card lays its next level over the skills: the level reached and the next (`3 → 4`), the dots, and its example (core_22 rule 11) on a staff, the notes known already fainter than the new ones, with a button that plays it (`AX-3 provisional:` the known notes in grey; the steps, the hands and the ear mark none, since the whole example is new). A climbed ladder shows its last level; a level not reached is shown like any other, for nothing locks. Close, Esc and a press beside the card go back one step. The keyboard and the piano's keys reach every row (`src/core/piece/levelExample.test.ts`, `tests/e2e/skills.spec.ts`).

## Where XP is going ([d356](../decisions/game.md#d356))

- **The buffer** (built, AC8): `addTrainerXp` keeps the part of an XP that is not yet whole in the profile's optional `xpCarry` (no save version bump, d069); the screens show the whole XP it moved on. An ear question or a chord found after wrong keys pays 1 XP of its item's halved for each: four new questions each found on the third try make 1 XP.
- **Pieces pay by what was played** (built, AC9): a practice pass pays the player the points of the piece by the pay ruler (AC14) at the tempo the student actually played (never above the written tempo), times the pass's grade, times the steadiness of the beat (time with another page over the piece is no playing, and a swing piece's eighths count swung or even, and a long gap counts as unevenness or as a stop, whichever costs less: `steadinessOf`, `AX-3 provisional:` the tenth; `playMeasure`, `playXp` in `src/core/progression/playXp.ts`, one XP a point), times how new or due the piece is today (`piece:<id>`, as a trainer item), times the hints and helps, through the buffer. Four bars of C in quarters at an uneven beat pay about 1, two clean bars of eighth triplets in 3/4 at 90 bpm 10; a hard piece crawled through in Wait mode pays as a slow one. The piece's own XP keeps its rule (ft_1_13).
- **Lessons, Kiur's questions and the test pay by the line** (built, AC10): a finished item pays once (`lineXp`, `readingLine` in `src/core/progression/playXp.ts`; `payLine` in the profile): its notes as an even line of quarters at `READING_BPM` (60), the difficulty taken at the pace the student read it (never above), times the steadiness of that pace, halved for each wrong key as in the ear trainer, through the buffer; a question (`recall:<card>`) times how new or due it is, a lesson's line and a place in the test (`lesson:<id>:<notes>`, `test:<test>:<item>`) once (AC17). AX-3 provisional: the reading tempo.
- **An exchange with a character** pays each answer by how hard it was, a question answered again and again in a day less and less (built, ft_1_21.AC28).
- TODO(R2): the pay ruler (AC14) stands where the difficulty score stood when the pay was settled; settle it on its own after a playtest: a broken-chord piece is still paid as if every repeat were new work, and a wide chord struck again as a hand shift each time (`wideAgain`).
- **A question made for the student pays by its level** (built, ft_1_21.AC28; `madeXp` in `src/core/exchange/answer.ts`): the pay ruler does not see where on the staff a note lies, so by its points the easiest phrases of a reading branch paid as much as the hardest; by level a harder one always pays more. A pair of the book pays 5 XP and the points of its answer by the pay ruler at the tempo played, times the steadiness (`answerWorth`), all times the share right first try; a phrase of a character's whole song 2 XP and the same. `AX-3 provisional:` the 5 and the 2 (`BOOK_PAY`), with which an exchange about a first book's pieces and a whole song pay about as at 1 XP a note.
- **XP goes into six skills, and the rank is their sum** (built, [ft_1_79](ft_1_79-six-skills.md), [d361](../decisions/game.md#d361)): the student's XP level in words is the rank ("Rank 3"); a piece's own is its level ("Level 2", ft_1_13). The concept ladders show inside their skill on the player's card (AC13; `ladderRows` in `src/core/concepts/ladderRows.ts`); a ladder's name is never written (d312), a press on its row shows and plays what comes next (AC19). Nothing locks.
- **Learning a piece pays on the way** (built, AC16; `src/core/progression/learnPay.ts`, the parts paid in `LearnProgress.paid`). Learning the Notes stage takes 850 to 28,000 notes, and paid about one play of the piece. `AX-3 provisional:` `LEARN_REWARD.plays` (ten), sized on simulated students so that an easy piece pays 1 to 2 XP a minute, about what a beginner's exercises do.
- **The gap rule** (built, AC12; `gapFactor` in `src/core/concepts/studentLevel.ts`): a practice pass gets a bonus for the demand of its bars above the student's level on a ladder (core_22.AC14), the largest of reading, note values and steps (note values and steps once the student has a level on them, so a record with no rhythm answers yet pays no bonus for that alone). It never pays less for a piece below the levels, since a piece easy on its ladders may still be hard to play. The exercises need no gap rule: what the student knows is paid once and used up. AX-3 provisional: the numbers (`GAP_RULE`).

## The exercises are a finite source

One rule for every exercise that asks the same items again and again (AC11, AC15; `src/core/progression/exercisePay.ts`, `EXERCISE_PAY`, `QUICK_MS`). XP earned stays, and nothing locks.

1. **Each item holds a fixed amount.** A note name and an ear question 10 XP; a chord ten times its size (1 for a triad on white keys, 2 with a black key, 3 for four notes); a change of two chords its step's bonus, all of it the first time it is in time; a scale, a triad and a line in a touch what the pay ruler makes of it (AC14, times 3, in whole XP, and their rounds pay in whole XP, so the round's `+4 XP` and the bar's number move alike); a step of a tune trainer 20.
2. **It is paid out by what the student shows**, each answer only what it adds to the best before: the item's own first, second and third right answer in a row reach a tenth, two and four tenths; each later day in a row whose first answer to it is right adds two tenths, so an item known three days on is paid in full.
3. **Who knows it is soon done.** Three quick right answers with never a miss pay all of it at once, six in a row after a miss. Quick is under 2.5 s for a note, 3 s for a heard note or a chord, 4 s for an interval; a scale or a touch is quick when it is clean and even, a round of a tune trainer when it counts.
4. **A mistake** pays nothing, takes nothing and refills nothing; it only starts the item's run again. What is found after wrong keys is worth half a first right answer for one wrong key, a quarter for two; a name that was shown pays nothing. A scale counts as three right answers, one fewer for each wrong key.
5. **After a break** the first right answer pays a tenth of what the item has paid again after 14 days, three tenths after 60.
6. What an item has paid is saved with it (the profile's `trainerItems`, `paid`; optional, no save version bump, d069.3); whether it is known is read from the practice record (ft_1_51), so there is one account of it. In a save from before the rule every item starts full, once.

`AX-3 provisional:` every number; held against play as `xp.trainers` and `xp.quick` ([core_24](core_24-real-play.md)).

| Exercise | Finite | Why |
|---|---|---|
| Note names, ear, chords, scales and triads, touch | yes, built | the same items come back until they are known |
| Transposing, endings, major or minor, a steady beat | yes, by the step, built (AC17) | a small set of rules to master; the tunes only carry them |
| A lesson's items, the test | yes, each item once, built (AC17) | the same line or place, played again |
| Spotting a slip, putting notes back | no | the bars are music the student is learning, and a new round takes others; the same bars again the same day pay less |
| Kiur's questions | no | he asks when something is due; that is keeping it, not farming it |
| Pieces, First sight, exchanges | no | the music is new, or worth playing again; they keep their own guard against repeats |

Found on simulated students (trust the shape, not the figure): all the exercises together hold about 5,100 XP (640 of it the steps of the tune trainers; lesson lines are not counted), rank 12 of 20, so the last ranks need music. One who knows every note takes what the note names hold in about nine minutes. A rule that pays for one good run pays a beginner 60 to 90 of 100 XP for notes not known yet; counting later days brings that to 30 to 42. One who stays at seven right in ten earns for about three weeks and then nothing more, until the mistakes get fewer.

- TODO(painter, R2): the bar of AC15 (`drawPot`): plain numbers and a plain bar today.

## Farming map

Every way XP could be gathered with little reading or playing, and what guards it. `open` is a gap the TODO tags above close.

| Source | The cheap way | Guard today | Status |
|---|---|---|---|
| Note-name trainer | choose step 1 (five white keys) and repeat it | each note holds 10 XP once (AC11): five keys pay 50 XP in all | guarded |
| Ear trainer | choose row 1 (three keys) and repeat it; press wrong keys until it is found | each question holds 10 XP once; found after wrong keys it is worth less than one right answer (AC11) | guarded |
| Lessons, the test | play a lesson with many notes; repeat it | an item pays by its line's difficulty, not its notes (AC10), and once (AC17) | guarded |
| Kiur's questions | answer the same one again | he asks what is due; an item pays less each time the same day (AC10) | guarded |
| Transposing, endings, major or minor, the steady beat | repeat the first step on ever new tunes | each step holds 20 XP once (AC17) | guarded |
| Exchanges | the same easy questions over and over | Kiur's questions pay no XP; a character asks from learned pieces, each question pays half from its third answer of the day on, and an answer that only repeats its question is never asked (ft_1_21.AC24, AC28) | guarded |
| An exchange with a character | lose or win the same exchange again the same day: it asks the same questions | a question answered in two exchanges that day pays half from then on, each time half the time before (ft_1_21.AC28) | guarded |
| Own pieces | write many tiny pieces in the piece maker; each first pass pays its piece about 70 XP | the player is paid by difficulty, so a tiny piece pays about 1 (AC9); the piece's own XP still pays 70 | guarded for the player |
| A written-hard own piece crawled in Wait mode | write chromatic sixteenths at a fast tempo, then play them slowly | the difficulty is taken at the tempo played (AC9) | guarded |
| One piece played over and over | loop a known piece all afternoon | the first two passes of a day pay in full, each more half the one before (AC9) | guarded |
| Scales and triads | repeat the easiest shape | each shape in each hand holds what its chart is worth, once (AC11) | guarded |
| Chords | repeat white-key triads | each chord and each quick change holds its XP once (AC11) | guarded |
| Learn | start a learned piece over again and again | each part pays once (AC16) | guarded |
| Learn | write many own pieces and learn them | a part pays by what its notes are worth, and learning takes far more plays than the ten it pays | guarded |
| First sight | stay on the lowest frame | the frame rises by itself; full XP for five passages a day, then half | guarded |
| Consistency bonus | | once per piece, needs three days | guarded |

## Reward signals

What the rewards answer to today, checked against what a growing reader should be paid for:

- **Farming a familiar piece pays little.** The player is paid by AC9, a piece played many times a day paying less each time; a repeat that brings no new star pays its piece 30 % of the base (`replayFactor`), and the two-hands bonus multiplies only piece XP. Repeating a known piece raises only that piece's level.
- **An exercise pays for the step in skill, not for the practice** ([d343](../decisions/game.md#d343)): each item holds a fixed amount and is used up once it is known ("The exercises are a finite source"). A line of a lesson or of the test pays by its difficulty (AC10), once (AC17); one of Kiur's questions pays by its line times how new or due it is: a new item, and a known one's first two right answers of a day, pay in full; each further right answer that day pays half the one before (`familiarity`, `src/core/progression/trainerReward.ts`, which prices pieces too). XP already earned stays. AX-3 provisional: the new and due counts, and "due" as the first answers of a day until core_15's schedule is read; TODO(R2): read it.
- **XP sources at a glance** (the player's XP; level 2 needs 100 XP, level 3 250, level 4 450). Practice of a piece: its difficulty points at the tempo played, by grade and steadiness (AC9). An exchange, won or lost: an answer from the book 5 and its difficulty points (6 to 8 in a first book, 15 to 25 at level 6 and 7), a made question by its level (ft_1_21.AC28). Exercises (AC11): a note name or an ear question 10 in all, a chord 10, 20 or 30, a clean scale about 10 to 25, a step of a tune trainer 20, each until it is used up; most of it on later days or at once for one who knows it. Fractions wait in the buffer (AC8). Learning a piece: ten clean plays' worth, part by part (AC16). First sight: 5 times the frame's level a counted passage, at least 1. A lesson item, Kiur's question or a test item: its line's difficulty points, about 1 to 3 for a line of steps, more for leaps (AC10). Whether the exercises pay too much or too little beside pieces is held against play as `xp.trainers` ([core_24](core_24-real-play.md)).
- **A session ends in a summary** (ft_0_10.AC7). The note-name, ear, scale and chord trainers keep each visit of five or more items as a session record (`TrainerSession`, `core/trainer/session.ts`; the profile's optional `trainerSessions`, the latest 120, no save version bump) and, on leaving, show one overlay (`TrainerSummaryScene`) of symbols and numbers: the XP, the items asked, the share right the first time, the longest run in a row and, for scales and triads, how even the tempo was (`steadyPercent`: a stop in a scale takes a tenth off however long it is, as it does from the pay; a triad is too short to tell a stop); once the player has two earlier sessions of that trainer each value but the XP stands beside the average of their latest ten (▲ above it, ▼ below it, = within 5 %). AX-3 provisional: the five items, the ten sessions, the 5 % band, held against play as `trainer.summary` ([core_24](core_24-real-play.md)). First sight and the lessons show their own results; the circle of fifths has no round.
- **Rhythm counts in Tempo mode.** A Tempo pass's accuracy part and its stars come from core_12's play score; Wait mode is pitch only.
- **Helps cost XP** (`hintFactor`, `applyHelpFactors`): kept.
- **Days of practice** pay the consistency bonus once per piece.
- **Unfamiliar music and continuity after a mistake** are not measured for a reward; first sight measures and pays them ([ft_1_49](ft_1_49-first-sight.md) rules 7 and 12).

