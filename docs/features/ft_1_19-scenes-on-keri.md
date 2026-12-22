---
id: "ft_1_19"
title: "Scenes on Keri"
scope: "Places on Keri island, each drawn as one painted picture and opened from the map of Keri, where the student meets the characters"
effort: "large"
status: "three scenes built (knoll, docks, crossroads; the harbour, terrace and plaza are shelved, `shelf/README.md`); live motion, one wind, flocks and glowing motes built (AC11, AC12; not yet seen on the target laptop); the maintainer's look, students' try-out and the next places open"
completeness: 64
depends_on: ["ft_1_18"]
---
# ft_1_19: Scenes on Keri

The student opens the map of Keri and goes to a place; each place is one painted picture. Decisions: [d112](../decisions/game.md#d112), [d113](../decisions/game.md#d113). Index: [FEATURES.md](FEATURES.md). Notes on the map and each scene: [docs/keri/map.md](../keri/map.md), [scene-room.md](../keri/scene-room.md), [scene-knoll.md](../keri/scene-knoll.md), [scene-docks.md](../keri/scene-docks.md), [scene-crossroads.md](../keri/scene-crossroads.md).

## Rules

1. A scene is open to every player once it is built; levels open and lock nothing ([d113](../decisions/game.md#d113)). A scene marked `closed` in `content/world/keri.json` stays closed to every player but a power user ([ft_Y_20](ft_Y_20-power-users.md); `openScenes`) until the maintainer opens it: a scene opens only once the maintainer confirms it. Open now: the knoll and the crossroads (the road fork).
2. A character challenges the student in its scene ([d129](../decisions/game.md#d129), [ft_1_21](ft_1_21-challenges-with-characters.md)); the challenge is drawn over the picture. A character is met only after enough practice and not every day, and pressing it opens a conversation first ([d132](../decisions/game.md#d132), [ft_1_22](ft_1_22-conversations-and-phrase-book.md)).
3. AX-0: a scene is the way to a piece, never a place to stay: one press starts a character's game, and nothing in a scene must be solved before the student may play. AX-2: a scene gives nothing of its own; a close-up's job (ft_1_38, d302) is playing, and the island's lasting change shows only what was played. AX-3: what is not yet decided is built simply and marked provisional.
4. The room's screensaver visits the open scenes ([ft_1_17](ft_1_17-a-walk.md)).
5. A power user ([ft_Y_20](ft_Y_20-power-users.md), [d317](../decisions/game.md#d317)) has every scene open, a closed one included (`openScenes` in `src/core/world/openScenes.ts`, `fullAccess` in `src/game/fullAccess.ts`); the map, the scenes and the island visit read it.
6. Scenes built, each one pixel-art picture per sky hour made at build time, in Keri's shared palette (`keri/keriPalette.ts`, d111):
   - **Knoll**: `knollPicture.ts`, `src/core/layout/knoll.ts`; how it is made: [scene-knoll.md](../keri/scene-knoll.md). Clouds are one stroke each, no two alike (`keri/curlCloud.ts`, d111). The right side is open to the sea. A gust runs through the grass, stems and sea in eight looks (faster in more wind), clouds drift behind the stems, smoke is one thin thread bent east (`paint/motion.ts`, `paint/smoke.ts`, `windMotion.ts`). The ground stands still (`GROUND_MOVES`; sky and sea move); sea looks and lights dissolve one into the next (`fadeWeights`); clouds glide on screen pixels. No wind-dependent white caps yet.
   - **Docks** (closed): the jetty on the north shore behind the warden's house; `docksPicture.ts`, `src/core/layout/docks.ts`, `content/scenes/docks.json` on `src/game/adventure/AdventureScene.ts`; notes [scene-docks.md](../keri/scene-docks.md).
   - **Crossroads** (open): the path's Y fork by the green hut, the lighthouse at the end of its right arm; `crossroadsPicture.ts`, `src/core/layout/crossroads.ts`; notes [scene-crossroads.md](../keri/scene-crossroads.md).
7. The map paints a place for each scene (the knoll a ring of stones, the docks a jetty of boards, the crossroads a Y of pale slabs; the deck before the house is a landmark the map already draws). Tests: `src/core/layout/keriMap.test.ts`, `src/game/ui/pixel/keri/mapPicture.test.ts`, `tests/e2e/room.spec.ts`, `tools/art/pictureRules.test.ts`.

## Acceptance criteria

AC2 to AC9 are AX-3 provisional (d112, d113).

- **ft_1_19.AC1** Each scene is a real place on Keri named by the maintainer, drawn as one painted picture ([d111](../decisions/art.md#d111)): seen from inside the place, lit by the hour, never darkened at its corners by a laid-on shadow (a corner is closed by placed things or left open, d111), a strip free under it.
- **ft_1_19.AC2** The map of Keri shows a painted place for every scene of the world model, where the maintainer marked it. A scene is open when it is not marked `closed` (levels open nothing). Pressing an open place opens the scene; Back returns to the map. A closed scene is painted but is no button.
- **ft_1_19.AC5** A scene shows the sky phase of the hour ([ft_1_14](ft_1_14-sky-follows-the-day.md)) and the one wind of all scenery (AC12).
- **ft_1_19.AC7** [human] The maintainer and a student visit the scenes on the laptop and say whether each feels like its place.
- **ft_1_19.AC9** Scene 1 is the grassy knoll with the bonfire place: a ring of stones with embers that glow and smoke that drifts with the wind, grass that is blades all over on ground that swells, the view south-south-west over the hill to a wide sea, the land carrying on to the left and rocky shore right-back, painted as pixel art (d111; flat tones for small things, whole runs of small steps for what shades off, point 19) in the colours of the hour from Keri's shared palette (d111), the left corners closed by placed things (dry stems, a stone among dog roses), the right side open to the sea, and a strip free below.
- **ft_1_19.AC11** What is organic in a painted place moves live, not in painted loops (the changing frames of shimmering water were too noticeable, and fish should behave like the clouds do; [d156](../decisions/art.md#d156)): the water's strokes, glints, rings and surf are lit by the game from a field the painter records; fish, jellies and bubbles swim on their own courses and come and go off the edges; the stove's flames lick, going round one smooth loop of drawings that blend one into the next at a pace that wanders (it should lick, not bite), and a fire's light and every lamp's wander in strength; the map's beam sweeps at any angle. All of it is worked out from the time and the day's seed, so the same moment always looks the same, and with `?motion=still` it stands at its first moment.
- **ft_1_19.AC12** One wind crosses each place (birds, fish and perhaps wind; d156): its gusts travel across the picture the wind's way, and the clouds, the looks, the water, the smoke, the sparks and the gulls read it, so they lean together as a gust passes. Gulls fly and the harbour's school swims as flocks (each keeps clear of its neighbours, goes their way and stays near them); a fire throws sparks from its whole bed of coals that swirl and dance up on the hot air's eddies as the clouds move, never straight up from one point, cool and lean only gently downwind, as sharp dots with no glow (the bonfire sparks are sharp dots, not glowing), the fire steady with no sudden burst, fireflies show over the grass from dusk to dawn as small lights that glow over the pixels (modern-looking sparks and fireflies over 1990s pixel art are an enchanting combination), and spray flies off the rocks only in a gust strong enough. The knoll's fire smokes by day and in the half light, not at night, and the harbour's boats do not smoke.
- **ft_1_19.AC13** Painted things the wind or the water moves are painted once and moved by the game, not painted in a loop of looks (the painter's own proposals are built as well; [d156](../decisions/art.md#d156)): a moored boat rides the swell smoothly, each in its own time; its pennant and washing are cut out with their contour and fly on the place's wind, harder as a gust reaches them; the deep view's kelp sways in the current, and what changes its place from look to look down there (the fans, the anemones, the wonders) steps whole over looks that blend only the water's light, so nothing stands twice, half see-through; a fish jumps now and then in the harbour's open water and leaves a ring in the water's own pale tone; moths circle a lamp while it is lit. The map of [ft_1_18](ft_1_18-keri-island.md) reads the same wind for its clouds and sea and has its own flock of gulls. With `?motion=still` each stands as at its first moment.
- **ft_1_19.AC14** Every scene says what lives in it, kind by kind: fire, water, wind, birds and small life, each a sentence or `none:` and why (`src/game/adventure/sceneLiving.ts`; the small details and nuances of one scene must carry into later scenes). A scene in `content/scenes/` with no list, or a list with an answer missing, fails the tests; the recipes and the verdicts are in `projects/painter/artists-notes/living-things.md`, and the `paint-a-scene` skill asks the five questions before a pass is shown.

## TODO

The agent does not invent places on Keri or what lives there. Still to come from the maintainer (`KERI-TODO`):

- KERI-TODO: which other places are scenes (first answer: the grassy knoll, between the warden's house and the lighthouse, photographs 18 to 20; the next scene after the knoll, docks and crossroads) and what each looks like (the knoll has photograph 21).
- KERI-TODO: who the characters are: speaking spirits and nature from Estonian folk belief, visitors of the kinds that really come to Keri, ghosts of its past (ft_1_21); the cast after Puuvaim and the fisherman, and how each looks, is the maintainer's call.
- A closed scene on the map is painted as it is and is pressable: its name bubble says it is not open yet ([d113](../decisions/game.md#d113)), and a press opens nothing.
- KERI-TODO: whether a closed scene should also look closed on the map (dim, or another mark): painted as an open one for now.
- KERI-TODO: the letters A, B and D on photograph 19 (C is guessed to be the jetty on the north shore): what do they mark?
- NEEDS-HUMAN: the look on the laptop, with the student (AC7); the screenshot baselines have no picture of the knoll yet.
- NEEDS-HUMAN: whether the live motion (AC11, AC12) runs smoothly on the target laptop; shaders (Phaser 4 filters) stay out until it is known.
- NEEDS-HUMAN: the maintainer opens the docks: the fisherman stands in the hut on the boulder ([scene-docks.md](../keri/scene-docks.md)).
- TODO(painter, R3): the docks' sea swell and the map's surf still go through painted looks; light them live as the water is (AC11).
- TODO(painter, R3): from art review 1 of the live motion, things that were there before it: the knoll's smoke passes over the tree's crown; the map at 1280 x 720 cuts the lighthouse's lit glass off the top, so the beam seems to start in the sky.
- TODO(painter, R3): what `sceneLiving.ts` says stands still: the knoll's and the crossroads' grass and roses, the crossroads' window light. The candidates of `projects/painter/artists-notes/living-things.md` wait for the maintainer's look.
- IDEA(painter, Later): the ground's motion again, gentler: set `GROUND_MOVES` and lower the lean's swing.
