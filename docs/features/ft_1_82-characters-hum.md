---
id: "ft_1_82"
title: "Characters hum: each makes up its own music in the background"
scope: "The short figures a character plays into a place's quiet music are made anew each time from three things kept apart: its style (the lines of its own tunes), its nature (a few dials, from slow to quick and from few words to many) and the moment (alone, in company, later the weather and its mood); so each is known by ear, does not repeat itself, and hums the tunes it will ask the student to play"
effort: "large"
status: "built and heard in the game: the oak spirit and the fisherman make up their figures out of their own tunes wherever the quiet music plays; blind readers put them above the figures written by hand; left: the moment beyond alone or in company, the border guard, telling what was hummed, the dashboard, exchanges and trades; nobody has judged them by ear"
completeness: 17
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
6. **It fits the chord:** the scale is read from the tune's chords, this chord's notes first; a long note is the chord's and no other note of the chord lies a half step beside it; a note off the chord goes on by step, a short one from outside the scale only leans into its neighbour a half step away, the end rests on the root, the third or the fifth. What the readers marked as a mistake or a stammer is a rule in `wrong`.
7. **On strings that ring** (the harp) the chord's notes sound on over one low note, until a neighbour a half step away would rub against them; the notes between are let go.
8. **In a scene** the voices of those present (ft_1_41) ask for a figure when it is a character's turn (`humFrom`, `hum.ts`): a voice of `content/music/voices.json` names its tunes (`tunes`), the same as the character asks in. A character without tunes, the traveler, plays the figures written for it.
9. **What to play is all that is decided here:** never who plays, when, or what its job is. So any mix of characters works, and who leads may one day be the student's choice ([ft_1_83](ft_1_83-students-band.md)); `moment` is where that will be said, beside `alone`.

`AX-3 provisional:` every number in `FIGURE_RULES`, both characters' dials and calls ("My Bonnie" for the fisherman, "Greensleeves" for the oak spirit).

## How good they are

Read blind as notes by reviewer agents, two to an item: what the two characters play in the scenes, made up and written by hand, among spoiled copies (50 items, the last of five rounds):

| | Readings marked fine | Mean of 5 | Right character named (chance 1 in 3) |
|---|---|---|---|
| Made | 59 of 60 | 3.8 | 51 of 60 |
| By hand | 26 of 30 | 3.1 | 24 of 30 |
| Spoiled | 0 of 10 | 1.1 | |

- Every round gave rules to `wrong`: 86 of 108 fine in the first, 67 of 72 in the third, 50 of 56 in the fourth, where the fisherman was named only 9 times in 28; he now plays his tunes as they are more often (`wander` 0.2), and is named 27 times in 36.
- A third character was made for the first three rounds, to test a style far from the others: the border guard, from five jazz standards (ft_1_58). His figures were read as his 14 times in 24, the figures written by hand for him never.
- Over the twelve tunes no chord was left without a figure; one takes 1 to 3 ms, at most 25 on the cloud machine.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The figures: lines, dials, alone or in company, the call, ringing strings | medium |
| 2 | (built) Heard in the game: the voices of those present (ft_1_41) play these figures | simple |
| 3 | The moment: rain, hour and mood turn the dials; a character takes up the rhythm another has just played | medium |
| 4 | The border guard's jazz: his tunes as a voice (ft_1_70 slice 8), swing, notes that slide in from a half step below, the lengths of real solos | large |
| 5 | "What was that?": the character says which tune it hummed (ft_1_70 slice 6) | simple |
| 6 | The dials on the character dashboard, each change heard before it is saved (ergonomics review) | medium |
| 7 | The same nature in what a character asks in an exchange and plays when trading four bars (ft_1_81), and its own part in the student's band (ft_1_83) | medium |
| 8 | Many at once with a beat: how each musician of the student's band (ft_1_83) plays its part in its own way, on the backing tracks' engine | large |

- NEEDS-HUMAN: listen to the characters alone and together (clips in the project's files, `character-music/`) and say who is who, and whose dials are wrong.
- IDEA: a traveler alone in the rain with a guitar needs no rule of its own: a set of ballads, low `pace` and `firm`, and nobody else there.

## Acceptance criteria

- **ft_1_82.AC1** Every voice's lines are what its tunes give, cut after the long notes and counted from the home note in any key; its call is one of them.
- **ft_1_82.AC2** Over every chord of every tune of the quiet music a character has something to say that stays in its instrument, in the time given and in the scale (but for a short note that leans into its neighbour a half step away), and rests on the chord; where nothing fits it says nothing.
- **ft_1_82.AC3** One seed gives one figure; the same words do not come again within six, and the call comes more than any other line.
- **ft_1_82.AC4** Each dial moves what it names.
- **ft_1_82.AC5** Alone a character says more than in company.
- **ft_1_82.AC6** On ringing strings the chord's notes ring on over a low one, and none rings against a neighbour a half step away.
- **ft_1_82.AC8** In a scene a character with tunes plays figures made up from them and hardly ever the same one, in any company, by the rules of ft_1_41.AC6 and AC7; one without tunes plays what is written for it.
- **ft_1_82.AC7** [human] A listener tells the characters apart by ear.
