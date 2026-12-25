/**
 * Quiet sounds of a place (ft_1_40): what each screen sounds like, and how loud, as data and pure rules. The sounds
 * themselves are made live by `src/io/audio/ambience/`; nothing here is a recording.
 */
import type { SkyPhase } from '../sky/skyPhase';
import type { Weather } from '../sky/weather';
import type { Wind } from '../sky/wind';

/** How a fire sounds: the room's stove behind its glass door, or the knoll's bed of embers in the open. */
export type FireKind = 'stove' | 'embers';

/** What one place sounds like now. Each level is 0 (silent) to 1. */
export interface AmbienceSet {
  /** The wind's gusts in the open. */
  wind: number;
  /** The wind heard through a wall and a window (the room): muffled, low. */
  windIndoors: number;
  /** Waves on the shore, far or near. */
  surf: number;
  /** Gull calls per minute, on average; 0 for none. */
  gullsPerMinute: number;
  /** Rain falling in the open. */
  rain: number;
  /** Rain on the roof and the panes, heard from under it. */
  rainIndoors: number;
  /** A fire, or null. */
  fire: FireKind | null;
}

export const SILENCE: AmbienceSet = { wind: 0, windIndoors: 0, surf: 0, gullsPerMinute: 0, rain: 0, rainIndoors: 0, fire: null };

/** The screens that have sounds of their own, by scene key; every other screen is silent. */
export type AmbientPlace = 'lantern' | 'knoll' | 'room' | 'map' | 'shore' | 'hut' | 'tower' | 'village';

/** The place each screen sounds as, by its scene key. */
const PLACE_OF: ReadonlyMap<string, AmbientPlace> = new Map([
  ['profiles', 'lantern'],
  ['profile', 'room'],
  ['keriMap', 'map'],
  ['knoll', 'knoll'],
  ['docks', 'shore'],
  ['docks-hut', 'shore'],
  ['docks-hut-inside', 'hut'],
  ['lighthouse-foot', 'tower'],
  ['lighthouse-back', 'tower'],
  ['crossroads', 'village'],
  ['plaza', 'village'],
]);

/**
 * The place a scene key sounds as: the main menu (`profiles`) is its picture, the lighthouse's lantern high over Keri; the
 * room is the `profile` screen; every place of the island and the map over it has its own; null for a screen with no sounds (all play screens).
 */
export function ambientPlace(sceneKey: string): AmbientPlace | null {
  return PLACE_OF.get(sceneKey) ?? null;
}

/**
 * Screens the student browses without playing (the piece list, the piece book, the road, the settings...): the place's sounds go on over
 * them, and fade only when a screen for playing or practising opens (every other screen without a place).
 */
const BROWSING_SCREENS: ReadonlySet<string> = new Set(['menu', 'lessonBook', 'pieces', 'pieceMap', 'road', 'settings', 'songs', 'credits', 'learn-stats', 'analyze', 'kiurAsks', 'name', 'look', 'beat-lanes']);

/** Whether the sounds of the place before keep playing over screen `sceneKey`. */
export function keepsPlaceSounds(sceneKey: string): boolean {
  return BROWSING_SCREENS.has(sceneKey);
}

// AX-3 provisional: the levels below are the agent's and wait for the maintainer's ear (ft_1_40 AC6).
/** The wind's loudness out in the open at each wind of the day (calm, breeze, wind, storm). */
const OPEN_WIND: readonly number[] = [0.15, 0.4, 0.7, 1];
/** The far sea from the knoll at each wind: barely there on a calm day. */
const FAR_SURF: readonly number[] = [0.2, 0.35, 0.55, 0.8];
/** Up at the lantern the wind blows harder than down on the knoll at every wind of the day. */
const HIGH_WIND: readonly number[] = [0.3, 0.55, 0.85, 1];
/** The sea far down below the lantern: fainter than from the knoll. */
const SEA_BELOW: readonly number[] = [0.1, 0.2, 0.35, 0.55];
/** A few gulls far below the lantern by day and in the half light, fewer in a storm. */
const GULLS_BELOW_PER_MINUTE: readonly number[] = [2, 3, 2, 1];
/** Gulls call by day and in the half light, as they fly in the picture (ft_1_19), fewer in a storm. */
const GULLS_PER_MINUTE: readonly number[] = [4, 5, 4, 2];

/** The sea at the shore, by the harbour's piers: near, but never loud in calm weather. */
const NEAR_SURF: readonly number[] = [0.35, 0.5, 0.75, 1];
/** Among the houses and trees inland the wind is broken, the sea is only just there and a gull seldom comes over. */
const INLAND_WIND: readonly number[] = [0.12, 0.3, 0.55, 0.85];
const INLAND_SURF: readonly number[] = [0.08, 0.15, 0.3, 0.5];
const GULLS_INLAND_PER_MINUTE: readonly number[] = [1, 2, 1, 0];
/** Each open place's wind, sea and gulls at each wind of the day; at the foot of the lighthouse as on the knoll, over the map as from high up. */
const OPEN: Readonly<Record<Exclude<AmbientPlace, 'room' | 'hut'>, readonly [wind: readonly number[], surf: readonly number[], gulls: readonly number[]]>> = {
  lantern: [HIGH_WIND, SEA_BELOW, GULLS_BELOW_PER_MINUTE],
  map: [INLAND_WIND, SEA_BELOW, GULLS_BELOW_PER_MINUTE],
  knoll: [OPEN_WIND, FAR_SURF, GULLS_PER_MINUTE],
  tower: [OPEN_WIND, FAR_SURF, GULLS_PER_MINUTE],
  shore: [OPEN_WIND, NEAR_SURF, GULLS_PER_MINUTE],
  village: [INLAND_WIND, INLAND_SURF, GULLS_INLAND_PER_MINUTE],
};
/** The weather through a wall: nothing until it blows. */
const windIndoors = (wind: Wind): number => (wind < 2 ? 0 : wind === 2 ? 0.35 : 0.7);

/** The rain at each wind of the day: soft in a calm, driven in a storm. */
const RAIN: readonly number[] = [0.5, 0.6, 0.8, 1];
/** Over the map as from high up the rain is far below; most gulls sit it out. */
const RAIN_OVER_MAP = 0.5;
const GULLS_IN_RAIN = 0.4;

/** What place `place` sounds like at this wind and hour, and in this weather. */
export function ambienceOf(place: AmbientPlace, wind: Wind, phase: SkyPhase, weather: Weather = 'clear'): AmbienceSet {
  const rain = weather === 'rain' ? RAIN[wind]! : 0;
  // the stove always; the weather outside only once it blows
  if (place === 'room') return { ...SILENCE, fire: 'stove', windIndoors: windIndoors(wind), rainIndoors: rain };
  // by the water: the sea is heard through the planks
  if (place === 'hut') return { ...SILENCE, windIndoors: windIndoors(wind), surf: FAR_SURF[wind]!, rainIndoors: rain };
  const [winds, surf, gulls] = OPEN[place];
  return { ...SILENCE, wind: winds[wind]!, surf: surf[wind]!, rain: place === 'map' ? rain * RAIN_OVER_MAP : rain,
    gullsPerMinute: phase === 'night' ? 0 : gulls[wind]! * (rain > 0 ? GULLS_IN_RAIN : 1), fire: place === 'knoll' ? 'embers' : null };
}

/** The player's choice of how loud the place sounds are: 0 off, then three steps. */
export type AmbienceVolume = 0 | 1 | 2 | 3;
/** The steps in the order a press on the setting goes through them: quieter first, from off round to the loudest (an ergonomics review: a parent pressing it wants it quieter). */
export const AMBIENCE_VOLUMES: readonly AmbienceVolume[] = [3, 2, 1, 0];
/** AX-3 provisional: the middle step, quiet under the piano. */
export const DEFAULT_AMBIENCE_VOLUME: AmbienceVolume = 2;
const VOLUME_GAIN: readonly number[] = [0, 0.4, 0.7, 1];

/** The next step a press on the setting moves to: one quieter, and from off round to the loudest. */
export function nextAmbienceVolume(volume: AmbienceVolume): AmbienceVolume {
  return AMBIENCE_VOLUMES[(AMBIENCE_VOLUMES.indexOf(volume) + 1) % AMBIENCE_VOLUMES.length]!;
}

/**
 * How long the place sounds stay down after a note on the piano, in ms: they never cover what the student plays (AX-0),
 * and come back slowly once the playing stops.
 */
export const NOTE_HUSH_MS = 4000;
/** How far a note brings the sounds down: to this share of their level. */
export const NOTE_HUSH_LEVEL = 0.25;

export interface AmbienceMoment {
  volume: AmbienceVolume;
  /** True while something is played over the place (an exchange, a character teaching a phrase): then the place is silent. */
  playing: boolean;
  /** Ms since the last note on the piano, or null if none was played on this screen. */
  sinceNoteMs: number | null;
}

/** The overall loudness of the place sounds now, 0 to 1: the player's step, silent while playing, down after a note. */
export function ambienceGain(moment: AmbienceMoment): number {
  if (moment.playing) return 0;
  const step = VOLUME_GAIN[moment.volume]!;
  const hushed = moment.sinceNoteMs !== null && moment.sinceNoteMs < NOTE_HUSH_MS;
  return hushed ? step * NOTE_HUSH_LEVEL : step;
}
