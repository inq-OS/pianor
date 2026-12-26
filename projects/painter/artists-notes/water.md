# Water: the sea

**Model:** the open sea is **the knoll's, the same in every scene** (art-direction rule 27): one dark line under the horizon, then water that grows lighter toward the viewer, with level strokes. No scene has a broad dark far band. What lies round a thing in the water (the pale swirls, the dark reflections) follows the Phatt dock in the 1991 game (mi2-bg-2-028), with the docks as our model. Code: the kit, `src/game/ui/pixel/keri/kit/water.ts`; the sea's swing and twinkle in `src/game/ui/pixel/paint/motion.ts`, the sea's five tones per hour in `keriPalette.ts` (`KERI_HOURS`, "from the dark line under the horizon to the pale shallows").

## Types

The sea is the knoll's; the rest is lifted from the docks. All are `picked`, with the rule in each type's `model` ([kit.md](kit.md)). The sea and the rings are fills on a ground of their own, `SeaGround` (the rings with what `stands` in the water); a reflection is placed by the foot of the leg it lies under and paints only where the brush's `under` says bare water. The bands slide and the whitecaps come and go on the brush's `beat` (where the loop stands).

| Type | What it is for | The look | State |
|---|---|---|---|
| `water/sea` (a fill) | the open sea from the horizon to the shore | one dark line under the horizon, a body that grows lighter over 50 rows, pale shallows, level strokes that lengthen toward the viewer. Variants `bay`, `drift-left` | in the kit, `picked` |
| `water/rings` (a fill) | the water round a post, a rock, a hull | pale bands that curl round the thing and trail off with the drift, sliding outward in the loop. Variants `posts`, `drift-left` | in the kit, `picked` |
| `water/reflection` | under a post or a leg | near-black broken blobs wider than the leg, water between them. Variants `leg`, `thick`, `thin` | in the kit, `picked` |
| `water/surf` | where the sea meets shingle or rock | a ragged near-white band, hard on the land side, broken into dots on the sea side | not in the pick; the docks' foam line stays until compared |

Custom: none.

## Recipe

The sea after the knoll (1 to 3), what lies round things in it after mi2-bg-2-028:

1. **One dark line.** The row under the horizon is the run's darkest tone; the sky over it is at its palest. There is no gradient between them.
2. **Lighter toward the viewer.** From about a fifth of the run just under that line to seven tenths 50 rows down, then even; palest in the shallows and on the light's road.
3. **Level strokes.** Two places lighter than their water, short and close under the horizon, longer and further apart toward the viewer, each with a darker line under it near the viewer.
4. **Pale bands that curl.** In the shallows, bands of the two lightest tones, two to four pixels thick, swing round each post and rock and trail away in long S curves, each further from the last. They are bands of flat colour, not dashes and not foam.
5. **Dark reflections.** Straight under a post or the deck's edge lie broken near-black blobs, wider than the post, with water showing between them.
6. **Grain is the sea's own.** A third of the pixels may be lone grain; the tones of the body are scattered, never in a pattern, and no paint grain is laid over the sea.
7. **It moves.** Every look of the motion kit must keep these: the strokes rock, the curling bands slide along their own curves. A ring that jumps between looks is the fault to avoid.
8. **At night** two or three blues, almost flat; the curling bands are the palest thing near the shore and a lamp's light lies on the water as short upright streaks ([light-and-heat.md](light-and-heat.md)).

## Atlas

- `find --tags dock` (mi2-bg-2-028, mi2-bg-0-023): the model by day, and a dock at night with a nearly flat navy sea and one pale band at the shore.
- `find --tags sea,outdoor` (mi2-bg-1-081, mi2-bg-0-024): an open sea in broad dark wave bands with pale crests, and a bright sea of level dashes with white foam at a hull. On the sheet for comparison; not the pick.
- `find --tags booty,hut` and `find --tags cottage` (mi2-bg-1-051, mi2-bg-2-038): the two rooms the paths follow show the same sea: deep blue far off, white streaks near the shore.
- Pattern book: [vocabulary/water.md](../vocabulary/water.md) (swatches sea-1 to sea-7).

## Keri

- The sea is in every outdoor view. `find --tags water,keri` lists the photographs; `about docks` gives the jetty's.
- KERI-TODO: how the real water looks round the north jetty's posts (clear over stones, weed, ice in winter) is for the maintainer to say if it should show; the pick is the 1991 look.

## Where each picture stands

| Picture | The sea |
|---|---|
| Docks | the shared sea; **the model** for the water round things: pale bands curling round the walk's legs and the rocks at all four hours, dark reflections under every leg. Seen beside the room: our bands are thinner and more of them, spread over the whole bay, where the room has a few broad ones near the jetty |
| Knoll | **the model** of the shared sea, with white glints under the light |
| Crossroads | the shared sea; almost none shows |
| Hut (both views), plaza, lantern | the shared sea |
| Room's windows | the shared sea's tones (`seaBody`), drawn small |
| Map | its own sea, drawn as a chart: not this recipe |

## Open

- IDEA(painter): surf as its own type once two scenes paint a shore the same way.
