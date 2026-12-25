---
id: "ft_1_77"
title: "A steady beat: a swaying tune played evenly"
scope: "A trainer of the steady pulse: four bars of a tune the student knows sound with a pace that swells and sinks from beat to beat, and the student reads and plays them evenly at a pace of their own; Learn's Pulse clock judges, and each step adds one thing to keep even, from a key on every beat to both hands within a narrow band; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "built: all eight steps played from the stand (src/core/steady, src/game/SteadyScene.ts), with the count, the teacher's switch and Estonian; the seasick traveler asks for it (ft_1_73); left: the painted picture; how far off a note may come is a guess until real playing is measured; verified on the virtual device only, nobody has listened"
completeness: 90
depends_on: ["ft_1_64", "ft_1_72"]
---
# ft_1_77: A steady beat

Release R2. Index: [FEATURES.md](FEATURES.md). The clock and what it measures: Pulse ([ft_1_64](ft_1_64-learn-pulse.md) rules 4 and 5). The frame of a round is that of transposing and endings ([ft_1_72](ft_1_72-transposing.md), [ft_1_75](ft_1_75-endings.md)).

A tune that sways like a boat has every note right and is hardly a tune. AX-0: the student hears that, and carries the tune from the staff on a beat of their own. AX-1: each step asks for more than the one before for the same reward.

## Rules

1. **Beside Learn's Pulse, not in place of it.** Pulse takes the one piece in hand through its whole plan, bar by bar, for that piece's medals. This is a boxed exercise on tunes already known: a new four bars each round, the steps sorted by rhythm and not by place in a piece, and nothing of it is written to a piece's record. The judge is the same one (`pulseRun`); only how far off a step lets a note be is this trainer's own.
2. **A round** is four bars of a tune the student knows, all of them on the staff. The tune first sounds swaying, its beats now half as fast again and now half as slow. The first right key ends that and begins the student's own playing, at any pace; from there nothing else sounds. At the end the tune sounds whole and even, at the pace the student played it.
3. **The steps** (`STEADY_STEPS`), one new thing each: 1 `beats`, a key on every beat or every other; 2 `waits`, longer notes and rests to count through; 3 `halves`, two keys to a beat; 4 `even`, any of these rhythms, within Pulse's own bronze band; 5 `hands`, both hands; 6 `close`, both hands within the silver band; 7 `threes`, the melody of a tune whose beat has three parts (6/8), still in the silver band: two equal notes where a long and a short one stand are only a sixth of a beat out; 8 `rows`, both hands of such a tune. Every step lets a few notes off: one late note puts the next one off as well, so with none let off one hesitation would lose the round, and a step could be passed by luck only. The tunes in 6/8 are harder than those of step 5, so they come last. A tune with finer notes than half a beat (a third, in 6/8), a triplet, a fermata, a grace note or an ornament is left out, and so is one in 6/8 with no key inside a beat, which would be step 1 again.
4. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4): learned ones first, never the piece in hand, never the same bars twice running.
5. **What is measured:** the clock finds the student's own pace in the first bar and follows it. On the beat lane, always over the staff here, each note's dot then shows it in its place, or early or late with an arrow, as in Pulse; at the end the notes off their beat have that colour on the staff too. A note played after a wrong key is off its beat too. A round counts when it is played to its end with no stop, its pace hardly changed from start to end (ft_1_64 rule 8), and no more notes off than the step lets off. Where only the pace changed, the notes of the second half show which way. A tick at its end is for such a round only.
6. **The count:** three counted rounds in a row clear a step; a round not counted starts the row again and takes no step away. The round log ([core_24](core_24-real-play.md) rule 6) keeps each round's notes on their beat and how far they spread around it.
7. **Where it is met:** a boxed trainer on the stand with a technical symbol (notes at even distances over a row of dots), and no character or story; a teacher can switch it off per player on the Learn help page (`steady` in the learning settings, absent reads as on). A character brings the same rounds as its own ailment, seasickness first ([ft_1_73](ft_1_73-ailments-and-moods.md) rule 4).

`AX-3 provisional:` the order of the steps, each step's `band` and `off` (a guess until rounds of real playing are read), `STEADY_RULES.row` (3; in the Learn group of the System config page), how deep the tune sways (`SWAY`).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The steps, the rounds, the swaying tune, the measuring and the choice of a tune in the core | small |
| 2 | (built) The screen from the stand: the beat lane, the count, the teacher's switch, Estonian; an ergonomics review | medium |
| 3 | (built) The traveler is seasick and asks for it (ft_1_73 slice 5) | small |
| 4 | (built) A tune in 6/8, first its melody and then both hands | small |

- TODO(R2): `band` and `off` of each step set from the spread of real rounds once the round log holds some (core_24 rule 6).
- TODO(painter, R2): the plain first shape on the stand (`evenBeats` in `ui/pixel/standArt.ts`) painted.
- IDEA: from the ergonomics review: a round that did not count empties the row at once and without a word; fade the ticks out as the notes off their beat pulse (all trainers on known tunes).
- IDEA: a last step off the page or with the wave of the beat lane gone, so the beat is only in the hands.

## Acceptance criteria

- **ft_1_77.AC1** Each step takes only tunes of its rhythm and hands, learned ones first, never the same bars twice running (slice 1).
- **ft_1_77.AC2** The tune that sounds first has the same notes as the one on the staff and beats of plainly unequal length (slice 1).
- **ft_1_77.AC3** An even round counts at any pace; one played as it first sounded, with a stop, or running away does not, at any step; a note off its beat is told as early or late, and let off only where the step says so (slice 1).
- **ft_1_77.AC4** Three counted rounds in a row clear a step, and a round not counted takes no step away (slice 1).
- **ft_1_77.AC5** From the menu a student opens the trainer on the stand, hears the tune sway, plays it evenly, sees each note on the beat lane and the round counted, and hears it even at their own pace (slice 2).
- **ft_1_77.AC6** The teacher switches the trainer off for a player, and it is gone from the stand and no character asks for it (slice 2).
- **ft_1_77.AC7** A tune in 6/8 sways and is judged by its own beats, two to a bar: played evenly it counts, two equal notes in place of a long and a short one do not; first its melody, then both hands (slice 4).
