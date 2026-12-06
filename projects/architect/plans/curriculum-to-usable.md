# The curriculum, from core to usable

The plan for making the curriculum programme ([program-curriculum.md](../../../docs/architect/program-curriculum.md)) usable end to end. **Usable** means a player, a teacher or a power user reaches it from the menu in the running game, proven by an end-to-end test that starts at the menu; merged core code is not usable on its own.

The core slices of core_14, core_15 and core_16 are built; what a person can reach today is the road of the teacher's piece list, the skill chart, and Kiur asking the three written lessons' cards. Each piece below is built failing test first, with `npm run check`, `npm run test:e2e:affected`, the before-pr skill and a fresh reviewer; a piece that adds or moves a control has the ergonomics review (d293). Screens are plain, in the application layer (d338: `STAFF_FONT`, sharp symbols), every choice a child makes shown as a picture, every commit previewed (d286); the painter dresses them later.

Sizing names the model and effort a fresh thread would take the piece with (d340).

## Phase 1: what the core holds, reachable

| # | Piece | Features | Needs | Size | Done when (end-to-end, from the menu) |
|---|---|---|---|---|---|
| 1 | **The teacher assigns a plan.** A Plans button on the teacher's toolbar opens a page in the register: the shipped plans as small roads, the player's plans and assignments listed; a whole plan is given with opening day, due day, priority and grading as step buttons, the player's road drawn before it is kept; an assignment can be taken back. | core_16 slice 2, ft_1_26, ft_1_45 | - | Opus, high | the teacher gives the lesson book's plan; the player's wall chart and road show its three lessons |
| 2 | **The test screen.** A test node and a tested link open a check: items drawn from the spec's topics through the lessons' generators, answered on the keys, first tries and answer time counted, no countdown; `addTestResult` keeps it; the road draws `Road.tests` as gates on the links; test specs ship in content. | core_16 slice 3, core_14.AC7, ft_1_45 rule 4 | 1 | Opus, high | a player passes a test on the road and the node after it turns ready |
| 3 | **A beginner's plan with a milestone.** A second shipped template (lessons, level 1 and 2 pieces, a test on a link, a milestone with a prize from the items catalogue); `PlanRefs.prizes` from `content/items/items.json`; the prize's tooltip names what was played (`earnedBy` beside the item, a save change only if it cannot be avoided). `AX-3 provisional:` until the base course's year 1 plan replaces it. | core_16 slice 3 and 4, ft_1_20 | 1, 2 | Sonnet, medium | a player who finishes the plan finds the prize in the backpack, its tooltip naming what was played |
| 4 | **The starter.** On the Plans page: who (age band, level), how many weeks and the goal as pictures; the nearest template drawn as a road; the copy kept as the player's own plan and assigned only on a press. | core_16 slice 4 (AC7) | 1, 3 | Sonnet, medium | the teacher starts a plan from three pictures and the player's road shows the copy |
| 5 | **Assignments in the room.** The telephone rings through `telephoneCall` and a lesson's call opens the lesson; Kiur says `assignedReminder` in a line of his own (string keys, Estonian); the road reads `dueDays`. | core_16 slice 2, ft_1_34, ft_1_27 | 1 | Sonnet, medium | an assigned lesson rings the telephone, its answer opens the lesson, and Kiur reminds of a due node |
| 6 | **The road's last nodes.** A review node opens Kiur's asking with its topics' due cards; Kiur offers the suggested node in the room (ft_1_45 rule 5). | ft_1_45, ft_1_46 | 1 | Sonnet, medium | a review node on the road opens the cards; Kiur's offer opens the suggested node |
| 7 | **The teacher's marks and report per topic.** A page from the teacher's toolbar: per topic of the player's plans, its ladder, the last three results with a trend sign and the answer time; a mark 1 to 4 for touch, posture and expression, kept by `addTeacherMark`, shown before it is kept. | core_14.AC7, ft_1_26, ft_1_43 rule 6 | 1 | Sonnet, medium | the teacher gives a mark and the skill chart and the report show it |
| 8 | **The teacher's recall cards.** A page listing the player's teacher cards; a card added from a topic, a kind and a lesson generator, its first item shown before it is kept; a card removed. | core_15 slice 3 | 7 | Sonnet, medium | the teacher adds a card and Kiur asks it on the player's next first visit |

## Phase 2: lessons as sources and their short forms

| # | Piece | Features | Needs | Size | Done when |
|---|---|---|---|---|---|
| 9 | **Lesson format 2.** Blocks with conditions and flags; the three shipped lessons migrated, tested both ways; the runner reads format 2. | core_17 slice 1, ft_1_39 slice 2 | - | Opus, high | each shipped lesson plays step for step as before (core_17.AC1) |
| 10 | **Variants and the short form.** Overlays, resolution, versions and stale texts in the core; a missed recall card plays its lesson's short form, a teacher's words on the teacher's card, never Kiur's. | core_17 slice 2, ft_1_46.AC2 | 9 | Opus, high | a missed card plays the lesson's short form |
| 11 | **Kiur's second visit in a scene.** At most once more a day, never during a tug, a teaching, a check-up or a test. | ft_1_46 rule 1 | 10 | Sonnet, medium | due cards left after the room are asked once in an open scene |

## Phase 3: the lesson studio

The studio page (ft_1_43, d328: a plain DOM and SVG page), the studio document and the teacher's own pieces (core_17 slice 3) and the marks on keys and staff (ft_1_44). Its slice 0, the previews of its desks, is shown (project files `studio-previews/it1/`); the teacher's pages of phase 1 stay as the in-game way to assign, mark and add cards.

| # | Piece | Features | Needs | Size | Done when (end-to-end, from the menu) |
|---|---|---|---|---|---|
| 12 | **The studio document.** The per-install `studio` save document: the teacher's lessons as masters with versions, copies of shipped lessons, variants. | core_17 slice 3 | - | Opus, high | (core only; its unit and golden tests) |
| 13 | **The studio opens.** `studio.html` from a Studio press on the teacher's register, behind the teacher's gate with a 30-minute window renewed by each edit; the start page with its two doors and the teacher's lessons; a shipped lesson copied. | ft_1_43 slice 1 | 12 | Opus, high | the teacher opens the studio from the register, copies a shipped lesson and sees it listed |
| 14 | **The lessons desk**, edited on the picture of the student's lesson screen (the maintainer's pick, ft_1_43 rule 3): steps, blocks (words on the teacher's card, teacher note, staff, keys, task), saved as made, undo. | ft_1_43 slice 1 | 13 | Opus, high | the teacher writes a lesson on the desk and finds it kept as a new version |
| 14b | **Play this step**: the lesson runner takes any steps a teacher wrote, and the desk opens the lesson screen at the chosen step. | ft_1_43.AC2, core_17 | 14 | Opus, high | a lesson written in the studio plays in the lesson screen as written |
| 15 | **Marks on keys and staff** drawn in the lesson screen and the desk (finger marks, fade, ties). | ft_1_44 slice 1 and 2 | 14 | Opus, high | a three-chord lesson shows its fingers fading step by step |
| 16 | **Variants**, See it as, stale texts. | ft_1_43 slice 2 | 14 | Sonnet, medium | a player's variant plays without its hidden block |
| 17 | **The plans desk**, then the give desk, then live mode. | ft_1_43 slices 3 to 5 | 14 | Opus, high | per slice |

## Where it stands

Pieces 1 to 11 are merged, each reached from the menu in its end-to-end test (11, Kiur's second visit in a scene, by the door and the map).

- TODO(R3): phase 3: pieces 12 to 14b are built; piece 15 (marks) or the flow view's sketch (ft_1_43 rule 10) is next.
- TODO(R3): `room.spec.ts` was red once (the teacher expected, Kiur got) and passes in repeats; see docs/testing.md. The menu-titles test was red because a long title is cut with an ellipsis (whole in its tooltip); its helper now reads the whole title.
- TODO(R3): left from the reviews, none blocking: the road's test gate button is 12 by 14 art pixels; `migrateLesson` casts a format 1 lesson without parsing it; `roadsOf` on a day other than today has no unit test; the paging of the Plans page's given list has no test; the first steps' review has no link into it, so it asks every lesson's topic and the compass waits on both lessons' cards. A day that does not exist in a saved due day or piece deadline is ft_1_27's tag.

## Not here

- The base course's year 1 as a plan waits on the mapping of its strands to topic ids ([base-curriculum.md](../../../docs/architect/base-curriculum.md) section 3).
- Hardware checks and playtests (`NEEDS-HUMAN`), and the painter's dressing of every new page.
