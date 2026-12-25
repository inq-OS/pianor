import { afterEach, describe, expect, it } from 'vitest';
import { observe, WEATHER_RULES, WEATHER_SOURCES } from '../../core/sky/climate';
import { weatherOfDay } from '../../core/sky/weather';
import { windOfDay } from '../../core/sky/wind';
import { daysOf, onlineDays, WAIT_MS } from './onlineWeather';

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
  afterEach(() => { observe([]); WEATHER_RULES.source = WEATHER_SOURCES.even; });

  it('ft_1_14.AC12 the hours of a day become its one wind and whether it rains, and go before the drawn days', async () => {
    const days = await onlineDays(serve(answer()));
    expect(days).toEqual([[FIRST / DAY, { wind: 3, wet: true }], [FIRST / DAY + 1, { wind: 0, wet: false }]]);
    const after = [windOfDay(FIRST + 2 * DAY), weatherOfDay(FIRST + 2 * DAY, 1)];
    const drawn = [windOfDay(FIRST), windOfDay(FIRST + DAY)];
    observe(days);
    WEATHER_RULES.source = WEATHER_SOURCES.online;
    expect([windOfDay(FIRST), weatherOfDay(FIRST, 3), windOfDay(FIRST + DAY), weatherOfDay(FIRST + DAY, 0)]).toEqual([3, 'rain', 0, 'clear']);
    expect([windOfDay(FIRST + 2 * DAY), weatherOfDay(FIRST + 2 * DAY, 1)]).toEqual(after);
    // another source, tried while the game runs, shows at once
    WEATHER_RULES.source = WEATHER_SOURCES.even;
    expect([windOfDay(FIRST), windOfDay(FIRST + DAY)]).toEqual(drawn);
  });

  it('ft_1_14.AC12 snow is not rain, and a day with too few hours is left out', () => {
    expect(daysOf(answer((h) => { h.temperature_2m = h.temperature_2m!.map(() => -4); }))[0]![1].wet).toBe(false);
    expect(daysOf(answer((h) => { h.wind_speed_10m = h.wind_speed_10m!.map((v, i) => (i < 6 ? null : v)); })).map(([day]) => day)).toEqual([FIRST / DAY + 1]);
  });

  it('ft_1_14.AC12 gives up on an answer that does not come, after two seconds', async () => {
    const stalled: typeof fetch = (_url, init) => new Promise((_, refuse) => init!.signal!.addEventListener('abort', () => refuse(new DOMException('late', 'TimeoutError'))));
    const from = performance.now();
    expect(await onlineDays(stalled)).toEqual([]);
    expect(performance.now() - from).toBeLessThan(WAIT_MS + 1_000);
  });

  it('ft_1_14.AC12 sends the lighthouse\'s place, rounded, and nothing else', async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    await onlineDays((url, init) => { calls.push({ url: url as string, init }); return Promise.resolve(new Response('{}')); });
    const [{ url, init }] = calls as [(typeof calls)[number]], asked = new URL(url);
    expect(asked.origin).toBe('https://api.open-meteo.com');
    expect([...asked.searchParams.keys()].sort()).toEqual(['forecast_days', 'hourly', 'latitude', 'longitude', 'timezone', 'wind_speed_unit']);
    expect([asked.searchParams.get('latitude'), asked.searchParams.get('longitude')]).toEqual(['59.7', '25.0']);
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect([init!.body, init!.headers]).toEqual([undefined, undefined]);
  });

  it('ft_1_14.AC12 asks for the place a grown-up chose, to a tenth of a degree and no closer', async () => {
    const place = { ...WEATHER_RULES };
    Object.assign(WEATHER_RULES, { latitude: -33.8688, longitude: 151.2093 });
    let asked = '';
    await onlineDays((url) => { asked = url as string; return Promise.resolve(new Response('{}')); });
    Object.assign(WEATHER_RULES, place);
    expect(asked).toContain('latitude=-33.9&longitude=151.2&');
    expect(asked).not.toContain('151.20');
  });

  it('ft_1_14.AC12 no internet, a refusal and a strange answer give no days and no error', async () => {
    for (const get of [serve(answer(), false), serve({ error: true }), serve({ ...(answer() as object), hourly_units: { wind_speed_10m: 'km/h', precipitation: 'mm' } }), (() => Promise.reject(new TypeError('offline'))) as typeof fetch])
      expect(await onlineDays(get)).toEqual([]);
  });
});
