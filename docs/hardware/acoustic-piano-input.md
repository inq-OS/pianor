# Hearing an acoustic piano: microphones, pickups and key sensors

The design study behind [ft_Y_25](../features/ft_Y_25-hearing-an-acoustic-piano.md). It answers one question: how does
an acoustic piano (an upright, or a grand such as an Estonia) become a source of `NoteEvent`s, the same events the
EZ-220 sends over MIDI today, so that the judge, the staff and the trainers need no change. Section 8 holds what was
measured on recordings of a real piano; numbers marked *estimate* come from physics or from vendors, not from our own tests.

## The answer in one paragraph

There are two families. **Listening** (a microphone or a pickup on the soundboard) needs no work on the piano and costs
little, but it must work out from a mixed sound which keys were struck, so it is late by about a tenth of a second,
cannot tell when a key is let go, and is never perfectly sure. **Sensing the keys** (an optical strip under the keys)
turns the piano into a MIDI keyboard: exact keys, exact press and release, velocity, even the pedal, with no change at
all in the game, but it costs from about 1,700 dollars (bought) or a few evenings of electronics work (built), and a
technician must take the action out to fit it. The game should support listening, because it is cheap and reaches
every piano; the key strip is the better answer for a grand that stays in the house, and since it speaks USB-MIDI it
needs nothing from the game.

## 1. Why listening is possible at all: the game already knows the answer

A general "piano to notes" transcriber (the kind the audio import uses, [ft_Y_23](../features/ft_Y_23-piece-from-audio.md))
must guess every note from nothing. While the student plays a piece or a trainer, the game already knows which keys it
waits for. So the listener does not ask "what was played?" but "was the awaited chord played, and if not, was it one of
the few likely mistakes?" (the judge's reasons: wrong octave, neighbour key, wrong letter). That is a hypothesis test
over a handful of candidates, far more reliable and far cheaper than blind transcription. Commercial piano-teaching apps
that listen through a microphone work this way (score following).

The listener still only reports what it heard. It never decides right or wrong; the judge does, from the `NoteEvent`
(CLAUDE.md: nothing reaches into the judge, views never decide correctness). The expectation only lowers the bar for
the awaited keys; their likely mistakes (an octave off, the key beside) are heard on the same bar as any other key. It never invents a note without evidence in the sound (ft_Y_25.AC2).

## 2. The signal chain, from string to `NoteEvent`

```
hammer -> string -> bridge -> soundboard -> air -> mic capsule -> preamp -> ADC (48 kHz, 16-24 bit)
  -> USB audio or the laptop codec -> Windows audio engine -> Chrome (getUserMedia)
  -> AudioWorklet (audio thread: chunks of 1024 samples)
  -> main thread: bands, detector, strikes (src/core/listen) -> NoteEvent { midi, kind, velocity, timeMs, source: 'microphone' }
```

In embedded terms: the **AudioWorklet** is the browser's audio callback, like a DMA-complete interrupt on a dedicated
real-time thread that hands over 128 samples (2.7 ms at 48 kHz) at a time; it must never block. The game's main thread is
the main loop; the listener takes about 15% of it (1.7 ms of every 11 on the machine of section 8). A **Worker**, a separate
thread like a lower-priority task, is where it moves if a slow laptop drops pictures while listening.

### 2.1 Settings the browser must not apply

Browsers treat a microphone as a voice for calls. By default they switch on echo cancellation, noise suppression and
automatic gain, which smear onsets, pump the level and cut sustained tones as "noise". The listener opens the input with
all three off (`echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`).

**Where it goes further (Windows):** many laptop microphones have their own processing in the sound driver (Realtek,
Waves MaxxVoice and similar "voice clarity" or "beamforming"). The browser cannot turn it off. It lives in Windows
*Settings > System > Sound > (the microphone) > Audio enhancements*, set to *Off*. A USB microphone or a USB audio
interface usually has none. The calibration page (ft_Y_25 rule 5) shows a level meter and a tone test so a bad chain is
seen before play, not blamed on the student.

### 2.2 Which keys, and when

The first listener looked for a sudden rise across the spectrum, then explained the new sound key by key with a comb of
partials. On synthetic tones it was right; on a real piano it was not (section 8): the action thumps 20 to 60 ms before the
hammer meets the string, the thump was taken for the strike, and keys were read out of its noise.

Now the sound is gathered every 512 samples (11 ms) from a 4096-sample frame into bands a third of a half step wide on a
log scale. There the partials of every key lie at the same distances from it, so one small detector serves all 88 keys. It
looks at the sound now and 32, 64 and 107 ms earlier, first at one key's own partials, then at what the keys within an octave
either side show, and gives a chance that the key was struck 15 to 150 ms ago. It learned from recordings with thumps, clicks,
voices, room echo and noise mixed in what is a key and what is not. In embedded terms it is a fixed filter bank and a table
of about 4,500 coefficients; it learns nothing while it runs.

A key's chance over a half opens a wait of three looks (32 ms), then every key that is sure enough is sent, an awaited one on
less. The strike's time is where the sound, in short frames, rose most just before: the thump is far weaker than the
string, so it does not move it. The traps it must know, and does better or worse (section 8):

- **Octaves and twelfths.** Every partial of C4 is also a partial of C3.
- **Weak bass fundamentals.** Below about A1 the key is found by its upper partials only.
- **Undamped strings.** The top octave and a half has no dampers and rings with everything; with the pedal down all strings do.

### 2.4 Latency and the judge's windows

| Stage | Time (*estimate*) |
|---|---|
| Sound from the piano to a mic 1 m away | 3 ms |
| ADC, USB, Windows audio engine, browser input | 10 to 40 ms (measured once, then subtracted) |
| Detector and its wait | middle 62 to 99 ms, the slowest few 200 to 330 (*measured*, section 8) |
| **Decision reaches the judge** | **about 80 to 120 ms after the strike, seldom up to 350** |
| **Error of the timestamp the judge scores** | **within about 20 ms for most notes, up to 50 for some soft ones** (*measured*), once the fixed latency is calibrated |

The judge's windows ([timing.ts](../../src/core/judge/timing.ts)): perfect within 60 ms, good within 150 ms, a note's
window 400 ms either side (cut to half the gap to its neighbours at speed), and notes within 300 ms count as one chord.
Because the event carries the onset time, the late *arrival* does not cost the student any timing score. It matters in
two places:

1. **Tempo mode closes windows on the clock** (`advance(now)` every frame). A note arriving 120 ms after its onset could
   find its window already closed and be judged missed. With the listener, the screen advances the judge to
   `now - lag` (the listener's reported decision delay, about 175 ms, and the measured latency), so a window closes only once every event that
   could fall in it has arrived (ft_Y_25.AC4). The playhead still moves in real time; the mark under a note appears a
   tenth of a second later than with MIDI.
2. **Feel.** In Wait mode the staff moves on about 0.1 s after the key instead of at once. Noticeable, not disturbing
   (*to confirm by playing*).

Fast passages: sixteenths at 120 per minute are 125 ms apart, longer than the pitch window, so beginner and lower
intermediate tempos work; dense fast runs and trills in the bass will be missed now and then.

The latency is measured, not guessed: the microphone hears the metronome's own clicks, and the round trip is what is taken off
every key (a student who plays on the click they hear is late by the same way out and in). With headphones no click reaches
the microphone, and the game goes by the delays the browser reports; tapping a key with eight clicks would be surer (not built).

### 2.5 Releases and holds

A key let go drops its damper and the string's partials fall by 20 dB or more within about 100 ms, against a slow natural
decay. That is detectable in the damped range without the pedal; with the pedal, or in the undamped top, a release makes
no sound at all. So a listener reports releases only where it heard them, and says in its capabilities that **holds are
not measured**. The judge then leaves holds out of the score for that run, neither given nor taken
(`AX-3 provisional`, AX-2: never praise or fault what was not measured; ft_Y_25.AC5). A key struck again while still
sounding gets a note-off just before its new note-on, as a MIDI keyboard would send.

Velocity comes from the onset's energy, roughly; dynamics are shown, not judged (d101), so a rough value is enough.

### 2.6 The game's own sounds

With a microphone the game hears itself. Rules (ft_Y_25 rule 6):

- The game's piano voice is silent for the student's own keys (the real piano sounds).
- A phrase the game plays (a character's question in an exchange, a demo, the pitch trainer's question) is turn-taking: the
  listener ignores onsets while the game is sounding notes, plus a short tail for the room's echo.
- The metronome's click is no key to the detector: clicks were mixed into what it learned from.
- Place sounds and music (ft_1_40, ft_1_41) are broadband noise to the listener; they are turned down while it listens.
- Accompaniment under the student's own notes needs headphones; without them the listener masks the accompaniment's
  pitches, which fails when the student must play the same pitch.

## 3. One microphone, two, or which one

### 3.1 Built-in or external

The built-in microphone sits in the laptop lid, often 1 to 2 m from the strings, behind the driver's voice processing.
A USB microphone on the music desk of an upright, or on a stand under the open lid of a grand at 30 to 50 cm, gets the
direct sound 10 to 15 dB louder against the room (inverse square law: each halving of distance adds 6 dB of direct
sound, while reverberation and room noise stay the same). **Placement beats every algorithm.** Any class-compliant USB
microphone works (it shows up as an ordinary input in Windows and in Chrome, no driver). The built-in microphone is the
fallback that works with nothing bought.

### 3.2 Two microphones together

Asked honestly, piece by piece:

- **Triangulation (time difference of arrival).** Sound travels 7 mm per sample at 48 kHz. Two laptop microphones
  about 10 cm apart see at most 14 samples of difference. Neighbouring keys are 14 mm apart, about half a degree as
  seen from 1.5 m. But the sound does not come from the key or even from one string: the whole soundboard radiates
  (at low frequencies as one piston about 1.5 m across, the wavelength of A2 is 3 m), the lid reflects it, and the room's
  echo arrives from everywhere. Locating "where on the keyboard" is out of reach by a factor of a hundred, and it would
  not be needed: the frequency tells the key far better than any direction could. **No.**
- **Doppler.** Doppler shift needs a source moving towards or away from the listener. A string vibrates in place;
  its motion *is* the tone. There is no shift to measure. **No.**
- **Beamforming** (adding two microphones with a delay so that sound from the piano adds up and sound from elsewhere
  partly cancels). Two microphones give at most about 3 dB against diffuse noise, and only where the spacing is at least
  half a wavelength: for 10 cm that is above 1.7 kHz, while most piano fundamentals lie below 1 kHz. Little gain where it
  counts. **Not worth it.**
- **Two separate devices** (the laptop's own and a USB one). Each has its own crystal (20 to 50 ppm apart: one to three
  samples of drift every second) and its own unknown latency, and the browser offers no sample-accurate sync between
  them. Combining them coherently needs continuous drift estimation and resampling. **Not worth it.**
- **Where a second microphone does help:** as a choice, not a sum. The calibration page can measure both (noise floor,
  level of a test key) and recommend the better one. And with two pickups on one stereo interface (one clock), a bass
  pickup and a treble pickup give a level difference that helps the octave test a little; see 4.1.

The game's own sounds need no reference microphone: the game knows digitally what it plays and when (2.6).

## 4. Contact and string pickups

### 4.1 Piezo discs on the soundboard

A piezo disc under the soundboard hears the soundboard, not the room: talk, a television or the game's speakers reach
it far weaker than the strings do (how much weaker, *to measure*). It still hears all strings at once, so the same
detector runs on it, with a cleaner signal.

The electronics, for whoever builds it:

- A piezo disc is a charge source with a capacitance of about 10 to 50 nF (a 27 mm brass disc is around 20 nF). Into a
  low input impedance it forms a high-pass filter `f = 1 / (2 pi R C)`: into a 10 kOhm line input with 20 nF that is
  about 800 Hz, so the bass is gone. Into 1 MOhm it is 8 Hz, into 10 MOhm under 1 Hz.
- So it needs a high-impedance input: the *Hi-Z* or *instrument* input of a small USB audio interface (about 1 MOhm, no
  extra parts), or a JFET source follower (for example a J201 or 2N5457 with a 10 MOhm bias resistor) or an op-amp charge
  amplifier in front of a line input.
- A two-input interface on one clock takes a bass pickup and a treble pickup together (a stereo stream, no sync
  problem).
- Headroom: the soundboard signal is strong and a fortissimo chord is about 60 dB above a soft note; 24-bit input with the
  gain set on the loudest chord keeps soft notes far above the converter's noise.
- **Mounting on a valuable instrument: never glue to the soundboard or its finish.** Use removable mounting (adhesive
  putty or the vendor's removable pads) on the underside, between the ribs, away from the bridge's root and the ribs'
  ends, and ask a piano technician where. Ready-made soundboard pickups exist (K&K Pure Piano, three piezo heads, about
  360 Australian dollars at one retailer).

### 4.2 Magnetic string pickups

A magnetic pickup senses the steel strings themselves, like an electric guitar's, so it is almost deaf to the room.
Helpinstill sells them for grands (from about 1,300 dollars, up to about 1,900 with a mixer), fixed to the iron frame
with magnets and clamps, no drilling or glue, fitted in about a quarter of an hour by their account. It still gives a
mix of all strings: the detector is the same, the signal is the best a listening setup can get.

## 5. Sensing the keys: the piano becomes a MIDI keyboard

This is the route that removes every limit of listening, and it needs no work in the game at all: a sensor that speaks
USB-MIDI is a keyboard like the EZ-220 (`WebMidiKeyboard` takes it as it is). Exact keys, press and release (so holds
are judged), velocity, and the pedal if it has a pedal sensor.

### 5.1 Bought

| Option | What it is | Price (*vendor or dealer listings, to confirm*) |
|---|---|---|
| QRS PNOscan III | An optical strip on the key bed under the keys, samples each key 1,000 to 2,000 times a second, USB or MIDI out | about 1,700 to 1,900 dollars plus fitting; a technician takes the action out (some owners fit it themselves) |
| A silent system (Adsilent, Genio, PianoDisc QuietTime) | Key or hammer sensors plus a hammer stop for silent practice on headphones, with MIDI out | about 3,000 to 5,000 pounds installed for Adsilent in the UK; Genio for grands about 3,000 euros (one dealer); on a grand some need a hole drilled in the iron frame |
| Moog PianoBar | A bar resting above the keys, no fitting | discontinued; second-hand only |

For an instrument that is an heirloom, the strip under the keys is the least intrusive bought option: nothing is glued
or drilled, and the action comes back out as it went in. A silent system that drills the frame is not.

### 5.2 Built (the embedded route)

The same thing as PNOscan, as an electronics project:

- **Sensors:** one reflective optical sensor per key (an IR LED and a phototransistor in one package, QRE1113-class),
  88 of them on a long strip PCB (in sections) lying on the key bed under the key fronts, looking up at each key's
  underside. Rest to fully pressed is about 10 mm of travel at the front; the reflected light changes smoothly over it.
- **Scanning:** pulse the LEDs and sample each sensor with the LED on and off, subtracting the two to cancel ambient
  light. 88 keys at 2 kHz is about 180 k samples per second: multiplexers (6 x 16-channel analogue muxes) into the ADCs of a
  Teensy 4 or an STM32 with three ADCs, or an RP2040 at a lower rate per key.
- **Velocity:** the time between two thresholds on the way down (as acoustic piano sensors do); a fortissimo stroke
  takes about 10 to 20 ms, a pianissimo one over 100 ms (*estimate*). Two thresholds with hysteresis per key, calibrated
  at rest and fully pressed and kept in flash.
- **Release:** the key passing back up through a threshold; the damper falls about then, so the release is real.
- **Pedal:** a Hall sensor and a small magnet on the damper pedal's trapwork, sent as controller 64.
- **USB:** class-compliant MIDI (TinyUSB or the Teensy's USB-MIDI), so Windows needs no driver and Chrome sees it at once.
- **Key lights, as a bonus:** an addressable LED strip behind the fallboard, driven by the same board from MIDI it
  receives, would make key-light hints ([ft_Y_06](../features/ft_Y_06-key-light-hints.md)) work on an acoustic piano.
  The game would need only a keyboard profile that says it lights keys.
- **Fitting:** nothing may touch the keys or change the key dip; the strip sits on the key bed and is held so that it
  comes out without a trace. A technician slides the action out of a grand in minutes; ask one before the first fit.
- Parts are in the order of 100 to 200 euros (*estimate*).

A research system of the same kind (reflective sensors under each key lever, real-time MIDI, built for historical
keyboards as well) is described in the PHOTON preprint (arXiv 2604.21682); McPherson's earlier work on continuous key
sensing on acoustic pianos (NIME 2013) is the classic reference.

## 6. Which game modes work with which input

| Mode | Microphone or pickup | Key sensor strip |
|---|---|---|
| Wait mode (the MVP mode), learning bar by bar, first sight | yes: the best case, the awaited keys are known | yes |
| Note trainer, pitch trainer, scales and chords | yes (chords through the awaited-keys test) | yes |
| Exchange with characters | yes: the character's phrase and the student's answer take turns | yes |
| Tempo mode: press timing | yes, after the latency calibration; the judge runs about 150 ms behind | yes |
| Tempo mode: holds | not scored (2.5) | yes |
| Sustain pedal | not heard | yes, with the pedal sensor |
| Key-light hints (ft_Y_06) | no (d337 already hides them for an acoustic piano) | only with the LED strip of 5.2 |
| On-screen keyboard showing the keys played | yes, the keys heard | yes |
| Playing freely with nothing awaited (writing in the piece maker by playing) | weak: needs blind transcription (Basic Pitch or a piano model, 150 to 380 ms late in published streaming systems) | yes |

## 7. Where it sits in the code

- The rules of listening are pure maths in `src/core/listen` (bands, detector, strikes and releases), unit-tested in Node
  on `synthetic` sound; recordings of a real piano are measured with `tools/listen/measure-cli.ts` and stay out of the repo.
- `src/io/audio/mic` holds the browser part: `getUserMedia`, the AudioWorklet, and `MicrophoneKeyboard`, which
  implements `KeyboardInput` and emits `NoteEvent`s with `source: 'microphone'`. `createInputs` adds it when the admin
  page's keyboard is `acoustic` (the choice exists already, d337).
- Two small widenings of the seam in [futureproofing.md](../futureproofing.md) (a ledger entry when built): a
  `KeyboardInput` may report what it measures (`holds`, `velocity`) and how late its events arrive (`lagMs`); and an
  input may take the awaited keys, fed by the screen from the judge's play state in the same place the key-light hint is
  fed. Both are optional, so MIDI inputs stay as they are.
- **Separate program or not** ([performance.md](../architecture/performance.md), what runs as a separate program):
  listening is live play, not work on files, so it stays in the game. The detector of section 2 is small (20 KB). A neural model for free playing (the last row of section 6) is the heavy part; if it comes, it is loaded
  only from the game's own local server, as the audio import's model is.
- A native helper that listens and sends MIDI (a C++ program feeding a virtual MIDI port) was considered and is not
  the plan: Windows needs a third-party loopback driver for that, or the new Windows MIDI Services loopback, which older
  MIDI programming interfaces do not show, and it would be a second program to start beside the game. A hardware strip
  is that same idea done properly.

## 8. Measured on recordings of a real upright

The MAPS set holds a Yamaha player upright recorded near and from across the room, with every key struck known. The listener
ran over it offline, as in the game (chunks of 1024 samples at 48 kHz, the right keys awaited). The piano was never used to
train the detector or to choose its thresholds; the share that picks the first peak of a rise (`RISE`) is the one number tried
on it. "Clean" is a strike heard with all its keys and no other. Both listeners heard the same recordings.

| What was played | Old listener, clean | New listener, clean | Keys found, old | Keys found, new |
|---|---|---|---|---|
| Single notes C2 to C7, soft to loud (366) | 33 to 66% | 93 to 98% | 90% | 365 of 366 |
| Single notes below C2 and above C7 (162) | 7 to 26% | 70 to 78% | 66% | 82% |
| Scales over all 88 keys, up to 10 notes a second (1,056) | 37 to 40% | 86 to 88% | 61% | 90% |
| Chords of two to five keys (270) | 9 to 29% | 58 to 73% | 77% | 86% |

- **The same key again:** 137 of 144 repeats heard when 200 ms or more apart, about half between 100 and 200 ms, few below.
- **A strike's time** is off by at most 18 ms in the middle of every set; one in twenty soft notes is up to 50 ms off, and one
  in twenty of the fast scales up to 77 ms.
- **A key reaches the game** 62 to 81 ms after its true strike in the middle for single notes, 88 to 99 ms for chords; the slowest few
  come 200 to 330 ms after it.
- **What it gets wrong now** is mostly a key left out of a chord. A key heard again while it only rings on, or as its damper
  falls, happens about once in 15 notes left ringing for seconds.
- **Awaiting helps chords and costs trust:** with no key awaited 31 to 40% of the chords are clean. The lower bar also lets an
  awaited key that was not struck pass now and then; on the piano used for the thresholds, awaiting a third, a fourth and a
  fifth above every struck key as well took clean strikes from 65 to 60%.
- **Not measured:** a laptop's own microphone, a grand, an old or badly tuned piano, talking in the room, the metronome's click
  from the same laptop (only made up in a test), and any piano in the room with the game. NEEDS-HUMAN: ft_Y_25.AC7.

Again: `npx tsx tools/listen/measure-cli.ts <folder>` with the set's `.wav` and `.txt` files side by side
(https://zenodo.org/records/18160555, CC BY-NC-SA: for measuring only, never in the repo and never for training).

## Sources

- QRS PNOscan III: [QRS shop](https://shop.qrsmusic.com/79317C-PNOscan-III-w-adapter), [QRS product page](https://qrsmusic.com/PNOScan.php), [Reverb listing](https://reverb.com/item/6946214-qrs-pnoscan-iii-optical-midi-acoustic-digital-piano-record-save-200-free-shipping-to-usa), [owner fitting it](https://forum.modartt.com/viewtopic.php?id=5394)
- Silent systems: [Coach House Pianos](https://www.coachhousepianos.co.uk/blog/articles/what-is-a-silent-piano/), [Mark Goodwin Pianos](https://markgoodwinpianos.co.uk/info/silent-yamaha-pianos), [Genio for grands](https://pianos-schaeffer.com/en/piano-and-pianist-accessories/371-genio-premium-optical-grand-piano-silent-system.html)
- Pickups: [Helpinstill products](https://helpinstill.com/products.html), [K&K Pure Piano](https://paytons.com.au/?p=90840)
- Key sensing research: [PHOTON preprint](https://arxiv.org/abs/2604.21682), [McPherson, NIME 2013](https://nime.org/web_archive/2013/program/papers/day1/paper3/240/240_Paper.pdf), [Moog PianoBar](https://www.zzounds.com/item--MOOPIANOBAR)
- Streaming piano transcription latency: [minimum-latency adaptations, ISMIR 2025](https://arxiv.org/abs/2509.07586v1), [streaming with pedal detection](https://arxiv.org/pdf/2503.01362)
- Windows virtual MIDI: [Windows MIDI Services loopback](https://microsoft.github.io/MIDI/kb/virtual-loopback)
