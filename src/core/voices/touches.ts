/**
 * The habits that touch the tune's own notes (ft_1_82 rule 20): a quick note into one, a turn or a trill on one, one leaned on
 * or bent up to. Where they come is what players were found to do: into a leap sooner than into a step, on long notes, and
 * never on every note there would be time for. Pure.
 */
import type { Random } from '../random.ts';
import type { FigureNote } from './figure.ts';
import type { Touch } from './habitNames.ts';
import { endOf, HABIT_RULES } from './habitRules.ts';

/** A note of the tune and its neighbours; the first has none before it, the last none after. */
interface Spot { readonly n: FigureNote; readonly before: FigureNote | undefined; readonly next: FigureNote | undefined }

interface Way {
  readonly most: number;
  /** How likely it is on this note, 0 where it does not fit. */
  readonly likely: (spot: Spot) => number;
  /** The note as it is then played; what begins before it is cut out of the note before. */
  readonly play: (spot: Spot, random: Random) => readonly FigureNote[];
}

/** The note of `scale` next to `midi`, up or down. */
const beside = (scale: readonly number[], midi: number, up: boolean) => (up ? scale.find((m) => m > midi) : scale.filter((m) => m < midi).at(-1));

/** One quick note `seconds` before `n`, joined to it, and to the note before where that one lasts so long. */
const into = ({ n, before }: Spot, midi: number, seconds: number, level: number): FigureNote[] => [
  { at: n.at - seconds, length: seconds, midi, level: n.level * level, slur: endOf(before!) >= n.at - seconds - 0.01 && before!.midi !== midi },
  { ...n, slur: true },
];

function waysOver(scale: readonly number[]): Record<Touch, Way> {
  const { turn, trill, grace, lean, pass, tongue, bend } = HABIT_RULES;
  const between = ({ n, before }: Spot) => (before && [3, 4].includes(before.midi - n.midi) ? beside(scale, n.midi, true) : undefined);
  const shaken = (n: FigureNote, times: number, one: number): FigureNote[] => {
    const above = beside(scale, n.midi, true)!, quick = 2 * times;
    const shake = Array.from({ length: quick }, (_, k) => ({ at: n.at + k * one, length: one, midi: k % 2 === 0 ? n.midi : above, level: n.level * (k % 2 === 0 ? 1 : 0.8), slur: k > 0 || n.slur }));
    return [...shake, { ...n, at: n.at + quick * one, length: n.length - quick * one, slur: true }];
  };
  return {
    turn: { most: turn.most, likely: ({ n, before }) => (before && n.length >= turn.least && beside(scale, n.midi, true) !== undefined ? turn.each : 0), play: ({ n }) => shaken(n, 1, turn.grace) },
    // on a long note that leads on by a step
    trill: { most: trill.most, likely: ({ n, next }) => (next && Math.abs(next.midi - n.midi) <= 2 && n.length >= trill.least && beside(scale, n.midi, true) !== undefined ? trill.each : 0), play: ({ n }) => shaken(n, trill.times, trill.shake) },
    grace: {
      most: grace.most,
      likely: ({ n, before }) => {
        if (!before || n.at - before.at < grace.least || beside(scale, n.midi, false) === undefined) return 0;
        const way = Math.abs(n.midi - before.midi);
        return way === 0 ? grace.again : way <= 2 ? grace.step : grace.leap;
      },
      play: (spot, random) => {
        const below = beside(scale, spot.n.midi, false)!, above = beside(scale, spot.n.midi, true) ?? below;
        const [first, other] = random.chance(grace.below) ? [below, above] : [above, below];
        // the key just left would only be held a little longer
        return into(spot, first === spot.before!.midi ? other : first, grace.before, grace.level);
      },
    },
    // the one touch that keeps the tune waiting: the note leaned on has the beat
    lean: {
      most: lean.most,
      likely: ({ n, before }) => (before && n.length >= lean.least && n.length > before.length && beside(scale, n.midi, true) !== undefined ? lean.each : 0),
      play: ({ n }) => {
        const long = Math.min(n.length * lean.share, lean.longest);
        return [{ ...n, length: long, midi: beside(scale, n.midi, true)! }, { ...n, at: n.at + long, length: n.length - long, level: n.level * lean.after, slur: true }];
      },
    },
    // the note between two of a falling third
    pass: { most: pass.most, likely: (spot) => (between(spot) !== undefined && between(spot)! < spot.before!.midi && spot.n.at - spot.before!.at >= pass.least ? pass.each : 0), play: (spot) => into(spot, between(spot)!, pass.before, pass.level) },
    // struck three times, as a signal is
    tongue: {
      most: tongue.most,
      likely: ({ n }) => (n.length >= tongue.least ? tongue.each : 0),
      play: ({ n }) => [0, 1, 2].map((k) => ({ ...n, at: n.at + k * tongue.stroke, length: k < 2 ? tongue.stroke * 0.8 : n.length - 2 * tongue.stroke, level: n.level * (k < 2 ? 0.8 : 1), slur: k === 0 && n.slur })),
    },
    // with a breath of its own
    bend: { most: bend.most, likely: ({ n, before }) => (n.length >= bend.least && (!before || before.midi < n.midi) ? bend.each : 0), play: ({ n }) => [{ ...n, slur: false, slide: bend.by }] },
  };
}

/** `line` with its first `count` notes, the tune's, touched in the ways `kinds`, each note in one way at most; and which of them there was room for. */
export function touched(line: readonly FigureNote[], count: number, kinds: readonly Touch[], scale: readonly number[], random: Random): { notes: FigureNote[]; did: Touch[] } {
  const ways = waysOver(scale);
  const tune = line.slice(0, count);
  const spots = tune.map((n, i): Spot => ({ n, before: tune[i - 1], next: line[i + 1] }));
  const taken = new Map<number, readonly FigureNote[]>();
  const did: Touch[] = [];
  for (const kind of kinds) {
    const { most, likely, play } = ways[kind];
    let left = most;
    // the longest first: a touch is for the notes that have time for it; but a signal is given where the tune begins
    const order = spots.map((_, i) => i).sort((a, b) => (kind === 'tongue' ? 0 : tune[b]!.length - tune[a]!.length) || a - b);
    if (kind === 'tongue') order.splice(0, Infinity, ...order.filter((i) => likely(spots[i]!) > 0).slice(0, 1));
    for (const i of order) {
      const chance = left > 0 && !taken.has(i) ? likely(spots[i]!) : 0;
      if (chance === 0 || !random.chance(chance)) continue;
      taken.set(i, play(spots[i]!, random));
      left--;
    }
    if (left < most) did.push(kind);
  }
  const notes: FigureNote[] = [];
  line.forEach((n, i) => {
    const played = taken.get(i) ?? [n], last = notes.at(-1);
    if (last && endOf(last) > played[0]!.at && played[0]!.at < n.at) notes[notes.length - 1] = { ...last, length: played[0]!.at - last.at };
    notes.push(...played);
  });
  return { notes, did };
}
