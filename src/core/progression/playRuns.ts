import type { BarPlay, HandBar, PlaySummary } from './practiceLog';

/**
 * Runs of a piece's whole-piece bars in the practice log (core_10, core_12), shared by the log's cap (`appendBarPlays`) and
 * the evaluator (`playResultsFromLog`), so both cut the log into plays the same way. Pure.
 */

/** A run of bars of one play, and how many times it went back to an earlier bar and played on from there. */
export interface BarRun {
  readonly bars: readonly BarPlay[];
  readonly restarts: number;
}

/**
 * The bar after `before` in the same play: the same mode and tempo, and either the next bar or a bar played again (an
 * earlier bar, not the first: a play started again from a bar, core_03 rule 8). A bar 0 always starts a new play, and a
 * bar ahead of the next one is a skip, which breaks the play.
 */
function goesOn(before: BarPlay, b: BarPlay): 'next' | 'back' | null {
  if (before.mode !== b.mode || before.tempoPercent !== b.tempoPercent) return null;
  if (b.bar === before.bar + 1) return 'next';
  if (b.bar > 0 && b.bar <= before.bar) return 'back';
  return null;
}

/**
 * The whole-piece bars (no section) of `piece` in `bars`, cut into runs, oldest first. With `barCount` a run also ends at the
 * piece's last bar, so a play started again from a later bar right after a whole play is a new run (the log's cap has no bar
 * count and joins them: AX-3 provisional, it needs a run of the whole piece followed at once by such a start).
 */
export function barRuns(bars: readonly BarPlay[], piece: string, barCount?: number): BarRun[] {
  const runs: { bars: BarPlay[]; restarts: number }[] = [];
  let before: BarPlay | undefined;
  for (const b of bars) {
    if (b.pieceId !== piece || b.section !== null) continue;
    const step = before === undefined || before.bar === (barCount ?? 0) - 1 ? null : goesOn(before, b);
    if (step === null) runs.push({ bars: [b], restarts: 0 });
    else {
      const run = runs[runs.length - 1]!;
      run.bars.push(b);
      if (step === 'back') run.restarts += 1;
    }
    before = b;
  }
  return runs;
}

/**
 * The notes on time of a bar (core_12: the one meaning of timing in the play score): in Tempo mode the hands' notes on time
 * when the hands hold every note of the bar; a bar kept before the hands (or with notes of no hand) falls back to its timing
 * score over its notes. Wait mode has none.
 */
export function barOnTime(b: BarPlay): number {
  if (b.mode !== 'tempo') return 0;
  const shares = b.hands ? [b.hands.LH, b.hands.RH].filter((h): h is HandBar => h !== undefined) : [];
  const counted = shares.length > 0 && shares.every((h) => h.onTime !== undefined) && shares.reduce((n, h) => n + h.notes, 0) === b.notes;
  if (counted) return shares.reduce((n, h) => n + h.onTime!, 0);
  return ((b.timing ?? 0) * b.notes) / 100;
}

type Sums = { n: number; sum: number; sumSq: number };
const addSums = (a: Sums | undefined, b: Sums | undefined): Sums | undefined =>
  a === undefined ? b : b === undefined ? a : { n: a.n + b.n, sum: a.sum + b.sum, sumSq: a.sumSq + b.sumSq };

/** One hand's shares of a run summed; undefined when the hand played no bar of it. */
function sumHand(shares: readonly HandBar[]): HandBar | undefined {
  if (shares.length === 0) return undefined;
  let out: HandBar = { notes: 0, firstTry: 0 };
  for (const h of shares) {
    const onTime = h.onTime === undefined ? out.onTime : (out.onTime ?? 0) + h.onTime;
    const onsets = addSums(out.onsets, h.onsets);
    const intervals = addSums(out.intervals, h.intervals);
    out = {
      notes: out.notes + h.notes,
      firstTry: out.firstTry + h.firstTry,
      ...(onTime !== undefined ? { onTime } : {}),
      ...(onsets !== undefined ? { onsets } : {}),
      ...(intervals !== undefined ? { intervals } : {}),
    };
  }
  return out;
}

/** A run of bars folded into a play summary, in the mode and tempo of its last bar. */
export function summarize(run: BarRun): PlaySummary {
  const { bars } = run;
  const end = bars[bars.length - 1]!;
  const summary: PlaySummary = {
    at: end.at,
    pieceId: end.pieceId,
    mode: end.mode,
    tempoPercent: end.tempoPercent,
    lastBar: end.bar,
    notes: bars.reduce((n, b) => n + b.notes, 0),
    firstTry: bars.reduce((n, b) => n + b.firstTry, 0),
    onTime: bars.reduce((n, b) => n + barOnTime(b), 0),
    clean: bars.every((b) => b.firstTry === b.notes && b.misses.length === 0),
    restarts: run.restarts,
    ...(bars.some((b) => b.auto) ? { auto: true as const } : {}),
  };
  if (bars.some((b) => b.hands === undefined)) return summary;
  const hands: NonNullable<PlaySummary['hands']> = {};
  for (const key of ['LH', 'RH'] as const) {
    const sum = sumHand(bars.map((b) => b.hands![key]).filter((h): h is HandBar => h !== undefined));
    if (sum !== undefined) hands[key] = sum;
  }
  return { ...summary, hands };
}
