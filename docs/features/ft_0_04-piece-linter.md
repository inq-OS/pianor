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

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- TODO(R2): whole real pieces (level 7, classics as written): the `phrase-length` rule still asks parts of 2 to 8 bars at every level; let it follow the level, parts of any length that nest at level 7 (a synthetic 64-bar two-hand piece with chords and a 16-bar part lints clean there and builds). AX-0: real music is what school teaches.
- TODO(R2): the piece maker's `MAX_BARS` (32) raised to match, with pages, so a longer piece is written or re-barred without losing bars.
