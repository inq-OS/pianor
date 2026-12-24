---
id: "ft_1_89"
title: "Set up any piano"
scope: "A piano the game does not know is offered a short setup on the main menu: play its two end keys, play the key that is lit, say whether the piano itself plays and clicks; what was found is kept for that piano and the game plays by it, instead of by what it assumes about the EZ-220. A tap test finds how late its keys come. A piece with notes a short piano lacks is played an octave away. A piano without MIDI is tried through the microphone. A piano left on Transpose is noticed while it is played"
effort: "medium"
status: "all five slices built: the setup of a MIDI piano (keys, transpose, lights, sound, click, tap test), kept per piano and used by the lights, the game's notes, the click and the judge's times, pieces played on a piano too short for them, and a piano without MIDI tried through the microphone; tested with simulated pianos and synthetic sound only"
completeness: 92
depends_on: ["ft_0_06", "ft_0_07", "ft_Y_06"]
---
# ft_1_89: Set up any piano

All five slices built. Index: [FEATURES.md](FEATURES.md). The game was made at one keyboard, the EZ-220. Any class-compliant USB-MIDI piano already plays it (ft_0_06.AC5), but its lights, sound and drums stayed unused, because nothing may be assumed of a piano nobody checked. The setup lets its player check them: a piano that is its own speaker and lights its own keys keeps the student's eyes and ears at the instrument (AX-0).

## Rules

1. **Never in the way.** A piano plays the game at once, by safe guesses. The setup is offered on the main menu only (a line with Set it up and Not now), never over a screen in play, and Not now holds until the game starts again, so a child's stray click does not hide it for good. A piano the game knows by its name (the EZ-220, the YDP-166) is not offered it. The piano on the admin page's strip opens it for any piano at any time, and what is set up there wins over what the game knows by name, because another model may carry the same port name (all Casios do).
2. **The piano answers where it can** (`src/core/piano/setupWalk.ts`), one question a page:
   - **Its two end keys**, lowest then highest. They give the size, and show a transpose or octave button left on (a 61-key keyboard starts at C2, an 88-key one at A0): the page says by how much and asks for it to be set to 0, since right notes would read as wrong. A size nobody makes means an end key was missed, and is asked again; both may be kept as they are.
   - **Its lights:** first whether the keys can light at all. If so, the game sends a note on 15 channels at once, each on a white key of its own, and the player plays the key that lights: that key names the channel. A second lit key must be played too, so a guess is not believed. Velocity 1 first (silent on the EZ-220), then once more at 30, said on the page.
   - **Its sound:** four notes, on the likeliest channel first (Roland's digital pianos play the voice chosen on the panel on channel 3 counted from 0, others on 0), never on the channel that lights keys, found or known by the piano's name. The answers wait until all four have sounded. No on every try: the computer plays.
   - **Its click:** four drum hits on channel 9. A piano without drums plays low piano notes there, so the question asks for a drum.
   - **Its delay**, last, for a grown-up, and it may be skipped (`src/core/piano/tapTest.ts`): any key played along with 16 clicks, the first key starting them so the hands stay at the piano (not in the page's first second and a half, when it may be a key too many of what came before). The first four clicks only give the beat. The middle of the rest is the delay; too few taps, or taps that do not agree within `TAP_TEST_RULES.maxSpreadMs`, are asked again and never kept, as is a run in which the page stood still or was hidden. A mark for each click shows whether its tap was heard. The clicks sound where the game's will, from the piano's drums or the computer.
3. **A piano that sends our notes back** (an echo, which would read as the student's keys) is noticed by itself when three of one question's notes return within `ECHO_RULES.withinMs`: the setup ends there, and the game sends that piano nothing.
4. **The arrow goes one question back**, and out from the first. A pulled cable keeps the answers: the same piano goes on at the question it was at.
5. **What was found is shown before it is saved** (d286), then used at once: the key lights (ft_Y_06), the game's notes and the click (ft_0_07.AC6, AC7). Kept on this computer under the maker and port name (`pianor-admin/pianos`, schema version 1), outside every player's save. The delay comes off the piano's keys before any rule sees them (core_01 slice d), only while the click sounds where it was measured, and goes before the computer's own values on the System config page. It holds the player's habit of tapping early too, which is there in play as well. A piano set up before opens at what was found, where the tap test can be done again alone: runs on the EZ-220 differed by up to 52 ms between sessions (`docs/hardware-notes.md`), so a grown-up may repeat it.
6. **Not asked, because nothing uses it yet:** the pedal, aftertouch, how hard the keys can be pressed (a player's touch is measured on the System config page, core_23), the piano's own metronome (few let a computer start it; the game's click goes to the piano's drums instead).
7. **A piano too short for a piece never stops it** (`src/core/piano/standIn.ts`). Of the 157 pieces, 49 keys hold 144 and 25 keys only 72. Where the whole piece fits an octave or two away, it is played there, so its shapes and the distance of the hands stay (151 and 87 pieces). Else each note without a key is played on the same letter in the nearest octave there is, one press for all notes of a chord on that key. The staff stays as written and every note is still asked and read; the octave sign's 8 (15 for two octaves) with an arrow in a small tag says which way the key lies: by the clef of each line of music when the piece is moved, else at each such note. The awaited key's light goes to the key that plays. The judges know nothing of it (one `PlayMode` before another), so XP, stars and the practice record count the written notes; a grace or an ornament outside the keys is simply left out. A key beyond the ends the setup found (a small controller's octave button) is taken as what it says. Only a piano that was set up has known ends. It holds in everything played from a chart (practice, Learn, the exchanges and tugs) and in the note and shape trainers; the quests of a few bars ask their notes as written.
8. **A piano without MIDI is tried through the microphone** (ft_Y_25): with no piano on the cable, the setup opened from the admin page offers it. The player plays any key; the page marks the key it heard on the picture and names it, and only a Yes makes the microphone this computer's keyboard. No listens again, the arrow lets the microphone go and keeps what was chosen before. A refused or missing microphone is said, with Again. A piano set up by its cable later turns the microphone off, or every key would be heard twice. Not offered on the main menu, where a child without a cable would meet it. What the microphone cannot do yet (Tempo mode, the click and the game's own notes heard as keys) is ft_Y_25's; what is said once it is kept is to play with the metronome off.
9. **A piano left on Transpose is noticed while it is played** (`src/core/piano/shiftWatch.ts`), or right playing reads as wrong and the student unlearns the staff (AX-0). Only the first key at each note tells, because a player looking for the note presses others after it. Five notes in a row, of at least three different ones, all missed by the same step, with a black key for a white one or the other way round at least once: that last part tells it from a hand laid one key off, which misses along the white keys. A little keyboard and "+2" then stand by the clef of each line, and the words come once a player (d312). One right first key takes the sign away. Notes are never counted right because of it: the piano sounds what it sends, and the ear must hear what the staff says. A whole octave is left to the 8 beside the key. Through the microphone an old piano tuned half a step low is noticed the same way.
10. **Bluetooth: the cable first.** On Windows the browser does not list a Bluetooth piano by itself; the setup's page with no piano on it says so, and names the Mac's own tool (Audio MIDI Setup, by Roland's support page), after which the piano is one like any other. For a piano with Bluetooth only, a bridge on Windows 11 (Perfect Bluetooth MIDI for Windows, MIT) says that it makes Chrome list it. Read, none of it tried.

`AX-3 provisional:` the shift's numbers (`SHIFT_RULES`); the setup needs no password from the main menu, since it can only change how this piano is used; the louder light velocity, the wait before the notes, the echo's window, the tap test's numbers (`TAP_TEST_RULES`), the least distance between the end keys.

## The five pianos to be ready for

No maker or shop publishes how many of each model are sold. This is our own pick, from Amazon's bestseller pages as a search showed them, shops' and buyers' guides and the makers' documents, read as search extracts, not opened: **low** certainty for the order, fair for the names. Market reports put Yamaha, Casio and Roland on top, with shares that contradict each other. None was tried by us.

| Piano | Why it is here | What it has that the EZ-220 has not | Covered |
|---|---|---|---|
| Yamaha P-45, P-145 | first in digital pianos on Amazon's page; most guides' first choice | 88 keys; the P-145BT cannot switch Local Control off; no lights | yes; whether it has drums is not known, the click question finds out |
| Roland FP-10, FP-30X | the other usual first choice | the panel's voice sounds only on channel 3 (from 0), General MIDI on the rest; Bluetooth MIDI; a pedal read in steps (half pedal) | sound yes; Bluetooth by rule 10; half pedal when the game uses a pedal |
| Casio CT-S and LK (LK-S250) | Casio leads portable keyboards in one report; the LK lights its keys | lights from the computer on two channels, one a hand, that its menu sets (3 and 2 from 0 by one hobby page); every Casio has the same port name | yes, one light channel; two hands' colours are an idea |
| Akai MPK mini | called the bestselling small controller | 25 keys with octave buttons; drum pads that may send notes; no sound of its own | size and silence yes; a piece that does not fit is played an octave away; pads on channel 9 are ignored already |
| Alesis Recital, RockJam 61 | Amazon bestseller marks among cheap beginners' pianos | some RockJam models have no MIDI at all | with MIDI yes; without it through the microphone |

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | **Built.** The setup of a MIDI piano, its record, the offer on the main menu, the admin page's button | medium |
| 2 | **Built.** The tap test: a grown-up plays along with a click; the delay is shown, kept for this piano and taken off its keys; refused when the taps are uneven | simple |
| 3 | **Built.** A short keyboard: a piece with notes it lacks is played an octave away, whole or note by note, and marked so | medium |
| 4 | **Built.** A piano without MIDI: the setup turns the microphone on (ft_Y_25), asks for one key and says whether it was heard | simple |
| 5 | **Built.** Transpose noticed while playing: every note wrong by the same step shows a symbol; Bluetooth pianos: what to do when Chrome does not list one | simple |

## TODO

- TODO(R3): the short piano's keys in what still asks notes as written: the ear, chord and touch trainers, the lessons, the colour row, the quests that hear the keys before the judge does (transposing, endings, the steady beat, mending) (mostly around middle C, so only pianos of 25 to 32 keys meet it), and the 8 with its arrow on the staves of the exchanges and tugs, which take the stand-in keys but do not mark them.
- IDEA: where a piece does not fit whole, move one hand's bar or phrase that fits, so a tune keeps its shape and its fingers; single notes only as a last resort.
- TODO(R3): a shifted piano noticed in the note, shape and ear trainers and in the quests that ask notes as written; only what is played from a chart watches now.
- NEEDS-HUMAN: the setup on the real EZ-220 from the admin page: it should find lights on channel 0, sound on channel 1 and the drums; two tap tests in a row should agree within about 15 ms; and on any other piano at hand, one without MIDI through the microphone too.
- IDEA: two light channels on a Casio, one a hand.

## Acceptance criteria

- **ft_1_89.AC1** An unknown MIDI piano is set up from the main menu in one walk, answered on its own keys, whatever it has: lights or none, sound or none, an output or none.
- **ft_1_89.AC2** The two end keys give the size; a transpose or octave shift, an impossible size and a highest key under the lowest are each caught.
- **ft_1_89.AC3** The light channel is found from the key the player sees lit, whichever it is, confirmed by a second key, and the game's own notes never go to it.
- **ft_1_89.AC4** A piano that sends our notes back is found out and gets nothing sent; one that gave no sound gets no notes by itself.
- **ft_1_89.AC5** What was found is kept for that piano on this computer and used at once and after a restart; a broken record reads as empty.
- **ft_1_89.AC6** An EZ-220 plays as before with no setup and no offer; "not now" is remembered until the next start; the admin page opens the setup for any piano.
- **ft_1_89.AC8** The tap test finds the delay from taps along with the clicks, refuses uneven or too few taps, and can be done again alone; the delay comes off that piano's keys only, and only while the click sounds where it was measured.
- **ft_1_89.AC9** On a piano that lacks notes of a piece, the piece is played to its end on the keys there are: moved whole where it fits, else note by note, judged right in Wait and Tempo mode, marked on the staff, a wrong key still wrong. A piano not set up and one with all the keys change nothing.
- **ft_1_89.AC10** With no piano on the cable, the admin page's setup turns the microphone on, shows the one key it heard and keeps the microphone only after a Yes; a refusal is said and can be tried again; a piano set up by its cable turns the microphone off.
- **ft_1_89.AC11** A piano that sends every key by the same step off is noticed after a few notes, shown on the staff by how much, and forgotten at the first right key; a hand laid one key off, an octave, one key pressed over and over and mixed mistakes are never taken for it.
- **ft_1_89.AC7** [human] On a real piano that is not an EZ-220, the setup finds what the piano has, and the game then plays, lights and clicks on it.
