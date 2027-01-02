---
id: "ft_1_87"
title: "Pass the ember: a tune goes round the fire, two bars the student's and one somebody else's"
scope: "Whoever is at the fire on the knoll passes an ember round, and a tune with it: the student plays two bars of three in time from the staff, the others the third, and the turns move by a bar each round, so the student plays every bar of the page four times. A clean round goes faster, a clean bar feeds the ember, and at the end the last bar comes three times, played with the others by turns. First the whole page is written, then only the student's bars, then without the ember, and at last bars are shared note by note"
effort: "medium"
status: "built: from the fire on the knoll to the end together, four steps, the last with bars shared note by note, the later rounds the left hand's for who reads the bass staff; left: the painter's ember; nobody has played it on the real keyboard"
completeness: 95
depends_on: ["ft_1_22", "core_01", "core_22", "core_24", "ft_1_86"]
---
# ft_1_87: Pass the ember

Release R2. Index: [FEATURES.md](FEATURES.md). One of the games that music traditions play ([program-concepts.md](../architect/program-concepts.md) section 9): stones passed on the beat, pipes that share one tune between two players, an ending played three times.

AX-0: the student comes in on the beat again and again, from a place on the page they had to read ahead to; that is what playing with others asks. AX-1: the student has two bars of three, not one of each player, and a clean round only makes the next one faster. AX-2: the ember is the one toy, and it says how the last bars went.

## Rules

1. **The tune** is made anew each time, on the keys and note values the boat round would ask of the student ([ft_1_86](ft_1_86-boat-round.md) rule 2), in one of the plainest forms of a folk tune (`src/core/ember/tune.ts`):
   - the same bar said three times with other ends, and between them something else, said twice, the second time a step lower;
   - a question of four bars and its answer, which begins as the question did; the question's third bar is new, or its first a step higher.

   The first half ends away from home, the last bar comes home by step. The highest note is best in the second half, once. Three rhythms only; bars 2, 4 and 8 end on a half note to breathe on; a last bar worth playing three times and no note as long as a bar.
2. **Whose bar it is:** every third bar is somebody else's, and with each round the turns move by one. In six rounds the student plays every bar four times. The characters at the fire who are well take their bars by turns, three at most; one is enough. A musician of the band ([ft_1_83](ft_1_83-students-band.md)) plays them on their own instrument, by their own nature, in the octave where it sounds like itself; everybody else, and an instrument not fetched yet, is heard on the piano. So the ear tells whose bar it is, also in the third step.
3. **The clock never waits.** The student reads the page for as long as they like; any key, or a press, starts it with one bar counted in, and the click goes on to the end.
4. **The pace** starts at 60 beats a minute; a clean round makes the next one a little faster, one with more than one bar amiss as much slower, never under the start. The pace stands beside the rings (`♩60`), and once the student's notes of a round are over the next round's with it (`♩60→65`), until that round's first bar is over, so a faster round never comes unseen.
5. **The end:** the last bar three times, the student together with one of the others, by turns, who plays an octave lower on the piano, a musician where their instrument lies (rule 2), softer than the student.
6. **Four steps,** kept as rounds in the log (core_24), never a level that locks:
   - **the whole page:** the others' bars are written too, each in its player's ink, the student's in blue;
   - **the student's own bars:** the others' are empty, so the student counts;
   - **by ear:** there is no ember, count or lit note, so the student keeps the place by listening;
   - **shared bars,** once the student reads eighths: the whole page and the ember again, and a bar of the others with eighths in it is shared note by note. In the first three rounds the student has the notes on its beats and the other the ones between; in the later three it is the other way round, and the student comes in between the beats. The first and the last bar are never shared, so there is time to begin and to change the page and the hand. At least four of the six bars between have eighths in the tunes made for this step.
7. **The left hand:** from the second step on, for who plays with it and reads C3 to A3 on the bass staff, the later three rounds and the end are the left hand's: the same tune an octave lower on the bass staff, every bar as often as in the right hand. Somebody else ends the round before and begins the one after, and the new page is there one bar early, so there are two bars to change in, and a left hand beside the rings says it; the ember waits beside that page until its first bar sounds. The tune then goes no higher than the student reads it an octave lower too. At the end the others play over the left hand.
8. **The screen:** the ones who play stay seen by the fire, and whoever has the bar moves. Over each bar of theirs, and over each of the last three that one of them plays with the student, stands their face, which rises a little while they play (not in the step by ear); who plays all of a page is at its start; so it is seen on the page who comes next, also when they stand low in the picture behind the sheet. The ember lies over the bar that sounds and flies on with it; a clean bar of the student's makes it glow brighter, another dimmer, and it never goes out. A bar gone by shows how it went for one bar more and is then drawn as the next round has it, so what lies ahead is read as it will be played; the last bar three times is there one bar early. The next note is lit only in its bar or while the beats of the bar before are counted over it, large and in the student's ink; the bar counted in at the start is counted over the first note. On the page to be read by ear an ear stands beside the sign to begin. Seven rings are the rounds and the end: a clean one holds a coin. At the end the coins stand together, with a pennant where five reach, and the count (`✓5/7`); no sentence (d312).
9. **On to the next step** with five coins of seven; no round moves back.
10. **Pay:** a note right at the first key pays as in a lesson, also in a game left early, which never counts for a step.
   **Once more** as in the boat round (ft_1_86 rule 7), from the board after the end, the same page.
11. **Where:** pressing the fire on the knoll while somebody well is there; its flames are pressed before whoever stands beside them (not before who walks past), and somebody the student has asked what it knows and teaches asks; with strangers alone the first of them has its first talk instead (ft_1_22.AC10). With nobody there the fire is only looked at.

`AX-3 provisional:` the numbers in `EMBER_RULES`, the ember's picture and flight, how strongly the others play. When Kiur comes to the door the round is begun again; what was right before is paid, but not twice.

## How good the tunes are

Read blind as notes by reviewer agents, one to a board, five boards, mixed with tunes made to be sung as a round, whose every two bars stand on the same chords:

| | Marked fine | Weak | Mean of 1 to 5 |
|---|---|---|---|
| Tunes in a form | 45 of 46 | 1 | 3.9 |
| Tunes made for a round | 12 of 32 | 20 | 2.7 |

- The readers' reasons were nearly always the form: the beginning comes back, or nothing does. The one weak tune had the same rhythm in seven bars of eight, which is ruled out since.
- What they asked for on the way is in the maker: a breath in the second bar, a calmer end, a stop on B that goes on to C or steps back, three rhythms also for who reads no eighths. The last board, ten tunes without eighths, was read after all of it.
- Tunes made for shared bars, with eighths, are as good as the others: 7 of 8 fine and 3.4, against 7 of 8 and 3.6 on one board. Both weak tunes stop a phrase on a long F that the next bar leaves by a leap.
- Six bars of the eight are different ones.
- One tune takes about 250 ms on the cloud machine, spread over the frames of the talk.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The rounds, the three steps, the screen, the way in from the fire | medium |
| 2 | (built) The others play their own instruments | medium |
| 3 | (built) A bar shared note by note between two players, for who reads eighths | medium |
| 4 | (built) The left hand has the later rounds, on the bass staff | medium |
| 5 | (built) The numbers on System config | simple |
| 6 | (built) A small face over each of the others' bars | simple |

- NEEDS-HUMAN: play one game on the EZ-220 and say whether the start of each bar feels like taking over from somebody, and whether the pace grows too fast, and whether the instruments are heard as other players.

## Acceptance criteria

- **ft_1_87.AC1** The student has two bars of three, every bar of the page as often, never the first bar of the game; every other bar is a character's, by turns; the page shows each bar as it comes next.
- **ft_1_87.AC2** The end is the last bar three times, the others an octave under the student on the piano, a musician where their instrument lies.
- **ft_1_87.AC3** A clean round goes faster, one with more than one bar amiss slower, never under the first pace; the ember never goes out; five coins of seven move on one step, never back; a game left early does not count.
- **ft_1_87.AC4** From the menu, by the room, the map and the knoll, a press on the fire gets the student to the game; with nobody there it is only looked at.
- **ft_1_87.AC5** The game is played to its end: a wrong key costs its round the coin, the clean ones go faster, the game is kept with its count and pays, and can be played once more from the board after it (ft_1_22.AC24).
- **ft_1_87.AC6** Escape leaves at any moment, what was played is paid, and the place is as before.
- **ft_1_87.AC7** The clock waits for nobody: with no key pressed the notes are missed, the ember dims, and the next round comes on time.
- **ft_1_87.AC8** From the second step on, who plays with the left hand and reads C3 to A3 has the later rounds and the end in it, an octave lower on the bass staff, with two bars to change in; nobody else is asked for it.
- **ft_1_87.AC9** The tune stays on the keys and note values the student reads, brings its beginning back past the half, ends its first half away from home and its last bar at home by step, and is another one each time.
- **ft_1_87.AC10** Every note of the others sounds once, a musician's on their own instrument, every bar of a page in one octave, softer where the student plays the same; at most three characters are in the circle; left, all fall silent.
- **ft_1_87.AC11** Over every bar that is somebody else's, as the page shows it, and over each of the last three stands the face of who plays it; one who plays all of a page stands at its start.
- **ft_1_87.AC12** Who reads eighths comes to a last step in which a bar of the others that has them is shared: the notes on the beats the student's in the first three rounds, those between them in the later three; never the first or the last bar.
