---
id: "ft_Y_06"
title: "Key-light hints"
scope: "Light the next key on the EZ-220 as a hint with a cost; the player's switch and N wrong presses; the teacher's policy for teaching runs (off by default, per character, level, piece, with a sanctuary); free on standalone pieces; no mention anywhere when the chosen device cannot light keys"
effort: "simple"
status: "built on the on-screen keyboard: settings rows, practice wiring, half-cost XP, the late share adjustable on the admin page; the pure availability policy and the teacher's policy field built; the keyboard choice that hides every hint mention where the device cannot light keys, and the request button, built (slice 2), the practice screen's use of the policy (slice 3a), the practice screen's switch (slice 3b), the teacher's page (slice 4), the real lights on the EZ-220 and Listen lighting the keys (slice 5); the real keyboard's lights wait on the maintainer's look"
completeness: 95
---
# ft_Y_06: Key-light hints

Release: after the MVP; real lighting needs the ft_0_01 hardware spike.

An optional "show me the next note" help that lights the next key on the EZ-220, costing reward like the other hints (ft_0_10).

- **Verified** (`docs/hardware-notes.md`, by the maintainer): a note sent on MIDI channel 0 lights its key, and its velocity is the volume the keyboard sounds it at, so **velocity 1 lights the key with no sound**; velocity 0 is a release and lights nothing. Channel 1 is the plain piano, where the game's own notes go. Channels in this file count from 0 (the status byte's low nibble); the keyboard's own menu calls channel 0 "channel 1".
- **Built:** the `KeyLightOutput` interface (ft_0_06) feeds both the on-screen keyboard and the real one (`src/io/midi/MidiKeyLights.ts`, joined in `createInputs`).
- **Built:** the rule is pure in `src/core/judge/keyLightHint.ts` (`keyLitNow`, `keyLightUse`); the practice screen lights the awaited key (every key of an awaited chord) through `PlaySession`'s `keyLights` option while the on-screen keyboard is shown; the two settings are the fifth row of the settings screen's first page, each a picture (a scrap of keyboard with the next key lit, and the misses as red crosses before it). a learning run, the intro and the check-up are teaching runs, lit only as the teacher allows (rules 5 to 7, d336); a draft or editor preview is a standalone run.

## Rules

Key lighting is an **option**, off by default, with two settings per player (settings screen, ft_0_16; saved in the profile with a tested migration):

1. **Enable** (bool): key lighting on or off.
2. **Light after N wrong presses** (integer; 0 = light the awaited key at once, 1 and up = only after that many wrong presses on the same awaited note; the counter resets when the note is played right; a new profile starts at 2, existing saves keep theirs). Needs the wrong-note events the judge already emits (ft_0_08); the rule "N wrong presses, then a hint" is pure and lives in `core/` (a small helper, unit tested), the scene only forwards it to `KeyLightOutput`.

A lit key is a hint and costs reward like the other hints (ft_0_10, core_07); a light that comes after the N-th wrong press costs **half** the cost of lighting from the start, because the student tried first; the share is adjustable in the admin settings (AC6).

3. **The cost.** A pass where a key was lit where it could be seen saves `litKey` in its `helps` (core_07, d059), and `litKeyLate: true` when N was 1 or more (an optional attempt field, so no save bump, d069). The piece's XP is `applyHelpFactors` on it: litKey's factor (0.6), or half its cost when late (1 - (1 - 0.6) / 2 = 0.8). A pass with a lit key is not "played well" in the piece stats, like one with note names (core_04). A light the student could not see (the on-screen keyboard hidden) is not lit and costs nothing.

## Where lighting is allowed ([d336](../decisions/game.md#d336), [d337](../decisions/play.md#d337))

Three questions are asked in this order, and a "no" ends it: does the chosen device light keys (rule 8), may this run be lit (rules 5 to 7), and does the player want it (rule 1, the one switch). Every answer is a pure function in the core's lighting folder (`keyLightAvailability`), unit tested; scenes only draw its answer.

5. **Two kinds of run.** A **teaching run** is one a teacher's tool starts or governs: a learning run (ft_1_32), a character's teach and tug (ft_1_21, ft_1_22), the autotrainer's walk (ft_1_35), a plan node opened from the road or the telephone (core_16), a teacher's check-up. A **standalone run** is every other play of a piece: from the piece book or the song list, an own piece, the editor's preview, free play. **A standalone run is never limited:** it is lit by the player's own switch (rule 1) and nothing else, at every level, for every piece, however hard: a child may try any piece any way. The teacher's policy never reaches it.
6. **The teacher's policy** (`TeacherKeyLights`, an optional field `keyLights` of the player's curriculum document, no version bump, d069.3; one per player, so the teacher sets each child apart). Absent means: not allowed in any teaching run. Its fields, all optional:
   - `allow` (bool, default false): the key-light switch is offered in this player's teaching runs.
   - `characters` (ids; absent = every character): the characters whose runs (their learning, teach and tug) offer it.
   - `maxLevel` (the player's level, absent = no limit): offered only up to that level. A default never carries a limit; it is the teacher's own choice (d305, "levels never lock").
   - `pieces` (per curriculum piece or plan node: `allow` or `deny`): beats `allow`, `characters` and `maxLevel` for that piece, both ways.
   - `sanctuary` (`{ after: 1 to 9 wrong presses, unit: 'bar' | 'piece' }`, absent = none): where the switch is not offered, once the player has made `after` wrong presses in the current bar (or piece), it is offered for the rest of that bar (or piece) and then withdrawn. The count starts again on the next bar, and for a piece it lasts while the piece stays open (a wrong key that ends a learning run keeps it, `AX-3 provisional`); leaving the piece clears it. The offer is not a light: the player still has to switch it on.
   The teacher can only **offer**; she never switches a student's light on for them. The offered switch is a symbol on the practice screen (d312), a key with a light, and the student's press on it flips the player's one switch.
7. **The student's switch is final.** The player's `settings.keyLights.enabled` (ft_0_16) is the one switch, and it is the same everywhere. On a standalone run it is the only gate. In a teaching run a key is lit only when rule 6 offers the switch **and** it is on; the offered switch shows its state, on or off, and the student can turn it off at any time, in the run or on the settings page, and then no key is lit anywhere, whatever the teacher offered. The settings page row (today's fifth row) stays as it is. In a teaching run the afterWrong count (rule 2) and the cost (rule 3) apply as in any run; a sanctuary offer takes nothing off the cost.
8. **No device, no mention.** Whether lighting exists at all depends on the **keyboard chosen on the admin page** (a per-device setting in the admin settings record, `keyboard`, a button in the Device row beside the piano's and the late share's; default EZ-220, as before; a record from before reads as EZ-220, no bump): `EZ-220`, or `Acoustic piano` (a microphone, no lights). A connected keyboard whose profile is known not to light keys (the YDP-166's `lightsKeys: false`) overrules the choice; a connected keyboard the game does not know follows the choice. With `Acoustic` chosen, or a keyboard known not to light, the hint **lighting** is **unavailable**: no settings rows, no late-share button on the admin page, no switch or offer on the practice screen, no teacher-page rows, no hint light on the on-screen keyboard, no "help" in the cost line, no 1.10x for playing without it (core_07 rule 5 already counts it only where lighting would have been available), and no word or picture of it in any text. The lit keys a lesson shows to teach a chord or a phrase (ft_1_39 rule 5) are teaching pictures on the on-screen keyboard, not the hint, and stay. A teacher's policy stays in the save and is simply not read. The profile of a keyboard the game does not know lights nothing (`UNKNOWN_PROFILE.lightsKeys` is false: lights are never assumed, CLAUDE.md "do not invent hardware behaviour").
9. **Request device support.** A button beside the keyboard choice opens the project's GitHub "new issue" page in the browser (a link, nothing is sent from the game; the link carries no player, no profile and no save data) on an issue form that asks for the keyboard's model. The player writes the model there. Choosing it does not change the chosen device. The form file the issue form `.github/ISSUE_TEMPLATE/device-support.yml` and a test that the link has no query beyond the form's name (`DEVICE_SUPPORT_URL`) are built.
10. **The real light.** On a keyboard whose profile lights keys (the EZ-220), each lit key is a note-on on channel 0 at velocity 1, lit and silent, so it never gives the answer by ear (AX-0). A key that goes dark gets a note-off on channel 0 (verified: a note-off or a note-on at velocity 0 darkens it); the game's own notes on channel 1 are untouched. The output clears its lights on a rest, on leaving the screen, on a disconnect and on the player switching off, so no key stays lit. A keyboard switched off and on again (it announces its output after its keys) is found again by itself, and the keys still wanted light again; the game's own notes on it come back the same way. A key lit on the real keyboard counts as seen even with the on-screen keyboard hidden, so it costs as rule 3 says.
11. **Listen lights the keys.** While the game plays the piece (Kuula on the practice screen), the keys of the notes sounding light on the real and the on-screen keyboard wherever the device lights keys (rule 8). Nothing is judged then, so the light gives no answer away, costs nothing and needs no switch.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The pure policy in the core's lighting folder (the run kinds, `TeacherKeyLights` schema with its checks, `keyLightAvailability`, the sanctuary counter) and `UNKNOWN_PROFILE.lightsKeys` false; tests for every rule 5 to 8 case. **Built** (`src/core/lighting/keyLightPolicy.ts`, the optional `keyLights` of the curriculum document, golden fixture `curriculum.v1.keylights.json`); nothing calls it yet | medium |
| 2 | The keyboard choice on the admin page and every hint mention gated by it (`keyLightsOnDevice`); the request button and its issue form. **Built**; the teacher's rows and the practice screen's switch are gated in slices 3 and 4 | medium |
| 3a | The practice screen asks the policy: a learning run, a character's teach, the intro, the check-up and a snippet are teaching runs, lit only as the teacher offers (and the player's switch is on); every other play is standalone and lit by the switch alone; the sanctuary counts wrong presses by bar or piece. **Built** (`runKindOf`, `PlaySession`'s `keyLights.gate`); the tug and plan nodes ask once they start a practice run | medium |
| 3b | **Built.** The practice bubble's key-light switch (worn, lit while on; in the tools group on the full ring, in a free slot on the learning, check-up and intro rings), present only while the device lights and the policy offers it, so a sanctuary's offer is the switch appearing; ergonomics reviewed (d293) | medium |
| 4 | **Built.** The teacher's page for the policy (`TeacherKeyLightsScene`, rules in `src/game/teacher/keyLightsForm.ts`): Key lights on the teacher's toolbar, only where the device lights keys; a line each for offered, characters, level limit, sanctuary and pieces (Choose lists the curriculum's pieces, each with ✓ and ✗), a choice written as a word ringed in red ink while chosen, the characters and level greyed while nothing is offered; Save keeps it in the player's curriculum; ergonomics reviewed (d293) | medium |
| 5 | **Built.** The real output on channel 0 at velocity 1 (`MidiKeyLights`), shown on the EZ-220 beside the on-screen keyboard, and Listen lighting the sounding keys (rule 11) | simple |

## Acceptance criteria

- **ft_Y_06.AC1** With the option off no key is lit; with it on and N = 0 the awaited key is lit on the on-screen keyboard.
- **ft_Y_06.AC2** With N = 2 the awaited key is lit only after the second wrong press on that note, and the count starts again on the next note.
- **ft_Y_06.AC3** The two settings survive a reload and are separate per player.
- **ft_Y_06.AC4** The real EZ-220 lights the awaited key with no sound (channel 0, velocity 1), and Listen lights the sounding keys. [human]
- **ft_Y_06.AC6** The admin page's device row holds one button, a picture of the keyboard with the key lit after two misses, that cycles the share of litKey's cost a late light pays: a quarter, half (the default), three quarters, all. It is kept per device in the admin settings (a record from before reads as half, no schema bump), applies to the next pass at once, and a share of all costs what a light from the start does.
- **ft_Y_06.AC7** With no policy a teaching run offers no key light and a standalone run is lit by the player's switch alone, at any level and for any piece.
- **ft_Y_06.AC8** `allow` offers the switch in a teaching run; `characters`, `maxLevel` and a piece's `allow` or `deny` narrow or override it as rule 6 says, and the student's switch off keeps every key dark.
- **ft_Y_06.AC9** The sanctuary offers the switch after `after` wrong presses in the bar (or piece), withdraws it at the next bar (or piece), and never lights a key by itself.
- **ft_Y_06.AC10** With `Acoustic` chosen, or a connected keyboard that does not light keys, no screen, text, cost line or teacher row mentions lighting and the on-screen keyboard lights nothing; with EZ-220 chosen it all stands as before.
- **ft_Y_06.AC11** `Request device support` opens the issue form's page and changes nothing saved.
- **ft_Y_06.AC13** The practice bubble holds a key-light switch only while the device lights keys and the teacher's policy offers it; it turns the player's saved hint off and on, and the keys relight at once. `AX-3 provisional:` on the full ring it sits in the tools group (two presses), as no top-level slot is free.
- **ft_Y_06.AC14** The teacher's Key lights page sets, for one player, whether the switch is offered, the characters, the level limit (stepping down from no limit starts at the player's level), the sanctuary (off, 1 to 9 wrong presses, bar or piece) and each curriculum piece allowed or denied; every press shows on the page, Save keeps it in the player's curriculum, Back with anything not saved says so first; with no lighting device the toolbar has no button for it and the page does not open.
- **ft_Y_06.AC12** The real output clears every lit key when the screen is left, a rest comes or the keyboard goes. [human]
- **ft_Y_06.AC5** A pass with a key lit from the start earns its piece XP times litKey's factor (70 to 42); one lit only after wrong presses costs half of that (70 to 56), never 0; the attempt saves `litKey` and, when late, `litKeyLate`.

## TODO

- AX-3 provisional: "level limit" means the player's level, not the character's tug level; the sanctuary counts wrong presses, not misses of a bar's timing; both are the teacher's to adjust, and the maintainer says if either reads wrong.

- NEEDS-HUMAN (slice 5): in the game on the EZ-220, check that a hint lights its key silently and darkens it when played, and that Listen lights the keys as they sound; the raw messages are verified.
