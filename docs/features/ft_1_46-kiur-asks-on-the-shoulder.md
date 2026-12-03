---
id: "ft_1_46"
title: "Kiur asks on the shoulder: due recall cards answered on the keys"
scope: "When recall cards are due, Kiur lands on the student's shoulder in the room or a scene and asks a few, each answered on the keys from a symbol, the staff or the ear; a miss plays the lesson's short form and asks the card once more; one press sends him off and nothing is lost"
effort: "medium"
status: "planned: designed in the curriculum programme; nothing built"
completeness: 0
depends_on: ["core_15", "core_17", "ft_1_27"]
---
# ft_1_46: Kiur asks on the shoulder

Stage 2 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). Kiur already flies to the shoulder to offer the piano when a deadline slips (ft_1_27.AC4); here he brings due recall cards (core_15).

AX-0: every card is answered on the keys. AX-1: a miss brings more repetitions, never a loss. AX-2: a count and a mark per card, no praise (d312); AX-4: Kiur asks as a master who already knows, never quizzes for show.

## Rules

1. **When.** `AX-3 provisional:` once in the room on the first visit of a day with due cards, and at most once more in a scene, never during a tug, a teaching, a check-up or a test; at most three cards a visit, from core_15's queue.
2. **The ask.** Kiur lands on the shoulder; the card's symbol (a note name, an interval sign, a chord symbol), a short staff or an ear icon shows by him; the student answers on the keys. A right first try is a mark and the next card; the count shows as dots.
3. **A miss** plays the lesson's short form (core_17 rule 6) in place, then asks the same card once more; the card's rating stays the miss (core_15).
4. **Leaving** is one press (or Esc) at any point; unanswered cards stay due; nothing is lost.
5. **XP:** a right answer earns the theory XP of ft_0_17; a miss earns the short form's notes played (AX-1.1).

## Acceptance criteria

- **ft_1_46.AC1** With due cards, Kiur comes to the shoulder on the day's first room visit and asks at most three, answered on the keys.
- **ft_1_46.AC2** A missed card plays the lesson's short form and asks the card once more, and keeps the miss as its rating.
- **ft_1_46.AC3** One press sends Kiur off at any point and the unanswered cards stay due.
- **ft_1_46.AC4** He never comes during a tug, a teaching, a check-up or a test.

## TODO

- TODO(builder, R3): after core_15 slice 1; previews and the ergonomics review first (d293).
