---
id: "ft_0_07"
title: "Audio"
scope: "Salamander sampled piano or the attached EZ-220 by itself, metronome, one audio clock"
effort: "done"
status: "done; not yet heard on the real EZ-220: the click and the notes there by themselves (Human)"
completeness: 100
---
# ft_0_07: Audio

Sampled piano playback and metronome via Web Audio, using one audio clock for the whole game (d016). Sample source: Salamander Grand Piano (CC BY 3.0), recorded in `docs/assets.md`. The human sound check is in `docs/testing.md` section 8. Index: [FEATURES.md](FEATURES.md).

## Acceptance criteria

- **ft_0_07.AC1** Notes play with low latency on key press on the real device. [human]
- **ft_0_07.AC2** The metronome stays in sync with the song clock, in a test.
- **ft_0_07.AC3** The admin screen switches the piano between the full recordings and the light ones (each sample cut to 5 seconds with a 1-second fade, mono: about a fifth of the memory once unpacked) while the game runs, without fetching the files again; the choice is kept in the device's admin settings. Built: `src/io/audio/lightSample.ts`, `SamplerPiano.setSound`, `pianoSound` in `src/core/admin/adminSettings.ts`, the button in `AdminScene.ts`; tests beside each and in `tests/e2e/player-screens.spec.ts`. Not verified: how the light piano sounds on the laptop [human].
- **ft_0_07.AC4** A place on the same switch, "Piano: keyboard", plays the game's own notes (piece preview, ear trainer, the count-in's grace note, on-screen keys) on the attached keyboard as MIDI notes on the channel of its profile (channel 1, counted from 0, on the EZ-220, ft_0_06.AC5), so no piano samples are fetched or held while it is attached; with no keyboard, or when it is unplugged, the full samples load and play. Notes placed ahead on the song clock keep their time as Web MIDI timestamps; on the EZ-220 the voice is Grand Piano 1 by bank select and program change; a keyboard whose bank numbers are not known keeps its panel's voice. Built: `src/io/midi/KeyboardPiano.ts`, `src/io/audio/RoutedPiano.ts`, `WebMidiKeyboard.output()`, `deferLoad` on `SamplerPiano`, wired in `src/compose.ts`; tests beside each and in `tests/e2e/player-screens.spec.ts` (virtual EZ-220). Not verified [human]: how late a note sent to the keyboard sounds (`docs/hardware-notes.md`).
- **ft_0_07.AC6** "Piano: automatic", the default ([d381](../decisions/play.md#d381)): the game's own notes play on the attached keyboard by themselves when its profile says its sound is verified (`autoSound`: the EZ-220, or a piano whose player heard it in its setup, ft_1_89), else on the full samples; the three other places are an explicit choice. A keyboard that leaves or returns in the middle of a piece moves the notes with it and leaves none hanging: a note due later than 120 ms waits in the game, so a stop drops it. Settings saved while the full piano was the default (version 1) read as automatic, since `full` was written along with every other setting. If the browser has not answered about MIDI after 1.5 s the samples load meanwhile. The virtual EZ-220 is silent, so nothing goes to it by itself. Built: `src/io/audio/RoutedPiano.ts`, `src/io/midi/KeyboardPiano.ts`, `src/core/admin/adminSettings.ts`; tests beside each and `tests/e2e/keyboard-sound.spec.ts`.
- **ft_0_07.AC7** The metronome's click sounds on the keyboard's drums (channel 9, counted from 0) wherever the game's notes play on the keyboard and its profile knows its drums, and never on both; every screen's click takes this way, since all use the one metronome. The keyboard gets each click with the time stamp of the moment the keys are measured on, so the late reading should be MIDI there and back only. The first beat of the bar has its own drum. The delay set for the speakers' click (`MIDI_LATENCY.lateMs`) is not taken off the keys then, but one of its own (`keyboardClickLateMs`, 0 until set). Music that plays from the computer asks for its click there too (`onComputer`). A drum message coming in is no key press. A keyboard pulled out can swallow the one click already sent to it. `AX-3 provisional:` bass drum and snare (36, 38), the two notes heard on the real keyboard; the drums and their loudness are on the System config page (`KEYBOARD_CLICK`). Built: `src/io/audio/Metronome.ts`, `KeyboardPiano.click`; tests beside each and `tests/e2e/keyboard-sound.spec.ts`. Not verified [human]: `docs/hardware-test-checklist.md` section 12.
- **ft_0_07.AC5** A note of the sampled piano is heard at the moment it is placed on, like the metronome's click: each sample starts 2 ms before its sound, faded in, not at the 8 to 16 ms of quiet and key noise its recording begins with (which differ from key to key). Built: `src/io/audio/promptStart.ts`, tests beside it. Measured on the 61 keys in an offline render: from 6 to 17 ms (median 14) to 2 to 6 ms (median 2).

## TODO

Work tags ([how-we-work.md](../how-we-work.md)); the closed issue in brackets keeps the earlier discussion.

- TODO(R3): the compressor on the sound bus (`createAudio.ts`) looks 6 ms ahead, so piano and click both come 6 ms late. A plain volume with a soft clip has no such delay, but it changes how loud and even the piano sounds, so somebody listens before it is swapped.
- NEEDS-HUMAN: steps `click` and `tempo` of `docs/hardware-test-checklist.md` at the EZ-220: which drums sound best as the click, how loud, and the late reading with the click from the keyboard.
- TODO(R3): rhythm practice's drum sounds on the keyboard over MIDI, through `KeyboardPiano` as the click goes (AC7). What the keyboard does with other channels, voices and latency: `docs/hardware-notes.md`.
