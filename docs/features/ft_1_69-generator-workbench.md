---
id: "ft_1_69"
title: "Generator workbench: the superuser asks the phrase generator, listens and marks"
scope: "A grown-ups' screen for a superuser: every argument the phrase generator takes, read from its own request type so a new argument shows with no screen work; keep-only pins on what a made pair is made of; Generate N; each pair played on the game's piano and shown on the staff; marked fine, weak or refuse with a short note, kept where the engine work reads it; a chosen pair added to the book's Drafts"
effort: "medium"
status: "slices 1 to 3 built: the knobs from the request type (with big steps), the pins, Generate off the main loop, the list, staff and piano, marks with notes from the toolbar or the keys 1 2 3 (each moves on and plays the next pair), kept in the browser and in logs/generator-marks/, the selfBand and tonal switches, key fit and surprise on each pair, and a pair added to the book's Drafts through private/pieces, and remakes with one argument changed (every change that fits listed with how far the demand moves); not verified: a draft in the book on the maintainer's PC"
completeness: 95
depends_on: ["core_21", "ft_1_50", "ft_0_11"]
---
# ft_1_69: Generator workbench

Release R2. Index: [FEATURES.md](FEATURES.md). The generator is [core_21](core_21-templates.md) (`poolFor`); its by-ear boards are rule 13 there; the Drafts bookmark is [ft_0_11](ft_0_11-piece-preview.md) rule 5.

The maintainer cannot judge music by reading it, so the generator is judged by ear. The by-ear boards are fixed sets of twenty; the workbench lets a superuser ask the generator anything it can be asked, hear the result at once and mark it, so a weakness found by ear becomes a rule (AX-0: every refusal that becomes a rule makes the made phrases the student reads better).

## Rules

1. **Where:** a superuser's errand manager, beside Characters, and a die on the Admin page's top strip, beside System config (the page's rows are full). An application screen (d338): sharp text, plain and compact, symbols where they read at a glance.
2. **The knobs are the generator's own:** `REQUEST_KNOBS` in `src/core/templates/knobs.ts` is typed against `PoolRequest`, so a new request field fails the typecheck until its knob is written, and the screen draws every knob from that list. A knob is a choice, a number with its range, a level on each ladder of the company (the reading branches share one row: its button picks the branch, the steppers turn its level), or a seed. The context's yes-or-no switches (`SWITCH_NAMES`, typed against `PoolContext`; `selfBand`, whose off shows the raw spread of load, and `tonal`, whose off draws without the books' tonal model of core_21 rule 31 so no pair is refused for its key fit or surprise) are knobs too, as are the key every pair is written in (`PoolContext.keys`, one signature or the generator's own; `AX-3 provisional:` six flats to six sharps) and the tempo (`PoolContext.bpm`, `AX-3 provisional:` 40 to 160), at the foot of the right page; the list says what held the load. Each pair's line shows its key fit and surprise (the surprise only with the model).
3. **Keep only (pins):** any field of a made pair's `Derivation` that holds one word (key, meter, form, hand, texture, and any such field added later) can be pinned to one value; its choices are the values seen in the last draws (`AX-3 provisional:` no fixed lists, so new values show by themselves). With pins, Generate draws more pairs, up to `BENCH_RULES.maxDrawn`, and keeps the first N that match; it says how many it kept of how many drawn.
4. **Generate N** (`BENCH_RULES.counts`), off the game's main loop; the same knobs and seed give the same pairs. Each row: its number, key, meter, bars, hands and texture, load, Play, the three marks and the note.
5. **Listen and read:** a chosen pair is drawn on the game's staff, question and answer, and played on the game's piano at its written tempo (the tempo knob, `MADE_BPM` by default) with the staff's cursor.
6. **Marks:** fine, weak or refuse (✓ ~ ✗; the keys 1, 2 and 3, with P to play, N for the note and [ ] to step), a mark moving on to the next pair and playing it, and a note of up to `BENCH_RULES.noteLength` letters. A mark is kept in the browser (`pianor-admin/generator-marks`, schemaVersion 1) and sent to the game's own server, which appends it to `logs/generator-marks/<day>.jsonl`: one line `{ schemaVersion, pairId, abc, mark, note, request, pins, switches, derivation, load, tonal, at }`, the latest line of a pair being its mark. The engine work reads them as the by-ear boards' picks (core_21 rule 13) and the outside review's blind ratings (core_21, point 6).
7. **Add to the book** (＋ or the key D): the game's own server writes the pair as a piece folder in the machine's `private/pieces/` (`made-` and its notes' hash as its id, `status: "draft"`, licence CC0 as the generator writes it); the game lists it in the Drafts bookmark, approved there as any draft (ft_0_11 rule 5, d262). The dev server shows it on the next page load (it does not reload the workbench), `start:local` from its next start. A CC0 draft worth shipping to every player is moved into `content/pieces` by an agent when the maintainer asks.
8. **Remake** (↻ or the key R on a pair; core_21 rule 30): change the key, one bar's rhythm cell or figure, the second hand, or the neighbour notes (brought a half step closer); C turns which, B the bar. A remake runs in the context its pair was drawn in (tempo, tonal model). A remake kind the generator gains fails the typecheck until the page offers it. The page lists every change of that kind the generator makes for the pair, smallest demand move first, each with how far each ladder's demand moves (a remake is held to no level); a line, or its number 1 to 9, makes it, puts it after its pair in the list, opens and plays it. A remade pair's line names the pair it came from and the change; its marks and drafts go as any pair's. `AX-3 provisional:` keys up to `REMAKE_FIFTHS` (6) flats or sharps.
9. `AX-3 provisional:` `BENCH_RULES` { counts 1 to 40, default 8; maxDrawn 200; noteLength 120 }.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) Knobs from the request type, pins, Generate N off the main loop, the list, staff and piano, marks with notes kept in the browser and on disk | medium |
| 2 | Add to the book: a made pair as a draft piece in the Drafts bookmark (built) | medium |
| 3 | Remake with one argument changed (core_21's remake call), a button on the chosen pair (built) | simple |

- TODO(painter, R2): the workbench's button on the errand manager and Admin is the auto-player's die until painted.
- IDEA: a blind round: the bench mixes found phrases from the books with made ones and hides which is which (core_21, outside review point 6).

## Acceptance criteria

- **ft_1_69.AC1** Every field of the generator's request has a knob, and the screen offers each one (slice 1).
- **ft_1_69.AC2** Pins keep only pairs whose derivation holds the pinned value, and the same knobs and seed give the same pairs (slice 1).
- **ft_1_69.AC3** A mark is kept with its pair's notes, request and derivation, and its line reaches `logs/generator-marks/` (slice 1).
- **ft_1_69.AC4** A superuser reaches the workbench from the errand manager and from Admin, generates, plays and marks a pair (slice 1).
- **ft_1_69.AC5** A chosen pair added to the book shows in the Drafts bookmark as a draft (slice 2).
- **ft_1_69.AC6** The remake page offers only remakes the generator makes, each with the demand move a Make gives, and a chosen one joins the list after its pair (slice 3).
