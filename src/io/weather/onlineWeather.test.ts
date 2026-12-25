import { afterEach, describe, expect, it } from 'vitest';
import { observe } from '../../core/sky/climate';
import { weatherOfDay } from '../../core/sky/weather';
import { windOfDay } from '../../core/sky/wind';
import { daysOf, onlineDays } from './onlineWeather';

/** A synthetic answer in the service's form: two days, the first a wet storm, the second calm and dry. */
function answer(change: (hourly: Record<string, unknown[]>) => void = () => undefined): unknown {
  const at = (day: number, hour: number) => `1998-11-0${day}T${String(hour).padStart(2, '0')}:00`, all = [1, 2].flatMap((day) => Array.from({ length: 24 }, (_, hour) => ({ day, hour })));
  const hourly: Record<string, unknown[]> = {
    time: all.map(({ day, hour }) => at(day, hour)), wind_speed_10m: all.map(({ day }) => (day === 1 ? 14 : 3)),
    precipitation: all.map(({ day, hour }) => (day === 1 && hour > 20 ? 1.5 : 0)), temperature_2m: all.map(() => 6),
  };
  change(hourly);
  return { hourly_units: { wind_speed_10m: 'm/s', precipitation: 'mm' }, hourly };
}
const FIRST = Date.UTC(1998, 10, 1), DAY = 86_400_000;
const serve = (body: unknown, ok = true): typeof fetch => () => Promise.resolve(new Response(JSON.stringify(body), { status: ok ? 200 : 429 }));

describe('the real weather over Keri, an experiment (ft_1_14.AC12)', () => {
  afterEach(() => observe([]));

  it('ft_1_14.AC12 the hours of a day become its one wind and whether it rains, and go before the drawn days', async () => {
    const days = await onlineDays(serve(answer()));
    expect(days).toEqual([[FIRST / DAY, { wind: 3, wet: true }], [FIRST / DAY + 1, { wind: 0, wet: false }]]);
    const after = [windOfDay(FIRST + 2 * DAY), weatherOfDay(FIRST + 2 * DAY, 1)];
    observe(days);
    expect([windOfDay(FIRST), weatherOfDay(FIRST, 3), windOfDay(FIRST + DAY), weatherOfDay(FIRST + DAY, 0)]).toEqual([3, 'rain', 0, 'clear']);
    expect([windOfDay(FIRST + 2 * DAY), weatherOfDay(FIRST + 2 * DAY, 1)]).toEqual(after);
  });

  it('ft_1_14.AC12 snow is not rain, and a day with too few hours is left out', () => {
    expect(daysOf(answer((h) => { h.temperature_2m = h.temperature_2m!.map(() => -4); }))[0]![1].wet).toBe(false);
    expect(daysOf(answer((h) => { h.wind_speed_10m = h.wind_speed_10m!.map((v, i) => (i < 6 ? null : v)); })).map(([day]) => day)).toEqual([FIRST / DAY + 1]);
  });

  it('ft_1_14.AC12 no internet, a refusal and a strange answer give no days and no error', async () => {
    for (const get of [serve(answer(), false), serve({ error: true }), serve({ ...(answer() as object), hourly_units: { wind_speed_10m: 'km/h', precipitation: 'mm' } }), (() => Promise.reject(new TypeError('offline'))) as typeof fetch])
      expect(await onlineDays(get)).toEqual([]);
  });
});
