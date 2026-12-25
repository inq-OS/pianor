import { z } from 'zod';
import { classed, DAY_MS, WEATHER_RULES, type ClimateDay } from '../../core/sky/climate';

/**
 * The real weather for Keri, today and the two days after (ft_1_14.AC12, an experiment): one call to Open-Meteo as the game starts, with
 * the chosen place (`WEATHER_RULES`, the lighthouse's at first) to a tenth of a degree, about 10 km, so that it names no house, and nothing else. Any trouble (no internet, a late or strange answer) gives no days, and the climate's stand.
 */
const forecastUrl = ({ latitude, longitude }: { latitude: number; longitude: number }): string =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(1)}&longitude=${longitude.toFixed(1)}&hourly=wind_speed_10m,precipitation,temperature_2m&wind_speed_unit=ms&timezone=GMT&forecast_days=3`;
/** The game waits for it at its start no longer than this; an answer after it is not taken, so the weather never turns in the middle of a visit. */
export const WAIT_MS = 2_000;

const hours = z.array(z.number().nullable());
const answerSchema = z.object({
  hourly_units: z.object({ wind_speed_10m: z.literal('m/s'), precipitation: z.literal('mm') }),
  hourly: z.object({ time: z.array(z.string()), wind_speed_10m: hours, precipitation: hours, temperature_2m: hours }),
});
/** Fewer hours than this say too little of a day. */
const LEAST_HOURS = 20;

/** The days of an answer, by day since 1970 (UTC); none from an answer that is not as agreed. */
export function daysOf(answer: unknown): [number, ClimateDay][] {
  const read = answerSchema.safeParse(answer);
  if (!read.success) return [];
  const { time, wind_speed_10m: wind, precipitation: fall, temperature_2m: mean } = read.data.hourly, days = new Map<number, { wind: number; fall: number; mean: number }[]>();
  time.forEach((at, i) => {
    const day = Math.floor(Date.parse(`${at}Z`) / DAY_MS), hour = { wind: wind[i] ?? NaN, fall: fall[i] ?? NaN, mean: mean[i] ?? NaN };
    if (Number.isNaN(day + hour.wind + hour.fall + hour.mean)) return;
    days.set(day, [...(days.get(day) ?? []), hour]);
  });
  return [...days].filter(([, all]) => all.length >= LEAST_HOURS).map(([day, all]) => {
    const sum = (of: 'wind' | 'fall' | 'mean'): number => all.reduce((n, hour) => n + hour[of], 0);
    return [day, classed({ wind: sum('wind') / all.length, fall: sum('fall'), mean: sum('mean') / all.length })];
  });
}

/** Asks for the days; never fails and never takes longer than `WAIT_MS`. */
export async function onlineDays(get: typeof fetch = fetch): Promise<[number, ClimateDay][]> {
  try {
    const answer = await get(forecastUrl(WEATHER_RULES), { signal: AbortSignal.timeout(WAIT_MS), referrerPolicy: 'no-referrer', credentials: 'omit' });
    return answer.ok ? daysOf(await answer.json()) : [];
  } catch {
    return [];
  }
}
