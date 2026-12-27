# Clouds

**Model:** the docks (the maintainer's pick, for every painted scene). Code: `src/game/ui/pixel/keri/kit/clouds.ts` `paintClouds`, shapes in `kit/cloudShapes.ts`.

## Types

| Shape | What it is for |
|---|---|
| `heap`, `stack`, `bank` | the fat ones at the back: a tall heap, a small low one, a long low one |
| `comet`, `hook`, `claw` | the long ones in front: a great roll with a forked tail, a crest that turns back, a short crest |
| `ribbon`, `swell` | long level ones without a head at their end |
| `lens`, `pair`, `streak` | far off and low over the sea, `far: 1` |

`grown(shape, size, seed, flat)` makes a shape a scene's own. A scene keeps its sky as a list of `SkyCloud` (shape, left and top, how far off), back to front.

## Recipe

1. Two or three fat ones, then two to four long ones before them, then four to six flat ones in the last 20 rows over the sea.
2. No shape twice near its twin, each its own seed; no tail that just touches a roof, a spire or another cloud.
3. The colours are the hour's whole cloud run (`fine.cloud`), so dawn, dusk and night follow by themselves.
4. The rules a new shape keeps to are at the top of `clouds.ts` and in art-direction rule 13. Fill its outline in black and look: never one tail with one round end.
5. `npm run art:check -- <picture> day` measures the sky.

## Atlas

Words: `clouds`, `sky`. Bill Tiller, who painted the 1997 skies, on them: "wavy curly-Q's", big fat clouds behind long thin ones, no two shapes that only just touch ([his talk](https://scummbar.com/resources/articles/BillTillerInterview/tillerconferance.html)).

## Where each picture stands

| Picture | |
|---|---|
| Docks, docks hut (both views), knoll, crossroads, plaza, lighthouse's foot (both sides), map, the room's windows | follow it |
| The main menu's lantern | `TODO(painter, R2)`: still the old brush (`curlCloud.ts`); it changes with that picture's new view, and the old brush goes then, all but `roll`, which curls the stone fairy's hair |

Ours on purpose: all clouds lead with the wind (the 1997 skies mix directions), and the sky behind them is our deeper blue.
