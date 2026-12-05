# How we work (lean, d153)

The measure of all work is what the student plays, not what the process produces (AX-0).

## Two roles

| Who | Does | Never |
|---|---|---|
| **Painter** | Its own Claude project. How every screen looks: scenery, pictures, the kit, sprites, panels; its own taste loop with the maintainer | Changes what a screen does |
| **Architect** | Its own Claude project. Builds a feature top to bottom (engine, core rules, content, a plain first version of its screen, tests, in small pull requests on `main`), takes the maintainer's issues directly, owns the code, tools and CI; keeps the barrel in the roadmap (every area's level), guards the axioms, answers design questions, deletes what nobody used | Writes work packages or process nobody asked for (the daily sweep, d322, was asked for) |

## The barrel

1. **Raise the shortest stave** (d283): every area of the game is kept at a similar level, and the next work is the area that lags most in play, picked with the maintainer when they feel it, not a fixed weekly goal. The levels are at the top of [roadmap.md](../architect/roadmap.md). When the maintainer pivots to another area, the work follows; nothing queued is pushed as the current focus.
2. **Playtest notes show which stave is short:** three lines, what worked, what bored, what broke, kept in the gitignored `private/playtests/` (never committed).
3. **Work items** are tags in the doc they belong to: `TODO(architect)`, `TODO(painter)`, `NEEDS-HUMAN` ([todo-tags.md](todo-tags.md)). The maintainer's issues are taken as they are; no triage, no dispatch labels. A part of a feature is named by its feature id and slice (d275).
4. **Architect and painter talk through the code**: a tag in the feature file, or a line in the pull request. Neither waits on the other: the architect ships a plain screen that works, the painter repaints it when it gets to it.

## Rules that stay

The axioms, CLAUDE.md, a feature file with acceptance criteria for each feature, tests and CI, the decision ledgers (one short entry when something a later reader would ask "why?" about is decided), and every pull request merged by its own thread once its checks pass ([merging.md](../architect/merging.md), d166).

## Process is added only when it hurts

A process step, doc, routine or label is added only after the same thing broke twice, and then as a test or a script when it can be. Once a day the architect sweeps (d322): one rotating focus (smells and dead content, cost, ergonomics of what was built since), small fixes merged on green CI, game questions to the maintainer; what nobody read or used is deleted, git keeps it.
