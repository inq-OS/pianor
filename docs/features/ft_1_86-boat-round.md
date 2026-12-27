---
id: "ft_1_86"
title: "The boat round: one page played by two, the fisherman two bars behind"
scope: "The student plays a tune of eight bars from the staff alone, then twice round with the fisherman, who plays the same page two bars behind and an octave lower while his boat sails under the notes he plays. The tune is made anew each time so that it is good with itself. First the boat waits for the student, then it sails on, then it sails first and the student comes in behind it, then another character joins in as a third voice, and at last the student plays both voices, one in each hand"
effort: "done"
status: "built: from the fisherman's talk to the end of the round, five steps, one with a third voice on another character's instrument, the last with a voice in each hand, tunes that blind readers find well made, by turns with three rounds people sing, one of them for a beginner; nobody has played it on the real keyboard"
completeness: 100
depends_on: ["ft_1_22", "core_01", "core_22", "core_24", "ft_1_85"]
---
# ft_1_86: The boat round

Release R2. Index: [FEATURES.md](FEATURES.md). One of the games that music traditions play ([program-concepts.md](../architect/program-concepts.md) section 9): a round is how people without a teacher come to sing in two voices.

AX-0: the student reads eight bars three times and holds a part of their own against another, the first step to two hands and to playing with people. AX-1: each step takes away help, for the same pay. AX-2: a plain line of one hand sounds as two.

## Rules

1. **The tune** has eight bars of four beats, four phrases of two bars, and is made for the student each time (`src/core/boatround/tune.ts`), a little in every frame while they still talk. Every phrase stands on the same chords, so each fits the one before it, and each pair that sounds together is weighed note against note: thirds and sixths are liked, a second or a seventh never falls on a strong beat, the voices never run in octaves or fifths, one moves while the other holds. It ends on C.
2. **It suits the student** by the concept ladders (core_22): the white keys of the treble staff they read, C4 to A4 at least and E5 at most, and eighths only for who reads them.
3. **First alone:** the student plays the page in Wait mode. The middle of their gaps between notes is the boat's pace, from 50 to 88 beats a minute.
4. **Then the round:** the page twice through, the other voice one phrase behind, so it ends alone. Five steps, kept as rounds in the log (core_24), never a level that locks:
   - **the boat waits:** the student's first note starts it, and the clock follows the student (core_01.AC12). While a note is looked for the boat stands still and holds its note; nothing of it sounds before the student's note is found.
   - **the boat sails on:** one bar is counted in, and the clock never waits.
   - **the boat sails first:** the fisherman begins, an octave higher so the same notes meet, and the student comes in two bars behind, counted in over the bar before.
   - **three voices,** when a musician of the band (`content/band/musicians.json`) stands by, well, besides the one asked: the boat sails on as in the second step, and they join in a phrase after it, two behind the student, an octave higher or where their instrument sounds like itself, by their own nature and under the tune's loudness. Who joins is settled when the talk opens. With nobody there the step is passed over and comes when somebody is, also after both hands; once every step is done, it and both hands come by turns.
   - **both hands,** for who reads both staves and whose hands move apart (core_22's ladders): the fisherman listens, and the student has both voices, the left hand an octave lower. The page alone is the left hand's, with its sign beside the rings; then come two pages on both staves, the right hand leading by a phrase on the first, the left on the second, each ending with its page. The clock follows the student, the boat goes with them, and the first note of the second page may be looked for as long as they like. The tune goes no higher than B4, so the hands never want one key.
5. **The screen:** the fisherman stays seen; under him one sheet with the whole page, four bars a line (a longer page and its fewer rings: rule 9). Water runs under each line, and the boat on it stands under the note he plays; before its turn it lies left of the first note. It lies at its anchor while it waits, and carries a sail where it never waits. The third voice comes in a boat of its own with its face in it, which lies ready once the first has set out; its figure in the scene plays while it sounds. The student's next note is lit only while keys count, and the count-in stands over it. Repeat signs say that the page is gone through twice; both hands have two pages instead. A row of eight rings is the round, one a phrase: a phrase with no wrong key while a note is due (a key pressed in the middle of a long note is no answer to anything), no note missed and the boat not kept waiting holds a coin, one gone by without it is an empty ring; at the end the coins stand together, with a pennant where six reach. While the student plays there is no sentence (d312); at the end the count is shown (`✓6/8`).
6. **On to the next step** with six phrases of eight; no round moves back.
7. **Pay:** a note right at the first key pays as in a lesson, those of the page alone too, also in a round left early, which never counts for a step.
   **Once more:** after its end the page is there again, to be played with no talk, and goes by itself after fifteen seconds without a key; a press or Esc at the end leaves at once. What is still played after the end begins nothing: a game that starts by any key wants a second of silence before it.
8. **Where:** the fisherman offers it to everyone under "Let's play something!", from the talk where he tells who he is. The accordionist, who came over in his boat, offers it by the fire and wherever they stand: with them it is one people sing (rule 9) every time one suits the student. The Tartu student, who reads for the pleasure of a page they never saw, plays it on a made tune every time; once an exchange can be played the list of games there is full, and leaving is in the list before it, or Esc. The steps are the same with all three.
9. **By turns with a made tune, a round people sing** (`content/music/rounds.json`: "Row, Row, Row Your Boat", "Brother John" and, in quarters, halves and dotted halves up to A4 for a beginner, "Oh, How Lovely Is the Evening", public domain), for who reads all its keys and note values, the one played longest ago; both hands get it only where they never want one key or cross. Made tunes come first and at least every other time, and none people sing is one of the last two rounds again, for a tune the ear knows is read less (with who plays only those, rule 8, it may be). Its meter is its own: 6/8 is counted in its two beats, never slower than 40 a minute. Its name stands over the count at the end and never before, so the student finds out by reading. Another one is an entry in the file: three or four phrases of whole bars, all as long, a voice entering with each, no black key. A phrase of more than four bars has a line of its own, so the boat goes right over the student's note, and the sheet of three lines stands higher; both hands do not get it, for its two staves would be too small. With six phrases to a round instead of eight, the same share of them moves on.

`AX-3 provisional:` made tunes first and every other time, the numbers in `BOAT_RULES`, the boat's picture and water, how strongly it plays. When Kiur comes to the door the page, or the round, is begun again; what was right before is paid, but not twice.

## How good the tunes are

Read blind as notes by reviewer agents, two to a tune, made rounds among real ones:

| | Readings marked fine | Weak | Refused |
|---|---|---|---|
| Rounds as the first maker made them | 14 of 16 | 2 | 0 |
| Rounds as the game makes them | 18 of 20 | 2 | 0 |
| Two of those spoiled on purpose | 0 of 2 | 0 | 2 |
| The same tunes with the second voice one bar behind, for which they are not made | 0 of 4 | 1 | 3 |
| Rounds people sing (the first two) | 8 of 8 | 0 | 0 |
| Rounds as the game makes them, in three voices (one reader each, from here on) | 10 of 10 | 0 | 0 |
| Rounds made for three voices, every pair weighed | 7 of 10 | 3 | 0 |
| Rounds people sing (the first two), in three voices | 4 of 4 | 0 | 0 |

- The weak one came to rest on C for a whole bar in the middle; that weighs more since. No reader found a clash.
- All phrases stand on the same chords, so a third voice fits without being weighed; weighing it too filled more chords and made plainer tunes, so the maker was left as it is.
- One tune takes about 350 ms on the cloud machine, spread over the frames of the talk.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The tune, the three steps, the screen, the way in from the talk | medium |
| 2 | (built, three of them) Rounds people sing, public domain, by turns with the made ones; another one is an entry in the file, from a printed source and not from memory | medium |
| 3 | (built) A third voice, another character two bars behind the boat | medium |
| 4 | (built) The student alone in both hands, one two bars behind the other | medium |
| 5 | (built) The numbers on System config | simple |

- NEEDS-HUMAN: play one round on the EZ-220 and say whether the boat that waits feels like company, and whether both voices, and a third one, are heard apart.

## Acceptance criteria

- **ft_1_86.AC1** A made tune has four phrases of two bars in its keys, ends on C, and never rubs with itself on a strong beat one phrase behind and an octave lower; one seed gives one tune.
- **ft_1_86.AC2** Both play the same page twice, one phrase apart and an octave apart; in the third step the boat leads.
- **ft_1_86.AC3** While the student looks for a note the boat strikes nothing at or after it and holds what sounds.
- **ft_1_86.AC4** The pace is the student's own within its bounds; six phrases of eight with nothing amiss move on one step, never back; a round left early does not count.
- **ft_1_86.AC5** A beginner gets quarters and halves on C4 to A4; the keys and eighths grow with the levels.
- **ft_1_86.AC6** The fisherman is seen above the sheet, and the rings stand clear of the staff.
- **ft_1_86.AC7** From the menu, by the room, the map, the jetty and the fisherman's talk, the student gets to the round.
- **ft_1_86.AC8** The page is played alone and the round to its end: a wrong key and a wait cost their phrase its coin, the boat stands still in the wait, and the round is kept with its count and pays; then its page comes once more, and goes by itself.
- **ft_1_86.AC9** Escape leaves at any moment, what was played is paid, and the place is as before; who has played all of theirs and only hears the others end has not left the round.
- **ft_1_86.AC10** Once the boat sails on, a student who stops is not waited for: the notes are missed, and the round ends by itself.
- **ft_1_86.AC11** After the boat that sails first, and the round in three voices where somebody is there for it, who reads both staves and whose hands move apart plays both voices, the right hand leading on one page and the left on the other; nobody else is asked for it.
- **ft_1_86.AC12** After a made tune comes a round people sing, for who reads all its notes and has not played it in the last two rounds, else another made one; it is counted in its own meter, and its name is shown at its end only.
- **ft_1_86.AC13** The accordionist offers the round from their talk, with one people sing each time, the first time too.
- **ft_1_86.AC14** The Tartu student offers the round to everyone, on a made tune each time, also where one people sing would come next.
- **ft_1_86.AC15** With a musician standing by, the round after the boat that sails first is in three voices: theirs comes in two phrases behind the student, on their own instrument, on a made tune never rubs on a strong beat, and ends the round; without one the step is passed over, never lost.
- **ft_1_86.AC16** Who reads up to A4 and the dotted half note gets a round people sing too, its page a line to each voice's entry.
