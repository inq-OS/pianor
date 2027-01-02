---
id: "ft_1_76"
title: "Major and minor: a known tune in the other colour"
scope: "A trainer of major and minor: four bars of a tune the student knows stand over the same bars on the same home note turned from major to minor, or from minor to major, with notes missing there, first one changed note with its sign given, at last a whole line for both hands; each right key writes its note; opened from the stand in plain musical symbols, and brought by a character as its own ailment (ft_1_73)"
effort: "medium"
status: "built: all thirteen steps played from the stand (src/core/mode, src/game/ModeScene.ts), with the count, the teacher's switch and Estonian; the fisherman asks for it on grey days (ft_1_73); left: the painted picture; verified on the virtual device only, nobody has listened"
completeness: 95
depends_on: ["core_19", "ft_1_72"]
---
# ft_1_76: Major and minor

Release R2. Index: [FEATURES.md](FEATURES.md). The turn is core_19's `mode` ([rule 3](core_19-variation-engine.md)), the frame of a round that of transposing ([ft_1_72](ft_1_72-transposing.md)). How children hear major and minor: [research-library.md](../knowledge/research-library.md) section 5.

One lowered note changes what a tune feels like. AX-0: the student hears it, finds that note on the staff and the keys, and comes to read a minor signature and the raised note before home. AX-1: each step asks for more than the one before for the same reward.

## Rules

1. **Both ways, neither the better one.** A tune is turned from major to minor or from minor to major, always on its own home note. On the stand each round draws its way; a character names the one it wants that day (ft_1_73 rule 9). The way is kept as the colour asked for, a number of core_19's `MODE_COLOURS`, so the other modes can come.
2. **A round** is four bars of a tune the student knows, as the piece has them and turned. The one stands above and sounds first; the other stands under it with empty places, which the student fills at their own pace; at the end it sounds whole. The lines stand note under note. Each line's key stands over its clef as a chord is named, `C` and `Cm`, in the player's letters, an old mode by its first letters (`C mix`, `D dor`).
3. **The steps** (`MODE_STEPS`), one new thing each: 1 `note`, one changed note is missing, its sign printed over the empty place; 2 `thirds`, every changed note; 3 `line`, all but the first note; 4 `ear`, no sign is printed; 5 `same`, one line alone stands and sounds, in either colour, and the student plays its thirds back by ear; 6 `sixth`, the sixth changes too, and from here the line has its own signature; 7 `seventh`, the seventh that leads home stays high in minor, with its sign; 8 `white`, the minor stands on A; 9 `hands`, both hands; 10 `page`, one line stands, both keys over its clef (`C → Cm`), and is played in the other colour; 11 `clock`, in time, after a bar counted in by the first key; then the old modes, each one note away from the plain mode it stands beside: 12 `lowSeventh`, major and Mixolydian (the seventh alone is low), 13 `highSixth`, minor and Dorian (the sixth alone is high). Each step names its two modes (`pair`), and a wish it has not is served by the nearer of the two. In steps 1 to 5 the third alone changes and both lines keep the major's signature, of one sharp or flat at most, the changed notes with their signs beside them; later signatures have four at most.
4. **Which tunes:** drawn as transposing draws them (ft_1_72 rule 4): learned ones first, never the piece in hand, never the same bars twice running. A tune that does not turn well is refused (core_19 rule 6).
5. **A wrong key** costs nothing and the round waits. It shows as the faint red head a wrong key always has; over the empty place stands the note's own sign when its letter was right, else one arrow toward the right key, short for a step and long for more.
6. **What counts:** every changed note right at the first key, and nine in ten of the others; three counted rounds in a row clear a step, a round not counted starts the row again and takes no step away.
7. **Where it is met:** a boxed trainer on the stand with a technical symbol (one note, plain and with a flat), and no character or story; a teacher can switch it off per player on the Learn help page (`modes` in the learning settings, absent reads as on). A character brings the same rounds as its own ailment, a grey day.

`AX-3 provisional:` the order of the steps, `MODE_RULES` (`firstTry` 0.9, `row` 3; in the Learn group of the System config page), the most sharps or flats of a round.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The steps, the rounds, the misses, the count and the choice of a tune in the core | small |
| 2 | (built) The screen from the stand, steps 1 to 9; the frame of two lines it shares with transposing | medium |
| 3 | (built) A character has a grey day and asks for it (ft_1_73 slice 3) | medium |
| 4 | (built) Steps 10 and 11, off the page and in time, with transposing's (ft_1_72 rule 3) | medium |
| 5 | (built) Steps 12 and 13, the first two old modes, on core_19's `mode` | medium |

- Of the approved pieces 108 serve steps 1 to 5, 115 step 6, 172 step 7, 314 step 8 and 185 step 9.
- TODO(painter, R2): the plain first shape on the stand (`twoColours` in `ui/pixel/standArt.ts`) painted.
- IDEA: Lydian and Phrygian as later steps (the turn makes both; no board has been read of them), and an old mode with both hands.
- IDEA: from the ergonomics review: two bars at a time where the staff gets small (steps 7 to 9), with transposing's step 9.
- IDEA: the seventh as a step of its own way: natural, harmonic and melodic minor, once pieces ask for them.

## Acceptance criteria

- **ft_1_76.AC1** A tune is turned to minor or to major on one home note by the same steps, whichever of the two its piece is written in (slice 1).
- **ft_1_76.AC2** Each step leaves out and tells what rule 3 says (slice 1).
- **ft_1_76.AC3** A wrong key is named by the note's own sign, or by the way and the distance to the right key (slice 1).
- **ft_1_76.AC4** A round counts by rule 6 (slice 1).
- **ft_1_76.AC5** Every open step gives rounds in both colours from the shipped pieces, by transposing's choice of a tune, each readable and playable to its end (slice 1).
- **ft_1_76.AC6** From the menu a student opens the trainer on the stand, plays the missing notes, hears the changed line whole and sees the round counted; a teacher can switch it off (slice 2).
- **ft_1_76.AC7** Off the page and in time a tune is played in the other colour from the one line, which then gets the other under it (slice 4).
- **ft_1_76.AC8** The last two steps turn a tune between major and Mixolydian and between minor and Dorian by the one note that tells them, each line under its own signature and named by its mode (slice 5).
