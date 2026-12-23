---
id: "ft_1_83"
title: "The student's band: musicians won one by one, conducted by the student"
scope: "The student gathers a band from the characters of the island over the whole game: a musician joins once the student can play that musician's part on the piano, the student decides who and which job each has, so every game ends with another band (a guitar trio, a whole village band); step by step the student leads it, from choosing who plays to setting the beat and the chords"
effort: "large"
status: "designed: the direction is decided (d380), how it works below is a proposal; nothing built; the same dance played by three different bands is rendered as a listening trial"
completeness: 0
depends_on: ["ft_1_22", "ft_1_41", "ft_1_81", "ft_1_82"]
---
# ft_1_83: The student's band

Release R4. Index: [FEATURES.md](FEATURES.md). Decision: [d380](../decisions/game.md#d380). The sound of each instrument and the music of a place are [ft_1_41](ft_1_41-quiet-music.md)'s, the notes a character plays by itself [ft_1_82](ft_1_82-characters-hum.md)'s, a band in time over chords [ft_1_81](ft_1_81-backing-tracks.md)'s.

The band is not there at the start: the student builds it over time, it is another one in every game, and at the end the student conducts it, having come to master music as its musicians do. AX-0: the only way to a bigger band is to read and play more parts of music. AX-2: the reward is heard, and it is the student's own.

This is the role play of the game, and its result is real: the party is the band, its strengths are what the student can play, and what is won stays in the student's hands when the game is off. So nothing in it is a number made up for the game: a musician or a step of conducting opens by a skill the game has heard, and each of them can be shown to somebody at a piano without the game.

## How it works

Everything here is a proposal, `AX-3 provisional:`.

1. **A musician joins when the student can play their part.** The musician shows their part of a tune on the staff; the student learns it on the piano, and once it is played clean on a later day (the rule of the phrase book, ft_1_22.AC5) the musician joins and plays it. So each new voice in the band is a part the student has read and knows from inside.
2. **Four jobs:** the tune, a second voice, the chords, the bass. A band sounds good because its jobs are shared out, not because of its instruments: three guitars work as tune, chords and bass, three tunes at once do not. An instrument can do the jobs its range allows, most can do two or three, and the student picks which.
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

## How the band changes (being thought through with the maintainer)

Decided (d380): the band is never finished. It changes as the student and the characters grow, and it leans toward the characters and instruments the student is drawn to. How is open; the ways weighed:

| Way | What happens | Good | Weak |
|---|---|---|---|
| A. It drifts | the musicians the student played with lately step forward (the tune, a solo, a fuller part), the others play quieter | no menu; the sound is an honest picture of the last weeks | nobody decided it; it rewards doing only what is easy already |
| B. The student chooses | friends are many, seats are few (three, later more), and each tune is set with who plays which job | a guitar trio is a choice; thinking about parts is music | a favourite line-up is never changed |
| C. Styles | musicians of one kind bring a style (sea songs, old folk, swing, ballads), and two kinds mixed make a new way to play a tune | the band gets a character of its own | each style needs its own arrangements |

- **Proposed:** B as the rule, with A inside it: friends stay, seats change, and a musician's part grows with its level, which is the student's own level on what that character teaches ([ft_1_52](ft_1_52-concept-character.md)). C comes with the tunes, later.
- **What keeps a leaning player whole:** the leaning is in who plays and on what, never in what is learned. Each of the four jobs asks for another skill (the tune: reading a line; the second voice: intervals and the ear; the chords: the left hand and harmony; the bass: the bass clef and the pulse), and a full band needs all four, whoever plays them.
- No class is picked at the start (ft_1_22.AC8): what the student has played is what they are.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | One tune written in four parts, a part for each job at two levels; a musician of today (fisherman, oak spirit, traveler) joins by its part being learned; the band kept in the save | large |
| 2 | The band plays: the tune with a beat, each musician on the job the student gave, the student on one part (step 1) | large |
| 3 | Who plays when: the rounds set out as a picture and heard at once (step 2) | medium |
| 4 | The first villagers with their instruments, each with its character | large |
| 5 | The band follows the student's beat (step 3), then chords (step 4) | large |
| 6 | More tunes, fuller parts, the fair on the plaza as the day the whole band plays | large |

- TODO(R4): try slice 1 as a listening and playing trial with one tune before anything is kept in a save.
- IDEA: the band the student has heard as the music of the main menu.
- NEEDS-HUMAN: how a musician joins (rule 1): by its part being learned, as proposed, or another way.

## Acceptance criteria

- **ft_1_83.AC1** A game begins with no band; a musician joins only after the student has played its part clean on a later day than it was first shown, and never leaves the student's band.
- **ft_1_83.AC2** Any set of musicians won, each on any job its instrument can do, plays the tune with no two parts clashing (a test over every combination).
- **ft_1_83.AC3** Two games in which other musicians were won, or got other jobs, play the same tune differently.
