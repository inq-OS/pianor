import { wordKind } from '../chart/words.ts';
import type { Chart } from '../chart/schema.ts';
import type { HairpinGlyph, NoteGlyph, SystemLayout, WordGlyph } from './staffTypes.ts';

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

/** Whether a chart has words on that side of its staves. */
export const wordsOn = (chart: Pick<Chart, 'directions'>, tracks: readonly string[], side: 'over' | 'under'): boolean =>
  (chart.directions ?? []).some((_, i) => wordSide(chart, i, tracks) === side);

/** Staff spaces two lines stand further apart where words under the one would lie right on the row of words over the next. */
export const wordGap = (chart: Pick<Chart, 'directions'>, tracks: readonly string[]): number => (wordsOn(chart, tracks, 'under') && wordsOn(chart, tracks, 'over') ? 1.5 : 0);

/**
 * The words of the staves (core_09.AC88), each from the column of its tick, moved right where the word before it needs the
 * room: over the top staff in a row of their own, or under the bottom staff's notes beside a dynamic mark and under a hairpin.
 * A word both hands write at one place is drawn once.
 */
export function layoutWords(
  chart: Chart, layout: { notes: readonly NoteGlyph[]; systems: readonly SystemLayout[]; hairpins: readonly HairpinGlyph[]; staffSpace: number }, tracks: readonly string[], drop: (n: NoteGlyph) => number,
): WordGlyph[] {
  const S = layout.staffSpace, out: WordGlyph[] = [], ends = new Map<string, number>(), seen = new Set<string>();
  const order = (chart.directions ?? []).map((d, index) => ({ ...d, index })).sort((a, b) => a.startTick - b.startTick);
  for (const { index, startTick, text = '' } of order) {
    const side = wordSide(chart, index, tracks), once = `${side ?? ''} ${startTick} ${text}`;
    if (!side || seen.has(once)) continue;
    seen.add(once);
    const staff = side === 'over' ? 0 : tracks.length - 1;
    const bar = chart.bars.findIndex((b) => startTick < b.endTick);
    const system = layout.systems.find((s) => bar >= s.firstBar && bar < s.firstBar + s.barCount);
    // the column of its tick on any staff, else of the next one struck on its line
    const at = layout.notes.filter((n) => n.system === system?.index && chart.notes[n.index]!.tick >= startTick).reduce<NoteGlyph | null>((a, b) => (a && a.column <= b.column ? a : b), null);
    if (!system || !at) continue;
    const width = text.length * LETTER * S, row = `${side} ${system.index}`;
    const mark = layout.notes.find((n) => n.staff === staff && n.dynamic && n.column === at.column)?.dynamic;
    const from = side === 'under' && mark ? mark.x + ((mark.text.length * LETTER) / 2 + BETWEEN) * S : at.column - 0.6 * S;
    // a long word near the line's end goes left to stay on the sheet
    const x = Math.max(ends.get(row) ?? -Infinity, Math.min(from, system.right - width));
    ends.set(row, x + width + BETWEEN * S);
    let y = system.words ?? system.topLineY;
    if (side === 'under') {
      const over = layout.notes.filter((n) => n.system === system.index && n.staff === staff && n.column > x - S && n.column < x + width + S);
      y = Math.max(...over.map(drop), ...(over.length === 0 ? [system.bottomLineY + 2 * S] : []), ...(mark ? [mark.y] : []));
      for (const pin of layout.hairpins) if (pin.system === system.index && pin.staff === staff && pin.x1 < x + width && pin.x2 > x) y = Math.max(y, pin.y + UNDER_HAIRPIN * S);
    }
    out.push({ index, system: system.index, staff, text, x, y, width, strong: wordKind(text) === 'tempo' });
  }
  return out;
}
