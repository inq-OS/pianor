---
id: "ft_1_83"
title: "The student's band: musicians won one by one, conducted by the student"
scope: "The student gathers a band from the characters of the island over the whole game: a musician joins once the student can play that musician's part on the piano, the student decides who and which job each has, so every game ends with another band (a guitar trio, a whole village band); step by step the student leads it, from choosing who plays to setting the beat and the chords"
effort: "large"
status: "in work: twelve tunes stand in four parts at two levels (slice 1, and part of 6), and the fisherman can be won by one of them; nobody is heard as a band yet"
completeness: 14
depends_on: ["ft_1_22", "ft_1_41", "ft_1_81", "ft_1_82"]
---
# ft_1_83: The student's band

Release R4. Index: [FEATURES.md](FEATURES.md). Decision: [d380](../decisions/game.md#d380). The sound of each instrument and the music of a place are [ft_1_41](ft_1_41-quiet-music.md)'s, the notes a character plays by itself [ft_1_82](ft_1_82-characters-hum.md)'s, a band in time over chords [ft_1_81](ft_1_81-backing-tracks.md)'s.

The band is not there at the start: the student builds it over time, it is another one in every game, and at the end the student conducts it, having come to master music as its musicians do. AX-0: the only way to a bigger band is to read and play more parts of music. AX-2: the reward is heard, and it is the student's own.

This is the role play of the game, and its result is real: the party is the band, its strengths are what the student can play, and what is won stays in the student's hands when the game is off. So nothing in it is a number made up for the game: a musician or a step of conducting opens by a skill the game has heard, and each of them can be shown to somebody at a piano without the game.

## How it works

Everything here is a proposal, `AX-3 provisional:`.

1. **A musician has to be persuaded** (d380), and is persuaded by music. Each asks for it in its own way `AX-3 provisional:` the fisherman wants a beat steady enough to haul a net to, the oak spirit an old tune played from memory, the traveler an answer to a phrase, the border guard bars traded in fours. Last comes the same for all, **their part:** the musician shows their part of a tune on the staff; the student learns it on the piano, and once it is played clean on a later day (the rule of the phrase book, ft_1_22.AC5) the musician joins and plays it. So each new voice in the band is a part the student has read and knows from inside.
2. **Four jobs:** the tune, a second voice, the chords, the bass. A band sounds good because its jobs are shared out, not because of its instruments: three guitars work as tune, chords and bass, three tunes at once do not. An instrument can do the jobs its range allows, most can do two or three, and the student picks which. A tune of the band is written in all four, each plain and full, and each such part is a piece for one hand: how, and what the linter holds it to, is [au13](../authoring/au13-band-tunes.md)'s.
3. **Every band sounds right.** One musician alone is music, two are a duet, and a job nobody has is left out, never filled by the game. More musicians of one job take turns or share it. No choice is wrong and none is locked by a level.
4. **What makes a band the student's own:** whom they went to and in which order, which job each got, which tunes they learned together. The game suggests, it never picks.
5. **Nobody leaves for good.** A musician won stays won (AX-1.1). In a scene the ones standing there play ([ft_1_41](ft_1_41-quiet-music.md)); the whole band comes together where the student calls it, the plaza first.
6. **Musicians grow with the student.** A part begins plain; a fuller one is learned the same way, so an old friend is a reason to play again (AX-1).
7. **Conducting is earned in steps,** each a skill of music and each played on the piano, never with the mouse alone:

   | Step | The student | Needs |
   |---|---|---|
   | 1 | plays one part, the band plays the others | reading one part |
   | 2 | decides who plays in which round: who begins, who joins, who ends | hearing the form |
   | 3 | gives the beat: the band follows the student's own | a steady pulse (ft_1_77) |
   | 4 | gives the chords: the band plays what the left hand plays | chords (ft_1_28, ft_1_81) |
   | 5 | leads: tune, beat and chords, and the band answers | all of them |

8. **Playing in a band pays like the playing it is:** a part is judged as a piece; choosing and listening pay nothing, as with a backing track (d379).

### The first musician, as built

The fisherman, `AX-3 provisional:` in every number and in the order. Who can be won, on which instrument, for which jobs and by which tune is `content/band/musicians.json`; where the student stands with each is `persuasion` (`src/core/band/persuade.ts`), read from the learning and the practice log, so the save keeps only what no log tells: the rounds of his asking, the day he joined and his job.

1. **He asks for nothing before he has taught the student a phrase of his own.** From then on his talk opens on the band until he has joined; "not now" is always one of the answers and leads to his other talk.
2. **The beat:** three rounds of the steady beat trainer (ft_1_77) over the bass of his tune, its first half, its second half and all of it, at the student's own step of that trainer. A step his bass cannot ask gives way to the hardest one before it that it can, and the student's own row stays as it was. A round counts when the trainer counts it; one that does not is played again and costs nothing. The rounds counted are kept when the student leaves between them. After a counted round the tune is heard over the beat just played. Where the teacher has the steady beat off, he goes straight to his part.
3. **His part:** the student picks the voice under the tune (the easier) or the tune, and Learn opens on it. Left halfway, it is remembered: he offers to go on where it stopped, or the other part. Learned, he says at once to let it rest: he hears it on another day.
4. **He hears it** once through, on the practice screen without its helps, as Kiur's checkup is. With a wrong key he says so and asks again, as often as the student likes, or opens it to practice first; clean, he is in the band, on the job whose part it was, for good.

Who learned a part some other way and has played it clean on a later day finds him joining at the next talk.

## Seats, and who sits in them

Decided (d380): friends are many, seats are few, and the student chooses who sits in them. Seats are won by skill shown to others. The band is never finished: it leans toward the characters and instruments the student is drawn to.

- **Seats** `AX-3 provisional:` the student and one musician at first, then two, three, five.
- **A name is made by playing for others,** so it is no number: it is the hosts who heard the band and would ask it again, each with what was played for them. It never falls. A new seat comes with enough different hosts, so one easy event played again and again wins none (AX-1).
- **Seats lock nothing** (the rule that levels never lock): they only say how many play at an event. Every piece, part, musician and place is open as before, and in the student's own room a band of any size may be tried, from the musicians already persuaded. They are heard there, not seen: the room stays private (d354).
- **The band drifts by itself inside the choice:** a musician's part grows with its level, which is the student's own level on what that character teaches ([ft_1_52](ft_1_52-concept-character.md)), so those the student plays with most have the richest parts.
- **What keeps a leaning student whole:** each of the four jobs asks for another skill (the tune: reading a line; the second voice: intervals and the ear; the chords: the left hand and harmony; the bass: the bass clef and the pulse), and a full band needs all four, whoever plays them.
- No class is picked at the start (ft_1_22.AC8): what the student has played is what they are.
- IDEA: styles that belong to kinds of musicians, two kinds mixed making a new way to play a tune; each needs its own arrangements.

## Events: somebody needs a band

The maintainer's idea: a character asks the student to play at its event some days from now, would like a certain instrument to be there and songs of a certain style, if it can be done. How it could work, `AX-3 provisional:`

1. **The ask** has one must and up to two wishes, in pictures: the day; an instrument; a style. The must is to come and play. A wish met is a richer evening and a better keepsake; a wish missed is only not there.
2. **An ask is made from the student's own state,** never at random: something they can do already and one thing just out of reach (a musician not won yet, a style with one tune too few). So it is the reason for the next days' practice.
3. **The days between** are practice as it is today: win the musician by its part, learn a tune of the style, try the band in the room.
4. **The event** is played live: the student reads their part from the staff, the band plays the others. The event has the length the student can fill, one tune at first, three later.
5. **The day is a real day, and it waits.** A student who does not come loses nothing: the host moves the event, as an outdoor evening is moved for rain, and says the new day. No event is failed, none is cancelled.
6. **What it leaves:** a host who would ask again, a keepsake, sometimes a guest who plays an instrument the band lacks and can be won. XP is that of the pieces played, no more.
7. **A booking is not a new system.** The host and the ask for a piece are the wanderers' ([ft_1_37](ft_1_37-teacher-runs-the-cast.md)); the day, the list and moving it on work as those of an errand ([ft_Y_17](ft_Y_17-errands-from-home.md)), whose core may be shared, but no parent's page is needed for it.
8. IDEA: **a real event.** A teacher or parent sets one with a real day (a birthday, a school concert): the band rehearses it with the student, who then plays it for real people.
9. More events need no new place (d353): the same few places with another host, style, instrument and hour.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | One tune written in four parts, a part for each job at two levels; a musician of today (fisherman, oak spirit, traveler) joins by its part being learned; the band kept in the save | large |
| 1b | The first event: the fisherman asks for an evening at the knoll's fire in three days, with his harmonica and a sea song; one seat beside the student | medium |
| 2 | The band plays: the tune with a beat, each musician on the job the student gave, the student on one part (step 1) | large |
| 3 | Who plays when: the rounds set out as a picture and heard at once (step 2) | medium |
| 4 | The first villagers with their instruments, each with its character: the cast is in [band-cast.md](../architect/band-cast.md); five of them stand and play in the scenes, none can join a band yet | large |
| 5 | The band follows the student's beat (step 3), then chords (step 4) | large |
| 6 | More tunes (written: a sea waltz, a polka, a jig, a renaissance dance, a slow song, an old ballad, a lullaby, a hymn-like classic theme, a sleigh song, a waltz and a love song, the last four with a plain part of level 1 or 3), fuller parts, the fair on the plaza as the day the whole band plays | large |

- TODO(R4): have the tunes heard by a person, so far only their notes were read.
- TODO(R4): the tune over the beat sounds on the piano; let it be the fisherman's harmonica once the band plays in time (slice 1b).
- TODO(painter, R2): the net in the water over his rounds (`net` in `ailmentArt.ts`) is a plain first picture, in its steps from sunk to hauled.
- NEEDS-HUMAN: read the Estonian of what he says about the band (`talk.fisherman.band.*`).
- IDEA: "Kungla rahvas" (K. A. Hermann, died 1909, words F. Kuhlbars, died 1924, both free) as the band's Estonian tune, once a printed score old enough to be free gives its notes; no open score file of it was found.
- IDEA: the band the student has heard as the music of the main menu.

## Acceptance criteria

- **ft_1_83.AC1** A game begins with no band; a musician joins only after the student has played its part clean on a later day than it was first shown, and never leaves the student's band. Built for the fisherman.
- **ft_1_83.AC2** Any set of musicians won, each on any job its instrument can do, plays the tune with no two parts clashing (a test over every combination).
- **ft_1_83.AC3** Two games in which other musicians were won, or got other jobs, play the same tune differently.
- **ft_1_83.AC4** An event asks for something the student can do and at most one thing within reach; played, it leaves its host among those who would ask again; not played by its day, it moves to a later one and takes nothing.
- **ft_1_83.AC5** Seats limit only who plays at an event: no piece, part, musician or place is closed by them, and the room takes any number of the musicians persuaded.
