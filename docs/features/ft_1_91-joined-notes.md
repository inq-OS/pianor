---
id: "ft_1_91"
title: "Joining notes: a chopped tune held together"
scope: "A trainer of how long a key is held: four bars of a tune the student knows sound with every note cut short, and the student reads and plays them under slurs, each key held until the next goes down, later beside short notes under dots; the touch trainer's judge (ft_1_60) tells how each note was held, a bar over it fills as it is; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "built: all six steps played from the stand (src/core/joined, src/game/JoinedScene.ts), with the count, the teacher's switch and Estonian; the accordionist, whose bellows leak, asks for it (ft_1_73); left: the painted picture; how many notes a step lets off is a guess until real playing is measured; verified on the virtual device only, nobody has listened"
completeness: 90
depends_on: ["ft_1_60", "ft_1_72", "ft_1_77"]
---
# ft_1_91: Joining notes

Release R2. Index: [FEATURES.md](FEATURES.md). How a hold is judged: the touch trainer ([ft_1_60](ft_1_60-touch-trainer.md)). The frame of a round is that of the other trainers on known tunes ([ft_1_72](ft_1_72-transposing.md), [ft_1_77](ft_1_77-steady-beat.md)).

A beginner lets go of each key before finding the next, and the tune falls into pieces. AX-0: the student hears that, reads the slur, and joins the tune. AX-1: each step asks for more than the one before for the same reward.

## Rules

1. **Beside the touch trainer and Learn's Touch quest, not in place of them.** The touch trainer asks one touch of five-finger patterns, the Touch quest takes the one piece in hand. This is a boxed exercise on tunes already known, four new bars each round, sorted by what the fingers must do; nothing of it is written to a piece's record. The judge is the same one (`TouchWatch`).
2. **A round** is four bars of a tune the student knows, all of them on the staff, with the marks of the step in place of the piece's own. The tune first sounds chopped, every note cut short, and the bar over each note fills only as far as it was held. The first right key ends that and begins the student's own playing, at any pace. At the end the tune sounds as it is written.
3. **The steps** (`JOINED_STEPS`), one new thing each: 1 `neighbours`, a slur over every two bars, no way between two joined notes wider than a third; 2 `leaps`, any way; 3 `halves`, two bars joined and two bars short; 4 `pairs`, two notes joined and two short; 5 `hands`, both hands joined; 6 `apart`, the tune joined while the left hand is short. A slur ends at a rest and where the same key comes again, for the finger must lift there; a dot stands only on a note of a beat or less.
4. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4): learned ones first, never the piece in hand, never the same bars twice running. Bars with a tie, a fermata, a grace note or an ornament, or with too few notes to join, are left out.
5. **What is measured:** a bar over each note that is asked something fills while its key is held, as in the touch trainer. A note held otherwise, or found only after a wrong key, is off. The last note under a slur is let go as the student likes. On the way a round is lost only by what no later key can mend. It counts when it is played to its end with no more notes off than the step lets off, one at least. A tick at its end is for such a round only.
6. **The count:** three counted rounds in a row clear a step; a round not counted starts the row again and takes no step away.
7. **Where it is met:** a boxed trainer on the stand with a technical symbol (two notes under a slur over bars that meet, and a short one), and no character or story; a teacher can switch it off per player on the Learn help page (`joined` in the learning settings, absent reads as on).

`AX-3 provisional:` the order of the steps, each step's `off` (held by `tests/content/evenness.test.ts`: simulated players with a child's unevenness are counted most times, those who leave gaps or hold the short notes are not; a guess until rounds of real playing are read), `JOINED_RULES.row` (3; in the Learn group of the System config page), how much of a note is left in the chopped tune (`CHOPPED`), and a pause inside a slur, which is off as in the Touch quest.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The steps, the rounds, the chopped tune, what counts and the choice of a tune in the core | small |
| 2 | (built) The screen from the stand: the hold bars, the count, the teacher's switch, Estonian; an ergonomics review | medium |
| 3 | (built) The accordionist asks for it, whose bellows leak (ft_1_73.AC12) | small |

- TODO(R2): `off` of each step set from real rounds once the round log holds some (core_24 rule 6).
- TODO(painter, R2): the plain first shape on the stand (`joinedNotes` in `ui/pixel/standArt.ts`) painted.
- NEEDS-HUMAN: on the real keyboard, whether joined playing at a beginner's pace reads as joined.

## Acceptance criteria

- **ft_1_91.AC1** Each step takes only tunes it can mark, learned ones first, never the same bars twice running, and its slurs end where a finger must lift (slice 1).
- **ft_1_91.AC2** The tune that sounds first has the same notes at the same times as the one on the staff, each cut short; joined and short notes stand side by side from the third step (slice 1).
- **ft_1_91.AC3** A round held as its marks ask counts at any pace; one played as it first sounded, or all joined where short notes stand, does not (slice 1).
- **ft_1_91.AC4** Three counted rounds in a row clear a step, and a round not counted takes no step away (slice 1).
- **ft_1_91.AC5** From the menu a student opens the trainer on the stand, hears the chopped tune, plays it joined, sees each note's bar and the round counted, and hears it as written (slice 2).
- **ft_1_91.AC6** The teacher switches the trainer off for a player, and it is gone from the stand and no character asks for it (slice 2).
