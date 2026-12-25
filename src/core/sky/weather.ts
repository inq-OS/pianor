import type { Wind } from './wind.ts';

/** What falls from the sky over Keri. How hard it rains goes with the wind, so there is one number less to agree on. */
export const WEATHERS = ['clear', 'rain'] as const;
export type Weather = (typeof WEATHERS)[number];

/** A weather from text (the dev switch `?weather=`); null for anything else. */
export function weatherFrom(value: string | null): Weather | null {
  return WEATHERS.find((weather) => weather === value) ?? null;
}

const DAY_MS = 86_400_000;
/** Of a hundred days with each wind (calm, breeze, wind, storm), how many are wet: about one day in four over all. */
const WET_IN_HUNDRED: readonly number[] = [12, 22, 36, 70];

/**
 * The day's weather until the real one sets it (ft_Y_14). AX-3 provisional: picked from the day's number (UTC), as its wind is
 * (`windOfDay`), and likelier the harder it blows; nothing is asked of the network.
 */
export function weatherOfDay(instant: number, wind: Wind): Weather {
  const day = Math.floor(instant / DAY_MS);
  // a small integer hash of its own, so that the wet days are not simply the windy ones
  let n = Math.imul(day ^ 0x5bd1e995, 2654435761) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 3266489917) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 2246822519) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) % 100 < WET_IN_HUNDRED[wind]! ? 'rain' : 'clear';
}

/** What of the weather a character feels as it plays (ft_1_82 rule 4): the storm (the strongest wind), else rain; undefined on any other day. */
export const feltWeather = ({ wind, weather }: { readonly wind: Wind; readonly weather?: Weather | undefined }): 'storm' | 'rain' | undefined => (wind === 3 ? 'storm' : weather === 'rain' ? 'rain' : undefined);
