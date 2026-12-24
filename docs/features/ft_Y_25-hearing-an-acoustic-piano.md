---
id: "ft_Y_25"
title: "Hearing an acoustic piano"
scope: "An acoustic piano plays the game through a microphone (built-in or USB) or a pickup on the soundboard: the game hears which keys were struck and when, tested against the keys it awaits, and sends them as ordinary note events; a key sensor strip under the keys (bought or built) needs no game change because it is a USB-MIDI keyboard"
effort: "large"
status: "started: the listener reads single notes of a real upright it never heard (offline, on open recordings), its keys play Wait mode and the note trainer; chords are read less surely; Tempo mode takes it and reads the microphone's delay from the click (synthetic sound only), and nobody has tried it on a piano in the room"
completeness: 45
depends_on: ["ft_0_06", "ft_0_08", "core_01", "ft_Y_06"]
---
# ft_Y_25: Hearing an acoustic piano

Started (slice 1). Index: [FEATURES.md](FEATURES.md). Decision: [d341](../decisions/play.md#d341). The design study, with the physics, the electronics and the sources, is
[acoustic-piano-input.md](../hardware/acoustic-piano-input.md); this file holds the rules and the plan. It fills the
"Audio input" row of [futureproofing.md](../futureproofing.md) behind `KeyboardInput` and `NoteEvent`.

AX-0: a student with a real piano practises on it, and the game must read that playing as surely as a MIDI key. A
listener that calls a right note wrong teaches the wrong thing, so being sure comes before being quick.

## Rules

1. **One more keyboard.** A listener is a `KeyboardInput` (`MicrophoneKeyboard`, `source: 'microphone'`) and sends the
   same `NoteEvent`s as MIDI. It is used when the admin page's keyboard is `acoustic` (the choice exists, d337). Nothing
   in the judge, the trainers or the screens changes for it except rules 3, 4 and 6.
2. **Inputs.** Any audio input the browser offers: the laptop's built-in microphone, a USB microphone, or a pickup
   through a USB audio interface (a Hi-Z input for piezo discs). One input at a time; two are not combined (the study,
   section 3.2: triangulation, Doppler and two-device beamforming do not help). The browser's voice processing is off.
3. **The awaited keys guide the ear, never the verdict.** The screen gives the listener the keys the judge awaits (from
   the play state, where the key-light hint is fed) and the listener asks less evidence for those than for the others. It
   reports only what it heard; the judge decides. A key the sound does not support is never reported, awaited or not.
4. **Late events, true times.** An event carries the corrected time of the key's strike, not the time it was recognised.
   The listener reports how late its events arrive (`lagMs`); in Tempo mode the judge's clock runs that far behind the
   playhead, so no window closes before its notes can arrive. The mark under a note comes that much later than with a cable.
5. **Calibration** on a plain application page (d338), per computer in the admin settings: choose the input and see its
   level; three seconds of silence for the noise floor; a few keys for the piano's tuning (pianos sit at 440 to 442 Hz
   or below); the input's latency, measured by a click the microphone hears, or by eight taps with headphones; and, by
   choice, every key once for the piano's own sound (better chords). `AX-3 provisional:` this order and these steps.
   TODO(R3): sketch the page for the maintainer before building it (d282); waits on a first try of a real acoustic piano (AC7).
6. **The game's own sound.** With a listener the game's piano voice is silent for the student's keys; the listener
   ignores the time the game sounds notes (phrases, demos, questions) and the metronome's clicks; place sounds and music
   are turned down while it listens. Accompaniment under the student's own notes asks for headphones.
7. **What is not measured is not scored.** A listener cannot hear every release (pedal, undamped top), so holds are left
   out of the score for a run played through it, neither given nor taken (AX-2), and the pedal is not judged.
   `AX-3 provisional:` holds out rather than judged where a release was heard. TODO(R3): settle on
   recordings.
8. **Unsure is shown, not guessed.** An onset whose keys the listener cannot settle is reported as nothing, and the
   staff shows a small mark by the awaited note so the student knows the sound was heard but not read (d312: a symbol,
   no words). `AX-3 provisional:` the mark and its place; sketch first (d282).
9. **Key sensors are MIDI.** A key sensor strip (QRS PNOscan or one built from the study's section 5.2) appears as a
   USB-MIDI keyboard and goes through `WebMidiKeyboard` with no rule of this file; its keyboard profile says whether it
   lights keys.

## Plan

0. NEEDS-HUMAN: recordings for the spike, kept in `private/` (never committed): the EZ-220 played through its own
   speakers while its MIDI is recorded (exact labels for free), then an acoustic piano: every key once, slow scales,
   the level 1 pieces, chords, each with the laptop's microphone and a USB microphone on the music desk. With
   them, measure the detector offline: keys right, keys missed, keys invented, octave mistakes, timestamp error.
1. **Built.** The listener in `src/core/listen/`: every 11 ms the sound is gathered into bands a third of a half step wide
   (`bands.ts`), a small trained detector (`detector.ts`, about 4,500 numbers) gives each key a chance that it was just struck, and
   `listener.ts` sends the keys that are sure enough 32 ms after the first sign of a strike, awaited keys on less, timed
   where the sound rose most; a key is let go on a -20 dB fall. The `MicrophoneKeyboard` in `src/io/audio/mic/` (a capture
   worklet on the audio thread, the listener on the main thread); the admin page's acoustic piano turns it on and says
   whether the browser allowed it; practice (Wait mode) and the note trainer give it the awaited keys; the game's piano
   never sounds its keys. The seam is `MicrophoneInput` (d341). What it reads right and wrong on real pianos is in the study,
   section 8. Not done here: the game's own notes can still be heard as keys (rule 6, slice 2). NEEDS-HUMAN: Little Steps
   in Wait mode on a real acoustic piano with the laptop's microphone and with a USB one (AC7).
1b. TODO(R3): surer chords. The awaited keys need less to show, and that same help lets a key of the chord that was not struck
   pass now and then; a larger check run once a strike would need no such help. Measure it as in the study, section 8.
1c. TODO(R3): while the acoustic piano is chosen and the microphone is not on (refused, none, failed), the practice and
   trainer screens show a crossed-microphone symbol (d312), so a student is never left playing to a game that cannot
   hear (ergonomics review of slice 1). It waits on a sketch the maintainer has seen (d282). Until then only the admin
   page says it.
1d. **Built.** A hole in the sound is no strike. On a machine that cannot keep up, the stream goes silent (exact zeros) or
   loses samples (the chunk's own time jumps); `NoteListener` leaves the hole out, joins the sound on both sides and holds the
   first whole frame behind the join against the last one before it, so a note that goes on is no rise and one struck in the
   hole is. Zeros behind a sound that has already faded, and any run of 200 ms, are true silence and stay in. Limits: holes
   closer than about 60 ms to each other still hide strikes or add false keys; the same key struck inside a shorter hole that
   cut a loud note is not heard; a note that rings on through 200 ms or more of lost sound is let go and heard as struck again;
   clicks less than 200 ms apart with exact zeros between them keep a key sounding. Tested on synthetic sound only.
2. TODO(R3): the calibration page (rule 5), sketched for the maintainer first; the game's own sound (rule 6).
3. **Built.** Tempo mode through the microphone (rules 4, 5 and 7), on every screen with a clock. While it listens, the moment
   the judges are moved to (`SongClock.keysUntilMs`) is where the listener has answered up to, about 250 ms behind the playhead,
   and at most 900 ms if the sound stops coming. The way from a click to the ear and from the piano to the samples is read
   from the metronome's own clicks in the microphone's sound (`ClickDelay`): three that agree set it, within a count-in of
   four, and it is taken off every key; before that, or with headphones, what the browser says of its delays is. No run and no
   rhythm bar judges a hold (`RELEASES`). Tried on synthetic sound only.
   TODO(R3): three known flaws, small: a run started by the first key hears of it late, so its first click sounds up to 0.2 s
   late; an ember of the taking of turns may dim at the bar line for a last eighth played late but in time, which then still
   counts; and in notes closer than about 0.35 s the awaited keys told to the listener are still those of the note before.
4. IDEA(Later): per-piano key templates from "every key once", for chords and two hands.
5. IDEA(Later): playing freely with nothing awaited (writing a piece by playing) through a streaming transcription
   model, loaded only from the game's local server.
6. IDEA(Later): a home-built key sensor strip with an LED strip for key-light hints (study, section 5.2).

## Acceptance criteria

- **ft_Y_25.AC1** A note struck on the piano reaches the judge as a `NoteEvent` from `microphone` with its MIDI number, a
  note-on, and a time within 15 ms of the strike, on rendered and on recorded test sound.
- **ft_Y_25.AC2** With an awaited chord given, a different chord played is reported as the keys played, never as the
  awaited ones; with nothing played, nothing is reported (no key invented from the expectation).
- **ft_Y_25.AC3** A note played an octave above or below the awaited one is reported in its own octave, so the judge
  gives "wrong octave".
- **ft_Y_25.AC4** In Tempo mode with a listener whose `lagMs` is 150, a note struck on time and delivered 140 ms late is
  judged on time, not missed.
- **ft_Y_25.AC5** A run played through a listener has no hold in its score, and its results neither add nor take away
  for holds.
- **ft_Y_25.AC6** Notes the game sounds itself (a phrase, a demo, a click) are not reported as the student's.
- **ft_Y_25.AC7** On a real acoustic piano in a quiet room, a level 1 piece in Wait mode is played through to the end with the built-in microphone and with a USB microphone, with no right note marked wrong [human].
