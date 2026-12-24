/**
 * The tunes of the colour row (ft_1_61 rule 9): short passages of the approved pieces, each a line of single white-key notes
 * that uses no more colours than the teacher allows. A passage starts at a bar and takes whole bars while they keep to the
 * rules, so a tune is a real stretch of real music, never a made-up one (no new piece to approve). Pure.
 */
import type { Chart } from '../chart/schema';
import { whiteKeyLetter, type Letter } from './colours';

/** One dot of the row: its letter, the key it was written on (the light lights it), and its length in beats. */
export interface RowDot {
  readonly letter: Letter;
  readonly midi: number;
  readonly beats: number;
  /** A second note under it, played with it (rule 19). */
  readonly under?: { readonly letter: Letter; readonly midi: number };
}

/** Every note of the dots, a pair's two after each other. */
export const rowNotes = (dots: readonly RowDot[]): { readonly letter: Letter; readonly midi: number }[] => dots.flatMap((dot) => (dot.under ? [dot, dot.under] : [dot]));

export interface RowTune {
  /** `<piece>@<bar>`, 0-based. */
  readonly id: string;
  readonly piece: string;
  readonly bar: number;
  readonly dots: readonly RowDot[];
  /** The colours it uses. */
  readonly colours: number;
}

/**
 * `AX-3 provisional:` a tune of 4 to 12 notes, none shorter than half a beat (a bubble that fills too fast to see), using
 * at least two colours, its lowest and highest note at most an octave and a half (18 half steps) apart, since the row lies under one
 * resting hand; a tune over goes on by itself after 5 s (the maintainer's ask: no key needed). Read at call time (the
 * admin's system settings).
 */
export const ROW_RULES: { minNotes: number; maxNotes: number; shortestBeats: number; widest: number; goOnMs: number } = { minNotes: 4, maxNotes: 12, shortestBeats: 0.5, widest: 18, goOnMs: 5000 };

/** The half steps from the lowest to the highest note. */
const widthOf = (dots: readonly RowDot[]): number => (dots.length === 0 ? 0 : Math.max(...dots.map((d) => d.midi)) - Math.min(...dots.map((d) => d.midi)));

/** Whether a tune that ended at `overAtMs` goes on by itself at `nowMs` (the next if clean, else the same again; rule 9). */
export const rowGoesOn = (overAtMs: number | null, nowMs: number, rules: Pick<typeof ROW_RULES, 'goOnMs'> = ROW_RULES): boolean => overAtMs !== null && nowMs - overAtMs >= rules.goOnMs;

export interface RowSource {
  readonly level: number;
  readonly chart: Chart;
}

/** The notes a hand plays for the row: the right hand's (or a part with no hand), tied notes joined, in order; null where a bar has a chord. */
function lineOf(chart: Chart): Map<number, RowDot[] | null> {
  const tracks = new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand !== 'LH').map((t) => t.id));
  const notes = chart.notes.filter((n) => tracks.has(n.track)).sort((a, b) => a.tick - b.tick);
  const bars = new Map<number, RowDot[] | null>();
  const starts = new Set<number>();
  let tiedFrom: { midi: number; dot: { letter: Letter; midi: number; beats: number }; bar: number } | null = null;
  /** Bars a tie runs into from an earlier bar: a dot's length must not come from a bar the row cannot play. */
  const crossings: { from: number; to: number }[] = [];
  for (const n of notes) {
    const beats = n.dur / chart.ppq;
    if (tiedFrom && tiedFrom.midi === n.midi) {
      tiedFrom.dot.beats += beats;
      starts.add(n.tick);
      if (n.bar !== tiedFrom.bar) crossings.push({ from: tiedFrom.bar, to: n.bar });
      if (!n.tieNext) tiedFrom = null;
      continue;
    }
    const line = bars.get(n.bar) === undefined ? [] : bars.get(n.bar);
    if (starts.has(n.tick) || line === null) { bars.set(n.bar, null); continue; }
    starts.add(n.tick);
    const letter = n.spelling.alter === 0 ? whiteKeyLetter(n.midi) : null;
    if (letter === null) { bars.set(n.bar, null); continue; }
    const dot = { letter, midi: n.midi, beats };
    line!.push(dot);
    bars.set(n.bar, line!);
    tiedFrom = n.tieNext ? { midi: n.midi, dot, bar: n.bar } : null;
  }
  for (const { from, to } of crossings) if (bars.get(to) === null) bars.set(from, null);
  return bars;
}

/** The passages of one piece that fit, each starting where the last ended. */
function tunesOf(id: string, chart: Chart, colours: number, rules: typeof ROW_RULES): RowTune[] {
  const bars = lineOf(chart);
  const tunes: RowTune[] = [];
  const count = chart.bars.length;
  let b = 0;
  while (b < count) {
    let best: { dots: RowDot[]; end: number } | null = null;
    const dots: RowDot[] = [];
    for (let e = b; e < count; e++) {
      const line = bars.get(e) ?? [];
      if (bars.get(e) === null) break;
      const next = [...dots, ...line];
      if (next.length > rules.maxNotes || next.some((d) => d.beats < rules.shortestBeats) || widthOf(next) > rules.widest || new Set(next.map((d) => d.letter)).size > colours) break;
      dots.push(...line);
      if (dots.length >= rules.minNotes && new Set(dots.map((d) => d.letter)).size >= 2) best = { dots: [...dots], end: e };
    }
    if (best === null) { b += 1; continue; }
    tunes.push({ id: `${id}@${b}`, piece: id, bar: b, dots: best.dots, colours: new Set(best.dots.map((d) => d.letter)).size });
    b = best.end + 1;
  }
  return tunes;
}

/**
 * The tunes for a teacher's colours per tune: with none that fit, the fewest more colours that give some, so the row never
 * opens empty while any approved piece has a passage to play.
 */
export function rowTunesFor(pieces: readonly RowSource[], colours: number, rules: typeof ROW_RULES = ROW_RULES): RowTune[] {
  for (let c = colours; c <= 7; c++) {
    const tunes = rowTunes(pieces, c, rules);
    if (tunes.length > 0) return tunes;
  }
  return [];
}

/**
 * Every tune of the approved pieces with at most `colours` colours: fewest colours first, then the easier piece, then the
 * passage's place in it; one tune for each line of letters and lengths.
 */
export function rowTunes(pieces: readonly RowSource[], colours: number, rules: typeof ROW_RULES = ROW_RULES): RowTune[] {
  const level = new Map(pieces.map((p) => [p.chart.id, p.level]));
  const all = pieces.flatMap((p) => tunesOf(p.chart.id, p.chart, colours, rules));
  const seen = new Set<string>();
  return all
    .sort((a, b) => a.colours - b.colours || level.get(a.piece)! - level.get(b.piece)! || a.piece.localeCompare(b.piece) || a.bar - b.bar)
    .filter((tune) => {
      const key = tune.dots.map((d) => `${d.letter}${d.beats}`).join(' ');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
