import { climateDay, climateNow, DAY_MS, observedDay } from './climate.ts';

/**
 * The wind over Keri: one number that every moving thing of the scenery reads, so the sea, the clouds, the grass
 * and the smoke always tell the same weather. 0 calm, 1 breeze, 2 wind, 3 storm.
 */
export type Wind = 0 | 1 | 2 | 3;

/** The sea's state at each wind: a calm sea, an occasional wave or two, a restless sea, a stormy sea. */
export const SEA_STATES = ['calm', 'waves', 'restless', 'stormy'] as const;
export type SeaState = (typeof SEA_STATES)[number];

export function seaState(wind: Wind): SeaState {
  return SEA_STATES[wind];
}

/**
 * Where the wind of the whole island blows to, as a compass bearing in degrees: due east, for Keri's wind comes mostly
 * from the west (docs/keri.md). There is one, the same every day; only its strength changes from day to day.
 */
export const WIND_TOWARD = 90;

/**
 * The way the island's wind blows across a view that looks along the compass bearing `heading`: 1 to the viewer's right,
 * -1 to the left. Every scene asks it here and says only where it looks, so no picture has a wind of its own.
 */
export function windWay(heading: number): -1 | 1 {
  return Math.sin(((WIND_TOWARD - heading) * Math.PI) / 180) < 0 ? -1 : 1;
}

/** A wind from text (the dev switch `?wind=`): a number 0 to 3 or a sea state's name; null for anything else. */
export function windFrom(value: string | null): Wind | null {
  if (value === null) return null;
  const named = SEA_STATES.indexOf(value as SeaState);
  if (named >= 0) return named as Wind;
  return value === '0' || value === '1' || value === '2' || value === '3' ? (Number(value) as Wind) : null;
}

/** The day's wind (ft_1_14.AC11): every day (UTC) has one, drawn from the table in use; the real one where it is known (AC12). */
export function windOfDay(instant: number): Wind {
  const day = Math.floor(instant / DAY_MS);
  return (observedDay(day) ?? climateDay(climateNow(), day)).wind;
}
