---
id: "ft_1_75"
title: "Endings: a stopped tune brought home"
scope: "A trainer of the home note: four bars of a tune the student knows stop before their end, and the student plays the missing notes, first the home note alone, then a walk to it by steps, then an ending of their own; which keys are right follows from where home lies and not from the page, and each right key writes its note where it was played; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "built: all four steps played from the stand (src/core/ending, src/game/EndingScene.ts), with the count, the teacher's switch and Estonian; the homesick sailor asks for it (ft_1_73); left: the painted picture; verified on the virtual device only"
completeness: 90
depends_on: ["core_18", "core_19", "ft_1_72"]
---
# ft_1_75: Endings

Release R2. Index: [FEATURES.md](FEATURES.md). The home note of a phrase is core_18's; the tune in another key is core_19's move ([rule 8](core_19-variation-engine.md)). What research says about hearing home: [research-library.md](../knowledge/research-library.md) section 5.

A tune stops just before its end, and everybody waits for the note that is missing. AX-0: the student hears that a tune has a home, reads where it stopped, and finds the way there on the staff and the keys. AX-1: each step asks for more than the one before for the same reward.

## Rules

1. **Its own skill.** Mend ([ft_1_68](ft_1_68-learn-side-quests.md)) asks for the very notes that were heard; here nothing of the end is ever sounded before it is played, and more than one ending may be right.
2. **A round** is four bars of a tune the student knows, its melody alone, in a major key, that end on the home note. The tune sounds and stops; its last notes are empty places on the staff that show when each comes and not how high. The student plays them at their own pace, each right key writes its note, and at the end the whole tune sounds with the student's ending.
   While the tune sounds first the empty places are pale and no key is wrong yet (a right one counts); when it stops, the one asked turns blue under a `?`. At the end a tick stands over the last note, counted or not, and any key of the piano brings the next round as at every end (ft_1_90 rule 12), also while the tune still sounds; the strip's button, Space and Enter do at once. Transposing shares this frame.
3. **The steps** (`ENDING_STEPS`), one new thing each: 1, the last note alone, in C, the home note a step from where the tune stopped; 2, the same in a key of one to three sharps or flats, so home is another note each time; 3, a walk: the tune stopped a third or a fourth from home, two to five notes are missing, each at most a step from the one before; 4, an own ending: three to eight notes, each at most a fifth from the one before. Before school the home note is not yet reliably chosen to end an unknown tune, in the first school years it is: so the tunes are ones the student has learned, and the first home notes lie next door.
4. **Which keys are right** (`openPlaces`): the keys of the tune's key within the step's move, from which a home note near the staff can still be reached in the notes that are left; for the last note, home. Home in any octave is home, and is written where it was played, so what stands on the staff is always what was played. The tune's own ending is always one of the right ones; the others are as right and are shown as such.
5. **A wrong key** costs nothing and the round waits. It shows as the faint red head a wrong key always has, with a symbol of what it missed: a sharp, flat or natural for a key outside the tune's key, else one arrow toward the nearest right place, short for a step and long for more.
6. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4): learned ones first, never the piece in hand, never the same bars twice running.
7. **What counts:** a round counts when every missing note was right at the first key; three counted rounds in a row clear a step, a round not counted starts the row again and takes no step away.
8. **Where it is met:** a boxed trainer on the stand with a technical symbol (an empty place before the final bar line), and no character or story; a teacher can switch it off per player on the Learn help page (`ending` in the learning settings, absent reads as on). A character brings the same rounds as its own ailment, homesickness first ([ft_1_73](ft_1_73-ailments-and-moods.md) rule 4).

`AX-3 provisional:` the order of the steps and every number in them, the two last bars an ending is taken from, two ledger lines at most.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The steps, the rounds, the right keys, the misses and the choice of a tune in the core (built) | small |
| 2 | The screen from the stand: the empty places, the symbols, the count, the teacher's switch, Estonian; an ergonomics review and tester runs (built) | medium |
| 3 | (built) The sailor is homesick and asks for it (ft_1_73 slice 2) | medium |

- Of the approved pieces 61 give a round at step 1, 117 at step 2, 93 at step 3 and 159 at step 4.
- IDEA: a step where home is a leap away, the last note alone: only drafts end so today.
- Built (slice 2): `EndingScene` on `quests/TuneRoundsScene.ts`, the frame it shares with transposing: the count, what sounds and when, the marks, a character's ask.
- TODO(painter, R2): the plain first shape on the stand (`openEnding` in `ui/pixel/standArt.ts`) painted.
- IDEA: from the ergonomics review: a small sign by the staff's end that any key goes on, once it does; the `?` pulses when the reminders have run out.
- IDEA: from the ergonomics sweep: a way to take back the last note of an own ending (step 4), where a brushed key of the tune's key is written at once; a new control, sketched first (d282).
- IDEA: a step in minor: only one shipped tune ends plainly at a minor home, but core_19 can turn a tune to minor (ft_1_73 slice 3).
- IDEA: an own ending after which the tune's own one sounds too, to compare them.

## Acceptance criteria

- **ft_1_75.AC1** A round lacks as many of its last notes as its step says, and takes only four bars that end on the home note of a major key (slice 1).
- **ft_1_75.AC2** The second step stands in keys of one to three sharps or flats, the tune's own or one it is moved to; the later steps in those and in C (slice 1).
- **ft_1_75.AC3** Any home note near the staff ends the tune; a walk moves by steps, an own ending by a fifth at most; the tune's own ending is always right, and home stays within reach (slice 1).
- **ft_1_75.AC4** A wrong key is named as outside the key, or by the way and the distance to the nearest right place (slice 1).
- **ft_1_75.AC5** The tune is one the student has learned while enough of them serve the step, never the piece in hand nor the same bars twice running (slice 1).
- **ft_1_75.AC6** From the menu a student opens the trainer on the stand, ends a tune, hears it whole with their own ending, and sees the round counted (slice 2).
