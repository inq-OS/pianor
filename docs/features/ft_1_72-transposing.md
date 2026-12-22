---
id: "ft_1_72"
title: "Transposing: a known tune moved to another key"
scope: "A trainer of transposing: four bars of a tune the student knows lie partly outside the keys it may use now, and the student plays them where the whole tune fits; each right key writes its note on the moved line, so what is played always stands at its place on the staff; eleven steps from one missing note to a tune played straight off the page in time; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "slices 1 and 2 built: steps 1 to 5 played from the stand (src/core/transpose, src/game/TransposeScene.ts), with the band of the keys within reach, the marks of a miss, the count, the teacher's switch and Estonian; steps 6 to 11 and the first character's request open; verified on the virtual device only"
completeness: 50
depends_on: ["core_19", "core_18"]
---
# ft_1_72: Transposing

Release R2. Index: [FEATURES.md](FEATURES.md). Built on core_19's move to another home ([rule 8](core_19-variation-engine.md)). What research says about moving a tune: [research-library.md](../knowledge/research-library.md) section 5.

Some keys of a tune are out of reach, and the student moves the tune to where all of it fits. AX-0: the student reads a tune, hears that it is its steps and not its keys, and plays it in keys no piece has asked of them. AX-1: every step asks more moved notes than the one before for the same reward.

## Rules

1. **Read what you play.** Until step 10 a key the student plays is always the note written at its place: a right key writes its note on the moved line. The student is never shown one note and asked for another, which would undo note reading. Steps 10 and 11 ask exactly that, as an accompanist does, and come only after every other step.
2. **A round** is four bars of a tune the student knows, with a melody of single notes. The staff has two lines: the bars as the piece writes them, and under them the same bars at another home (core_19 rule 8), each interval kept. A band over both lines shows the keys within reach: the moved tune lies inside it, and some of the written one always lies outside, so the reason is seen without words. The student plays the notes that are missing on the lower line at their own pace; the written line sounds once at the start, until a key is struck, and again when asked or when no key comes for a while, and at the end the moved line sounds whole. Over the moved line's clef stands how far the tune went, as musicians name it (`movedBy`): an arrow and the interval's number.
3. **The steps** (`TRANSPOSE_STEPS`), one new thing each: 1, one note is missing, white keys to white keys under the same hand shape; 2, one whole bar; 3, all but the first note; 4, a key with one sharp or flat, its signature drawn; 5, the same with no signature, so the ear finds the black key; 6, nothing stands, and the student finds a first key that brings the whole tune within reach (several do); 7, a tune wider than five fingers; 8, two or three sharps or flats; 9, both hands; 10, no moved line: the written line is read and the moved one played; 11, the same in time. Beginners carry a tune over only where the hands do the same thing again, so the hand shape stays through step 3 and the new black key waits until then.
4. **Which tunes:** those the student has learned; with too few, the shipped tunes at or below their level. Never the piece in hand: playing it in a second key while the first is being learned would blur both. With fewer than `tunes` learned ones that serve the step, tunes at or below the level come in, then harder ones; never the same bars twice running unless no others serve.
5. **A wrong key** costs nothing and the round waits. The key shows as the faint red head a wrong key always has, with a symbol of what the move missed (`moveMiss`): the right letter without its sharp or flat (the note's own sign), the old place (the tune was read and not moved: a note and the arrow the tune was moved), the wrong way, too far, or too near (the key before struck again is too near). The last three show as one arrow from the key played toward the right one, short for a step and long for more.
6. **What counts:** a round counts when at least `firstTry` of the notes asked were right at the first key, so a round of one missing note allows none. `row` counted rounds in a row clear a step; a round not counted starts the row again and takes no step away. Any step can be opened at any time, from the strip; its own row starts then.
7. **Where it is met:** a boxed trainer opened from the stand, in plain musical symbols and words: no character, no ailment, no story. A character in an open scene brings the same rounds as its own ailment, with its own name, picture and reason ([ft_1_73](ft_1_73-ailments-and-moods.md) rule 4). It is not a side quest of Learn (rule 4) and not a turn of the exchange (ft_1_21), which is too short for a tune. A teacher can switch it off per player, on the Learn help page (`transpose` in the learning settings, absent reads as on).

`AX-3 provisional:` the order of the steps, `TRANSPOSE_RULES` (`firstTry` 0.9, `row` 3, `tunes` 3; in the Learn group of the System config page), `ROUND_BARS` (four), the fewest and most melody notes of a round (6 and 32) and its fewest different keys (three), and the room within reach where the student finds the start (two semitones).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The steps, the rounds, the reach, the page and the misses in the core (built) | medium |
| 2 | The screen: steps 1 to 5 from the stand, the band, the miss symbols, the count, the teacher's switch, Estonian; an ergonomics review and tester runs (built) | medium |
| 3 | Steps 6 to 9: the start found by the student, wide tunes, both hands; the mark of a move that keeps the letter (a semitone up is not a 1) | small |
| 4 | The oak spirit asks for it on the knoll with its broken branch (ft_1_73), and the moved line sounds from it at the end | medium |
| 5 | Steps 10 and 11: off the page, then on the clock | medium |

- In the 52 shipped pieces that hold a tune for it, steps 1 to 3 find a round in 28, step 4 in 27, step 5 in 26, step 6 in 36, step 9 in 37 and the others in all.
- TODO(painter, R2): the plain first shapes painted: the picture on the stand (`movedNote` in `ui/pixel/standArt.ts`), how far the tune went and the marks of a miss (`ui/sharp/transposeShapes.ts`).
- IDEA: the border guard's saxophone sounds in another key than it reads, the same need for a grown-up reason; after he is built.
- IDEA: the reach changes from day to day, so the same tune comes back in another key.

## Acceptance criteria

- **ft_1_72.AC1** A round moves the tune with every interval kept, up or down; the first steps go from white keys to white keys under one hand shape, and a tune that cannot, or that has a black key of its own, waits for a later step (slice 1).
- **ft_1_72.AC2** The new key has as many sharps or flats as the step names and the tune meets one; its signature is drawn, or left out where the ear is to find the one black key (slice 1).
- **ft_1_72.AC3** The keys within reach hold all of the moved tune and never all of the written one; where the student finds the start, more than one fits (slice 1).
- **ft_1_72.AC4** A round asks one note, one bar, all but the first note, or every note, as its step says, never one that is only held on by a tie; with both hands the left moves along and only the melody is held within reach (slice 1).
- **ft_1_72.AC5** Both lines stand on one page of eight bars; the same tunes, step and seed give the same round, and no round where no tune serves the step (slice 1).
- **ft_1_72.AC6** A wrong key is named by what the move missed, and a round counts by the share of asked notes right at the first key (slice 1).
- **ft_1_72.AC7** From the menu a student opens the trainer on the stand, plays a round of step 1 to its end, and sees it counted (slice 2).
- **ft_1_72.AC8** A right key writes its note at its own place on the moved line; a wrong one writes nothing there and shows its symbol (slice 2).
- **ft_1_72.AC9** Any key that brings the whole tune within reach is taken as the start, and the line is judged from there (slice 3).
- **ft_1_72.AC10** The transposing trainer stands among the stand's exercises unless the teacher switched it off for the player (slice 2).
