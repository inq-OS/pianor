---
title: "Decisions: Playing and input"
---
# Decisions: Playing and input

The judge, play modes, practice, trainers, metronome, audio and MIDI. One entry per decision, oldest first. Index: [DECISIONS.md](DECISIONS.md).

## d011

**`PlayMode` is a small interface (`handle(NoteEvent) -> JudgeEvent[]`, `getState()`) and `WaitMode` is the first mode.** Features: ft_0_08.

A shared `ResultTracker` emits `BarCompleted`, `PhraseCompleted` and `PieceCompleted` (events carry `v: 1`). Every note-on is a press (velocity 0 is note-off), chords may be played in any order, and tied continuations need no press. A wrong note never advances or fails and carries a reason (`wrong-octave`, `neighbour-key`, `wrong-letter`) plus direction. Accuracy is firstTryCorrect / notes; rhythm error is recorded in ms (`rhythmErrorMs`) and never changes a verdict; hints are counted per correct note. Replay fixtures live in `tests/replays/*.replay.json`.

Check: `src/core/judge/wait.test.ts` "a wrong key does not advance, carries a reason, and is gentle"; `src/core/judge/wait.test.ts` "reports neighbour keys and wrong letters"; `src/core/judge/wait.test.ts` "a note-on with velocity 0 is a note-off"; `tests/replays/replay.test.ts` "gives the wrong-note verdicts the fixture expects"

## d012

**Input is `KeyboardInput` events merged by `CompositeKeyboard`, with a virtual EZ-220 for tests.** Features: ft_0_06.

`src/io/keyboard.ts` is the only io file `src/game` may import; `createKeyboardInputs` (`src/io/createInputs.ts`) is the composition root, and a missing MIDI device is a status, not an error. `WebMidiKeyboard` follows hot-plug and sends synthetic note-offs for keys held when the device vanishes. `VirtualEz220` speaks raw channel-1 bytes in MIDI 36 to 96; `composePerformance` makes a seeded virtual performance. The computer keyboard maps by `KeyboardEvent.code` (Z row = C4, Q row an octave up, arrows shift octaves). Key lights are `MidiKeyLights`, by the connected keyboard's profile (d337); `?demo=keys` is the dev page.

Check: `src/io/createInputs.test.ts` "is playable at once with the on-screen and computer keyboards, before MIDI is ready"; `src/io/createInputs.test.ts` "without Web MIDI (as in Node) reports"; `src/io/midi/WebMidiKeyboard.test.ts` "hot-plug: goes disconnected, releases held keys, and reconnects"; `src/io/mock/VirtualEz220.test.ts` "sends note-on on channel 1 and releases as velocity 0 by default"; `src/io/mock/QwertyKeyboard.test.ts` "shifts octaves with the arrow keys, releasing held keys first, within the keyboard"

## d013

**The practice slice is a menu, a Practice scene and results, with scenes that only draw and forward.** Features: ft_0_09.

`PracticeController` (no Phaser) connects a `KeyboardInput` to `WaitMode` and is tested in `tests/practice/`; `src/main.ts` is the composition root and starts before MIDI permission is answered. The on-screen keyboard is hidden at first (d099; `?keys=1` shows it). Hints are two switches (note names, fingers; keys A and F), counted per correct note. Saved stars depend on accuracy only (`core/scoring/stars.ts`; the grade shown is five stars, d189): 3 from 95%, 2 from 75%, otherwise 1; finishing earns at least one. `window.__game` exists in dev builds only. A wrong note shows on the staff as the key that was played, with no sentence (ft_1_12.AC7).

Check: `src/core/scoring/stars.test.ts` "gives three stars for 95% and up, two for 75% and up, otherwise one"; `src/core/scoring/stars.test.ts` "always gives at least one star, even for zero accuracy"; `tests/practice/practice-controller.test.ts` "plays a whole piece from a keyboard: every note judged, progress updated, completed once"

## d016

**Audio is a sampled grand piano on one `AudioContext` song clock, and an admin setting picks the piano sound: by itself (the default, d381), the attached keyboard, full or light.** Features: ft_0_07.

Full is 21 MP3 files (C2 to C7 every minor third, Salamander, Yamaha C5, Alexander Holm, CC BY 3.0, credited in the menu) bundled unchanged in `public/audio/salamander/`, other keys played by speed change of at most 1.5 semitones, one velocity layer, velocity as gain; light and keyboard are ft_0_07.AC3 and AC4, the keyboard playing on channel 1 (channels counted from 0) because channel 0 lights the keys and would give answers away (AX-0); channel 1 is the plain piano (`docs/hardware-notes.md`). Song time is `AudioContext` time in ms (`AudioSongClock`), MIDI timestamps map onto it through `toSongTimeMs`, and the metronome wakes every 25 ms and schedules clicks 120 ms ahead on the audio clock. The piano sounds for on-screen and computer keys always, and for real MIDI only with `?monitor=1`, because the EZ-220 sounds itself.

Check: `src/io/audio/SongClock.test.ts` "maps DOM timestamps onto the audio clock using the context output timestamp"; `src/io/audio/SamplerPiano.test.ts` "loads all 21 samples and becomes ready"; `src/io/audio/monitor.test.ts` "stays quiet for real MIDI by default: the keyboard sounds itself"; `src/io/audio/monitor.test.ts` "sounds on-screen and computer keys"; `src/io/audio/Metronome.test.ts` "schedules ahead of time so a late timer does not move a beat"; `src/io/admin/adminAccess.test.ts` "ft_0_07.AC3 is the automatic piano on a fresh device, and light once chosen"; `src/io/audio/SamplerPiano.test.ts` "starts light when asked: every sample one channel, cut short"; `src/io/audio/lightSample.test.ts` "is one channel, the louder of the"

## d032

**The staff shows one line at a time by default, with per-player settings in the save.** Features: ft_0_16.

`layoutStaff` takes `barsPerLine` and `linesPerPage`, sizes for one page and keeps line positions identical across pages; the time signature is drawn on the first line only. "Auto" bars per line takes 2 or 4, whichever draws bigger notes, 4 when equal. A page turn fades in over 160 ms from 20% opacity with no movement, following the cursor. `settings.staff` holds `lines` (1, 2 or "all") and `barsPerLine` ("auto", 2 or 4); settings belong to a player, never the device, and `ProfileService.updateStaffSettings` validates with the schema.

Check: `src/core/layout/staffSettings.test.ts` "auto never draws smaller notes than either choice would"; `src/core/layout/staffSettings.test.ts` "a chosen number of lines and bars is used as it is"; `tests/progression/profile-service.test.ts` "changed staff settings are saved, survive a restart, and belong to the player who changed them"

## d038

**Tempo mode runs on a pure Transport class, with press windows that partition time and a missed note as its own event, and is a per-player setting, not a second screen.** Features: core_01.

`core/transport` is told the clock's time; the first press starts it (one bar counted in) and is not a note. Each step's window is `windowMs` either side, cut to half the gap to its neighbours (provisional 60, 150, 400 ms until latency is calibrated), so a press belongs to one step and presses outside every window are ignored; a miss emits `NoteMissed` (not a third `NoteJudged` verdict), scores 0 and lowers accuracy only, and `PlayMode.advance?` and `setHints?` are optional so Wait mode is unchanged. `settings.play = { mode: 'wait' | 'tempo', scoreView: 'off' | 'colour' | 'number' }` defaults to Wait and colours; in Tempo the scene builds a `Transport` and `TempoMode`, calls `controller.advance` each frame with `clock.keysUntilMs()`, the moment up to which every key pressed has surely arrived (never `nowMs()`, the picture's time: a key can still wait behind a slow picture), and moves the playhead with the pure `playheadAt`, and `StaffView.followPlayhead(true)` makes the playhead decide the page. Score colours (`core/layout/scoreColour.ts`): red missed, black to grey fine, yellow to orange mistimed; the 0 to 100 number is the colour-blind backup.

Check: `src/core/judge/tempo.test.ts` "presses before the first window are ignored (the count-in is not a note)"; `src/core/judge/tempo.test.ts` "a mix of played and missed notes adds up: score is the mean with missed as 0"; `src/core/judge/tempo.test.ts` "core_03.AC4 the last note late window and the next lap first note early window split the gap between them"; `src/core/transport/transport.test.ts` "counts one bar before tick 0: at 70 bpm in 4/4 that is four beats of 857 ms"; `src/core/judge/playSettings.test.ts` "core_01.AC10 core_01.AC13 each choice of the mode menu saves the settings that read back as that choice, in the order of the menu"; `src/core/layout/scoreColour.test.ts` "core_01.AC8: an on-time note let go at once is orange"; `tests/practice/lateKeys.test.ts` "a key at the very end of its window is found, on its way to the queue still when the picture before was drawn"

## d043

**A practice section is a chart cut from the piece; the tempo percent and click are toggles of the practice screen.** Features: core_02, core_03.

`sliceChart(chart, first, last)` cuts bars to tick 0 (id `piece#bars-2-3`) so staff, modes and transport work unchanged; a section never pays (no XP, results or stars) and loops with a lap counter; `barAtPoint` picks bars from the whole-piece staff. Tempo percent runs 30 to 150 in steps of 10 and restarts the scene. The click is off in Wait, on in Tempo; hotkeys in `src/game/practice/hotkeys.ts`: Shift+R section, Shift+M click, Shift+= and Shift+- click speed in 5 BPM steps from 30 to 500 (Wait only), because R and M are piano keys. The tools are in the strip along the foot and the bubble (d282).

Check: `src/core/chart/section.test.ts` "makes bars 2 to 3 a chart of two bars starting at tick 0, with its notes moved and renumbered"; `src/core/transport/practiceSpeed.test.ts` "the tempo percent is 30 to 150 in steps of ten, and a value outside is pulled back in"; `tests/practice/hotkeys.test.ts` "takes a piano key of the computer keyboard only with Shift"; `src/game/practice/clickSpeed.test.ts` "keeps the click between CLICK_MIN and CLICK_MAX"

## d044

**Piece stats are derived from the attempt history, not stored, and each attempt records how it was played.** Features: core_04, core_03.

Pure functions in `core/progression/stats.ts` fold the attempts; each attempt gets `play: { mode, tempoPercent }` and an optional `timing` block. "Played well" is data in `content/curriculum/progression.json` (`stats`): window 60 plays, at least 90 percent right first time, no hint, and in Tempo a timing score of at least 70 (provisional). Proficiency counts every play; speed is the highest tempo percent played well in Tempo; a piece starts at the last attempt's percent; sections are not recorded.

Check: `src/core/progression/stats.test.ts` "has the provisional numbers: the last 60 plays, 90 percent right, a timing score of 70, no hints"; `src/core/progression/stats.test.ts` "in Tempo mode also needs a good enough timing score, and a missing timing is not good"

## d093

**Tempo mode grades how long each note is held.** Features: core_01.

A note's score is its press score times a hold factor, full for a note held almost its value and half for a tap (core_01.AC6; provisional numbers in one config object); legato overlap, a lost note-off and a release under the sustain pedal never lower it, holding into a rest is not graded, and a note is never missed for its length. It is always on, with no switch; the practice modes (Wait mode first) are the way round it. Bar, phrase and piece results complete once every note starting in them has a hold result, so judge event version goes up (old read); the hold is an optional field beside `noteTimings` (no save bump). Wait mode is unchanged. Real EZ-220 pedal and feel need a human.

Check: `src/core/judge/tempo.hold.test.ts` "core_01.AC6: the press score is multiplied by the hold factor"; `src/core/judge/tempo.hold.test.ts` "core_01.AC6: a tie chain is one value"; `src/core/judge/tempo.hold.test.ts` "core_01.AC6: legato overlap is right playing"; `src/core/judge/tempo.hold.test.ts` "core_01.AC6: a lost note-off counts as held in full once the hold is due"

## d100

**What a character asks is read from the staff, never played from memory.** Features: ft_1_21, core_01.

An exchange draws the character's question and the student's answer together on the staff, the question in violet, the answer in blue. The student's turn is in Wait mode as in Learn: the cursor waits on a wrong key, and each note shows right or wrong on the staff as it is played. Playing from memory is not asked for, and rhythm is not judged there. In Tempo mode a metronome that sounds only in the count-in bar stops after it (`Transport.metronome({ countInOnly: true })`, `beats`).

Check: `src/core/exchange/exchangePlay.test.ts` "ft_1_21.AC26 the staff holds the question and the answer, each with its own notes"; `src/core/transport/transport.test.ts` "the plan stops after the count-in beats"

## d236

**Time inside the core is song time on the audio clock in ticks, 480 to a quarter note, never frames, through an injectable clock, and no test uses real timers or sleeps.** Features: core_01.

The io layer maps MIDI timestamps onto the audio clock; the core is told the time (`docs/futureproofing.md` section 1.5b, `docs/testing.md` section 2).

Check: `src/core/piece/abc.test.ts` "reports a length that does not fit the 480 ticks per quarter"; `src/io/audio/SongClock.test.ts` "maps DOM timestamps onto the audio clock using the context output timestamp"; `src/core/transport/transport.test.ts` "maps a clock time to the tick under it"

## d281

**Learning a piece is perfect runs, bar by bar in 4-bar chunks, each chunk tested, then the joins and the whole piece, which may slip (d300); a run whose notes were right enough counts for its pace unless it was clearly uneven.** Features: ft_1_32.

Mistakes must not be practised, so a chunk's run counts only when it is played without fault. A beginner's wobble passes (`TEMPO_RULES` in `src/core/learn/tempo.ts`): a gap is even within 50% of the run's own pace, a stop is a gap three times as long as written at that pace or longer, a run is even with no stop and at least 60% of its gaps even, and an uneven measured run is asked again at most once before the next run right enough counts.

Check: `src/core/learn/plan.test.ts` "grows bar by bar inside chunks of four, confirms each chunk, then plays the whole piece"; `src/core/learn/plan.test.ts` "joins chunks by doubling on longer pieces"; `src/core/learn/run.test.ts` "stops at the first wrong key and says what it was"; `src/core/learn/tempo.test.ts` "ft_1_32.AC7 counts a slightly uneven run of a beginner as even: gaps a third off its pace, one pause of twice the gap"; `src/core/learn/progress.test.ts` "ft_1_32.AC7 asks an uneven run again once at most: the student is never held at a step for the pace"

## d299

**A beat lane shows the beat: a row of dots along the staff where a wave runs at the tempo, nudging each beat and note dot it passes; in a learning run each key's dot is coloured against the student's own pace; a click at that pace is a setting, off by default.** Features: core_13, ft_1_32.

The lane runs between the two staves or above the staff, as the player sets it: one lane between the staves by default, up to three tuned on their own page (`learn.beatLanes`), or none; its dots are core_13 rule 2; a circle beside the staff does not fit the reading. In Tempo mode the wave runs with the piece's clock; in Wait mode it runs on from the latest right key at the click's tempo. Learning has no given tempo (ft_1_32 rule 8), so there the wave runs at the run's own pace (the baseline before three keys) and each key's dot turns green within 20% of the gap that pace asks, yellow beyond, orange beyond 50% (d384), so the student sees a deviation as it happens. The learning click is off unless turned on (`learn.paceClick`). Both are optional fields with no save bump, each a picture on the settings' learning page.

Check: `src/core/layout/beatLane.test.ts` "core_13.AC5 colours a key green in step, yellow a little off and orange far off, never the red of a wrong note"; `tests/e2e/beat-lane.spec.ts` "core_13.AC2 turned off in the settings, the lane is not drawn"

## d327

**Recall of what was learned is scheduled by FSRS per card, with the rating derived from the first try and the answer time; playing a piece stays on the evaluator of d139 and gives its topics review credit instead.** Features: core_15, core_14, ft_1_46, ft_1_39.

`ts-fsrs` (MIT) keeps each card's stability and difficulty at a 90 percent recall target; a review of a topic pushes back the reviews of the topics it encompasses by weight, never brings them forward. Studies of spaced practice on the piano are mixed, so pieces are not put on a card clock.

Check: `src/core/recall/fsrs.test.ts` "core_15.AC1 a first review follows ts-fsrs for each rating, from fixed dates"; `src/core/recall/credit.test.ts` "core_15.AC3 never brings a due day forward nor lowers a stability, whatever the time, weight or share"

## d334

**The browser stack is a go on the EZ-220, judged with the standalone spike page `spike.html`; real EZ-220 behaviour is never claimed from a virtual run.** Features: ft_0_01, core_01.

The maintainer tested the real keyboard and gave the go (ft_0_01.AC2); Tempo mode's timing still waits for latency calibration, and Edge, the tablet and the keyboard's own metronome stay open in `docs/hardware-notes.md`. `spike.html` is raw Web MIDI and Web Audio, built into production too, and `src/spike/` imports no game code, Phaser or core (lint rule), sharing only the simulated EZ-220 (`?device=virtual`); its download (`pianor-midi-log`, version 1) keeps raw bytes with timestamps and a replay draft in the `tests/replays/*.replay.json` format, marked `synthetic` when simulated, and its tap test measures each press's MIDI timestamp minus the expected speaker time of its click, the delay Tempo mode must allow for. Key lighting, latency, driver quirks, sleep and reconnect stay needs human until a person tests them and are recorded in `docs/hardware-notes.md`; when the real keyboard contradicts the virtual one, the virtual device is fixed first, with a regression test, before the code (d005).

Check: `tests/e2e/spike.spec.ts` "logs key presses and releases with note, velocity and channel, and hides active sensing until asked"; `tests/e2e/spike.spec.ts` "sends notes for the key lights on the chosen channel, a scale, Local Control and all notes off"; `tests/e2e/spike.spec.ts` "follows unplugging and plugging back in without a reload"

## d337

**Key lighting exists in the game only where the chosen keyboard can light keys: with an acoustic piano (a microphone) or a keyboard without lights, no screen, text, cost or teacher row mentions it.** Features: ft_Y_06, ft_0_06.

The admin page's Device row has a button that cycles the keyboards, EZ-220 (the default) and acoustic piano, and a "Request device support" button that opens the project's issue form for the model, carrying no player data. A keyboard whose lights are not verified lights nothing. On the EZ-220 a key is lit as a note-on on channel 0 (counted from 0) at velocity 1, which lights it with no sound, so a light never gives the answer by ear; Listen lights the keys of the notes sounding. The player can also switch lighting off for good, whatever the teacher offered (d336).

Check: `src/game/keyLightsOnDevice.test.ts` "ft_Y_06.AC10 no lights with an acoustic piano chosen or with a connected keyboard known not to light keys"

## d341

**An acoustic piano is a keyboard heard through the microphone: `MicrophoneKeyboard` joins the merged `KeyboardInput` and sends ordinary key events from `microphone`, and a screen steers it only through `MicrophoneInput` (on and off, the awaited keys).** Features: ft_Y_25, ft_0_06.

The listener's rules are pure and live in `src/core/listen/`; the browser part (getUserMedia with voice processing off, a capture worklet) is in `src/io/audio/mic/`. The microphone is on while the admin page's keyboard is `acoustic`. The awaited keys come from the judge's play state and lower the evidence a key needs, never to none; the judge alone decides right and wrong. The game's piano never sounds a key the microphone heard.

Check: `src/core/listen/listener.test.ts` "ft_Y_25.AC2 reports the chord played, never the awaited one"

## d344

**The keyboard's and the computer's delays are measured on the timing lab page, and a measured offset is only proposed: the judge takes none unless the maintainer sets it on the System config page (d368).** Features: ft_Y_27, core_01, ft_1_63.

The page opens from the admin menu and a power user's errand manager, never from a player's screens. Microphone tests are preferred to tests by ear or by taps, because the press and its sound share one moment and the player's timing cancels; MIDI in alone needs a key press, so it is measured against the keyboard's own sound. The MIDI timing log is on unless switched off, so a pass that looked wrong can always be read afterwards; it costs a few memory writes a key, and while off a message costs one test.

Check: `src/core/timing/delays.test.ts` "ft_Y_27.AC6 proposes the judge offset from the newest microphone results, else the metronome match"

## d348

**The metronome is a setting on the admin page with three values: the game's own click (default, d381), keyboard follows the game, game follows the keyboard; the game-led one is built first.** Features: core_02, core_01.

The game sends timing clock (`F8`, 24 per quarter) at the piece's tempo times the tempo percent, scheduled with Web MIDI send timestamps, and Start and Stop (`FA`, `FC`) with play and stop; the keyboard follows only with External Clock switched on in its Function menu. Game-led keeps the piece's tempo, tempo changes and count-in exact and moves the click to the keyboard's faster sound path; the time signature and the metronome button stay on the keyboard, because no message sets them. Game follows the keyboard: the student sets the tempo and starts the click on the keyboard, and the game takes the tempo from the incoming `F8` timestamps (smoothed) and the beat from `FA` or whatever the live check shows; since the click and the keys arrive on one input, most of the judged-late offset cancels. It is built as a second slice. The setting sits beside the keyboard choice on the admin page, because it needs a keyboard setting. Neither is built until the live hardware check in `docs/hardware-notes.md` confirms the keyboard follows; the game's own click stays for every other keyboard.

Check: untestable: needs the real keyboard; the live check in `docs/hardware-notes.md` stands in until the clock sender has its unit test

## d367

**Key touch reaches the rules as one number, `loudness` 0 to 1 on every MIDI press, mapped from the raw velocity through the keyboard model's range and then the player's own measured range; no rule reads the raw velocity.** Features: core_23, ft_1_60.

The raw velocity stays on `NoteEvent.velocity` for logs, replays and sound, and is read elsewhere only as press (above 0) or release (0); a test scans `src/core` and `src/game` for it. The keyboard's range is per model (EZ-220 7 to 119 at default Touch, others 1 to 127 assumed) and a System config value, because the keyboard's Touch setting moves it; the player's range is kept per player and keyboard model on the computer, because a child's softest and hardest press differ from a grown-up's and the model changes the numbers. Keys with no touch (computer, screen, microphone) carry no loudness, so a rule that judges touch skips them instead of reading a made-up value.

Check: `tests/contracts/velocityRule.test.ts` "core_23.AC5 every rule and screen reads the velocity of a key only to tell a press from a release"

## d381

**The game's own piano notes and its click sound from the attached keyboard by themselves when the game knows that keyboard can play them (the EZ-220), and from the computer otherwise.** Features: ft_0_07, core_02, core_01.

The keyboard is the student's instrument and speaker at once, and the computer's speakers are late against it, so a student exactly on a speaker's click is judged late. "Knows" means the keyboard's profile says its sound was verified on the real one, or its player heard it play in its setup (ft_1_89), never any MIDI device: a keyboard that takes notes silently would leave the game without a click. Admin can still choose the computer or the keyboard outright. The click is always heard from the same place as the music it belongs to. Game effects played as piano notes follow the piano; place sounds, quiet music and recorded instruments stay on the computer.

Check: `src/io/audio/RoutedPiano.test.ts` "ft_0_07.AC6 auto stays on the samples with a keyboard whose sound is not verified, and the chosen keyboard sound takes any"

## d384

**A note's colour means one thing on every play screen: green is right (on the beat, where a clock runs), pale green right only after a wrong key, yellow to orange early or late, red wrong or missed; a note still waited for stays black.** Features: core_01, core_13, ft_0_08, ft_1_12, ft_1_29, ft_1_39, ft_1_64.

The student meets the same staff in Notes, Tempo, Performance, the trainers, the lessons and the island's games, so a colour that means something else on the next screen cannot be learned. After a wrong key the key that was played stands red beside the awaited note; the awaited note itself never turns red, for it was not played. The dots of the beat lane and the rhythm trainer's marks follow the same colours. How close an on-time note was is told by its number (the Scores view), not by a shade. These are the colours of the standard palette; a player whose eyes mix them picks another (ft_0_05 rule 1), in which each meaning keeps a colour of its own. They are in `src/core/layout/noteColours.ts`. Kept apart: a young player's colour staff (ft_1_61), where a colour is a letter; the island's games, where the student's notes still waited for stand in the student's blue beside a character's ink; the touch trainer, where a note takes its touch's colour (ft_1_60 rule 3); and an answer's end note off the chord (ft_1_83 rule 4), orange because no note there is wrong.

Check: `src/core/layout/playhead.test.ts` "core_01.AC3 is the green of a right note all over the on-time window, never the ink of a note still waited for"; `src/game/lessonAsk.test.ts` "ft_1_39.AC12 a wrong key stands beside the note waited for, which stays as it is, and a bar missed turns red"; `tests/practice/play-session.test.ts` "ft_1_12.AC7: a wrong note shows the key played on the staff, no sentence, and never turns the note still waited for red"
