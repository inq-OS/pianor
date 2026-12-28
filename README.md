# Pianor

**Learn to read music and play the piano, one game at a time.** Pianor is a piano-learning game for beginners, children and adults alike. You plug a USB-MIDI keyboard into your computer, read real staff notation on the screen and play it on real keys. Around the lessons is a small point-and-click adventure on Keri, an island off the north coast of Estonia, drawn in the pixel-art manner of the early 1990s adventure games.

![The main menu: the players on a scroll with the piece maker, the teacher's hat and the admin gear above them, Keri's lighthouse and the sea](public/readme/main-menu.png)

## How Pianor teaches

Pianor is built on one rule: every part of the game has to make the student read and play more, or better. The game is there to bring the student back to the piano, not to replace practice.

- **You read real notes.** The staff is the main view, with big, clear notes.
- **The music waits for you.** In Wait mode the cursor waits on each note until you press the right key, so a beginner is never rushed. When you are ready, Tempo mode keeps the beat and scores each note by its timing.
- **Mistakes tell you something.** A wrong key shows on the staff by name, beside the note you should have played, and the game tells apart the right letter in the wrong octave, a neighbouring key and another letter.
- **Honest feedback.** The game says what happened ("91% right the first time", "wrong keys: 1"), never empty praise and never shaming. Stars, XP and levels all come from what you actually played.
- **Repetition, without punishment.** Rewards ask for many clean repetitions. A lost round still earns XP, and nothing you earned is ever taken away.
- **Learn a piece in small steps.** A new piece is played to you once, then learned bar by bar: one bar, then two, then four, each played perfectly once before the next appears.
- **Symbols, not sentences, while you play.** The staff carries the feedback (colours, a note name, a number); words wait for the score screen.
- **Nothing is locked.** Levels and stars show where you are; they never close a piece, a trainer or a kind of notation.

<table>
<tr>
<td><img src="public/readme/practice.png" alt="The practice screen: two lines of music on parchment, the notes played right in green, a wrong F sharp shown beside the awaited note, a row of icon buttons below"></td>
<td><img src="public/readme/results.png" alt="The score screen: stars, the share of notes right the first time, wrong keys, XP and level"></td>
</tr>
<tr>
<td><em>Practice: notes played right turn green; a wrong key shows by name beside the note you should play. The dotted lane above the staff shows the beat.</em></td>
<td><em>After a piece: stars, notes right the first time, wrong keys and XP.</em></td>
</tr>
</table>

## What you can do

### Learn, play and practise pieces

- **About 280 pieces**, original and public domain (folk songs, classics such as Ode to Joy, studies from old teaching books and short exercises), each with its grade of difficulty. A student without a teacher's plan finds one piece suggested to play next.
- **Every piece has a map with four stages:** *Notes* (the right keys, bar by bar), *Pulse* (an even beat at your own pace), *Tempo* (up to the written speed) and *Performance* (the whole piece, nothing waiting for you). Side quests branch off it, such as finding the wrong note by ear or putting back notes missing from the staff.
- **One or two hands**, each hand alone or both on a grand staff.
- **Practice tools:** a metronome with count-in, a lane that shows the beat beside the notes, looping a section, a slower start that speeds up step by step, note names, finger numbers and key hints. Aids that do the reading for you cost a share of the piece's XP.
- **Longer music is a song made of pieces:** learn it part by part, then play it whole.

![The map of a piece lying in the student's room, with the stages Notes, Pulse, Tempo and Performance along a path](public/readme/piece-map.png)

### Theory lessons and trainers

- **A lesson book** covers 160 of the 175 topics in the game's catalogue of piano theory, from the black keys in twos and threes to chords, forms and ornaments. Each lesson shows, lets you copy, warns of the usual mistake, lets you try, and ends in something played on the keys. What you learned is asked again days later, just before it fades.
- **Trainers** for the skills around the pieces: note names, first sight (a new passage composed on the spot), rhythm, touch (staccato, legato, portato), playing by ear, scales and chords, transposing, and an interactive circle of fifths.
- **For very young players** the teacher can switch on coloured notes and keys that light up after a wait. The colours fade as each note is learned, until the ordinary printed staff is left.

![A theory lesson on triads: major and minor chords on the staff with their half steps counted, and the next key lit on a keyboard below](public/readme/lesson.png)

### Play with a band

- **Backing tracks:** a guitar, double bass or piano plays the chords of a song from the book, or a track you put together yourself, in styles from walking bass to bossa nova and tango. The staff shows which notes fit the chord, the game can trade four bars with you, and the band can play under a piece while you read it.
- **Your own band:** the characters of the island join you one by one, each when you can play their part. You decide who plays the tune, the second voice, the chords and the bass, and in which rounds.

<table>
<tr>
<td><img src="public/readme/backing.png" alt="The backing track screen: four chords, C, G, A minor and F, over a staff with the notes that fit them"></td>
<td><img src="public/readme/band.png" alt="The band screen for Ode to Joy: the student has the tune, the fisherman the second voice, the accordionist the chords, the traveler the bass"></td>
</tr>
<tr>
<td><em>A backing track: the chords, and the notes that fit them.</em></td>
<td><em>The student's band: who plays what, and in which rounds.</em></td>
</tr>
</table>

### See where practice goes: statistics and analysis

Every bar you play is logged, and Pianor turns the log into advice.

- **Analyze** marks the bars of a piece that keep going wrong, shows how each one improves over time, and offers to practise the weakest sections at a suggested starting tempo that climbs back to full speed.
- **Piece stats** for every player and piece: plays, how often it was played well, accuracy, timing and fastest tempo, with a graph of every play.
- **A stats pane** beside the staff shows the latest plays and their trend while you practise.
- **Six skills** (reading, rhythm, technique, ear, theory and pieces) each have a level of their own, and together they make the player's rank.

![The Analyze screen: the bars that need work highlighted on the staff, a graph of one bar over time, and buttons to practise them at 80%](public/readme/analyze.png)

### The engine under the game

Most of what Pianor knows lives in a plain TypeScript core that needs no screen or piano, so it is tested on its own. Three parts of it do more than a game usually does.

**A difficulty estimator.** Every piece, bar and phrase gets a difficulty on one scale of 1 to 100 in five grades, Beginner to Master, worked out from the notes alone and explained in eight parts that add up to the score: tempo, rhythm, leaps, hand shifts and range, reading (accidentals, key signature, both clefs), texture (chords, hands together, voices, graces), structure and length. It can score any passage you pick, including the jumps across the seams (part A played straight into part C), names the hardest bars, and warns when a number a person wrote down is far from what the notes say. It also learns:

- from the bars real players keep missing (the **measured** difficulty of a bar, from the practice log), and a calibration tool that fits the weights to exported logs;
- from graded sets of music (see [the research behind it](#the-research-behind-pianor); a set with a research-only licence is kept private and never shipped).

Authors see it in the piece preview, which tints every bar of the staff by how hard it is and breaks the score into its parts; students see the grade and stars on a piece's card.

![The piece preview's difficulty panel: the score of a Burgmüller étude split into its eight dimensions, every bar tinted by heat, a passage picked by bar numbers, the staff tinted to match](public/readme/difficulty.png)

**A model of what the student knows.** Every bar played, trainer answer, lesson step and test is evidence on a topic of a learning graph. Each topic has a mastery ladder that never goes down, six skill axes (reading, rhythm, technique, ear, theory, repertoire) are drawn as a radar chart on the player's card, and recall cards are scheduled with the FSRS algorithm, so what was learned is asked again just before it fades, answered on the keys, with the rating derived from how the answer went and never asked of the student.

**Practice analysis and automatic fingering.** Every bar played is logged. A fingering search suggests fingers for both hands, chords included, and the same hand model feeds the estimator.

### The teacher

Parents and teachers get their own screen behind the academic hat on the main menu, locked with a password (a child lock).

- See each player's **week**: the pieces, the bars that go wrong, the days played.
- Set each player's **curriculum**: the pieces to learn, with a deadline and a priority, or hand out a **plan** (an ordered road of lessons, pieces and tests that the student sees as a chart on the room's wall).
- See for each piece the **level** the student has reached, the goal, the trend and how far off the goal they are.
- Choose the **test days** or order a test for later today.
- Write your own lessons in the **lesson studio**, on a picture of the student's screen, give them to a student, or teach from it live with a pen. The studio is still growing.
- Choose which characters visit each player, and which helps are switched on.

In the game the teacher is a character too: when a deadline or a test day comes, she arrives by boat for a check-up on the piece, and Kiur, the student's bird companion, reminds them what to practise and asks the day's recall cards from the student's shoulder. Parents and teachers get plain, compact screens; the painted look is for the children.

![The teacher's screen: the week of one player, with every bar of three pieces marked as right, missed or not played, and the due dates](public/readme/teacher.png)

### Keri island: an adventure around the lessons

The student has a room in a house on Keri, with a piano and windows to the sea; through the door lies the island. Its places are painted pictures you can visit, among them a knoll with a bonfire, the docks, a crossroads and the village plaza at the foot of the lighthouse. Characters come and go there, such as an oak spirit, a fisherman and an accordionist, and everything you do with them is music:

- **Learn their tunes**, then meet them in a **musical exchange**: the character asks with a phrase, and you read and play the phrase that answers it.
- **Play together:** a round for two, a song sung by turns, a tune split between you, four bars traded over piano and bass.
- **Help them:** when a character is unwell or in trouble, playing puts it right, for example by moving a tune to another key or finding washed-off notes by ear.

<table>
<tr>
<td><img src="public/readme/room.png" alt="The player's room: a piano, a portrait, the player's rank shield, the telephone, a stove, windows to the sea, and the map of a piece in the corner"></td>
<td><img src="public/readme/map.png" alt="The map of Keri island with its lighthouse, houses and harbour"></td>
</tr>
<tr>
<td><em>The player's room. The shield on the wall shows the player's rank, the sheet in the corner the piece being learned.</em></td>
<td><em>The map of Keri.</em></td>
</tr>
<tr>
<td colspan="2"><img src="public/readme/knoll-talk.png" alt="A painted scene on Keri: the spirit of an old tree speaks to Kiur by a campfire on a knoll above the sea"></td>
</tr>
<tr>
<td colspan="2"><em>The knoll: the spirit of the old tree talks to Kiur, then teaches a phrase and asks its questions.</em></td>
</tr>
<tr>
<td colspan="2"><img src="public/readme/plaza.png" alt="The village plaza at sunset, with the accordionist, the traveler and the fisherman standing round the flower bed below the lighthouse"></td>
</tr>
<tr>
<td colspan="2"><em>A Saturday evening on the plaza, when the student's band plays there.</em></td>
</tr>
</table>

The sky over Keri follows the real time of day. Each day has its own wind and rain, which are seen, heard and change what is played, and on some evenings the characters make music together. A first-run tour walks every new player through the room and the practice screen.

### Make your own pieces: the piece maker

Write music by clicking notes onto a staff, or play them in from the piano, freely or in time with a click. The piece maker handles one or two hands, rests, sharps and flats, ties, dotted notes, repeats and finger numbers (it can suggest fingering too), and plays back what you wrote. Your pieces are playable in the game straight away, with XP like any other piece, and can be saved to a file and loaded again. They stay private on your computer.

![The piece maker: a grand staff with three bars entered for both hands, and the editing tools below](public/readme/editor.png)

### Bring in sheet music: the import tools

- **From a MusicXML file** (`.musicxml` or `.mxl`, the format most notation programs export): `npm run piece:import -- <file>` turns it into a Pianor piece.
- **From a scan, a photo or a PDF of a printed sheet:** `npm run piece:photo` reads it with [Audiveris](https://github.com/Audiveris/audiveris), a free music-recognition program you install separately, and lists the bars you should check by hand. The piece maker can import a photo too.

Imported pieces of music you do not own the rights to stay private on your computer.

### Several players, two languages, any screen from the piano

Each player has their own room, progress and settings, saved in the browser on your computer, and can lock them with their own password or PIN. The game speaks Estonian by default and also has English; each player chooses in the settings. It works offline, needs no account and keeps everything on your computer.

**You can stay at the piano.** Press its two lowest keys together and every button on the screen gets a note on a small staff; play that note to press the button. With a mouse, a right click (a long press on a tablet) opens a round bubble of what can be done with the thing under the pointer.

**Something wrong?** The small beetle on every screen (or F8) keeps a report with a picture on your computer. It goes nowhere until a person chooses to open it as a GitHub issue.

## What you need

- **A USB-MIDI keyboard.** The reference keyboard is the Yamaha EZ-220 (61 keys). A piano the game does not know gets a short setup that finds out its keys, lights, sound and delay. So far this is tested with simulated pianos only. A piano without a cable can be tried through the microphone; this is experimental and best with single notes. You can also try Pianor without one, with the on-screen piano or your computer's keyboard.
- **A computer with Chrome or Microsoft Edge.** Pianor uses Web MIDI to hear the keyboard, which only Chromium-based browsers support. The target is an ordinary laptop with a 1920x1080 screen.
- **Node.js 24 or newer** to build and start the game (until a ready-made download is available).

## Start playing

A ready-to-run Windows download (unzip and double-click, no installation) is being prepared. Until then, you start Pianor from its source:

1. Install [Node.js](https://nodejs.org/) 24 or newer and [Git](https://git-scm.com/).
2. Get the game and its parts:
   ```
   git clone https://github.com/inq-OS/pianor.git
   cd pianor
   npm install
   ```
3. Plug in your keyboard, then start the game:
   ```
   npm run start:local
   ```
   This builds the game and opens it full-screen in its own Edge or Chrome window. It runs entirely on your computer, with no internet needed after `npm install`. The first start takes a few minutes, because it paints the island's pictures; later ones reuse them.
4. Type the first player's name, and play.

**In English:** the game starts in Estonian. Each player can switch to English (EN) in the settings, or open `http://127.0.0.1:4173/?lang=en` in Chrome or Edge while `npm run start:local` is running (players saved there are kept apart from the full-screen window's).

**No keyboard at hand?** Add `device=virtual` to the address (`?device=virtual&lang=en`) to use a simulated keyboard, or press the keys button to show the on-screen piano. `npm run demo` lets the game play itself so you can watch how it works.

The teacher's screen and the admin page are locked with the password `pianor` until you change it. This is a child lock, not real security.

## Project status

Pianor is in active development. Learning and practising pieces, the theory lessons, the trainers, the backing tracks, statistics, the teacher's screens, the piece maker and the import tools work today. Still growing are the adventure on Keri, the student's band, the lesson studio and the last 15 theory topics. Most pieces suit a student past the first steps; there are still few for the very first weeks. Most of the game is tested with a simulated keyboard, and much of the newest part has not yet been played on a real one.

## For developers

Pianor is written in TypeScript with [Phaser](https://phaser.io/) and runs in the browser; the game rules live in plain TypeScript, tested without a piano or a screen. A simulated keyboard and a scripted player mean you can develop and test without the hardware.

```
npm run dev       # development server
npm run check     # typecheck, lint, unit tests, docs check
npm run test:e2e  # end-to-end tests in a real browser
```

Start with [`docs/architecture.md`](docs/architecture.md), the feature list in [`docs/features/FEATURES.md`](docs/features/FEATURES.md) and how pieces are written in [`docs/authoring/AUTHORING.md`](docs/authoring/AUTHORING.md). Coming from C or C++? [`docs/web-for-c-developers.md`](docs/web-for-c-developers.md) explains the toolchain in those terms. [`docs/commands.md`](docs/commands.md) lists every command, [`CLAUDE.md`](CLAUDE.md) the project rules.

## The research behind Pianor

Many of the game's rules come from published work. These are the sources it leans on most; the numbers in the game are often our own, so any mistake in applying them is ours too. The [research library](docs/knowledge/research-library.md) lists every paper, dataset and tool we read, with what we used, what we did not, and why.

**Methods the game runs on**

- **Fingering:** the ergonomic model of [Parncutt, Sloboda, Clarke, Raekallio and Desain (1997)](https://doi.org/10.2307/40285730), with refinements by [Jacobs (2001)](https://doi.org/10.1525/mp.2001.18.4.505) and the chord fingering of [Al Kasimi, Nichols and Raphael (2007)](https://zenodo.org/records/1415880).
- **When to ask again:** the [FSRS](https://github.com/open-spaced-repetition) scheduler by Jarrett Ye and the Open Spaced Repetition contributors. The idea that harder work also refreshes the easier skills inside it is Math Academy's.
- **Which note to ask next:** learning from misses and answer times, after [Mettler and Kellman (2014)](https://doi.org/10.1016/j.visres.2013.12.009).
- **Composing new phrases:** Markov chains with constraints by [Pachet, Roy and Barbieri (2011)](https://doi.org/10.5591/978-1-57735-516-8/ijcai11-113), the key profiles of [Krumhansl and Kessler (Krumhansl 1990)](https://doi.org/10.1093/acprof:oso/9780195148367.001.0001) and a small form of [Pearce's IDyOM (2005)](https://openaccess.city.ac.uk/id/eprint/8459/). Joining phrases into solos borrows from [Zhao and Xia's AccoMontage (2021)](https://arxiv.org/abs/2108.11213).
- **How hard a piece is:** the work of Pedro Ramoneda and colleagues on [difficulty classification](https://arxiv.org/abs/2306.08480) and [explainable difficulty](https://arxiv.org/abs/2408.00473). The scale above Beginner is fitted to the levels in their CIPI dataset, which is not shipped.
- **Reading a recording:** Spotify's Basic Pitch model by [Bittner, Bosch, Rubinstein, Meseguer-Brocal and Ewert (2022)](https://doi.org/10.1109/icassp43922.2022.9746549), in an experimental tool beside the game.

**Studies that shaped how it teaches**

- Clean repetitions matter more than time or the number of runs: [Duke, Simmons and Cash (2009)](https://doi.org/10.1177/0022429408328851). Doing well in practice is a weak sign of what stays: [Soderstrom and Bjork (2015)](https://doi.org/10.1177/1745691615569000).
- A piece is heard before it is learned: [Goins (2006)](http://hdl.handle.net/2152/12981).
- Coloured notes are only a step towards the plain staff: [Rogers (1991)](https://doi.org/10.2307/3344609).
- The simulated students that test the game learn, forget and slip after [Wiseheart, LaPlume and Chae (2017)](https://doi.org/10.1371/journal.pone.0182986), [Heathcote, Brown and Mewhort (2000)](https://doi.org/10.3758/bf03212979), [Savion-Lemieux and Penhune (2004)](https://doi.org/10.1007/s00221-004-2085-9), [Tatel and Ackerman (2025)](https://doi.org/10.1037/bul0000481) and [Guðmundsdóttir (2010)](https://doi.org/10.1177/0255761409351342).

**Scores and data:** the [Mutopia Project](https://www.mutopiaproject.org), [PDMX](https://zenodo.org/records/15571083) (Long, Novack, Berg-Kirkpatrick and McAuley, 2024, CC BY 4.0) and [IMSLP](https://imslp.org) gave public-domain scores for the game and for measuring difficulty. The [Weimar Jazz Database](https://jazzomat.hfm-weimar.de/) and the corpora of the [Digital and Cognitive Musicology Lab](https://github.com/DCMLab) were used for counting and checking only; none of their files are in the game.

## Licence and credits

The code is MIT licensed (see [`LICENSE`](LICENSE)). Every piece is original or in the public domain, and records its source and licence in its own file.

**Copyright: the European Union is our baseline.** We call a piece of music public domain when it is free in the EU: every writer of it died over 70 years ago. Other countries have other terms, and it is up to you to follow the law where you live. This is not legal advice.

If you are in the **United States**:

- A work published less than 95 years ago can still be protected there, even when it is free in the EU.
- Copying, sharing, recording or performing such a work in public can need the rights holder's permission.
- Pieces in this repository that we know to be protected in the US: **none**. Any such piece will be named here, so you can leave it out.

Weather over the island: optional patterns from the open records of **NOAA**; the optional real weather is **weather data by [Open-Meteo.com](https://open-meteo.com/)** (CC BY 4.0).

Piano sound: **Salamander Grand Piano by Alexander Holm** (Yamaha C5), licensed CC BY 3.0. Guitars and double bass of the backing tracks: **Shinyguitar and Meatbass by Karoryfer Samples** and the **Spanish classical guitar and hand percussion by FreePats** (CC0). Harmonica and harp in the scenes' music and the saxophone of the backing tracks: **VCSL, the Versilian Community Sample Library** (CC0); accordion: **Button Accordion HN by FreePats** (CC0); clarinet, flute, fiddle and muted trumpet: **VSCO 2 Community Edition by Versilian Studios (Sam Gossner) and Ivy Audio (Simon Dalzell)** (CC0). Other art and sound sources are listed in [`docs/assets.md`](docs/assets.md).
