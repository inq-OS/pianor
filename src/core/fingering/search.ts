/**
 * The best fingering of one hand's part (ft_1_30): a minimum-cost path through the fingerings of every onset, found by
 * dynamic programming (Viterbi): for each onset and each way to put fingers on its keys, the cheapest way to get there
 * from the start. Like a trellis decoder: the states are the stances of one onset (its fingers, 5 ways for a single note and
 * at most 10 for a chord, each with a few places of the hand), the branch metric is `transitionCost`, `placeCost` and the
 * stance's own cost, and the survivor path is the fingering. Linear in the number of onsets. Pure.
 */
import { FINGERS, handPlaces, placeCost, reachCost, REST_RELIEF, REST_TICKS, sliceCost, transitionCost, type Finger, type FingerHand, type Placed } from './costs.ts';

/** One onset of one hand: the keys struck together, lowest first. Times in ticks. */
export interface FingerSlice {
  pitches: readonly number[];
  start: number;
  /** When the last of its keys is let go. */
  end: number;
  /** The finger the author wrote on each key, if any; kept as written. */
  fixed?: readonly (Finger | undefined)[];
  /** A finger the level's hand position names for each key, if any (`fingerings` in the levels table): preferred. */
  preferred?: readonly (Finger | undefined)[];
  /** The finger each key has where the same bar is played elsewhere in the part (`steadyFingering`): preferred. */
  before?: readonly (Finger | undefined)[];
  /** The key is tied from the same key in the onset before (not struck again): it keeps that finger. */
  tied?: readonly boolean[];
  /**
   * The key is only held on from before, no note of this onset (it is `tied` too): it keeps its finger, so no other key gets
   * it and the hand's order holds, and it costs nothing else.
   */
  held?: readonly boolean[];
  /**
   * The author wrote a finger where the hand has time to be lifted and set down anew (a phrase begins, or the note before
   * was long): the move into this slice costs nothing, however far or with the same finger.
   */
  setDown?: boolean;
}

export interface FingeringResult {
  /** The fingers of each slice, one per key; null for a slice no fingering fits (over five keys, or written fingers that clash). */
  fingers: (Finger[] | null)[];
  /** The total cost: the sum of `steps`. */
  cost: number;
  /** What each slice adds: its own cost and the move into it. A measure of where the hand works hardest. */
  steps: number[];
}

/** Points for each key not on the finger the level's hand position names. AX-3 provisional. */
export const POSITION_BIAS = 3;
/** Points for each key not on the finger it has in the same bar elsewhere (`FingerSlice.before`). AX-3 provisional. */
export const RETURN_BIAS = 5;
/** Points for a tied key that changes finger (a silent substitution; the search avoids it). */
export const TIE_CHANGE = 200;
/**
 * Points, on top of the move's own, for one finger on two neighbouring keys (a step apart) in a row: the hand would hop
 * where the next finger lies ready. Without it a long stretch of `POSITION_BIAS` outweighs the hop. Eased after a rest like
 * any other move. AX-3 provisional.
 */
export const SAME_FINGER_STEP = 20;

/** Every way to put `k` different fingers on `k` keys in the hand's order (right: low key low finger; left: mirrored). */
function makePlacings(hand: FingerHand, k: number): readonly (readonly Finger[])[] {
  const out: Finger[][] = [];
  const pick = (from: number, chosen: Finger[]) => {
    if (chosen.length === k) {
      out.push(hand === 'RH' ? [...chosen] : [...chosen].reverse());
      return;
    }
    for (let i = from; i < FINGERS.length; i++) pick(i + 1, [...chosen, FINGERS[i]!]);
  };
  pick(0, []);
  return out;
}

/** The placings depend only on the hand and the number of keys, so each is made once (the search asks for them at every onset). */
const placingsMade = new Map<string, readonly (readonly Finger[])[]>();
function placings(hand: FingerHand, k: number): readonly (readonly Finger[])[] {
  const key = `${hand}${k}`;
  let made = placingsMade.get(key);
  if (!made) placingsMade.set(key, (made = makePlacings(hand, k)));
  return made;
}

/** A hand has a finger for each of its keys. */
const playable = (slice: FingerSlice): boolean => slice.pitches.length > 0 && slice.pitches.length <= FINGERS.length;

function statesOf(hand: FingerHand, slice: FingerSlice): readonly (readonly Finger[])[] {
  const k = slice.pitches.length;
  if (!playable(slice)) return [];
  const all = placings(hand, k);
  const fixed = slice.fixed;
  if (!fixed || fixed.every((f) => f === undefined)) return all;
  return all.filter((p) => p.every((f, i) => fixed[i] === undefined || fixed[i] === f));
}

/** How many keys a slice strikes, those only held on left out. */
export const struckKeys = ({ pitches, held }: FingerSlice): number => pitches.filter((_, i) => !held?.[i]).length;

/** The keys struck in a slice and their fingers, those only held on left out. */
function struck({ pitches, held }: FingerSlice, fingers: readonly Finger[]): Placed {
  if (!held?.some(Boolean)) return { pitches, fingers };
  return { pitches: pitches.filter((_, i) => !held[i]), fingers: fingers.filter((_, i) => !held[i]) };
}

/** What a slice with these fingers costs on its own: its fingers, keys off the hand position's fingers, and keys off the fingers they had before. */
function ownCost(hand: FingerHand, slice: FingerSlice, fingers: readonly Finger[]): number {
  let points = sliceCost(hand, struck(slice, fingers));
  slice.preferred?.forEach((f, i) => {
    if (f !== undefined && f !== fingers[i]) points += POSITION_BIAS;
  });
  slice.before?.forEach((f, i) => {
    if (f !== undefined && f !== fingers[i]) points += RETURN_BIAS;
  });
  return points;
}

/** What the fingers' move from the slice before costs, a tied key that changes finger and one finger on two neighbouring keys included. */
function moveCost(hand: FingerHand, prev: { slice: FingerSlice; fingers: readonly Finger[] }, slice: FingerSlice, fingers: readonly Finger[]): number {
  const from = struck(prev.slice, prev.fingers);
  const to = struck(slice, fingers);
  let points = transitionCost(hand, from, to, Math.max(0, slice.start - prev.slice.end));
  if (to.fingers.length === 1 && from.fingers.length === 1 && to.fingers[0] === from.fingers[0]) {
    const apart = Math.abs(to.pitches[0]! - from.pitches[0]!);
    if (apart === 1 || apart === 2) points += SAME_FINGER_STEP * (slice.start - prev.slice.end >= REST_TICKS ? REST_RELIEF : 1);
  }
  slice.tied?.forEach((tied, i) => {
    if (!tied) return;
    const before = prev.slice.pitches.indexOf(slice.pitches[i]!);
    if (before >= 0 && prev.fingers[before] !== fingers[i]) points += TIE_CHANGE;
  });
  return points;
}

/** One way to play a slice: the fingers on its keys and the white key the thumb lies over (`handPlaces`), with their own cost. */
interface Stance {
  fingers: readonly Finger[];
  /** The fingering's index among `placings`. */
  placing: number;
  place: number;
  own: number;
}

function stancesOf(hand: FingerHand, slice: FingerSlice, all: readonly (readonly Finger[])[] = statesOf(hand, slice)): Stance[] {
  return all.flatMap((fingers) => {
    const placed = struck(slice, fingers);
    const placing = placings(hand, fingers.length).findIndex((p) => p.every((f, i) => f === fingers[i]));
    const own = ownCost(hand, slice, fingers);
    return handPlaces(hand, placed).map((place) => ({ fingers, placing, place, own: own + reachCost(hand, placed, place) }));
  });
}

/** The finger moves between two slices: the points from fingering `a` of the first to `b` of the second lie at `a * width + b`. */
interface MoveTable {
  width: number;
  points: Float64Array;
}

/**
 * The move tables made so far. Music repeats its moves, an octave up or down is the same move, and neither written fingers
 * nor the hand's places change it, so most moves of a part are found here. Emptied when full: it only saves time.
 */
const tablesMade = new Map<string, MoveTable>();
const MOST_TABLES = 4000;

function movesBetween(hand: FingerHand, prev: FingerSlice, slice: FingerSlice): MoveTable {
  const octave = 12 * Math.floor(prev.pitches[0]! / 12);
  const rested = slice.start - prev.end >= REST_TICKS;
  const marks = (flags?: readonly boolean[]) => (flags?.some(Boolean) ? flags.map(Number).join('') : '');
  const key = `${hand}${prev.pitches.map((p) => p - octave).join()}>${slice.pitches.map((p) => p - octave).join()}${rested ? '|rested' : ''}|${marks(slice.tied)}|${marks(prev.held)}|${marks(slice.held)}`;
  let table = tablesMade.get(key);
  if (!table) {
    const from = placings(hand, prev.pitches.length);
    const to = placings(hand, slice.pitches.length);
    table = { width: to.length, points: Float64Array.from(from.flatMap((a) => to.map((b) => moveCost(hand, { slice: prev, fingers: a }, slice, b)))) };
    if (tablesMade.size >= MOST_TABLES) tablesMade.clear();
    tablesMade.set(key, table);
  }
  return table;
}

/** The cheapest way between a stance and the stances of a neighbouring slice: its cost, and which of them it is. */
interface Way {
  cost: number;
  stance: number;
}

/** The cheapest way into each stance `here` of `slice` from the slice before, whose stances cost `costs` so far. */
function waysInto(here: readonly Stance[], slice: FingerSlice, before: readonly Stance[], prev: FingerSlice, costs: readonly number[], { width, points }: MoveTable): Way[] {
  const gap = slice.start - prev.end;
  return here.map((to) => {
    const best: Way = { cost: Infinity, stance: 0 };
    for (let i = 0; i < before.length; i++) {
      const from = before[i]!;
      const cost = costs[i]! + (slice.setDown ? 0 : points[from.placing * width + to.placing]! + placeCost(from.place, to.place, gap));
      if (cost < best.cost - SAME_COST) {
        best.cost = cost;
        best.stance = i;
      }
    }
    return best;
  });
}

/** What the rest of the part costs from each stance `here` of `slice` on, where the stances of the slice after cost `costs` to the end. */
function waysOn(here: readonly Stance[], slice: FingerSlice, after: readonly Stance[], next: FingerSlice, costs: readonly number[], { width, points }: MoveTable): number[] {
  const gap = next.start - slice.end;
  return here.map((from) => {
    let best = Infinity;
    for (let i = 0; i < after.length; i++) {
      const to = after[i]!;
      best = Math.min(best, costs[i]! + (next.setDown ? 0 : points[from.placing * width + to.placing]! + placeCost(from.place, to.place, gap)));
    }
    return best;
  });
}

/** Of costs this close the first is taken, whatever the rounding. */
const SAME_COST = 1e-9;

/** The index of the smallest of `costs`, the first of equals. */
function cheapest(costs: readonly number[]): number {
  let best = 0;
  costs.forEach((c, i) => {
    if (c < costs[best]! - SAME_COST) best = i;
  });
  return best;
}

/**
 * The cheapest fingering of a hand's slices, in time order. Written fingers are kept; a slice nothing fits is left as
 * null and the search starts again after it.
 */
export function bestFingering(hand: FingerHand, slices: readonly FingerSlice[]): FingeringResult {
  return cheapestPath(hand, slices, (slice) => stancesOf(hand, slice));
}

function cheapestPath(hand: FingerHand, slices: readonly FingerSlice[], stances: (slice: FingerSlice, index: number) => Stance[]): FingeringResult {
  const fingers: (Finger[] | null)[] = new Array<Finger[] | null>(slices.length).fill(null);
  const steps: number[] = new Array<number>(slices.length).fill(0);
  let segment: { index: number; stances: Stance[]; total: number[]; back: number[]; step: number[] }[] = [];

  const closeSegment = () => {
    if (segment.length === 0) return;
    let s = cheapest(segment.at(-1)!.total);
    for (let k = segment.length - 1; k >= 0; k--) {
      const column = segment[k]!;
      fingers[column.index] = [...column.stances[s]!.fingers]; // a copy: the states are shared between searches
      steps[column.index] = column.step[s]!;
      s = column.back[s]!;
    }
    segment = [];
  };

  slices.forEach((slice, index) => {
    const here = stances(slice, index);
    if (here.length === 0) {
      closeSegment();
      return;
    }
    const before = segment.at(-1);
    if (!before) {
      const own = here.map((s) => s.own);
      segment.push({ index, stances: here, total: own, back: own.map(() => -1), step: own });
      return;
    }
    const prev = slices[before.index]!;
    const ways = waysInto(here, slice, before.stances, prev, before.total, movesBetween(hand, prev, slice));
    segment.push({
      index,
      stances: here,
      total: ways.map((way, i) => way.cost + here[i]!.own),
      back: ways.map((way) => way.stance),
      step: ways.map((way, i) => way.cost - before.total[way.stance]! + here[i]!.own),
    });
  });
  closeSegment();
  return { fingers, cost: steps.reduce((a, b) => a + b, 0), steps };
}

/** One slice searched anew: the cheapest cost of its unbroken run of slices, and the slice's own fingers there. */
export interface FreedSlice {
  cost: number;
  fingers: Finger[];
}

/**
 * Searches one slice at a time with other written fingers (or lifted, `setDown`), the rest of the part as it stands, without
 * walking the part again: the cheapest way to each stance from the start and from each to the end are worked out once,
 * so asking about every slice is linear in the part and not a search per slice. Null where no fingering fits.
 */
export function freedSearch(hand: FingerHand, slices: readonly FingerSlice[]): (index: number, change: Pick<FingerSlice, 'fixed' | 'setDown'>) => FreedSlice | null {
  const stances = slices.map((slice) => stancesOf(hand, slice));
  const to: number[][] = [];
  const onward: number[][] = slices.map(() => []);
  // a changed slice keeps its keys, so its finger moves stay as they are
  const moves = slices.map((slice, i) => (i === 0 || !playable(slices[i - 1]!) || !playable(slice) ? null : movesBetween(hand, slices[i - 1]!, slice)));
  /** The cheapest way from the start to each of these stances of `slice` at `index`. */
  const reach = (index: number, slice: FingerSlice, here: readonly Stance[]): number[] => {
    const before = stances[index - 1];
    if (!before?.length || here.length === 0) return here.map((s) => s.own);
    return waysInto(here, slice, before, slices[index - 1]!, to[index - 1]!, moves[index]!).map((way, i) => way.cost + here[i]!.own);
  };
  /** The cheapest way from each of these stances of `slice` at `index` to the end. */
  const rest = (index: number, slice: FingerSlice, here: readonly Stance[]): number[] => {
    const after = stances[index + 1];
    if (!after?.length || here.length === 0) return here.map(() => 0);
    return waysOn(here, slice, after, slices[index + 1]!, after.map((s, i) => s.own + onward[index + 1]![i]!), moves[index + 1]!);
  };
  slices.forEach((slice, i) => to.push(reach(i, slice, stances[i]!)));
  for (let i = slices.length - 1; i >= 0; i--) onward[i] = rest(i, slices[i]!, stances[i]!);
  return (index, change) => {
    const slice = { ...slices[index]!, ...change };
    const here = stancesOf(hand, slice);
    if (here.length === 0) return null;
    const after = rest(index, slice, here);
    const costs = reach(index, slice, here).map((cost, i) => cost + after[i]!);
    const best = cheapest(costs);
    return { cost: costs[best]!, fingers: [...here[best]!.fingers] };
  };
}

/** The cost of a given fingering of the same slices, step by step, the hand in its best places: null (or a wrong count) breaks the chain like a slice nothing fits. */
export function fingeringCost(hand: FingerHand, slices: readonly FingerSlice[], fingers: readonly (readonly Finger[] | null)[]): Omit<FingeringResult, 'fingers'> {
  const { cost, steps } = cheapestPath(hand, slices, (slice, i) => {
    const given = fingers[i];
    return given?.length === slice.pitches.length ? stancesOf(hand, slice, [given]) : [];
  });
  return { cost, steps };
}
