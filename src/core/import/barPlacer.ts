/**
 * A bar whose rhythm the reader got wrong, timed again from where its signs stand on the page (ft_Y_04.AC68). A reader of
 * a picture finds the note heads and their places well and the time between them less well: Audiveris lays a run's second
 * half over its first as another voice, loses a dot, a rest or a triplet's 3, and the bar then runs short or long. What
 * stands left to right still sounds in that order, and what the two staves print above each other sounds together, so the
 * lengths that the note shapes show are laid end to end per staff, with as few mends as make both staves fill the bar and
 * agree on every place they share. A bar with no such answer, or with two that are as good, is left as read. Pure.
 */

/** One note (or chord) or rest of a staff, as printed: its place across the bar in tenths, and the length its shape and dots show. */
export interface BarSign {
  readonly x: number;
  /** The length as its type says, without its dot, in ticks. */
  readonly base: number;
  readonly dotted: boolean;
  readonly rest: boolean;
  /** Its beam group, if it is beamed. */
  readonly beam?: number;
  /** The reader wrote it as a tuplet's member (3 in the time of 2). */
  readonly timed: boolean;
}

/** A staff's signs in print order; `fixed` gives each sign's start and end where the staff is taken as read. */
export interface BarStaff {
  readonly signs: readonly BarSign[];
  readonly fixed?: readonly Span[];
}

export interface Span {
  readonly start: number;
  readonly end: number;
}

/**
 * `AX-3 provisional:` in tenths of a staff space. Measured on Audiveris's readings of Gurlitt Op. 82: signs of one moment
 * stand within 2 of each other across the staves, and the narrowest printed step, between sixteenths, is 16; a rest is
 * printed less strictly at its moment than a note.
 */
const SAME_PLACE = 8;
const APART = 14;
const REST_APART = 20;
/** `AX-3 provisional:` the most mends (a dot or a rest put back, a false dot taken off, a staff's triplets) a staff may need. */
const MAX_MENDS = 2;
/** `AX-3 provisional:` what a place wider than a longer one costs, against one mend, and how far the best answer must be ahead. */
const SPACING = 0.3;
const CLEAR = 0.25;
/**
 * `AX-3 provisional:` the most ways a staff may fill the bar before the bar is left as read: a dense bar with a few mends
 * has thousands, none of them clearly best, and weighing them all against the other staff's would take minutes.
 */
const MAX_ANSWERS = 400;
/** The single rests and dotted rests a lost rest may be, in parts of a quarter. */
const LOST_RESTS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];

interface Answer {
  readonly spans: Span[];
  readonly cost: number;
}

/** Every way the staff's signs fill the bar end to end with at most `MAX_MENDS` mends; none when there are more than `MAX_ANSWERS`. */
function answersOf(staff: BarStaff, full: number, quarter: number): Answer[] {
  if (staff.fixed) return [{ spans: [...staff.fixed], cost: 0 }];
  const { signs } = staff;
  const out: Answer[] = [];
  const spans: Span[] = [];
  // states no answer was found from, so that the same dead end is walked once
  const dead = new Set<string>();
  const isFigure = (i: number): boolean => {
    const three = signs.slice(i, i + 3);
    if (three.length < 3 || three.some((s) => s.dotted || s.base !== three[0]!.base)) return false;
    if (three[0]!.base > quarter / 2 && !three.every((s) => s.timed)) return false;
    return three.filter((s) => !s.rest).every((s, _, notes) => s.beam !== undefined && s.beam === notes[0]!.beam);
  };
  const walk = (i: number, at: number, cost: number, triplets: boolean): void => {
    if (cost > MAX_MENDS || at > full || out.length > MAX_ANSWERS) return;
    if (i === signs.length) {
      if (at === full) out.push({ spans: [...spans], cost });
      else if (LOST_RESTS.includes((full - at) / quarter) && cost + 1 <= MAX_MENDS) out.push({ spans: [...spans], cost: cost + 1 });
      return;
    }
    const state = `${i}|${at}|${cost}|${triplets}`;
    if (dead.has(state)) return;
    const before = out.length;
    const lay = (count: number, length: number, more: number, trip: boolean, gap = 0): void => {
      for (let k = 0; k < count; k++) spans.push({ start: Math.round(at + gap + k * length), end: Math.round(at + gap + (k + 1) * length) });
      walk(i + count, Math.round(at + gap + count * length), cost + more, trip);
      spans.length -= count;
    };
    const s = signs[i]!;
    const step = (gap: number, mend: number): void => {
      const long = s.dotted ? s.base * 1.5 : s.base;
      lay(1, long, mend, triplets, gap);
      if (s.dotted) lay(1, s.base, mend + 1, triplets, gap);
      // a closing note that fills the bar with a dot or with a lost rest looks the same: its rest is left to find
      else if (!s.rest && i < signs.length - 1) lay(1, s.base * 1.5, mend + 1, triplets, gap);
      if (isFigure(i)) {
        const marked = signs.slice(i, i + 3).every((x) => x.timed);
        lay(3, (s.base * 2) / 3, mend + (triplets || marked ? 0 : 1), true, gap);
      }
    };
    step(0, 0);
    if (cost + 1 <= MAX_MENDS) for (const r of LOST_RESTS) step(r * quarter, 1);
    if (out.length === before) dead.add(state);
  };
  walk(0, 0, 0, false);
  return out.length > MAX_ANSWERS ? [] : out;
}

/** Whether two staves' answers agree: signs above each other start together, and what stands left of another starts first. */
function agree(a: BarStaff, x: Answer, b: BarStaff, y: Answer): boolean {
  return a.signs.every((s, i) =>
    b.signs.every((t, j) => {
      const gap = t.x - s.x;
      const time = y.spans[j]!.start - x.spans[i]!.start;
      if (Math.abs(gap) <= SAME_PLACE && !s.rest && !t.rest) return time === 0;
      if (Math.abs(gap) < APART) return true;
      return (s.rest || t.rest) && Math.abs(gap) < REST_APART ? time * gap >= 0 : time * gap > 0;
    }),
  );
}

/** How often a shorter time is printed clearly wider than a longer one, over the places of both staves and the bar's end. */
function misspaced(staves: readonly BarStaff[], answers: readonly Answer[], full: number, width: number | undefined): number {
  const places = new Map<number, number>();
  staves.forEach((staff, k) => staff.signs.forEach((s, i) => {
    const at = answers[k]!.spans[i]!.start;
    if (!s.rest) places.set(at, Math.min(places.get(at) ?? Infinity, s.x));
  }));
  if (width !== undefined) places.set(full, width);
  const steps = [...places].sort((a, b) => a[0] - b[0]).map(([at, x], i, all) => ({ time: (all[i + 1]?.[0] ?? at) - at, wide: (all[i + 1]?.[1] ?? x) - x })).slice(0, -1);
  let count = 0;
  for (const s of steps) for (const t of steps) if (s.time > t.time && s.wide < t.wide * 0.85) count++;
  return count;
}

export interface PlacedBar {
  /** Each staff's signs, timed. */
  readonly spans: Span[][];
  /** A dot was put back where a lost rest (or note) would explain the hole as well. */
  readonly guessed: boolean;
}

/** Each staff's signs timed from their places, or undefined where no answer, or no one best answer, fills the bar. */
export function placeBar(staves: readonly BarStaff[], full: number, quarter: number, width?: number): PlacedBar | undefined {
  const answers = staves.map((s) => answersOf(s, full, quarter));
  if (answers.some((a) => a.length === 0)) return undefined;
  const found: { answers: Answer[]; cost: number }[] = [];
  const [first, second] = answers;
  for (const a of first!) {
    if (!second) found.push({ answers: [a], cost: a.cost + SPACING * misspaced(staves, [a], full, width) });
    else for (const b of second) if (agree(staves[0]!, a, staves[1]!, b)) found.push({ answers: [a, b], cost: a.cost + b.cost + SPACING * misspaced(staves, [a, b], full, width) });
  }
  if (found.length === 0) return undefined;
  found.sort((a, b) => a.cost - b.cost);
  const best = found[0]!;
  const rivals = found.filter((f) => f.cost - best.cost < CLEAR);
  if (rivals.some((f) => f.answers.some((a, k) => a.spans.some((s, i) => s.start !== best.answers[k]!.spans[i]!.start)))) return undefined;
  // answers that start every sign alike differ in a dot or a hole: the dot is the likelier (22 of 32 such bars measured
  // on three books' typed keys), and the caller is told it is a guess
  const ends = (k: number, i: number) => rivals.map((f) => f.answers[k]!.spans[i]!.end);
  return {
    spans: best.answers.map((a, k) => a.spans.map((s, i) => ({ start: s.start, end: Math.max(...ends(k, i)) }))),
    guessed: best.answers.some((a, k) => a.spans.some((_, i) => new Set(ends(k, i)).size > 1)),
  };
}
