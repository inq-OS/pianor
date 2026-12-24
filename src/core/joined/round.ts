/**
 * A round of joining notes (ft_1_91 rule 2): four bars of a tune the student knows, all of them on the staff under the slurs and
 * dots of the step, and the same bars with every note cut short, which is how the tune first sounds. Pure; the same tune, step
 * and seed give the same round.
 */
import { diatonicIndex } from '../chart/pitch.ts';
import { sliceChart, type Chart, type ChartNote } from '../chart';
import { tieLinks } from '../chart/ties.ts';
import { questTouches } from '../learn/touchQuest.ts';
import { melodyOf, type BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import type { Touch } from '../trainer/touch.ts';
import { bothHands, melodyOnly } from '../transpose/round.ts';
import type { JoinedStep } from './steps.ts';

export interface JoinedRound {
  readonly bars: BarSpan;
  /** The bars as they are to be played, with their slurs and dots. */
  readonly tune: Chart;
  /** The same notes, each cut short. */
  readonly chopped: Chart;
  /** The touch asked of each note of `tune`; null for one that asks none. */
  readonly asked: readonly (Touch | null)[];
}

/** AX-3 provisional: how much of a note is left in the chopped tune, and the fewest notes a round must ask of each touch its step has; a pair joins one note only, so two pairs are enough. */
const CHOPPED = 0.3;
const LEAST = 4;
const LEAST_PAIRS = 2;
/** The notes of one group of `pairs`: two joined, then two short. */
const GROUP = 4;

type Slur = NonNullable<Chart['slurs']>[number];
interface Marks { readonly slurs: readonly Slur[]; readonly dots: ReadonlySet<ChartNote> }

/** The round `step` can make of `bars`; null where they do not serve it. */
export function joinedRoundOf(chart: Chart, bars: BarSpan, step: JoinedStep, seed: string): JoinedRound | null {
  const four = sliceChart(chart, bars.from, bars.to), played = step.hands === 'melody' ? melodyOnly(four) : four;
  if (step.hands === 'both' && !bothHands(played)) return null;
  // a tied note is one press under two heads: cut short it would sound twice
  if (tieLinks(played, new Set(played.tracks.map((t) => t.id))).continuations.size > 0) return null;
  // time that is the player's own to bend, or notes with no time of theirs, say nothing of a hold
  if (played.notes.some((n) => n.articulations?.includes('fermata')) || (played.graces?.length ?? 0) > 0 || (played.ornaments?.length ?? 0) > 0) return null;
  const bare = withMarks(played, { slurs: [], dots: new Set() });
  const tune = withMarks(bare, marksOf(bare, step, seed)), asked = questTouches(tune);
  const askedOf = (touch: Touch) => asked.filter((a) => a === touch).length;
  if (askedOf('legato') < (step.marks === 'pairs' ? LEAST_PAIRS : LEAST) || (step.marks !== 'slurs' && askedOf('staccato') < LEAST)) return null;
  if (step.widest !== undefined && widestJoin(tune) > step.widest) return null;
  return { bars, tune, chopped: chopped(bare), asked };
}

/** `chart` with these marks and no others. */
function withMarks(chart: Chart, { slurs, dots }: Marks): Chart {
  return {
    ...chart,
    notes: chart.notes.map((n) => { const plain = { ...n }; delete plain.articulations; return dots.has(n) ? { ...plain, articulations: ['staccato' as const] } : plain; }),
    slurs: slurs.map((s) => ({ ...s })),
  };
}

/** The slurs and dots of the step over the bare tune. */
function marksOf(chart: Chart, step: JoinedStep, seed: string): Marks {
  const melody = melodyOf(chart), halves = [[0, 1], [2, 3]] as const;
  if (melody === null) return { slurs: [], dots: new Set() };
  switch (step.marks) {
    case 'slurs':
      return { slurs: chart.tracks.flatMap((t) => halves.flatMap((bars) => slurOver(chart, t.id, bars))), dots: new Set() };
    case 'apart':
      return { slurs: halves.flatMap((bars) => slurOver(chart, melody, bars)), dots: new Set(chart.notes.filter((n) => n.track !== melody && short(chart, n))) };
    case 'halves': {
      const first = new Random(`joined#${seed}`).pick([0, 1] as const), short_ = halves[first === 0 ? 1 : 0];
      return { slurs: slurOver(chart, melody, halves[first]), dots: new Set(chart.notes.filter((n) => n.bar >= short_[0] && n.bar <= short_[1] && short(chart, n))) };
    }
    case 'pairs':
      return pairs(chart, melody);
  }
}

/** A dot stands on a note of a beat or less: a long one struck short is no longer the tune. */
const short = (chart: Chart, n: ChartNote): boolean => n.dur <= chart.ppq;

/** Slurs over the notes of `track` in `bars`, a new one after a rest and where a key comes again: the finger must lift there, and a slur between two notes of one key would read as a tie. */
function slurOver(chart: Chart, track: string, [from, to]: readonly [number, number]): Slur[] {
  const line = chart.notes.filter((n) => n.track === track && n.bar >= from && n.bar <= to).sort((a, b) => a.tick - b.tick), slurs: Slur[] = [];
  let first = 0;
  line.forEach((n, i) => {
    const next = line[i + 1];
    if (next && next.midi !== n.midi && next.tick === n.tick + n.dur && next.voice === n.voice) return;
    if (i > first) slurs.push({ track, voice: n.voice, startTick: line[first]!.tick, endTick: n.tick });
    first = i + 1;
  });
  return slurs;
}

/** Two joined and two short, over every four notes of one length that follow each other from a beat inside a bar. */
function pairs(chart: Chart, melody: string): Marks {
  const line = chart.notes.filter((n) => n.track === melody).sort((a, b) => a.tick - b.tick);
  const slurs: Slur[] = [], dots = new Set<ChartNote>();
  for (let i = 0; i + GROUP <= line.length;) {
    const four = line.slice(i, i + GROUP), [a, b] = four as [ChartNote, ChartNote];
    const even = four.every((n, k) => n.dur === a.dur && n.bar === a.bar && n.tick === a.tick + k * a.dur);
    const onBeat = (a.tick - chart.bars[a.bar]!.startTick) % chart.ppq === 0;
    if (!even || !onBeat || !short(chart, a) || a.midi === b.midi) { i += 1; continue; }
    slurs.push({ track: melody, voice: a.voice, startTick: a.tick, endTick: b.tick });
    for (const n of four.slice(2)) dots.add(n);
    i += GROUP;
  }
  return { slurs, dots };
}

/** The widest way between two notes that are joined, in staff steps. */
function widestJoin(chart: Chart): number {
  const line = [...chart.notes].sort((a, b) => a.tick - b.tick), joins = chart.slurs ?? [];
  return Math.max(0, ...line.slice(1).map((n, i) => {
    const before = line[i]!;
    return joins.some((s) => s.startTick <= before.tick && n.tick <= s.endTick) ? Math.abs(diatonicIndex(n.spelling) - diatonicIndex(before.spelling)) : 0;
  }));
}

/** `tune` with nothing left of each note but its beginning. */
function chopped(tune: Chart): Chart {
  return { ...tune, notes: tune.notes.map((n) => ({ ...n, dur: Math.max(1, Math.round(n.dur * CHOPPED)) })) };
}

/** One round of `step` from the bars open in a tune, drawn by `seed`; null when none of them serves it. */
export function joinedRound(chart: Chart, spans: readonly BarSpan[], step: JoinedStep, seed: string): JoinedRound | null {
  for (const bars of new Random(`joined-bars#${seed}`).shuffle(spans)) {
    const round = joinedRoundOf(chart, bars, step, seed);
    if (round) return round;
  }
  return null;
}
