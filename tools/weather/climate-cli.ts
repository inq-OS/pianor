/**
 * Reads the patterns of Keri's weather out of the records (ft_1_14.AC11) and writes `src/core/sky/keriClimate.ts`: `npm run weather:climate`.
 * The records are the United States weather service's open archive: the wind of the lighthouse Kallbadagrund, at sea 45 km north-east of
 * Keri (Global Surface Summary of the Day), and the rain and temperature of Tallinn (Global Historical Climatology Network). They are not kept.
 */
import { writeFileSync } from 'node:fs';
import { classed, type WeatherDay } from '../../src/core/sky/climate.ts';
import { climateOf, csvRows } from './climate.ts';

const YEARS = Array.from({ length: 22 }, (_, i) => 2004 + i), KNOT = 0.514444, MISSING = 999;
const read = async (url: string): Promise<string> => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer.text();
};

const [tallinn, ...sea] = await Promise.all([
  read('https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/EN000026038.csv'),
  ...YEARS.map((year) => read(`https://noaa-gsod-pds.s3.amazonaws.com/${year}/02987099999.csv`)),
]);
const fall = new Map<string, number>(), mean = new Map<string, number>(), days = new Map<string, WeatherDay>();
for (const { DATE, ELEMENT, DATA_VALUE, Q_FLAG } of csvRows(tallinn)) {
  if (Q_FLAG) continue;
  const date = `${DATE!.slice(0, 4)}-${DATE!.slice(4, 6)}-${DATE!.slice(6)}`;
  if (ELEMENT === 'PRCP') fall.set(date, Number(DATA_VALUE) / 10);
  if (ELEMENT === 'TAVG') mean.set(date, Number(DATA_VALUE) / 10);
}
for (const { DATE, WDSP, WDSP_ATTRIBUTES } of sea.flatMap(csvRows)) {
  const wind = Number(WDSP), wet = fall.get(DATE!), warm = mean.get(DATE!);
  // a day read fewer than four times says little of its mean
  if (wind < MISSING && Number(WDSP_ATTRIBUTES) >= 4 && wet !== undefined && warm !== undefined) days.set(DATE!, { wind: wind * KNOT, fall: wet, mean: warm });
}
const climate = climateOf(days), all = [...days.values()], share = (of: (d: WeatherDay) => boolean): number => Math.round((100 * all.filter(of).length) / all.length);
const table = (rows: readonly (readonly (readonly number[])[])[]): string => rows.map((month) => `    [${month.map((row) => `[${row.join(', ')}]`).join(', ')}],`).join('\n');
writeFileSync('src/core/sky/keriClimate.ts', `import type { Climate } from './climate.ts';

/**
 * Keri's weather by the month, read from ${days.size} days of the years ${YEARS[0]} to ${YEARS.at(-1)}: made by \`npm run weather:climate\` (\`tools/weather/climate-cli.ts\`
 * names the records), never edited by hand. Over all, days in a hundred: calm, breeze, wind and storm ${[0, 1, 2, 3].map((w) => share((d) => classed(d).wind === w)).join(', ')}; wet ${share((d) => classed(d).wet)}.
 */
export const KERI_CLIMATE: Climate = {
  wind: [
${table(climate.wind)}
  ],
  wet: [
${table(climate.wet)}
  ],
};
`);
console.log(`${days.size} days read; src/core/sky/keriClimate.ts written`);
