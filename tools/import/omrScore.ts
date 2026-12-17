/**
 * Scores what the machine reader made of a sheet against typed answer keys (ft_Y_04.AC39): each reading's bars are
 * matched to the key piece and place they fit best, and a key bar is right when its notes (hand, key, onset in the bar)
 * are exactly the read bar's. A bar left as rests for the person (a gap, marked `GAP`) is wrong; a key bar of rests read
 * as rests is right. Pure: charts in, counts out.
 */
import type { Chart } from '../../src/core/chart/schema.ts';

/** One note as scored: its hand, its key and its onset inside its bar. */
type Mark = string;
export type Bar = readonly Mark[];

/** The mark of a bar the reader left as rests for the person to fill: it matches no key bar, so the bar is wrong. */
export const GAP: Mark = 'gap';

/**
 * A chart's bars as sets of notes, held notes of a tie not counted again; a short first bar (a pick-up) is counted from
 * where a full bar would start, so it lines up with the key's. With `lengths` each note carries its whole length too, so
 * a lost dot makes the bar wrong (a book's report, core_08 rule 22).
 */
export function barsOf(chart: Chart, opts: { lengths?: boolean } = {}): Bar[] {
  const hand = new Map(chart.tracks.map((t) => [t.id, t.hand] as const));
  const lengths = chart.bars.map((b) => b.endTick - b.startTick).sort((a, b) => a - b);
  const full = lengths[Math.floor(lengths.length / 2)] ?? 0;
  const tiedOn = new Set(chart.notes.filter((n) => n.tieNext).map((n) => `${n.track}|${n.midi}|${n.tick + n.dur}`));
  const out: string[][] = chart.bars.map(() => []);
  // a note's whole length, the notes tied on to it counted in (a lost dot reads as the same key at the same place, shorter)
  const starts = new Map(chart.notes.map((n) => [`${n.track}|${n.midi}|${n.tick}`, n] as const));
  const heldFor = (n: Chart['notes'][number]): number => {
    let length = n.dur;
    for (let at = n; at.tieNext; ) {
      const next = starts.get(`${at.track}|${at.midi}|${at.tick + at.dur}`);
      if (!next) break;
      length += next.dur;
      at = next;
    }
    return length;
  };
  for (const n of chart.notes) {
    const h = hand.get(n.track);
    if ((h !== 'RH' && h !== 'LH') || tiedOn.has(`${n.track}|${n.midi}|${n.tick}`)) continue;
    const bar = chart.bars[n.bar];
    if (!bar) continue;
    const short = n.bar === 0 && bar.endTick - bar.startTick < full;
    out[n.bar]?.push(`${h}:${n.midi}@${n.tick - (short ? bar.endTick - full : bar.startTick)}${opts.lengths ? `/${heldFor(n)}` : ''}`);
  }
  return out.map((b) => [...new Set(b)].sort());
}

const hits = (key: Bar, read: Bar): number => {
  const got = new Set(read);
  return key.filter((m) => got.has(m)).length;
};
const same = (key: Bar, read: Bar): boolean => key.length === read.length && hits(key, read) === key.length;

/** Where a reading fits best: the key piece, the key bar its first bar lands on, and how many notes then agree. */
function bestFit(read: readonly Bar[], keys: ReadonlyMap<string, readonly Bar[]>): { key: string; offset: number; hits: number } | undefined {
  let best: { key: string; offset: number; hits: number } | undefined;
  for (const [key, bars] of keys) {
    for (let offset = -(read.length - 1); offset < bars.length; offset++) {
      let n = 0;
      read.forEach((b, i) => {
        const k = bars[i + offset];
        if (k) n += hits(k, b);
      });
      if (!best || n > best.hits) best = { key, offset, hits: n };
    }
  }
  // a reading that agrees on too few notes is no piece of these keys (a title, a stray staff)
  const notes = read.reduce((s, b) => s + b.length, 0);
  return best && best.hits >= Math.max(4, 0.25 * notes) ? best : undefined;
}

export interface KeyScore {
  readonly key: string;
  readonly bars: number;
  readonly barsRight: number;
  readonly notes: number;
  readonly notesRight: number;
}

/** Every key piece's bars and notes read right by any of the readings (a bar counts once, at its best reading). */
export function scoreReadings(keys: ReadonlyMap<string, readonly Bar[]>, readings: readonly (readonly Bar[])[]): KeyScore[] {
  const best = new Map([...keys].map(([k, bars]) => [k, bars.map(() => ({ right: false, hits: 0 }))] as const));
  for (const read of readings) {
    const fit = bestFit(read, keys);
    if (!fit) continue;
    const bars = keys.get(fit.key) ?? [];
    const marks = best.get(fit.key) ?? [];
    read.forEach((b, i) => {
      const k = bars[i + fit.offset];
      const mark = marks[i + fit.offset];
      if (!k || !mark) return;
      mark.right ||= same(k, b);
      mark.hits = Math.max(mark.hits, hits(k, b));
    });
  }
  return [...keys].map(([key, bars]) => {
    const marks = best.get(key) ?? [];
    return {
      key,
      bars: bars.length,
      barsRight: marks.filter((m) => m.right).length,
      notes: bars.reduce((s, b) => s + b.length, 0),
      notesRight: marks.reduce((s, m) => s + m.hits, 0),
    };
  });
}
