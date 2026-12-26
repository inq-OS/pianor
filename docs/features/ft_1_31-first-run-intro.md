---
id: "ft_1_31"
title: "First-run intro: Kiur's tour and the teacher's first lesson"
scope: "Every new player is shown the game once: Kiur shows the room and the practice screen one thing at a time under a spotlight (the rest darkened, an arrow, his line), then the teacher visits and walks the student through learn, practise and taking turns on the first four bars of Twinkle"
effort: "medium"
status: "built: the spotlight, the room's and the map's tour, the practice screen's tour, the teacher's lesson (learn bar by bar with Kiur's walk, practise, take turns) and the world flags, with unit and end-to-end tests; open: the maintainer's look and wording, the painter's arrow"
completeness: 80
depends_on: ["ft_1_27", "ft_1_21", "core_03"]
---
# ft_1_31: First-run intro: Kiur's tour and the teacher's first lesson

An intro and walkthrough introduces the gameplay and features, and every new profile sees it. Kiur introduces the game with overlays (the object of interest shown, the rest of the screen darkened), arrows and text on how every stage of the game is played. The final part is the teacher visiting and going through the stages of learning, practicing and taking turns on a very simple piece (a 4-bar Twinkle Twinkle). Index: [FEATURES.md](FEATURES.md).

AX-0: the intro ends with the student having read and played a piece three times and played it line by line in turns from the notes; it shows where everything is so the next visit is spent playing, not searching. AX-2.1: every line says what a thing does, none praises.

## Rules

- **Who gets it.** A new player, on the first visit to the room: `introDue` (`src/core/intro/intro.ts`) is true while the player's world has no `intro.done` flag and the player has played nothing, or began the intro (`intro.started`) and left half way, who then gets it again from the start. A player from before the intro who has played never gets it. Nothing new is saved: the two flags are strings in the world document's `flags` list, which already holds any flag (no save format change). A world that cannot be read never starts it. `?intro=1` plays it whatever was played, `?intro=0` never (the end-to-end tests, whose every page starts with a new player); the self-playing demo never.
- **The spotlight** (`IntroScene`, an overlay through `openOverlay`, d070; layout `src/core/layout/spotlight.ts`): the screen under it is paused and its keys muted; all of it is darkened in the room's dusk shade but the one thing shown, which is framed in gold with a bobbing arrow pointing at it; Kiur stands on the side away from it, his wing pointing its way, and says his line over the dark as the conversations do. A press, Space or Enter goes on; Esc skips.
- **The skip button**: on screen through the whole intro, "Jäta vahele". On every spotlight it stands in the first free corner (top right, else bottom right, top left, bottom left: never over the light, the arrow, Kiur or his line); over the teacher's talk and her questions in the room, top right; in the lesson's play, last in the strip ("Lõpeta", the cell's room). A press ends the intro where it is, kept as done, and the room is the player's again.
- **The stages** (content `content/intro/intro.json`, the order `afterRoom` and `afterPlay`):
  1. **Tour** (room): Kiur shows the piano, his shield, the stand, the door to the island and himself on the bed, then takes the student out.
  2. **Map** (the map of Keri; the same intro stage for the map as for the room, so no functionality stays obscure): Kiur shows the island, the first open place (where a character lives, what to do there, more places opening later) and the house, the way back. Esc there skips the rest of the intro.
  3. **Knock** (room): back home, someone knocks; the teacher stands in the doorway and says the lesson's three steps.
  4. **Learn** (room, then the practice screen): the teacher says how; the piano opens with the lesson's bars as a section (core_03: Wait mode at the written tempo, no XP, its bars kept in the practice log under the piece), only Listen and Start over in the strip. Before the first run Kiur shows the staff, the lit next note, Listen and the way back; then he walks the student through it bar by bar (the walk, below), to the learned moment.
  5. **Practise**: back in the room the teacher asks for `practisePasses` more laps (2); Kiur shows Start over. One play to learn and two to practise make three plays before she asks about it.
  6. **Taking turns** (room): the teacher explains, then asks questions from the lesson's bars over the room, by Kiur's rules (ft_1_21.AC14: first to two tokens, nothing kept, no XP).
  7. **End**: the teacher says every piece goes this way; Kiur points at the piano. `intro.done` is kept.
- **The walk** (rule 8; `src/core/intro/walk.ts`, lines in `intro.json` under `walk`): the student always knows which bar comes, how many there are and how many plays are left.
  - *Every bar.* Before a run with a new bar Kiur puts the light on that bar and says its number, how many bars there are and what to play; then he plays that bar alone, clicking its beats and counting them, 1 2 3 4, large over the staff, under a visitor's cursor; then it is the student's turn. Start over while he plays plays that bar again. A run of the same bars asked again starts at once; the first one after a wrong key says once what the red note is and that the same bars start again.
  - *The plays.* The lesson ends with whole plays of all its bars (three), and the practising has two more. Each is a circle under the prizes' place at the staff's right (`playTicks`), there from the first whole play on: the one played now is lit, one done is a white ✓ on green. Before each play Kiur's light is on them and he says how many are left.
  - *Heard.* A play that counts, and no other run, rings as many rising notes as plays are done, the last one the prize's sparkle (`playChime`).
- **Back and Esc.** Back on the practice screen returns to the room's stage that opened the play, said again; once the play is over, its last tick still showing, it goes on to the next stage. The lesson's play has no tools strip, and its mode, tempo and section keys do nothing, as at the check-up. Esc in the teacher's questions ends them as any end does and goes on to the end stage: they keep nothing, so they are not asked again (AX-3 provisional). Esc in a spotlight or a talk in the room skips the rest of the intro, kept as done. On the practice screen Esc in the spotlight skips only what Kiur says there, his own playing of the bar with it; the play goes on.
- **Without the lesson's piece** (a build that left it out; Twinkle is the intro's piece), the tour runs and ends with Kiur's last line; the teacher does not come.
- AX-3 provisional: the skip button's places and words ("Lõpeta" in the strip, where "Jäta vahele" does not fit), the lines, the order of the tour, the lesson (Twinkle bars 1 to 4, 2 practise laps), the walk's lines, circles and sounds, Esc skipping the whole intro in the room, and the arrow (own art) are first versions.

## Acceptance criteria

- **ft_1_31.AC1** A new player's first visit to the room starts the intro; a player who finished or skipped it, and one from before it who has played, do not get it; one who left it half way gets it again from the start; `?intro=0` and `?intro=1` turn it off and on.
- **ft_1_31.AC2** Kiur's tour of the room shows each object (piano, shield, stand, door, Kiur) under the spotlight: the rest of the screen darkened, the thing framed, an arrow pointing at it, Kiur and his line beside it and not over it.
- **ft_1_31.AC3** On the practice screen Kiur shows the staff, the next note, Listen and the way back before the first lap; the lesson plays in Wait mode with only Listen and Start over.
- **ft_1_31.AC4** The teacher walks the student through learn (bar by bar, AC8), practise (two plays) and taking turns on Twinkle's first four bars, in that order, each from the room; Back from a play says its stage again, or the next one once the play is over.
- **ft_1_31.AC5** Esc skips the intro in the room and keeps it as done; a skip button on screen through the whole intro (every spotlight, the teacher's talk, her questions, the lesson's play) ends it from anywhere, kept as done.
- **ft_1_31.AC6** Between the room's tour and the teacher's knock Kiur shows the map of Keri: a place the student can visit and the house, the way back.
- **ft_1_31.AC7** [human] The maintainer checks the look (darkness, frame, arrow, where Kiur stands), the wording in Estonian, and that a young student follows it on the laptop.
- **ft_1_31.AC8** The learn stage learns the lesson's bars bar by bar as any piece is learned ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)), kept only for the intro (the piece itself is not counted as learned or played), and ends at the learned moment: a key goes on to the room's practise stage, with no extra whole play ([d297](../decisions/game.md#d297)).

- **ft_1_31.AC9** In the lesson Kiur introduces every bar with its number and how many there are and plays it once with its beats heard and counted over the staff; the whole plays left are said, shown as circles that are ticked, and heard as they are done, in the learning and in the practising.

## TODO

- NEEDS-HUMAN: look at the intro on the laptop and check its Estonian wording, the lesson bar's label LÕPETA among it.
- TODO(painter, R2): the arrow (own art in `src/game/IntroScene.ts`) and the frame round the light in the kit's look, with a gold frame.
- AX-3 provisional: the lines, the tour order, the lesson length, what Esc does, where the skip button sits, whether the intro visits a scene, and that the replay (F1 in the room, ft_1_97 rule 8) is the whole intro.
