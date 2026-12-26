---
id: "ft_1_14"
title: "The sky follows the real day"
scope: "The painted room, the map of Keri and its scenes show dawn, day, dusk or night from the sun's real height over Keri, computed offline from the PC clock; one alternate palette per phase for the sky, cloud, moon and halo ramps; the room's window shows a sea view in the same phase; a look resolver that seasons and holidays (ft_Y_14) later extend"
effort: "medium"
status: "in progress: MVP slice built (sun, phase, look, palettes, room window); polish slice (R3) open"
completeness: 80
depends_on: []
---
# ft_1_14: The sky follows the real day

Index: [FEATURES.md](FEATURES.md). Decisions [d097](../decisions/art.md#d097), [d383](../decisions/stack.md#d383).

The painted room, the map of Keri and its scenes show the real time of day on Keri: a pale dawn, a blue day with a sun, an orange dusk, and night. In a Keri winter the day is short (sunset at 13 h 17 min UTC at the winter solstice). Each picture has one version per phase (ft_1_19.AC5).

## Rules

1. **Sun** (`src/core/sky/sun.ts`): the sun's elevation from a UTC instant and a place (NOAA low-precision formulas, about one minute of error). No dependency, no network. Time zone and summer time play no part; only a wrong PC clock gives a wrong sky.
2. **Phase** (`src/core/sky/skyPhase.ts`): `night` below -6 degrees, `dawn` or `dusk` from -6 to +3 (dawn while the sun rises), `day` above +3. Place (Keri's lighthouse, 59.698722 N, 25.0227421 E, `KERI`) and thresholds are one options object with these defaults.
3. **Look** (`src/core/sky/sceneLook.ts`): `sceneLook(instant, options)` returns `{ phase, season: null, weather, wind, holidays: [] }`. Scenes read only this, so ft_Y_14 (seasons, holidays) fills the rest without rewiring.
4. **Palettes** (`src/game/ui/pixel/sky/skyLooks.ts`): dawn, day and dusk each replace the four sky ramps of the night palette (sky 4, cloud 5, moon 3, halo 3), same lengths and dark-to-light order; night is the base palette. `paletteFor(look)` returns the full palette. Colours below are mock values (AX-3 provisional).
5. **Flags per phase** (polish slice, R3, not built): stars and specks off in day (built), faint (half) at dawn and dusk; in dawn, day and dusk the moon is drawn in the sun colours without craters; a campfire glow only at dusk and night.
6. **When it changes:** the phase is decided when a scene opens and does not change while it is open (AX-3 provisional).
7. **Dev switches:** `?sky=dawn|day|dusk|night` forces a phase (built); `?now=<ISO time>` sets the instant (built); `docs/url-switches.md`. Nothing is saved.
8. **The room's window** shows the sea view in the same phase: sky, sun or moon, a cloud or two, the sea with a horizon and a strip of far shore (`outside` in `src/game/ui/pixel/keri/roomSet.ts`, d111); the whole room is lit for the phase (daylight by day, lamps and fire from dusk to dawn). Same sky, cloud, moon and halo slots as item 4; stars only where item 5 allows.
9. **Polish slice (R3):** item 5 in full, one end-to-end screenshot per phase (baselines from the baseline workflow).
10. No save change, no new dependency. Not in this feature: seasons, holidays, a fade between phases, the sun moving across the sky, a place other than Keri in settings.

## Acceptance criteria

- **ft_1_14.AC1** The computed sunrise and sunset (elevation -0.833 degrees) for Keri are within 3 minutes of the reference, in UTC: on the first of November, 5 h 41 min and 14 h 26 min; at the winter solstice, 7 h 19 min and 13 h 17 min; at the summer solstice, 1 h 00 min and 19 h 45 min. These values are checked against the NOAA solar calculator before the test is written.
- **ft_1_14.AC2** The phase is night below -6 degrees, dawn or dusk from -6 to +3 degrees by the direction of the sun, and day above +3 degrees; on Keri on the first of November it is night before 4 h 56 min UTC, dawn to 6 h 17 min, day to 13 h 50 min, dusk to 15 h 11 min, night after (within 3 minutes).
- **ft_1_14.AC3** The result depends only on the instant: the same instant gives the same phase whatever the computer's time zone.
- **ft_1_14.AC4** Each phase has one palette: night is the base palette, and dawn, day and dusk change only its sky, cloud, moon and halo slots (`paletteFor`).
- **ft_1_14.AC5** In every phase the stars keep the contrast the art tests ask of them against the phase's sky.
- **ft_1_14.AC6** `?sky=` and `?now=` set the phase and the instant; nothing is saved.
- **ft_1_14.AC8** The room's window shows a sea view (sky, sun or moon, sea, far shore) in the same phase as the map of Keri and its scenes, and the same `?sky=` switch sets it.
- **ft_1_14.AC9** AX-3 provisional: one wind for the whole scenery (weather effects must be consistent over all scenery details). `sceneLook` carries a `wind` from 0 (calm) to 3 (storm), and everything that moves in a picture of Keri reads that one number (in the knoll: the grass, the sea and the smoke; ft_1_19.AC5). The wind always blows from the west (`WIND_TOWARD`); each view says only which way it looks, and `windWay` turns that into left or right, so clouds, rain, smoke, flags and fires go one way, a cloud's head always leading. Each day has its own wind (AC11); the dev switch `?wind=0..3` (or `calm`, `waves`, `restless`, `stormy`) shows any strength. Decoration only, nothing saved (`src/core/sky/wind.ts`).
- **ft_1_14.AC10** AX-3 provisional: it rains on about one day in four, oftener the harder it blows, the whole day (`src/core/sky/weather.ts`; which days: AC11). In every scene outdoors and on the main menu the student then sees rain fall, leaning with the wind, drops bursting on the ground, the sky closed by decks of cloud drifting on the wind but for a strip over the sea (`src/game/ui/pixel/overcast.ts`), the colours dull and only what burns still glowing, and no fireflies; from inside the docks' hut it falls beyond the posts, in the room behind the window panes, and over the map of Keri from its clouds (`src/game/ui/pixel/rain.ts`). `?weather=clear` or `rain` shows either; with reduced motion the streaks hang still.
- **ft_1_14.AC11** Each day's weather is drawn by chance with the same odds all year, whatever the day before was, so no season favours the evenings and music of one weather ([d383](../decisions/stack.md#d383)): of a hundred days 28 calm, 40 with a breeze, 24 windy, 8 stormy (`EVEN_CLIMATE` in `src/core/sky/climate.ts`). A day is alike on every computer, with no internet. With `WEATHER_RULES.source` at 1 on the System config page (ft_1_63) the weather goes from day to day as it does at sea by Keri instead: each day's wind follows from the day before, and rain from the day before and the day's wind, as often as in the records of that month, so July is calm, December blows, October is wet, a storm blows itself out and rain comes in spells. The records are 5925 days from 2004 to 2025: the wind of the lighthouse Kallbådagrund, 45 km north-east, and the rain and temperature of Tallinn. `npm run weather:climate` (`tools/weather/`) turns them into `src/core/sky/keriClimate.ts`. Snow counts as dry until something draws it (ft_Y_14). `AX-3 provisional:` `WEATHER_CLASSES`: the day's mean wind from 6, 9 and 12.5 m/s is a breeze, a wind, a storm; 1 mm of rain makes a day wet.
- **ft_1_14.AC12** Experimental, off by default: with `WEATHER_RULES.source` at 2 on the System config page (ft_1_63) the wind and rain of today and the two days after come from Open-Meteo, asked once as the game starts with a place and nothing else (`src/io/weather/onlineWeather.ts`). The place is the lighthouse's, or any other set there (`WEATHER_RULES.latitude`, `longitude`), so that the island can have the weather at home; it is sent to a tenth of a degree, about 10 km. The sun stays Keri's. An answer later than two seconds, a strange one or none leaves the days drawn by chance, so the weather never turns in the middle of a visit. Whether the real service answers as the test's synthetic one does: needs human.
- **ft_1_14.AC13** On a day with a planned event the weather is fine for its player, dry and calm or with a breeze, in every picture, sound and tune, wherever the day's weather comes from (AC11, AC12). `AX-3 provisional:` the events (`src/core/island/eventDay.ts`): the band on the plaza on Saturdays ([ft_1_82](ft_1_82-characters-hum.md) rule 19), and an evening with the band ([ft_1_83](ft_1_83-students-band.md)), on the day agreed and whenever it is played. A Saturday without a band keeps its own weather, as do the evenings that a storm or rain brings. The main menu shows the day's own weather until a player is chosen; the dev switches go first (`src/game/visit/lookNow.ts`).
- **ft_1_14.AC7** The four phases look calm and right on the target laptop, in the room, on the map and in the scenes. [human]

## Phase colours (mock values, dark to light)

| Ramp | Dawn | Day | Dusk |
|---|---|---|---|
| sky (4) | 1e2a5a 3a4a80 8a7aa8 f0b8a8 | 3a7fd0 5a9de0 86c0ee b8def8 | 1a1840 3a2458 7a3a5e e0704a |
| cloud (5) | 2a3060 5a6090 a090b8 e8c0d0 fff0f0 | 4a6a9a 9ab0d0 cfdcec eef4fb ffffff | 2a1838 52304e 8e4a5e d8786a f4b08a |
| moon, as sun (3) | f0a070 ffd0a0 fff0d0 | e8a820 ffd040 fff0a0 | c2402a e8642e ffa050 |
| halo (3) | 9a7aa8 b896b4 d8b4bc | 6aa8e6 8cbcee b0d4f4 | 8a3a5a a8485a c45a58 |

## TODO

Work tags ([how-we-work.md](../how-we-work.md)); the closed issue in brackets keeps the earlier discussion.

- IDEA(Later): a per-player setting that locks the sky to dawn, day, dusk or night in place of the real time, through the one `sceneLook` seam (`src/core/sky/`).
- TODO(R2): the Keri sunrise and sunset references in `src/core/sky/sun.test.ts` (AC1) were computed from the code, not read from the NOAA solar calculator; check one date against NOAA (or the USNO's one-day table) and fix the references if they differ. It needs a computer with the open internet: a cloud session's network refuses both.
