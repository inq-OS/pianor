---
id: "ft_1_50"
title: "The difficulty ladder: pieces made to a character's level"
scope: "Each character level is a rung with its own difficulty band, new skill and bar limits; pieces are checked against it, generated to it and built up to it bar by bar"
effort: "large"
status: "in progress: the ladder file, the fit check, the lint line and generating to rungs 1 to 4 are built"
completeness: 50
depends_on: ["core_08", "ft_0_12", "ft_1_21"]
---
# ft_1_50: The difficulty ladder

A character's level must be a clear step above the one below ([d331](../decisions/game.md#d331)). The estimator ([core_08](core_08-difficulty-estimator.md)) is the ruler; this feature says what each level must measure and makes pieces to it. Index: [FEATURES.md](FEATURES.md).

AX-0 and AX-1: a higher level asks more reading and more of the hands, never only more length or speed. The student sees no number (core_08 rule 9).

## Rules

1. **Rungs.** `content/challenge/ladder.json` holds the rungs (`src/core/piece/ladder.ts`). A band is in estimator score, with its d138 steps; the gaps between bands belong to no rung, so two neighbouring levels never nearly meet. `AX-3 provisional:` every number and skill in the table.

| Rung | Score | d138 steps | New at this rung (earlier ones may stay) |
|---|---|---|---|
| 1 | under 2.8 | 1 to 2 | one hand in one position; whole, half and quarter notes; steps |
| 2 | 4.5 to 6 | 4 | skips, eighth pairs, rests; hands may take turns |
| 3 | 8 to 10 | 6 | both hands at once, one of them holding |
| 4 | 12.5 to 15 | 8 | a moving pattern under the tune; a position shift or an accidental |
| 5 | 18 to 24 | 10 and just past it | independent hands, and two of: dotted rhythm, a key signature, a range past an octave |

2. **A total is not enough.** A piece fits a rung when its score is in the band, it has the rung's new skill (read from `BarFeatures` and `PieceFeatures`), nothing from a higher rung, no bar scores above the band's top, and at least half its played bars score half the band's floor or more. So length or one spiky bar cannot lift a piece.
3. **Characters.** A character names its first rung (default 1); its level L is rung first + L - 1, so a later character starts higher on the same ladder. A tug level measures the passage it plays (`difficultyOfPassage`, ft_1_21.AC20); the song levels measure the whole song. Rungs past 5 are added in the same table.
4. **The check.** A pure `fitsRung(difficulty, rung)` in core says fits, below or above, and why by dimension and bar. `piece:lint` prints each piece's rung or "between rungs". A content test holds every character: an approved phrase fits its level's rung; a draft only warns.
5. **Making pieces.** `piece:generate --rung N` generates candidates over seeds, keeps those that fit, drops near copies, and shows them on the pick board with their rung, score and bar heat (d262, d286). A generator that cannot reach a band says which dimension is short. The agent composing prompt (au07) takes the same rung line and the lint loop holds it. A person approves as always.
6. **Climbing to it.** Learning a piece (ft_1_32 slice 5) sizes its steps from a score budget, so hard bars come alone and easy bars in pairs; a measured weak bar (core_08 rule 10) comes back first.
7. **Keeping the ruler honest.** The weights are first guesses. Practice logs recalibrate them (core_08 rule 11) and a person playing two neighbouring rungs says whether the step is felt. CIPI's model starts at works above these rungs, so it takes no part in them.

## Where today's pieces fall

Estimator scores of the character phrases and some others:

| Piece | Used as | Score | Falls |
|---|---|---|---|
| `fisherman-1` | fisherman level 1 | 2.36 | rung 1 |
| `fisherman-3` | fisherman level 2 | 6.97 | between 2 and 3 |
| `both-hands` | Puuvaim level 1 | 9.5 | rung 3 |
| `puuvaim-3` | Puuvaim level 2 | 5.34 | rung 2 |
| `au-clair-de-la-lune`, `pebble-hop` | | 1.35, 2.55 | rung 1 |
| `twinkle-twinkle` | | 4.21 | between 1 and 2 |
| `mist-waltz` | | 4.75 | rung 2 |
| `echo-giant` | | 8.12 | rung 3 |
| `evening-chords` | | 13.19 | rung 4 |

Puuvaim's level 2 measures easier than level 1. The confirmed numbers (1 and 2) disagree with the estimator (steps 6 and 5): either the estimator overrates a second hand or the order is wrong.

## What generated pieces measure

A sweep of every generator over the levels, hands, 4, 8 and 16 bars and 20 seeds gave 2516 drafts. None scores above 10.6, so no generator reaches rungs 4 or 5, and only 62 reach rung 3. Curriculum levels 1 to 3 have the same median score (about 2.5 to 2.9). The CIPI model puts 99 per cent of them at its floor.

Right-hand drafts of levels 5 and 6 (320 each row) with a plain left hand added to the chart, as a measuring trial and not as music:

| Left hand per 4/4 bar | Middle 80 per cent of scores |
|---|---|
| none | 2.7 to 5.9 |
| one held note | 9.0 to 12.3 |
| two half notes | 11.8 to 15.3 |
| four quarters (broken chord) | 12.6 to 16.1 |
| eight eighths | 18.2 to 21.4 |

So the left hand is the knob that moves a draft up the ladder; playing 1.3 times faster moves it by about 1 or less. A held note alone adding about 6 points looks too much (the weight of hands together), which may also be why `both-hands` measures above `puuvaim-3`. Slice 3 needs a two-hand generator with this knob, and the weight is checked by playing before the bands are fixed: today the rung 3 band holds few of the held-note drafts.

## Acceptance criteria

- **ft_1_50.AC1** The ladder file loads and is refused when two bands touch or do not rise.
- **ft_1_50.AC2** `fitsRung` refuses, with the reason: a score outside the band, a missing new skill, a higher rung's skill, a bar over the top, and too few bars near the floor.
- **ft_1_50.AC3** `piece:lint` prints each piece's rung or between which two it falls.
- **ft_1_50.AC4** A character's approved phrase that does not fit its level's rung fails the content test; a draft warns.
- **ft_1_50.AC5** `piece:generate --rung N` gives only drafts that fit rung N, the same for the same seed, or says which dimension it cannot reach.
- **ft_1_50.AC6** Learning steps never exceed the score budget unless a single bar does.
- **ft_1_50.AC7** [human] Playing neighbouring rungs on the keyboard, each step up is clearly felt and none is a wall.

## Slices

1. Built: the ladder file, `fitsRung`, the lint line (AC1 to AC3).
2. The character test and new or reordered phrases for both characters (AC4).
3. Generating to a rung (AC5): built for rungs 1 to 4 (`tools/generate/rung.ts`, left hands in `accompany.ts`); the pick board's rung and heat are open.
4. Learning steps by budget (AC6).

## TODO

- TODO(builder, R3): slices 2 and 4; the pick board showing rung, score and bar heat (rule 5); the au07 prompt's rung line.
- TODO(builder, R3): rung 5 cannot be generated: no left hand moves independently and the generators write no key signature; it needs both.
- TODO(architect, R3): AX-3 provisional: the skills are read strictly, so most hand-written pieces fit no rung (a key signature or a position shift refuses `puuvaim-3` at rung 2); check which refusals a player agrees with.
- NEEDS-HUMAN: accept the bands; accepting them rewrites d138's line that the first phrases are steps 1 to 3.
- NEEDS-HUMAN: say which Puuvaim phrase is truly the easier one, `both-hands` or `puuvaim-3`.
