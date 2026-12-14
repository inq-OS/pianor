---
id: "ft_1_60"
title: "Touch trainer: portato first"
scope: "Articulation judged from key timing alone (how long each key is held against the time to the next note): a trainer that asks portato, staccato or legato on a five-finger line and shows each note's hold against the asked band over the staff; later the same judge over a whole piece, the marks tenuto, staccatissimo and portato in pieces, and evenness of loudness"
effort: "large"
status: "slices 1 and 2 built: the touch judge in core, the trainer from the stand (portato, staccato, legato, either hand) with a hold bar over each note, and one touch asked over any piece in practice; verified on the virtual device only; the real EZ-220 and slices 3 to 5 open"
completeness: 40
depends_on: ["ft_0_08", "core_09"]
---
# ft_1_60: Touch trainer: portato first

Release R2. Index: [FEATURES.md](FEATURES.md). The maintainer asked for a trainer that trains articulation explicitly, portato first, because the student's music-school teacher asks for a piece "all notes portato" and nobody at home can tell whether it is played so; then the other touches.

AX-0: touch is part of playing a piece as written; the game can only teach it if it measures it. The keyboard sends every press and release with its time (`docs/hardware-notes.md`: 158 of 158 releases arrived), so how long each key is held is known to a few ms. AX-1: a line is judged note by note; a wrong touch costs nothing and pays less. AX-2: the student sees each note's hold against the band asked, an objective picture, and a count.

## Rules

1. **The held share** (`src/core/trainer/touch.ts`; one asked touch for the line, or one per note for a piece's own marks). A note's slot is the time from its press to the next note's press (the student's own pace, so no tempo is needed and Wait mode works); its held share is how long the key was down over the slot (over 1: the next key went down first, an overlap). The last note's slot is its written beats at the line's usual time per beat (the median of the slots per beat). A slot longer than `pauseFactor` times the usual time per beat is a pause to read, and a slot of `slipMs` or less a slip: neither is judged.
2. **The touches** are bands of held share, shortest to longest: staccatissimo under `staccatoFrom`, staccato to `portatoFrom`, portato to `tenutoFrom`, tenuto to `legatoFrom`, legato from there or whenever the gap is under `legatoGapMs`; a portato share with a gap under `portatoGapMs` is a tenuto (a fast portato must still be heard apart). A note's touch against the one asked is right, short or long.
   `AX-3 provisional:` `TOUCH_RULES` (0.25, 0.55, 0.88, 0.97; 60 ms, 20 ms; 2.5; 150 ms), set by a reviewer agent from Bresin and Battel (2000: staccato about 40% of the time to the next note, legato with overlap) and the teaching books' portato (half to nearly the full value); no study measures a portato's share. TODO(R2): set them from the student's real runs and the teacher's ear.
3. **The trainer** (`TouchTrainerScene`, from the stand's panel: a card with three notes, a dot and a slur over them). A five-finger line in C (C D E F G F E D, then C as a half note), right hand from middle C on the treble staff or left hand an octave lower on the bass staff, marked with the touch asked: portato as dots under one slur, staccato as dots, legato as one slur. It is played in Wait mode with no lives: a wrong key is shown beside the awaited note (d312) and waited past. Over each note (above the staff, clear of stems and slurs) a bar as long as its slot shows the asked band in pale green from the start, so the student sees where to let go; once the note is judged the part held fills it, green when right, orange when let go too early and blue when held too long (apart for colour-blind eyes); a pause stays an empty bar (`src/core/layout/touchMarks.ts`). The round ends when the last key comes up, with one line: the notes played with the asked touch of the line's, and the XP.
4. **XP**: a round pays once, when it ends or is left, like a scale (ft_1_29): the line's difficulty score by the share of its notes played with the asked touch and the tempo's evenness, then the item's newness (`touch:portato:RH`). A round with no note in the touch pays nothing, as a scale round with no right note; nothing is ever taken away (AX-1).
5. **A touch over a piece** (practice's bubble, Tools: Touch, off, portato, staccato, legato; not in the intro, a learning run or the check-up). The touch asked holds for every note and stays from pass to pass (`AX-3 provisional:` not saved). Each key's press and release are watched beside the judge (`src/core/trainer/touchWatch.ts`): a note's slot runs from its step's first press to the first press of the step where the note ends (a half note under quarters waits for the step two beats on); where no step starts there (a rest, the end) its slot is its beats at the pass's usual time per beat. Each key of a chord is judged; a tied chain is one note to the chain's end; a key still down when that step comes is a legato. The bars of rule 3 stand over every staff's notes (the layout keeps room for them over each staff, `touchRoom`), and with the pass's score Kiur's bubble shows the touch's sign and the notes held in its band of those judged (d312). The count pays nothing yet.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The touch judge, the trainer with portato, staccato and legato on one line, the hold bars (built) | medium |
| 2 | A touch over a whole piece: in practice, a switch asks one touch for every note ("all notes portato"), the same bars over the notes, the count at the end (built) | medium |
| 3 | **The marks in pieces**: tenuto (a line), staccatissimo (a wedge), portato as dots under a slur or line-and-dot, read in ABC and MusicXML, drawn, heard, and judged by this judge in practice; the trainer asks tenuto and staccatissimo | medium |
| 4 | **More lines**: other five-finger places, repeated notes, a turn of the hand, both hands; a touch's record in the practice record (ft_1_51) and the session summary | medium |
| 5 | **Loudness**: an even portato has no accents; the spread of the velocities against the student's own range (the EZ-220 sends 7 to 119), and the accent mark judged by it | medium |

- TODO(painter, R2): the stand's picture (`touchSlur` in `standArt.ts`) and the look of the hold bars, drawn plainly for now.
- TODO(R2): the ergonomics review's further points: the bar filling live while the key is down, the touch's mark on its toolbar button, the bar's note tinted with its verdict.
- IDEA: let the student hear the line played with the asked touch first (computer playback already sounds a staccato short; `ARTICULATION_PLAYBACK` in `src/core/chart/articulations.ts` holds playback's lengths, and portato's joins it in slice 3).
- TODO(R2): the touch over a piece saved with the piece's practice settings, and the count in the session summary (slice 4).

## Acceptance criteria

- **ft_1_60.AC1** A held share and a gap give one touch by the bands, shortest to longest; a portato share with a gap too short to hear is a tenuto, and no gap a legato; a touch against the one asked is right, short or long.
- **ft_1_60.AC2** Each note of a line is judged against the time to the next press at any pace; a key still down when the next goes down is a legato; the last note waits for the line's end and its release; a pause to read or a slip is not judged.
- **ft_1_60.AC3** The trainer's line is C D E F G F E D C in either hand, marked portato (dots under a slur), staccato (dots) or legato (a slur).
- **ft_1_60.AC4** A round judges the right keys' holds, waits past a wrong key, ends when the last key is up, and pays once by the share of notes played with the asked touch.
- **ft_1_60.AC5** Over every note a bar from its head to the next shows the asked band from the start, and once judged the part held; an overlap fills it; a pause stays empty.
- **ft_1_60.AC6** From the room's stand the trainer opens; a line played portato on the virtual keyboard is judged note by note, shows the bars, ends with its count and XP; the toolbar switches the touch and the hand.
- **ft_1_60.AC8** Over a piece, each played key is judged against the step where its note ends: a half note under quarters, a note before a rest or the end by its beats, each key of a chord, a tied chain as one note, a lost release unjudged, one touch asked or one per note.
- **ft_1_60.AC9** On a grand staff each staff's bars stand over it and reach to the step where the note ends; a chord's bars stack; with the touch room laid out every bar stays on the sheet and under the staff above, also with the short gap.
- **ft_1_60.AC10** In practice the bubble's Touch asks portato of every note of a piece; empty bars show over every note; a pass played on the virtual keyboard fills them and ends with the touch's count beside the pass's score.
- **ft_1_60.AC7** [human] The student plays the portato line on the real EZ-220 and the teacher or the maintainer agrees with the bars.
