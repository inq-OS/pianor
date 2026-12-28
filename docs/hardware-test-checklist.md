# One sitting at the EZ-220

What only a person at the real keyboard can answer (ft_0_01, ft_0_07, ft_1_81, ft_1_89 and others), in the order to do it: one step sets up the next, and what frees other work comes first. `npm run human:board` turns this file into the first pages of the maintainer's board, where each question is answered with a press ([how-we-work.md](how-we-work.md)). The Estonian lines to read are in [estonian-to-read.md](estonian-to-read.md).

**Keeping it in step.** An answered step leaves this file in the pull request that takes the answer in: the fact goes to [hardware-notes.md](hardware-notes.md) or the feature's file, and the `NEEDS-HUMAN` tag named under `Covers` goes too. A step whose questions change gets a new id, or an old answer would stand under a new question. A step names a tag under `Covers` only when it asks all of it. Only what a simulated keyboard cannot tell belongs here. The browser tests already watch these: no click, preview or band part goes out on the channel that lights keys; the click and the band move to the laptop when the cable is out and back when it is in; the setup finds a piano that sends notes back; the Transpose sign comes and goes.

Format: `## Part`, `### <id>: <title>`, then list items `Press`, `Expect`, `Ask` (a question, its answers in square brackets split by `/`), `Frees`, `Sound` (a clip in the project's files), `Covers` (a feature's `NEEDS-HUMAN` tag, by its file and some of its words).

## Part: At the piano, the first 20 minutes

Update the game first, switch the EZ-220 on, plug its cable into the laptop and start the game in Chrome. Button names are given as the Estonian screen shows them. If something is wrong, say so on the step and go on: no later step needs an earlier one to pass.

### setup: Set the piano up (5 min)

- Press: On the first screen the gear, "Haldus", your password, then the small piano at the end of the bottom row ("Seadista klaver"). Follow the page: lowest key, highest key, the lit keys, the four notes, the four clicks, the taps. End with "Salvesta".
- Expect: It counts 61 keys, C2 to C7. A key lights without a sound. The four notes and the four drum clicks come from the keyboard itself.
- Ask: Did every page fit what the keyboard did? [yes / no]
- Ask: What does the last page say for the delay, in ms?
- Frees: the lights, the game's notes and the click for every later step, and whether effects sent to the keyboard come back as if played.
- Covers: ft_1_61 "check that the sparkle's notes are not sent back"

### delay: The delay twice more, and the cable (2 min)

- Press: Open "Seadista klaver" from "Haldus" again: it shows what was saved. "Viivituse test" two times. Then "Alusta uuesti", play the lowest key, pull the USB cable, put it back.
- Expect: The delays stay within about 15 ms of each other. With the cable back, the page goes on at the same question.
- Ask: The two numbers, in ms?
- Ask: Did it go on where it was after the cable? [yes / no]
- Frees: whether Tempo mode can take the measured delay off the keys.

### click: The click from the keyboard (3 min)

- Press: In the room the piano ("Klaver"), the piece "Selge kuuvalgus", then the metronome on the bottom row. Play the piece with it. To try other drums: "Haldus", the gear on the bottom row ("Süsteemi seaded"), `KEYBOARD_CLICK`, first the note of the bar's first beat, then the other beats'.
- Expect: The click comes from the keyboard, no key lights up and no wrong note shows.
- Ask: How loud is it beside your playing? [too soft / right / too loud]
- Ask: Can you hear which click is the first of the bar? [yes / no]
- Ask: Which drums click best? [36 and 38, as now / 22 and 21 / 37 / not tried]
- Ask: Did one of them stay silent, and which?
- Frees: the click's drums and loudness for every screen with a metronome.
- Covers: ft_0_07 "which drums sound best as the click"

### listen: The game plays, and the key lights help (3 min)

- Press: Same piece: metronome off, then the loudspeaker ("Kuula"), and stop it in the middle. Then switch on the piano with the lamp ("Järgmine klahv süttib") and play a wrong key twice on one note.
- Expect: The game's notes come from the keyboard, their keys light, and all stops at once. After the second wrong key the right one lights without a sound, and goes dark when you play it.
- Ask: Did the notes stop at once, with no light left on? [yes / no]
- Ask: Did the right key light, and silently? [yes / lit but sounded / no light]
- Ask: The keyboard switched off and on again while the click runs: does the click move to the laptop and back, with no note hanging? [yes / no]

### transpose: Transpose left on (3 min)

- Press: Set Transpose on the keyboard to +2 and open "Selge kuuvalgus" again. For each note play the written key first (it reads as wrong), then the key two to the left, black ones counted, to go on. Then set Transpose back to 0 and play on.
- Expect: After about five notes a sign "+2→0" stands by the clef. It goes after a few right keys once Transpose is at 0.
- Ask: Did the sign come, and go again? [both / came, stayed / never came]
- Ask: Could a player who never saw it guess what it means? [yes / no]

### navigate: Go round the game without the mouse (4 min)

- Press: Back to the room. Press the two lowest white keys together, C2 and D2. Play the note that stands by the door, then the note by "Rohune küngas" on the map. The lowest key alone goes back.
- Expect: A small staff with a note stands by everything you can press, and those keys light on the piano, up to ten at once. A key held down shows its place, letting go presses it.
- Ask: Did all the shown keys light? [all / some / none]
- Ask: Do the two lowest keys feel right for calling it up? [yes / other keys]
- Ask: Did it ever open while you only meant to play? [never / yes]
- Frees: the same way of moving on every other screen.
- Covers: piano-navigation "AC9 on the real EZ-220"

### report: Report a bug from the piano bench (2 min)

- Press: In the middle of a piece the two lowest white keys together, then the note of the beetle ("Teata veast"; the highest key turns the page). Play the note of one of the four signs, then of "Edasi". Then once more with F8, a few words, and Esc.
- Expect: The game stands still under the report and the piece goes on where it was. In the game's folder `logs/reports` has a folder for each, with the picture and your words.
- Ask: Quick enough to use while the student plays? [yes / no]
- Ask: Does the faint beetle beside the gear get in the student's way? [no / yes]
- Covers: report-a-bug "a bug report at the real piano"

## Part: At the piano, when you have more time

About 40 minutes in all. Each step stands alone, the ones that free most are first.

### band: The band from the keyboard (5 min)

- Press: Open the song "Aisakell", the dots on the bottom row ("Veel"), "Tööriistad", the guitar ("Akordid ja saade"). On its bottom row the guitar with waves, choose "Klaver", then play (the triangle). Play along.
- Expect: The count-in, a piano and a double bass come from the keyboard. No key you hold is cut off, no key lights.
- Ask: Does the low part sound like a double bass? [yes / no]
- Ask: The bass against the chords? [too soft / right / too loud]
- Ask: Which of the five loudness steps sits right beside your playing? [1 / 2 / 3 / 4 / 5]
- Ask: Are the softest and the loudest step far enough from it? [yes / no]
- Ask: With "Neli takti kordamööda" on, do the game's four bars sound as a guitar over the piano? [yes / no]
- Ask: Are band and keys exactly together when you play on the beat? [yes / band early / band late]
- Ask: The keyboard switched off, then on, while it plays: does the band move to the laptop and back? [yes / no]
- Ask: The cable pulled and put back while it plays: is everything silent and in order after? [yes / no]
- Frees: the loudness of every band, and the game's musicians through the keyboard.
- Covers: ft_1_81 "the band on the real EZ-220"
- Covers: ft_1_81 "how the guitar, the bass and their loudness"

### tempo: Three times in time (5 min)

- Press: A piece you know well, the hourglass ("Oota"), pick "Tempo", the click on. Play it three times in time. Then "Haldus", "Ajastuse labor", and download the CSV.
- Expect: The notes read as on time when you play on the click. Late reading was 76 to 91 ms before the click came from the keyboard.
- Ask: What does the lab say for how late the keys read, in ms?
- Ask: Did the marks fit how you played? [yes / marked late / marked early]
- Frees: the timing of Tempo mode and of every game in time.

### rhythm: The rhythm trainer, both hands (4 min)

- Press: The room's exercises ("Harjutused"), "Rütmiharjutus". The hand button on its bottom row, "Mõlemad käed". Two rounds. Left hand under middle C, right hand from middle C up.
- Expect: Each hand has its own line, and a tap on your beat reads as on the beat.
- Ask: Were the taps read as you played them? [yes / late / early / missed]
- Ask: Anything to change on the screen?
- Covers: ft_1_78 "the maintainer looks at the screen"

### follow: The tempo that follows you (3 min)

- Press: Any piece, the hourglass, pick "Tempo, mis käib sinu järgi". Slow down, stop, go on.
- Expect: The music leans with you and waits for a late note.
- Ask: How does it feel? [natural / pulls me / too loose]
- Covers: core_01 "try the following clock on the real keyboard"

### halves: The tune in two halves (4 min)

- Press: Map, "Rohune küngas", the oak spirit: "Mängime midagi!", then the tune in two halves. Learn the half, and take it to the fisherman at "Paadisild".
- Ask: Does it feel like one tune shared? [yes / no]
- Ask: Is 60 beats a minute slow enough for the rests? [yes / slower / faster]
- Covers: ft_1_88 "play both halves on the EZ-220"

### exchange: Question and answer, with no help (10 min, the student plays)

- Press: Map, "Rohune küngas", the oak spirit: "Mängime midagi!", then the exchange. The student plays three of them, on this day or the next, and nobody explains. Watch only. Afterwards, on the page "Kodused ülesanded": "Vahetus", then "Proov", which counts the same things.
- Ask: Did they wait for their turn? [yes / mostly / no]
- Ask: Did they read the answer, or play back what they heard? [read / played back / both]
- Ask: After a wrong key, did they go on? [yes / no]
- Ask: After a lost one, did they find the blue sign that starts again? [yes / no / never lost]
- Ask: Did they want to come back? [yes / no]
- Covers: ft_1_21 "the home trial of the exchange"

### last-word: The oak spirit's song (3 min)

- Press: The oak spirit again: "Mängime midagi!", "Laulame koos ühe laulu!".
- Expect: The oak spirit sings a line, you find its last word: the first keys you play pick the card.
- Ask: Was finding the card by its first keys clear without being told? [yes / no]
- Covers: ft_1_85 "play one song on the EZ-220"

### boat: The fisherman's round (3 min)

- Press: The fisherman at "Paadisild": "Mängime midagi!", "Mängime kaanonit!".
- Ask: Does the boat that waits feel like company? [yes / no]
- Ask: Can you hear the two voices apart? [yes / no]
- Covers: ft_1_86 "play one round on the EZ-220"

### ember: The ember passed round (3 min)

- Press: "Rohune küngas" when somebody stands there: the fire. The blue bars are yours.
- Ask: Does your first note feel like taking over from somebody? [yes / no]
- Ask: The pace grows: [too slowly / right / too fast]
- Covers: ft_1_87 "play one game on the EZ-220"

### fingers: The finger numbers under a small hand (4 min)

- Press: The piece "Ööliblikas", F for the finger numbers ("Sõrmed"). The student plays the first eight bars with the fingers shown, or a teacher reads them. Then the same in another piece of the student's level.
- Ask: Did the numbers fit the hand? [all / most / few]
- Ask: Which piece, bar and hand had a finger you would change, and to what?
- Frees: what the finger search has still to learn, from a real hand.
- Covers: ft_1_30 "tried by a small hand or read by a teacher"

### shapes: Scales and chords (3 min)

- Press: "Harjutused", "Gammad ja akordid". One scale and one triad with each hand, then a few chords from their names. Change the scale with its own button, and hold a chord to read its name.
- Ask: Was every key of the chords read, also when they fall a little apart? [yes / no]
- Ask: Were changing the scale, and the names of the chords you held, clear and right? [yes / no]
- Covers: ft_1_29 "play a scale and a triad on the EZ-220"

### ornaments: Grace notes and trills (2 min)

- Press: A piece with small notes before a big one, or with a trill sign: "Kuula" first, then play it.
- Ask: Do the small notes sound right, just before the beat? [yes / too early / too late / found no such piece]
- Covers: core_09 "a human listens to the count-in grace"

### take: Write by playing (3 min)

- Press: "Lugude tegija" on the first screen, a new piece. On its bottom row choose that played keys are written in time. Your first key is the first beat and starts the click; two empty bars end the take.
- Ask: Did the page write what you played? [yes / nearly / no]
- Ask: Does the first key setting the beat feel right? [yes / no]
- Covers: ft_1_02f "a take on the real EZ-220"

### learn: Learn, in all its layers (5 min)

- Press: The map in the corner of the room, on a piece you half know: a bar or two of the pulse layer, the tempo layer, the performance, then a step of each quest: touch (long and short notes), ear and mend.
- Ask: Does the tempo layer stop at the right places, and is its fix short enough? [yes / no]
- Ask: Were long and short keys in the touch quest read as you played them? [yes / no]
- Ask: The ear and mend quests: do they sound right and play well? [yes / no]
- Ask: Are the accuracy lines fair? [too strict / right / too easy]
- Covers: ft_1_35 "try the Tempo layer on one learned piece"
- Covers: ft_1_68 "a Touch run on the real EZ-220"

### lesson-touch: The lessons on touch (15 min)

- Press: The lesson book on the stand, the lessons on slurs (legato), dots (staccato), accents, the fermata, tenuto, the wedge and portato, the hairpins (crescendo), sf and fp, rit. and accel., sim., rolled chords, grace notes, the appoggiatura, mordents, trills, turns, the slide (glissando) and the metronome mark. In each, play the phrase as it is written, then once wrong on purpose: with gaps, too long, all alike, let go too soon, an ornament slowly.
- Expect: As written it counts. Wrong on purpose it is asked again, and the bars over the staff (triangles for loudness, lines with arrows for the pace) show what your fingers did.
- Ask: Notes under a slur? [right / too strict / too easy]
- Ask: Notes with a dot? [right / too strict / too easy]
- Ask: Accents? [right / too strict / too easy]
- Ask: The fermata? [right / too strict / too easy]
- Ask: The line, the wedge and portato? [right / too strict / too easy]
- Ask: Louder and softer? [right / too strict / too easy]
- Ask: Slower and faster? [right / too strict / too easy]
- Ask: The ornaments and rolled chords? [right / too strict / too easy]
- Ask: The metronome mark's tempo? [right / too strict / too easy]
- Frees: the limits every student's lessons on touch start with.
- Covers: ft_1_39 "the touch limits of the lessons on the real EZ-220"

### snippet: A fast snippet (2 min)

- Press: As the teacher ("Õpetaja", homework, "Lõik") send yourself two bars of a piece: from 120 up to 144 beats a minute in steps of 5, then one hand alone.
- Ask: Were fast keys read right? [yes / missed some]
- Covers: ft_Y_21 "AC8 on the real EZ-220"

### jazz: The jazz arrangements (3 min)

- Press: One or two of the smooth jazz pieces, played by hand.
- Ask: Do they lie well under the hands? [yes / no]
- Covers: ft_1_58 "how the ten arrangements sound"

### system-values: The delay and the touch range by hand (4 min)

- Press: "Haldus", the gear on the bottom row ("Süsteemi seaded"), type "delay" in the filter. If a button "Try N ms" stands by the delay, press it. Play a piece in Tempo mode in the other window. Back on the page, under "Players' touch", press "Measure" by a player and follow it.
- Expect: Notes played on the beat count as on the beat. The page asks for soft presses, then hard ones, and shows the range.
- Ask: Does Tempo mode feel fair with it? [yes / counts me early / counts me late]
- Ask: The two numbers of the range?
- Frees: the delay and the loudness range every student starts with.
- Covers: ft_1_63 "the delay and the velocity range on the real EZ-220"

### other-piano: Any other piano (5 min, only if there is one)

- Press: Another piano or keyboard on the cable: the first screen offers to set it up. One without MIDI: no cable at all, "Seadista klaver", "Kaablit pole: kasuta mikrofoni".
- Ask: On the cable, did every page fit it? [yes / no / none here]
- Ask: Through the microphone, was each key heard right? [yes / some wrong / none here]
- Covers: ft_1_89 "the setup on the real EZ-220"

### bench: On the test page, any time (10 min)

- Press: The hardware test page ("Haldus", "Riistvara test"), steps in the appendix under "The keyboard's own metronome", "The other browser" and "Recordings for the tests".
- Ask: Does the log show anything new when you start and stop the keyboard's own metronome (FA, FC)? [yes / no]
- Ask: The same page in Edge: ports, keys and lights as in Chrome? [yes / no]
- Frees: the click driven by the keyboard, or the keyboard's click driven by the game.

## Part: Sounds, away from the piano

A phone or headphones will do. A word is enough: does it please, is it too loud, who is wrong. Whether a tune is well made is not asked here.

### kiur-voice: Kiur's own notes

- Sound: kiur-flight/kiur-motifs.mp3 | the calls Kiur makes in the game
- Sound: kiur-flight/kiur-song.mp3 | the song on the wing
- Ask: Do they sound like Kiur? [yes / nearly / no]

### humming: The characters by themselves and together

- Sound: character-music/21-humming-the-piece-to-come.mp3 | a character hums the piece you will learn next
- Sound: character-music/22-musicians-you-won-play-together.mp3 | musicians who joined the band strike up together
- Sound: character-music/23-border-guards-saxophone.mp3 | the border guard's saxophone
- Sound: character-music/14-oak-spirit-and-fisherman-together.mp3 | the oak spirit and the fisherman
- Sound: character-music/15-three-together.mp3 | three together
- Ask: Can you tell who is who? [yes / not all / no]
- Ask: Whose sound is wrong, if anyone's?
- Covers: ft_1_82 "listen to the characters alone and together"

### cast: The musicians of the band

- Sound: band-cast/1-accordion-player.mp3 | the accordionist
- Sound: band-cast/2-student-clarinet.mp3 | the student from Tartu, clarinet
- Sound: band-cast/3-birdwatcher-flute-at-dawn.mp3 | the birdwatcher, flute
- Sound: band-cast/4-finnish-fiddler-by-the-fire.mp3 | the fiddler
- Sound: band-cast/5-all-four-meet.mp3 | all four
- Sound: band-cast/6-lamp-technician-muted-trumpet-at-night.mp3 | the lamp technician, muted trumpet
- Ask: Is it the right cast? [yes / change someone]
- Ask: Who should change, and how?
- Covers: band-cast "listen to the five"

### evening: The fisherman's evening

- Sound: band-evening/1-student-second-voice-harmonica-tune.mp3 | you hold the second voice, the harmonica has the tune
- Sound: band-evening/2-student-tune-harmonica-second-voice.mp3 | the other way round
- Ask: Are both voices in balance? [yes / tune too soft / second voice too soft]

### balance: The tune over the band's chords

- Sound: instrument-audit/3-fiddle-over-accordion-before-then-after.mp3 | a fiddle's tune over an accordion's chords, before and then now
- Sound: instrument-audit/1-band-piano-before-then-after.mp3 | the band's piano, before and then now
- Ask: Does the fiddle stand out enough in the second half? [yes / still covered / accordion now too soft]
- Ask: Is the piano more even from key to key in the second half? [yes / no difference / worse]

### guitar: The backing band's strum

- Sound: backing-tracks/strum/pump-before-then-after.mp3 | the swing strum, before and then now
- Sound: backing-tracks/strum/held-before-then-after.mp3 | held chords, before and then now
- Ask: Is the second half of each clip better? [yes / no difference / worse]

### saxophone: The saxophone over the band

- Sound: phrase-map/6-in-game-rose-room-tune-then-solo.mp3 | a tune, then the solo
- Sound: phrase-map/8-in-game-four-choruses-new-riffs.mp3 | four times through, new ideas each time
- Sound: phrase-map/9-trade-beginner-riffs.mp3 | trading bars with a beginner
- Ask: Does it please? [yes / no]
- Ask: Beside your own playing it would be [fine / too loud / too busy]
- Covers: ft_1_81 "listen to the saxophone over a swing track"

### solos: One solo from many phrases

- Sound: phrase-map/2-phrases-joined-minor.mp3 | phrases joined into one solo, minor
- Sound: phrase-map/3-phrases-joined-major.mp3 | the same in major
- Sound: phrase-map/4-one-player-at-three-skills.mp3 | one player: beginner, then better, then good
- Ask: Do the joined ones sound like one player? [yes / no]
- Ask: Can you hear the three skills? [yes / no]
- Covers: joined-solos "listen to the four clips"

### places: The places and the quiet music

- Sound: ambient-sounds/it3/1-room-stove.mp3 | the room, stove burning
- Sound: ambient-sounds/it3/3-knoll-breeze-day.mp3 | the knoll by day
- Sound: ambient-sounds/it3/4-knoll-calm-night.mp3 | the knoll at night
- Sound: ambient-sounds/music-in-game/knoll-day-quiet.mp3 | the quiet music over the knoll, soft
- Sound: ambient-sounds/music-in-game/knoll-night-loud.mp3 | the same at night, at its loudest
- Ask: Do the places please? [yes / no]
- Ask: The music's loudness? [too soft / right / too loud]
- Covers: ft_1_40 "listen to the place sounds"
- Covers: ft_1_41 "listen to the music on the laptop"

### effects: The short sounds

- Sound: ambient-sounds/effects-it1-all-nine.mp3 | all nine in a row: phone, doorbell, prize, coins and others
- Ask: Any of them annoying? [none / yes]
- Covers: ft_1_42 "hear the effects in the game"

## Appendix: the hardware test page

The spike page (`npm run spike`) measures what it can see (MIDI); the person answers what only they can see and hear. An agent can tidy the notes but never writes a result nobody observed. For another keyboard (the YDP-166) the same sections apply but key lights (4); its results go in its own section of `docs/hardware-notes.md`. Sections 1 to 6 are done in Chrome (not tried there: power off and on with the page open, section 4 steps 2 and 3), and so is the go (d334). Open: 7, 8, 10 and 11.

### Before you start

- The laptop with Chrome and Edge up to date, the EZ-220, its USB cable (USB-B to USB-A), and speakers or headphones on the computer.
- Start the page: `npm run spike` (it opens `http://localhost:5173/spike.html`). Use Chrome or Edge itself: the Claude desktop app's built-in browser pane refuses MIDI access. To see the page work without the keyboard first, add `?device=virtual` to the address.
- Keep the page's MIDI log open; "Download the log (JSON)" at any point keeps everything it saw.

### 1. Connect

1. Keyboard on, then plug in the USB cable. Reload the page and allow MIDI when the browser asks.
2. Under "MIDI ports": is there an input and an output? Write down their names and maker exactly as shown.
3. Unplug, switch the keyboard off, plug in, switch it on: does the port appear this way round too?

### 2. Keys in

1. Press single keys softly and hard; the lowest (C2) and the highest (C7); hold a key for a few seconds; a three-key chord; one key fast and repeatedly.
2. In the log: does every press and every release appear? What velocities (the summary line shows the range)? How do releases arrive (note-on with velocity 0 or note-off)? Any key that stays down in the log after you let go?
3. Leave it alone for 10 seconds with "Show active sensing and clock" ticked: what does the keyboard send by itself?
4. Sustain pedal (only if one is plugged into the keyboard; core_01 slice f): press and release it a few times. Does the log show "Sustain pedal = 127" and "= 0" (control change 64) for each? Write yes or no in `docs/hardware-notes.md`.

### 3. Unplug and plug back in

1. While the page is open, pull the USB cable: the port list and "plug events" should change. Plug it back in and press keys: do they show again without reloading?
2. Switch the keyboard off and on again with the page open. Note what happens.
3. If the keyboard switches itself off after a while (auto power-off), note after how long and what the page shows.

### 4. Key lights

1. Choose the output under "Send to". Channel 1, note 60 (C4), velocity 64, length 1000: "Send note". Does the C4 key light up? For how long? Does the keyboard also sound the note?
2. Try velocity 1 and 127. Try "Light C4 to C5".
3. Try channels 2, 3 and 4 (some keyboards light keys for a lesson part on another channel). Note which channel works, if any.
4. Silent key lights (the page counts channels from 1, as the keyboard's menu does; the game's channel 0 is the page's channel 1): channel 1, velocity 1, "Hold note". Write down whether the C4 key lights and whether the keyboard sounds it. Then "All notes off": does the light go out?
5. End with "All notes off".

### 5. Local Control

1. "Local Control off (CC 122)", then play keys: does the keyboard still sound its own keys? Do the keys still appear in the log?
2. If nothing changed, look for Local Control in the keyboard's function settings and try it there.
3. With Local Control off, tick "Echo every key back to the keyboard" and play: the keyboard should now sound the keys through the computer. Does it feel late?
4. Set Local Control back on (button or menu) and untick the echo.

### 6. Tap test

1. Use the computer's speakers or headphones, not the keyboard's sound.
2. "Start the tap test" and press any key exactly with each click. Run it three times.
3. Results within about 10 ms of each other are steady. Write all three down (the summary includes them).

### 7. The other browser

Repeat sections 1, 2 and 4 in Edge (or Chrome, whichever you did not use).

### 8. Recordings for the tests

1. "Clear" the log. Play Little Steps once cleanly: C D E F | G (long) F (long) | F E D C | C (very long). "Download the log (JSON)".
2. Clear again and play it once with a few mistakes (a wrong key, then the right one). Download again.
3. Give both files to the agent with a note of the mistakes you made: they become real replay fixtures in `tests/replays/` next to the synthetic ones.

### 9. Write it down

1. Answer the questions under "Results for docs/hardware-notes.md", then "Make the summary" and "Copy".
2. Paste it into `docs/hardware-notes.md` under "Facts", and move anything now confirmed out of "Assumptions".
3. State go or no-go for the browser stack (below).

### 10. The keyboard's own metronome (core_02, optional, after the sections above)

The browser has its own click (`docs/features/core_02-metronome.md`); this asks whether the keyboard's metronome could be used or followed instead. Nothing here is known yet, and the spike page cannot send most of it: it asks for MIDI access **without** system-exclusive permission and has no buttons for Start, Stop or system-exclusive messages, so the second and third questions need the spike page extended first (Yamaha's published MIDI data format is summarised in `docs/hardware/ez-220-reference.md`).

1. Switch the keyboard's own metronome on (its Metronome button) and tick "Show active sensing and clock" on the spike page. Does the keyboard send a MIDI clock (timing clock, 0xF8, 24 per quarter note) or Start and Stop messages (0xFA, 0xFC) while it clicks? Does the log show anything at all? Does the beat change when you change its tempo?
2. Can the keyboard's metronome be started or stopped from the computer? Try a MIDI Start (0xFA) and Stop (0xFC) to the output, and, once the page can ask for system-exclusive access, the messages from Yamaha's data format. Note what each did.
3. Can its tempo be set from the computer, or read from it?
4. Write down the answers under "Metronome of the keyboard" in `docs/hardware-notes.md`. If the answers are all no, the game's own click (step `click` above) stays the only one.

### 11. Sounds from the computer: what is left (needs human, optional)

Needs human: the keyboard plays drums sent on MIDI channel 10 and a voice on channels 2 to 4, and lights keys on channel 1 only (`docs/hardware-notes.md`, Live check). The spike page has no buttons for what is left; any small MIDI tool that can send a note to the keyboard's output will do.

1. Do sent notes still sound with Local Control off (section 5), and do they get mixed up with key lighting (section 4)?
2. Tap a drum note (36 on channel 10) from the computer in time with the metronome: does the delay feel like the tap test (section 6)?
3. On another keyboard than the EZ-220 (the YDP-166): send a note on MIDI channel 1, 2 and 10. Which voice or drum does each sound with?
4. Write down the answers under "Sounds from the computer" in `docs/hardware-notes.md`.


### Go or no-go (proposal: the maintainer decides)

- **Go** when Chrome or Edge on the laptop sees the keyboard, gets every key press and release with its velocity, recovers from unplugging (without a reload, or with one, noted), and the tap test is steady (spread under about 20 ms) with a median under about 100 ms. Wait mode does not need tight timing; Tempo mode later wants the delay measured and taken off.
- **Not needed for go:** key lights (a later hint, ft_Y_06) and Local Control.
- **No-go** when no browser gets the key presses, presses are lost, or keys stick. Next steps then: a Yamaha USB-MIDI driver, another cable or USB port, or a desktop wrapper such as Electron (`docs/architecture.md`, platform).
