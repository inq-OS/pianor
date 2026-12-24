---
id: "core_23"
title: "Key touch: velocity through the input layers"
scope: "How hard a key was pressed, carried from the MIDI velocity up to the rules in three layers: the raw velocity kept for logs and replays, mapped onto the keyboard model's own softest and hardest press (a System config value per model), then onto the player's own measured range on that model; every MIDI press carries the result as loudness 0 to 1, rules read only that, and a player's touch is measured on the System config page"
effort: "medium"
status: "slice 1 built: the three layers, loudness on every MIDI press, the keyboard ranges as System config values, a player's touch measured and kept per keyboard model, the rule that no rule reads the raw velocity; the first rule that reads loudness is the soft lullaby of the student's band (ft_1_83), against the player's own touch in the same round; the touch trainer's evenness slice waits on it; the EZ-220's range at other Touch settings and a child's real range not measured"
completeness: 60
depends_on: ["ft_0_06", "ft_0_01", "ft_1_63"]
---
# core_23: Key touch

Slice 1 built. Index: [FEATURES.md](FEATURES.md). Decision: [d367](../decisions/play.md#d367). Why: loudness is part of
playing (dynamics, an even touch, an accent), and the touch trainer (ft_1_60) needs it; the EZ-220 sends 7 to 119 at its default
Touch, a hardware test saw 20 to 72 (`docs/hardware-notes.md`), and a child presses softer than a grown-up, so the raw 1 to 127
means nothing to a rule (AX-0: judge what the student did, not the keyboard's scale).

## Rules

1. **Three layers, like a sensor driver** (`src/core/velocity/velocity.ts`):
   - **Raw:** the note-on's velocity, 1 to 127, stays on `NoteEvent.velocity` for the timing log, replays and the game's own
     piano. A release is velocity 0; the EZ-220 sends no release velocity and no aftertouch.
   - **Keyboard:** mapped onto the model's softest and hardest press (`KEYBOARD_VELOCITY`): EZ-220 7 to 119 (measured at
     default Touch), YDP-166 and any other keyboard 1 to 127 (assumed). Each bound is a System config value (ft_1_63), so a
     keyboard set to another Touch is fixed on this computer with no new build.
   - **Player:** mapped onto the player's own softest and loudest press on that model, once measured; until then the
     keyboard's range stands in.
2. **One number up:** every press from a MIDI keyboard carries `loudness`, 0 (softest) to 1 (loudest), clamped and rounded to
   3 places, filled at the input boundary (`WebMidiKeyboard`, given the map by the composition root). The computer's keys, the
   screen's and the microphone have no touch and carry none: a rule that judges touch skips them.
3. **Rules read `loudness`, never the raw velocity.** Outside the code that writes velocities (sounds, the auto-player),
   `.velocity` is read only to tell a press from a release (`tests/contracts/velocityRule.test.ts`).
4. **Measuring a player's touch** (System config page, ft_1_63 rule 3): the grown-up picks a player, who presses any key
   8 times as softly and then 8 times as hard as they can (`TOUCH_MEASURE_RULES`); the medians of each end are the range, kept
   per player and keyboard model on this computer. Refused with fewer than 5 presses an end or the two ends less than 10 apart
   (the keyboard's Touch is off). `AX-3 provisional:` the counts and the spread.
5. **Not built:** judging loudness elsewhere than in the band's soft lullaby (ft_1_83) (the touch trainer's evenness, ft_1_60 slice 5; dynamics marks, core_09 says shown not
   judged), loudness from the auto-player and the virtual player beyond their MIDI velocity, measuring from the game itself
   rather than the grown-ups' page, and the EZ-220's Touch setting read over MIDI (it sends none).

## Acceptance criteria

- **core_23.AC1** A velocity maps onto the keyboard model's softest and hardest press, clamped to 0 to 1.
- **core_23.AC2** Once a player's range is measured on a model, their presses map onto it; before, onto the keyboard's.
- **core_23.AC3** A measurement takes the medians of the soft and the hard presses and refuses too few presses or ends too close.
- **core_23.AC4** Every press from a MIDI keyboard carries its loudness from the keyboard's model; a release and a key with no map carry none.
- **core_23.AC5** Every rule and screen reads a key's velocity only to tell a press from a release.
- **core_23.AC6** [human] The EZ-220's softest and hardest press at its other Touch settings, and a child's measured range, written in `docs/hardware-notes.md`.
