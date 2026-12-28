/**
 * The clefs each hand's staff changes to where no file says them (ft_1_59 rule 2): the old books' charts were read without
 * the clef changes of their print, and a passage the game moved onto the 61 keys wants its own. The way through the piece
 * with the fewest ledger lines, a change costing as much as a few of them, so a hand changes for a passage and not for a
 * note. What sounds stays the same (core_09.AC90). Pure.
 */
import { withClefs, type ClefChange } from '../chart/clefs.ts';
import { ledgerLinePositions, staffPosition, type Clef } from '../chart/pitch.ts';
import type { Chart, ChartNote, ChartTrack } from '../chart/schema.ts';

/** AX-3 provisional: the weights, set by the prints of Czerny Op. 599 and Op. 840. */
const COST = {
  /** A strike by the ledger lines its farthest note needs; every line more costs `more`. */
  ledgers: [0, 0.3, 1, 2.5], more: 2,
  /** A strike this long (beats) or longer counts whole, a shorter one by its share, but never less than `least`: sixteenths are read together. */
  whole: 1, least: 0.5,
  /** A strike in the clef that is not the hand's own (treble for the right, bass for the left). */
  away: 0.3,
  /** A change where a bar begins, after a rest inside a bar, and where the notes run on. */
  atBar: 2.5, afterRest: 4, inside: 8,
  /** A change under a note that is held or tied over it. */
  held: 12,
} as const;

const CLEFS: readonly Clef[] = ['treble', 'bass'];

interface Strike { tick: number; end: number; cost: Record<Clef, number>; change: number }

function strikesOf(chart: Chart, { id: track, hand }: ChartTrack): Strike[] {
  const home: Clef = hand === 'RH' ? 'treble' : 'bass';
  const notes = chart.notes.filter((n) => n.track === track).sort((a, b) => a.tick - b.tick);
  const bars = new Set(chart.bars.map((b) => b.startTick)), tied = new Set<number>();
  for (const n of notes) if (n.tieNext) tied.add(n.tick + n.dur);
  const out: Strike[] = [];
  let sounding = 0;
  for (let i = 0; i < notes.length;) {
    const { tick } = notes[i]!, here: ChartNote[] = [];
    while (notes[i]?.tick === tick) here.push(notes[i++]!);
    const weight = Math.max(COST.least, Math.min(1, Math.min(...here.map((n) => n.dur)) / chart.ppq / COST.whole));
    const lines = (clef: Clef) => Math.max(...here.map((n) => ledgerLinePositions(staffPosition(n.spelling, clef)).length));
    const read = (n: number) => COST.ledgers[n] ?? COST.ledgers.at(-1)! + COST.more * (n - COST.ledgers.length + 1);
    const cost = (clef: Clef) => weight * (read(lines(clef)) + (clef === home ? 0 : COST.away));
    const place = bars.has(tick) ? COST.atBar : sounding < tick ? COST.afterRest : COST.inside;
    out.push({ tick, end: 0, cost: { treble: cost('treble'), bass: cost('bass') }, change: place + (sounding > tick || tied.has(tick) ? COST.held : 0) });
    sounding = Math.max(sounding, ...here.map((n) => n.tick + n.dur));
  }
  return out;
}

/** The clef of each strike of a hand on the cheapest way through them. */
function wayThrough(strikes: readonly Strike[]): Clef[] {
  const from: Record<Clef, Clef>[] = [];
  let sum: Record<Clef, number> = { treble: 0, bass: 0 };
  strikes.forEach((s, i) => {
    const next = { ...sum }, came: Record<Clef, Clef> = { treble: 'treble', bass: 'bass' };
    for (const clef of CLEFS) {
      const other = clef === 'treble' ? 'bass' : 'treble';
      if (i > 0 && sum[other] + s.change < sum[clef]) [next[clef], came[clef]] = [sum[other] + s.change, other];
      next[clef] += s.cost[clef];
    }
    sum = next;
    from.push(came);
  });
  let clef: Clef = sum.treble < sum.bass ? 'treble' : 'bass';
  const way: Clef[] = [];
  for (let i = strikes.length - 1; i >= 0; i--) {
    way[i] = clef;
    clef = from[i]![clef];
  }
  return way;
}

/** The chart with a clef for every passage; one that holds clef changes already keeps them. */
export function withReadableClefs(chart: Chart): Chart {
  if (chart.clefChanges) return chart;
  const changes: ClefChange[] = [];
  for (const played of chart.tracks) {
    const { id } = played, strikes = strikesOf(chart, played), way = wayThrough(strikes);
    way.forEach((clef, i) => {
      if (i === 0) changes.push({ track: id, tick: 0, clef });
      else if (clef !== way[i - 1]) changes.push({ track: id, tick: strikes[i]!.tick, clef });
    });
  }
  return { ...chart, ...withClefs(chart.tracks, changes) };
}
