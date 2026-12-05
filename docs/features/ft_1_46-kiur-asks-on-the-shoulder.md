---
id: "ft_1_46"
title: "Kiur asks on the shoulder: due recall cards answered on the keys"
scope: "When recall cards are due, Kiur lands on the student's shoulder in the room or a scene and asks a few, each answered on the keys from a symbol, the staff or the ear; a miss plays the lesson's short form and asks the card once more; one press sends him off and nothing is lost"
effort: "medium"
status: "built: on the day's first room visit with due cards, and once more in a scene, Kiur asks up to three on a plain screen of his own; a miss copies the lesson's short form; the teacher's own short forms wait for the studio"
completeness: 80
depends_on: ["core_15", "core_17", "ft_1_27"]
---
# ft_1_46: Kiur asks on the shoulder

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). Kiur already flies to the shoulder to offer the piano when a deadline slips (ft_1_27.AC4); here he brings due recall cards (core_15).

AX-0: every card is answered on the keys. AX-1: a miss brings more repetitions, never a loss. AX-2: a count and a mark per card, no praise (d312); AX-4: Kiur asks as a master who already knows, never quizzes for show.

## Rules

1. **When.** `AX-3 provisional:` once in the room on the first visit of a day with due cards, and at most once more in a scene, never during a tug, a teaching, a check-up or a test; at most three cards a visit, from core_15's queue.
2. **The ask.** Kiur lands on the shoulder; the card's symbol (a note name, an interval sign, a chord symbol), a short staff or an ear icon shows by him; the student answers on the keys. A right first try is a mark and the next card; the count shows as dots.
3. **A miss** plays the lesson's short form (core_17 rule 6) in place: Kiur plays its notes; words of a shipped lesson he says, words the teacher wrote show on the teacher's card (d326). The card's rating stays the miss (core_15), and it comes back on a later visit, not at once (asking again at once reads as a nag). A `hear` card has a replay press (the ear) before and after the answer.
4. **Leaving** is one press (or Esc) at any point; unanswered cards stay due; nothing is lost.
5. **XP:** a right answer earns the theory XP of ft_0_17; a miss earns the short form's notes played (AX-1.1).

## Acceptance criteria

- **ft_1_46.AC1** With due cards, Kiur comes to the shoulder on the day's first room visit and asks at most three, answered on the keys.
- **ft_1_46.AC2** A missed card plays the lesson's short form, keeps the miss as its rating and is not asked again in the same visit; a short form holding the teacher's words is never given to Kiur.
- **ft_1_46.AC3** One press sends Kiur off at any point and the unanswered cards stay due.
- **ft_1_46.AC4** He never comes during a tug, a teaching, a check-up or a test.

## Built

- The rules: `src/core/recall/shoulder.ts` (`kiurComes`, `ShoulderRun`, `SHOULDER_RULES`); the screen `src/game/KiurAsksScene.ts` (scene `kiurAsks`); the room asks it on the day's first visit (`ProfileDashboardScene.askOnShoulder`), after Kiur's lines when he has some and they are read to the end; the answers are kept by `ProfileService.reviewRecall`, which runs core_15's fit when due.
- The screen (d338, application layer): the card's mark line at the top (the lesson's check line, ½▲ or 1▲, the scale icon; a `hear` card the ear), Kiur at the left, the staff with the given note and a "?", the visit's dots at the top right (✓ right at the first try, ✗ a miss, • not yet); the ear replays. A miss shows the answer after the given note, Kiur plays it, and its keys light one by one while the student copies it.
- A miss copies the card's lesson's short form (core_17 rule 6: its `short` blocks, else its Show step's notes); a teacher's card copies its own answer.
- `AX-3 provisional:` a screen of its own rather than Kiur on the room's shoulder; a line left with Esc or a press in the room sends him off for the day too.
- The skill chart (ft_1_47 rule 4): an axis whose topics have cards due opens this screen with them.

## TODO

- Once more in a scene (rule 1): with cards still due, the first open scene a player enters that day brings Kiur's asking (`kiurComesInScene`, `AdventureScene.askOnShoulder`, the day kept with `askedInSceneOn` in `src/game/room/kiurDay.ts`), never while a script, a talk, a tug, a teaching or a wanderer's line is on there, nor in the screensaver's visit; leaving goes back to the scene.
- TODO(builder, R3): a teacher's own lesson's short form on the teacher's card once the studio (core_17 slice 3) writes them (rule 3, AC2's second half).
- TODO(architect, R3): the second visit in a scene (rule 1) is built on branch `claude/curriculum/builder/ft_1_46-scene-visit`, not merged; how to finish it is in `projects/builder/plans/curriculum-to-usable.md` (Where it stands).
- TODO(painter, R3): Kiur perched on the shoulder over the room, not a screen of his own; a landing and a leaving.
- TODO(architect, R3): `AX-3 provisional:` the first room visit of a day with due cards may feel like a wall before the piano; watch the first players and move the visit after the first piece played if it does.
