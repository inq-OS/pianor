---
id: "ft_1_55"
title: "The teacher's helpers: small visitors who ask for a few bars"
scope: "The teacher sends her little helpers, who each ask the student for a few bars of a piece on the plan, in one hand or both, a number of clean plays, by a day; a helper is one more kind of step in the teacher's plan, comes to the student as a picture with no sentences, and goes home with a seal on the road when the plays are done; the teacher sends one in two taps from her screen or the phone page, from three proposals the game makes and never sends itself"
effort: "large"
status: "slices 1, 2, 3 and the seal of 4 built (the core; the phone page's helper card; the helper standing in the scenes of Keri and the practice on its bars; the teacher's Helper page with proposals, preview and Send; homework from the practised bars; a done helper's seal on the road); the duet is planned"
completeness: 80
depends_on: ["ft_1_37", "ft_1_26", "ft_Y_18", "ft_Y_21", "core_16"]
---
# ft_1_55: The teacher's helpers

Index: [FEATURES.md](FEATURES.md). The maintainer's idea: the teacher sends her little helpers, who ask for small plays of the pieces of the curriculum, as side quests beside the main road. The teacher's own layer stays as it is; helpers extend the wanderer of [ft_1_37](ft_1_37-teacher-runs-the-cast.md) and the plan of [core_16](core_16-curriculum-plans.md), and replace the IDEA(Later) in [ft_1_21](ft_1_21-challenges-with-characters.md). Where the parent is the teacher, the helpers are for music and the errands ([ft_Y_17](ft_Y_17-errands-from-home.md), [ft_Y_21](ft_Y_21-snippet-missions.md)) for chores and tempo ramps: one mechanism each, never sharing a carrier (AX-3 provisional).

AX-0: a helper asks for the few bars the student misses most, so the time goes where playing is weakest. AX-1: clean plays only count up; a slip never takes an earlier clean play away. AX-2: the student sees ticks to earn and a seal, no praise; no coins and no XP beyond the notes played.

## Rules

1. **The ask.** A helper asks for: the bars `from` to `to` of a piece on the plan (2 to 4 bars), a hand (both unless the teacher picks one), a number of clean plays, and a due day. It is stored as one more node kind of a plan, `helper` (`ref` the piece; `bars`, `hand`, `plays`), in the player's own plan, with an assignment for its opening and due day, so the due day, the reminder (`assignedReminder`) and its mark on the road come from what exists (core_16). Done is read from the helper's count, as a piece is read from its retained level. Pure, in `src/core/plans/`, tests first (slice 1).
2. **A clean play** is one play of all the bars with every note right at the first try, judged as a clean lap is (core_03 `cleanLap`, both hands or the picked one as in ft_Y_21). A play that is not clean takes nothing away and counts nothing (AX-1.1). The count is kept in the curriculum document (`helpers`, optional, d069.3) by the helper's id and survives leaving.
3. **Limits.** At most two helpers are open for a player; one arrives a day; a third waits on the teacher's page until one is done or gone home. AX-3 provisional.
4. **Out of time.** After its due day a helper goes home: it says nothing, keeps the count it had and its due day as a fact on the teacher's page (bars, plays made of plays asked). One tap on the teacher's page sends it again with a new due day and the count kept (nothing earned is taken away).
5. **How it arrives.** As a note left behind, not a character: in a scene of Keri the student opens (never the room, d354) a folded note lies on the first place, and a press says what was found ("someone has left a note on my window sill", "a note on my doorstep") and shows the ask in symbols (d312): the bars, the hand, and the ticks to earn. A press on Play it opens the practice on those bars as a section (core_03), in Wait mode, the same screen as a snippet (ft_Y_21 rule 4). AX-3 provisional: the found line is a sentence. TODO(painter, R3): the helper's figure.
6a. **Kiur speaks for her.** Until the final design is decided Kiur reminds and brings the student to the note: once a day in the room he says the teacher kindly asked him to check on the piece, and on each visit while the helper is open he says which scene the note lies in. No character comes into the room (d354). `AX-3 provisional:` the wording.
6. **Sending one** (Helper on her toolbar, a proposal, Send: three taps; a piece of her own choosing adds the bars): Helper on the teacher's screen and on the phone page's Lessons (ft_Y_18: a Helper button, a piece, two taps on the bars) opens a card; on the screen it is filled in with the bars marked on the staff; Send writes it. The game offers up to three proposals and never sends one itself (d286): the two to four bars in a row missed most in the most urgent piece of the plan (from the record of ft_1_51 and the practice log), and the hand if most of those misses are in one hand. A proposal opens straight on the preview of its bars on the staff, with Change for the numbers; Send within 600 ms of the preview showing is a double tap and does nothing (d293). The card previews the helper before it is kept.
6b. **From the practice screen** (AC17): while a section plays, Homework in the bubble (a note with a tick) opens a small card over the paused piece, filled in with the bars, the hand practised alone, the usual plays and the day; Send writes it as rule 6 does, Change opens the Helper page with these numbers and Back there returns to the bars. The teacher's password comes first, once in her 30 minutes (ft_1_26), so a student alone sends nothing. The card names the student, the bars by their printed numbers, and says when they are not just the bars marked: one bar takes its neighbour with it, of a longer section the first four with notes (`AX-3 provisional:`, not the four missed most). It says when these bars are homework already or two are open. It goes when her 30 minutes run out. With no bars marked the option stands dim and its tooltip says to mark them. The staff under the card shows the bars, and the card names what is sent (d286). Code: `HomeworkCardScene`, `teacher/sendHomework.ts`, `draftFromPractice`.
7. **Done.** After the last clean play the helper plays the bars once with the student (a short duet, the helper's part from the bars' other hand or the same notes), and a seal stands on that step of the road; a glowing seal when every one of the plays was right at the first try. No coins, no XP beyond the notes played. TODO(R3): the bars returning as a special question in an exchange of a concept character ([ft_1_52](ft_1_52-concept-character.md)).
8. **Replaying the student's last play to the teacher.** The judge's `NoteEvent` (key, velocity, time on the song clock, source) is enough to play a play back, but the game keeps only a play's statistics, never its events; slice 4 keeps the events of a helper's last play (in memory for the sitting, not saved) if the duet or a replay to the teacher is built. Checked in code, not tried.
9. `AX-3 provisional:` 2 to 4 bars; 2 open, 1 a day; the plays asked 1 to 10 (default 3); the due day 1 to 14 days after sending (default 7); the seal's glow; the proposals' sizes. The default plays and days are held against play as `helper.done` ([core_24](core_24-real-play.md)).

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Core: the `helper` node kind, the count of clean plays, the limits, going home and sending again, the proposals (pure, tests first): built in `src/core/plans/helper.ts` (`helper.test.ts`) | medium |
| 2 | The student's side: the helper in the scenes, its picture ask, the practice on its bars, the count written back: built in the scenes (`AdventureScene.helperFigure`, `helperToday`, `PracticeData.helper`, `tests/e2e/teachers-helpers.spec.ts`) | medium |
| 3 | Sending: the card on the teacher's screen and the phone page, the three proposals, the preview: the teacher's screen is built (`TeacherHelperScene`, `teacher/helperForm.ts`, from Helper on her toolbar: the proposals from the practice log, `missedPieces`); the phone page's Helper button and card are built (`src/home/lessons.ts`, ask kind `helper`); the phone's list of open and gone-home helpers, with Send again, is built (`helpers` in the week, ask kind `again`) | medium |
| 4 | Done: the duet, the seal on the road: the seal is built (`PlayerRoad.seals`, gold when it glows, silver else, on the road's ring); TODO(R2): the duet | simple |

## Acceptance criteria

All AX-3 provisional until tried.

- **ft_1_55.AC1** A helper with its piece, 2 to 4 bars inside the piece, a hand, plays asked (1 to 10) and a due day validates; bars outside the piece or too many are refused; an old plan reads unchanged.
- **ft_1_55.AC2** A clean play adds one to the count; a play that is not clean changes nothing; a count never goes down.
- **ft_1_55.AC3** At most two helpers are open for a player and one arrives a day; a third is held until a place is free.
- **ft_1_55.AC4** A helper past its due day is home with its fact (plays made of plays asked); sending it again gives a new due day and keeps the count, and is refused while an open helper asks for one of its bars with the same hand, from the laptop and the phone alike.
- **ft_1_55.AC5** The proposals are at most three: the two to four bars in a row missed most in the most urgent piece, with the hand when most misses are in one hand; bars an open helper already asks for are left out, and the open helpers stand listed over the proposals; none is sent by the game.
- **ft_1_55.AC6** A helper sent for a day is a note in an open scene of Keri, never the room (d354); a press opens the practice on its bars (end-to-end).
- **ft_1_55.AC11** While a helper is open Kiur says in the room that the teacher asked him to check on its piece, once a day, and each visit where the note lies (unit test).
- **ft_1_55.AC12** A helper that went home with plays left is listed on the teacher's Helper page; one press sends it again with a new due day and its plays kept , or says why not; the pieces to pick fill the right page beside the list (end-to-end).
- **ft_1_55.AC14** A press on a helper's step of the road opens the practice on its bars while it has plays left and its day has not passed; a done or gone-home one opens nothing (end-to-end).
- **ft_1_55.AC15** The phone page's Lessons lists the player's helpers (bars, ticks, open, arriving later, or gone home); one gone home has Send again, which the room applies as on the laptop (unit tests, end-to-end).
- **ft_1_55.AC16** The ask on a helper's note shows the bars to play on a small staff (the helper's hand only when one is named), under the found line, with the hand letter and the ticks to earn below; no bar numbers are written (end-to-end).
- **ft_1_55.AC13** On the phone page's Lessons, a Helper button picks a piece, two taps mark 2 to 4 bars, the hand, plays and days are set, the note is shown before Send, and the room sends it as a helper for the player; a full house, or bars an open helper already asks for with the same hand, refuses it with the reason (end-to-end, unit tests).
- **ft_1_55.AC17** While a section is practised, Homework in the bubble opens past the teacher's password a card with the student's name, the bars, the hand, the plays and the due day; Send sends the helper and the practice goes on at its bars, Change opens the Helper page with the numbers, and with these bars sent already or two helpers open the card says so and has no Send (unit tests, end-to-end).
- **ft_1_55.AC7** The ask shows pictures and numbers only (no sentence) while it asks; its bars are numbered as the staff prints them (a pick-up is 0), here, on the teacher's pages and on the phone (`printedSpan`).
- **ft_1_55.AC8** Helper on a row of the teacher's screen and of the phone page opens a filled-in card and Send writes the helper after a preview.
- **ft_1_55.AC9** The last clean play gives a seal on the road step, glowing only if every play was right at the first try, and no coins and no XP beyond the notes.
- **ft_1_55.AC10** [human] The maintainer tries a helper with a student and says whether the asks feel small and kind.

## Parts

- TODO(R2): slice 4, the duet. AX-3 provisional: the teacher's Helper page is opened from her toolbar, then a proposal or a piece, not from a button on each piece's row, so the piece page stays as it is. The picture ask, the card and the seal are controls and pictures: a sketch for the maintainer and an ergonomics review (d293) come before any is coded. The ask shows the bars on a small staff with the hand letter and ticks (AC16); TODO(painter, R3): the note's picture and the plate's look are plain. The road's symbol for a helper (`roadShapes.ts`) is a placeholder figure; a press on its step opens the practice on its bars while plays are left (AC14).
- TODO(painter, R3): the helper's figure on the template (the teacher's scarf and folder) and the seal.
- NEEDS-HUMAN: AC10, with a student.
