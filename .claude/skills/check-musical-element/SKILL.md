---
name: check-musical-element
description: Use in pianor when you add or change a musical element (a note length, tuplet, tie, voice, ornament, meter, hand rule), change how notes are judged, or import or write pieces, to let the auto-player play them through before the PR.
---

# Check a musical element with the auto-player

The auto-player's check (ft_1_57 rule 9, d349) imports each piece as the game would (`chartToAbc`, then compile), then plays every chart the game makes of it: the whole piece, each hand alone, and every learning step in every hands mode, by players of grades 1 to 5, in Wait and Tempo mode. It costs no tokens and gives the same answer every time.

1. **Add the element's bar to `ELEMENTS`** in `tools/analysis/madePieces.ts` (one 4/4 bar in sixteenths, first voice starting and ending on c): the check then plays it alone in each hand and paired with every other element, at once and tied. Then **write a small piece that uses the element** (a few bars, both hands where it matters) as a unit test in `src/core/autoplay/elements.test.ts` or the judge's `src/core/judge/elements.*.test.ts`, and run `sweep` on `playedCharts` of it: no finding. Write it failing first when it guards a bug.
2. **Run the check on real pieces** that hold the element, as one background task:
   - `npm run autoplay:check`: every bundled and corpus piece (what CI runs, with the exchange's answers, a trainer's phrases, looped sections, made pairs and made pieces, about 2.5 minutes on 4 cores; `npm run check` already plays the pieces the branch touches);
   - `npx tsx tools/analysis/autoplay-sweep-cli.ts --check --runs 2 <folders or .mxl/.musicxml/.ly files>`: any other pieces, such as the importer's test set in `/mnt/project-files/import-tests/`.
3. **Read the findings** (the command exits 1 when there are any):
   - `stall`: a chart never reached its end: the judge waits for something the player cannot give, or the time ran out. A rules bug.
   - `stray`: a key the judge did not await went by without being called wrong. A judge bug, unless the key is optional by a rule (grace, ornament) the check does not know yet: then teach `playPiece` that rule.
   - `fault` with grade 5: the clean player went wrong at that step. A rules bug, or the player model misreads the written music (as it once took the gap between two hands' crossing rhythms for its speed): find which by replaying that seed (`playPiece` with `runSeeds`).
   - `timing`: an exact press or hold (timing truth: every note a set number of ms off, held in full or 40%) that the Tempo judge did not judge as played: a wrong error, verdict or score, a press in its window called missed, or a held note called short. A judge bug, unless a rule the check does not know yet takes the press (then teach `timingTruth` that rule).
   - `human`: a likely way of playing right (d349: hands apart, legato, rolled chords, keys sent twice) judged wrong or missed. A judge bug, unless the way itself stops being right at that speed (then cap it in `humanKeys`).
   - `crash`: the rules threw, or a learning step would not slice.
   - "files not played": the piece did not import. That is the importer's to fix, not a play finding.
4. **Start from the repro:** the check writes its first findings, each cut to the smallest section that still shows it, as ready unit tests in `test-logs/autoplay-repro/`. Copy one into `src/core/autoplay/`, name it for the behaviour, and fix until it passes.
5. **A change to judging, scoring or XP:** `npm run autoplay:grades` prints how the players of every grade fare on `origin/main` beside your branch (about a minute); say in the PR whether each marked move is meant.
6. **Fix the cause, never the finding:** a fault in the player model is fixed in `src/core/autoplay` with its own test, so every later check stands on it.
7. **Say it in the PR:** the command run, the number of pieces and charts, and the findings or "no findings".

What it does not see: how the staff draws the element (screenshots and the staff's own tests), and real hands on the EZ-220 (needs human).
