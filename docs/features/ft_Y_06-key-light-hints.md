---
id: "ft_Y_06"
title: "Key-light hints"
scope: "Light the next key on the EZ-220 as a hint with a cost; an option to switch it on and to light a key after N wrong presses"
effort: "simple"
status: "built on the on-screen keyboard: settings rows, practice wiring, half-cost XP, the late share adjustable on the admin page; real lighting needs ft_0_01"
completeness: 90
---
# ft_Y_06: Key-light hints

Release: after the MVP; real lighting needs the ft_0_01 hardware spike.

An optional "show me the next note" help that lights the next key on the EZ-220, costing reward like the other hints (ft_0_10).

- **Verified** (`docs/hardware-notes.md`): notes sent on MIDI channel 1 light the matching keys, **and the keyboard also sounds them**, so a hint would give the answer by ear (AX-0). Before building, check that a note at channel volume 0 (CC 7) or on a silent voice still lights the key. Other channels, velocity and the Light Guide button are untested.
- **Ready today:** the `KeyLightOutput` interface (ft_0_06); the real output is `nullKeyLights`, which does nothing, and the on-screen keyboard shows lit keys.
- **Built:** the rule is pure in `src/core/judge/keyLightHint.ts` (`keyLitNow`, `keyLightUse`); the practice screen lights the awaited key (every key of an awaited chord) through `PlaySession`'s `keyLights` option while the on-screen keyboard is shown; the two settings are the fifth row of the settings screen's first page, each a picture (a scrap of keyboard with the next key lit, and the misses as red crosses before it). `AX-3 provisional:` no light in a learning run, the intro or a draft preview (the student learns to read the note there); TODO(architect, R2): ask the maintainer whether learning runs want it too.

## Rules

Key lighting is an **option**, off by default, with two settings per player (settings screen, ft_0_16; saved in the profile with a tested migration):

1. **Enable** (bool): key lighting on or off.
2. **Light after N wrong presses** (integer; 0 = light the awaited key at once, 1 and up = only after that many wrong presses on the same awaited note; the counter resets when the note is played right; a new profile starts at 2, existing saves keep theirs). Needs the wrong-note events the judge already emits (ft_0_08); the rule "N wrong presses, then a hint" is pure and lives in `core/` (a small helper, unit tested), the scene only forwards it to `KeyLightOutput`.

A lit key is a hint and costs reward like the other hints (ft_0_10, core_07); a light that comes after the N-th wrong press costs **half** the cost of lighting from the start, because the student tried first; the share is adjustable in the admin settings (AC6).

3. **The cost.** A pass where a key was lit where it could be seen saves `litKey` in its `helps` (core_07, d060), and `litKeyLate: true` when N was 1 or more (an optional attempt field, so no save bump, d069). The piece's XP is `applyHelpFactors` on it: litKey's factor (0.6), or half its cost when late (1 - (1 - 0.6) / 2 = 0.8). A pass with a lit key is not "played well" in the piece stats, like one with note names (core_04). A light the student could not see (the on-screen keyboard hidden) is not lit and costs nothing.

## Acceptance criteria

- **ft_Y_06.AC1** With the option off no key is lit; with it on and N = 0 the awaited key is lit on the on-screen keyboard.
- **ft_Y_06.AC2** With N = 2 the awaited key is lit only after the second wrong press on that note, and the count starts again on the next note.
- **ft_Y_06.AC3** The two settings survive a reload and are separate per player.
- **ft_Y_06.AC4** The real EZ-220 lights the key. [human]
- **ft_Y_06.AC6** The admin page's device row holds one button, a picture of the keyboard with the key lit after two misses, that cycles the share of litKey's cost a late light pays: a quarter, half (the default), three quarters, all. It is kept per device in the admin settings (a record from before reads as half, no schema bump), applies to the next pass at once, and a share of all costs what a light from the start does.
- **ft_Y_06.AC5** A pass with a key lit from the start earns its piece XP times litKey's factor (70 to 42); one lit only after wrong presses costs half of that (70 to 56), never 0; the attempt saves `litKey` and, when late, `litKeyLate`.

## TODO

- NEEDS-HUMAN: with channel 1 at volume 0, does a lit key on the EZ-220 still light, and does it stay silent? The result goes into `docs/hardware-notes.md` and shapes this feature (a lit key that also sounds gives the answer by ear, AX-0).
