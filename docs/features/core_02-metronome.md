---
id: "core_02"
title: "Metronome in practice"
scope: "A switchable click with count-in; asks whether the EZ-220's own metronome can be used"
effort: "trivial"
status: "built (practice screen click, hotkeys and click speed); EZ-220 own metronome question open, needs ft_0_01"
completeness: 75
---
# core_02: Metronome in practice

A click the student can switch on in practice, with a count-in that core_01 and core_03 reuse. Built with the game's own click (d043, d380). Index: [FEATURES.md](FEATURES.md).

## Rules

1. A **Click** button in the practice screen's tools strip switches the click. It is sounded on the EZ-220's drums while that is attached (ft_0_07.AC7), else by Web Audio, placed on the audio clock, first beat of the bar accented. The setting is per scene, not per player (a difficulty modifier, core_07).
2. Wait mode: steady clicks at the piece's first tempo times the tempo percent (`metronomeFor`, `core/transport`). Tempo mode: on by default, clicks the count-in and the piece in step with the transport; switched on mid-piece it joins the beat grid (`Transport.nextClickMs`). Leaving the screen stops it.
3. Keys and click speed: Shift+M switches the click (plain M is a piano key). The button reads `Click [Shift+M]` only where the strip is about 360 to 390 art pixels wide or more; at 320 or 342 the Section button keeps its key and Click is bare. Shift+= and Shift+- change the click by 5 beats a minute in the meter's beat (core_09.AC74), between 30 and 500 quarters a minute. The BPM label shows it (`70 BPM (85)`) and Kiur's bubble as the click icon and the number (d312). The speed is a BPM offset on the tempo percent (`clickBpm`, `src/core/transport/practiceSpeed.ts`), resets to 0 when the tempo percent changes, survives a restart. Wait mode only: in Tempo mode the keys show the click icon crossed (✗), and the click button's tooltip says the click follows the music. Plain +/- stay free for the tempo percent buttons.
4. **EZ-220's own metronome (d348, planned):** a setting on the admin page beside the keyboard choice: the game's own click (default), keyboard follows the game, game follows the keyboard. Keyboard follows the game: with External Clock on at the keyboard, the game sends `F8` at the piece's tempo times the tempo percent and `FA`/`FC` with play and stop; the keyboard reads its time signature and metronome button from its own panel. Game follows the keyboard: the student sets tempo and starts the click on the keyboard; the game reads the tempo from the incoming `F8` timestamps and the beat from `FA` if the keyboard sends it. `TODO(builder, R2)` build the game-led way first, then the keyboard-led one, then the setting (ergonomics review, d293), once the live check in `docs/hardware-notes.md` (Metronome of the keyboard) passes: does the click follow the game's clock, stop without it, restart on beat 1 with `FA`, and does External Clock survive power off. `NEEDS-HUMAN` that check, with the maintainer at the keyboard. The game's own click stays for the on-screen and computer keyboards.
5. Tests: `tests/practice/click-speed.test.ts`; an end-to-end test that the button starts and stops the click and leaving stops it.

## Acceptance criteria

- **core_02.AC1** The metronome starts and stops from the practice screen, and leaving the screen stops it.
- **core_02.AC2** It keeps time against the audio clock: its clicks are scheduled from the transport and the piece's tempo times the tempo percent, with the click speed keys on top.
- **core_02.AC3** With External Clock on, the EZ-220's metronome clicks at the piece's tempo while the game plays and stops when it stops. [human]
