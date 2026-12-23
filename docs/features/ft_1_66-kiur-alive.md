---
id: "ft_1_66"
title: "Kiur alive: the window and a bird that moves"
scope: "The room's bird comes alive in steps: while a character stands in a scene the student can walk to, the lighthouse window on the left wall is open with its curtains blowing and Kiur awake on its sill (built); then more poses and small activities, flight, flights between a few perches, and bird song (shelved, designed here)"
effort: "large"
status: "slice 1 built: the pure rule for a character being available, the room reading it, the open window with the curtains in two looks that follow the room's wind, Kiur on the sill; the maintainer's look is open; the rest is shelved"
completeness: 20
depends_on: ["ft_1_18", "ft_1_37", "ft_1_25", "ft_1_40"]
---
# ft_1_66: Kiur alive

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d371](../decisions/game.md#d371). Kiur is a tree pipit painted from one small model on the fine grid (d114): every pose is a few numbers, so a new pose is mostly parameters, not new drawing.

AX-0 and AX-2: this is game, not training. It brings the student back to the room and tells them without words that somebody can be met, so it stays small, never blocks play and never speaks over the keys.

## Rules (slice 1, built)

1. **A character is available** when somebody stands in a scene the student can walk to now: a character presence picks for today inside its hours (ft_1_25), a wanderer here today, sent by the teacher or come by itself (ft_1_37), or the teacher's helper lying in a scene (ft_1_55). `charactersAvailable` in `src/core/island/available.ts` reads `castToday`, which the room and the scenes both get from `castHere` (`src/game/visit/castHere.ts`). `AX-3 provisional:` all three count alike.
2. **The window.** The lighthouse window, the leftmost, not the sea window over the desk (the desk and its mug stand under that one). While one is available the lighthouse window on the left wall is open: its two sashes swung into the room and its curtains blown in, in two painted looks (calm and blown, `windowOpen` in `roomPicture.ts`) blended on the room's wind, so the curtains lean in with the gusts. With reduced motion the calm look stands. Otherwise the window is shut as painted.
3. **Kiur** sits awake on the open window's sill, toward the viewer so the tower stays in view, looking back at the student, and not asleep on the bed; he is pressed there as he is on the bed, and his lines are said over his head there. No sleeping letters, no breathing.
4. **When the room reads it.** On every visit and again when the teacher arrives at her test time; a character leaving its hours while the room is open is picked up on the next visit. TODO(R2): pick it up at once.
5. TODO(painter, R2): the sashes show as two dark slim frames with no cross rail (nothing cuts the tower), the curtains' blown look is a plain shear, Kiur on the sill has no breathing or head turn and no second look under the pointer, and the open window's night look has not been judged against a lit room.

## Shelved: the bird that moves (designed, not built)

Estimates are in threads; the weekly budget is a guess. Order: song first (cheap, and it can be turned down), then poses, then perches, then free flight.

6. IDEA(Later): **More poses and activities** (about 1 PR): preening a wing, a head tilt, a hop, a stretch. Needs a few additions to the model (the bill reaching a folded wing, the head turned right back). The risk is a pose that stops reading as the same bird.
7. IDEA(Later): **Flight** (1 to 2 PRs): one level flight to the right exists (three wing frames). Missing: flying left (mirrored), takeoff, landing and turning, and five or six wing frames so it does not stutter.
8. IDEA(Later): **Flights between perches** (1 to 2 PRs, the hard part): while awake and not on the sill Kiur moves between a handful of hand-set perches (bed, piano top, sill, lamp, chair back) by hops and short flights, never free flight. The room is one painted picture with cut-out objects, so passing behind or before an object needs depth layers; the perches and routes are data. He lands and keeps still while he speaks or asks, never moves over a tug, a talk or an errand, and with `?motion=still` he stands on his perch.
9. IDEA(Later): **Bird song** (about 1 PR): a short generated chirp first, sent to the maintainer to hear, since generated fire crackle was refused twice and generated wind and gulls passed; if it fails, a CC0 recording (never a source with a non-commercial licence). It sounds on landing and from the sill, never while a note is played (as the room's music), on the Sound page's setting, quiet by default.
10. IDEA(Later): A day schedule: asleep by night, the window open by day whatever the cast; and a hover look of Kiur on the sill.

## Acceptance criteria

- **ft_1_66.AC1** `charactersAvailable` is false before the cast is known and when nobody stands in a scene, and true for a character, a wanderer or the teacher's helper.
- **ft_1_66.AC2** With nobody in a scene the lighthouse window stays shut and Kiur sleeps on the bed.
- **ft_1_66.AC3** The open window is two frames over the shut room, sashes first and curtains blown second, kept to the window's own place and travelling from the build to the game.
- **ft_1_66.AC4** With a character in a scene the room draws the open window and Kiur on its sill, and not his sleeping second look.
- **ft_1_66.AC5** [human] The maintainer judges the look of the sashes, the curtains and Kiur on the sill in the room, by day and by night.
