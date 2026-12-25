import { classed, type Climate, type WeatherDay } from '../../src/core/sky/climate.ts';

/** Days in a thousand of each count, adding up to a thousand; `spread` is what is thought before anything was counted. */
function shares(counts: readonly number[], spread: readonly number[]): number[] {
  const all = counts.map((n, i) => n + spread[i]!), sum = all.reduce((a, b) => a + b, 0), out = all.map((n) => Math.round((1000 * n) / sum));
  out[out.indexOf(Math.max(...out))]! += 1000 - out.reduce((a, b) => a + b, 0);
  return out;
}

/** The climate of `days` (by their date, year-month-day): what followed what, month by month, each month helped out by its neighbours at half their weight. */
export function climateOf(days: ReadonlyMap<string, WeatherDay>): Climate {
  const wind = Array.from({ length: 12 }, () => Array.from({ length: 4 }, () => [0, 0, 0, 0]));
  const wet = Array.from({ length: 12 }, () => Array.from({ length: 2 }, () => Array.from({ length: 4 }, () => [0, 0])));
  for (const [date, day] of days) {
    const before = days.get(new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10));
    if (!before) continue;
    const month = Number(date.slice(5, 7)) - 1, now = classed(day), then = classed(before);
    for (const [at, weight] of [[month, 1], [(month + 1) % 12, 0.5], [(month + 11) % 12, 0.5]] as const) {
      wind[at]![then.wind]![now.wind]! += weight;
      wet[at]![then.wet ? 1 : 0]![now.wind]![now.wet ? 1 : 0]! += weight;
    }
  }
  return {
    wind: wind.map((month) => { const any = shares([0, 1, 2, 3].map((w) => month.reduce((sum, row) => sum + row[w]!, 0)), [1, 1, 1, 1]); return month.map((row) => shares(row, any.map((n) => n / 250))); }),
    wet: wet.map((month) => month.map((after) => { const [dry, rain] = [0, 1].map((k) => after.reduce((sum, row) => sum + row[k]!, 0)) as [number, number], part = rain / Math.max(1, dry + rain); return after.map((row) => shares(row, [6 * (1 - part), 6 * part])[1]!); })),
  };
}

/** The rows of a CSV file with a header line; the fields may stand in quotes. */
export function csvRows(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/).map((line) => [...line.matchAll(/(?:^|,)("([^"]*)"|[^,]*)/g)].map((m) => (m[2] ?? m[1] ?? '').trim())), head = lines[0] ?? [];
  return lines.slice(1).map((fields) => Object.fromEntries(head.map((name, i) => [name, fields[i] ?? ''])));
}
