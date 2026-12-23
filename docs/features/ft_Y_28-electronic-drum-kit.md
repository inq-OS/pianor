---
id: "ft_Y_28"
title: "An electronic drum kit and its trainer"
scope: "An electronic drum kit plugged in over USB-MIDI as a second instrument beside the piano, with a drum trainer as complete as the piano's: drum notation on the staff, grooves, rudiments and fills learned one element at a time, own levels and plans"
effort: "large"
status: "idea: a possible path for later; nothing designed in detail, nothing built"
completeness: 0
depends_on: ["core_01", "core_22", "ft_1_32", "ft_1_78"]
---
# ft_Y_28: An electronic drum kit and its trainer

Shelved by the maintainer as a possible path: a massive addition, not started before the maintainer says so. Index: [FEATURES.md](FEATURES.md).

AX-0 speaks of piano and music: drums teach the pulse, reading rhythm and playing with others, but they are a second instrument and must not slow the first. Drum music stays read from the staff, like the piano's.

## What the game has already

- **Input:** a kit sends note-on messages with a note number and a velocity, as a keyboard does, so `NoteEvent` (what the judge reads) fits a hit as it is.
- **The clock, the timing windows, the click and the count-in** (core_01), several notes at one moment, and touch from the velocity (core_23).
- **What surrounds an instrument:** XP, levels, plans, the teacher's pages, spaced review, the auto-player as an idea.
- **The rhythm trainer** (ft_1_78) is the first step on this road: it judges rhythm with no pitch, and its slice 5 splits the input by a list of zones, which a kit's pads fit.

## What is new

1. **The map of pads:** which number is which pad. No two makers number them the same way, General MIDI is only a start, and the numbers can be changed on the module. So the player hits every pad in turn and the game learns the map. The hi-hat's pedal tells how far it is down by a control change (number 4 on many modules), which the game now drops.
2. **Notation:** a percussion clef, a place on the staff and a notehead for each drum and cymbal (crosses, open and closed hi-hat, ghost notes, flams), two voices for hands and feet. The chart format knows only spelled pitches and two clefs, so it needs a new version; the MusicXML reader leaves percussion out today.
3. **Judging:** a hit has no length, so holds are not judged; a pad is right or wrong with no "neighbour key"; two hits from one stroke have to be read as one; a flam is two on purpose. Sticking (which hand) can be shown but not heard.
4. **Sound:** the kit's own module plays, or free samples in the computer if its delay is small enough to play by.
5. **The way to learn:** its own ladders (pulse, eighths on the hi-hat, bass and snare, open hi-hat, fills, rudiments, ghost notes), Learn's stages rethought for a groove (one limb, two, all four, then the tempo), and grooves and pieces of our own.
6. **The game around it:** a player has levels for each instrument, and a character plays with the student: a drummer and a pianist together is the best reason to have both.

## Cheap steps that keep the way open

Nothing is built for drums ahead of time. Two planned things only have to stay as they are written: ft_1_78 keeps its zones as a list, and its rhythms and lanes know nothing of pitch.

## If it is taken up

- IDEA: start with the rhythm trainer played on a kit: the map of pads, and one, two, then four lines. Small, no new notation, and it shows whether a student comes back to it. Only then the notation, the ladders and Learn.
- IDEA: before any building, search what exists: SightKick (a sight-reading game for electronic kits, said to be MIT), Drumforge (MIT, draws with alphaTab), Groove Scribe (grooves drawn in the browser, licence to be read), trum (Web MIDI and a Yamaha kit, no licence shown). All met in one search; none opened or run.
- IDEA: to be told by the maintainer then: which kit, who plays it, and if drums are a trainer in this game or a game of their own on the same core.
