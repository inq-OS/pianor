import { wordKind } from '../chart/words.ts';
import { atBarStart, isJump, type RoadSign } from '../chart/roadMap.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, HairpinGlyph, NoteGlyph, SystemLayout, WordGlyph } from './staffTypes.ts';

/** The size of the words, the width of one letter at that size and the clear space between two of them, in staff spaces. */
export const WORD_SIZE = 1.2;
const LETTER = 0.72;
const BETWEEN = 1;
/** Staff spaces a line keeps for the row of words over its top staff, and the middle of the words over the row's foot. */
export const WORD_ROOM = 1.7;
export const WORD_MIDDLE = 0.8;
/** How far a word goes down to stand clear of a hairpin of its staff. */
const UNDER_HAIRPIN = 1.4;

/** Where a direction's words stand: over the top staff, or under the bottom one (a word of that hand, and the left pedal's). */
export function wordSide(chart: Pick<Chart, 'directions'>, index: number, tracks: readonly string[]): 'over' | 'under' | undefined {
  const d = chart.directions![index]!;
  if (d.kind !== 'words' || !tracks.includes(d.track)) return undefined;
  const kind = wordKind(d.text ?? '');
  if (kind === 'pedal') return 'under';
  return tracks.length > 1 && d.track === tracks.at(-1) && (kind === 'character' || kind === 'hand') ? 'under' : 'over';
}

/** Whether a chart has words, or signs of the road, on that side of its staves. */
export const wordsOn = (chart: Pick<Chart, 'directions' | 'roadMap'>, tracks: readonly string[], side: 'over' | 'under'): boolean =>
  (side === 'over' && (chart.roadMap?.length ?? 0) > 0) || (chart.directions ?? []).some((_, i) => wordSide(chart, i, tracks) === side);

/** Staff spaces two lines stand further apart where words under the one would lie right on the row of words over the next. */
export const wordGap = (chart: Pick<Chart, 'directions' | 'roadMap'>, tracks: readonly string[]): number => (wordsOn(chart, tracks, 'under') && wordsOn(chart, tracks, 'over') ? 1.5 : 0);

/** The width of a segno or a coda with the clear space before it, in staff spaces. */
export const ROAD_SIGN_WIDTH = 2;

/** What is written for a sign of the road: words, a drawn sign, or both. */
const roadText = (sign: RoadSign): Pick<WordGlyph, 'text' | 'sign'> =>
  sign === 'segno' || sign === 'coda' ? { text: '', sign } : sign === 'toCoda' ? { text: 'To Coda', sign: 'coda' } : { text: isJump(sign) ? sign : 'Fine' };

/** The signs of the road (core_09.AC91) in the row over the top staff: over the bar line that starts their bar, or ending at the one that ends it. */
function roadGlyphs(chart: Chart, layout: { systems: readonly SystemLayout[]; bars: readonly BarLayout[]; staffSpace: number }): (WordGlyph & { tick: number })[] {
  const S = layout.staffSpace;
  return (chart.roadMap ?? []).flatMap(({ sign, bar: index }) => {
    const bar = layout.bars.find((b) => b.index === index), system = layout.systems[bar?.system ?? -1], span = chart.bars[index];
    if (!bar || !system || !span) return [];
    const drawn = roadText(sign), width = (drawn.text.length * LETTER + (drawn.sign ? ROAD_SIGN_WIDTH : 0)) * S, starts = atBarStart(sign);
    // in the row's order: after the words of its bar at the end, before them at the start
    return [{ ...drawn, system: system.index, staff: 0, x: starts ? bar.x - width / 2 : bar.x + bar.width - width, y: system.words ?? system.topLineY, width, strong: true, tick: starts ? span.startTick - 0.5 : span.endTick - 1 }];
  });
}

/** Moves the words of one row clear of each other, left to right, then back from the row's right end; narrowed when all of them are wider than the row. */
function clearRow(row: { x: number; width: number }[], left: number, right: number, gap: number): void {
  const free = right - left - gap * (row.length - 1), all = row.reduce((sum, w) => sum + w.width, 0);
  if (all > free) for (const w of row) w.width *= Math.max(0, free) / all;
  row.forEach((w, i) => {
    const before = row[i - 1];
    w.x = Math.max(w.x, before ? before.x + before.width + gap : left);
  });
  for (let i = row.length - 1, end = right; i >= 0; end = row[i]!.x - gap, i--) row[i]!.x = Math.min(row[i]!.x, end - row[i]!.width);
}

/**
 * `clearRow` for a row with signs of the road: *Fine*, *To Coda* and a D.C. or D.S. keep their place at the end of their bar,
 * and the words before one move clear of it to the left, while there is room for them.
 */
function clearRowOf(row: WordGlyph[], { left, right }: SystemLayout, gap: number): void {
  let from = 0, start = left;
  row.forEach((w, i) => {
    if (w.index !== undefined || w.sign === 'segno' || w.text === '') return;
    const before = row.slice(from, i), end = w.x - gap;
    if (before.reduce((sum, b) => sum + b.width + gap, 0) > w.x - start) return;
    clearRow(before, start, end, gap);
    from = i + 1;
    start = w.x + w.width + gap;
  });
  clearRow(row.slice(from), start, right, gap);
}

/**
 * The words of the staves (core_09.AC88), each from the column of its tick, moved where its neighbours or the line's end need
 * the room: over the top staff in a row of their own, or under the bottom staff's notes beside a dynamic mark and under a
 * hairpin. A word both hands write at one place is drawn once.
 */
export function layoutWords(
  chart: Chart, layout: { notes: readonly NoteGlyph[]; systems: readonly SystemLayout[]; bars: readonly BarLayout[]; hairpins: readonly HairpinGlyph[]; staffSpace: number }, tracks: readonly string[], drop: (n: NoteGlyph) => number,
): WordGlyph[] {
  const S = layout.staffSpace, seen = new Set<string>(), rows = new Map<string, WordGlyph[]>();
  const order = (chart.directions ?? []).map((d, index) => ({ ...d, index })).sort((a, b) => a.startTick - b.startTick);
  for (const { index, startTick, text = '' } of order) {
    const side = wordSide(chart, index, tracks), once = `${side ?? ''} ${startTick} ${text}`;
    if (!side || seen.has(once)) continue;
    seen.add(once);
    const staff = side === 'over' ? 0 : tracks.length - 1;
    const span = chart.bars.find((b) => startTick < b.endTick), bar = layout.bars.find((b) => b.index === span?.index), system = layout.systems[bar?.system ?? -1];
    if (!span || !bar || !system) continue;
    // the column of its tick on any staff; over a rest, its share of the bar
    const struck = layout.notes.filter((n) => n.system === system.index && chart.notes[n.index]!.tick === startTick);
    const column = struck.length > 0 ? Math.min(...struck.map((n) => n.column)) : bar.x + S + ((bar.width - S) * (startTick - span.startTick)) / (span.endTick - span.startTick);
    const mark = struck.find((n) => n.staff === staff && n.dynamic)?.dynamic;
    const x = side === 'under' && mark ? mark.x + ((mark.text.length * LETTER) / 2 + BETWEEN) * S : column - 0.6 * S;
    const row = `${side} ${system.index}`;
    rows.set(row, [...(rows.get(row) ?? []), { index, system: system.index, staff, text, x, y: system.words ?? system.topLineY, width: text.length * LETTER * S, strong: wordKind(text) === 'tempo' }]);
  }
  // the signs of the road share the row over the top staff, each at its place among the words
  const road = roadGlyphs(chart, layout), tickOf = (w: WordGlyph) => (w.index === undefined ? road.find((r) => r === w)!.tick : chart.directions![w.index]!.startTick);
  for (const w of road) {
    const row = `over ${w.system}`;
    rows.set(row, [...(rows.get(row) ?? []), w].sort((a, b) => tickOf(a) - tickOf(b)));
  }
  for (const [key, row] of rows) {
    const system = layout.systems[row[0]!.system]!;
    clearRowOf(row, system, BETWEEN * S);
    if (key.startsWith('under')) for (const w of row) w.y = underY(w, layout, system, drop);
  }
  return [...rows.values()].flat().sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity) || 0);
}

/** The middle of a word under the bottom staff: clear of its notes, level with a dynamic mark beside it, under a hairpin. */
function underY(w: WordGlyph, layout: Parameters<typeof layoutWords>[1], system: SystemLayout, drop: (n: NoteGlyph) => number): number {
  const S = layout.staffSpace, near = (x: number) => x > w.x - S && x < w.x + w.width + S;
  const over = layout.notes.filter((n) => n.system === w.system && n.staff === w.staff);
  let y = Math.max(system.bottomLineY + 2 * S, ...over.filter((n) => near(n.column)).map(drop), ...over.flatMap((n) => (n.dynamic && near(n.dynamic.x) ? [n.dynamic.y] : [])));
  for (const pin of layout.hairpins) if (pin.system === w.system && pin.staff === w.staff && pin.x1 < w.x + w.width && pin.x2 > w.x) y = Math.max(y, pin.y + UNDER_HAIRPIN * S);
  return y;
}
