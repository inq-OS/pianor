---
id: "core_17"
title: "Lesson sources and variants: one master lesson, many ways to teach it"
scope: "Pure core: a lesson as ordered steps of blocks (words, notes, staff, keys, marks, sounds, tasks), each block with conditions (audience, level, group, player) and flags (in the short form, teacher only); variants as overlays on the master (hide, replace a text, add) that may build on another variant; resolution to what one student sees; versions with stale overrides flagged; the teacher's own pieces held by a lesson; the shipped lessons migrated from format 1"
effort: "large"
status: "slices 1 and 2 built in the core: format 2 with blocks, conditions and flags, the shipped lessons migrated; variants as overlays, resolution, stale texts and the short form, which a missed recall card plays; the studio document that keeps the teacher's lessons and variants (slice 3's first part); its rest and slice 4 are open"
completeness: 65
depends_on: ["ft_1_39", "core_11", "ft_1_02b"]
---
# core_17: Lesson sources and variants

Stage 1 of the [curriculum programme](../architect/program-curriculum.md) ([d325](../decisions/game.md#d325)). Index: [FEATURES.md](FEATURES.md). A beginner's chord lesson may keep the same steps and goals for a child and an adult and differ only in its words, or one student may understand a different explanation. The teacher keeps one master lesson as the source of truth and builds variants from it, the way a technical writer filters one source for several readers.

AX-0: a variant can change words, pictures and help, never take away the playing: every variant keeps at least one played step and the check. AX-2: student-facing words keep the limits of d326 and d312.

## Rules

1. **Three layers.** The **master** holds the whole lesson, including teacher-only blocks (notes to self, what to say when teaching live, sounds for the teacher's ear). **Intermediate** variants (beginner, advanced, adult) are overlays on the master. **Student** variants (a group, one player, a year) are overlays on the master or on an intermediate (`basedOn`). Any number of each.
2. **Blocks.** A step is a list of blocks: `say` (words: Kiur's in a shipped lesson, on the teacher's card in the teacher's own, d326), `note` (teacher-only words), `staff` (notes drawn), `keys` (keys lit), `marks` (ft_1_44's marks), `sound` (notes played, shown or not: a progression the chord appears in, heard but not drawn), `task` (what the student plays, judged). A block may carry a condition (audience, level, group, player) and flags `short` (part of the short form) and `teacherOnly`.
3. **Variant operations:** hide a step or block, replace a block's text (remembering a hash of the master text it replaced), add a step or block after another. Nothing else, so a variant always resolves.
4. **Resolution** is a pure function: master, then each overlay down the chain, then the conditions of the player (age band from ft_1_23, level, group, the player); teacher-only blocks are dropped for the student. The studio shows the result before saving (d286).
5. **Versions.** Each save of a master is a new version number; a variant follows the latest unless `pinned`. A replaced text whose master text changed since is flagged stale, with both texts shown, until the teacher keeps one.
6. **Short form.** The blocks flagged `short`, in order, make the lesson's short form (a recap, a short reminder after a missed recall card, ft_1_46); a lesson with no `short` block uses its Show step. Its words keep their speaker by d326: a teacher's text is never given to Kiur.
7. **Steps** keep ft_1_39's six kinds and add `recap` (the previous node's short form, filled in from the plan), `listen` (sounds, no task) and `explain` (words and marks, no task; shown only when the step after it has a task). The six steps stay the default template.
8. **The teacher's own pieces.** A lesson can hold pieces written in the editor (`license: "NaN"`, private, never committed, never in the common piece book); they are kept in the studio document with the lesson, open only from it, and give evidence like any piece.
9. **Where it lives.** Shipped lessons in `content/lessons/` (format 2, words through string keys with Estonian); the teacher's lessons, variants, plans and own pieces in the per-install `studio` document (core_11), in the teacher's own words (not string keys). A teacher's copy of a shipped lesson is a master of its own with `from` naming the shipped lesson and version; when the shipped lesson gets a newer version, the studio offers its changes block by block beside the copy, never applied by itself.
10. **Format 2** of `content/lessons/` replaces format 1 by a migration of the three shipped lessons, tested both ways (the runner plays the migrated lesson as before).
11. **Guided steps and a flow (the maintainer's ask).** A teacher builds a lesson like Kiur's intro tour (ft_1_31): a `spotlight` block dims the screen but one boxed thing (the room, the staff, a key, a button), with the teacher's words, a sound or marks over it (the layout of `src/core/layout/spotlight.ts`). An `ask` block asks the student anything the teacher sets: play it on the keys, or pick the right one of three (pictures, notes or words, e.g. what step 1 called a thing). A played answer is the teacher's own: notes together (a chord) or in order (an arpeggio, a scale, a line), at its octave or in any octave, written by playing it on the keys; the teacher's example before it is a `sound` block (e.g. the teacher plays C major, then asks for C minor, or the same as arpeggios). A step can be written once on a root and given a list of roots, each run taking one, the example and the answer moved together (C major then C minor, then G major then G minor). A step's way on is a decision: right goes to the next step, wrong goes to any step the teacher names (a recap of step 1, then back), so a lesson is a flow of steps and decision blocks, drawn and edited as a flowchart in the studio (ft_1_43 rule 10). The teacher decides every step and every arrow. `AX-3 provisional:` a wrong answer's loop runs at most twice, then the lesson goes on with the answer shown (AX-1: more repetitions, never a dead end); the student never loses anything for a wrong answer (AX-2.1).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Format 2 with blocks, conditions and flags; the migration of the three lessons; the runner reads format 2 | medium |
| 2 | Variants as overlays, resolution, versions and stale texts, the short form | medium |
| 3 | The studio document; the teacher's own pieces held by a lesson | medium |
| 4 | Guided steps and the flow (rule 11): `spotlight` and `ask` blocks, a step's decision, the runner following it | medium |

## Built

- Slice 1: format 2 (`src/core/lessons/source.ts`): a lesson is its id, version, topic, needs, encompassing links and steps; a step is one of the nine kinds of rule 7 and a list of blocks (`say`, `note`, `staff` with its marks and how its notes are written, `keys`, `sound`, `task` with its generator, count or the pitfall's reason), each with an optional condition (`audience`, `levels`, `groups`, `players`) and the flags `short` and `teacherOnly`. `migrateLesson` writes format 1 as format 2 (the shipped lessons were migrated by it, their format 1 files frozen in `tests/fixtures/lessons-v1/`), and `lessonFromSource` reads a source back as format 1's six steps for the lesson book and the recall cards; `loadLessons` takes either format. The runner plays the source itself, any steps of any kinds (ft_1_43.AC2). Tests: `source.test.ts` both ways, the lessons end to end. The word limit of d326 is held on a shipped lesson as resolved for each audience, in both languages (`variant.test.ts`).
- `AX-3 provisional:` audiences by name (`child`, `teen`, `adult`); ft_1_44's marks wait for that feature; the copy step is a task with no generator (it asks the Show step's notes back).

- Slice 2 (`src/core/lessons/variant.ts`): a variant (`variantSchema`: its lesson, `basedOn`, the master version it was written against, `pinned`, its ops) hides a step or a block, replaces a `say` or `note` block's words with the hash of the master words it replaced (`textHash`), or adds a block after a master block or a step after a step; a step is named by its `id`, else its kind, a block by its place in the master's step. `resolveLesson` applies the chain and the viewer's conditions (a condition on something not known of the player leaves the block out) and drops teacher-only blocks and notes for a student; `checkVariant` names why a variant leaves no played step or no check; `staleTexts` lists a replaced text whose master text changed, with both texts; `shortForm` gives the `short` blocks, else the Show step. A missed recall card plays its lesson's short form to copy, with its chords, spelling and fingers (`shortFormItem` in `src/game/lessonContent.ts`, `ShoulderRun`'s `shortFormOf`); a teacher's card has no lesson and copies its own answer.
- Slice 4, begun: a task may be a question of the teacher's own (`ask`: its notes together or one after another, where they stand or in any octave), with nothing lit and nothing on the staff; a step may name the step after a right answer and the one after a wrong one (`way`, `src/core/lessons/run.ts`). A step with one question takes its wrong way once the wrong key was shown, one with several when it was played to its end; after twice the answer is lit and played until right. The step with the medal has no wrong way. `endlessRing` (`src/core/lessons/flow.ts`) finds a ring of right ways, for the studio to refuse. A ring left by a version that leaves out the step out of it is opened where it turns back (`waysOf`). A version's own steps keep their ways; a master's step in a version leads where the master says. On the desk: ft_1_43 rule 10. Tests: `flow.test.ts`, the lessons and the studio end to end.
- `AX-3 provisional:` the short form's words are not said while the student copies (d312); which master version a variant reads, and a pinned one, wait for the studio document (slice 3), as do the screens.
- Slice 3, first part (`src/core/studio/`): the per-install `studio` save document, version 1 (`studioDocument`, kept at `pianor/v1/studio` beside the players, golden fixture `studio.v1.json`): the teacher's lessons as masters, each with `from` when copied from a shipped lesson (rule 9: the shipped lesson's words written out in the teacher's language), and their variants. `newLesson`, `copyShippedLesson`, `saveLesson` (each save a new version, rule 5) return a new studio; `readStudio` and `writeStudio` keep it, and a damaged one is reported and left as it is.
- The versions the studio writes (`src/core/studio/variants.ts`, ft_1_43 rule 4): a variant may have a `title` and names the `players` who get it; `lessonFor` gives a player's resolved lesson, which the road plays.
- TODO(R3): the rest of slice 3: the teacher's own pieces held by a lesson, the teacher's plans moved from the curriculum document, older versions kept for a pinned variant, the newer shipped lesson offered block by block beside a copy; each an optional field (d069.3).

## Acceptance criteria

- **core_17.AC1** The three shipped lessons migrate to format 2 and run step for step as before (end-to-end test of a whole lesson).
- **core_17.AC2** A variant resolves to master plus its overlays down the chain and the player's conditions; a teacher-only block is never in a student's result.
- **core_17.AC3** A variant that would leave no played step or no check is refused with the reason.
- **core_17.AC4** A replaced text whose master text changed is flagged stale until the teacher keeps one of the two.
- **core_17.AC5** The short form is the lesson's `short` blocks in order, else its Show step.
- **core_17.AC6** A teacher's own piece held by a lesson opens only from that lesson and never shows in the piece book.

## TODO

- TODO(R3): slice 4's rest (rule 11): the `spotlight` block; a question answered by picking one of three; a list of roots for a step; each on the lessons desk too (ft_1_43 rule 10).
