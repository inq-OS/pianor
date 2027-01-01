import { wordKind } from '../chart/words.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, HairpinGlyph, NoteGlyph, SystemLayout, WordGlyph } from './staffTypes.ts';

/** The size of the words, the width of one letter at that size and the clear space between two of them, in staff spaces. */
export const WORD_SIZE = 1.2;
export const LETTER = 0.72;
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
  return tracks.length > 1 && d.track === tracks.at(-1) && (kind === 'character' || kind === 'loudness' || kind === 'hand') ? 'under' : 'over';
}

/** Whether a chart has words on that side of its staves. */
export const wordsOn = (chart: Pick<Chart, 'directions'>, tracks: readonly string[], side: 'over' | 'under'): boolean =>
  (chart.directions ?? []).some((_, i) => wordSide(chart, i, tracks) === side);

/** Staff spaces two lines stand further apart where words under the one would lie right on the row of words over the next. */
export const wordGap = (chart: Pick<Chart, 'directions'>, tracks: readonly string[]): number => (wordsOn(chart, tracks, 'under') && wordsOn(chart, tracks, 'over') ? 1.5 : 0);

/** Moves the words of one row clear of each other, left to right, then back from the row's right end; narrowed when all of them are wider than the row. */
function clearRow(row: { x: number; width: number }[], left: number, right: number, gap: number): void {
  const free = right - left - gap * (row.length - 1), all = row.reduce((sum, w) => sum + w.width, 0);
  if (all > free) for (const w of row) w.width *= Math.max(0, free) / all;
  row.forEach((w, i) => {
    const before = row[i - 1];
    if (before) w.x = Math.max(w.x, before.x + before.width + gap);
  });
  for (let i = row.length - 1, end = right; i >= 0; end = row[i]!.x - gap, i--) row[i]!.x = Math.min(row[i]!.x, end - row[i]!.width);
}

/** The column of `tick` on any staff, or over a rest its share of the bar, and the line of the page it is on. */
export function columnOfTick(
  chart: Chart, layout: { notes: readonly NoteGlyph[]; systems: readonly SystemLayout[]; bars: readonly BarLayout[]; staffSpace: number }, tick: number,
): { system: SystemLayout; struck: NoteGlyph[]; x: number } | undefined {
  const S = layout.staffSpace, span = chart.bars.find((b) => tick < b.endTick), bar = layout.bars.find((b) => b.index === span?.index), system = layout.systems[bar?.system ?? -1];
  if (!span || !bar || !system) return undefined;
  const struck = layout.notes.filter((n) => n.system === system.index && chart.notes[n.index]!.tick === tick);
  return { system, struck, x: struck.length > 0 ? Math.min(...struck.map((n) => n.column)) : bar.x + S + ((bar.width - S) * (tick - span.startTick)) / (span.endTick - span.startTick) };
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
    const place = columnOfTick(chart, layout, startTick);
    if (!place) continue;
    const { system, struck, x: column } = place;
    const mark = struck.find((n) => n.staff === staff && n.dynamic)?.dynamic;
    const x = side === 'under' && mark ? mark.x + ((mark.text.length * LETTER) / 2 + BETWEEN) * S : column - 0.6 * S;
    const row = `${side} ${system.index}`;
    rows.set(row, [...(rows.get(row) ?? []), { index, system: system.index, staff, text, x, y: system.words ?? system.topLineY, width: text.length * LETTER * S, strong: wordKind(text) === 'tempo' }]);
  }
  for (const [key, row] of rows) {
    const system = layout.systems[row[0]!.system]!;
    clearRow(row, system.left, system.right, BETWEEN * S);
    if (key.startsWith('under')) for (const w of row) w.y = underY(w, layout, system, drop);
  }
  return [...rows.values()].flat().sort((a, b) => a.index - b.index);
}

/** The middle of a word under the bottom staff: clear of its notes, level with a dynamic mark beside it, under a hairpin. */
function underY(w: WordGlyph, layout: Parameters<typeof layoutWords>[1], system: SystemLayout, drop: (n: NoteGlyph) => number): number {
  const S = layout.staffSpace, near = (x: number) => x > w.x - S && x < w.x + w.width + S;
  const over = layout.notes.filter((n) => n.system === w.system && n.staff === w.staff);
  let y = Math.max(system.bottomLineY + 2 * S, ...over.filter((n) => near(n.column)).map(drop), ...over.flatMap((n) => (n.dynamic && near(n.dynamic.x) ? [n.dynamic.y] : [])));
  for (const pin of layout.hairpins) if (pin.system === w.system && pin.staff === w.staff && pin.x1 < w.x + w.width && pin.x2 > w.x) y = Math.max(y, pin.y + UNDER_HAIRPIN * S);
  return y;
}
