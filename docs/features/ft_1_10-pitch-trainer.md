---
id: "ft_1_10"
title: "Pitch trainer by ear"
scope: "No staff while listening: the game sounds one note or two, the student finds them on the keys; settings for the note length (1 to 3 s) and repeat; steps from three keys to intervals over three octaves, each reached by 5 + N stars of 100 points, 100/50/25/12/6/0 points by misses"
effort: "medium"
status: "in progress: built and merged; the visual check is open"
completeness: 90
depends_on: ["ft_0_07", "ft_0_17"]
---
# ft_1_10: Pitch trainer by ear

Release R2. The note-name trainer (ft_0_17) asks "which key is this note on the staff?"; this one asks "which key is this sound?". Its symbol is an ear. No staff is shown while the student listens (AX-0: hearing pitch is part of being a musician). Idea from LOOM's mechanics, never its names or music. Built on ft_0_17's seeded targets (`pickTarget`, `Random.derive`), `classifyWrongNote` and `PixelScene`.

## Rules

- **Question.** One note (single mode) or two different notes (two-note mode). Each note sounds for the **duration** (whole seconds, 1 to 3) through the game's piano (`GameAudio`); in two-note mode X sounds, then Y. The student plays the notes in order. Any key press that is not the next expected note is a **miss**. A question ends when its last note is found; then the next one comes, without an end to the session (no lives: the student leaves when they like).
- **Repeat.** With repeat on, the whole question sounds again when no key was pressed for twice its sounding time (the duration times its number of notes), counted from the end of the last sound or the last press. With repeat off it sounds once.
- **Points.** A question scores by its misses: 0 misses 100, 1 miss 50, 2 misses 25, 3 misses 12, 4 misses 6, 5 or more 0. A two-note question is one question: its misses are added up.
- **Stars and steps.** The step after step N is reached by **5 + N stars**; one star is **100 points**. Points never go down (AX-1.1); a question's points fill the current star, the rest flows into the next star and on into the next step's. The step reached, the stars and the points of the current star all come from **one number, the total ear points** (step 1 takes 600 points, step 2 takes 700, ...), up to the table's last row. The points are no level: the student's ear has one level, the Ear skill's ([ft_1_79](ft_1_79-six-skills.md)), raised by XP.
- **The steps** are content, `content/trainer/ear-levels.json` with `schemaVersion: 1`: each row is a mode (single or two) and the keys questions are drawn from. Points beyond the last row stay on it. Provisional table (AX-3, change it as data after playtests):

| Level | Mode | Keys |
|---|---|---|
| 1 | single | C4 E4 G4 |
| 2 | single | C4 to G4, white keys |
| 3 | single | C4 to C5, white keys |
| 4 | two | C4 E4 G4 |
| 5 | two | C4 to G4, white keys |
| 6 | two | C4 to C5, white keys |
| 7 | single | C4 to C5, all keys |
| 8 | two | C4 to C5, all keys |
| 9 and on | two | C3 to C6, all keys |

- **Steps.** Questions come from the step reached, or from the **step** the student chose: any row, up or down (levels never lock anything, AC13).

## Acceptance criteria

- **ft_1_10.AC1** The screen shows the steps' symbol, the step reached and a bar of the points towards the next one (5 + N stars of 100 points; full on the last), and no staff or note name while a question is open. A room entry with the ear icon opens it (art through the `use-free-art-packs` skill; text through `write-ui-text`). The entry is the ear picture in the stand's panel (ft_1_08.AC11). As little text as possible: the bar replaces any "Stars: n of N" line.
- **ft_1_10.AC2** A question is one note or two different notes from the level's keys, seeded (the same seed gives the same questions) and never the same as the previous question when the keys allow another; each note sounds for the duration setting; in two-note mode the notes must be played in order.
- **ft_1_10.AC3** Every wrong key press is a miss and dims one of the round's stars (AC10). The only mark is a wrong octave's, the awaited letter and 8 with the way it was off, on a paper chip twice the font's size ("C✓ 8▲", `missMark`, `markChipBitmap`, d312; the first time a player sees the 8 a tip under it names it, `markTipFor`), when `classifyWrongNote` says so (an axiom call), until the next press; no other hint, no higher or lower, no "almost" (no hints: the ear decides, AX-1, AX-2.1).
- **ft_1_10.AC4** Points per question are 100, 50, 25, 12, 6, 0 for 0, 1, 2, 3, 4, 5 or more misses. They are not written on the screen: the round's stars say it (5 lit = 100 points, 0 lit = 0) and the step's bar moves (stars and text must not say the same thing twice).
- **ft_1_10.AC5** The step reached, the stars and the current star's points are derived from the total ear points (`earStepReached`): step N takes 5 + N stars of 100 points; leftover points carry over; nothing is ever taken away. A new step is the one bigger moment (AX-2.1): the steps' symbol and its number between two gold stars is written on the top card beside the round's stars, clear of the staff, for two seconds (the next question takes it away sooner), once, and the number is gold until the next question (not by colour alone).
- **ft_1_10.AC6** Duration (whole seconds 1 to 3, one button on the toolbar, an hourglass with the number of seconds, that cycles 1, 2, 3) and repeat (on/off, a loop picture, lit when on) are on the trainer's toolbar with the play-again ear; with repeat on, the question sounds again after twice its sounding time without a key press. The repeat time is computed in `src/core` from an injected clock, not from frames.
- **ft_1_10.AC7** Once a question's notes are found, the answer is shown: the note(s) on the staff (`noteChart`) with the note name (`NoteNaming` B or H) on each note, until the next question starts. AX-0: the sound is tied to its name and to reading.
- **ft_1_10.AC8** The rules are pure TypeScript in `src/core/trainer/` with unit tests for the points table, the level and star derivation, seeded questions, misses in two-note mode and the repeat time; an end-to-end test plays questions with the virtual keyboard.

- **ft_1_10.AC9** The profile saves `earPoints` (a whole number that only grows, like `trainerXp`, d021) and the two settings (defaults: 1 second, repeat on); migration v16 to v17 sets 0 and the defaults; fixtures as `docs/testing.md` asks. Ear points are not added to the main XP.

- **ft_1_10.AC10** A row of **5 stars** stands in the middle of the screen above the staff, all lit when a question starts; each miss dims one, never below 0 (5 or more misses: 0 lit, and 0 points). After the round it stays as the round's result, with no result text. A dimmed star is the plain unlit star, never a cross. A two-note question shows two slots under the stars, outlined in ink like the stars, that fill gold, with no name, as each note is found.
- **ft_1_10.AC11** After a round, **any key** goes on to the next question: a piano key (the EZ-220, the on-screen keys, the computer keyboard's note keys) or any other computer key except Esc (leave), Tab and the modifier keys, or a click or touch on the screen outside a button (there is no Next button). The key that goes on is never an answer: the next question sounds half a second later, and keys pressed before it sounds are ignored (not a miss). The answer stays at least half a second, so a double press cannot skip it (AC7). The rule is `earKeyAction` in `src/core/trainer/earTrainer.ts`.
- **ft_1_10.AC12** The answer's staff stands still: every answer of a level is drawn on the same staff at the same size and place, with room for any of the row's keys in the clef its first note brings. `earAnswerLayout` in `src/core/trainer/staffFrame.ts`.
- **ft_1_10.AC13** A step button on the toolbar (stairs with the step's number, as the note trainer's; the note length beside it is an hourglass with "1 s") opens every row of the ear levels table as a number to pick, the row in use lit and the step reached marked with a small gold pip; each one's tooltip says one note or two. Any row can be chosen, up or down, at any time, and a new question starts from it, also while the ear drill runs: a step or a session chosen ends the drill (ft_1_51 rule 5). Each visit starts on the step reached; choosing that one follows the points again. Points count the same on every step. The rule is `earStepOf` and `chooseEarStep` in `src/core/trainer/earTrainer.ts`.
- **ft_1_10.AC14** A question found with no wrong key pays the player as a right answer of its note or interval, which holds 10 XP (ft_0_10.AC11): 1, 2 and 4 in all at the first three in a row, all of it when it is known; one found after wrong keys is worth 1 XP halved for each (a half, a quarter, ...) and pays what that adds to what it has paid, through the trainer XP's buffer (ft_0_10.AC8), and starts that question's run again; XP earned stays (d343). The ear points of AC4 are unchanged. Leaving shows the session's summary (ft_0_10.AC7).

- **ft_1_10.AC15** A pen button on the toolbar opens the **session box** over the trainer: a small keyboard C3 to C6 to tick the notes (the piano's own keys tick them too; the last note cannot be unticked), under it the **intervals** of the note touched last, as two rows, 12 down and 12 up with `1` for the note alone, each lit when it is trained from that note (`earSession.ts`). Start saves the session in the profile (`settings.earSession`, optional, d069.3: no version bump) and plays it for the visit; Steps goes back to the step rows; Esc changes nothing. A note with intervals asks only those (list `1` to ask the note alone too); a note with none is asked alone. Choosing a step leaves the session.
- **ft_1_10.AC16** **Growth.** With it on, the set starts with the first two notes ticked and one more joins after N questions found with no wrong key (N from 1 to 50, a stepper, default 5), counted for the whole visit; `n/m` on the top card says how many of the notes are in. With it off every ticked note is in from the start. The rule is `activeCount`.
- **ft_1_10.AC17** **Interval quiz.** With the quiz on, a found interval (two notes) asks its number, 2 to 8 by size (a third is 3 whether major or minor; the tritone takes 4 or 5), answered by the keys 2 to 8 (the digit row and the pad) or by pressing the number shown in the row under the stars. An answer key never goes on to the next question, before or after the answer; any other key (a piano key too) skips the quiz and goes on, with no penalty and nothing kept. A right first answer pays 25 ear points on top (`QUIZ_POINTS`); a wrong one pays nothing and takes nothing, and the right number lights. The computer keyboard's note keys that are digits do not count as notes while the quiz is open. Rules: `earKeyAction`, `quizRight`, `intervalNumber`.
- **ft_1_10.AC18** With the quiz off, a session can **show the interval** (its short name and way, `+M3`) with the answer.
- **ft_1_10.AC19** **Numbers.** A button on the toolbar opens the ear numbers: each note, each interval over every first note, and for the interval chosen how it went from each first note, with asks, share missed and the median time, and the quiz's share missed, over the last 7 or 30 days or all (`earStats.ts`, read from the practice record, items `ear:`, `eari:60:up4` and `eaq:up4`; the drill's kind stays `ear`).
- **ft_1_10.AC20** **Given first note.** In a session an interval's first note is given by default: it sounds, its name stands by the slots, and it counts as found, so only the second note is to find (relative pitch, AX-0: finding both asks for absolute pitch). A toggle in the box turns it off.
- **ft_1_10.AC21** The questions of a step and of a session come by need, as the note trainer's do (ft_0_17.AC15): a missed note or interval comes back once three others were asked, an interval from any first note, and those often missed or slow come more often (`src/core/trainer/askByNeed.test.ts`).

## AX-3 provisional choices

- AX-3 provisional: what a step changes; chose a content table of mode and keys, because it is one data file and later steps mean more keys and two notes (AX-1).
- AX-3 provisional: repeat on by default (AX-1 would say off); chose on because AX-0 decides: a student who missed the sound guesses blind and learns nothing, while each repeat is one more time hearing the target. Duration default 1 second, the harder one (AX-1).
- AX-3 provisional: a two-note question is one question for points, so it pays like a single note for twice the work (AX-1).
- AX-3 provisional: the answer is shown after the question (AC7), no staff is shown while listening.
- AX-3 provisional: how long the answer stays at least before a key goes on, and the pause before the next question sounds (AC11); chose half a second each, the shortest that stops a double press from skipping the answer and lets the continuing key's own sound fade before the question (AX-0).
- Ear points only lead from step to step; the player's XP comes from what each note or interval holds (AC14, d343). A question with a wrong key pays 1 XP halved for each wrong key (the maintainer's rule, d356); it still earns ear points as AC4 says.
- AX-3 provisional: a step easier than the earned row pays the same points (the simplest; AX-1 might pay less for an easier row), and the chosen step is kept for the visit only, not saved, so each visit starts on the earned, harder row (AX-1).
- AX-3 provisional: the new step's card shows for two seconds, long enough to read; it stands off the staff, so the answer stays readable (AC5).
- AX-3 provisional: the question sounds with the game's sampled piano; the EZ-220's own voice and other timbres are later.
- AX-3 provisional: whether the round's stars show while the question is open; chose yes, dimming at each miss, because with no hint text a miss must still be seen at once (AX-2.1, objective feedback) and each miss dims one star, as it happens.

- AX-3 provisional: "correct guesses" for growth means found with no wrong key (objective, AX-2.1); N defaults to 5 (AX-1); the quiz names the size by number only, so a major and a minor third are one answer (the student has no theory yet); the quiz bonus is 25 points; growth counts over the visit and a session is not kept between visits (its settings are).
- IDEA(Later): the quiz naming the quality too (major, minor, perfect); preset sessions for a teacher to hand out; the session box limited to a teacher's switch for a young player; a session's growth kept between visits.

## Not in scope (later, see the brainstorm)

Chords (X + Y + ... sounded together), LOOM-style tunes to repeat, singing into a microphone, wrong-note detective in a known piece.

**Human:** whether a young student hears the laptop speakers' notes well; whether the level table is too slow or fast (playtest).

## TODO

Work tags ([how-we-work.md](../how-we-work.md)); the closed issue in brackets keeps the earlier discussion.

- TODO(painter, R2): the session box: ticked keys and chosen intervals are lit by outline and gold only (the toggles carry a tick); a number-only interval look for young players, bigger chips and steppers, and an icon for the box button apart from the ear-with-arrow one (ergonomics review).
- `AX-3 provisional:` the choices of the step (same points on an easier step, kept for the visit only) and the level card's two seconds.
- NEEDS-HUMAN: the visual check of the room and the trainer screen on the laptop (the screenshot baselines need making again after the room change), and a native speaker's check of the Estonian strings.
