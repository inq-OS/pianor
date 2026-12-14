---
id: "ft_1_60"
title: "Touch trainer: portato first"
scope: "Articulation judged from key timing alone (how long each key is held against the time to the next note): a trainer that asks portato, staccato or legato on a five-finger line and shows each note's hold against the asked band over the staff; the same judge over a whole piece, and portato marked in pieces"
effort: "large"
status: "slices 1 to 3 built: the touch judge in core, the trainer from the stand (portato, staccato, legato, either hand) with a hold bar over each note, one touch asked over any piece in practice, and portato written in a piece played, heard and judged; verified on the virtual device only; the real EZ-220 (AC7) open"
completeness: 85
depends_on: ["ft_0_08", "core_09"]
---
# ft_1_60: Touch trainer: portato first

Release R2. Index: [FEATURES.md](FEATURES.md). The maintainer asked for a trainer that trains articulation explicitly, portato first, because the student's music-school teacher asks for a piece "all notes portato" and nobody at home can tell whether it is played so; then the other touches.

AX-0: touch is part of playing a piece as written; the game can only teach it if it measures it. The keyboard sends every press and release with its time (`docs/hardware-notes.md`: 158 of 158 releases arrived), so how long each key is held is known to a few ms. AX-1: a line is judged note by note; a wrong touch costs nothing and pays less. AX-2: the student sees each note's hold against the band asked, an objective picture, and a count.

## Rules

1. **The held share** (`src/core/trainer/touch.ts`; one asked touch for the line, or one per note for a piece's own marks). A note's slot is the time from its press to the next note's press (the student's own pace, so no tempo is needed and Wait mode works); its held share is how long the key was down over the slot (over 1: the next key went down first, an overlap). The last note's slot is its written beats at the line's usual time per beat (the median of the slots per beat). A slot longer than `pauseFactor` times the usual time per beat is a pause to read, and a slot of `slipMs` or less a slip: neither is judged.
2. **The touches** are bands of held share, shortest to longest: staccatissimo under `staccatoFrom`, staccato to `portatoFrom`, portato to `tenutoFrom`, tenuto to `legatoFrom`, legato from there or whenever the gap is under `legatoGapMs`; a portato share with a gap under `portatoGapMs` is a tenuto (a fast portato must still be heard apart). A note's touch against the one asked is right, short or long.
   `AX-3 provisional:` `TOUCH_RULES` (0.25, 0.55, 0.88, 0.97; 60 ms, 20 ms; 2.5; 150 ms), set by a reviewer agent from Bresin and Battel (2000: staccato about 40% of the time to the next note, legato with overlap) and the teaching books' portato (half to nearly the full value); no study measures a portato's share. TODO(R2): set them from the student's real runs and the teacher's ear.
3. **The trainer** (`TouchTrainerScene`, from the stand's panel: a card with three notes, a dot and a slur over them). A five-finger line in C (C D E F G F E D, then C as a half note), right hand from middle C on the treble staff or left hand an octave lower on the bass staff, marked with the touch asked: portato as dots under one slur, staccato as dots, legato as one slur. It is played in Wait mode with no lives: a wrong key is shown beside the awaited note (d312) and waited past. Over each note (above the staff, clear of stems and slurs) a bar as long as its slot shows the asked band in pale green from the start, so the student sees where to let go; once the note is judged the part held fills it (at least half a staff space, so a quick tap shows) and the bar's frame takes the verdict's colour, green when right, orange when let go too early and blue when held too long (apart for colour-blind eyes); a note played but not judged (a pause, or the next key too soon after it) gets a grey line through its bar (`src/core/layout/touchMarks.ts`). The round ends when the last key comes up, with one line: the notes played with the asked touch of the line's, and the XP.
4. **XP**: a round pays once, when it ends or is left, like a scale (ft_1_29): the line's difficulty score by the share of its notes played with the asked touch and the tempo's evenness, then the item's newness (`touch:portato:RH`). A round with no note in the touch pays nothing, as a scale round with no right note; nothing is ever taken away (AX-1).
5. **A touch over a piece** (the last row of the play-mode cell's drop-down in practice's strip, a row apart: off as plain notes, portato, staccato, legato, each drawn as written under three notes; not in the intro, a learning run or the check-up). With a touch asked, Listen plays every note with it (`PlaybackOptions.touch`). The touch asked holds for every note and stays from pass to pass (`AX-3 provisional:` not saved). Each key's press and release are watched beside the judge (`src/core/trainer/touchWatch.ts`): a note's slot runs from its step's first press to the first press of the step where the note ends (a half note under quarters waits for the step two beats on); where no step starts there (a rest, the end) its slot is its beats at the pass's usual time per beat. Each key of a chord is judged; a tied chain is one note to the chain's end; a key still down when that step comes is a legato. The bars of rule 3 stand over every staff's notes (the layout keeps room for them over each staff, `touchRoom`), and with the pass's score Kiur's bubble shows the touch's sign and the notes held in its band of those judged (d312). The count pays nothing yet.
6. **Portato in pieces**: a staccato dot under a slur of its voice is portato (`portatoNotes`, from the slur's first note to its last; a dot alone stays a staccato), as ABC (`(.C .D .E)`) and MusicXML write it and the staff already draws it. Playback sounds it `ARTICULATION_PLAYBACK.portatoShare` (0.75, `AX-3 provisional:`) of its length, so Listen plays it as asked, and the Tempo judge counts it held in full from there (a staccato's half is short). In practice a piece that marks any note portato asks it of those notes from the start (Touch: "as marked", first among the choices): bars over the marked notes only, and their count.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The touch judge, the trainer with portato, staccato and legato on one line, the hold bars (built) | medium |
| 2 | A touch over a whole piece: in practice, a switch asks one touch for every note ("all notes portato"), the same bars over the notes, the count at the end (built) | medium |
| 3 | Portato in pieces: dots under a slur heard at portato length, Listen plays it first, judged over the marked notes in practice (built) | medium |

- TODO(painter, R2): the stand's picture (`touchSlur` in `standArt.ts`) and the look of the hold bars, drawn plainly for now.
- TODO(R2): the ergonomics review's further points: the bar filling live while the key is down, the touch's mark on its toolbar button, the bar's note tinted with its verdict.
- Only portato is needed (the maintainer): another touch is added only where it is trivial; staccato and legato came free with the judge.
- Shelved: the line-and-dot portato (MusicXML `detached-legato`, a new mark to read, draw and write back), tenuto and staccatissimo marks in pieces; hearing the trainer's line first; more trainer lines (other places, repeated notes, both hands) and a touch's record in the practice record (ft_1_51); loudness, an even portato judged by the spread of velocities (the key velocity work's `loudness`).
- TODO(R2): the touch over a piece saved with the piece's practice settings.

## Acceptance criteria

- **ft_1_60.AC1** A held share and a gap give one touch by the bands, shortest to longest; a portato share with a gap too short to hear is a tenuto, and no gap a legato; a touch against the one asked is right, short or long.
- **ft_1_60.AC2** Each note of a line is judged against the time to the next press at any pace; a key still down when the next goes down is a legato; the last note waits for the line's end and its release; a pause to read or a slip is not judged.
- **ft_1_60.AC3** The trainer's line is C D E F G F E D C in either hand, marked portato (dots under a slur), staccato (dots) or legato (a slur).
- **ft_1_60.AC4** A round judges the right keys' holds, waits past a wrong key, ends when the last key is up, and pays once by the share of notes played with the asked touch.
- **ft_1_60.AC5** Over every note a bar from its head to the next shows the asked band from the start, and once judged the part held; an overlap fills it; a note played but not judged is marked grey.
- **ft_1_60.AC6** From the room's stand the trainer opens; a line played portato on the virtual keyboard is judged note by note, shows the bars, ends with its count and XP; the toolbar switches the touch and the hand.
- **ft_1_60.AC8** Over a piece, each played key is judged against the step where its note ends: a half note under quarters, a note before a rest or the end by its beats, each key of a chord, a tied chain as one note, a lost release unjudged, one touch asked or one per note.
- **ft_1_60.AC9** On a grand staff each staff's bars stand over it and reach to the step where the note ends; a chord's bars stack; with the touch room laid out every bar stays on the sheet and under the staff above, also with the short gap.
- **ft_1_60.AC10** In practice the bubble's Touch asks portato of every note of a piece; empty bars show over every note; a pass played on the virtual keyboard fills them and ends with the touch's count beside the pass's score.
- **ft_1_60.AC11** A staccato dot under a slur is portato, a dot alone a staccato; playback sounds a portato note the portato share of its length, and the Tempo judge counts it held in full from there and short at a staccato's length.
- **ft_1_60.AC12** A piece that marks notes portato asks it of them in practice from the start: bars over the marked notes only, their count; a note asked no touch is not judged; Touch offers the marks first, then off.
- **ft_1_60.AC13** The touches stand on a row of their own in the play-mode cell's drop-down; with one asked, Listen plays every note with it (portato at the portato share of its length).
- **ft_1_60.AC7** [human] The student plays the portato line on the real EZ-220 and the teacher or the maintainer agrees with the bars.
