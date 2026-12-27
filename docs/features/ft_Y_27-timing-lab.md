---
id: "ft_Y_27"
title: "Timing lab"
scope: "A page for the maintainer, from the admin menu or a power user's errand manager, that measures how late the keyboard and the computer are: a MIDI timing log kept while pieces are played (raw bytes, the browser's stamp, when the game handled it, what the judge awaited), microphone tests with no one's timing in them, a metronome match and the keyboard against the speakers by ear, and the results kept on the device with an offset for Tempo mode that is proposed and never applied"
effort: "medium"
status: "built: the log, its CSV, the review of a pass, the page with all five tests and the two ways in; microphone tests run on the EZ-220 (numbers in hardware notes); the matches by ear not yet (AC4, AC8)"
completeness: 90
depends_on: ["ft_0_01", "ft_0_06", "core_01", "ft_Y_25"]
---
# ft_Y_27: Timing lab

Built. Index: [FEATURES.md](FEATURES.md). Decision: [d344](../decisions/play.md#d344). Why: Tempo mode's windows wait for the
delay between what the student hears and the keyboard's time stamps (core_01 slice d), and the tap test of the hardware spike
mixes that delay with the player's own timing (`docs/hardware-notes.md`). Fair timing keeps the student playing on the beat (AX-0).

## Rules

1. **The MIDI timing log** (`src/core/timing/midiLog.ts`, saved by `src/io/debug/timingStore.ts`). On by default; a switch on
   the timing page turns it off for this computer, and the game reads it when it opens. While on, every MIDI message from the
   keyboard is kept with its bytes, the browser's stamp (`MIDIMessageEvent.timeStamp`), when the game's handler ran
   (`performance.now()`) and its song time, and every judge event (practice, learning, the exchange, Kiur's teaching) with the key
   played, the key awaited and, in Tempo mode, when it was due. Rows go into typed arrays allocated once (8192 rows, a ring);
   off, a message costs one test. The MIDI clock and active sensing are counted with the spread of their intervals, not kept
   as rows. A session is a pass of a piece (saved when it is completed or its screen closes) or, outside a piece, a screen's
   own keys (`screen:<key>`, saved when the screen closes or a piece starts); a session with no key pressed and no note judged is not saved (the last key's release, which arrives after the piece ended, is no session; `sessionWorthKeeping`). Each session
   keeps its context: the screen, the game's version (the commit it was built from), the keyboard's name, the keyboard's delay taken off its keys (`midiLateMs`), where the click is heard (`click`), and for a piece its
   id, mode, tempo, start, loop, hints and bars; a judge row keeps its bar. A played session also carries the notes its piece awaits, bar by bar (`score` in its context, `scoreLines`), which the CSV prints as `# session N bar B: <tick> <key(midi)> | ...` lines, so a wrong note is read against them with no piece at hand. The newest 30 are kept. Each session saved is also posted to the game's own server (dev server and `start:local`), which writes it as `logs/playlogs/<day>/<n>-<piece>-<profile>-<mode>-<time>.csv` in the folder it runs from (gitignored, n counts that day's plays; the player's name is in the file name only; newest 300 kept; `tools/vite-logs.ts`, loopback only; the release zip has no server, so no files there), so nobody needs to export. The page exports them as one CSV file, with `#` lines
   of numbers, context and start for each session.
2. **Where it is.** The page `timing.html` opens from the admin menu (Device) and from a power user's errand manager (ft_Y_20),
   never from a player's screens. Plain and compact, sharp text (d338). `AX-3 provisional:` English only, like the hardware
   check page.
3. **The metronome match.** A metronome outside the game ticks beside the computer. The game takes its beat from taps on any
   key (8 or more; two quiet beats end the taps) or from the microphone (8 seconds of listening; a click's echo heard as a second onset is dropped by raising the least gap
   between onsets until the rest fall on a steady beat, `fitHeardBeat`). The period is fitted over all
   taps, slips left out, and rounded to a whole BPM (`src/core/timing/beat.ts`), with −1 and +1 BPM buttons. The game clicks
   on the beat; the player moves its click with a slider, piano keys (middle C in sync, below earlier, above later, 2 ms within
   an octave and 10 ms further out) or the arrow keys and Enter, until one click is heard. Then the click jumps by 30 to 80 ms
   either way and the player aligns it again; only two alignments within 10 ms of each other are saved. From taps the result is
   the keys' delay plus the player's tapping habit; heard, it is the speakers' delay plus the microphone's, a check of test 1 by ear.
4. **The keyboard against the speakers.** Once a second a note goes to the keyboard and a click to the speakers at the same
   song time; the player moves the click the same way until they sound as one. The result is how much later the keyboard
   sounds, the same as test 2 minus test 1.
5. **The microphone tests** (`src/core/timing/onset.ts`, `delays.ts`). The browser's voice processing is off. 1, speakers: 20
   clicks. 2, keyboard out: 30 notes on the keyboard's sound channel at velocity 100 (on the EZ-220 a channel that lights no
   key). 3, keys: the player presses any key, one at a time, 20 times; each press's MIDI time is set against where the
   microphone heard the keyboard sound it, so the player's timing cancels. Each result is the median of the tries heard (at least
   60%), with its spread. From them: keyboard later than speakers = 2 − 1; MIDI there and back = 2 + 3; a press exactly on the
   click is judged late by 1 + 3. The microphone's own delay cancels in all three. MIDI in alone cannot be measured without a key
   press, since the keyboard sends nothing by itself; the page says so.
6. **Results and the proposal.** Every result is kept on this computer (`pianor-admin/timing-runs`, the newest 50). The page
   proposes an offset for Tempo mode: the newest 1 + 3, else the newest metronome match by taps. It is never applied from here:
   the System config page tries it with one press (ft_1_63 rule 11). The keyboard's own key-to-sound time is
   not in 1 + 3; no test here can see it.
7. `AX-3 provisional:` the tries, gaps, windows and onset thresholds (`MIC` in `src/timing/main.ts`, `ONSET_RULES`,
   `MIN_BEAT_TAPS`, `MIN_FOUND_SHARE`, `MATCH_AGREE_MS`) are first guesses; the first real runs set test 3's least gap between presses to 1.5 s (ringing notes hid the onsets). The others stand: each test says itself how many of its tries it heard. TODO(R2): find why the keyboard tests move about 15 ms between sessions; waits on the real keyboard.

8. **The review of a pass** (`src/core/timing/review.ts`). For each saved session the page and the CSV list every note the judge
   marked missed or wrong, read against the MIDI rows: a missed note whose key came after its window closed (late) or before it
   opened (early), a late key taken as a wrong key of the next note, a key sent twice within 150 ms, else a note not played or
   another key. The count of notes pressed but not counted right is shown per pass. It finds why a pass that sounded right was
   judged otherwise. Above them, the repeated spots: every note (bar and key) marked in two passes of a piece or more, with how
   many passes and in how many its key was pressed after all (`repeatedSpots`), so a spot that keeps going wrong shows with no
   one having to say where. `AX-3 provisional:` the look-around times (`LATE_LOOK_MS`, `EARLY_LOOK_MS`, `DOUBLE_MS`): they choose
   which cause a note is given in the list, and `DOUBLE_MS` what `press.double` ([core_24](core_24-real-play.md)) counts.

## Acceptance criteria

- **ft_Y_27.AC1** Switched off, the log records nothing and takes no memory; on, it keeps the newest rows in a fixed ring, and counts the
  MIDI clock and active sensing with the spread of their intervals without keeping them.
- **ft_Y_27.AC2** With the log on, a piece played is saved as a session with its MIDI rows and the judge's rows (the key awaited,
  the time due in Tempo mode) and comes out in the CSV with its numbers.
- **ft_Y_27.AC3** The metronome match finds a whole BPM and the phase from uneven taps or clicks heard, piano keys move the click,
  and a check after a random shift that agrees within 10 ms is saved.
- **ft_Y_27.AC4** [human] The keyboard against the speakers merges by ear on the real EZ-220 and agrees with test 2 minus test 1.
- **ft_Y_27.AC5** The onset of a synthetic click is found to half a millisecond and of a synthetic piano-like note to two; the
  three microphone tests add up to the keyboard against the speakers, MIDI there and back and the judged delay.
- **ft_Y_27.AC6** Results are kept on the computer, and the page proposes the offset from the newest microphone results, else the
  metronome match, without applying it.
- **ft_Y_27.AC7** The admin opens the page from the admin menu and a power user from the errand manager; a player's screens have no way there.
- **ft_Y_27.AC8** [human] The maintainer runs the three microphone tests and the metronome match on the EZ-220 and writes the
  numbers in `docs/hardware-notes.md`.
- **ft_Y_27.AC10** The log is on until switched off, keeps the newest 30 sessions, and each session carries its context
  (screen, version, keyboard; a piece's mode and settings), which the CSV shows; a session saved before the context still reads.
- **ft_Y_27.AC9** A logged pass's review finds a missed note's key pressed late or early by how much, a late key taken as a wrong
  key of the next note, and a key sent twice, apart from notes not played and other keys; the page and the CSV show it, and
  the notes marked in two passes of a piece or more as repeated spots.
