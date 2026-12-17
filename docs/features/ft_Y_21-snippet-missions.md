---
id: "ft_Y_21"
title: "Snippet missions"
scope: "The teacher sends a player a short snippet of a piece with a clear goal (these bars, from this tempo, up by at most this many BPM a step, done at so many clean laps in a row at the goal tempo); it comes as one more kind of errand on the player's list, opens the snippet as a looped section with the tempo ramp set, counts the clean laps by itself and ticks the errand when the goal is reached"
effort: "medium"
status: "built: the pure rules, the snippet as an errand of the book with its row on the parent's page, the teacher's Snippet page, and the student's side (the row on the list sheet opens practice on the bars in strict Tempo mode, one hand when the teacher picked one, the laps written back); the painter's pictures built (the row's picture, its goal slab, the count in gold); a real EZ-220 (AC8) not done"
completeness: 90
depends_on: ["ft_Y_17", "ft_1_26", "core_03", "core_01"]
---
# ft_Y_21: Snippet missions

Decision: [d318](../decisions/game.md#d318). Index: [FEATURES.md](FEATURES.md). Builds on errands from home ([ft_Y_17](ft_Y_17-errands-from-home.md), [d313](../decisions/game.md#d313)): the list, its carrier, the list sheet and the student's board; on the section, the tempo ramp and the clean lap of [core_03](core_03-section-repeat-and-tempo-percent.md) (`sliceChart`, `rampAfterLap`, `cleanLap`); on Tempo mode (core_01); and on the teacher's screen ([ft_1_26](ft_1_26-teachers-screen.md)).

AX-0: a snippet mission is nothing but reading and playing a few bars, many times, faster each time. AX-1: the goal is clean laps in a row at the goal tempo, and the tempo rises only on clean laps. AX-1.1: a lap that is not clean takes nothing away; it only starts the run of clean laps at the goal tempo again. AX-2: what the student sees is the lap count, the tempo and the goal, as symbols on the staff (d312), never praise. Snippets earn no XP, as a section earns none (core_03 rule 4, d098); a finished snippet is a confirmed errand, and the list's prize pays as every list does.

## Rules

1. **The snippet.** A piece, a first and a last bar, a start tempo in BPM, a step in BPM (1 to 5; the teacher's "at most"), a goal tempo in BPM, a goal of clean laps (1 to 20), and an optional line the carrier says. Tempo mode, so the BPM mean something; both hands unless the teacher picks one. A pure model in `src/core/errands/snippet.ts`, validated by zod, tests first.
2. **An errand of its own kind.** A snippet is an errand in a list (`kind: "snippet"` beside the chores' pictures), so a list can hold chores and snippets together, the carrier brings it after the one short play, and the list's prize pays only when every errand is confirmed (ft_Y_17). The book's format grows by one optional kind: an old book reads as it is (d069.3); a phone page too old to know the kind shows it as a plain row it cannot change.
3. **The student never ticks a snippet.** Its tick box fills by itself when the goal is reached; the parent confirms it or sends it back as any errand (a sent-back snippet starts its count again from the start tempo). AX-3 provisional: a snippet the game ticked is confirmed by the parent like a chore, so the parent sees it was done.
4. **Opening it.** On the list sheet and on the desk close-up, a snippet's row shows the piece's title picture, the bars as a small staff excerpt, and the goal as symbols (`♩144 ✓×8`). A press opens the practice screen on the piece with the section marked (A and B), Tempo mode, the ramp set (step, every clean lap, target the goal tempo) and the tempo at the start tempo, or where the student left it.
5. **The laps.** A lap is clean by `cleanLap` (core_03: every note right at the first try, timing score 95 or more). Below the goal tempo each clean lap steps the tempo up by the step, never past the goal; a lap that is not clean keeps the tempo. At the goal tempo each clean lap counts towards the goal, and a lap that is not clean starts the count again from 0, the tempo staying at the goal. AX-3 provisional: one clean lap per step (the ramp's `every` 1); the count in a row (AX-1), not a total.
6. **What the student sees.** On the A mark, as now, `♩` with the lap's tempo and `↻` the lap; beside it the goal as `♩144` and `✓3/8` while at the goal tempo. Reached, the count turns gold (written apart after the mark, on the list sheet and the desk in a slab of its own with a gold rim) and the section goes on looping as any section until the student leaves (nothing stops the playing, AX-0). No sentences while playing (d312); the carrier's line comes only in the room.
7. **Stop and come back.** Leaving keeps the snippet's tempo and its count in the book's errand (the game writes them through `/home-api/`), so the student goes on where they left, on this or another day. AX-3 provisional: the count in a row survives leaving, as a pause is not a mistake.
8. **Where the teacher writes it** ([d318](../decisions/game.md#d318)): on the laptop, from the teacher's screen. The teacher picks the player, the piece and its bars on the piece's own staff, sets the numbers, the carrier and the prize, sees the snippet previewed (d286) and sends it as a list (`sendList` with a `snippet` errand). The parent's page (phone and desk) makes one too, as a piece to practice on a new list or the open one (ft_Y_17.AC36): a piece the game offers, its bar numbers, the hand, a goal tempo and the clean runs, with the start and step set for it; a change of a sent list keeps one as it is or drops it.
9. **What the parent's page shows.** A snippet's row: the piece's title as text, the bars, the goal, and the progress (the tempo reached, the clean laps in a row at the goal); confirm and send back as any errand.

## Acceptance criteria

All AX-3 provisional until built and tried.

- **ft_Y_21.AC1** A snippet with its piece, bars, start, step (1 to 5), goal tempo and goal laps validates; a step over 5, a goal tempo below the start, or bars outside the piece are refused (pure).
- **ft_Y_21.AC2** A list can hold chores and snippets together; an old book with no snippet reads unchanged, and a snippet survives a write and a read.
- **ft_Y_21.AC3** Below the goal tempo a clean lap steps the tempo up by the step, never past the goal; a lap that is not clean keeps the tempo (pure).
- **ft_Y_21.AC4** At the goal tempo each clean lap adds one to the count, a lap that is not clean sets it to 0, and the goal laps in a row tick the errand (pure).
- **ft_Y_21.AC5** Pressing a snippet on the list sheet opens the practice screen with the bars marked as a section, Tempo mode, the ramp and the start tempo set, and the goal shown as symbols on the A mark (end-to-end).
- **ft_Y_21.AC6** Leaving and opening the snippet again keeps its tempo and count; a sent-back snippet starts again from the start tempo.
- **ft_Y_21.AC7** The student cannot tick a snippet by hand; the parent confirms or sends back a ticked one; a snippet earns no XP.
- **ft_Y_21.AC8** [human] On the EZ-220: a two-bar snippet from 120 to 144 BPM in steps of 5 feels reachable in one sitting.

## Plan

1. Built: the pure rules in `src/core/errands/snippet.ts` (`snippetSchema`, `snippetAfterLap`, `goalReached`; the lap's clean comes from core_03's `cleanLap`), tests first (AC1, AC3, AC4).
2. Built: the errand kind in `errands.ts` (`SNIPPET_PICTURE`, the errand's `snippet` and `progress`, `snippetLap`; `tickErrand` and `untickErrand` refuse a snippet; `sendBack` starts it over), tests first (`snippetErrand.test.ts`); an old book reads as it is (d069.3, the home file stays at version 1); `pianor.ps1` checks the words only and takes the new fields as they are; the parent's page shows a snippet's goal and progress (`home.snippet.*`) and in a change keeps or drops it.
3. Built: the teacher's Snippet page (`TeacherSnippetScene`, the rules of the form in `game/teacher/snippetForm.ts`), from Snippet on the teacher's list toolbar: the pieces to pick from; the piece's own staff, where a tap marks the first bar and a second the last (tinted, A with the goal over the first, B over the last); the numbers on the register (start ±1 ±10, step 1 to 5, goal ±1 ±10, laps 1 to 20, hands, carrier, prize); Preview shows the staff with what will be sent written over it (d286), and Send writes it as a list through the game's home calls (`tests/e2e/snippet-missions.spec.ts`). A player with a list still open gets none until it is done or taken back. AX-3 provisional: a new snippet starts at four fifths of the piece's tempo and aims at the piece's own.
4. Built: the game's side. On the list sheet a snippet's row shows the piece's name, its bars and its goal in symbols (`snippetGoalMark`), and in place of its tick box a play arrow until the goal ticks it; a press opens the practice screen (`snippetPractice`: the bars as a section, the tempo as a percent of the piece's) in strict Tempo mode with no ramp strip, the goal beside A (`→♩144 ✓8`, then `✓3/8` at the goal tempo). Each lap steps by `snippetAfterLap` and is written to the book (`snippetLap`), which ticks the errand at the goal; Back returns to the room once the last lap is in the book. The teacher's tempos stay within what practice plays a section at (30 to 200 percent of the piece's tempo). A snippet for one hand (`snippetChart`) awaits that hand only, the other drawn grey on its own staff to be read (`snippetResting`), as a hand step of learning (ft_1_32); a hand with no notes in the bars falls back to both, and the teacher's page offers a choice of hand only for a piece written for both (a piece for one hand shows its hand, dimmer, with no arrows), and shows the hand that will play (`snippetHand`).
5. Built: `tests/e2e/snippet-missions.spec.ts`: the teacher sends one; the student opens it from the list sheet, its marks and tempo, a clean lap stepping the book's errand up, and Back to the room.

## TODO

- TODO(R3): AX-3 provisional: clean laps in a row at the goal tempo (not a total); one clean lap per tempo step; the count kept across leaving; a game-ticked snippet still confirmed by the parent.
- TODO(painter, R3): the list sheet's tick and play boxes are still the placeholder boxes (`tickBox`, `playBox` in `room/errandsArt.ts`); the painted tick box (`errandArt.ts`) and a painted play box for a snippet's row are owed.
- NEEDS-HUMAN: AC8 on the real EZ-220: a two-bar snippet from 120 to 144 BPM in steps of 5, and a one-hand snippet played with that hand while the other hand shows grey.
