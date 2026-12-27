---
id: "ft_1_97"
title: "Help on every screen"
scope: "A \"?\" beside the gear, or F1, on every screen and in every mode: everything that can be pressed is lit, and a press on a thing says what it does; a card says what the screen is, what to do and how it ends; in the room it also starts the intro again"
effort: "done"
status: "done"
completeness: 100
depends_on: ["ft_1_08", "ft_1_31", "ft_1_90"]
---
# ft_1_97: Help on every screen

Index: [FEATURES.md](FEATURES.md). The first visit's own walk is the intro ([ft_1_31](ft_1_31-first-run-intro.md)); the piece maker's keys are [ft_1_33](ft_1_33-piece-maker-picture-help.md); a report of a fault is the beetle ([ft_1_16](ft_1_16-report-a-bug.md)).

A student who does not know what a screen wants of them stops playing. AX-0: the way back to playing is short, so the help says three things and points at the rest.

## Rules

1. **Two ways to it:** the "?" beside the gear, for whoever does not know a key, and F1. The "?" pulses on the first two visits to a screen until its help is opened (`pulseVisits`); with reduced motion it stands still. It is there on every framed screen with something to explain. A screen over another one (the circle of fifths, an ear session) has F1 alone, since its corner is taken by its own Close.
2. **Everything that can be pressed is lit**, the rest is dark, with the screen's name and "What does it do? Press it.". A press on a thing, by mouse, finger, piano or Enter, says what it does beside it, with an arrow at it; a press on another one tells of that one; a press beside them, or on the note's count, goes back to all. The right and the left arrow key, and < and > on the note, go from one to the next. The cross, Esc or F1 again closes. Nothing on the screen itself is pressed meanwhile.
3. **What a note says:** a line in the help's own words for each thing the screen is about; where the thing opens a screen of its own (an exercise, a stage of the map, a thing in the room) also what to do there and, for a round to play, how it ends, the same words as on that screen's card (`HELP_LEADS`). Things alike, such as the pieces of a page, are all lit and say the same. Every other button whose picture alone says too little is told by its tooltip, a setting by its name and its value; a title or a name says itself. A thing that is not on the screen now is left out. A sign on the staff that means the same in every mode is told in the same words everywhere (`HELP_SIGNS`): the keys that only start the count, a ring over a note missed. With the staff stands what the colours of the notes mean ([d384](../decisions/play.md#d384)), one text where the music waits and one where a clock runs (`HELP_COLOURS`, `helpColours()`); none where a staff has colours of its own (a young player's, the touch layer) or the player has them off.
4. **The card** ("What is this?"): What it is, What to do, How it ends, each with its picture (an eye, a play triangle, a tick) and one or two short sentences. A screen with nothing to light opens with it. It is the application's own voice in sharp text (d338), never a character's.
5. **Everything stands still** under the help, as under a bug report ([ft_1_16](ft_1_16-report-a-bug.md)): no key is judged, no clock runs, and the play goes on where it was; a rhythm bar that ran is asked again from its count.
6. **A mode has its own help:** practice that waits and practice in tempo, each layer of Learn, a check-up; a place, and an exchange, an evening with the band or the phrase book over it. What opens over the room has its own too: the stand's pictures of exercises, the student's card, Kiur's board and the postcards of who can be met. The room's own help shows what can be done there.
7. **From the piano:** the notes of [ft_1_90](ft_1_90-piano-navigation.md) stand on the "?", on every lit thing and on the help's own buttons.
8. **The intro again:** the room's help has a door that starts the whole intro from its first line, for whoever has had it too. Skipping it or finishing it changes nothing the player has.
9. **The piece maker** keeps its F1, the panel of the mouse and the keys; its "?" opens the help, with a door to that panel.
10. **No help** on a screen that asks one thing (a password, yes or no, where to go next), the intro, a report, the good-bye and the makers' own test pages. `src/game/help/screens.ts` lists every screen; a new one fails the type check until it is there.
11. `sign` 0 on Admin > System config takes the "?" away (group Input); F1 stays.

`AX-3 provisional:` the words, the number of pulses, the arrow.

- TODO(painter, R2): the arrow beside a lit thing, now a plain gold wedge (`HelpScene.drawArrow`).
- TODO(R2): the "?" does not pulse (nor More, ft_1_20): `PixelScene.pulseButton` fades the `PixelButton` itself, which has no `alpha`; fade what it draws (`objects`), then look at both on their first visits.

## Adding a screen

A topic is a row in `src/core/help/topics.ts`: the things it tells of, each found by its button's words, by `#staff` (the first line of music) or by the name of a picture; `null` where the screen tells in `helpAreas()`. Its words are in `src/core/text/help.ts` and `help.et.ts`, found by the topic's name; `help.test.ts` fails without them. The screen is entered in `screens.ts`; one with modes overrides `helpTopic()`.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The "?", F1, the lit screen and its notes, the card, the intro again (built) | medium |
| 2 | What a beginner meets: the players, the room, the piece book, practice, Learn, the results, the map and the places (built) | medium |
| 3 | The trainers, lessons, quests, songs, the band and the piece maker (built) | medium |
| 4 | The teacher's and the admin's pages (built) | small |

## Ideas

- IDEA: the help opens once by itself on a player's first visit to a screen, set by the teacher.
- IDEA: the words read aloud, for a student who does not read yet (the young player's songs above all).
- IDEA: a play sign on the note of an exercise: read what it is, then start it from there.
- IDEA: the auto-player shows a few notes of the mode instead of words (what a clean bar looks like).

## Acceptance criteria

- **ft_1_97.AC1** F1 and the "?" open the help of the screen on top in the player's language, and its card has the three texts; Esc, F1 and Close leave the screen as it was.
- **ft_1_97.AC2** Every screen has a topic or is on the list without; every topic has all its words in both languages, short enough for the card and the note.
- **ft_1_97.AC3** The help lights only things that are in sight; a press on one tells of it, on another of that one, beside them goes back to all; the note covers its thing only where no side has room for it, and then as little as it can.
- **ft_1_97.AC4** A play stands still under the help: a key pressed there is not judged, and the play goes on where it was.
- **ft_1_97.AC5** The room's help starts the intro again for a player who has had it.
- **ft_1_97.AC6** The help is opened, asked about a thing and closed from the piano's keys.
- **ft_1_97.AC7** In each mode of practice and Learn, and in an exchange over a place, the help is that mode's; so it is for the exercises, each told with what to do and how it ends, and for the map of the piece.
- **ft_1_97.AC8** `sign` 0 takes the "?" away and F1 still opens the help.
