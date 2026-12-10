---
id: "ft_1_57"
title: "Auto-play for power users"
scope: "A power user lets the game press the keys for them wherever it waits for keys, as a player of ability grade 1 (a first week's beginner) to 5 (clean and steady), so gameplay, results, XP and levels can be tried without playing; the same player model serves the demo and the simulated students"
effort: "medium"
status: "slices 1 to 3 built: the player model (five grades with ranges, the dice, tuning, comfortable speed, slips, misreadings, early releases) and its validation over every bundled piece, the headless runner, the auto-player on the merged keyboard, the hand and grade picker on the practice screen for a power user, Tempo mode, looped sections, the panel with the dice and tuning, and the sweep over the pieces and their A to B sections in Wait and Tempo mode; the auto-player on every screen that waits for keys and the auto mark on results; Esc stops it; the sweep checks XP; the sweep plays the note and chord trainers; not built: the sweep over the shape and ear trainers, looped laps and levels"
completeness: 97
depends_on: ["ft_Y_20", "ft_Y_09"]
---
# ft_1_57: Auto-play for power users

Index: [FEATURES.md](FEATURES.md). Asked by the maintainer: a power user ([ft_Y_20](ft_Y_20-power-users.md)) tests gameplay without playing; the game plays for them with the accuracy, steadiness and skill of a chosen grade of player.

AX-0: it is a tool for the adult who tunes the game; a student never sees or reaches it. AX-3 provisional: the five grades' numbers are a first guess (`src/core/autoplay/grades.ts`). TODO(R2): fit them to the problem notes of real play (ft_1_51) once there is a month of it.

## Rules

1. **The player model** (`src/core/autoplay`, pure): a grade sets the share of steps right first time (accuracy), the share of those wrong twice and the mix of wrong keys by the judge's kinds (neighbour key, wrong octave, wrong letter), the spread of timing (steadiness), the share of the written tempo kept, how often and how long the player stops to think, how rolled a chord is (skill) and the loudness. `planMove` turns one awaited step into timed key presses; every wrong key is really wrong and on the EZ-220, and the right keys always follow.
2. **The keys go in like any keyboard's:** the auto-player (`src/io/autoplay/AutoPlay.ts`) is one more keyboard on the merged input, with source `autoplay` (a machine: a key pressed again at once is meant). The judge, results, XP, levels and problem notes see ordinary key events. The practice log marks each bar the auto-player played (`auto: true`, and a whole play folded from such bars; an optional field, no save bump), and the score screen shows its hand under the stars after a session it played in.
3. **What the game awaits** is told by every screen that waits for keys (`context.awaited`): the keys of the step, its id (a repeated note is a new step) and, where the screen knows it, the written time from the step before. The microphone's ear (ft_Y_25) hears the same. Every screen builds the step one way (`awaitedStep`). Built: practice and learning (`PlaySession`), first sight, the trainers, lessons, Kiur asks, and the tug, the exchange and a character's teaching over a Keri scene or the room, and tests. The circle of fifths gets no auto-player (the maintainer's call).
4. **A power user's alone:** a grade is refused for any other player, and it stops when another player comes in. A key a person presses on any keyboard stops it at once (their hands took over).
4a. **A move that did not land is tried again:** when the move's last key is down and the same step (same id) is still awaited `RETRY_AFTER_MS` later (a chord let go too early, a chord tone misread as another), the player plays the step again, as a person would; never on a running clock (Tempo), where the game moves on by itself. Found by the chord trainer sweep, where grades 1 and 2 stalled.
5. **The control** (slice 2, the maintainer's pick): a hand button in the centre of the top bar, in its empty space, on screens that take keys, power user only. Pressed, a panel drops under it: grades 1 to 5 and the dice in a row, a minus and plus for each tunable number with the number between them (the step in the button's tooltip), the drawn player's seed (pressed: that player again, tuning undone), a reset to the grade's numbers, and the play key, the biggest target. It opens on the player last started (grade 3 at first) and closes when play starts, so it covers the staff only while choosing. While playing the hand is lit with the digit, a red stop sits beside it, and a gold line runs under the top bar; the hand, the stop, Esc and any piano key stop it. Esc while it plays only stops it; the next Esc does what it always does (Back).
6a. **A looped section** (A to B, the maintainer's ask): each lap is a new run, so its steps are new to the player, a one-step section too; it plays lap after lap in Wait and Tempo mode (end-to-end).
6. **Speed.** In Wait mode the player waits each step's written time at the piece's tempo (and the screen's tempo setting) times the grade's share of it. In Tempo mode the clock sets the speed: the player presses each step at the transport's time, off by the grade's spread, as the demo director does. Each grade has a comfortable speed (notes a second); above it, accuracy and steadiness fall the further it is pushed.
7. **Presets with ranges, tuning and a dice** (the maintainer's ask): a grade is a range for each tunable number (`gradeRange`: from halfway to the grade below to halfway to the grade above, so ranges meet and never overlap); the dice draws a player inside it (`rollPlayer`, seeded, the seed kept on the player to play them again); tuning sets a number by hand inside what the model allows (`tunePlayer`). One press of a minus or plus moves a number one step (`TUNE_STEP`, `stepPlayer`). Built in the model, the auto-player and the panel (rule 5).
8. **More ways to go wrong:** two keys at once (a finger slips onto the next key, pressed with the right one), a note misread on the staff a step or a third away (the white key one or two letters off), a key let go early (a third of its time); each is a number of the grade, not loose randomness. Built. Not built: the clef confused.
9. **The sweep** (slice 6, the maintainer's ask): one command plays many runs (say 1000) of every piece and trainer with players drawn from every grade, headless on the core (judge, scoring, XP, levels), and reports the places where players of every grade, the clean one included, stall, crash or score oddly: a place where even grade 5 goes wrong points at a bug in the rules, not the player. Built: `sweep` in `src/core/autoplay/sweep.ts` and `tools/analysis/autoplay-sweep-cli.ts` over the pieces and, with `--sections`, every one- and two-bar A to B section as practice slices it (`sectionsOf`), in Wait and Tempo mode: stalls, crashes, stray keys, the clean grade's faults, a step every grade mostly fails, grade 1 outscoring grade 3 on a piece, a grade not scoring above the one below over all, and the player XP of a first pass (`runXp`, ft_0_10's `playXp` at the pass's grade): a pass graded above 0 that earns none, or XP that does not rise with the grade over all. Each piece, mode, grade and run draws its own seed. Its first runs (75,000 plays of whole pieces, 66,000 of sections) found nothing. With `--trainers` it plays note trainer rounds on every step's range and chord trainer rounds on every step's chords (`sweepTrainers` over `playScreen`, the auto-player on any screen that says what it awaits): a stall, the clean grade losing a life, or accuracy not rising with the grade. TODO(R2): the shape and ear trainers, a section looped lap after lap, and the levels (ranks and concept levels) in the sweep.
10. **One model for the demo and the simulated students** (slice 5): the demo's scenarios (ft_Y_09) and the simulated students of the difficulty programme (phase 4) take a grade instead of their own mistake settings. Built for the demo: a scenario's player may be `{ "style": "grade", "grade": 1-5 }`, replaying the headless runner's moves (`playPiece`) through the virtual piano (`grade-2-wait`); the clean and messy players stay for the scenarios that script exact mistakes. Planned: the simulated students.

## Validating the player model

The model is shared test infrastructure (the maintainer's call): the exchange's simulated players, the difficulty programme's simulated students, XP and level balance checks, the tester runs every musical change gets, the sweep and the demo all build on it. A fault in it would pass into every one of them, so it is checked three ways before anything leans on it:

1. **Invariants** over many seeded runs: grade 5 clears every bundled piece in Wait and Tempo mode with no wrong note; the same seed gives the same run, key for key; the measured share right, timing spread and pace match each grade's numbers within a set tolerance; every wrong key is wrong for the judge and on the keyboard; no key stays down.
2. **Known answers:** hand-written key logs with the judge's expected verdicts, kept beside the model's tests, so the model and the judge cannot hide each other's faults (a model that plays wrong keys the judge calls right fails here, and so does the reverse).
3. **Calibration** (later): the grades' numbers fitted to real practice, from the problem notes (ft_1_51) and the timing lab's logs (ft_Y_27). TODO(R2).

The model stays in `src/core/autoplay` behind its one `index.ts`; other parts use only that door.

## Acceptance criteria

- **ft_1_57.AC1** Each grade plays as accurate, as steady and as fast as its numbers say, lower grades worse on each; grade 5 plays every step right on its written time; every wrong key is wrong for the judge and on the keyboard.
- **ft_1_57.AC2** Played through the judge, grade 5 completes a piece with no wrong note and grade 1 completes it with wrong notes the judge gives a reason.
- **ft_1_57.AC3** A key a person presses stops the auto-player at once and no key stays down; a player who is not a power user cannot start it.
- **ft_1_57.AC4** A power user reaches the button from the menu on a practice screen, picks a grade and the piece is played to its results, XP counted. [end-to-end, slice 2]
- **ft_1_57.AC5** Every screen that waits for keys tells what it awaits, and the auto-player plays it to its end. [slice 3] Built: practice and learning, first sight, the note names, chord from its name, scales and chords, and ear trainers (the hand right of a trainer's hearts; in the ear trainer it answers once the question has sounded, then goes on to the next), lessons (it lets Kiur's show play out, then goes on), Kiur asks, and the tug (Tempo levels on the tug's clock), the exchange and a character's teaching (the hand in the top centre of the Keri scenes and the room), and tests. Not the circle of fifths (the maintainer's call).
- **ft_1_57.AC7** The dice draws a player inside the grade's ranges; the same seed gives the same player. [slice 2]
- **ft_1_57.AC8** The sweep finds a planted fault in the rules (a step that never completes) at the same place for every grade, and reports none on today's pieces where none is. [slice 6]
- **ft_1_57.AC9** The invariants of the validation section hold over every bundled piece in Wait and Tempo mode, and the known-answer logs give the judge's expected verdicts. [slice 2]
- **ft_1_57.AC10** The auto-player plays a looped A to B section lap after lap, key for key, in Wait and Tempo mode, a one-step section too.
- **ft_1_57.AC13** A demo scenario with a grade player plays a piece through the virtual piano to the results, as the runner would. [end-to-end, slice 5]
- **ft_1_57.AC12** Esc while the auto-player plays stops it and the screen stays; the next Esc leaves as always. [end-to-end]
- **ft_1_57.AC11** The panel sets up a player (a grade, the dice, a step up or down on any number, the seed, the reset) and play starts exactly that player; the panel opens again on the player last started.
- **ft_1_57.AC6** The maintainer tries grades 1, 3 and 5 on a piece and a trainer and finds them like the players they stand for. [human]

## Plan

The first target is plain piece practice (the maintainer's call); other screens come after.

1. Built: the model, the keyboard, the awaited keys from practice, learning and the note trainer.
2. Built: the practice screen's hand and picker, Tempo mode on the clock, the comfortable speed, the headless runner (`playPiece`), the validation's invariants and known answers.
3a. Built: the auto mark on the practice log's bars and on the score screen (rule 2).
3. Built: ranges, the dice and tuning in the model, more ways to go wrong (rules 7, 8), looped sections, the panel with the dice and tuning (rule 5).
4. Built: the sweep (rule 9) over the pieces and their sections, XP, and the note and chord trainers. Later: the shape and ear trainers, looped laps and levels.
5. The other screens tell what they await (AC5): the trainers, first sight, lessons, Kiur asks, the tug, the exchange, teaching and tests built (the circle of fifths needs none).
6. The demo's scenarios and the simulated students use the grades.
