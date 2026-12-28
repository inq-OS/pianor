---
id: "ft_1_40"
title: "Place sounds: the quiet sounds of the main menu, the room and the places of the island"
scope: "Light ambient sounds: wind, far waves and gulls made live in code, the fire one small free recording (CC0, about 200 KB); the wind high round the lighthouse's lantern on the main menu, wind, far waves, gulls and embers on the knoll, a nearer sea at the docks, a broken wind in the village and over the map, the stove and the wind outside in the room; they follow the day's wind and the hour, fade between screens, step down under every note, fall silent in an exchange or a teaching and on every play screen; one setting with four steps"
effort: "medium"
status: "built: the main menu, the room, the map and every place of the island; the maintainer's ear on the sounds and their loudness is open"
completeness: 85
depends_on: ["ft_0_07", "ft_1_14", "ft_1_19"]
---
# ft_1_40: Place sounds

Release R2. Index: [FEATURES.md](FEATURES.md). Like the quiet sounds of an old adventure game's places: just enough to make the island feel alive (AX-2), never over a note the student plays (AX-0). Music is its own feature ([ft_1_41](ft_1_41-quiet-music.md)).

The wind, the waves and the gulls are made by the game's code at start (`src/io/audio/ambience/sounds.ts`) and timed live (`plan.ts`), so nothing is downloaded for them and nothing loops audibly. The fire is one recorded loop (`public/audio/ambience/fireplace.mp3`, CC0, [assets.md](../assets.md)). The rules are in `src/core/sound/ambience.ts`, the player in `src/io/audio/ambience/AmbiencePlayer.ts`, which screen plays what in `src/game/placeSounds.ts`. Kiur's song in the room (ft_1_66 rule 9) goes through the same fader, so the same step turns it down or off.

## Acceptance criteria

The levels, rates and the picture on the setting are AX-3 provisional and wait for the maintainer's ear.

- **ft_1_40.AC1** The main menu (`profiles`, its picture the lantern over Keri), the room (`profile`), the map and every scene of the island have sounds of their own (`PLACE_OF`), at the step of the player whose line carries the menu's star; every play screen is silent, and the screens the student browses (the piece list, the piece book, the road, the settings) let the sounds of the place before go on. A change of screen fades one set out and the next in over two seconds; an overlay over a screen keeps the screen's sounds.
- **ft_1_40.AC2** The knoll sounds of wind gusts, far waves, its embers crackling and, by day and in the half light as they fly in the picture (ft_1_19), gulls; the room of its stove behind the glass door and, on a windy day, the wind muffled through the walls. The main menu sounds of its height: the wind louder than on the knoll, the sea fainter far below, by day and in the half light a gull now and then, and no fire. At the docks the sea is near, in the hut there it is heard through the planks, the foot of the lighthouse sounds as the knoll without its embers, and at the crossroads and on the plaza the wind is broken, the sea far and a gull rare; over the map the same wind and the sea far below. All follow the day's wind (`windOfDay`, ft_1_14): a stormier day blows and breaks louder.
- **ft_1_40.AC3** An exchange or a teaching over the scene silences the place until it ends; any note played on the piano brings the sounds down to a quarter at once, and they creep back over three seconds once no note has been played for four.
- **ft_1_40.AC4** One setting on the settings book's Sound and text page (the loudspeaker action in the strip, beside the Learning one, lit while its page shows), since the sound is a player's preference, not part of how a piece is learned: a picture of a gull over a wave with one to three sound arcs of one size (no arcs and struck out when off), starts at medium; each press goes one step quieter (medium, quiet, off) and from off round to louder, since a press is most often for less sound (ergonomics review); it is kept per player with no version bump (d069.3).
- **ft_1_40.AC5** The wind, waves and gulls are made, not recorded: noise loops stay in range, a gull's call is under two seconds, and the events of a place never repeat in a fixed loop. The fire and the rain (AC7) are the recordings, the fire fetched the first time a fire plays; without it a place plays without its fire.
- **ft_1_40.AC6** [human] The maintainer listens to the sounds in the game on the laptop and decides whether the gulls and the fire sound right, and whether the steps are loud enough. If a made sound does not, a free (CC0) recording replaces it, listed in `docs/assets.md`.
- **ft_1_40.AC7** On a day of rain (ft_1_14.AC10) it is heard: falling in every place outdoors, harder in more wind and from far below over the map, dull on the roof in the hut and in the room, and most gulls keep down. It is a recording, a CC0 loop (`docs/assets.md`), well under the music (AX-3 provisional levels).

## TODO

- AX-3 provisional: the levels of the place sounds (`src/core/sound/ambience.ts`, the mix in `AmbiencePlayer.ts`) and the setting's picture.
- NEEDS-HUMAN: listen to the place sounds on the laptop (AC6); previews of the first round are in the project's files (`ambient-sounds/`).
- AX-3 provisional: under the water (closed) one hears the muffled sea of the docks' hut.
- AX-3 provisional: the wind, sea and gulls of each place (`OPEN` in `src/core/sound/ambience.ts`).
- IDEA: the docks' water against the piers, crickets on a summer night.
