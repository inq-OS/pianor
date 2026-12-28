import { KERI_CLIMATE } from './keriClimate.ts';
import type { Wind } from './wind.ts';

/**
 * Weather as it goes from day to day (ft_1_14.AC11): each day's wind follows from the day before, and rain from the day before and the
 * day's wind, by the shares of a table. Every day of the calendar has its own weather, the same on every computer, with nothing asked of the network. Pure.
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

/** Where the days' weather comes from: the even draw, the past years' records, or the internet (an experiment; days without an answer are drawn evenly). */
export const WEATHER_SOURCES = { even: 0, records: 1, online: 2 } as const;
/**
 * The source in use, a number of `WEATHER_SOURCES`, and the place whose real weather is asked for (degrees; Keri's lighthouse unless it is
 * set); a grown-up sets them on the System config page (ft_1_63).
 */
export const WEATHER_RULES: { source: number; latitude: number; longitude: number } = { source: WEATHER_SOURCES.even, latitude: 59.7, longitude: 25 };

/**
 * The same odds every day of the year, whatever the day before was, so that no season favours the evenings and music of one weather (d383).
 * AX-3 provisional: calm 28 days in a hundred, a breeze 40, a wind 24, a storm 8; wet about one day in four, oftener the harder it blows.
 */
export const EVEN_CLIMATE: Climate = {
  wind: Array.from({ length: 12 }, () => Array.from({ length: 4 }, () => [280, 400, 240, 80])),
  wet: Array.from({ length: 12 }, () => Array.from({ length: 2 }, () => [120, 220, 360, 700])),
};
/** The table the days are drawn from now. */
export const climateNow = (): Climate => (WEATHER_RULES.source === WEATHER_SOURCES.records ? KERI_CLIMATE : EVEN_CLIMATE);

/** The days whose real weather is known, by day since 1970: they go before the drawn ones. */
const observed = new Map<number, ClimateDay>();
export function observe(days: Iterable<readonly [number, ClimateDay]>): void {
  observed.clear();
  for (const [day, weather] of days) observed.set(day, weather);
}
/** Only while the internet is the source, so that another one, tried on the System config page, shows at once. */
export const observedDay = (day: number): ClimateDay | undefined => (WEATHER_RULES.source === WEATHER_SOURCES.online ? observed.get(day) : undefined);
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
