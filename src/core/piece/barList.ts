import { barsNumbered, printedNumbers, type Chart } from '../chart';
import type { BarRange } from '../difficulty';

/**
 * Bar lists as people write them, with bars numbered as printed (a pick-up is 0, the first full bar 1; d120): "1-4, 9-12"
 * is bars 1 to 4 and then 9 to 12, in that order; a bar or a range may come again ("1-2, 1-2" plays them twice). Pure; the
 * piece preview's passage box reads it (core_08.AC8).
 */
export function parseBarList(text: string, chart: Chart): { ranges: BarRange[] } | { error: string } {
  const numbers = printedNumbers(chart), first = numbers[0]!, last = numbers.at(-1)!;
  const tokens = text.split(/[,;\s]+/).filter((t) => t !== '');
  if (tokens.length === 0) return { error: 'write bars like 1-4, 9-12' };
  const ranges: BarRange[] = [];
  for (const token of tokens) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(token);
    if (!match) return { error: `"${token}" is not a bar or a range like 3-6` };
    const from = Number(match[1]);
    const to = match[2] === undefined ? from : Number(match[2]);
    if (to < from) return { error: `${token}: the second bar comes before the first` };
    if (from < first || to > last) return { error: `${token}: this piece has bars ${first} to ${last}` };
    ranges.push(barsNumbered(numbers, from, to)!);
  }
  return { ranges };
}

/** The bar list `parseBarList` reads back as `ranges`, in printed numbers: "1-4, 9". */
export function formatBarList(ranges: readonly BarRange[], chart: Chart): string {
  const numbers = printedNumbers(chart);
  return ranges.map((r) => {
    // a pick-up inside the piece is read back with the bar after it
    const from = numbers[r.first] === numbers[r.first - 1] && r.last > r.first ? numbers[r.first + 1]! : numbers[r.first]!, to = numbers[r.last]!;
    return from === to ? `${from}` : `${from}-${to}`;
  }).join(', ');
}
