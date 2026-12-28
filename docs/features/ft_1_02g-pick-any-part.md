---
id: "ft_1_02g"
title: "Picking and changing any part of a piece"
scope: "One idea for every change in the piece maker: pick any part of a piece (some notes, the notes alike, one hand's bars, both hands'), change it once, and nothing that was not picked moves or changes"
effort: "large"
status: "in progress: the picks, every tool on all that is picked, copy and paste of one hand or of chosen notes; moves to the other hand and in time; a passage at half or twice its lengths; signs as in the key; the rest of a hand; not yet notes split over a bar line, pictures of a sign before it is set"
completeness: 90
depends_on: ["ft_1_02d"]
---
# ft_1_02g: Picking and changing any part of a piece

Part of ft_1_02. The author picks a part of the piece, whatever its shape, and does one thing to it. The rest of the piece stays as it is, and no change has to be repeated note by note or bar by bar. Index: [FEATURES.md](FEATURES.md).

## Rules

1. **One pick** (`Part`, `src/core/editor/pick.ts`, pure): either notes, wherever they stand, or bars of one hand or both. One note alone is the selected note of ft_1_02d. The scene holds the pick and draws it: picked notes are lit, picked bars have the band over the staves of the hands picked.
2. **A tool changes all that is picked and nothing else**: all of it or none, judged as it stands afterwards (ft_1_02d.AC65), one undo step. A chord has one length, so a length change takes the whole chord of a picked head. What is picked stays picked, over a page turn too, and undo gives it back, so changes follow each other. A refusal flashes the notes in the way.
3. **Only cutting whole bars of both hands, inserting bars, and pasting whole bars with nothing picked move bar lines.** Every other tool leaves each bar where it is.
4. **Paste** (`planPaste`, `src/core/editor/pastePlan.ts`): over picked bars it writes over the hands picked and repeats until a longer pick is full; a clip longer than the pick is written whole, on past it, after the warning (ft_1_02d.AC37). A clip of one hand goes to the hand picked, else the one clicked. Copied notes (`src/core/editor/noteClip.ts`) are written from the note or place clicked, over what that hand plays in their time; slurs and ties between them go with them, a tie into a note left behind does not.
5. The keys stand in the shortcut table (ft_1_02d rule 12) and the help pictures (ft_1_33); a tablet picks alike notes from the bubble (AC3).

## Acceptance criteria

- **ft_1_02g.AC1** Ctrl + click on a note adds it to what is picked, and takes it out when it is in it; it never writes a note. Notes of two pages can be picked together. With something picked, a click on an empty place only lets go of it and puts the cursor there, so a paste can be aimed; the next click writes.
- **ft_1_02g.AC2** A box drawn with a left drag picks exactly the note heads inside it: half a bar, the top notes of chords, notes on both sides of a bar line, of one hand or both. A box round whole bars, bar line to bar line, picks those bars with their rests, in the hands it covers, and so does a box with no note in it. Shift + click picks the bars from the last click to this one, in the hand of the staves clicked: one staff that hand, both staves both hands. H, or the menu in slot 5 of the bubble, turns picked bars from both hands to the left, the right and both again. The keyboard cursor goes to the first note picked.
- **ft_1_02g.AC3** Ctrl + A picks, from a selected note, every note of its hand at the same pitch with the same sign; pressed again the whole hand, then both hands; with nothing selected both hands at once. The message counts the notes picked. The first step is in the note's bubble too (slot 6), and every further one in the bubble of what is picked (slot 3 of notes, the menu in slot 5 of bars), its notes ringed while the pointer rests on it.
- **ft_1_02g.AC4** Sharp, flat, natural, up and down (step and octave), the lengths, longer and shorter, the fingers and Delete act on every note picked, from the keys, the wheel and the bubble; a refused one changes nothing and flashes the notes in the way. Enter makes them all a step longer. A key menu has no choice of its own while several notes are picked, and the wheel off the picked notes does nothing, so nothing changes them all by accident; a tool for one note (chord, tie, loudness) says so.
- **ft_1_02g.AC5** Copy, cut, clear and paste of one hand's bars leave the other hand and every bar line where they are; one copied bar pasted over a longer pick fills it. The slur, the ties, the marks, the bars played again (ft_1_02f) and the grip act on the hand picked; the grip's ghost bars are red where they would write over notes.
- **ft_1_02g.AC6** Ctrl + C copies the picked notes, one or many, with the time between them, Ctrl + V writes them from the note or place clicked in that hand, and pasted again they go on right after themselves. The paste is refused whole when a note would cross a bar line or cut a held one, and warns before it writes over notes, as bars do (ft_1_02d.AC37).

- **ft_1_02g.AC7** X, or the move menu, puts what is picked in the other hand at its pitch and time (`toOtherHand`, `src/core/editor/movePick.ts`), without its finger numbers. A note of the same start and length there makes a chord with it and keeps its own loudness and marks.
- **ft_1_02g.AC8** Q and W move what is picked, one note too, an eighth earlier or later, with Shift a beat (the dotted quarter where eighths go in threes), over bar lines too (`shiftNotes`, `shiftBeat`); a held key goes on.
- **ft_1_02g.AC9** Both moves keep what stays and lose nothing in silence (`moveMarks.ts`): a slur, octave line or wedge goes with its notes, or follows the end that moves in its hand; the loudness of a chord stays with the notes that stay; a tie stays only while its two notes follow each other, and none begins; a placed rest gives way. A note may come to stand under a line that is there. A line that would go over another line, or take in or leave out a note that stays, a note over a bar line, before the piece or in a chord with a grace note or an ornament refuses the whole move and flashes the notes. A line that keeps some of its notes when others change hand shrinks to those that stay.
- **ft_1_02g.AC10** The moves stand in the bubble: slot 4 of picked notes, the bars menu of picked bars, the menu beside one note (there by an eighth only, so the menu has room). Rings show first where the notes would stand, red the notes in the way and the rests that go (d286). What moved stays picked, as notes, and the page follows it.
- **ft_1_02g.AC11** The length menu of what is picked (N then 7 or 0 on the keys) makes a passage half or twice as long: every length and the time between them, from the first note on, or from the first bar picked, so its silence at the start keeps its share (`scaleNotes`, `src/core/editor/scalePick.ts`). The piece gets the bars a longer passage needs, and the choice says how many. It is refused whole where a note would have no written length or start, lie over a bar line or meet another note; the slurs, lines, ties and rests go as in AC9.
- **ft_1_02g.AC12** "As in the key" in the sign menu of what is picked, or J, gives each note the sign the key of its bar gives its letter (`setKeySigns`), grace notes too, so a passage follows a key set after it was written; the notes that would change are ringed first, red those whose tie or slur ends with it (kept, and back when the pitches are).
- **ft_1_02g.AC13** Shift + End, or the menu beside one note, picks a hand from the note to the end of the piece (`restOfHand`). So a beat is put in with one move later (AC8), and taken out by deleting its notes and moving the rest earlier; the other hand waits where it is.

## TODO

- TODO(R2): octave lines and wedges that lie wholly over copied notes go with them, as in a copy of bars.
- TODO(R2): a note that a move or a longer passage would lay over a bar line becomes two tied notes, instead of refusing the whole change.
- TODO(R2): while the pointer rests on a sign, a finger or a dynamic the change is drawn faint on every note picked (d286).
- IDEA(Later): Shift + `[` and `]` swap a note with its neighbour.
- NEEDS-HUMAN: the box and Ctrl + click with a real mouse, and picking on an Android tablet, where there is no Ctrl.
