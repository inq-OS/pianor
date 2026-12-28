---
id: "ft_Y_14"
title: "Seasonal and holiday looks"
scope: "Keri's scenes change with the season (winter snow, autumn leaves, summer), on holidays (Christmas, Halloween, jaanipäev and others) and, when the laptop is online, with the weather on Keri (rain, cloud, snow, blizzard, frost), by layers on top of the day phase of ft_1_14; nothing saved"
effort: "medium"
status: "idea, Later pool; hook designed in d097"
completeness: 0
depends_on: ["ft_1_14"]
---
# ft_Y_14: Seasonal and holiday looks

Later pool. Hook: [d097](../decisions/art.md#d097). Index: [FEATURES.md](FEATURES.md).

## Rules (planned)

- `sceneLook()` of [ft_1_14](ft_1_14-sky-follows-the-day.md) returns a `season` (from the date; for Keri, snow from December to March by default) and the `holidays` whose date range holds the day (Christmas, Halloween, jaanipäev, Easter computed, the student's own dates later). The ranges are content data, not code.
- **Layers, always in this order:** the base palette, then the day phase (ft_1_14), then the season's ramp overrides (snow on the shore and roofs, autumn colours), then holiday props: small extra sprites at named anchors of a scene's plan (a pumpkin by a hut, lights on the warden's porch, a bonfire for jaanipäev). Nothing is drawn on the staff or in front of notes.
- **Weather:** `sceneLook` returns `weather`, today `clear` or `rain` drawn by chance or, by choice, from past years' records or the internet (ft_1_14.AC10 to AC12, d383); here it grows to `cloudy`, `snow`, `blizzard`, `fog` and `frost`, drawn as a layer between the season and the holiday props: grey cloud ramps, rain or snow particles, white frost on the shore.
- **AX-0 first:** before props, weigh a holiday suggesting a seasonal public-domain piece (carols in December) in the piece list; the look is the sugar (AX-2: stimulation may be added, so this can grow later).

## Open before planning

No acceptance criteria until planned. Which seasons and holidays, the art for each (free packs first, `use-free-art-packs`), and whether the student can turn them off.

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- IDEA(Later): seasons and holidays as layers of `sceneLook`, as this file describes, for Keri's scenes.
- IDEA(Later): the seam the painter's motion kit left for the weather (art-direction rule 17): the kit needs two numbers, the wind (already in `SceneLook`) and a cloud cover 0 to 1, today picked from the day's number in `src/game/ui/pixel/windMotion.ts` (AX-3 provisional). The cover can join `SceneLook` in `src/core/sky`, so that the records and the real weather (ft_1_14.AC11, AC12) set both. Motion stays an art rule, not an acceptance criterion: what moves is the look, and a criterion names only what the student can do or see happen.
