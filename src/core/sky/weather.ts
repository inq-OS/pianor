import { climateDay, climateNow, DAY_MS, observedDay, wetAfter } from './climate.ts';
import type { Wind } from './wind.ts';

/** What falls from the sky over Keri. How hard it rains goes with the wind, so there is one number less to agree on. */
export const WEATHERS = ['clear', 'rain'] as const;
export type Weather = (typeof WEATHERS)[number];

/** A weather from text (the dev switch `?weather=`); null for anything else. */
export function weatherFrom(value: string | null): Weather | null {
  return WEATHERS.find((weather) => weather === value) ?? null;
}

/**
 * The day's weather (ft_1_14.AC11): rain as often as the table in use has it in `wind`, the day's own
 * (`windOfDay`) or one asked for by a dev switch; the real weather where it is known (AC12). Snow does not count: nothing draws it yet (ft_Y_14).
 */
export function weatherOfDay(instant: number, wind: Wind): Weather {
  const day = Math.floor(instant / DAY_MS), climate = climateNow(), known = observedDay(day), own = known ?? climateDay(climate, day);
  const wet = known || own.wind === wind ? own.wet : wetAfter(climate, day, climateDay(climate, day - 1), wind);
  return wet ? 'rain' : 'clear';
}

/** What of the weather a character feels as it plays (ft_1_82 rule 4): the storm (the strongest wind), else rain; undefined on any other day. */
export const feltWeather = ({ wind, weather }: { readonly wind: Wind; readonly weather?: Weather | undefined }): 'storm' | 'rain' | undefined => (wind === 3 ? 'storm' : weather === 'rain' ? 'rain' : undefined);
