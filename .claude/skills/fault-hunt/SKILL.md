---
name: fault-hunt
description: Use in pianor for the weekly fault hunt, or when asked to look for hidden faults in an engine area (judging, saves, XP and levels, Learn, the generator, the importers), to find wrong results that pass every test, prove each with a failing case and fix the clear ones.
---

# Hunt hidden faults in one engine area

A hidden fault gives a wrong result while every test passes. Reading alone finds few; measuring finds them. A run that finds nothing is a good answer: say so.

## 1. Pick one area

Judging and timing (`src/core/judge`, `trainer`); saves (`src/core/save`, `progression`, `src/game/profile`); XP and levels (`progression`, `scoring`, `knowledge`, `recall`); Learn (`learn`); the generator (`generate`, `concepts`, `variation`, `phrases`, `sight`); the importers (`import`, `piece`, `chart`). Take the one that changed most in the week (`git log --since=7.days --stat origin/main -- <paths>`), else the one hunted longest ago (the project's memory keeps area and date). Read its `TODO` tags and open pull requests first: what they name is known.

## 2. Look for these kinds

- **A value the format refuses:** a fraction where a whole number is kept, a very long pause, a list past its cap. It is written unchecked and read back strictly, and the whole document is lost.
- **A cap that drops data another feature still reads:** minutes, gold bars and statistics read from a log of the newest plays.
- **A rounded number a rule reads:** 99.6 shown as 100 may be fine, five stars for it are not.
- **One number with two uses:** a piece's level tag used as what the student can read; a due item taken as one to be written.
- **Pooled counts:** a level passed on the total while one of its new items is missed every time.
- **The same thing measured in several places:** one of them forgets swing, a chord, a tie, a page opened over the piece.
- **Two writers:** a second window, a slow load, a switch of player while a save waits.
- **A statistic one value can move alone:** a spread or a mean that a single stop decides.
- **A check that shares the rule it checks:** a test that repeats the formula, a virtual player kept inside the judge's limits, an answer asked for on the pair and never on its own part.
- **An acceptance test nobody passes:** simulate it.

## 3. Probe

Write small scripts in `/tmp`, run with `npx tsx`, on the real public functions and the bundled pieces.

- **Random plays through a save and reopen:** `tests/progression/saveRoundTrip.test.ts` (any fraction of a tempo, pauses of days, wrong keys, both modes). Add what the area keeps.
- **Properties over every piece:** a perfect play is perfect at 50, 79.17 and 150 percent in both modes; a cleaner play never scores less; a steady play stays steady when slower, swung or interrupted; what is taken away or added changes the result the right way.
- **Simulated learners** (`npx tsx tools/analysis/learner-trial-cli.ts`, `piece-trial-cli.ts`; ft_1_71): days to a gate, where a level settles against the truth.
- **Acceptance checks:** how often an equal, a better and a worse candidate passes, 60 draws or more each. An equal one passing often, or a better one rarely, is a fault.
- **Mutation survivors** of the weekly test audit (`docs/testing.md` section 12): leads only. A changed line no test notices may hide a wrong one.

## 4. Prove, then refute

A finding counts with a concrete input and the wrong result, run on current main, and one line on what the student would see. Then a fresh Opus helper gets the finding and its script, without your view of it, and tries to show it is intended, unreachable or known. What it refutes is dropped; what is left in part is cut to that part.

## 5. Fix, tag or ask

- **A clear fault:** the failing case becomes the regression test, then the smallest fix, one pull request per fault, a fresh `reviewer` on it (`before-pr`; `save-format-bump` for saves). Nothing earned is taken away.
- **Not worth fixing now, or a matter of structure:** a `TODO` tag in the feature's file or `docs/architecture/maintenance.md`.
- **How strict, how fast, how much it pays:** the maintainer's. One short list, each with the measured effect and a recommendation.

## 6. Report

For each fault: what the student would have seen, the cause in one line, fixed or not. Then the counts of suspicions raised, refuted, fixed, tagged and asked; what was not looked at; each helper with model and effort. Note area, date and counts in the project's memory, for the next pick. Two runs in a row with nothing found: propose to run less often.
