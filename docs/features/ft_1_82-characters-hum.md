---
id: "ft_1_82"
title: "Characters hum: each makes up its own music in the background"
scope: "The short figures a character plays into a place's quiet music are made anew each time from three things kept apart: its style (the lines of its own tunes), its nature (a few dials, from slow to quick and from few words to many) and the moment (alone, in company, later the weather and its mood); so each is known by ear, does not repeat itself, and hums the tunes it will ask the student to play"
effort: "large"
status: "built: the figures, for the oak spirit and the fisherman, over every chord of the quiet music; blind readers put them level with figures written by hand and know who plays more often; not heard in the game yet: the scene still plays the figures written by hand; nobody has judged them by ear"
completeness: 11
depends_on: ["ft_1_41", "ft_1_70"]
---
# ft_1_82: Characters hum

Release R2. Index: [FEATURES.md](FEATURES.md). Who plays when, on what instrument and how it sounds is [ft_1_41](ft_1_41-quiet-music.md); the tunes and the voice packs are [ft_1_70](ft_1_70-character-voices.md)'s. This file says which notes.

A place's music tells who is there. AX-0: what a character hums is a line of a tune it teaches or asks in, so the student has the sound in the ear before the notes are on the staff. AX-2: the island sounds alive, and never the same twice.

## Rules

1. **A figure is one remark:** three to eleven notes over the chord sounding now, a few seconds long, free in time (the music has no beat), then quiet. `makeFigure` (`src/core/voices/figure.ts`) answers with notes in seconds, or with nothing where nothing of the character's fits.
2. **Its style is its tunes' own lines.** `npm run voices:build` cuts each tune of the character's tunebook after its long notes and writes the lines, counted from the home note, to `content/voices/<id>/sayings.json` (`sayings.ts`). A figure is such a line laid over the chord (**whole**), its beginning (**head**), its beginning again a step away (**twice**), or its rhythm with new notes that move as the character's tunes do (**new**, by the exact chain of core_21).
3. **Its nature is five dials** from 0 to 1 and a call, set by hand in `content/voices/<id>/manner.json` (`manner.ts`): `pace`, `talk` (how many notes), `firm` (loudness), `high` (where in its instrument), `wander` (its tunes as they are, to making up its own). Style and nature are apart: the same songs played by a shy character are the same songs, slower and shorter.
4. **The moment turns the dials.** Alone, a character says more than in company. Weather, hour and mood (ft_1_73) turn the same dials when they come, so there is no second set of figures for a sad day.
5. **One line is its call,** tried first about three times in ten. A character is known by what comes back, so endless new music would make it nobody's; and a short, plain line is remembered best. The same notes in the same lengths do not come again within six figures, whichever line they are of.
6. **It fits the chord:** the scale is read from the tune's chords, this chord's notes first; a long note is the chord's, a note off it goes on by step, a short one from outside the scale only leans into its neighbour a half step away, the end rests on the root, the third or the fifth. What the readers marked as a mistake or a stammer is a rule in `wrong`.
7. **On strings that ring** (the harp) the chord's notes sound on over one low note, until a neighbour a half step away would rub against them; the notes between are let go.
8. **The figures written by hand stay** (ft_1_41) as what is played for a character without tunes.

`AX-3 provisional:` every number in `FIGURE_RULES`, both characters' dials and calls ("My Bonnie" for the fisherman, "Greensleeves" for the oak spirit).

## How good they are

Read blind as notes by reviewer agents, two to an item, in the last of three rounds (60 items: made figures, figures written by hand, and spoiled copies):

| | Marked fine | Mean of 5 | Right character named (chance 1 in 3) |
|---|---|---|---|
| Made | 67 of 72 | 3.6 | 52 of 72 |
| By hand | 34 of 36 | 3.3 | 13 of 36 |
| Spoiled | 1 of 12 | 1.6 | |

- The first round, before the rules of `wrong`: made 86 of 108 fine and 2 refused, by hand 33 of 36. The second showed that the harp's notes blurred when all of them rang.
- A third character was made for these rounds only, to test a style far from the others: the border guard, from five jazz standards (ft_1_58). His figures were read as his 14 times in 24, the figures written by hand for him never.
- Over the twelve tunes no chord was left without a figure; one takes 1 to 3 ms, at most 25 on the cloud machine.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The figures: lines, dials, alone or in company, the call, ringing strings | medium |
| 2 | Heard in the game: the voices of those present (ft_1_41) play these figures | simple |
| 3 | The moment: rain, hour and mood turn the dials; a character takes up the rhythm another has just played | medium |
| 4 | The border guard's jazz: his tunes as a voice (ft_1_70 slice 8), swing, notes that slide in from a half step below, the lengths of real solos | large |
| 5 | "What was that?": the character says which tune it hummed (ft_1_70 slice 6) | simple |
| 6 | The dials on the character dashboard, each change heard before it is saved (ergonomics review) | medium |
| 7 | The same nature in what a character asks in an exchange and plays when trading four bars (ft_1_81) | medium |
| 8 | Many at once: a fair on the plaza as a band with a beat, on the backing tracks' engine | large |

- TODO(R2): slice 2, once the voices of those present (ft_1_41) are in the game: `makeFigure` in the place of the figures written by hand, with who is present, the seconds left in the chord and what was said before.
- NEEDS-HUMAN: listen to the characters alone and together (clips in the project's files, `character-music/`) and say who is who, and whose dials are wrong.
- IDEA: a traveler alone in the rain with a guitar needs no rule of its own: a set of ballads, low `pace` and `firm`, and nobody else there.

## Acceptance criteria

- **ft_1_82.AC1** Every voice's lines are what its tunes give, cut after the long notes and counted from the home note in any key; its call is one of them.
- **ft_1_82.AC2** Over every chord of every tune of the quiet music a character has something to say that stays in its instrument, in the time given and in the scale (but for a short note that leans into its neighbour a half step away), and rests on the chord; where nothing fits it says nothing.
- **ft_1_82.AC3** One seed gives one figure; the same words do not come again within six, and the call comes more than any other line.
- **ft_1_82.AC4** Each dial moves what it names.
- **ft_1_82.AC5** Alone a character says more than in company.
- **ft_1_82.AC6** On ringing strings the chord's notes ring on over a low one, and none rings against a neighbour a half step away.
- **ft_1_82.AC7** [human] A listener tells the characters apart by ear.
