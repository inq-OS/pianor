---
id: "ft_1_96"
title: "A slow pace: a tune that runs away, held back"
scope: "A trainer of holding a slow pace: four bars of a tune the student knows begin slowly and run away, and the student reads and plays them at the pace of their first bar to the last note; Learn's Pulse clock judges, fixed at that pace, and each step takes one help away or adds one thing to hold, to an even slowing at the end; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "built: all six steps played from the stand (src/core/slow, src/game/SlowScene.ts), with the count, the teacher's switch and Estonian; the lamp technician who cannot sleep asks for it (ft_1_73); left: the painted picture; how far off a note may come is a guess until real playing is measured; verified on the virtual device only, nobody has listened"
completeness: 90
depends_on: ["ft_1_64", "ft_1_72", "ft_1_77"]
---
# ft_1_96: A slow pace

Release R2. Index: [FEATURES.md](FEATURES.md). The clock: Pulse ([ft_1_64](ft_1_64-learn-pulse.md)). The rounds are those of a steady beat ([ft_1_77](ft_1_77-steady-beat.md)) with a pace that is asked.

Playing slowly is harder than it looks: left alone the hands go back to the pace they like, and a slow tune becomes a quick one by its third bar. AX-0: a student who can hold a slow pace can practise anything slowly, and play a slow piece as one. AX-1: each step asks for more than the one before for the same reward.

## Rules

1. **Beside a steady beat, not in place of it.** There the student chooses the pace and keeps it even; here the pace is given, slower than a hand goes by itself, and it has to be held. Nothing is written to a piece's record.
2. **A round** is four bars of a tune the student knows, all of them on the staff. The tune first sounds: its first bar at the slow pace, then faster with every beat to more than twice that. Then the wave on the beat lane goes over the first bar at the slow pace until the student begins, in every step. The student plays it at the pace of its first bar; from the first right key nothing else sounds. At the end the tune sounds whole at the slow pace.
3. **The steps** (`SLOW_STEPS`): 1 `beats`, a key on every beat or every other, at 60 beats a minute, the wave on the beat lane keeping the pace; 2 `waits`, longer notes and rests to wait through, with the wave; 3 `alone`, no wave, only the student's own count, now also two keys to a beat; 4 `slower`, 48 beats a minute; 5 `hands`, both hands at 60; 6 `settle`, the last two bars slow down evenly to half the pace, marked *rit.*, and are heard so first. No step is slower than 48: children of five could not wait longer than 1.5 s ([research-library.md](../knowledge/research-library.md) section 2, Bobin-Bègue and others). A tune that is written hardly faster than the step's pace is left out, and so are the tunes a steady beat leaves out and those in 6/8.
4. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4).
5. **What is measured:** each note against the one before it at the pace asked, in shares of a beat, from the first note on. A long note may come later than the step's band, for a pace a little slower adds up over it, and no note much earlier. Its dot on the beat lane shows it in its place, early or late, and at the end the notes off their place have that colour on the staff. A round counts when it is played to its end with no stop and no more notes off than the step lets off; the round as a whole is looked at too: neither half of it may go more than about a sixth faster than asked, nor the second so much faster than the first, and for `settle` the last two bars, and most of their notes, must slow down by at least half of what is asked against the student's own pace before them; the notes of the part that was lost are shown early.
6. **The count:** three counted rounds in a row clear a step; a round not counted starts the row again and takes no step away. The round log keeps each round (core_24 rule 6).
7. **Where it is met:** a boxed trainer on the stand with a technical symbol (a hanging weight that swings over two notes far apart), and no character or story; a teacher can switch it off per player on the Learn help page (`slow` in the learning settings, absent reads as on).

`AX-3 provisional:` the order of the steps, their paces, `band` and `off`, how fast the tune runs away (`RUN`) and the limits of `src/core/slow/judge.ts`, how far it settles (`SETTLED`, its square falling evenly, as in the study of Friberg and Sundberg 1999), `SLOW_RULES.row` (3; in the Learn group of the System config page).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The steps, the rounds, the running tune, the measuring and the choice of a tune in the core | small |
| 2 | (built) The screen from the stand: the beat lane, the count, the teacher's switch, Estonian | small |
| 3 | (built) A character asks for it (ft_1_73) | small |

- TODO(painter, R2): the plain first shape on the stand (`slowSwing` in `ui/pixel/standArt.ts`) painted.
- NEEDS-HUMAN: play steps 1, 4 and 6 on the EZ-220 and say whether the bands are fair.

## Acceptance criteria

- **ft_1_96.AC1** (built, `src/core/slow/slow.test.ts`, `tests/content/slow.test.ts`) Each step takes the tunes of its rhythm and hands, none about as slow as it asks, learned ones first, and the shipped tunes give rounds at every step and level (slice 1).
- **ft_1_96.AC2** (built, `src/core/slow/slow.test.ts`) The tune begins at the slow pace and runs away; the last step's sounds with its even slowing (slice 1).
- **ft_1_96.AC3** (built, `src/core/slow/slow.test.ts`, `tests/e2e/slow.spec.ts`) Held at its pace, or a little to either side of it, a round counts; played evenly but faster, running away, with a stop, or at the last step with no slowing it does not, and its notes are told as early (slices 1 and 2).
- **ft_1_96.AC4** (built, `src/core/slow/slow.test.ts`) Three counted rounds in a row clear a step, and what is kept is read back (slice 1).
- **ft_1_96.AC5** (built, `tests/e2e/slow.spec.ts`) From the menu a student opens the trainer on the stand, hears the tune run away, sees its slow pace on the beat lane, plays it slowly, sees each note in its place and the round counted, and hears it slow (slice 2).
- **ft_1_96.AC6** (built, `src/game/teacher/learnHelpForm.test.ts`, `src/game/room/standChoices.test.ts`, `tests/e2e/ailments.spec.ts`) The teacher switches the trainer off for a player, and it is gone from the stand and no character asks for it (slice 2).
