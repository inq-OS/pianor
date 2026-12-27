---
id: "ft_1_84"
title: "The adventure's story in parts: puzzles, tools and bottlenecks"
scope: "The maintainer writes the adventure part by part as small text files: puzzles that are solved by reading and playing, and bottlenecks where the story waits for its next part; each trained skill is a tool that helps with a puzzle and grows with the skill; a check says where a student could get stuck and draws the chart of the puzzles"
effort: "large"
status: "slices 1 to 4 built: the text format, the check with its chart (`npm run story:check`), who meets what when; in the game a puzzle opens from its place in a scene, and a rhythm knocked on any key, notes, chords from their names or a whole piece open it; all six tools help (lamp, mallet, shell, rope, signal flags, tune book) and lie in the backpack as far as they have grown. The only part is a trial of the machinery on the plaza, met by power users alone. Not verified: on the real keyboard, and by the student"
completeness: 75
depends_on: ["ft_1_24", "ft_1_38", "ft_1_79"]
---
# ft_1_84: The adventure's story in parts

Index: [FEATURES.md](FEATURES.md). Pillar: [the adventure](../architect/pillars.md#24-the-adventure). How to write a part: [au12](../authoring/au12-story.md).

The story is the maintainer's; this is what carries it. A part is added without touching code, and a bottleneck holds the students until the next one is there. AX-0: a puzzle's clue is written in notes, so getting on in the adventure is reading and playing. AX-2: what a student trains is something they can use out on the island, not only a number.

All rules are `AX-3 provisional:` until the maintainer has written a part with them.

## Rules

1. **A puzzle is look, think, play.** Something in a scene says its clue, the clue leads to notes on a staff or a rhythm, and the student plays them at the keyboard: a rhythm on any key, notes on their own keys, chords from their names, or a whole piece. It is judged as every piece is, by the same judge, with no time to lose and as many tries as it takes. A puzzle pays no XP of its own; what is played counts as practice everywhere (d354).
2. **Playing opens, the tool helps.** Every puzzle can be solved by playing alone, whatever the student's levels (d113). A tool that has not grown far enough makes it harder work, never impossible: a small lamp lights one bar at a time, a grown one all of them. Played to its end and still shut, it shows the sign to play again over the staff.
   Before the first key the small lamp goes from bar to bar by itself, and a press on a dark bar holds it there; while the student plays it is over their bar, and over the next one too from the bar's last note on, so a steady hand can read on.
3. **Six skills, six tools** (`TOOLS`, `src/core/story/model.ts`): reading is a lamp, rhythm a mallet, technique a rope, the ear a shell, theory signal flags, pieces a tune book. Each grows a step at its skill's levels 2, 4 and 7 ([ft_1_79](ft_1_79-six-skills.md)). There is no tree to look at, no points to spend and no "level 5 needed": the student sees the tool in the backpack and how far it has grown.
4. **Order and bottlenecks.** A puzzle or a wait opens once everything it comes after is behind the student. A **wait** is the bottleneck: it says that the story waits, and it holds only while nothing is written after it, so adding a part lifts it by itself. It closes nothing but the adventure. A puzzle once solved stays solved, whatever is written before it later; the save keeps the names of the solved puzzles, as flags of the player's world.
5. **A part is a text file** in `content/story/`, both languages of its lines inside. Every mistake is told at once with its line. A part is closed until its `open` line says yes: until then only a power user meets it ([ft_Y_20](ft_Y_20-power-users.md)). A scene still opens by its own mark (d113), and no open part may stand in a closed scene.
6. **The check** (`npm run story:check`, and a test in CI) plays the story through, once with everything written and once with the open parts only. It refuses a part with something nobody gets to, a name that is not there or is there twice, a place outside its picture, two things on one spot that can be open at once (also for a student who solved some of them before the order changed), and a story that ends with no wait. It tells, without refusing, which puzzles stand alone: while such a one is open there is nothing else to do.
7. **What opens it.** A rhythm is tapped on any key, two keys at once are one tap, at any pace the student likes: each tap within three tenths of a beat of its place on the student's own beat, found and followed by the clock of a steady beat ([ft_1_77](ft_1_77-steady-beat.md) rule 5). The dots over the staff tell which taps came early or late. Notes open it with as few wrong keys as a silver run in Learn may have. Before the first key of a rhythm a row of keys with a dot on each says that any will do. Played to its end and not opened, all of it stands lit with its dots for two and a half seconds, in which no key counts; then it waits for its first note again, a loop over it, and the dots stay until that note.
8. **In the scene** a puzzle shows two joined notes on its place as the visit opens, under the pointer, and always on a touch screen, as the ways out show their arrows ([ft_1_24](ft_1_24-scene-runtime-and-map-walkers.md)). A press opens it; Back returns. Solved, the student is brought back and its `done` line is said. A wait and a solved thing say their line when pressed.
9. **The chart** of what comes after what is printed and drawn by the same command (`test-logs/story.svg`); no player ever sees it.
10. **Tools that sound.** The mallet helps with a rhythm: a small one knocks the beat of one bar, a grown one goes on under the whole rhythm after it, and it never knocks the rhythm itself, which is the student's to read. The shell helps with notes: a small one sounds the first bar, a grown one all of them. As the puzzle opens each sounds one bar by itself, grown or not, then what it can at its button on the strip, which bears the sign the student knows (the metronome, the ear) and is lit while it sounds. The mallet's own mark counts the beats in dots beside it, so the beat is seen to be a count and not the rhythm; the notes light on the staff as the shell sounds them. The shell falls silent at the student's first key; the beat goes on under the taps and gives way once they go at a pace of their own. A mallet named for notes or a shell for a rhythm is a mistake the check tells.
11. **In the backpack** lie the six tools, each with three studs, one lit for every step it has grown, the same in its tooltip. They are there once a part is open to the student; pressing one does nothing, since a puzzle takes out the one it needs.
12. **The rope and long reaches.** Notes joined by a plus sign are taken at once, up to an octave. A reach is two notes farther apart than the five white keys under a hand, at once or one after the other. The rope is drawn from the one note to the other, and the finger numbers stand by the notes: a small one does so in the first bar, a grown one in all. A rope named where there is no reach is a mistake the check tells. Two hands may share a reach: the judge hears keys, not fingers.
13. **The signal flags and chords.** A chord stands on the staff as its name over its root, and the student adds the notes the name asks for, from the root up. Under the name stands a dot for each key it asks for, full once played: how many, not which. Small flags write out the chords of the first bar, grown ones all. A note played shows at once. Two wrong keys at one chord write it out for that try, so nobody is stuck at a name they do not know; that try is then past the slips it may have, and the next one asks the name again. The practice record keeps the chords played, not their notes as read.
14. **The tune book and a whole piece.** The puzzle names an approved piece of at most 32 bars, its repeats played. It is played without a stop, line by line of about four bars; the staff shows the line being played and the next one paler, so the notes stay big and a steady hand reads on. No line ends within a held note or has nothing to play. A line with more wrong keys than a silver run in Learn may have ends the try at its end. Without the book the next try begins at the piece's first note; a small book keeps the first line, a grown one every line: a red ribbon hangs at the line where the next try begins. Beside the book a stroke stands for each line. The place is kept while the puzzle is open, not between visits.
15. **Out by the piano:** the two calling keys work in a puzzle as on every screen that plays ([ft_1_90](ft_1_90-piano-navigation.md) rule 11), are never a tap or a note of it, and Back has its note.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The text format, the check, the chart, who meets what when (built) | medium |
| 2 | In the game: the trial on the plaza for power users, the staff lit by the lamp, a played rhythm opens the shed (built) | medium |
| 3 | The mallet and the shell, and the tools in the backpack (built) | medium |
| 4 | The rope, the signal flags and the tune book, with long reaches, chords and a whole piece to play (built) | large |
| 5 | A character with a role in a puzzle, and a note left where one stands who is switched off | medium |

## Acceptance criteria

- **ft_1_84.AC1** A part's file gives its puzzles and waits with their place, order, tool, what is played and their lines in both languages.
- **ft_1_84.AC2** Every mistake in a file is told at once, each with its line.
- **ft_1_84.AC3** A student meets what comes after what they solved, and what is solved stays solved.
- **ft_1_84.AC4** A wait holds until something is written after it, then lifts by itself.
- **ft_1_84.AC5** The check passes a story only when a student can stand still nowhere but at a wait (rule 6).
- **ft_1_84.AC6** A tool grows a step at its skill's levels 2, 4 and 7.
- **ft_1_84.AC7** What a puzzle asks for is a chart that the staff can draw and the judge can hear.
- **ft_1_84.AC8** The chart names every puzzle and wait, in words and as a picture.
- **ft_1_84.AC10** A rhythm on its beat opens the puzzle at any steady pace on any keys; even taps, a stop or half of it do not; notes open it with few wrong keys.
- **ft_1_84.AC11** A small lamp lights the bar being played and, from its last note, the next; before the first key it goes from bar to bar and stays where the student puts it; a grown one lights all.
- **ft_1_84.AC12** A scene has what is open now, and the line of what is done until something new is on its spot.
- **ft_1_84.AC13** A power user finds the trial on the plaza, opens it, is brought back to its line and to what comes next, and it stays solved; a student meets nothing of a part that is not open.
- **ft_1_84.AC14** The mallet knocks one bar of the beat, a grown one the whole rhythm's; the shell sounds the first bar, a grown one all; the shell stops at the student's first key, the mallet once the taps leave its beat.
- **ft_1_84.AC15** The backpack holds the tools once a part is open to the student, each as far as its skill has grown it.
- **ft_1_84.AC16** Two notes of a reach, at once or in turn, are tied by the rope with their fingers: a small one in the first bar, a grown one in all.
- **ft_1_84.AC17** A chord is asked by its name over its root; small flags write out the first bar, grown ones all, and two wrong keys write out the chord they were at.
- **ft_1_84.AC18** A whole piece opens the puzzle line by line; after a line with too many wrong keys the next try begins at the start, at the second line with a small book, or at that line with a grown one.
- **ft_1_84.AC19** The student leaves a puzzle of every kind by the piano's own keys.
- **ft_1_84.AC9** Can the maintainer write a part from the guide alone? [human]

## TODO

- TODO(painter, R2): a solved puzzle changes nothing in the picture of its place (the shed stays shut); it needs a second state there before a part is open to students.
- TODO(painter, R2): the studs of a tool's growth in the backpack are too dim to read as steps.
- TODO(painter, R2): the lamp, the mallet, the shell, the rope, the flags, the tune book with its ribbon, the dark and the row of keys (`src/game/ui/sharp/lampShapes.ts`), the tools in the backpack (`src/game/ui/pixel/toolPictures.ts`) and the sign of the joined notes (`PLAY_SIGN`, `src/game/ui/pixel/exitArrowArt.ts`) are plain sketches.
