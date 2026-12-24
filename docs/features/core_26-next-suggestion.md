---
id: "core_26"
title: "What to play next: one suggestion when no teacher's plan leads"
scope: "A student without a teacher's plan finds one piece to play next on the room's map: a new one a small step above what they read and play, the same all day; a piece being worked on, a teacher's piece and a plan's next step come before it; whether it was taken is kept in the save, so real play can judge the choice; beside a piece being worked on the exercise of the skill that lags or a scale or chord of that piece, once a day"
effort: "medium"
status: "slices 1 to 4 built: the choice, tried on simulated students over 90 days, the suggestion on the room's map with its record and the teacher's switch, and one exercise a day beside a piece being worked on, its scales and chords among them, and the piece's own map after a finished plan; no real play has judged its numbers yet"
completeness: 95
depends_on: ["core_16", "core_22", "ft_0_10", "ft_1_62"]
---
# core_26: What to play next

Release R2. Index: [FEATURES.md](FEATURES.md). Where it shows: the room's map ([ft_1_62](ft_1_62-piece-map.md), [ft_1_45](ft_1_45-the-students-road.md)).

The maintainer agreed to it: a student with no teacher's plan was told nothing about what to play next. A teacher's plan stays the teacher's route; this is for every student who has none, or has come to the end of it.

AX-0: the next piece is one press from the keys. AX-1: the suggestion is a step up, not another easy piece, and a piece begun is finished first. AX-2: a title on the map, nothing asked, praised or lost by leaving it. Nothing is locked (d113).

## Rules

1. **What comes first.** The piece in hand while it is being worked on, then the teacher's week piece, then a plan's next step (a teacher's piece past its day too), then the suggestion. While any plan on the student's road has a next step, or when the road cannot be read, nothing is suggested (`readHand` in `src/game/pieceMap/hand.ts`).
2. **What may be suggested:** the approved pieces the teacher left on for the player; not a part of a song, which is learned through its song, not a phrase a character on Keri teaches, and not a piece written on this device (`suggestable`).
3. **Where the student stands** (`standingOf` in `src/core/suggest/nextPiece.ts`): the levels they hold on the concept ladders (core_22) and everything in the pieces they know. A piece is known once its notes are learned, or once it was played whole nearly all right at the first key. A piece the student reads but has not played says half of what it holds about the hands, so a reader new to the game does not begin with the first tune.
4. **The choice** (`choosePiece`): the unknown piece that is the smallest step up (`stepTo`: the levels above the student on every ladder together, and the points above them). A skill the student has not met at all, such as the left hand's notes, comes nearer with every piece they know, and after two pieces a piece that opens it counts as two levels nearer than its step: many easy tunes for the right hand do not keep the left hand away. A piece with nothing new stands as far off as a middling step and further the easier it is: one at the student's level comes before a leap, and an easy one last. A study out of an old teaching book (ft_1_59) stands a little further off than a tune, so the studies fill the places where the tunes would leap and never crowd them out. With every piece known, the easiest with stages still to win. An answer is the same for the same save: nothing is drawn by lot.
5. **The same all day, and kept** (`src/core/suggest/suggestLog.ts`): each day's suggestion is one small record in the profile (`suggested`: the day, the piece, how big a step it was, whether it was taken), the newest 400. A suggestion stands all day while it can still be taken. One shown on three days running and not taken rests for two weeks, unless nothing else is left. Picking the piece, or playing its first note in learning, takes it; one only looked at is not taken.
6. **On the room's map.** With nothing in hand the map holds the suggested piece as it holds any other: its title, and the brass note on its first stage, one press from learning. Beside a piece in hand that has every stage won, or was neither picked nor practised for some days, the map's gold pointer opens the suggested piece, its title in the pointer's bubble; a finger, which has no hover, reads the title with its first tap and opens the piece with the next. The piece in hand stays until a note of the suggested one is played, so a look at it swaps nothing. The piece map shows the same piece. No new control: the pointer is the one a plan's next step has.
7. **The teacher's switch** per player, on the Learn help page ("Room: next piece"): off, the sheet is empty until the student picks a piece.
8. **Tried on simulated students** (`npx tsx tools/analysis/suggest-trial-cli.ts`, 90 days, the learner of [ft_1_71](ft_1_71-simulated-learner.md)): none of five kinds of student had a day with nothing to play. A beginner who wins every stage at once learns about 27 pieces and one who never wins the later stages 13; the left hand comes in the first week for the one and after about two weeks for the other; one who takes one suggestion in five was never shown the same one more than three days running. Two hands come after about five weeks for the first, and not within the 90 days for the second. Only a student who has used up the easy pieces and studies meets a leap. An exercise stands beside the piece on 50 to 70 of the 90 days for a beginner who takes what is suggested, 4 to 16 of them on a scale or a chord of the piece; with three sessions to a level the reading ends one to six levels behind the pieces, where it is 12 to 23 without the exercises (the trial counts nothing for the notes read in the pieces, so the real gap is smaller), and as many pieces are learned. The students are invented: this tells one rule from another, not what a real student does.

9. **An exercise beside a piece being worked on** (`lagsOf`, `exerciseToday` in `src/core/suggest/exercise.ts`): there is one suggestion in the room at a time, so where the pointer names the next piece beside one left alone, a small card with a note or an ear on it opens an exercise beside one being worked on. The note trainer, when the pieces the student knows or works on ask some levels more on the reading ladders than the student holds: a piece can be played by the hand's memory with its notes hardly read, and only first tries raise a level. Then a scale or chord of the piece (rule 11). The ear trainer, once the notes no longer lag, when the ear has come less far up its ladder than the reading. Never a trainer with nothing left to pay where it opens for the student (`exercisePot`, [ft_0_10](ft_0_10-progression.md)), and none by rule 1 while a plan leads. The touch and the tune trainers have nothing yet that tells whether they lag, so they are not suggested.
10. **Once a day.** It stands until a session of it is finished, which the pay rule asks for on later days too (a session of fewer than five answers is only a look, `SESSION_RULES`); then the piece has the rest of the day, also when an exercise was done unasked. One passed by three times running rests two weeks. Each is a small record in the profile (`suggestedExercises`: the day, the trainer, how far it lagged, whether it was done).
11. **The piece's own scale and chords** (`pieceAsks` in `src/core/suggest/pieceAsks.ts`): what the student meets in the piece they work on is practised on its own while it is of use. A hand whose part goes through all seven notes of the key, as the signature writes them, asks the key's scale in that hand, the hand whose turn is longest ago first; a chord that one hand strikes together, or breaks over a bar with nothing else in it, in at least two bars asks that chord, when a step of the chords trainer has it. Each counts until its item has paid all it holds ([ft_0_10](ft_0_10-progression.md)), which takes a clean answer on later days too. The card shows notes going up for a scale and a stack of notes for a chord, and opens the trainer at that very scale, or at the first step that asks the chord, where the piece's chords come every other time. The notes come first (AX-0), but the day after they were done another that waits has its turn, the one done longest ago.
12. **After a finished plan.** While a plan has a next step the tucked map pulls the road out; with every step done it opens the map of the piece on it, with its swap, as for a student with no plan. The finished road stays one press away: in that map's legend three stops on a line open it for a student who has a road, and Back returns to the map.

`AX-3 provisional:` every number of `SUGGEST_RULES` and `EXERCISE_RULES`, and `CHORD_BARS`. Real play judges them through [core_24](core_24-real-play.md): `suggest.taken`, how many suggestions are taken, `suggest.step`, how well a taken piece goes the first time each bar is played, and `suggest.exercise`, on how many days a suggested exercise is done.

## Slices

| # | What | State |
|---|---|---|
| 1 | The choice, its record, the trial on simulated students | built |
| 2 | The room's map, the piece map, the teacher's switch, the entries of core_24 | built |
| 3 | Exercises beside pieces: the exercise of the ladder that lags | built |
| 4 | The scales and chords of the piece being worked on; the map after a finished plan | built |

## Acceptance criteria

- **core_26.AC1** A new student's map holds a piece to begin with, one press from learning it; the piece chosen is the smallest step up, never a part of a song, a character's phrase, an own piece or one the teacher hid.
- **core_26.AC2** While a teacher's plan has a next step nothing is suggested, and a teacher's piece past its day still comes first.
- **core_26.AC3** Once a day's suggestion is shown it stays that day; one not taken for three days rests, and with every piece known the easiest with stages left is suggested.
- **core_26.AC4** A piece being worked on has no other piece beside it on the map; beside one left for days or finished the pointer opens the suggested piece, which becomes the piece in hand with its first note, not by a look.
- **core_26.AC5** What was suggested, and whether it was taken, is in the save; a save from before it opens as ever, and a broken record costs only itself.
- **core_26.AC6** The teacher can switch the suggestion off for a player, piece and exercise.
- **core_26.AC7** Beside a piece being worked on a card with its own symbol opens the note trainer when the student's pieces hold more than they read, else the ear trainer when the ear is behind the reading; none when nothing lags, when the trainer has nothing left to pay, or while a plan has a next step.
- **core_26.AC8** The exercise stands until a session of it is finished that day, then none until the next; one passed by three times running rests, and what was suggested and done is in the save.
- **core_26.AC9** A piece whose hand goes through all of its key's notes, or that holds a chord in two bars or more, asks that scale or chord while its item holds XP: the card opens the trainer at that scale, or at a step that asks the chord; it takes turns with the note trainer.
- **core_26.AC10** With every step of a plan done the tucked map opens the piece's own map with its swap, whose legend opens the finished road.

## TODO

- TODO(R2): two hands come late: a slow beginner is given no two-hand piece within the 90 days of the trial. Playing with two hands is a level of the one ladder `hands`, already met by then, so the pull of a new skill (rule 4) misses it.
- TODO(painter, R2): the exercise's card on the tucked map (`src/game/ui/pixel/exerciseArt.ts`), a plain sketch now.
- TODO(painter, R2): the road's mark in the big map's legend (`roadMark` in `src/game/ui/pixel/paint/mapDecor.ts`), a plain sketch now.
- TODO(Later): suggest the touch trainer once a piece of the list marks a touch (none does now) and its visits are kept as sessions; the tune trainers (transposing, endings, major and minor, a steady beat) once something tells that they lag.
- IDEA: a piece with every stage won never comes back by itself. Not a clock per piece ([d327](../decisions/play.md#d327)), but now and then the day's suggestion could be one left alone for weeks, played once from the staff.
