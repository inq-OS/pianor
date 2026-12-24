---
id: "ft_1_82"
title: "Characters hum: each makes up its own music in the background"
scope: "What a character plays into a place's quiet music, phrase after phrase without a gap, is made anew each time from three things kept apart: its style (the lines of its own tunes), its nature (a few dials, from slow to quick and from few words to many) and the moment (alone, in company, later the weather and its mood); so each is known by ear, does not repeat itself, and hums the tunes it will ask the student to play"
effort: "large"
status: "built and heard in the game: the oak spirit, the fisherman and the traveler play on through their own tunes, line after line, wherever the quiet music plays; they answer each other, join each other with a second voice, hum the tunes the student has learned, tell which tune they hummed when pressed, and night and storm change how each plays; what they ask, teach and tug with is played by the same nature; blind readers find most of it natural and tell them apart; the admin turns a character's dials by ear; left: mood, the border guard, the bars traded and the band; nobody has judged them by ear yet"
completeness: 46
depends_on: ["ft_1_41", "ft_1_70"]
---
# ft_1_82: Characters hum

Release R2. Index: [FEATURES.md](FEATURES.md). Who plays when, on what instrument and how it sounds is [ft_1_41](ft_1_41-quiet-music.md); the tunes and the voice packs are [ft_1_70](ft_1_70-character-voices.md)'s. This file says which notes.

A place's music tells who is there. AX-0: what a character hums is a line of a tune it teaches or asks in, so the student has the sound in the ear before the notes are on the staff. AX-2: the island sounds alive, and never the same twice.

## Rules

1. **A figure is one phrase, and the next follows after a breath,** as from one person who plays a piece through, never a bar and then a gap. It is four to eleven notes over the chord sounding now, free in time (the music has no beat). It fills the time it is given: played a little slower or quicker than the character's nature, its last note held on toward the next phrase. `makeFigure` (`src/core/voices/figure.ts`) answers with notes in seconds, or with nothing where nothing of the character's fits.
2. **Its style is its tunes' own lines.** `npm run voices:build` cuts each tune of the character's tunebook after its long notes, none of them lost, and writes the lines, counted from the home note, to `content/voices/<id>/sayings.json` (`sayings.ts`). A figure is such a line laid over the chord (**whole**), its beginning (**head**), its beginning again a step away (**twice**), or its rhythm with new notes that move as the character's tunes do (**new**, by the exact chain of core_21). **It plays on through a tune:** after a line comes the tune's next one, or the one after where that does not fit the chord, begun near the note the last one ended on; after `FIGURE_RULES.verse` lines at most, or at the tune's end, another tune begins at its beginning.
3. **Its nature is five dials** from 0 to 1 and a call, set by hand in `content/voices/<id>/manner.json` (`manner.ts`): `pace`, `talk` (how much it says of what there is time for), `firm` (loudness), `high` (where in its instrument), `wander` (its tunes as they are, to making up its own). The admin's character dashboard ([ft_1_50](ft_1_50-character-dashboard.md)) turns them for every player: How it plays opens the five, a track each with a mark where the character's own is. **Each change is heard before it is saved**, the character alone for three phrases over the same chords with the same luck (`audition.ts`), and where a small step changes no note in them the page says so; it is heard again beside the way it is saved; only what differs from its own is kept, and scenes play by it from the next phrase. Any voice of `content/music/voices.json` with tunes has the page. Style and nature are apart: the same songs played by a shy character are the same songs, slower and shorter.
4. **The moment turns the dials.** Alone, a character says more than in company. Dawn, dusk, night and a storm turn the dials by what the character feels (`feels` in its `manner.json`, `mannerNow`), each in its own way: the fisherman hums softly at night and sings against a storm, the oak spirit wakes at night and groans low in a storm, the traveler keeps small in shelter. The rain (ft_Y_14) and mood (ft_1_73) turn the same dials when they come, so there is no second set of figures for a sad day.
   **They listen to each other:** when one takes over from another, about every other time it answers the phrase just played: the same rhythm, with the same shape or that turned upside down, in notes that move as its own tunes do. An answer is not answered, and its own tune goes on after it.
5. **One tune is its call:** about three times in ten a new tune begins with the call's first line. A character is known by what comes back, so endless new music would make it nobody's; and a short, plain line is remembered best. The same notes in the same lengths do not come again within six figures, whichever line they are of.
6. **It fits the chord:** the scale is read from the tune's chords, this chord's notes first; a long note is the chord's and no other note of the chord lies a half step beside it; a note off the chord goes on by step, a short one from outside the scale only leans into its neighbour a half step away, the end rests on the root, the third or the fifth. What the readers marked as a mistake or a stammer is a rule in `wrong`.
7. **On strings that ring** (the harp) the chord's notes sound on over one low note, until a neighbour a half step away would rub against them; the notes between are let go. The tune keeps out of the lowest notes, and where it waits the chord is picked softly under it, so the strings never stop.
8. **In a scene** the voices of those present (ft_1_41) ask for a figure when it is a character's turn (`humFrom`, `hum.ts`): a voice of `content/music/voices.json` names its tunes (`tunes`), the same as the character asks in. A character who asks nothing may have tunes only to play: the traveler's twenty old ballads are lines and dials with no voice pack, so they change nothing in what the others ask; the five newcomers ([band-cast.md](../architect/band-cast.md), read blind there) are made the same way. One without tunes plays the figures written for it.
9. **What to play is all that is decided here:** never who plays, when, or what its job is. So any mix of characters works, and who leads may one day be the student's choice ([ft_1_83](ft_1_83-students-band.md)); `moment` is where that will be said, beside `alone`.
10. **It tells what it was humming:** a press on a character whose own tune was heard in the last 20 seconds (`MusicPlayer.tuneOf`) is the question "What was that?", so there is no choice to pick: it opens with the tune's name in place of a line of the moment (`hummed` in its conversation's `recalls`, ft_1_22.AC14), once a visit and after anything it remembers of the student. After a phrase it made up it names nothing. A tune the student's book shows (a piece turned off is not there) is told as such, so what is heard leads to what can be read and played. A wanderer tells it when it has nothing to ask for (`wanderer.hummed`). The names are the tunebook's (`titles` in `sayings.json`); a new voice needs the lines of its talk (`hummed`, `hummedBook`, and `hummedYours` of rule 13) and nothing else.
11. **It plays written music by the same nature** (`playing.ts`; the dials the admin turned, and rule 4's hour and storm, too): the questions of an exchange, a phrase it teaches, its turns in a tug. Every note and every mark is as the staff shows it; the character's are the tempo, from a quarter slower to a fifth quicker, a last bar that grows slower, the loudness, and its shape: a soft character lets the phrase swell and fall, a firm one leans on the first beat of the bar. So the student hears a phrase shaped before playing it, and the same question is not the same from two characters. Where the student plays on in the same beat (a tug, later the bars traded and the band) the time stays the piece's. Kiur, who shows and trains, plays plainly. The student's own notes are judged as before.
12. **They play together:** the one whose turn is next often plays along with the last phrase before it, softly, and then takes the tune over, so a change of player is a meeting and no cut (`second.ts`, asked by `planVoices`). Its second voice keeps under the tune, a third or a sixth from it where it can, moves slower than the tune and by step, also while the tune holds a note, and rests on the chord; it is made anew for each phrase as the smoothest way through the notes that fit. It moves as often as its player's `pace` and is as loud as its `firm`. Above the tune it would draw the ear to itself, so under a tune too low for its instrument nobody joins: the harmonica seldom goes along with the guitar. The second voice of the student's band is written (ft_1_83); this one is for the quiet music, where every phrase is new.
13. **They pick up the student's tunes:** the five tunes the student learned last go round the island. About one new tune in four that a character takes up is one of them, on its own instrument, at its own pace and over the chord of the moment, line after line like its own; no notes of its own are put into it, and a note that comes back many times, as in "Jingle Bells", is the tune and no stammer. Pressed, it says it has the tune from the student (`hummedYours`). So what was practised is heard again in other keys and colours, and a student may know it by ear before being told. Only tunes: no studies, none that is turned off, none a character knows anyway, none whose name is too long to tell. Where a grown-up tries a character's dials it plays its own only.

`AX-3 provisional:` every number of `PLAYING_RULES` and `SECOND_RULES`, that three in five such phrases are played by two, the 20 seconds and once a visit, that five of the student's tunes go round; every number in `FIGURE_RULES`, the characters' dials and calls ("My Bonnie" for the fisherman, "Greensleeves" for the oak spirit, "The Water Is Wide" for the traveler); how far a step turns a dial and what the dashboard lets hear.

## How good they are

Read blind as notes by reviewer agents, two to an item: passages of three phrases by one character alone, made up and written by hand, among spoiled copies (46 passages, the second of two rounds):

| | Readings marked fine | Mean of 5 | One tune going on, of 5 | Right character named (chance 1 in 3) |
|---|---|---|---|---|
| Made | 61 of 72 | 3.4 | 3.5 | 67 of 72 |
| By hand (the fisherman's) | 12 of 12 | 3.2 | 3.6 | 2 of 12 |
| Spoiled | 0 of 8 | 1.0 | 1.4 | |

The traveler's ballads, the same way among passages of the other two (36 passages, two readers to each):

| | Readings marked fine | Mean of 5 | One tune going on, of 5 | Right character named (chance 1 in 3) |
|---|---|---|---|---|
| The traveler, made | 33 of 36 | 3.7 | 3.7 | 32 of 36 |
| The other two, made | 24 of 24 | 4.1 | 4.1 | 23 of 24 |
| Spoiled | 0 of 12 | 1.0 | 1.3 | |

- The weak ones of the traveler leaped by sevenths and octaves between two registers; a phrase now has one leap over a sixth at most (not read again). In a round before, with one reader to a passage, 24 of 24 made were fine and none of the 8 written by hand, which are broken chords. One of its two readers took the oak spirit and the traveler for each other in every passage: the two are told apart, but which is which is not in the notes alone; their instruments say it.
- Every ballad was read against the known tune before use: seven of 21 needed a repeat, a tie, a pick-up or a missing line put back, and one was left out.
- None of the made ones was refused; the weak ones circle two or three notes without a goal, or jump to another register. In the first round (59 of 72 fine) the harp sank under its own accompaniment and jumped up to two octaves between phrases.
- The harp's figures written by hand are broken chords; played one after another none of 12 was fine, since no tune comes out of them.
- Single figures, before they ran on, were read five times: 86 of 108 fine at first, 59 of 60 in the last. Every round gave rules to `wrong`. The fisherman is known better the more he plays his tunes as they are (`wander` 0.2).
- The silence between two phrases is half a second, a second at most.
- A third character was made for the first three rounds, to test a style far from the others: the border guard, from five jazz standards (ft_1_58). His figures were read as his 14 times in 24, the figures written by hand for him never.
- Over the twelve tunes no chord was left without a figure; one takes a few milliseconds, seldom more than 30 on the cloud machine (not measured on the laptop).

**Answers** were read as phrases of two characters, the second either answering or going its own way, 18 of each, two readers to each: how much it seemed to have heard the other, from 1 to 5, was 3.8 for answers and 2.3 for the rest, and 21 of 36 readings of answers gave 4 or 5, none of the rest. With the rhythm alone, and cut to as few words as the character uses in company, it was 3.3 to 2.5: the rhythm carries it, the whole of it and the shape make it plain. **Night and storm** in passages of one character: 53 of 66 readings fine, then 61 of 66 once a phrase had four notes at least and no longer dwelt on a note that pulls against the bass (a half step or six over it); the fisherman's night was named 16 times of 16 over two rounds and his storm 9 of 14, the oak spirit's storm 10 of 14; the oak's night (since made livelier) and all of the traveler's moments were mostly guessed.

**Pace and talk** were heard over only a part of their way: a slow fisherman played quicker than a quick one, and above the middle nobody said more. Now a tune in long notes and one in short notes are played nearly equally quick, and `talk` is the share said of what there is time for. Read blind, 27 passages of each, two readers to each: 53 of 54 readings fine against 47 of 54 before, mean 3.65 against 3.46, one tune going on 3.7 against 3.4 of 5.

**Second voices** were read as single phrases of two characters with the chord under them, 18 made and 6 spoiled in a round (moved a step and a third of a second late), two readers to each. First round: 22 of 36 readings fine, none refused; the weak ones lay above the tune, went to and fro between two notes, or rang into their own next step. With those three put right, in new duets: 34 of 36 fine, how well the two fit 4.1 of 5 (spoiled 1.7); the one still weak held a note a second under the tune, which is now refused. All 24 readings of the spoiled ones were weak or refused.

**The student's tunes** were read as single phrases with the chord under them, two readers to each: 18 of the student's, 6 of the character's own and 6 of the student's with every note but the lowest moved a step. 32 of 36 readings of the student's were fine, none refused; of the characters' own 10 of 12, of the moved ones 2 of 12. The weak ones were a scale going down and up, and "Drunken Sailor" with its one long repeated note. Asked which tune it was, without knowing whether any was, both readers named the right one in 12 of the 15 phrases from well-known tunes, also in minor or cut short, and no wrong one. Of the 76 pieces of the book that have a tune, 67 are taken up over the island's music; the rest leap too wide or change their chord within the line.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The figures: lines, dials, alone or in company, the call, ringing strings | medium |
| 2 | (built) Heard in the game: the voices of those present (ft_1_41) play these figures, one phrase running into the next | medium |
| 2b | (built) The traveler's old ballads, so a third character plays on through its own tunes | simple |
| 3 | (built, but for rain and mood, which wait for ft_Y_14 and ft_1_73 slice 4) The moment: hour and storm turn the dials; a character answers the phrase another has just played | medium |
| 4 | The border guard's jazz: his tunes as a voice (ft_1_70 slice 8), swing, notes that slide in from a half step below, the lengths of real solos; the notes as tried in [joined-solos.md](../knowledge/joined-solos.md) | large |
| 5 | (built) "What was that?": the character says which tune it hummed | simple |
| 6 | (built) The dials on the character dashboard, each change heard before it is saved | medium |
| 7 | (built) The same nature in what a character asks in an exchange, teaches and plays in a tug | simple |
| 7b | The same in the bars a character trades (ft_1_81) and in its part of the student's band (ft_1_83): `playsAs` with `keepsTime`, once a character with a nature plays there | simple |
| 7c | (built) Two together: a second voice under the last phrase before a change of player | medium |
| 7d | (built) The student's tunes among the characters' | simple |
| 8 | Many at once with a beat: how each musician of the student's band (ft_1_83) plays its part in its own way, on the backing tracks' engine | large |

- NEEDS-HUMAN: listen to the characters alone and together (clips in the project's files, `character-music/`) and say who is who, and whose dials are wrong.
- IDEA: **skill as a library of phrases** (for slices 4 and 8, where there is a beat). A solo is joined from short cells kept free of key, with an idea that comes back changed; a character's skill is how it takes an idea up again, how smooth its joints are and how many cells it knows, and the student's own could grow the same way. Tried and read blind, with what real solos do, in [joined-solos.md](../knowledge/joined-solos.md). In the repository only phrases we write; those cut from protected solos stay in `private/`.

## Acceptance criteria

- **ft_1_82.AC1** Every voice's lines are what its tunes give, cut after the long notes and counted from the home note in any key; its call is one of them.
- **ft_1_82.AC2** Over every chord of every tune of the quiet music a character has something to say that stays in its instrument, in the time given and in the scale (but for a short note that leans into its neighbour a half step away), and rests on the chord; where nothing fits it says nothing.
- **ft_1_82.AC3** One seed gives one figure; the same words do not come again within six, and the call comes more than any other line.
- **ft_1_82.AC4** Each dial moves what it names, in every voice and in each quarter of its way from 0 to 1 (at the ends of the pace and the talk dial three quarters of three voices with short lines move less, but each half of the way still counts).
- **ft_1_82.AC5** Alone a character says more than in company.
- **ft_1_82.AC6** On ringing strings the chord's notes ring on over a low one, and none rings against a neighbour a half step away.
- **ft_1_82.AC9** A character plays on: its phrases fill the time they are given but for a breath, most of them are the next line of the tune before, and hardly a second passes in which nothing of it sounds; strings pick the chord where the tune waits.
- **ft_1_82.AC8** In a scene a character with tunes plays figures made up from them and hardly ever the same one, in any company, by the rules of ft_1_41.AC6 and AC7; one without tunes plays what is written for it.
- **ft_1_82.AC10** Every tune of a character who only plays is free in the US and in the EU: its source names the year it was published, over 95 years ago, and the people who set it down, each dead over 70 years or, in a tune over 200 years old, of an unknown year (d365).
- **ft_1_82.AC11** The hour and a storm turn each character's dials by what it feels, never past a dial's end, and it plays audibly otherwise: louder or softer, higher or lower than by day.
- **ft_1_82.AC12** In company a character answers the phrase of the one it takes over from now and then, in that phrase's rhythm and its shape or that turned over; its own tune goes on after, and an answer is not answered.
- **ft_1_82.AC13** A character pressed while or soon after its own tune sounds tells that tune's name, once a visit, and says so when the student's book holds it; it takes no press more than before, a phrase it made up is never given a name, and with the music off nothing is told. An end-to-end test reaches it from the menu.
- **ft_1_82.AC14** The admin turns a character's dials on the dashboard: each change is heard before it is saved, a dial from end to end is always heard, a step that changes no note is said to, one turned back leaves nothing, and a scene plays the character by what is saved.
- **ft_1_82.AC15** A character plays a written phrase by its pace and firmness, as the admin turned them, at this hour and in this wind: no note, order or mark of it changes, only the last bar slows, and in a tug the time stays the piece's; one without a nature plays as written.
- **ft_1_82.AC16** In company the one whose turn is next often plays along with the phrase before it: below the tune, slower and softer, no half step rubbing against anything that sounds, its last note the chord's; and it goes on with the next phrase. Where nothing fits the tune is played alone.
- **ft_1_82.AC17** The five tunes the student learned last are among what every character plays, in one to four phrases of ten, their notes the tune's own; pressed after one, it names the tune and says it has it from the student. An end-to-end test reaches it from the menu.
- **ft_1_82.AC7** [human] A listener tells the characters apart by ear.
