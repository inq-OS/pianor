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
- **Learn a piece in small steps.** A new piece is learned bar by bar: one bar, then two, then four, each played perfectly once before the next appears.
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

### Play and practise pieces

- **A growing library** of original and public-domain pieces (folk songs, classics such as Ode to Joy, and short exercises), ordered in levels from the right hand in C position upwards.
- **One or two hands.** Two-hand pieces are drawn on a grand staff, and playing both hands together earns a bonus.
- **Practice tools:** a metronome with count-in and a beat lane that shows the beat beside the notes, looping a section from bar A to bar B, starting slower (a tempo percentage) and speeding up step by step, optional note names and finger numbers, key hints on the on-screen keyboard (a hint costs a share of the piece's XP), and an on-screen keyboard you can hide so the student reads only from the staff.
- **A right-click bubble instead of menus.** A right click (a long press on a tablet) opens a round bubble of what can be done with the thing under the pointer; each screen pins only its few most-used actions in a slim strip, and a backpack sits in the top-right corner. Menus also work from the PC keyboard (arrows, Enter, Esc).
- **Learn a new piece bar by bar:** the game adds a bar or two at a time, follows the student's own pace, and lets a two-hand piece be learned with the hands apart. Longer music is kept as a **song** made of short pieces.
- **Trainers** for the skills around reading: a note-name trainer (find the note shown on the staff), an ear trainer (hear one or two notes and find them on the keys), scales and chords (play a scale or triad, build a chord from its name, name a chord), an interactive circle of fifths that regrows into a chord wheel for the chords of a key, and a lesson book of short theory lessons, each ending in something played on the keys. A first-sight trainer composes a passage you have never seen, on the spot.

### See where practice goes: statistics and analysis

Every bar you play is logged, and Pianor turns the log into advice.

- **Analyze** marks the bars of a piece that keep going wrong, shows how each one improves over time, and offers to practise the weakest sections at a suggested starting tempo that climbs back to full speed.
- **Piece stats** for every player and piece: plays, how often it was played well, accuracy, timing and fastest tempo, with a graph of every play.
- **A stats pane** beside the staff shows the latest plays and their trend while you practise.

![The Analyze screen: the bars that need work highlighted on the staff, a graph of one bar over time, and buttons to practise them at 80%](public/readme/analyze.png)

### The engine under the game

Most of what Pianor knows lives in a plain TypeScript core that needs no screen or piano, so it is tested on its own. Three parts of it do more than a game usually does.

**A difficulty estimator.** Every piece, bar and phrase gets a difficulty on one scale of 1 to 100 in five grades, Beginner to Master, worked out from the notes alone and explained in eight parts that add up to the score: tempo, rhythm, leaps, hand shifts and range, reading (accidentals, key signature, both clefs), texture (chords, hands together, voices, graces), structure and length. It can score any passage you pick, including the jumps across the seams (part A played straight into part C), names the hardest bars, and warns when a number a person wrote down is far from what the notes say. It also learns:

- from the bars real players keep missing (the **measured** difficulty of a bar, from the practice log), and a calibration tool that fits the weights to exported logs;
- from graded sets of music (a model trained with the composers held out; a set with a research-only licence is kept private on the machine and never shipped).

Authors see it in the piece preview, which tints every bar of the staff by how hard it is and breaks the score into its parts; students see the grade and stars on a piece's card.

![The piece preview's difficulty panel: the score of a Burgmüller étude split into its eight dimensions, every bar tinted by heat, a passage picked by bar numbers, the staff tinted to match](public/readme/difficulty.png)

**A model of what the student knows.** Every bar played, trainer answer, lesson step and test is evidence on a topic of a learning graph. Each topic has a mastery ladder that never goes down, six skill axes (reading, rhythm, technique, ear, theory, repertoire) are drawn as a radar chart on the player's card, and recall cards are scheduled with the FSRS algorithm, so what was learned is asked again just before it fades, answered on the keys, with the rating derived from how the answer went and never asked of the student.

**Practice analysis and automatic fingering.** Every bar played is logged. A fingering search suggests fingers for both hands, chords included, and the same hand model feeds the estimator.

### The teacher

Parents and teachers get their own screen behind the academic hat on the main menu, locked with a password (a child lock).

- Set each player's **curriculum**: the pieces to learn, with a deadline and a priority, or hand out a **plan** (an ordered road of lessons, pieces and tests that the student sees as a chart on the room's wall).
- See for each piece the **level** the student has reached, the goal, the trend and how far off the goal they are.
- Choose the **test days**, order a test for later today, or write your own lessons in the lesson studio.
- Choose which characters visit each player, on which days and how often.

In the game the teacher is a character too: when a deadline or a test day comes, she arrives for a check-up on the piece, and Kiur, the student's bird companion, reminds them what to practise and asks the day's recall cards from the student's shoulder. Parents and teachers get plain, compact screens; the painted look is for the children.

![The teacher's screen: a curriculum book with the players, their pieces, due dates, priority, level and goal](public/readme/teacher.png)

### Keri island: an adventure around the lessons

The student has a room in a house on Keri, with a piano, a chart of their road on the wall and windows to the sea; through the door lies the island. Places on Keri are painted pictures you can visit, each with its own hours of the day. Characters live there: talk with them, learn the short musical phrases they teach, and then meet them in a **musical exchange**: the character asks with a phrase of a piece you know, and you read and play the phrase that answers it.

<table>
<tr>
<td><img src="public/readme/room.png" alt="The player's room: a piano, a portrait, the player's rank shield, the road chart on the wall, the telephone, windows to the sea"></td>
<td><img src="public/readme/map.png" alt="The map of Keri island with its lighthouse, houses and harbour"></td>
</tr>
<tr>
<td><em>The player's room. The shield on the wall shows the player's rank.</em></td>
<td><em>The map of Keri.</em></td>
</tr>
<tr>
<td colspan="2"><img src="public/readme/knoll-talk.png" alt="A painted scene on Keri: the spirit of an old tree speaks to Kiur by a campfire on a knoll above the sea"></td>
</tr>
<tr>
<td colspan="2"><em>The knoll: the spirit of the old tree talks to Kiur, then teaches a phrase and asks its questions.</em></td>
</tr>
</table>

The sky over Keri follows the real time of day, quiet sounds and tunes of the place play under it, and a first-run tour walks every new player through the room and the practice screen.

### Make your own pieces: the piece maker

Write music by clicking notes onto a staff, or play them in from the piano. The piece maker handles one or two hands, rests, sharps and flats, ties, dotted notes, repeats and finger numbers (it can suggest fingering too), and plays back what you wrote. Your pieces are playable in the game straight away, with XP like any other piece, and can be saved to a file and loaded again. They stay private on your computer.

![The piece maker: a grand staff with notes entered and their names, and the editing tools below](public/readme/editor.png)

### Bring in sheet music: the import tools

- **From a MusicXML file** (`.musicxml` or `.mxl`, the format most notation programs export): `npm run piece:import -- <file>` turns it into a Pianor piece.
- **From a scan, a photo or a PDF of a printed sheet:** `npm run piece:photo` reads it with [Audiveris](https://github.com/Audiveris/audiveris), a free music-recognition program you install separately, and lists the bars you should check by hand. The piece maker can import a photo too.

Imported pieces of music you do not own the rights to stay private on your computer.

### Several players, two languages

Each player has their own room, progress and settings, saved in the browser on your computer, and can lock them with their own password or PIN. An admin page sets what is shared across the players of the computer. The game speaks Estonian by default and also has English. It works offline, needs no account and keeps everything on your computer.

## What you need

- **A USB-MIDI keyboard.** The reference keyboard is the Yamaha EZ-220 (61 keys). Other keyboards that send MIDI over USB should work the same way. You can also try Pianor without one, with the on-screen piano or your computer's keyboard.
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
   This builds the game and opens it full-screen in its own Edge or Chrome window. It runs entirely on your computer, with no internet needed after `npm install`.
4. Type the first player's name, and play.

**In English:** the window opens in Estonian. To play in English, open `http://127.0.0.1:4173/?lang=en` in Chrome or Edge while `npm run start:local` is running (players saved there are kept apart from the full-screen window's).

**All the pieces:** the normal game shows the pieces that have been reviewed and approved. `npm run dev` starts a version that shows every piece, drafts included (open the address it prints, for example `http://localhost:5173/?lang=en`).

**No keyboard at hand?** Add `device=virtual` to the address (`?device=virtual&lang=en`) to use a simulated keyboard, or press the keys button to show the on-screen piano. `npm run demo` lets the game play itself so you can watch how it works.

The teacher's screen and the admin page are locked with the password `pianor` until you change it. This is a child lock, not real security.

## Project status

Pianor is in active development. Playing, practising and learning pieces, the trainers, statistics, the difficulty estimator, the teacher's screens, the piece maker and the import tools work today. The adventure on Keri is growing: the first places, their first characters and the musical exchange are playable, with more places and characters to come. The library of beginner pieces is still small, and the game has not yet been tested widely on real keyboards.

## For developers

Pianor is written in TypeScript with [Phaser](https://phaser.io/) and runs in the browser; the game rules live in plain TypeScript, tested without a piano or a screen. A simulated keyboard and a scripted player mean you can develop and test without the hardware.

```
npm run dev       # development server
npm run check     # typecheck, lint, unit tests, docs check
npm run test:e2e  # end-to-end tests in a real browser
```

Start with [`docs/architecture.md`](docs/architecture.md), the feature list in [`docs/features/FEATURES.md`](docs/features/FEATURES.md) and how pieces are written in [`docs/authoring/AUTHORING.md`](docs/authoring/AUTHORING.md). Coming from C or C++? [`docs/web-for-c-developers.md`](docs/web-for-c-developers.md) explains the toolchain in those terms. [`docs/commands.md`](docs/commands.md) lists every command, [`CLAUDE.md`](CLAUDE.md) the project rules.

## Licence and credits

The code is MIT licensed (see [`LICENSE`](LICENSE)). Every piece is original or in the public domain, and records its source and licence in its own file.

Weather over the island: optional patterns from the open records of **NOAA**; the optional real weather is **weather data by [Open-Meteo.com](https://open-meteo.com/)** (CC BY 4.0).

Piano sound: **Salamander Grand Piano by Alexander Holm** (Yamaha C5), licensed CC BY 3.0. Guitars and double bass of the backing tracks: **Shinyguitar and Meatbass by Karoryfer Samples** and the **Spanish classical guitar and hand percussion by FreePats** (CC0). Harmonica and harp in the scenes' music and the saxophone of the backing tracks: **VCSL, the Versilian Community Sample Library** (CC0); accordion: **Button Accordion HN by FreePats** (CC0); clarinet, flute, fiddle and muted trumpet: **VSCO 2 Community Edition by Versilian Studios (Sam Gossner) and Ivy Audio (Simon Dalzell)** (CC0). Other art and sound sources are listed in [`docs/assets.md`](docs/assets.md).
