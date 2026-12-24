---
id: "ft_1_43"
title: "The lesson studio: the teacher writes lessons, variants and plans"
scope: "A page for the teacher, behind the teacher's gate, with three desks: lessons (steps and blocks, marks drawn on the staff and keyboard, variants with a preview of what a chosen student sees), plans (boxes and links dragged on a board, groups, a live loop check, templates and the starter), and assigning (players, dates, grading, reports per topic); a live mode that steps through a lesson at the laptop with the student and lets the teacher draw on the screen"
effort: "large"
status: "partly built: the page opens from the register behind the teacher's gate; the lessons desk writes a lesson's steps and blocks on the picture of the student's screen, and Play this step plays it in the lesson screen as written; the register's Plans page gives a written lesson to a student, who plays it from the road; marks, variants and the other desks are next"
completeness: 38
depends_on: ["core_16", "core_17", "ft_1_44", "ft_1_26"]
---
# ft_1_43: The lesson studio

Stage 2 of the [curriculum programme](../architect/program-curriculum.md) ([d328](../decisions/stack.md#d328)). Index: [FEATURES.md](FEATURES.md). The teacher (a parent or a piano teacher, rarely technical) builds lessons and plans here; the game's screens only read what is built.

AX-0: the studio's measure is how fast a teacher turns an idea into something the student plays. No silent tool action (d286): every save shows its result first.

## Rules

1. **A gentle start.** The first screen offers only Write a lesson and the starter for a plan; variants and conditions appear once the teacher asks for a first variant, and the assigning desk once a lesson or plan exists.
2. **Where.** A page of the game (`studio.html`, as `manager.html`), opened from the teacher's screen (ft_1_26) behind the same gate; its 30-minute window renews with every edit and never closes live mode, on the same laptop and save store. Plain DOM and SVG (d328): ordinary buttons, text boxes and dragging, in the colours of the teacher's register (green cloth, ruled paper, red margin; `REGISTER_PALETTE`); the staff and the keyboard are drawn from the core's own layouts, so the studio shows them as the game does.
3. **Lessons desk** (the maintainer's pick): the teacher edits on a picture of the lesson screen as the student will see it. Blocks are dragged from a rail (words, teacher note, staff, keys, fingers, sound, task) onto it; a click chooses a block, whose tools and who sees it sit on the right; a teacher-only note never goes on the picture but in a box of its own beside it; the steps are small pictures along the bottom, dragged to reorder. Marks are drawn on the step's staff and keyboard with ft_1_44's tools. Each block shows its conditions and flags as small tags.
4. **Variants.** A bar over the lesson picks the layer: master, an intermediate or a student variant. In a variant, a changed block is tinted, a hidden one struck through, a stale text flagged with both texts and two buttons (keep mine, take the master). See it as, with a player's name or a condition (age band, level), shows exactly what that student gets, step by step, in the game's own lesson screen (an embedded preview of `LessonScene`).
5. **Plans desk.** A board of boxes (a lesson, piece, test, review, milestone; a group as a frame that closes to one box) joined by drawn links. A box is dragged from the side lists (the catalog by area, the teacher's lessons, the pieces). A `needs` link that would close a loop is refused with the loop drawn red. Unlinked boxes are listed. Auto-arrange lays the board out by its needs (dagre). The starter (who, how many weeks, the goal) copies a shipped plan. Every move by keyboard too (arrows move a box, Tab walks, Enter opens).
6. **Assigning desk.** The players and groups; a plan or a node is given with the opening day, the due day, priority and grading. Reading back: per player, each topic's ladder and its last three results with a trend sign, the due cards, the skill chart (ft_1_47), answer times, and a place to give a teacher's mark (core_14).
7. **Live mode.** The teacher runs a lesson on the laptop with the student at the keyboard: the steps advance on the teacher's press (or on the student's played task), the teacher's notes show on a second window or the phone page (ft_Y_18), and a pen draws over the screen; a drawing can be kept into the step as marks. The pen has one plain exit, and while live mode is on a frame shows what the student's screen shows, so teacher-only notes never reach it.
8. **Undo** for every edit, by step; nothing is lost on a closed tab (each change saved to the studio document as it is made, versions kept by core_17).
9. **Print.** A plan prints as its board and a numbered outline; a lesson prints as its steps with pictures, for the teacher's folder.
10. **The flow view.** Beside the filmstrip, a lesson can be seen and edited as a flowchart (core_17 rule 11): steps as boxes, decisions as diamonds with a right and a wrong arrow, an arrow dragged from a diamond's wrong side to any step (a recap), the guided steps' spotlight drawn on the step's picture. A loop that a decision does not break is refused and shown red, as on the plans desk. Sketched for the maintainer before it is built.

## Slices

| Slice | What | Effort |
|---|---|---|
| 0 | Previews of the three desks and the live mode; the ergonomics review (d293) | simple |
| 1 | The page, the gate, the lessons desk for the master with words, staff, keys and tasks; preview in `LessonScene` | large |
| 2 | Variants, preview as a player, stale texts | medium |
| 3 | The plans desk with the board, loop check, auto-arrange, templates and the starter | large |
| 4 | The assigning desk and the reports | medium |
| 5 | Live mode with the pen | medium |
| 6 | The flow view, guided steps with the spotlight, asks and decisions (rule 10, core_17 rule 11) | large |

## Acceptance criteria

- **ft_1_43.AC1** The studio opens only through the teacher's gate and shows the same players and pieces as the game.
- **ft_1_43.AC2** A lesson written in the studio plays in the lesson screen as written.
- **ft_1_43.AC6** See it as shows the resolved variant of a chosen player before it is saved, with no teacher-only block in it.
- **ft_1_43.AC3** On the plans desk a `needs` link that would close a loop is refused with the loop shown, and every action can be done by keyboard.
- **ft_1_43.AC4** Every edit can be undone, and a closed tab loses nothing that was shown as saved.
- **ft_1_43.AC7** A lesson written in the studio is given to a student on the register's Plans page, shows on the student's road, plays there as written and keeps its medal.
- **ft_1_43.AC8** A task asks the step's own notes, or the questions of any topic a shipped lesson asks: until they are right in a row, or a number of them, which gives the lesson's medal.
- **ft_1_43.AC5** A teacher writes a three-step lesson with one variant and assigns it in under ten minutes the first time. [human]

## Built

- The page (`studio.html`, `src/studio/main.ts`, plain DOM in the register's colours, `STAFF_FONT` for headings and buttons): opened by the Studio press at the head of the register's right page (the toolbar keeps the player's own pages), which marks the tab for 30 minutes (`src/studio/gate.ts`); every edit renews the window, the lock ends it, and a tab not marked shows only where to open the studio from (AC1).
- The start page (rule 1, `src/studio/startPage.ts`): the teacher's lessons, and every shipped lesson by area of the catalog, found by a part of its name or its area's (`foundAreas` in `src/studio/view.ts`), each with its steps as symbols; a shipped lesson is copied to the teacher's own (core_17 rule 9). A lesson of the teacher's takes a name of its own on its row (`title`, at most 32 characters, no new version; without one it is called by its topic, `ownLessonName`), shown on the Plans page and the road too; it is doubled for a second version of it, or removed (undo brings it back; `AX-3 provisional:` a student it was given to then finds the lesson book in its place, the Plans page says it is not found and can take it back, and its id is never another lesson's). A lesson left open when the tab is closed is kept as a draft, and the page makes it the lesson's next version on its next start (`saveDrafts`). Every edit is kept in the studio document as it is made, Saved shows only once it is in the store, and undo and redo (buttons, Ctrl+Z, Ctrl+Shift+Z) go back and forth (rule 8, AC4).
- The lessons desk (rule 3, `src/studio/desk.ts`): a new lesson on a catalog topic starts with the six steps of the default shape; a lesson opens from its row. Blocks come from the rail (words, teacher note, staff, keys, sound, task) onto a picture of the step (`src/studio/stage.ts`): a click on a staff line or space puts a natural note there or takes it off, a click on a key lights it, the teacher's cards have a band of their own under the keyboard, and the chosen block wears a dashed outline and a ✎ tag. Its tools sit on the right; teacher-only notes sit in a green box beside the picture, never on it. The steps along the foot show their symbol and block count; one is moved earlier or later, added after the chosen one by kind, or removed (Ctrl+Z brings it back). The edits are pure (`src/core/studio/edit.ts`); leaving a changed lesson keeps it as a new version.
- A task's questions (AC8, `src/core/studio/exercises.ts`, tools in `src/studio/tools.ts`): the step's notes, or the questions the shipped lessons ask, by topic (a lesson shipped later brings its own); until right in a row or 1 to 20 of them; the last step that asks a number gives the medal, marked 🏅 on its card, and a lesson with none says so. The mark over the questions comes and goes with them as words the teacher can change. A pitfall's task names the mistake it shows. A task with nothing to ask says what is missing.
- Play this step (rule 3, AC2): the desk's ▶ opens the game in a new tab at `?lesson=<id>&step=<n>`; a tab the gate marked starts in that lesson at that step (`src/studio/preview.ts`), saves nothing, and leaving it closes the tab. The lesson runner (`src/core/lessons/run.ts`) plays any steps a source has: a step with a task asks its own staff, keys or sound (a sound not shown is asked by ear), else the last staff before it, or a generator's items; a step without one is watched (Kiur plays its notes, its sound sounds) and a key or ▶ goes on; the counted task gives the medal. The teacher's words show by the academic hat (d326).
- Giving a written lesson (AC7, until the assigning desk): the register's Plans page lists the teacher's lessons under the plans to give (`TeacherPlansScene` reads them through `TeacherDesk.lessons()`, fresh from the studio document), each a press that opens the plans' own form (opening day, due day, priority, grading, the road drawn before Give, d286); a lesson given is ticked there and listed on the left page, whose press asks to take that lesson back alone. Each given lesson is a node of one plan of the player's, the teacher's lessons (`my-lessons`, `src/core/plans/ownLessons.ts`), in the order given, each suggested after the one before. The road's node opens it in the lesson screen as the studio now holds it (`openOwnLesson`), kept as a shipped lesson (evidence, medal, XP); leaving goes back to the road. `AX-3 provisional:` one plan for all given lessons, joined by `suggests` links in the order given; a teacher's lesson pays as the shipped lesson on its topic, else as the middle of the list. A teacher's own lesson shows for the student on the road only, never in the lesson book, which stays the map of the shipped lessons (d303).
- Tests: `src/core/plans/ownLessons.test.ts`, `src/game/teacher/plansForm.test.ts`, `src/io/teacher/teacherDesk.test.ts`, `src/studio/gate.test.ts`, `src/studio/view.test.ts`, `src/studio/stage.test.ts`, `src/studio/preview.test.ts`, `src/core/lessons/run.test.ts`, `src/core/studio/edit.test.ts`, `tests/e2e/studio.spec.ts` (from the menu through the teacher's gate).

## TODO

- TODO(R3): slice 6, the flow view (rule 10): its sketch to the maintainer before code.
- TODO(R3): a step that asks another topic's questions files its evidence under the lesson's topic (`LessonRun.takeEvidence`); it is the questions' topic that was practised.
- TODO(R3): a teacher's own lesson makes no recall cards yet (`lessonCards` reads format 1 only).
- TODO(R3): slice 1's rest: a sound played as a chord (now one note after another); blocks dragged from the rail and steps dragged to reorder (now presses); the steps as small pictures; a lesson's own short form; who sees a block and its tags; sharps and flats on the staff (the stage stores pitches as MIDI and spells them sharp, so the core's staff layout and spelled pitches take over, with the bass clef). The start page's second door, the starter, comes with the plans desk (slice 3).
