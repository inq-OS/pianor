---
id: "ft_0_04"
title: "Piece linter and levels"
scope: "Level rules from `levels.json`, `piece:lint`, difficulty score"
effort: "done"
status: "done; level table provisional (human review open)"
completeness: 100
---
# ft_0_04: Piece linter and levels

The rules of `docs/authoring/au05-linter.md` with `content/curriculum/levels.json` and the difficulty score; `npm run piece:lint` over `content/pieces/`. The starter level table is provisional (adjusted after the curriculum is clarified); the maintainer confirms or replaces it (AX-0.4: no school's book is needed).

## Acceptance criteria

- **ft_0_04.AC1** Each hard rule has a failing and a passing test fixture.
- **ft_0_04.AC2** Warnings are reported separately from errors, and the exit code is non-zero on errors.
- **ft_0_04.AC3** The level table is reviewed by the maintainer (AX-0.4: Pianor follows no school's method book). [human]
- **ft_0_04.AC4** Warnings name a key one hand strikes while the other holds it, a bare half step between the hands, a note the finger numbers leave without a finger, one finger on two neighbouring keys, and a tempo in quarters where the beat is a dotted quarter (au05). `AX-3 provisional:` the open hand reaches two white keys past the thumb or the little finger, and a figure the student goes on with is 3 to 8 strokes (`unread.ts`).

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- IDEA(Later): the piece maker's `MAX_BARS` (32) raised, with pages, once the maintainer wants to write or import a piece longer than that; until then an import says which bars it left out (`src/core/editor/fromChart.ts`).
