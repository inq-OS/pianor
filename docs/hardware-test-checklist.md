# Hardware test checklist (EZ-220)

For the person at the real keyboard (ft_0_01). It takes about 45 minutes. The spike page measures what it can see (MIDI); you answer what only you can see and hear (lights, sound). Then paste the page's summary into `docs/hardware-notes.md`. An agent can help tidy the notes but never writes a result nobody observed.

For another keyboard (the YDP-166) the same sections apply but key lights (section 4); write its results in its own section of `docs/hardware-notes.md`.

Done so far: sections 1 to 6 in Chrome (results in `docs/hardware-notes.md`; not tried there: power off and on with the page open, section 4 steps 2 and 3), and the go (d334). Open: sections 7, 8, 10 and 11.

## Before you start

- The laptop with Chrome and Edge up to date, the EZ-220, its USB cable (USB-B to USB-A), and speakers or headphones on the computer.
- Start the page: `npm run spike` (it opens `http://localhost:5173/spike.html`). Use Chrome or Edge itself: the Claude desktop app's built-in browser pane refuses MIDI access. To see the page work without the keyboard first, add `?device=virtual` to the address.
- Keep the page's MIDI log open; "Download the log (JSON)" at any point keeps everything it saw.

## 1. Connect

1. Keyboard on, then plug in the USB cable. Reload the page and allow MIDI when the browser asks.
2. Under "MIDI ports": is there an input and an output? Write down their names and maker exactly as shown.
3. Unplug, switch the keyboard off, plug in, switch it on: does the port appear this way round too?

## 2. Keys in

1. Press single keys softly and hard; the lowest (C2) and the highest (C7); hold a key for a few seconds; a three-key chord; one key fast and repeatedly.
2. In the log: does every press and every release appear? What velocities (the summary line shows the range)? How do releases arrive (note-on with velocity 0 or note-off)? Any key that stays down in the log after you let go?
3. Leave it alone for 10 seconds with "Show active sensing and clock" ticked: what does the keyboard send by itself?
4. Sustain pedal (only if one is plugged into the keyboard; core_01 slice f): press and release it a few times. Does the log show "Sustain pedal = 127" and "= 0" (control change 64) for each? Write yes or no in `docs/hardware-notes.md`.

## 3. Unplug and plug back in

1. While the page is open, pull the USB cable: the port list and "plug events" should change. Plug it back in and press keys: do they show again without reloading?
2. Switch the keyboard off and on again with the page open. Note what happens.
3. If the keyboard switches itself off after a while (auto power-off), note after how long and what the page shows.

## 4. Key lights

1. Choose the output under "Send to". Channel 1, note 60 (C4), velocity 64, length 1000: "Send note". Does the C4 key light up? For how long? Does the keyboard also sound the note?
2. Try velocity 1 and 127. Try "Light C4 to C5".
3. Try channels 2, 3 and 4 (some keyboards light keys for a lesson part on another channel). Note which channel works, if any.
4. Silent key lights (the page counts channels from 1, as the keyboard's menu does; the game's channel 0 is the page's channel 1): channel 1, velocity 1, "Hold note". Write down whether the C4 key lights and whether the keyboard sounds it. Then "All notes off": does the light go out?
5. End with "All notes off".

## 5. Local Control

1. "Local Control off (CC 122)", then play keys: does the keyboard still sound its own keys? Do the keys still appear in the log?
2. If nothing changed, look for Local Control in the keyboard's function settings and try it there.
3. With Local Control off, tick "Echo every key back to the keyboard" and play: the keyboard should now sound the keys through the computer. Does it feel late?
4. Set Local Control back on (button or menu) and untick the echo.

## 6. Tap test

1. Use the computer's speakers or headphones, not the keyboard's sound.
2. "Start the tap test" and press any key exactly with each click. Run it three times.
3. Results within about 10 ms of each other are steady. Write all three down (the summary includes them).

## 7. The other browser

Repeat sections 1, 2 and 4 in Edge (or Chrome, whichever you did not use).

## 8. Recordings for the tests

1. "Clear" the log. Play Little Steps once cleanly: C D E F | G (long) F (long) | F E D C | C (very long). "Download the log (JSON)".
2. Clear again and play it once with a few mistakes (a wrong key, then the right one). Download again.
3. Give both files to the agent with a note of the mistakes you made: they become real replay fixtures in `tests/replays/` next to the synthetic ones.

## 9. Write it down

1. Answer the questions under "Results for docs/hardware-notes.md", then "Make the summary" and "Copy".
2. Paste it into `docs/hardware-notes.md` under "Facts", and move anything now confirmed out of "Assumptions".
3. State go or no-go for the browser stack (below).

## 10. The keyboard's own metronome (core_02, optional, after the sections above)

The browser has its own click (`docs/features/core_02-metronome.md`); this asks whether the keyboard's metronome could be used or followed instead. Nothing here is known yet, and the spike page cannot send most of it: it asks for MIDI access **without** system-exclusive permission and has no buttons for Start, Stop or system-exclusive messages, so the second and third questions need the spike page extended first (Yamaha's published MIDI data format is summarised in `docs/hardware/ez-220-reference.md`).

1. Switch the keyboard's own metronome on (its Metronome button) and tick "Show active sensing and clock" on the spike page. Does the keyboard send a MIDI clock (timing clock, 0xF8, 24 per quarter note) or Start and Stop messages (0xFA, 0xFC) while it clicks? Does the log show anything at all? Does the beat change when you change its tempo?
2. Can the keyboard's metronome be started or stopped from the computer? Try a MIDI Start (0xFA) and Stop (0xFC) to the output, and, once the page can ask for system-exclusive access, the messages from Yamaha's data format. Note what each did.
3. Can its tempo be set from the computer, or read from it?
4. Write down the answers under "Metronome of the keyboard" in `docs/hardware-notes.md`. If the answers are all no, the game's own click (section 12) stays the only one.

## 11. Sounds from the computer: what is left (needs human, optional)

Needs human: the keyboard plays drums sent on MIDI channel 10 and a voice on channels 2 to 4, and lights keys on channel 1 only (`docs/hardware-notes.md`, Live check). The spike page has no buttons for what is left; any small MIDI tool that can send a note to the keyboard's output will do.

1. Do sent notes still sound with Local Control off (section 5), and do they get mixed up with key lighting (section 4)?
2. Tap a drum note (36 on channel 10) from the computer in time with the metronome: does the delay feel like the tap test (section 6)?
3. On another keyboard than the EZ-220 (the YDP-166): send a note on MIDI channel 1, 2 and 10. Which voice or drum does each sound with?
4. Write down the answers under "Sounds from the computer" in `docs/hardware-notes.md`.

## 12. The game's sound and click on the keyboard (ft_0_07.AC6, AC7; needs human)

With the EZ-220 on and Admin's piano on "automatic":

1. Open a piece and switch the click on. It comes from the keyboard, not the laptop, no key lights up and no wrong note shows.
2. Is the click loud enough beside your playing, and is the bar's first beat easy to tell? On Admin, System config, try the drum notes of `KEYBOARD_CLICK`: 22 and 21 (per the manual, metronome bell and click), 37 (side stick), 36 and 38 (as set). Which pair is best, and does any stay silent?
3. Play a piece's preview: the notes come from the keyboard, together with the click, and stop at once when you stop it.
4. Switch the keyboard off in the middle of a clicking piece, then on: the click moves to the laptop and back, and no note hangs.
5. Play a piece you know well in Tempo mode, in time with the click, three times, then download the CSV on the timing lab page: how late the keys read is the number that used to be 76 to 91 ms.

## 13. The band on the keyboard (ft_1_81.AC22; needs human)

With the EZ-220 on and Admin's piano on "automatic", open a song's "Chords and backing track", pick Piano with the guitar button and press play:

1. Everything comes from the keyboard, the count-in too, and no key lights up.
2. The low part sounds as a double bass, not a piano or an organ. With "trading" on, the game's four bars sound as a guitar over the piano.
3. Is the bass too loud or too soft against the chords? Is the middle of the five loudness steps right beside your own playing, and are the softest and the loudest far enough from it?
4. Play along: no key you hold is cut off by the band.
5. Switch the keyboard off in the middle: the laptop goes on with the band. On again: it moves back, and no note hangs. The same with the cable pulled while the keyboard stays on: what rings may ring on, and is silent once the cable is back.
6. Does the band sound exactly with your keys when you play on its beat, and with the count-in's clicks?

## Go or no-go (proposal: the maintainer decides)

- **Go** when Chrome or Edge on the laptop sees the keyboard, gets every key press and release with its velocity, recovers from unplugging (without a reload, or with one, noted), and the tap test is steady (spread under about 20 ms) with a median under about 100 ms. Wait mode does not need tight timing; Tempo mode later wants the delay measured and taken off.
- **Not needed for go:** key lights (a later hint, ft_Y_06) and Local Control.
- **No-go** when no browser gets the key presses, presses are lost, or keys stick. Next steps then: a Yamaha USB-MIDI driver, another cable or USB port, or a desktop wrapper such as Electron (`docs/architecture.md`, platform).
