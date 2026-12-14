# Hardware notes (EZ-220)

Filled in by the ft_0_01 spike, run by a human on the real keyboard: `npm run spike`, the steps in `docs/hardware-test-checklist.md`, then paste the page's summary below. Agents do not write results here that they did not observe. Everything below is an **assumption** until marked **verified** with date, OS, browser and keyboard setup.

Channels count from 0 here and in the code (the status byte's low nibble), as the maintainer counts them; the spike page and the keyboard's own menu count from 1, so their "channel 1" is channel 0.

What Yamaha's manuals say about the keyboard (MIDI messages, key lights, Local Control, voices, drum map) is in `docs/hardware/ez-220-reference.md`, marked per manual and unverified until it is confirmed here.

## Facts (verified on hardware)

### Hardware spike (sections 1 to 6)

Run on the reference laptop (Windows), in Chrome, Yamaha EZ-220 on USB. The page summary of the run:

- Browser: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/<version> Safari/537.36`

Seen by the page:

- Input: Digital Keyboard (Yamaha Corp.), connected
- Output: Digital Keyboard (Yamaha Corp.), connected
- Key presses: 158, releases: 158, on channel 1
- Key releases arrive as note-on with velocity 0 (158 of 158)
- Velocity: 20 to 72
- Keys played: MIDI 52 to 81
- Active sensing: 2964 messages, about every 200 ms
- Other messages: 4 (clock: 26548)
- Browser delivery delay (page received minus MIDI timestamp), median: 28 ms

Answered by the person at the keyboard:

- Keys light up when the computer sends notes: yes (ch 1)
- The keyboard also sounds the notes the computer sends: yes
- Local Control: local control off = no keyboard sound but key is sent, echo back sounds key
- Unplug and plug back in works without reloading: yes

Tap test (spike section 6; "after the click" is the key's MIDI timestamp minus the click's scheduled output time on the browser's clock):

| Run | Median | Spread | Clicks matched | Range |
|---|---|---|---|---|
| 1 | 76.6 ms | 14.9 ms | 12 | 43.6 to 117.6 ms |
| 2 | 128.9 ms | 15.4 ms | 14 | 84.9 to 181.9 ms |
| 3 | 89.7 ms | 7.9 ms | 14 | 58.2 to 110.2 ms |
| 4 | 83.8 ms | 12.0 ms | 14 | 67.7 to 128.7 ms |

What this settles (read from the numbers above):

- **One port each way**, both named "Digital Keyboard", maker "Yamaha Corp." in Chrome (Windows lists two port entries, "[0]" and "[1]"; Chrome showed one input and one output).
- **Key presses go out on MIDI channel 0**, and **no press or release was lost**: 158 presses and 158 releases. **No stuck keys.**
- **Releases are note-on with velocity 0**, never note-off (0x80), as the manual says. The parser already treats that as a release (ft_0_06.AC2).
- **Velocity seen: 20 to 72.** Whether the keys were pressed as hard as possible is not recorded; the full range (and the keyboard's Touch setting) is untested. Rules use velocity only relative to the keyboard's range and the player's own (core_23, d367); both are set and measured on the System config page (ft_1_63).
- **Active sensing about every 200 ms**, and **a MIDI timing clock (0xF8) all the time**: 26548 clocks during the session (about 9 minutes of clock at 120 BPM, against about 10 minutes of active sensing: a clock running for most of the run); what the 4 other messages were is not in the summary. Whether the keyboard's metronome or a style was on is not recorded, so "the clock is always sent" is not yet known (section 10). The parser drops both (`src/io/midi/parse.ts`, tested), so the game ignores them.
- **Key lights work from the computer on channel 0**, and the lit note sounds at its velocity: **velocity 1 lights the key with no sound**, and velocity 0 is a release that lights nothing (checked by the maintainer on the keyboard). **Channel 1 is the plain piano.** A lit key goes dark on a note-off (0x80) and on a note-on at velocity 0 (checked by the maintainer). Channels 2 and 3 are not recorded.
- **Local Control (CC 122) works as the manual says:** off, the keyboard is silent but still sends the key; echoing the key back sounds it. Whether the echo felt late is not recorded.
- **Hot-plug works without a reload.**
- **Browser delivery delay, median 28 ms:** a message reaches the page about 28 ms after its own MIDI timestamp. The game judges on the timestamp (`MIDIMessageEvent.timeStamp`, mapped to the audio clock in `src/io/midi/WebMidiKeyboard.ts`), so this delay does not count against the student; code that used the arrival time instead would add it.
- **Tap test: steady inside a run (spread 8 to 15 ms), not between runs (median 77 to 129 ms).** The number is everything between "the browser schedules the click" and "the key's timestamp": the computer's audio output delay (Chrome reported about 40 ms in an earlier browser-pane check, d016, not on this laptop), the person's anticipation and reaction, and the USB-MIDI path. It cannot be split into those parts from this test.

Not done in this run (the keys at both ends, the pedal, section 4 and the drums since done in the Live check): switching the keyboard off and on with the page open (section 3 steps 2 and 3), the other browser (section 7, Edge), the recordings for replay fixtures (section 8), the keyboard's metronome (section 10), sounds from the computer (section 11, needs human).

### Live check with an agent

The maintainer at the keyboard (Windows, Brave with Web MIDI, port "Digital Keyboard"), an agent sending and logging raw MIDI from the game's page. Channels count from 0.

- **Key lights:** only channel 0 lights keys. On channel 0 a note-on at **velocity 1 lights the key with no sound**, at 64 it lights and sounds, at **0 it is a release and lights nothing**. A note-off (0x80) or a note-on at velocity 0 darkens a lit key. Channels 1, 2 and 3 light nothing.
- **Light Guide button:** it turns the computer's lights off, and on again (a lit key comes back).
- **Voices:** channel 1 plays piano; channels 2 and 3 play an organ-like voice. Bank 0/112, program 0 on channel 1 plays piano (the game's voice choice works).
- **Drums:** channel 9 (General MIDI's "channel 10") plays drums: notes 36 and 38 gave two drum sounds.
- **Range:** the lowest key sends MIDI 36, the highest 96.
- **Velocity:** 7 (softest) to 119 (hardest) at the default Touch setting.
- **Sustain pedal:** sent over USB as CC 64, 127 down and 0 up.
- **Transpose and Keyboard Octave shift the notes sent:** Transpose +1 sent middle C as 61, Octave +1 as 72.
- **Clock:** the keyboard sends a MIDI clock all the time at its own tempo (112 BPM as found, 119 after setting 119), with no style or metronome started.

### First check

Windows, EZ-220 on USB straight into the reference laptop. Only a first check: the game was played, nothing was measured and the spike page sections were not worked through yet.

- **Windows sees the keyboard as a class-compliant USB-MIDI device, no Yamaha driver installed.** Device Manager lists it as "Digital Keyboard" (USB vendor id `0499`, Yamaha), status OK, with two MIDI port entries, "Digital Keyboard [0]" and "Digital Keyboard [1]" (read from Windows by the agent while the keyboard was plugged in).
- **The game is playable on the real keyboard** in Chrome or Edge at `npm run dev`: key presses reach the game and pieces can be played.
- **The Claude desktop app's built-in browser pane cannot use the keyboard:** the spike page there shows Web MIDI as present but access refused ("Permission to use Web MIDI API was not granted"), without a prompt. Open the pages in Chrome or Edge itself. Agents testing through that pane only ever reach the virtual EZ-220.

## Yamaha YDP-166 (a second keyboard): **unverified**

The YDP-166 (Arius, 88 keys, USB to host, no key lights). Nothing below is observed on one yet; its profile is `YDP166_PROFILE` in `src/io/midi/keyboardProfiles.ts` (ft_0_06.AC5).

- Assumed: it is class-compliant like the EZ-220 and its port is named like Yamaha's other digital pianos, "Digital Piano", or carries the model. If the port has another name, the game still takes it (the first connected input), but plays it as an unknown keyboard: the game's notes on channel 2, which may sound with another voice or not at all.
- Assumed: keys go out on channel 0, releases as note-on velocity 0 or note-off (both are read), all 88 keys, MIDI 21 (A0) to 108 (C8). Pieces never ask for a key outside C2 to C7, so the keys below and above are only ever a wrong note.
- Assumed: notes it receives on channel 0 sound with the panel's voice, so the game sends no voice and plays its own notes there (no lights to give an answer away). Its bank numbers are not checked against Yamaha's MIDI reference for the model.
- Unknown: whether it sends the notes the computer plays back out over USB (an echo would be read as the student's keys), its latency, and the pedal.
- To verify: the spike page (`npm run spike`) sections 1, 2, 3, 6 and 11 of `docs/hardware-test-checklist.md`, then the "Piano: keyboard" setting with a piece preview. Needs human.

## The reference screen

A **1920x1080** screen at **125%** display scaling, the common laptop setting on Windows. Chrome then reports 1536x864 CSS pixels with `devicePixelRatio` 1.25; the game draws its canvas in physical pixels (1920x1080), so the pixel art is 5 screen pixels per art pixel and the staff is drawn at full resolution. How sharp it looks to the student on the real screen: **needs human**.

## Assumptions (unverified)

- The keys at the ends of the range (MIDI 36 and 96) arrive like the others (only MIDI 52 to 81 were played).
- The sustain pedal (CC 64) arrives over USB (manual: yes; not tried).
- Edge behaves like Chrome (not tried).
- **Channel 1 sounds without lighting keys**: verified (Live check above). The game's own notes go out on channel 1 when the admin screen's piano switch is on "EZ-220" (ft_0_07.AC4), so confirm it: with that setting, play a piece preview and check that the keys stay dark and the notes sound, and whether they come late. Needs human.

## What the results mean for the design

- **Transpose or Keyboard Octave left on makes right notes wrong.** The keyboard sends the shifted note, so a student who set Transpose +1 plays C and the game hears C#. TODO(R2): ft_0_06 decides how the game notices it (for example: every note wrong by the same interval) and what symbol says so.
- **Key-light hints are silent (ft_Y_06).** The game lights a key as a note-on on channel 0 at velocity 1, so a hint never tells the answer by ear (AX-0). A note-off darkens it.
- **Tempo mode needs latency calibration, and it may need it per session, not once per device (core_01 slice d).** The offset (77 to 129 ms) is larger than the provisional perfect window (60 ms either side, d038), so an uncalibrated Tempo mode would grade presses that sound on time as late. The four runs differ by up to 52 ms, more than the 10 ms the checklist calls steady, while each run is steady in itself; so a short tap-along before a Tempo session (or a re-check) fits the numbers better than one stored value. Window sizes stay provisional until slice d. Wait mode is not affected.
- **Durations need no calibration** (core_01 slice f): press and release take the same path, confirmed by the matching press and release counts.

## Metronome of the keyboard (core_02): **open, unverified**

The keyboard sends a MIDI clock at its own tempo all the time (verified, Live check). Whether its own metronome can be switched, set or read over USB-MIDI is **not known**. Do not assume it. The questions (does a note, a system-exclusive message or the Start and Stop messages start it; does the keyboard send a MIDI clock) are in section 10 of `docs/hardware-test-checklist.md` and need a person with the keyboard. The run saw a MIDI clock all session long (26548 clocks), with the state of the keyboard's metronome not recorded, so the first question is half answered: the keyboard does send a clock over USB, but whether it follows its own metronome is still open. Yamaha's published MIDI data format is summarised in `docs/hardware/ez-220-reference.md` (per manual, unverified): the keyboard's metronome can only follow an external clock after External Clock is switched on at the keyboard, and no message to start it is documented. Until this is answered the browser click (Web Audio, on the audio clock) is the only metronome the game uses. Chosen way, if the check passes: the game leads the keyboard's metronome over External Clock (d348). The live check: metronome button on and off (does it send `FA`/`FC`?); External Clock on, metronome on (silent until the game's clock?); the game sends `F8` at 60 then 90 BPM, then stops (does the click follow, then stop?); `FA`/`FC` (restart on beat 1?); power off and on (does External Clock stay on?).

## Latency numbers

The timing lab (`timing.html`, ft_Y_27) measures the parts of the delay without the player's timing: speakers to microphone, MIDI out to the keyboard's sound, and a key's MIDI time against its own sound (the microphone's delay cancels when they are added up). Run on the reference laptop (Windows, Brave, its built-in microphone array, 48 kHz), two sessions, keyboard reverb on in the first and off in the second:

| Test | First session | Second session |
|---|---|---|
| 1. Speakers to microphone | 136.7 ms ± 0.9 | 136.5 ms ± 0.7 |
| 2. MIDI out to the keyboard's sound at the microphone | 79.5 ms ± 4.8 | 92.2 ms ± 5.4, then 83.5 ms ± 5.7 |
| 3. A key's MIDI time minus its sound at the microphone | −60.8 ms ± 1.0 | −45.2 ms ± 3.4 |
| Keyboard sounds later than the speakers by (2 − 1) | −57.2 ms | −53.0 ms |
| MIDI there and back (2 + 3) | 18.8 ms | 38.3 ms |
| **A press exactly on the click is judged late by (1 + 3)** | **76.0 ms** | **91.3 ms** |

- **The speakers are the big delay.** The browser reports 30 to 41 ms of output delay; the laptop's speakers are about 65 to 70 ms later than that. The EZ-220 sounds a note sent over MIDI more than 50 ms before the laptop sounds the same note.
- **The keyboard tests move about 15 ms between sessions** while each session is steady in itself; the speaker test does not move. Not yet known why (how hard the key is struck changes how fast the note rises; the Windows MIDI driver's stamps may also wander). It agrees with the tap test's spread between runs (above).
- **The judged-late delay (76 to 91 ms) explains the tap test's 77 to 129 ms:** the system delay plus the player's own tapping habit. It is larger than the perfect window (60 ms either side), so Tempo mode needs the offset (core_01 slice d).
- **Test 3 needs short taps, let go, about 2 seconds apart.** Held or quickly repeated notes (or reverb) still ring when the next press comes, and the microphone then misses most onsets. Test 1 hears nothing when the laptop's own volume is low.
- Not yet run: the metronome match and the keyboard against the speakers by ear.


Measured on the reference laptop in Chrome (tap test, four runs, table above): **median 77 to 129 ms, spread 8 to 15 ms per run**; browser delivery delay after the MIDI timestamp, median 28 ms (not part of the judged time). Not yet measured: Edge, the tablet, the delay of sounds sent to the keyboard (section 11), whether the echo with Local Control off feels late.

## Go / no-go for the browser stack

**Go** ([d334](decisions/play.md#d334)): the maintainer tested the real keyboard and gave the go. Against the proposal in `docs/hardware-test-checklist.md`: Chrome on the reference laptop sees the keyboard (met), every press and release arrives with velocity (met, 158 of 158), it recovers from unplugging without a reload (met), the tap test is steady inside each run (met, spread under 20 ms), and the median is under about 100 ms in three of four runs (one run 129 ms). Edge is not tried. Tempo mode needs calibration (above) before its timing counts.

