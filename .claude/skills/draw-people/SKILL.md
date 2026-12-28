---
name: draw-people
description: Use in pianor whenever a person is drawn, changed, posed, seated or put into a scene (a new character, a feature such as a hat or a nose, a new pose or seat, a near or far size), and before any picture with people is shown to the maintainer, to check the figure part by part and joint by joint against the people of the 1991 game instead of by one look at the whole.
---

# Draw people

One look at a whole figure misses what is wrong with it: shoulders too broad, a nose that is a caricature, a head turned round on its body have each been shown to the maintainer that way. So a figure is judged **pose first, then joint by joint, then part by part**, each with a verdict, and the whole again last. How people are built and measured: [projects/painter/notes/characters.md](../../../projects/painter/notes/characters.md); code in `src/game/ui/pixel/actors/`.

## 1. Make the sheets

```
npm run art:render -- figures poses       # everyone near, in every pose and seat, a row each
npm run art:render -- figures parts       # everyone cut into head, shoulders and arms, hands, hips and legs, feet
python3 -I .claude/skills/draw-people/mi2_people.py --ours test-logs/art/figures-parts-day.png   # the 1991 game's people cut the same way, ours under them
python3 -I .claude/skills/draw-people/mi2_people.py --whole --out private/painter/people/whole.png
```

The 1991 screens are local (`private/painter/references/`, never in git; `study-a-picture` says how they are gathered). A new pose or seat gets a row in `POSES` (`tools/art/figureSheet.ts`), a new kind of person a sample in `features.ts`, so that the next check covers it. A named character is checked with its own features at the size and in the pose its scene uses.

Zoom into one row at a time (crop, 3x or more, single pixels visible). Never judge a part from the whole sheet.

## 2. The pose: can a body do this?

Ask it of every pose, before any detail:

1. **One view for the whole body.** Head, chest, hips and knees are seen from the same side. A head may turn a little against the chest, never a profile on a back: the beard, collar and open coat front lie on the side the nose points to.
2. **Weight.** The seat is on something, the feet or the thighs reach it, nothing sinks through a floor or hovers. A skirt, a coat's tail and a held thing end at the floor.
3. **Every limb has somewhere to be.** For each hidden hand or shin ask where it is and what hides it: a leg cut off by the stone it lies on is *in* the stone. Legs hang only where the picture shows open air or water below them. If the place has no room for the pose, change the place (a rock to sit on), not the leg.
4. **Reach.** Elbows and knees bend the way they can; both arms are as long as each other; a hand rests on a thing, not beside or under it.
5. **What the person is doing** can be told from the black outline alone. If it can't, change the pose, not the detail.

## 3. The joints: what lies over what

Follow each limb from the body to its end and say what it crosses: neck into collar, shoulder to elbow to hand, hip to knee to foot.

- The near arm lies over the body, the far arm behind it and behind the near arm. No hand lies on the other arm unless it holds it.
- A held thing goes **through** the fist: fingers over it, palm behind. With two hands both are on it.
- No gap shows skin where there should be hair, beard or cloth (between beard and hair, cap and brow, cuff and hand).
- A dark tone over a whole limb reads as a glove or another garment: shade is a fold or an edge.

## 4. The parts, one at a time

Go down the list with ours under the 1991 game's. Write **fine** or **fix: what** for each, for each person; do not skip one because it was fine last time.

| Part | As the 1991 game has it | What has gone wrong |
|---|---|---|
| Head | about 4.4 heads tall in all; the chin lies on the collar | too small a head, a neck like a post |
| Eye, brow, mouth | one block each, set by hand | a brow drawn on a hat's brim, a mouth hanging off the face |
| Nose | one or two pixels past the face, as high, right under the eye | long, drooping or hooked: see section 5 |
| Ear, hair, beard | hair and beard meet; hair falls to the collar | bare neck showing between them, read as an ear at the chin |
| Headwear | sits down on the hair, brow or hair showing under it | floats, or cuts the eye |
| Shoulders | fall from the neck, broadest at the elbow (0.31 of the height from the side) | a broad yoke with an arm at each end |
| Arms | from the side one arm, over the middle of the body | two arms hung on the outline |
| Hands | at the thigh when they hang; fingers show when near | a ball, a hand under the thigh |
| Belt, coat, hem | the coat open on its lining in front, plain behind | buttons and a slit that read as a face or a hole |
| Legs | near one lighter, far one in shade, a gap between them | one block of trousers |
| Feet | broad folded boot top, narrow ankle, long foot | boots that touch, a foot with no toe |

Then look at the whole once more, small, at the size the game shows it.

## 5. Never a caricature of a people

No feature may read as a mocking picture of any people: no big, drooping or hooked nose, no exaggerated lips, no eyes as slits, no skin tone tied to a silly or bad role. Quirk comes from clothes, posture, hair and what a person carries. If a face could be read so by anyone, it is a fix, whatever the 1991 game did.

## 6. In the scene

A place seen in several pictures is one spot in metres in `tools/art/sharedSpots.ts` (d382; `paint-a-scene` section 2c): each picture's `x`, `y` and size are that spot seen by its view, never set by eye. Ask in every view what of the person still shows, a cap over a rim too: one half hidden is a place with `beyond`, which the picture's front layer covers.

Put the person into the picture at the place's size, by day, idle and talking (`content/scenes/*.json`, `scale`, `facing`, `seat`), and check: the right height for the row they stand on, the seat on the real edge, no post or line of the picture running into the head or a held rod, the words clear of the corner buttons. Look at it in the running game at least once.

## 7. Fix, guard, show

1. Fix in the shared model, not in one character, unless only that one wears it. Render the sheets again and repeat sections 2 to 4 **on everybody**: a fix of one often breaks another. Go on until a whole pass finds nothing. After five tries at the same part, stop and show what you have.
2. A fault a rule can catch becomes a test (`figure.test.ts`, `figureViews.test.ts`), seen failing on the old drawing. There now: all of the body faces one way in every seat, both hands on the rod before the sleeves, nothing through the floor, boots apart, small noses, no slit in a waistcoat's back.
3. Show the maintainer the person in the scene and, for a change to the shared model, the parts sheet; name in one line each fault found and fixed. The sheet with the 1991 people on it is for them only, never in git.
4. A fault the maintainer finds is one this list missed: add it to the table or the questions above in the same change.
