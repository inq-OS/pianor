---
id: "ft_1_87"
title: "Pass the ember: a tune goes round the fire, two bars the student's and one somebody else's"
scope: "Whoever is at the fire on the knoll passes an ember round, and a tune with it: the student plays two bars of three in time from the staff, the others the third, and the turns move by a bar each round, so the student plays every bar of the page four times. A clean round goes faster, a clean bar feeds the ember, and all play the last bar three times together. First the whole page is written, then only the student's bars, then without the ember"
effort: "medium"
status: "built: from the fire on the knoll to the end together, three steps, the later rounds the left hand's for who reads the bass staff; left: other instruments for the others, eighths by turns inside a bar, the numbers on System config, the painter's ember; nobody has played it on the real keyboard"
completeness: 68
depends_on: ["ft_1_22", "core_01", "core_22", "core_24", "ft_1_86"]
---
# ft_1_87: Pass the ember

Release R2. Index: [FEATURES.md](FEATURES.md). One of the games that music traditions play ([program-concepts.md](../architect/program-concepts.md) section 9): stones passed on the beat, pipes that share one tune between two players, an ending played three times.

AX-0: the student comes in on the beat again and again, from a place on the page they had to read ahead to; that is what playing with others asks. AX-1: the student has two bars of three, not one of each player, and a clean round only makes the next one faster. AX-2: the ember is the one toy, and it says how the last bars went.

## Rules

1. **The tune** is one of the boat round's ([ft_1_86](ft_1_86-boat-round.md) rules 1 and 2), made anew each time to suit the student, with a last bar worth playing three times and no note as long as a bar.
2. **Whose bar it is:** every third bar is somebody else's, and with each round the turns move by one. In six rounds the student plays every bar four times. The characters at the fire who are well take their bars by turns; one is enough.
3. **The clock never waits.** The student reads the page for as long as they like; any key, or a press, starts it with one bar counted in, and the click goes on to the end.
4. **The pace** starts at 60 beats a minute; a clean round makes the next one a little faster, one with more than one bar amiss as much slower, never under the start.
5. **The end:** all play the last bar three times together, the others an octave lower.
6. **Three steps,** kept as rounds in the log (core_24), never a level that locks:
   - **the whole page:** the others' bars are written too, each in its player's ink, the student's in blue;
   - **the student's own bars:** the others' are empty, so the student counts;
   - **by ear:** there is no ember, count or lit note, so the student keeps the place by listening.
7. **The left hand:** from the second step on, for who plays with it and reads C3 to A3 on the bass staff, the later three rounds and the end are the left hand's: the same tune an octave lower on the bass staff, every bar as often as in the right hand. Somebody else ends the round before and begins the one after, and the new page is there one bar early, so there are two bars to change in; the ember waits beside that page until its first bar sounds. The tune then goes no higher than the student reads it an octave lower too. At the end the others play over the left hand.
8. **The screen:** the ones who play stay seen by the fire, and whoever has the bar moves. The ember lies over the bar that sounds and flies on with it; a clean bar of the student's makes it glow brighter, another dimmer, and it never goes out. A bar gone by shows how it went for one bar more and is then drawn as the next round has it, so what lies ahead is read as it will be played; the last bar three times is there one bar early. The next note is lit only in its bar or while the beats of the bar before are counted over it, large and in the student's ink; the bar counted in at the start is counted over the first note. On the page to be read by ear an ear stands beside the sign to begin. Seven rings are the rounds and the end: a clean one holds a coin. At the end the coins stand together, with a pennant where five reach, and the count (`5/7`); no sentence (d312).
9. **On to the next step** with five coins of seven; no round moves back.
10. **Pay:** a note right at the first key pays as in a lesson, also in a game left early, which never counts for a step.
   **Once more** as in the boat round (ft_1_86 rule 7): the same page is there again after the end.
11. **Where:** pressing the fire on the knoll while somebody well is there. With nobody there the fire is only looked at.

`AX-3 provisional:` the numbers in `EMBER_RULES`, the ember's picture and flight, how strongly the others play. When Kiur comes to the door the round is begun again; what was right before is paid, but not twice.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) The rounds, the three steps, the screen, the way in from the fire | medium |
| 2 | The others play their own instruments ([ft_1_82](ft_1_82-characters-hum.md)) | medium |
| 3 | A bar shared note by note between two players, for who reads eighths | medium |
| 4 | (built) The left hand has the later rounds, on the bass staff | medium |
| 5 | The numbers on System config | simple |
| 6 | A small face over each of the others' bars | simple |

- TODO(R2): a left hand's sign by the staff while the hands change; now only the clef says it. A picture for the maintainer first (d282).
- TODO(painter, R2): the ember in five glows (`src/game/ui/pixel/emberArt.ts` draws it from shapes).
- NEEDS-HUMAN: play one game on the EZ-220 and say whether the start of each bar feels like taking over from somebody, and whether the pace grows too fast.

## Acceptance criteria

- **ft_1_87.AC1** The student has two bars of three, every bar of the page as often, never the first bar of the game; every other bar is a character's, by turns; the page shows each bar as it comes next.
- **ft_1_87.AC2** The end is the last bar three times, the others an octave under the student.
- **ft_1_87.AC3** A clean round goes faster, one with more than one bar amiss slower, never under the first pace; the ember never goes out; five coins of seven move on one step, never back; a game left early does not count.
- **ft_1_87.AC4** From the menu, by the room, the map and the knoll, a press on the fire gets the student to the game; with nobody there it is only looked at.
- **ft_1_87.AC5** The game is played to its end: a wrong key costs its round the coin, the clean ones go faster, the game is kept with its count and pays, and its page is there once more for any key.
- **ft_1_87.AC6** Escape leaves at any moment, what was played is paid, and the place is as before.
- **ft_1_87.AC7** The clock waits for nobody: with no key pressed the notes are missed, the ember dims, and the next round comes on time.
- **ft_1_87.AC8** From the second step on, who plays with the left hand and reads C3 to A3 has the later rounds and the end in it, an octave lower on the bass staff, with two bars to change in; nobody else is asked for it.
