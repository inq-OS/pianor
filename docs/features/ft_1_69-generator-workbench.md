---
id: "ft_1_69"
title: "Generator workbench: the superuser asks the phrase generator, listens and marks"
scope: "A grown-ups' screen for a superuser: every argument the phrase generator takes, read from its own request type so a new argument shows with no screen work; keep-only pins on what a made pair is made of; Generate N; each pair played on the game's piano and shown on the staff; marked fine, weak or refuse with a short note, kept where the engine work reads it; a chosen pair added to the book's Drafts"
effort: "medium"
status: "slice 1 built: the knobs from the request type (with big steps), the pins, Generate off the main loop, the list, staff and piano, marks with notes from the toolbar or the keys 1 2 3 (each moves on and plays the next pair), kept in the browser and in logs/generator-marks/; adding a pair to the book is next"
completeness: 55
depends_on: ["core_21", "ft_1_50", "ft_0_11"]
---
# ft_1_69: Generator workbench

Release R2. Index: [FEATURES.md](FEATURES.md). The generator is [core_21](core_21-templates.md) (`poolFor`); its by-ear boards are rule 13 there; the Drafts bookmark is [ft_0_11](ft_0_11-piece-preview.md) rule 5.

The maintainer cannot judge music by reading it, so the generator is judged by ear. The by-ear boards are fixed sets of twenty; the workbench lets a superuser ask the generator anything it can be asked, hear the result at once and mark it, so a weakness found by ear becomes a rule (AX-0: every refusal that becomes a rule makes the made phrases the student reads better).

## Rules

1. **Where:** a superuser's errand manager, beside Characters, and the Admin menu. An application screen (d338): sharp text, plain and compact, symbols where they read at a glance.
2. **The knobs are the generator's own:** `REQUEST_KNOBS` in `src/core/templates/knobs.ts` is typed against `PoolRequest`, so a new request field fails the typecheck until its knob is written, and the screen draws every knob from that list. A knob is a choice, a number with its range, a level on each ladder of the company, or a seed.
3. **Keep only (pins):** any field of a made pair's `Derivation` that holds one word (key, meter, form, hand, texture, and any such field added later) can be pinned to one value; its choices are the values seen in the last draws (`AX-3 provisional:` no fixed lists, so new values show by themselves). With pins, Generate draws more pairs, up to `BENCH_RULES.maxDrawn`, and keeps the first N that match; it says how many it kept of how many drawn.
4. **Generate N** (`BENCH_RULES.counts`), off the game's main loop; the same knobs and seed give the same pairs. Each row: its number, key, meter, bars, hands and texture, load, Play, the three marks and the note.
5. **Listen and read:** a chosen pair is drawn on the game's staff, question and answer, and played on the game's piano at `MADE_BPM` with the staff's cursor.
6. **Marks:** fine, weak or refuse (✓ ~ ✗; the keys 1, 2 and 3, with P to play, N for the note and [ ] to step), a mark moving on to the next pair and playing it, and a note of up to `BENCH_RULES.noteLength` letters. A mark is kept in the browser (`pianor-admin/generator-marks`, schemaVersion 1) and sent to the game's own server, which appends it to `logs/generator-marks/<day>.jsonl`: one line `{ schemaVersion, pairId, abc, mark, note, request, pins, derivation, load, at }`, the latest line of a pair being its mark. The engine work reads them as the by-ear boards' picks (core_21 rule 13) and the outside review's blind ratings (core_21, point 6).
7. **Add to the book** (slice 2): a chosen pair becomes a draft piece, `status: "draft"`, licence CC0 as the generator writes it, in the Drafts bookmark, approved there as any draft (d262).
8. `AX-3 provisional:` `BENCH_RULES` { counts 1 to 40, default 8; maxDrawn 200; noteLength 120 }.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Knobs from the request type, pins, Generate N off the main loop, the list, staff and piano, marks with notes kept in the browser and on disk | medium |
| 2 | Add to the book: a made pair as a draft piece in the Drafts bookmark | medium |
| 3 | Remake with one argument changed (core_21's G4 remake call), a button on the chosen pair | simple |

- TODO(R2): the context's switches (`selfBand` once core_21 rule 27 merges) join the knobs as context knobs.
- TODO(painter, R2): the workbench's button on the errand manager and Admin is the auto-player's die until painted.
- IDEA: a blind round: the bench mixes found phrases from the books with made ones and hides which is which (core_21, outside review point 6).

## Acceptance criteria

- **ft_1_69.AC1** Every field of the generator's request has a knob, and the screen offers each one (slice 1).
- **ft_1_69.AC2** Pins keep only pairs whose derivation holds the pinned value, and the same knobs and seed give the same pairs (slice 1).
- **ft_1_69.AC3** A mark is kept with its pair's notes, request and derivation, and its line reaches `logs/generator-marks/` (slice 1).
- **ft_1_69.AC4** A superuser reaches the workbench from the errand manager and from Admin, generates, plays and marks a pair (slice 1).
- **ft_1_69.AC5** A chosen pair added to the book shows in the Drafts bookmark as a draft (slice 2).
