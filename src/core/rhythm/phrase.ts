/**
 * Longer rhythms (ft_1_78 rule 2): a bar of the trainer with others around it, two or four in a row asked as one, and how long a
 * round's rhythms are and in which meter. Pure.
 */
import { pulseTicks, pulsesPerBar, PPQ } from '../chart';
import type { Random } from '../random';
import { cellIdOf } from '../templates';
import { metersAt, tapsIn, type RhythmBar, type RhythmLength } from './bars.ts';
import type { RhythmMeter } from './meters.ts';
import { RHYTHM_TRAINER, type RhythmBars } from './progress.ts';

/** `AX-3 provisional:` the bars around the one that holds what is new ask no more than so many keys, where there are such. */
const FILL_TAPS = 6;
/** `AX-3 provisional:` how often a sound is tied on into the next bar, once ties are known. */
const TIED_ON = 0.25;
/** Values shorter than an eighth keep to two bars, so the notes on the one line stay big. */
const QUICK = PPQ / 2;

/** The meter of a round about `level`: the one asked for, if the level has bars in it; else 4/4 or, as often, one of the others. */
export function drawnMeter(bars: readonly RhythmBar[], level: number, wanted: RhythmMeter | undefined, random: Random): RhythmMeter {
  const [common, ...others] = metersAt(bars, level);
  if (wanted === common || others.some((m) => m === wanted)) return wanted!;
  return others.length > 0 && random.chance(RHYTHM_TRAINER.otherMeters) ? random.pick(others) : common!;
}

/**
 * The bars of a step's two rhythms: the number asked for; else the first is one bar and the second as long as the level's,
 * two bars and later four. A meter of two beats asks two bars at least, since one is over before it is a rhythm.
 */
export function lengthsOf(level: number, bar: RhythmBar['meter'], wanted: RhythmBars | undefined): [RhythmBars, RhythmBars] {
  const { twoBarsFrom, fourBarsFrom } = RHYTHM_TRAINER, least: RhythmBars = pulsesPerBar(bar) < 3 ? 2 : 1;
  const longest: RhythmBars = level >= fourBarsFrom ? 4 : level >= twoBarsFrom ? 2 : 1;
  return wanted === undefined ? [least, longest > least ? longest : least] : [wanted, wanted];
}

/** Whether a bar ends a rhythm well: on a sound of a beat at least. */
const closes = ({ lengths, meter }: RhythmBar): boolean => !lengths.at(-1)!.rest && lengths.at(-1)!.ticks >= pulseTicks(meter);

/** Whether a bar's last sound starts on a beat, so that tied on it is no syncopation. */
function endsOnBeat({ lengths, meter }: RhythmBar): boolean {
  const last = lengths.at(-1)!, at = lengths.slice(0, -1).reduce((sum, l) => sum + l.ticks, 0);
  return !last.rest && lengths.at(-2)?.tie !== true && at % pulseTicks(meter) === 0;
}

/**
 * `bar` as a rhythm of `count` bars: beside another, before it or, where `bar` ends well, after it; or of four, itself, one, itself
 * again and a last. The others are of `known`, its own meter's bars: easier ones where there are such, so only `bar` holds what is
 * new, and the last ends on a sound of a beat at least where one does.
 */
export function phraseOf(bar: RhythmBar, count: RhythmBars, known: readonly RhythmBar[], random: Random): RhythmBar {
  const quick = (b: RhythmBar) => b.lengths.some((l) => l.ticks < QUICK);
  const most = count === 4 && quick(bar) ? 2 : count;
  if (most === 1) return bar;
  const others = known.filter((b) => b.id !== bar.id && tapsIn(b.lengths) <= FILL_TAPS && (most === 2 || !quick(b)));
  const below = others.filter((b) => b.level < bar.level), easy = below.length > 0 ? below : others;
  const pick = (from: readonly RhythmBar[]) => (from.length > 0 ? random.weighted(from.map((b) => [b, b.weight] as const)) : bar);
  // the easiest that ends well: an easier one, else `bar` itself, else any
  const ends = easy.filter(closes), endsWithBar = closes(bar) && (ends.length === 0 || random.chance(0.5));
  const last = ends.length > 0 ? pick(ends) : closes(bar) ? bar : pick(others.filter(closes));
  const row = most === 4 ? [bar, pick(easy.filter((b) => b !== last)), bar, last] : endsWithBar ? [pick(easy), bar] : [bar, last];
  const ties = known.some((b) => b.lengths.some((l) => l.tie));
  const lengths = row.flatMap((b, i): readonly RhythmLength[] => {
    const next = row[i + 1];
    if (!next || !ties || next.lengths[0]!.rest || next.lengths[0]!.tie || !endsOnBeat(b) || !random.chance(TIED_ON)) return b.lengths;
    return [...b.lengths.slice(0, -1), { ...b.lengths.at(-1)!, tie: true }];
  });
  return { id: cellIdOf(bar.meter, lengths), meter: bar.meter, lengths, level: Math.max(...row.map((b) => b.level)), weight: bar.weight };
}
