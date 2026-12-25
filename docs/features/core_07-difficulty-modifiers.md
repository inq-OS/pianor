---
id: "core_07"
title: "Difficulty modifiers"
scope: "Aids that stand in for reading lower the XP of a play"
effort: "done"
status: "built: note names, finger numbers and lit keys cost XP; every other aid is free"
completeness: 100
---
# core_07: Difficulty modifiers

An aid that does some of the reading for the student lowers the XP of the play (AX-1); one that helps them play better, or only changes the view, is free (AX-0). Index: [FEATURES.md](FEATURES.md).

## Rules

1. **What costs.**

   | Aid | Cost | Where |
   |---|---|---|
   | Note names | up to 40 %, by the share of the notes read with them | `hintDiscount` in `content/curriculum/progression.json` |
   | Finger numbers | up to 40 %, by the share of the notes read with them; with note names never more than half together | the same |
   | Lit key ([ft_Y_06](ft_Y_06-key-light-hints.md)) | 40 %; half of that when it came only after wrong presses | `litKey` in `content/curriculum/modifiers.json`, `helpFactor` |

   The piece's XP and the player's both feel it (ft_0_10.AC9). How strong the names or numbers are inked changes nothing: they are read all the same.
2. **What is free:** the metronome, the on-screen keyboard, bar numbers, the size and lines of the staff, a slower tempo as such (a play is paid at the tempo played, ft_0_10.AC9). `AX-3 provisional:` which aids are free.
3. **Each aid is switched where it is used,** on the practice screen's settings bar (ft_1_20.AC31); there is no page of modifiers and no bonus for switching one off.
4. A play with aids still earns its piece at least 1 XP (the player's share may wait in the buffer, ft_0_10.AC8), and nothing earned is taken away (AX-1.1). Every attempt keeps which aids were in force (`result.hints`, `helps`, d059). The results show the XP without a breakdown of why.

## Acceptance criteria

- **core_07.AC1** Note names and finger numbers lower the XP of a play by the share of notes read with them, up to 40 % each and never more than half together.
- **core_07.AC2** A lit key lowers it by 40 %, or by half of that when it came only after wrong presses.
- **core_07.AC3** The costs are validated content (`modifiers.test.ts`), and a play with any aids earns its piece at least 1 XP.

## TODO

- NEEDS-HUMAN: confirm rule 2 (metronome and on-screen keyboard free). Then the four entries of `modifiers.json` that nothing reads (`noteNames`, `fingerNumbers`, `onScreenKeyboard`, `metronome`) go, with the tests that hold them.
