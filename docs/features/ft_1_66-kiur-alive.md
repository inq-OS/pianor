---
id: "ft_1_66"
title: "Kiur alive: the window and a bird that moves"
scope: "The room's bird is alive: while a character stands in a scene the student can walk to, the lighthouse window on the left wall is open with its curtains blowing and Kiur keeps to its sill; by day he lives about the room, busy with small things, flying between nine perches behind and before the furniture, and singing"
effort: "large"
status: "built: the window, his poses and small acts, flight between perches cut by the room's own depth, the made song and the day's schedule; the maintainer's eye and ear are open, and the painter's touch"
completeness: 90
depends_on: ["ft_1_18", "ft_1_37", "ft_1_25", "ft_1_40"]
---
# ft_1_66: Kiur alive

Release R2. Index: [FEATURES.md](FEATURES.md). Decision: [d371](../decisions/game.md#d371). Kiur is a tree pipit painted from one small model on the fine grid (d114): every pose is a few numbers, so a new pose is mostly parameters, not new drawing.

AX-0 and AX-2: this is game, not training. It brings the student back to the room and tells them without words that somebody can be met, so it stays small, never blocks play and never speaks over the keys.

## Rules

1. **A character is available** when somebody stands in a scene the student can walk to now: a character presence picks for today inside its hours (ft_1_25), a wanderer here today, sent by the teacher or come by itself (ft_1_37), or the teacher's helper lying in a scene (ft_1_55). `charactersAvailable` in `src/core/island/available.ts` reads `castToday`, which the room and the scenes both get from `castHere` (`src/game/visit/castHere.ts`). `AX-3 provisional:` all three count alike.
2. **The window.** The lighthouse window, the leftmost, not the sea window over the desk (the desk and its mug stand under that one). While one is available the lighthouse window on the left wall is open: its two sashes swung into the room and its curtains blown in, in two painted looks (calm and blown, `windowOpen` in `roomPicture.ts`) blended on the room's wind, so the curtains lean in with the gusts. With reduced motion the calm look stands. Otherwise the window is shut as painted.
3. **Kiur keeps to the open window's sill:** the student finds him there, or sees him fly there as it opens, and from anywhere else he flies back to it three times out of four (`KIUR_PACE.turnBack`), by night too. With the window shut he has no home by day and goes about the room.
4. **When the room reads it.** On every visit and again when the teacher arrives at her test time; a character leaving its hours while the room is open is picked up on the next visit. TODO(R2): pick it up at once.
5. TODO(painter, R2): the sashes show as two dark slim frames with no cross rail (nothing cuts the tower), the curtains' blown look is a plain shear, and the open window's night look has not been judged against a lit room. Kiur's poses in flight, preening and stretching are numbers of his model, not yet judged by a painter.
6. **What he does** (`src/core/room/kiurLife.ts`, pure, from a seed): one small act after another, each beginning as the one before ended, after the real tree pipit: quick looks with the head held still between them, a pumping tail as he lands, preening, stretching a wing and a leg, shaking himself, dozing, and on the rug walking (a pipit never hops) and pecking. The views only draw the act he is at (`kiurMotion.ts`). `AX-3 provisional:` all paces (`KIUR_PACE`), two or three flights a minute.
7. **Flight.** Off his perch with a crouch, bounding (a few beats, wings shut a moment), slower and with the tail spread as he comes in. Now and then from a high perch the pipit's song flight: up, then down on stiff wings, singing.
8. **Perches and depth.** Nine perches (`kiurPerches.ts`): the bed, the sill, the bedpost, the desk's chair, the piano, the note board, the chandelier, the pile of music and the rug. The painted room carries its own depth and its light (`depth`, `kiurTones`), so at each moment he is lit by where he is and cut off by whatever stands nearer than he does, with no layers kept by hand. A test holds every perch against the painting. He is not on the chair while the desk is at work or is the student's board, and never on the piano's stool, the middle of the piano's own press.
9. **Song** (`src/core/sound/kiurSong.ts`, made into sound by `birdSong`): the tree pipit's phrases (quick chips, a rattle, double notes) and its slow falling end, a little lower than the real bird, new each time; his bill opens on each note. He sings from the high perches, most at dawn and never by night, and gives a soft call at some landings. It is part of the place sounds (ft_1_40): the same step on the Sound page turns it down or off, a note on the piano stops it at once, and a tug, a lesson or leaving the room ends it. If the maintainer refuses the made song: a CC0 recording, never one with a non-commercial licence (`docs/knowledge/research-library.md`).
10. **His day.** By night with nobody to meet he sleeps on the bed; as night falls he flies there, and in the morning he wakes with a stretch. The window stays rule 1's alone, never opened by the hour, or it would no longer tell that somebody can be met.
11. **He never gets in the way.** While he speaks, is asked or tugs, while a board lies over the room, and while the pointer is on him, he comes down, turns to the student and stays. The press goes along with him wherever he is: sitting he takes it before what he sits on, in flight the room's things take theirs first, and a press begun on him counts though he flies on before the release. In the first-run intro he is asleep in his bed at once. The piece's map over the room shows the same bird going on (`kiurHere.ts`). With reduced motion he stands on the open window's sill or sleeps on the bed.
12. IDEA(Later): out through the open window and in again; a chirp as the student comes in.

## Acceptance criteria

- **ft_1_66.AC1** `charactersAvailable` is false before the cast is known and when nobody stands in a scene, and true for a character, a wanderer or the teacher's helper.
- **ft_1_66.AC2** With nobody in a scene the lighthouse window stays shut, and by night Kiur sleeps on the bed.
- **ft_1_66.AC3** The open window is two frames over the shut room, sashes first and curtains blown second, kept to the window's own place and travelling from the build to the game.
- **ft_1_66.AC4** With a character in a scene the room draws the open window, Kiur is found awake on its sill, and he is there more than on any other perch.
- **ft_1_66.AC5** [human] The maintainer judges the look of the sashes, the curtains and Kiur sitting, busy and in flight, by day and by night.
- **ft_1_66.AC6** Kiur does every small act, each running into the next with no jump in place or facing, in his own colours and in the light of where he is.
- **ft_1_66.AC7** He flies between all his perches, two or three times a minute, inside the room; every perch lies on what is painted there, and he is cut off by what stands nearer than he does and by nothing else.
- **ft_1_66.AC8** While the student has to do with him he comes down, turns to them and stays, and he can be pressed wherever he is.
- **ft_1_66.AC9** His song follows the tree pipit's, is never the same twice in a row, opens his bill on each note, starts once however many screens show him, stops at once at a note on the piano, and is silent when the place sounds are off.
- **ft_1_66.AC10** By night with nobody to meet he sleeps on the bed and does nothing else; by day he is awake about the room.
- **ft_1_66.AC11** The piece's map opened over the room shows him going on where he was.
- **ft_1_66.AC12** [human] The maintainer judges the song by ear.
