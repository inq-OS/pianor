/**
 * The clefs each hand's staff changes to where no file says them (ft_1_59 rule 2): the old books' charts were read without
 * the clef changes of their print, and a passage the game moved onto the 61 keys wants its own. The way through the piece
 * with the fewest ledger lines, a change costing as much as a few of them, so a hand changes for a passage and hardly ever
 * for a note or two. What sounds stays the same (core_09.AC90). Pure.
 */
import { withClefs, type ClefChange } from '../chart/clefs.ts';
import { ledgerLinePositions, staffPosition, type Clef } from '../chart/pitch.ts';
import type { Chart, ChartNote, ChartTrack } from '../chart/schema.ts';

/** AX-3 provisional: the weights, set by the prints of eight numbers of Czerny Op. 599 and Op. 840. */
const COST = {
  /** A strike by the ledger lines its farthest note needs: no strike, however far, pays for a change there and back alone. */
  ledgers: [0, 0.3, 1, 2.5, 4, 5],
  /** A strike this long (beats) or longer counts whole, a shorter one by its share, but never less than `least`: sixteenths are read together. */
  whole: 1, least: 0.5,
  /** A strike in the clef that is not the hand's own (treble for the right, bass for the left). */
  away: 0.3,
  /** Beginning in the other clef than the book's: no sign more, so less than a change. */
  start: 1,
  /** A change where a bar begins (or began in the rest before the note), where the hand leaps an octave or more, and after a rest; nowhere else, and never under a note held or tied over it. */
  atBar: 2.5, atLeap: 3, afterRest: 4,
} as const;
/** AX-3 provisional: a hand none of whose notes needs this many ledger lines stays in the clef its book gives it. */
const FAR = 3;

const CLEFS: readonly Clef[] = ['treble', 'bass'];
const other = (clef: Clef): Clef => (clef === 'treble' ? 'bass' : 'treble');

interface Strike { tick: number; cost: Record<Clef, number>; change: number }

const ledgersOf = (note: ChartNote, clef: Clef): number => ledgerLinePositions(staffPosition(note.spelling, clef)).length;

function strikesOf(chart: Chart, { id: track, hand }: ChartTrack): Strike[] {
  const home: Clef = hand === 'RH' ? 'treble' : 'bass';
  const notes = chart.notes.filter((n) => n.track === track).sort((a, b) => a.tick - b.tick);
  const bars = chart.bars.map((b) => b.startTick), tied = new Set<number>();
  for (const n of notes) if (n.tieNext) tied.add(n.tick + n.dur);
  const out: Strike[] = [];
  let sounding = 0, last = NaN;
  for (let i = 0; i < notes.length;) {
    const { tick } = notes[i]!, here: ChartNote[] = [];
    while (notes[i]?.tick === tick) here.push(notes[i++]!);
    const weight = Math.max(COST.least, Math.min(1, Math.min(...here.map((n) => n.dur)) / chart.ppq / COST.whole));
    const lines = (clef: Clef) => Math.max(...here.map((n) => ledgersOf(n, clef)));
    const cost = (clef: Clef) => weight * (COST.ledgers[Math.min(lines(clef), COST.ledgers.length - 1)]! + (clef === home ? 0 : COST.away));
    const free = sounding <= tick && !tied.has(tick), middle = here.reduce((sum, n) => sum + n.midi, 0) / here.length;
    const place = bars.some((bar) => bar >= Math.min(sounding, tick) && bar <= tick) ? COST.atBar : Math.abs(middle - last) >= 12 ? COST.atLeap : sounding < tick ? COST.afterRest : Infinity;
    out.push({ tick, cost: { treble: cost('treble'), bass: cost('bass') }, change: free ? place : Infinity });
    last = middle;
    sounding = Math.max(sounding, ...here.map((n) => n.tick + n.dur));
  }
  return out;
}

/** The clef of each strike of a hand on the cheapest way through them. */
function wayThrough(strikes: readonly Strike[], own: Clef): Clef[] {
  const steps: Record<Clef, Clef>[] = [];
  let sum: Record<Clef, number> = { treble: 0, bass: 0, [other(own)]: COST.start };
  strikes.forEach((s, i) => {
    const next = { ...sum }, came: Record<Clef, Clef> = { treble: 'treble', bass: 'bass' };
    for (const clef of CLEFS) {
      const from = other(clef);
      if (i > 0 && sum[from] + s.change < sum[clef]) [next[clef], came[clef]] = [sum[from] + s.change, from];
      next[clef] += s.cost[clef];
    }
    sum = next;
    steps.push(came);
  });
  let clef: Clef = sum.treble < sum.bass ? 'treble' : 'bass';
  const way: Clef[] = [];
  for (let i = strikes.length - 1; i >= 0; i--) {
    way[i] = clef;
    clef = steps[i]![clef];
  }
  return way;
}

/** The chart with a clef for every passage; one that holds clef changes already keeps them. */
export function withReadableClefs(chart: Chart): Chart {
  if (chart.clefChanges) return chart;
  const changes: ClefChange[] = [];
  for (const played of chart.tracks) {
    const { id, clef: own } = played;
    if (!chart.notes.some((n) => n.track === id && ledgersOf(n, own) >= FAR)) continue;
    const strikes = strikesOf(chart, played), way = wayThrough(strikes, own);
    way.forEach((clef, i) => {
      if (i === 0) changes.push({ track: id, tick: 0, clef });
      else if (clef !== way[i - 1]) changes.push({ track: id, tick: strikes[i]!.tick, clef });
    });
  }
  return { ...chart, ...withClefs(chart.tracks, changes) };
}
