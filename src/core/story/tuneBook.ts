/**
 * A whole piece as a puzzle (ft_1_84 rule 14): it is played line by line without a stop, a page of two lines at a time so the notes
 * stay big; a line with too many wrong keys ends the try, and the tune book keeps the place, so the next try begins at its
 * bookmark and not at the piece's first note. Pure.
 */
import { sectionHasNotes, unrollRepeats, type Chart } from '../chart';
import type { JudgeEvent } from '../judge';
import { slipLines } from '../learn/accuracy';
import type { Puzzle } from './model.ts';

/** `AX-3 provisional:` a longer piece, its repeats played, is no puzzle for one sitting. */
export const MOST_BARS = 32;
/** About as many bars as one line of the staff holds with big notes. */
const LINE_BARS = 4;

export interface TuneLine {
  readonly from: number;
  readonly to: number;
}

/** The piece as the puzzle asks it: its repeats written out. */
export const pieceAsked = (chart: Chart): Chart => unrollRepeats(chart).chart;

/** `from` to `to` in lines of about four bars; what does not come out even goes to the first ones, where a pick-up stands. */
function cut({ from, to }: TuneLine): TuneLine[] {
  const bars = to - from + 1, count = Math.max(1, Math.round(bars / LINE_BARS)), size = Math.floor(bars / count), longer = bars % count;
  return Array.from({ length: count }, (_, i) => {
    const start = from + i * size + Math.min(i, longer);
    return { from: start, to: start + size - (i < longer ? 0 : 1) };
  });
}

/** The lines of a piece: its phrases cut into lines, if they go through it one after another, else the whole of it cut so. */
export function linesOf(chart: Chart): TuneLine[] {
  const { phrases, bars } = chart;
  const named = phrases.map(({ startBar, endBar }) => ({ from: startBar, to: endBar })), last = bars.length - 1;
  const through = named.length > 0 && named.at(-1)!.to === last && named.every(({ from }, i) => from === (i === 0 ? 0 : named[i - 1]!.to + 1));
  return whole(chart, (through ? named : [{ from: 0, to: last }]).flatMap(cut));
}

/** `lines` ending where a line can: a note held over an end moves it a bar on or back, and where that does not help, or a line has nothing to play, two lines are one. */
function whole(chart: Chart, lines: readonly TuneLine[]): TuneLine[] {
  const held = new Set(chart.notes.filter((n) => n.tieNext).flatMap((n) => { const end = chart.bars[n.bar]!.endTick; return n.tick + n.dur >= end ? [n.bar] : []; }));
  const out: TuneLine[] = [];
  let from = 0;
  for (const [i, { to }] of lines.entries()) {
    const next = lines[i + 1];
    // the last bar that leaves the next line one of its own
    const end = next ? [to, to + 1, to - 1].find((bar) => bar >= from && bar < next.to && !held.has(bar) && sectionHasNotes(chart, from, bar) && sectionHasNotes(chart, bar + 1, next.to)) : to;
    if (end === undefined) continue;
    out.push({ from, to: end });
    from = end + 1;
  }
  return out;
}

/** How many of a piece's `lines` the tune book, grown `step` steps, keeps: a small one the first, a grown one all; none without the book. */
export const linesKept = ({ tool }: Puzzle, step: number, lines: number): number => (tool?.id !== 'tune-book' ? 0 : step >= tool.step ? lines : 1);

/** What the end of a line brings: the next line, the end of the try, or the end of the piece. */
export type TuneTurn = 'on' | 'lost' | 'done';

/** A piece being played as a puzzle, over all its tries. Each line is judged as a chart of its own. */
export class TuneRun {
  /** The line the next try begins at: where the bookmark lies. */
  bookmark = 0;
  /** The line being played. */
  at = 0;

  constructor(private readonly chart: Chart, readonly lines: readonly TuneLine[], private readonly kept: number) {}

  /** A try begins at the bookmark. */
  begin(): void {
    this.at = this.bookmark;
  }

  get line(): TuneLine {
    return this.lines[this.at]!;
  }

  /** The bars on the staff: the line being played and the next one, so a steady hand can read on; at the end the one before it. */
  get page(): TuneLine {
    const first = Math.max(0, Math.min(this.at, this.lines.length - 2));
    return { from: this.lines[first]!.from, to: this.lines[Math.min(first + 1, this.lines.length - 1)]!.to };
  }

  /** The line was played to its end; `judged` is all the judge said of it. */
  ended(judged: readonly JudgeEvent[]): TuneTurn {
    const { from, to } = this.line, notes = this.chart.notes.filter(({ bar }) => bar >= from && bar <= to).length;
    if (judged.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong').length > slipLines(notes).silver) return 'lost';
    this.bookmark = Math.max(this.bookmark, Math.min(this.at + 1, this.kept, this.lines.length - 1));
    if (this.at === this.lines.length - 1) return 'done';
    this.at++;
    return 'on';
  }
}

/** The run of `puzzle` over `chart` (`pieceAsked`), its book grown `step` steps. */
export function tuneRun(puzzle: Puzzle, chart: Chart, step: number): TuneRun {
  const lines = linesOf(chart);
  return new TuneRun(chart, lines, linesKept(puzzle, step, lines.length));
}
