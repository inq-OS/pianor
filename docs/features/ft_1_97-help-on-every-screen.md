---
id: "ft_1_97"
title: "Help on every screen"
scope: "A \"?\" beside the gear, or F1, on every screen and in every mode: a card says what it is, what to do and how it ends, then the screen itself with one thing after another lit and named; in the room the card also starts the intro again"
effort: "medium"
status: "built: the card and the tour on every screen a player, a teacher or an admin can open, in both languages, and the intro again. Left: help that opens once by itself, words read aloud, short films of a play"
completeness: 85
depends_on: ["ft_1_08", "ft_1_31", "ft_1_90"]
---
# ft_1_97: Help on every screen

Index: [FEATURES.md](FEATURES.md). The first visit's own walk is the intro ([ft_1_31](ft_1_31-first-run-intro.md)); the piece maker's keys are [ft_1_33](ft_1_33-piece-maker-picture-help.md); a report of a fault is the beetle ([ft_1_16](ft_1_16-report-a-bug.md)).

A student who does not know what a screen wants of them stops playing. AX-0: the way back to playing is short, so the help says three things and points at the rest.

## Rules

1. **Two ways to it:** the "?" beside the gear, for whoever does not know a key, and F1. The "?" pulses on the first two visits to a screen until its help is opened (`pulseVisits`); with reduced motion it stands still. It is there on every framed screen with something to explain. A screen over another one (the circle of fifths, an ear session) has F1 alone, since its corner is taken by its own Close.
2. **First a card:** What it is, What to do, How it ends, each with its picture (an eye, a play triangle, a tick) and one or two short sentences. It is the application's own voice in sharp text (d338), never a character's.
3. **Then the screen itself** (Show me): the screen dimmed but for one thing, an arrow and a few words beside it, the count of things. A press anywhere, Enter, Space or the right arrow key goes on, the left one back; the cross, Esc or F1 again closes. The things are those on the screen now: one that is not there is left out, and with none there is only the card.
4. **Everything stands still** under the help, as under a bug report ([ft_1_16](ft_1_16-report-a-bug.md)): no key is judged, no clock runs, and the play goes on where it was.
5. **A mode has its own help:** practice that waits and practice in tempo, each layer of Learn, a check-up; a place, and an exchange played over it.
6. **From the piano:** the notes of [ft_1_90](ft_1_90-piano-navigation.md) stand on the "?" and on the help's own buttons.
7. **The intro again:** the room's card has a door that starts the whole intro from its first line, for whoever has had it too. Skipping it or finishing it changes nothing the player has.
8. **The piece maker** keeps its F1, the panel of the mouse and the keys; its "?" opens the card, and the card has a door to that panel.
9. **No help** on a screen that asks one thing (a password, yes or no, where to go next), the intro, a report, the good-bye and the makers' own test pages. `src/game/help/screens.ts` lists every screen; a new one fails the type check until it is there.
10. `sign` 0 on Admin > System config takes the "?" away (group Input); F1 stays.

`AX-3 provisional:` the words, the number of pulses, the arrow. `TODO(painter): the arrow beside a lit thing, now a plain gold wedge.`

## Adding a screen

A topic is a row in `src/core/help/topics.ts`: the things it points at, each found by its button's words, by `#staff` (the first line of music) or by the name of a picture; `null` where the screen tells in `helpAreas()`. Its words are in `src/core/text/help.ts` and `help.et.ts`, found by the topic's name; `help.test.ts` fails without them. The screen is entered in `screens.ts`; one with modes overrides `helpTopic()`.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | The "?", F1, the card, the tour, the intro again (built) | medium |
| 2 | What a beginner meets: the players, the room, the piece book, practice, Learn, the results, the map and the places (built) | medium |
| 3 | The trainers, lessons, quests, songs, the band and the piece maker (built) | medium |
| 4 | The teacher's and the admin's pages (built) | small |
| 5 | `IDEA:` the card opens once by itself on a player's first visit to a screen, set by the teacher | small |
| 6 | `IDEA:` the words read aloud, for a student who does not read yet (the young player's songs above all) | medium |
| 7 | `IDEA:` the auto-player shows a few notes of the mode instead of words (what a clean bar looks like) | medium |

## Acceptance criteria

- **ft_1_97.AC1** F1 and the "?" open the card of the screen on top, with its three texts in the player's language; Esc, F1 and Close leave the screen as it was.
- **ft_1_97.AC2** Every screen has a topic or is on the list without; every topic has all its words in both languages, short enough for the card and the note.
- **ft_1_97.AC3** The tour lights only things that are in sight, one after another, and neither the note nor its arrow covers a thing smaller than the screen.
- **ft_1_97.AC4** A play stands still under the help: a key pressed there is not judged, and the play goes on where it was.
- **ft_1_97.AC5** The room's card starts the intro again for a player who has had it.
- **ft_1_97.AC6** The help is opened, walked through and closed from the piano's keys.
- **ft_1_97.AC7** In each mode of practice and Learn, and in an exchange over a place, the help is that mode's.
- **ft_1_97.AC8** `sign` 0 takes the "?" away and F1 still opens the help.
