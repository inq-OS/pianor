# The template character: how it is made and what is set

ft_1_24 (d142, d144). Code: `src/game/ui/pixel/actors/`. Sheet: `npm run art:render -- figures [day|dawn|dusk|night]` (written to `test-logs/art/figures-<hour>.png`); `figures poses` and `figures parts` show everyone near. Any change is checked part by part with the `draw-people` skill. The passes shown for review are, `painter/characters/` (sketch 1, pass 1 with its art review, pass 2).

## Direction

- Sketch 1 (three proportions in the docks): proportion A; characters imitate MI2 as closely as possible and aim higher than the 70% scene dial.
- Pass 1 (fine grid): the figures were more detailed than MI2's (the finer grid) and sat at about 70% on the dial; go further toward MI2.
- Pass 2 (MI2's grid): accepted and locked.

## What the 1991 people taught (studied on the atlas, matched, never traced)

- No line round a figure; the shaded edge is simply the deepest tone of its material.
- Strong, saturated bands: five tones per material, cool in the shade and warm in the light.
- Big boots, a wide stance, the near foot forward; coats show their lining at the hem.
- One pixel for an eye, one for the mouth, on the 320-wide grid; the face is set by hand, never cast from shapes.
- People are lit like the picture they stand in: dark at night, warm at dusk.

## How it is made

1. `figureModel.ts`: a puppet in fine pixels, y up, feet at 0. Each layer adds shapes (capsule, ellipse, polygon) with a z order and a material; arms and legs are two-bone limbs. `castFigure` samples the shapes on g x g blocks (g = 2), shades each block from its normal against a light from the upper front, adds the contact shadows, then sets the face. A ghost fades at its feet.
2. `ramps.ts`: `ramp(mid)` makes the five tones from a mid tone; skins are set by hand (a made ramp turns skin red); `ghostly` makes a ghost's sea-green.
3. `features.ts`: `FEATURE_SET` (every option of every key), `lookFromFeatures`, `generateFeatures(seed)` for walkers and visitors (never a ghost, a held thing or a pocket), the six sample people.
4. `states.ts`: idle 3 fps, talk 6, listen 2, play 4 (only with a sax; anyone else idles), walk 8.
5. `figure.ts`: `figureFrames(features, state, { scale, hour })` doubles the cast to fine pixels and lights it by the hour; `templateActorNumbers` gives the `ActorDef` numbers. The frame is 72 x 104 fine pixels at size 1 and grows with the size.

## Proportions (measured on the 1991 game's people, shares of the height)

- About 4.4 heads tall, hair included. The chin lies on the collar: no neck shows.
- From the side: the shoulders fall from the neck, about a fifth of the height wide under the chin and at most 0.31 at the elbow. One arm shows, hanging over the middle of the body with the hand at the thigh; of the far arm only the hand peeps out in front. Ours had a broad yoke with an arm at each end, which made the shoulders too wide.
- The face is flat, and the nose small: one or two pixels past the face and as many high, right under the eye. The noses first drawn here stood out three to five pixels and drooped, one of them hooked: a caricature, and not the game's. There is no hooked nose to choose, and there must not be one.
- A boot's top is folded into a broad, square cuff over a narrow ankle (`bootTop`), with a long pointed foot. A near person's hands show their fingers.
- From the front: 0.35 wide under the collar, 0.42 at the elbows; the arms hang close, hands beside the hips.

## A new layer or option

Add the option to `FEATURE_SET`, draw it in the layer's builder in `figureModel.ts` (a few shapes, never a bitmap), look at the sheet at every hour, and let `figure.test.ts` check that it draws and changes the picture. A named character's own thing (the teacher's folder and metronome) is an option like any other.

## The student: the student (d154)

The players look like a young student. Their proportions are those of the boy at the end of the 1991 game (screens 4-046 to 4-049).

- `age: child` swaps in `BODY_CHILD` and a child's face. Measured on that boy, in the 1991 game's pixels: 44 tall beside a father of 55, the head 12 of them and 11 wide, the trunk 11 to 12 wide from the side with the arm over it, the belt 19 over the floor, the eye a little above the middle of the head, hair thick to the brow and down to the nape, no colour on the cheek. A head a third of the height on a thin, short trunk, the face low in it, reads as a doll beside him. A snub nose stays: the grown-ups' make a child look like a little old man.
- A child in the foreground reads best at a place's size 1.3 to 1.4; beside a grown-up at the same depth, size 1.
- Grey or ash hair on a child under a beanie reads as an old woman: keep children's hair in the browns and reds.
- Art review 1: a dark hair ramp's two shade tones are near black (`ramp` collapses them), which made a black slab on the back of a child's big head; a child's shaded hair is now `childHairShade`, and its skin never takes the deepest tone (it read as stubble). Grown-ups keep both as locked.
- The student's outfit: a striped shirt, like a seaman's, and a red hat. Drawn as navy stripes on off-white (`sail`) and a red stocking cap with its tip flopped back, kept clear of known characters (no red-and-white stripes, no bobble, no brimmed red cap: that read as a famous plumber in the first try).
- Stripes are thick, as on the 1991 game's fisherman (screen 2-026): two or three bands on the whole shirt, the coloured 6 to 8 of its pixels and the white 4 to 5, each flat in two tones, running across a sleeve and not level with the body's. Ours are 6 and 4 fine pixels on a trunk of 21 (`STRIPES`), white last over the belt, so a blue shirt does not run into blue trousers. One-pixel stripes were turned down.
- What a player may choose (d154): the hat's shape (`hats.ts`: each hat is a crown, a brim and its own mark, drawn per side) and the stripes' colour. Every student is light-skinned (`skin: fair`), so skin is no choice; hair (short, long, curly, plaits; dark, brown, red, blond) is chosen too. No red cap with a peak, and no bobble hat with orange stripes (another known figure). They choose on a page of the open book (`LookScene`, ft_1_07.AC18), whose small pictures are the figure itself: `studentArt.ts` shows the hat or the shirt alone (`FigurePart`) and the head with its shoulders. Hair alone, with no neck under it, read as a beard.
- The other two sample children (`SAMPLE_CHILDREN`) are outfits only.

## The other views: away, toward the viewer, seated, and the small one on the map

One person, one `Look`: every view takes the same features, ramps, grid and hour as the side view.

- **Near the viewer** (a size over 1, so far only the fisherman in the hut; `nearFigure.ts`): the five-tone shading of life size, sampled finer, reads as a model of cylinders. The 1991 game's near people (screen 2-026) have no line round them; a coat is two tones and a shirt one, skin and trousers three or four, and the shade is drawn as folds with hard edges: tongues down a coat, slanting across a bent elbow. So ours: one light tone, folds in the next one down, a third only under a belt, an arm or a beard. Folds are counted from the limb's own joint, so they go with him and do not crawl. What is set by hand (eye, mouth, fish) keeps its life-size blocks. Tried and dropped: a broken ink line, which the 1991 game does not give people.
- **Away and toward** (`figureFacing.ts`, `figureFrames(..., { facing })`): built symmetric about one column of blocks. From the 1991 people: arms held off the sides, a wide stance with the feet turned out, big boots, the coat open on its lining in front and plain with a half belt behind. A step reads by the near boot lying lower and lighter and the far one higher and in shade; the body drops one block at each contact, in step with the side walk's six frames. A rod is carried on the shoulder.
- **Seated** (`seats.ts`, `{ seat: 'log' | 'ledge' }`): seen from the side in idle, talk and listen. On a log the anchor is the ground, on a ledge the ledge itself, with the legs over it; `water` says how far below it the fishing line's float lies. `held: fish` is a herring on a stick, for the knoll's fire; it is drawn from the side only, from the front and behind the hands are empty. The whole body is seen from the side, and the picture must have room for the legs: sitting at a floor's far edge they would hang behind it, and a back from behind under a head in profile read as a head turned round, so the hut's rock got an outcrop to sit on sideways. On a ledge a rod is held up in both hands and ends just over the cap, since what is said stands over the frame's top.
- **The map walker** (`mapWalker.ts`): a speck of 2 x 4 blocks (4 x 8 fine pixels), the size of the hero on the first game's island map, so nobody covers a house or a path: one row each for hat, face, coat and legs, two steps, three views; a child is a row shorter, a brimmed hat reaches a block out each side. Taller figures on the map were turned down.
- The walk's step grows and shrinks with the place's size, so a far figure does not stride.
- **A bald head's fringe** hangs to the collar from behind, as broad as the head and cut ragged, and down the nape from the side; from the front only the tufts by the ears show: a bare neck under it reads as a face with a visor, hair that narrows as a beard, two lit locks as eyes.
- What is too thin to shade (a line) is `flat`; what is small and must be known (the fish) is set by hand, or the shaded edge eats it.

## Still to do

- **Behind the picture** (`beyond` on a place): drawn under all that stands before the sky, as the one in the hut seen from the sea.
- TODO(R3): put the figure on a ledge in a scene (ft_1_24); the views away and toward and the seat on a log are in use (ft_1_24.AC10, AC11).
- `ActorDef.template` in the core contract (the 10x dev, d142).
- From the student's art review 1, for when figures stand in scenes for real: the red ramp's light tone is salmon and reads as a pink stripe on a red sweater; a lamp beside a figure should warm it at dusk and night (the bonfire does: `firelight.ts`); the template lights from the upper front, so at dusk a figure can be lit from the side away from the sun.
- More held things as characters need them (a rake, a fishing net), each when its character is built.
