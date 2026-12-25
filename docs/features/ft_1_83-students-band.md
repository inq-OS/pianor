---
id: "ft_1_83"
title: "The student's band: musicians won one by one, conducted by the student"
scope: "The student gathers a band from the characters of the island over the whole game: a musician joins once the student can play that musician's part on the piano, the student decides who and which job each has, so every game ends with another band (a guitar trio, a whole village band); step by step the student leads it, from choosing who plays to setting the beat and the chords"
effort: "large"
status: "in work: thirteen tunes stand in four parts at two levels (slice 1, and part of 6), the fisherman can be won by one of them and then plays it with the student at his fire (slice 1b); in the student's room the band plays any of the tunes, each on the job the student gives (slice 2) and in the rounds the student sets (slice 3), with nine musicians to win so far: the fisherman, after his evening the accordionist, for the chords kept going under their dance, the Tartu student, for new pages read at sight, the birdwatcher, for calls found by ear, the fiddler, for a second voice held against their tune, the lamp technician, for a lullaby played softly, the oak spirit, for an old tune from memory, the traveler, for answers made up to the questions of a guitar, and the border guard, for bars traded with the form kept, who is ready but not on the island until the maintainer says so (slice 4 begun); each of the first eight then asks for evenings with a kind of tune and an instrument, played by the band as the student set it up"
completeness: 65
depends_on: ["ft_1_22", "ft_1_41", "ft_1_81", "ft_1_82"]
---
# ft_1_83: The student's band

Release R4. Index: [FEATURES.md](FEATURES.md). Decision: [d380](../decisions/game.md#d380). The sound of each instrument and the music of a place are [ft_1_41](ft_1_41-quiet-music.md)'s, the notes a character plays by itself [ft_1_82](ft_1_82-characters-hum.md)'s, a band in time over chords [ft_1_81](ft_1_81-backing-tracks.md)'s.

The band is not there at the start: the student builds it over time, it is another one in every game, and at the end the student conducts it, having come to master music as its musicians do. AX-0: the only way to a bigger band is to read and play more parts of music. AX-2: the reward is heard, and it is the student's own.

This is the role play of the game, and its result is real: the party is the band, its strengths are what the student can play, and what is won stays in the student's hands when the game is off. So nothing in it is a number made up for the game: a musician or a step of conducting opens by a skill the game has heard, and each of them can be shown to somebody at a piano without the game.

## How it works

Everything here is a proposal, `AX-3 provisional:`.

1. **A musician has to be persuaded** (d380), and is persuaded by music. Each asks for it in its own way `AX-3 provisional:` the fisherman wants a beat steady enough to haul a net to, the oak spirit an old tune played from memory, the traveler an answer to a phrase, the border guard bars traded in fours, the accordionist the chords kept going under a dance, the Tartu student a page never seen before, the birdwatcher a call played back, the fiddler a second voice held against their tune, the lamp technician a lullaby played softly. Last comes the same for all, **their part:** the musician shows their part of a tune on the staff; the student learns it on the piano, and once it is played clean on a later day (the rule of the phrase book, ft_1_22.AC5) the musician joins and plays it. So each new voice in the band is a part the student has read and knows from inside.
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

1. **He asks for nothing before he has taught the student a phrase of his own.** From then on his talk opens on the band until he has joined; "not now" is always one of the answers and leads to his other talk, but for the two times he has just heard the student (a wrong key in his part, an evening that fell apart): there it ends the talk.
2. **The beat:** three rounds of the steady beat trainer (ft_1_77) over the bass of his tune, its first half, its second half and all of it, at the student's own step of that trainer. A step his bass cannot ask gives way to the hardest one before it that it can, and the student's own row stays as it was; should none before it serve either, a harder step is asked and counts as it does in the trainer. A round counts when the trainer counts it; one that does not is played again and costs nothing. The rounds counted are kept when the student leaves between them. After a counted round the tune is heard over the beat just played. Where the teacher has the steady beat off, he goes straight to his part.
3. **His part:** the student picks the voice under the tune (the easier) or the tune, and Learn opens on it. Left halfway, it is remembered: he offers to go on where it stopped, or the other part. Learned, he says at once to let it rest: he hears it on another day.
4. **He hears it** once through, on the practice screen without its helps, as Kiur's checkup is. With a wrong key he says so and asks again, as often as the student likes, or opens it to practice first; clean, he is in the band, on the job whose part it was, for good.

Who learned a part some other way and has played it clean on a later day finds him joining at the next talk.

### The second musician, as built

The accordionist, `AX-3 provisional:` in every number. Meeting, part, hearing and joining are the fisherman's; what is theirs alone:

1. **They come because of the band** ("Events", point 6): first met on a day after the fisherman's evening was played (`meet.evening` in the character's file), as they heard it from the boat. They teach a waltz of their own first, as every character does (d169).
2. **They ask for the chords under their dance** (`asks: "dance"`), three rounds of "O Dear Augustin" that grow by a key a chord (`src/core/band/danceRound.ts`): the lowest key of each chord under the first half of the tune, its two outer ones under the second, all three under all of it. All sixteen bars of the last round stand in one row: in two the notes would be a third smaller. The student reads them from the staff over the scene and the accordion plays the tune in time, twice through, as in an evening.
3. **A round counts** when six of ten of its notes came in time, as for an evening; one that did not is offered again at once, one left early whenever the student comes back, and neither costs anything.
4. **A round pays** a point of reading a note, as an answer in an exchange does. It is no play of the chords part: a thinned part shows nothing about the whole one, so neither the practice log nor Learn hears of it.
5. **Their part** is the chords (the hand has them already), the tune, or the second voice. Once in the band they play the dance with the student whenever asked.

### The third musician, as built

The Tartu student with the clarinet, `AX-3 provisional:` in every number. What is theirs alone:

1. **They come with practice,** as the island's other visitors do, not because of the band: whom the student wins first is open. They teach the opening of "Gaudeamus igitur", then speak of the band.
2. **They ask for three new pages read at sight** (`asks: "sight"`): passages of First sight (ft_1_49), any music, at the student's own frame there. Nothing of the trainer can be set meanwhile but the click, no cover lies over the notes, and the teacher's daily passages count as they do in the trainer.
3. **A page counts** when it is played for the first time and six of ten of its notes were right on time (`pageRead`), as for an evening; its tick stands under the way back, and beside the ticks the number of notes the page needs, gold once they came. A page brought by a key stands a second before a key starts it, so a second tap does not spend the first look. One that did not count brings the next, the staircase makes that one easier when it should be, and the same page again is practice. The pages read are kept when the student leaves between them.
4. **A page is a first sight like any other:** its record, its pay and the frame that follows are the trainer's (d092).
5. **Their part** of "Ode to Joy" is the second voice, which a clarinet does best, or the tune.

### The fourth musician, as built

The birdwatcher with the flute, `AX-3 provisional:` in every number. What is theirs alone:

1. **They come with practice,** later than the Tartu student (90 minutes against 60). They teach "Cuckoo, Cuckoo", then speak of the band.
2. **They ask for three calls played back by ear** (`asks: "call"`, `BirdCallScene`): the opening of a tune about a bird sounds on their flute, its first note stands on the staff, and every other note is an empty place the student fills by finding its key. A wrong key says up or down, near or far; the note given may be played to start from and is no answer. No rhythm is judged: the lengths are the empty places' own.
3. **A call counts** when six of ten of its notes were found at the first key (`pageNeeds`), the measure of an evening; one that does not shows no tick, and another of the same round comes. The calls found are kept when the student leaves between them.
4. **The calls** are nine, three a round (`content/band/bird-calls.json`, rules `src/core/band/birdCall.ts`), all from the birdwatcher's own book. Every call of a round has more notes that move to another key than any of the round before (3 at most, then 4, then 7), and stops on a note of the home chord; `tests/content/birdCalls.test.ts` holds them to it.
5. **Their part** of "Aura Lee" is the tune, which a flute does best, or the second voice.

### The fifth musician, as built

The fiddler, `AX-3 provisional:` in every number. What is theirs alone:

1. **They come with practice,** later than the birdwatcher (120 minutes). They teach the line "Vårvindar friska" begins and ends with, then speak of the band.
2. **They ask for a second voice held against their tune** (`asks: "duet"`, `src/core/band/duetRound.ts`): the student reads the lower voice of "Washerwomen's Branle" from the staff over the scene while the fiddle plays the tune in time, twice through: its first eight bars, its last eight, then all sixteen. The voice is easy to read, two long notes a bar, for what is new is not to be drawn off it.
3. **A round** is played, counted, paid and offered again as under the accordionist's dance; `UNDER_TUNE` in `persuade.ts` names the askings played so.
4. **Their part** is that second voice, or the tune, which a fiddle does best.

### The sixth musician, as built

The lamp technician, `AX-3 provisional:` in every number. What is theirs alone:

1. **They come with practice,** last of the villagers (150 minutes). They teach "Sleep, Baby, Sleep", then speak of the band.
2. **They ask for a lullaby played softly** (`asks: "soft"`, `SoftScene`): the student reads a line of the "Coventry Carol" and plays it as they always do, *mf*, and then the same line softly, *p*, at their own pace. The second round asks another line so, the third the whole tune, soft from its second line to its end. The muted trumpet plays it first, soft where it says so (core_09.AC85).
3. **Soft is told against the student's own touch** (`src/core/band/softRound.ts`, `SOFT_RULES`): a key no louder than three quarters of the middle loudness of their own line, so it needs no measuring and holds for a child and on any keyboard (core_23). A keyboard whose touch is switched off sends one loudness for every press; it is not held to softness. Over each note a bar shows how loud it was, over the soft lines a dashed line how loud it may be; the bars are drawn against that own touch, red over the line, hollow for a soft key that came after a wrong one. At the end the count says how many came, and where that was too few how many it needed; so does a bird call's. Keys that have no touch (the computer's, the screen's) are never held to it.
4. **A round counts** when six in ten of its soft notes came at the first key and softly.
5. **Their part** is the second voice, or the tune.

### The seventh musician, as built

The oak spirit with the harp, `AX-3 provisional:` in every number. What is its own alone:

1. **It is there from early on** (30 minutes), as a character the student knows. Once it has taught a song, its talk opens on the band; what ails it goes first, as before.
2. **It asks for an old tune from memory** (`asks: "memory"`, `MemoryScene`, rules `src/core/band/memoryRound.ts`): the harp plays a line of "Greensleeves", the student reads it from the staff and plays it at their own pace; then its notes are gone, each an empty place, and the student plays the line again. A found note comes back to its place; a wrong key says up or down, near or far. Nothing sounds meanwhile that would tell the notes; the ear's button gives the line back to be heard and read, and then all of it is played from memory anew. Only wrong keys played from memory count, for the round and its pay. A tug is never from memory (d100); this is no tug.
3. **More is gone each round:** every other bar of the first line, then the whole line, then the first two lines, which begin alike, so what was kept for one serves the other. A line of the staff is a line of the tune.
4. **A round counts** when six of ten of the gone notes were found at the first key (`pageNeeds`), and is kept when the student leaves between two.
5. **Its part** is the chords, which a harp does best, or the tune.
6. **It never leaves its tree:** at an evening elsewhere its harp is heard and nobody is seen (`mayStandIn`), and on Saturdays it does not come to the plaza.

### The eighth musician, as built

The traveler with the guitar, `AX-3 provisional:` in every number. What is theirs alone:

1. **They come with practice,** last of all (180 minutes). They teach the first strain of "Suo Gan", whose lines ask and answer, then speak of the band. As one of the island they are no wanderer any more; a sailor is the visitor who turns up homesick or seasick now ([ft_1_37](ft_1_37-teacher-runs-the-cast.md), [ft_1_73](ft_1_73-ailments-and-moods.md)).
2. **They ask for answers to questions** (`asks: "answer"`, `AnswerScene`, rules `src/core/band/answerRound.ts`): the first two bars of one of their ballads sound on the guitar and stop away from home; the student makes up the two bars that answer, in the question's rhythm, at their own pace. Each right key writes its note, and at the end question and answer sound together on the guitar.
3. **Which keys are right** is what an ending of one's own takes ([ft_1_75](ft_1_75-endings.md) rule 4): a note of the key, at most a fifth from the one before, home in reach, the last one home. Beyond that no note stands three times running, so an answer is a tune; that sign is an arrow each way, for any other note will do. A small house stands over the place that has to be home. A key played along with the question only ends the listening, for nearly every key would be right.
4. **More is left to the student each round:** first the answer begins as the question does and only its second bar is missing; then all of it; then all of it with more notes, in a key with a sharp or a flat, so home is another note.
5. **A round counts** when every note was right at the first key, as an ending does: many keys are right, so the few that are not are what is learned here. The count at the end says how many came and that all are needed.
6. **The questions** are nine, three a round (`content/band/questions.json`), all from the traveler's own book, a pick-up left out and the last note held where the ballad runs on; home sounds in each; `tests/content/questions.test.ts` holds them to it.
7. **Their part** of "The Water Is Wide" is the chords, which a guitar does best, the bass or the tune.

### The ninth musician, as built

The border guard with the saxophone, `AX-3 provisional:` in every number. What is his alone:

1. **He is ready, and not on the island** ([ft_1_25](ft_1_25-world-state-and-presence.md) AC11): he comes once a teacher switches him on, or a power user brings him to the docks by hand. TODO(R4): put him on the island for everybody, with an evening of his own. Waits on the maintainer's word.
2. **He teaches a riff:** lines from the refrain of a dance tune of 1920, each waiting a beat before it comes in, then speaks of the band.
3. **He asks for the form** (`asks: "form"`, rules `src/core/trading/form.ts`), on the page where bars are traded ([ft_1_93](ft_1_93-trading-bars.md)), over the tune he plays in the band. The notes are the student's own; asked is what everybody in a band relies on: to come in in the first of one's four bars, to end on a note of the chord that sounds then, and to leave the other's bars free. A key up to a beat early belongs to the bar it was meant for. The chord's notes in the last bar stand in gold, for an answer ends on one of them.
4. **The rings say how each answer stood:** a coin where the form was kept; else what was missing, a whole bar's rest for a first bar left empty, a note in orange for an end off the chord (the note itself is orange too where it stands on the staff, not when it fell on the beat after), two bars to pause for playing on into his. A pennant over the third ring says how many are needed; the rings stand there before it begins.
5. **A round counts** with three answers of four, for one may go astray while the other three show the form is known. Three rounds win him; left before the end nothing is counted.
6. **His part** of "Swing Low, Sweet Chariot" is the tune or the second voice. Between his turns he speaks in riffs (`src/core/solo/riffTrade.ts`), over a walking bass in swing.

## Seats, and who sits in them

Decided (d380): friends are many, seats are few, and the student chooses who sits in them. Seats are won by skill shown to others. The band is never finished: it leans toward the characters and instruments the student is drawn to.

- **Seats** `AX-3 provisional:` the student and one musician at first, then two, then three (all four jobs taken).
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

### The first event, as built

The fisherman's evening by the fire on the knoll, `AX-3 provisional:` in every number. The scene a musician's evening is held in is `evening` in `content/band/musicians.json`, the rules are `src/core/band/evening.ts`; the save keeps the day agreed and the day it was played.

1. **He asks at the first talk after he has joined:** in three days, the tune the student won him with, the two of them. The student agrees or puts it off; nothing else follows from an answer.
2. **Until then** he offers to try the tune with the student wherever he stands. A try is played as the evening is and decides nothing.
3. **On the day** he is ready, and on any later one too: he kept the wood dry. Agreed to, the evening opens on the knoll at night, whatever the hour is.
4. **Playing together:** a bar is counted in, then the student reads their part from the staff at the foot of the picture and the harmonica plays the job it was won for, above or under it. The tune goes round twice without a gap, at the tempo the student learned the part at (half the tune's at least). No click sounds after the count-in and nobody waits: a missed note is not there, and is marked on the staff as in any play in time. In the last bar of the first round ↻ stands over the first note, where the eye goes next. The musician begins with the tune, not in the count-in. At the end the notes that came in time are counted until a press or a key: with ✓ where they held the tune together, else with ≥ and how many would have. Esc or the door leaves with nothing said; the evening then still stands.
5. **Did they stay together?** Yes with six of ten notes of both rounds in time: he would ask the student's band again, which makes him a host won. If not, he says they lost each other and offers it once more, as often as the student likes.
6. **It pays as two plays of the part in time** and is kept in the practice log as such.

This evening has one must and no wish. Wishes begin with the evenings that follow it.

### Evenings with wishes, as built

Every musician of the band can be a host, `AX-3 provisional:` in every number. Rules: `src/core/band/wishes.ts`; the place and the hour of each host: `evening` in `content/band/musicians.json`; the kind of a tune: `kind` in its `tune.meta.json` (sea, dance, quiet, feast).

1. **Who asks:** the musician the student talks to, once it is of the band; the fisherman only after the evening of his own tune. One evening at a time: while one is agreed nobody else asks, until a week past its day (its host may be one the student does not meet); it still stands then. A host asks again four days after its last evening. Whatever it asks, it still plays (the fisherman trades bars instead, ft_1_93) its own tune with the student when asked to.
2. **What is wished for** is shown in pictures on a card beside the line that speaks of it: a kind of tune, and, once the band has two seats, a musician by the instrument. At most one of the two is out of reach (AC4): a musician met but not won yet comes with a kind the student can play; else one of the band comes with a kind the student has no part of yet. A musician still to be won is asked for until it is won, the one furthest on the way first. Beyond that a host asks for the same kind, or the same musician, twice running only where there is no other, and of the rest for what the hosts' last wishes had least.
3. **The day** is in three days, or in six where something of it is yet to be won or learned. Until then the host shows the card with the days left, and offers the way to the band's page. From that day on it is ready whenever the student is.
4. **The band's page** shows the evening at its top (of two agreed, that of the host the student comes from, else the last agreed): the days left, the wishes, each with a box that is ticked once the band as it is set brings it (a musician who rests in every round does not count), and a chair for each musician who may come, in the colors of those who do. On the lines each musician has its chair, crossed out for one who has no seat that evening. The list of tunes shows the kind of each.
5. **The band comes as it is set in the room:** its tune, its jobs, its rounds, the student's fuller part. Where more musicians have a job than there are seats, the one wished for comes first, then the host, then from the tune down.
6. **Seats:** one musician beside the student at first, two once one host has heard the band, three once three have. The room still takes any number.
7. **The evening** is played as the fisherman's first is, in the host's place at its hour, three rounds instead of two, with all who come in the picture. Six of ten notes hold it together; then it is played, with all that was wished or without. A wish missed costs nothing; the host says that not all of it was there. Fallen apart, it is offered once more; left, it still stands.

Not built: a must beside the wishes (every evening is only to come and play), and a keepsake.

## The band in the room, as built

A page of the application's own look, `AX-3 provisional:` in its layout, opened from the stand in the room once a musician has joined. The rules of the seats are `src/core/band/seats.ts`, the page `src/game/BandScene.ts` over `src/core/layout/bandPage.ts`; the save keeps the tune, who has which job and whether the student reads the fuller part.

1. **A tune is four lines,** the tune on top and the bass at the foot, as on a score. Each says who plays it and shows its notes from the first bar to the last, in the color of whoever has it; faint where nobody does, with only the job's name. The student's own line has the switch between its plain and its fuller part (three heads on a stem).
2. **The student gives the jobs:** pressing a line offers the student, each musician who can do that job, and nobody. The student always has one job, and a musician one: whoever is put on a taken job trades places with the one who had it, if they can do each other's, else the other rests. A musician without a job stands under the lines and is given one from there. On the first visit each musician has the job it was won for and the student the first one free.
3. **The tunes** are all those written for the band, the easiest first; none waits for a level.
4. **Hear the band** plays the tune once as it is set, the student's part on the piano, a line running along the notes. Another job or tune is heard at once.
5. **Learn my part** opens Learn on the student's part, and is the one offered until the part is learned (then ✓ stands by the student's name). **Play with the band** opens it on the practice screen in Tempo mode, the musicians under it on their own instruments: the tempo buttons, a loop over some bars and one part's pay are as with any piece (rule 8), and the band button there sends the musicians out and calls them back. The first tempo is the one the student learned the part at. Left, both come back to this page.
6. **A musician plays the plain part,** and the fuller one of its job once the student has learned that (rule 6).
7. The musicians are named and heard, never seen (d354).

### Who plays when, as built

Step 2 of the conducting (rule 7), `AX-3 provisional:` in the number of rounds. The rules are `src/core/band/rounds.ts`.

1. **A tune has three rounds:** a beginning, a middle and an end. At the end of each musician's line stand three cells, ↻1 to ↻3, filled where the musician plays; a press sends it to rest or calls it back. So the student decides who begins, who joins and who ends. The rests belong to the job, whoever does it, and stay for every tune.
2. **The student plays in every round** (AX-0: more notes read), so theirs are only shown, pale and without a frame. A round nobody else plays in is the student's own: no click steps in for the band, so the beat is theirs to keep, and the click's button is there for who wants it.
3. **Heard:** the rounds follow one another without a gap, the one sounding framed, the notes of who rests in it faint. Where nobody rests the tune is heard once, for the others would be the same.
4. **Played:** on the practice screen each pass of the whole tune is the next round, ↻2/3 over its first bar, and it begins anew after the last. Between two passes stands the pass's score as always. Where only some bars are practiced everybody plays.

### Who gives the beat, as built

Step 3 of the conducting (rule 7), `AX-3 provisional:` in every number. The rules are `src/core/band/following.ts`, the clock is the following clock of [core_01](core_01-tempo-mode.md) (AC12).

1. **A switch on the band's page,** a guitar that goes after a note: the band keeps the beat, or it takes the student's. It is kept with the room, and the practice screen's way to play changes it for the visit; how the student plays alone stays as they chose. In Wait mode the band is out, and it is back with the next way to play, unless the student sent it out. Nothing locks it: an uneven beat is heard in the band, which is the lesson (AX-2: feedback that is the music itself).
2. **The first key begins,** with no count. Only a part that begins with a rest is counted in, for the others play before it.
3. **Each note of the band hangs on the student's nearest one,** as musicians do who go with a soloist (Antescofo calls it tight). What falls together with a note of the student's sounds with that key and never before it, so the band waits as long as the student does. Notes a musician would join in one breath are parted there. What lies between two of them runs at the pace just played. What the student has gone past stays silent.
4. **The pace leans half way to the last gap** at each key and may leave the set tempo by half (`LEAD_RULES`). Tried on a simulated player who is steady, slow, fast, slowing down, wavering and stopping, with 20 and 45 ms of a hand's own unevenness: at the keys the band is 3 ms off where the following clock alone was 30 to 530; between them 30 to 65 ms with a steady beat. A pace that leaps the whole way each time shakes twice as much.
5. **A practiced section goes round at the pace it was left at,** and the band begins no lap before the student does.
6. **The play is judged and paid as with the following clock:** no note is missed, and the pace really played counts.

Not yet: at an evening with a host the band still keeps the beat; the student does not count the band in; how even the beat was is heard, not shown.

### Who gives the chords, as built

Step 4 of the conducting (rule 7), `AX-3 provisional:` in every number. The rules are `src/core/band/ownChords.ts` and `chordPlay.ts`, the page is `OwnChordsScene`, opened from the band's page where the student has the chords and somebody the tune.

1. **The tune stands on the staff, with an empty place under it for each chord,** where the tune's written chords change. A gold band on the lower staff shows the place asked for, as wide as the notes of the tune it has to carry. A musician plays the tune up to that place and waits; the chord given sets it off to the next one, at a pace that leans toward the student's. A pause to think slows nothing.
2. **Any keys are a chord.** A whole chord is that one, in any position. One or two keys stand for a chord of the key that has them, over the lowest one, and of several such for the one the tune fits, so a single finger is enough to begin with. Keys that make no chord known are played as they are. Keys pressed within a quarter of a second belong together, and while one of them is held a small hand has half the chord's time for the others.
3. **The bass and the second voice go with it:** the bass has the same step of the chord it has in the written one, the second voice the nearest note under the tune that does not rub. Where the student finds the written chord, the parts are as they were written.
4. **What is heard is shown,** at once and without a word: the tune's notes that lean on the chord are green where they belong to it and violet, with the chord's own note and a zigzag between the two, where they lie a half step apart; else they stay in ink. A chord is no answer to a question: none is refused, and there are many that fit.
5. **The student's chords are written** on the lower staff with their names over the tune, and kept for each tune. The next time they are read from there and played again, or others are given. A press on a place, or an arrow key, goes there, so one chord is changed and the rest stay; a key that begins the tune anew after its end, or ends the listening, changes none. They can be heard in time, with the chords on the piano.
6. **Choosing pays nothing** (rule 8).
7. **The band keeps them.** Where the student has the tune and gave it chords before, a switch on the band's page has the others play those: whoever has the chords strikes or breaks each one as the written one, on the keys nearest to it, and the bass and the second voice go with it. The lines on the page show it, the practice screen plays it and names it over the staff, and an evening with wishes hears it. With the student's beat switched on too, the tune, the beat and the chords are all theirs, which is a first form of step 5; the full one is below. A second voice or a bass of the student's own is read as it is written, so there the written chords hold.

Not yet: the student may split a place in two.

### Tune and chords with both hands, as built

Step 5 of the conducting (rule 7), `AX-3 provisional:` in its details. The rules are `src/core/band/bothHands.ts`, `withOwnChords` in `ownChords.ts` and `playedSeats` in `seats.ts`.

1. **A switch on the student's line of the band's page,** two hands beside the fuller part's sign, there while they have the tune: the chords become theirs too, so two lines carry "you". Whoever sat on the chords stands with those who rest and is back on them when the switch goes off; anybody else picked for the chords switches it off. The second voice and the bass play on. It works with nobody won for the chords as well, and is kept with the room, also while the student does another job for a while.
2. **It is a piece of its own,** made at build time beside the eight parts: the written tune in the right hand, the written chords in the left, plain or fuller, at the lowest level it fits and never under either part's. So it is learned, judged, starred and paid as any piece is.
3. **The left hand stays under the tune.** The parts were written for two players and meet on a key here and there: the left hand leaves out a key the tune has, has just let go or strikes within half a beat, and a chord or a figure's key that lies wholly in the tune's way goes an octave down, for the rest of the bar too. No chord is lost.
4. **With the student's own chords** (the switch of step 4) the left hand plays those, and the other musicians go with them. With nobody on the other parts the song's own band is not offered then, for it has the written chords. Learn teaches the written ones. A play with their own chords earns as a pass of the piece, but its bars say nothing about how well the written ones are known, so they are not kept as the piece's.

With the student's beat switched on as well, the tune, the beat and the chords are theirs and the band answers: step 5 whole.

Not yet: at an evening with a host each still has one job, so there the student plays the tune alone and the chords' musician the chords. Under Dear Augustin's fuller chords nobody has the first beat without a bass.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | One tune written in four parts, a part for each job at two levels; a musician of today (fisherman, oak spirit, traveler) joins by its part being learned; the band kept in the save | large |
| 1b | Built but for its keepsake. The first event: the fisherman asks for an evening at the knoll's fire in three days, with his harmonica and a sea song; one seat beside the student | medium |
| 2 | Built. The band plays: the tune with a beat, each musician on the job the student gave, the student on one part (step 1) | large |
| 3 | Built. Who plays when: the rounds set out as a picture and heard at once (step 2) | medium |
| 4 | The first villagers with their instruments, each with its character: the cast is in [band-cast.md](../architect/band-cast.md); the accordionist, the Tartu student, the birdwatcher, the fiddler, the lamp technician, the oak spirit and the traveler can be won, and the border guard once he is on the island | large |
| 4b | Built but for keepsakes. Evenings with wishes: every musician of the band asks for an instrument and a kind of tune, and the band comes as it is set in the room | large |
| 5 | Built. The band follows the student's beat (step 3), and their chords on a page of their own (step 4). The band plays those chords under the student's tune, in the room and at evenings with wishes. The student plays tune and chords with both hands (step 5) | large |
| 6 | More tunes (written: a sea waltz, a polka, a jig, a renaissance dance, a slow song, an old ballad, a lullaby, a hymn-like classic theme, a sleigh song, a waltz, a love song and a spiritual in swing, four of them with a plain part of level 1 or 3), fuller parts; the whole band on the plaza on Saturdays is built ([ft_1_82](ft_1_82-characters-hum.md) rule 19), the student's own part there is not | large |

- TODO(R4): a look at the staff before the count-in of a round under a musician's tune (the chords of a dance, a second voice); now it begins at once.
- TODO(R4): show on the practice screen who of the band plays in this round, by the musicians' small signs beside ↻2/3.
- TODO(R4): have the tunes heard by a person, so far only their notes were read.
- TODO(R4): the tune over the beat of his rounds sounds on the piano; let it be his harmonica (`audio.musicians`).
- TODO(painter, R2): a keepsake of the evening by the fire for the room (point 6 of the events).
- TODO(painter, R4): the band's picture on the stand (`bandPage` in `standArt.ts`) is a first sketch from shapes.
- TODO(painter, R4): the pearl button (`pearl-button` in `prizeArt.ts`), the accordionist's prize, the pencil (`pencil-stub`), the Tartu student's, the eggshell (`blue-eggshell`), the birdwatcher's, the rosin (`rosin`), the fiddler's, and the lamp's prism (`lamp-prism`), the technician's, the tuning fork (`tuning-fork`), the traveler's, and the whistle (`signal-whistle`), the border guard's, are plain first pictures.
- TODO(painter, R4): the pictures of the wishes (`wishShapes.ts`: nine instruments, four kinds of tune, the calendar's leaf) are first sketches from shapes; the adventure's own are to be pixel art.
- TODO(painter, R4): the traveler has no guitar in hand yet.
- TODO(painter, R2): the net over his rounds (`net` in `paint/ailmentPictures.ts`) in its steps from sunk to hauled, not only down and up.
- NEEDS-HUMAN: read the Estonian of what he says about the band (`talk.fisherman.band.*`), and all of the accordionist's (`talk.accordionist.*`), the Tartu student's (`talk.scholar.*`), the birdwatcher's (`talk.birdwatcher.*`), the fiddler's (`talk.fiddler.*`), the border guard's (`talk.border-guard.*`), the technician's (`talk.technician.*`), the traveler's (`talk.traveller.*`) and the oak spirit's of the band (`talk.puuvaim.band.*`), with what they say about their evenings (`talk.*.wish.*`, `talk.wish.*`).
- IDEA: "Kungla rahvas" (K. A. Hermann, died 1909, words F. Kuhlbars, died 1924, both free) as the band's Estonian tune, once a printed score old enough to be free gives its notes; no open score file of it was found.
- IDEA: the band the student has heard as the music of the main menu.

## Acceptance criteria

- **ft_1_83.AC1** A game begins with no band; a musician joins only after the student has played its part clean on a later day than it was first shown, and never leaves the student's band. Built for the fisherman, the accordionist, the Tartu student, the birdwatcher, the fiddler, the lamp technician, the oak spirit and the traveler.
- **ft_1_83.AC2** Any set of musicians won, each on any job its instrument can do, plays the tune with no two parts clashing (a test over every combination).
- **ft_1_83.AC3** Two games in which other musicians were won, or got other jobs, play the same tune differently.
- **ft_1_83.AC4** An event asks for something the student can do and at most one thing within reach; played, it leaves its host among those who would ask again; not played by its day, it moves to a later one and takes nothing. Built for the evenings of all eight musicians.
- **ft_1_83.AC5** Seats limit only who plays at an event: no piece, part, musician or place is closed by them, and the room takes any number of the musicians persuaded. Built for the room and for evenings with wishes.
- **ft_1_83.AC6** The student sets in which rounds of a tune each musician plays; the band is heard and played with in just those rounds, one leading into the next, and begins anew after the last. Built for the room.
- **ft_1_83.AC7** The tune is heard over the other parts, whoever plays which: a chord is as loud as one note, the parts under the tune are softer than it, and a firm musician holds back there (`JOB_LEVEL` in `playing.ts`, `AX-3 provisional:` numbers).
- **ft_1_83.AC8** Where the student gives the beat, a note of the band that falls together with one of theirs sounds with that key, however late or early it comes; the band plays between two keys at the pace just played, leaves out what was gone past, and plays on by itself after the last. The switch is on the band's page and kept.
- **ft_1_83.AC9** Under a tune of the band the student gives each chord with any keys, one of them at least; the band waits for it, then goes on with the bass and the second voice on that chord, whatever it is, and inside their own keys. The chords given are kept, stand on the staff the next time and can be heard in time.
- **ft_1_83.AC10** Where the tune rests on the chord given its notes are green, where they rub a half step apart both are violet and joined by a zigzag; the chords a tune is written with never rub.
- **ft_1_83.AC11** Where the student has the tune, a switch on the band's page has the musicians play the chords the student gave it, each whole and no key twice at once, in the room, on the practice screen and at an evening with wishes; switched off, or with no chords given, the written ones.
- **ft_1_83.AC12** Where the student has the tune, a switch on the band's page gives them its chords too, as a piece for both hands: the tune whole, every chord under it, on no easier level than either part. The chords' musician rests, the others play on, and with the student's own chords switched on the left hand plays those. Switched off, everybody is back as before.
