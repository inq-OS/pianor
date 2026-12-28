---
id: "ft_1_92"
title: "Notes by ear: the notes missing from a known tune"
scope: "A trainer of the ear on real music: four bars of a tune the student knows sound whole while one note, two, or a whole bar are missing on the staff, and the student finds them on the keys, each written back as it is found; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "simple"
status: "built: all four steps played from the stand (src/core/byear, src/game/ByEarScene.ts), with the count, the teacher's switch and Estonian; the Tartu student, whose notebook the rain washed, asks for it (ft_1_73); left: the painted picture; verified on the virtual device only, nobody has listened"
completeness: 90
depends_on: ["ft_1_68", "ft_1_72", "ft_1_75"]
---
# ft_1_92: Notes by ear

Release R2. Index: [FEATURES.md](FEATURES.md). Which notes may fall is the Mend quest's rule ([ft_1_68](ft_1_68-learn-side-quests.md) rule 6). The frame of a round is that of the other trainers on known tunes ([ft_1_72](ft_1_72-transposing.md), [ft_1_75](ft_1_75-endings.md)).

AX-0: a student who can find on the keys what they hear, and sees it written, reads with the ear as well as the eye. AX-1: each step leaves one thing more to the ear for the same reward.

## Rules

1. **Beside the ear trainer and Learn's Mend quest, not in place of them.** The ear trainer asks two notes apart from any tune; Mend takes the one piece in hand and offers fallen notes to choose from. This is a boxed exercise on tunes already known, with nothing to choose from; nothing of it is written to a piece's record.
2. **A round** is four bars of the melody's hand alone, notes missing, each place an empty box. The tune sounds whole, and a box lights up as its note sounds. Then the student plays the missing notes in their order, at any pace; a right key writes its note, and at the end the tune sounds whole again. With no key for a while it sounds again by itself, sooner after a wrong key.
3. **The steps** (`BY_EAR_STEPS`): 1 `way`, one note, an arrow over its box telling which way it lies from the note before and whether that is more than a step; 2 `one`, one note and no arrow; 3 `two`, two notes in one bar or in bars side by side; 4 `bar`, a whole bar.
4. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4): learned ones first, never the piece in hand, never the same bars twice running where there are others.
5. **A wrong key** stands red in the box and changes nothing else; after `help` of them for one note an arrow shows the way from the last. A round counts when `firstTry` of its missing notes were right at the first key: all of one, two or three, and all but one of four or more.
6. **The count:** three counted rounds in a row clear a step; a round not counted starts the row again and takes no step away.
7. **Where it is met:** a boxed trainer on the stand with a technical symbol (an empty place with sound coming out of it), and no character or story; a teacher can switch it off per player on the Learn help page (`byEar` in the learning settings, absent reads as on).

`AX-3 provisional:` the order of the steps, the numbers of `BY_EAR_RULES` (the Learn group of the System config page), and how soon the tune sounds again (`AGAIN_MS` in `ByEarScene.ts`).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The steps, the rounds, the ways told and what counts in the core | small |
| 2 | (built) The screen from the stand: the boxes that light up, the count, the teacher's switch, Estonian; an ergonomics review | small |
| 3 | (built) The Tartu student asks for it, whose notebook the rain washed (ft_1_73.AC13) | small |

- TODO(painter, R2): the plain first shape on the stand (`notesByEar` in `ui/pixel/standArt.ts`) painted.
- IDEA: a fifth step whose missing notes lie in the left hand under the tune.

## Acceptance criteria

- **ft_1_92.AC1** Each step lacks what it says, a note always stands before the first missing one, and the shipped tunes give rounds at every step and level (slice 1).
- **ft_1_92.AC2** Rounds come from learned tunes first, never from the piece in hand and never the same bars twice running where there are others (slice 1).
- **ft_1_92.AC3** The first step tells the way from the note before; after three wrong keys for one note an arrow tells the way from the last (slices 1 and 2).
- **ft_1_92.AC4** A round counts by its first keys as rule 5 says, and three in a row clear a step (slice 1).
- **ft_1_92.AC5** From the menu a student opens the trainer on the stand, hears the tune with its empty places lit, plays the missing notes, sees them written and the round counted, and hears the tune again (slice 2).
- **ft_1_92.AC6** The teacher switches the trainer off for a player, and it is gone from the stand and no character asks for it (slice 2).
