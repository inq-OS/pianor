/**
 * The lamp technician's asking (ft_1_83 rule 1): a lullaby played softly. The student plays a line as they always do (*mf*), and
 * then softly (*p*); soft is told against their own touch in that first line, so it holds on any keyboard and for any hand. The
 * first round asks a line, the second another, the third the whole tune, soft from its second line to the end. Pure.
 */
import { chartSchema, sliceChart, type Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import { median } from '../median';
import { pageNeeds } from './evening.ts';

/** `AX-3 provisional:` a line's bars; a key is soft when no louder than this share of the student's usual loudness; one as quiet as `always` is soft whatever the usual is. */
export const SOFT_RULES = { line: 4, share: 0.75, always: 0.12 };

export interface SoftRound {
  readonly piece: string;
  readonly bars: { readonly from: number; readonly to: number };
  readonly tune: Chart;
  /** The first note to be played softly, by its index in `tune`: the ones before it are the student's own touch. */
  readonly softFrom: number;
}

/** `parts` one after another as one chart, the first note of each marked with its dynamic. */
function joined(id: string, parts: readonly { readonly chart: Chart; readonly dynamic: 'mf' | 'p' }[]): Chart {
  const first = parts[0]!.chart;
  let ticks = 0, count = 0;
  const moved = parts.map(({ chart, dynamic }) => {
    const at = ticks, bar = count;
    ticks += chart.bars.at(-1)!.endTick;
    count += chart.bars.length;
    return {
      notes: chart.notes.map((n, i) => ({ ...n, tick: n.tick + at, bar: n.bar + bar, ...(i === 0 ? { dynamic } : {}) })),
      rests: chart.rests.map((r) => ({ ...r, tick: r.tick + at, bar: r.bar + bar })),
      bars: chart.bars.map((b, i) => ({ index: bar + i, startTick: b.startTick + at, endTick: b.endTick + at })),
    };
  });
  const notes = moved.flatMap((m) => m.notes), midis = notes.map((n) => n.midi);
  return chartSchema.parse({
    ...first, id, chords: undefined, dynamicsBefore: undefined, directions: undefined, clefChanges: undefined, slurs: undefined, phrases: [], notes,
    rests: moved.flatMap((m) => m.rests), bars: moved.flatMap((m) => m.bars), range: { low: Math.min(...midis), high: Math.max(...midis) },
  });
}

/** The round after `round` counted ones. A chart of its own: the asking is no play of the part. */
export function softRound(tune: Chart, round: number): SoftRound {
  const { line } = SOFT_RULES, half = Math.ceil(tune.bars.length / 2);
  const own = round === 1 ? half : 0, plain = sliceChart(tune, own, own + line - 1);
  const soft = round < 2 ? plain : sliceChart(tune, line, tune.bars.length - 1);
  const chart = joined(`${tune.id}#asked-${Math.min(round, 2) + 1}`, [{ chart: plain, dynamic: 'mf' }, { chart: soft, dynamic: 'p' }]);
  return { piece: tune.id, bars: { from: own, to: round < 2 ? own + line - 1 : tune.bars.length - 1 }, tune: chart, softFrom: plain.notes.length };
}

/** How a key was struck for a note: how loud (0 to 1; null from keys that have no touch, core_23 rule 2), and whether it was the first key tried. */
export interface Struck {
  readonly loudness: number | null;
  readonly first: boolean;
}

export interface Softness {
  /** The student's own touch, the middle loudness of the notes before the soft ones; null while it is not known. */
  readonly usual: number | null;
  /** The loudest a soft key may be; null while the student's own touch is not known. */
  readonly limit: number | null;
  /** The soft notes struck softly at the first key, softly after a wrong one (`late`), and too loud, by index. */
  readonly soft: ReadonlySet<number>;
  readonly late: ReadonlySet<number>;
  readonly loud: ReadonlySet<number>;
  /** The soft notes that came right at the first key and softly enough. A key that has no touch is never held to it. */
  readonly right: number;
  readonly of: number;
  readonly counts: boolean;
}

/** The round as played so far, `struck` by the note's index. */
export function softness({ tune, softFrom }: Pick<SoftRound, 'tune' | 'softFrom'>, struck: ReadonlyMap<number, Struck>): Softness {
  // a keyboard whose touch is switched off sends the same for every press: that says nothing of how it was struck
  const loudnesses = new Set([...struck.values()].flatMap(({ loudness }) => loudness ?? [])), begun = [...struck.keys()].some((i) => i >= softFrom);
  const touch = !begun || loudnesses.size > 1;
  const usual = !touch ? null : median([...struck].flatMap(([i, { loudness }]) => (i < softFrom && loudness !== null ? [loudness] : [])));
  const limit = usual === null ? null : Math.max(SOFT_RULES.always, usual * SOFT_RULES.share);
  const soft = new Set<number>(), late = new Set<number>(), loud = new Set<number>();
  for (const [i, { loudness, first }] of struck) {
    if (i < softFrom) continue;
    const quiet = limit === null || loudness === null || loudness <= limit;
    (!quiet ? loud : first ? soft : late).add(i);
  }
  // a note tied on from another is held, not struck
  const of = buildSteps(tune).flatMap((step) => step.noteIndices).filter((i) => i >= softFrom).length;
  return { usual, limit, soft, late, loud, right: soft.size, of, counts: soft.size >= pageNeeds(of) };
}
