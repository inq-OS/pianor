import type { Wind } from './wind.ts';

/**
 * Weather as it goes from day to day (ft_1_14.AC11): each day's wind follows from the day before, and rain from the day before and the
 * day's wind, as often as it did in the records of the month. So a storm blows itself out, wet days come in spells and spring is dry.
 * Every day of the calendar has its own weather, the same on every computer, with nothing asked of the network. Pure.
 */
export interface Climate {
  /** By month (January first), then by yesterday's wind: how many days in a thousand have each wind. */
  readonly wind: readonly (readonly (readonly number[])[])[];
  /** By month, then after a dry and after a wet day, then by the day's wind: how many days in a thousand are wet. */
  readonly wet: readonly (readonly (readonly number[])[])[];
}

export interface ClimateDay { readonly wind: Wind; readonly wet: boolean }

export const DAY_MS = 86_400_000;

/** One day as it was measured or forecast: its mean wind (m/s), its rain or snow (mm) and its mean temperature (C). */
export interface WeatherDay { readonly wind: number; readonly fall: number; readonly mean: number }

/** The day's mean wind from which it is a breeze, a wind and a storm (m/s), and what makes a day wet: rain, not snow (nothing draws it yet, ft_Y_14), of at least this much (mm, C). AX-3 provisional. */
export const WEATHER_CLASSES = { wind: [6, 9, 12.5], rain: 1, thaw: 1 } as const;
export const classed = ({ wind, fall, mean }: WeatherDay): ClimateDay =>
  ({ wind: WEATHER_CLASSES.wind.filter((from) => wind >= from).length as Wind, wet: fall >= WEATHER_CLASSES.rain && mean > WEATHER_CLASSES.thaw });

/** Whether the real weather is asked for at all: an experiment, off unless a grown-up sets it to 1 on the System config page (ft_1_63). */
export const WEATHER_RULES = { online: 0 };

/** The days whose real weather is known, by day since 1970: they go before the climate's. */
const observed = new Map<number, ClimateDay>();
export function observe(days: Iterable<readonly [number, ClimateDay]>): void {
  observed.clear();
  for (const [day, weather] of days) observed.set(day, weather);
}
export const observedDay = (day: number): ClimateDay | undefined => observed.get(day);
/** The days are walked from the first of a block of this many, so that any day is reached in a few steps. The seam between two blocks is one day that does not follow from the last. */
const BLOCK = 512;

/** A roll of 0 to 999 for a day; `salt` tells a day's rolls apart. `imul`, as a plain product loses its low bits. */
function roll(day: number, salt: number): number {
  let n = Math.imul(day ^ salt, 2654435761) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) % 1000;
}
const WIND = 0, WET = 0x5bd1e995;

const monthOf = (day: number): number => new Date(day * DAY_MS).getUTCMonth();

function windAfter(climate: Climate, day: number, yesterday: Wind): Wind {
  const shares = climate.wind[monthOf(day)]![yesterday]!, at = roll(day, WIND);
  let upTo = 0;
  for (let wind = 0; wind < shares.length; wind++) if (at < (upTo += shares[wind]!)) return wind as Wind;
  return yesterday;
}

/** Whether `day` is wet after `yesterday`, in `wind`. */
export const wetAfter = (climate: Climate, day: number, yesterday: ClimateDay, wind: Wind): boolean =>
  roll(day, WET) < climate.wet[monthOf(day)]![yesterday.wet ? 1 : 0]![wind]!;

/** The days of the block last asked for, as far as they were walked: a scene asks for the same day again and again. */
let walked: { climate: Climate; block: number; days: ClimateDay[] } | null = null;

/** The weather of `day` (days since 1970, UTC) in `climate`. */
export function climateDay(climate: Climate, day: number): ClimateDay {
  const block = Math.floor(day / BLOCK), from = block * BLOCK;
  if (walked?.climate !== climate || walked.block !== block) walked = { climate, block, days: [] };
  const { days } = walked;
  while (days.length <= day - from) {
    const on = from + days.length, before = days.at(-1) ?? { wind: 1, wet: false }, wind = windAfter(climate, on, before.wind);
    days.push({ wind, wet: wetAfter(climate, on, before, wind) });
  }
  return days[day - from]!;
}
