---
id: "core_26"
title: "What to play next: one suggestion when no teacher's plan leads"
scope: "A student without a teacher's plan finds one piece to play next on the room's map: a new one a small step above what they read and play, the same all day; a piece being worked on, a teacher's piece and a plan's next step come before it; whether it was taken is kept in the save, so real play can judge the choice; later the exercise of the skill that lags beside the pieces"
effort: "medium"
status: "slices 1 and 2 built: the choice, tried on simulated students over 90 days, and the suggestion on the room's map with its record and the teacher's switch; the exercises (slice 3) wait on ft_0_10's rule for pay that levels off"
completeness: 65
depends_on: ["core_16", "core_22", "ft_1_62"]
---
# core_26: What to play next

Release R2. Index: [FEATURES.md](FEATURES.md). Where it shows: the room's map ([ft_1_62](ft_1_62-piece-map.md), [ft_1_45](ft_1_45-the-students-road.md)).

The maintainer agreed to it: a student with no teacher's plan was told nothing about what to play next. A teacher's plan stays the teacher's route; this is for every student who has none, or has come to the end of it.

AX-0: the next piece is one press from the keys. AX-1: the suggestion is a step up, not another easy piece, and a piece begun is finished first. AX-2: a title on the map, nothing asked, praised or lost by leaving it. Nothing is locked (d113).

## Rules

1. **What comes first.** The piece in hand while it is being worked on, then the teacher's week piece, then a plan's next step (a teacher's piece past its day too), then the suggestion. While any plan on the student's road has a next step, or when the road cannot be read, nothing is suggested (`readHand` in `src/game/pieceMap/hand.ts`).
2. **What may be suggested:** the approved pieces the teacher left on for the player; not a part of a song, which is learned through its song, not a phrase a character on Keri teaches, and not a piece written on this device (`suggestable`).
3. **Where the student stands** (`standingOf` in `src/core/suggest/nextPiece.ts`): the levels they hold on the concept ladders (core_22) and everything in the pieces they know. A piece is known once its notes are learned, or once it was played whole nearly all right at the first key. A piece the student reads but has not played says half of what it holds about the hands, so a reader new to the game does not begin with the first tune.
4. **The choice** (`choosePiece`): the unknown piece that is the smallest step up (`stepTo`: the levels above the student on every ladder together, and the points above them). A skill the student has not met at all, such as the left hand's notes, comes nearer with every piece they know, so it does not wait until the other pieces run out. A piece with nothing new stands as far off as a middling step and further the easier it is: one at the student's level comes before a leap, and an easy one last. A study out of an old teaching book (ft_1_59) stands a little further off than a tune, so the studies fill the places where the tunes would leap and never crowd them out. With every piece known, the easiest with stages still to win. An answer is the same for the same save: nothing is drawn by lot.
5. **The same all day, and kept** (`src/core/suggest/suggestLog.ts`): each day's suggestion is one small record in the profile (`suggested`: the day, the piece, how big a step it was, whether it was taken), the newest 400. A suggestion stands all day while it can still be taken. One shown on three days running and not taken rests for two weeks, unless nothing else is left. Picking the piece, or playing its first note in learning, takes it; one only looked at is not taken.
6. **On the room's map.** With nothing in hand the map holds the suggested piece as it holds any other: its title, and the brass note on its first stage, one press from learning. Beside a piece in hand that has every stage won, or was neither picked nor practised for some days, the map's gold pointer opens the suggested piece, its title in the pointer's bubble; a finger, which has no hover, reads the title with its first tap and opens the piece with the next. The piece in hand stays until a note of the suggested one is played, so a look at it swaps nothing. The piece map shows the same piece. No new control: the pointer is the one a plan's next step has.
7. **The teacher's switch** per player, on the Learn help page ("Room: next piece"): off, the sheet is empty until the student picks a piece.
8. **Tried on simulated students** (`npx tsx tools/analysis/suggest-trial-cli.ts`, 90 days, the learner of [ft_1_71](ft_1_71-simulated-learner.md)): none of five kinds of student had a day with nothing to play. A beginner who wins every stage at once learns 22 of the 55 pieces and one who never wins the later stages 12, the left hand from the first week or so; one who takes one suggestion in five was never shown the same one more than three days running. Two hands come after about four weeks for the first and ten for the second. Only a student who has used up the easy pieces and studies meets a leap. The students are invented: this tells one rule from another, not what a real student does.

`AX-3 provisional:` every number of `SUGGEST_RULES`. Real play judges them through [core_24](core_24-real-play.md): `suggest.taken`, how many suggestions are taken, and `suggest.step`, how well a taken piece goes the first time each bar is played.

## Slices

| # | What | State |
|---|---|---|
| 1 | The choice, its record, the trial on simulated students | built |
| 2 | The room's map, the piece map, the teacher's switch, the entries of core_24 | built |
| 3 | Exercises beside pieces: the exercise of the ladder that lags | waits on ft_0_10 |

## Acceptance criteria

- **core_26.AC1** A new student's map holds a piece to begin with, one press from learning it; the piece chosen is the smallest step up, never a part of a song, a character's phrase, an own piece or one the teacher hid.
- **core_26.AC2** While a teacher's plan has a next step nothing is suggested, and a teacher's piece past its day still comes first.
- **core_26.AC3** Once a day's suggestion is shown it stays that day; one not taken for three days rests, and with every piece known the easiest with stages left is suggested.
- **core_26.AC4** A piece being worked on stands alone on the map; beside one left for days or finished the pointer opens the suggested piece, which becomes the piece in hand with its first note, not by a look.
- **core_26.AC5** What was suggested, and whether it was taken, is in the save; a save from before it opens as ever, and a broken record costs only itself.
- **core_26.AC6** The teacher can switch the suggestion off for a player.

## TODO

- TODO(R2): **exercises beside pieces** (slice 3): when one ladder lags behind what the pieces ask, suggest its exercise in place of a piece, and never one with nothing left to teach the student. It waits on ft_0_10 "exercises pay less, and every trainer is a finite source of XP", which says when an exercise has nothing left; read it from there, no second rule.
- TODO(R2): with every step of a plan done the room's sheet still pulls out the road, not the suggested piece's own map with its swap; choose what the sheet opens then without hiding the finished road.
