/**
 * Makes a tune that is good with itself (ft_1_86 rule 1): a round, the second voice an octave under the first and one
 * phrase behind it. Its phrases of two bars all stand on the same four chords, so each fits the one before it, and every pair
 * that sounds together is weighed note against note. What the readers of the blind boards marked is a rule here. A pitch
 * is a white key, counted in steps from middle C. Pure.
 */
import type { Random } from '../random.ts';

/** Two bars of four beats: the pitches, and their lengths in eighths. */
export interface Phrase { readonly steps: readonly number[]; readonly lengths: readonly number[] }

export interface TuneRequest {
  /** The lowest and the highest key. */
  readonly low: number;
  readonly high: number;
  /** Whether the student reads eighths. */
  readonly eighths: boolean;
  /** No note as long as a bar, and three notes at least in the last bar ("Pass the ember" and "A tune in two halves"). */
  readonly lively?: true;
}

/** `AX-3 provisional:` a round of four phrases, and the octave between the voices. */
export const PHRASES = 4;
export const OCTAVE = 7;
/** Eighths in a phrase, in a half bar, in a bar. */
export const PHRASE_EIGHTHS = 16;
const HALF_BAR = 4, BAR = 8;

const RHYTHMS: readonly (readonly number[])[] = [
  [2, 2, 2, 2, 2, 2, 4], [2, 2, 2, 2, 4, 4], [4, 4, 2, 2, 4], [2, 2, 4, 2, 2, 4], [4, 4, 8],
  [2, 1, 1, 2, 2, 2, 2, 4], [1, 1, 1, 1, 2, 2, 2, 2, 4], [2, 2, 1, 1, 2, 4, 4], [2, 1, 1, 2, 1, 1, 2, 2, 4],
];
/** The chords of a phrase, one a half bar, by the degree they stand on; each leads back to the first. */
const GROUNDS: readonly (readonly number[])[] = [[0, 0, 4, 0], [0, 3, 4, 0], [0, 5, 4, 0], [0, 0, 3, 0], [0, 4, 0, 0]];

const degree = (step: number) => ((step % 7) + 7) % 7;
const inChord = (step: number, root: number) => [0, 2, 4].includes(degree(step - root));
/** F and B struck one after the other or together. */
const tritone = (a: number, b: number) => (degree(a) === 3 && degree(b) === 6) || (degree(a) === 6 && degree(b) === 3);

/** What sounds in each eighth of a phrase, and where a note begins. */
interface Spread { readonly sounds: readonly number[]; readonly begins: readonly boolean[] }
function spread({ steps, lengths }: Phrase): Spread {
  const sounds: number[] = [], begins: boolean[] = [];
  steps.forEach((step, i) => { for (let k = 0; k < lengths[i]!; k++) { sounds.push(step); begins.push(k === 0); } });
  return { sounds, begins };
}

/** Two pitches a second, a seventh or a ninth apart. */
export const rubs = (a: number, b: number): boolean => [1, 6].includes(degree(a - b));

/** How the notes of a phrase stand on its chords. */
function chords(phrase: Phrase, ground: readonly number[]): number {
  const { sounds, begins } = spread(phrase);
  let score = 0;
  for (let at = 0; at < PHRASE_EIGHTHS; at++) {
    const fits = inChord(sounds[at]!, ground[Math.floor(at / HALF_BAR)]!);
    if (at % HALF_BAR === 0) score += fits ? 1.2 : -4;
    else if (begins[at] && !fits) score -= at % 2 === 0 ? 0.5 : 0.1;
  }
  return score;
}

/** One step of a phrase, from note `i - 1` to note `i`. */
function stride({ steps, lengths }: Phrase, i: number): number {
  const by = steps[i]! - steps[i - 1]!, wide = Math.abs(by), next = steps[i + 1], before = steps[i - 2];
  let score = [-0.9, 0.5, 0.2, -0.3, -0.6][wide] ?? (wide === OCTAVE ? -3.5 : -8);
  if (by === 0 && before === steps[i]) score -= 2;
  if (i >= 3 && steps[i] === before && steps[i - 1] === steps[i - 3]) score -= 1.5;
  // B goes home
  if (next !== undefined && degree(steps[i]!) === 6 && Math.abs(next - steps[i]!) > 1) score -= 0.8;
  if (wide <= 2) return score;
  if (lengths[i - 1] === 1) score -= 1.5;
  if (next !== undefined && Math.sign(next - steps[i]!) === Math.sign(by) && Math.abs(next - steps[i]!) > 1) score -= 2;
  if (before !== undefined && Math.abs(steps[i - 1]! - before) > 2) score -= 1.5;
  return wide === 3 && tritone(steps[i]!, steps[i - 1]!) ? score - 4 : score;
}

/** A phrase by itself. */
function alone(phrase: Phrase, ground: readonly number[]): number {
  const { steps } = phrase;
  let score = chords(phrase, ground), turns = 0, going = 0;
  for (let i = 1; i < steps.length; i++) {
    score += stride(phrase, i);
    const way = Math.sign(steps[i]! - steps[i - 1]!);
    if (way === 0 || way === going) continue;
    if (going !== 0) turns += 1;
    going = way;
  }
  if (turns > (steps.length - 2) * 0.6) score -= 1.2;
  if (Math.max(...steps) - Math.min(...steps) < 2) score -= 2;
  return new Set(steps).size < 3 ? score - 1.5 : score;
}

/** Two notes that sound together, struck on a strong beat, a beat or between. */
function interval(high: number, low: number, strong: boolean, beat: boolean): number {
  const gap = degree(high - low), pick = (onStrong: number, onBeat: number, between: number) => (strong ? onStrong : beat ? onBeat : between);
  let score = 0.2;
  if (rubs(high, low)) score = pick(-6, -2.5, -0.6);
  else if (gap === 3) score = pick(-2, -0.7, -0.2);
  else if (gap === 2 || gap === 5) score = pick(0.9, 0.9, 0.3);
  else if (gap === 0) score = pick(-0.1, -0.3, -0.3);
  if (high < low) score -= 1;
  return tritone(high, low) ? score - pick(2, 1, 1) : score;
}

/** Both voices move at once: two that run in octaves or fifths are one voice; two that part or meet are two. */
function motion(from: { high: number; low: number }, high: number, low: number): number {
  if (high === from.high || low === from.low) return 0;
  if (Math.sign(high - from.high) !== Math.sign(low - from.low)) return 0.4;
  const gap = degree(high - low);
  return gap === degree(from.high - from.low) && (gap === 0 || gap === 4) ? -4 : 0;
}

/** A phrase over the one before it, which the second voice sings an octave lower at the same time. */
function together(upper: Phrase, lower: Phrase): number {
  const a = spread(upper), b = spread(lower);
  let score = 0, sweet = 0, bare = 0, struck = 0, both = 0, before: { high: number; low: number } | null = null;
  for (let at = 0; at < PHRASE_EIGHTHS; at++) {
    if (!a.begins[at] && !b.begins[at]) continue;
    const high = a.sounds[at]!, low = b.sounds[at]! - OCTAVE, gap = degree(high - low), one = a.begins[at] && b.begins[at];
    struck += 1;
    if (one) both += 1;
    if (gap === 2 || gap === 5) sweet += 1;
    if (gap === 0) bare += 1;
    score += interval(high, low, at % HALF_BAR === 0, at % 2 === 0) + (before && one ? motion(before, high, low) : 0);
    before = { high, low };
  }
  // one moves while the other holds
  if (both === struck) score -= 4;
  if (struck - both >= 2) score += 1.5;
  if (sweet >= 4) score += 1;
  if (bare > 3) score -= 1.5 * (bare - 3);
  for (let bar = 0; bar < 2; bar++) {
    const still = [a, b].every(({ begins }) => begins.slice(bar * BAR, (bar + 1) * BAR).filter(Boolean).length <= 2);
    if (still) score -= 2;
  }
  return score;
}

function whole(tune: readonly Phrase[], { low, high }: TuneRequest): number {
  let score = 0;
  const rhythms = tune.map((p) => p.lengths.join());
  if (new Set(rhythms).size < 3) score -= 2;
  for (let i = 1; i < tune.length; i++) {
    if (rhythms[i] === rhythms[i - 1]) score -= 1.5;
    // the tune does not come to rest at home before its end
    if (degree(tune[i - 1]!.steps.at(-1)!) === 0 && tune[i - 1]!.lengths.at(-1) === BAR) score -= 3;
    const join = Math.abs(tune[i]!.steps[0]! - tune[i - 1]!.steps.at(-1)!);
    score += join > 4 ? -3 : join === 0 ? -0.3 : 0.2;
  }
  const last = tune.at(-1)!.steps, end = last.at(-1)!, close = Math.abs(end - last.at(-2)!);
  score += degree(end) === 0 ? 2 : -20;
  // home by a step, or from the fifth
  score += close === 1 ? 2.5 : close === 0 || (close > 1 && degree(last.at(-2)!) === 4) ? 0 : -2.5;
  score += [0, 4].includes(degree(tune[0]!.steps[0]!)) ? 1 : -1;
  const tops = tune.map((p) => Math.max(...p.steps)), top = Math.max(...tops), where = tops.indexOf(top);
  score += (where === 1 || where === 2 ? 2 : 0) - 0.8 * (tops.filter((t) => t === top).length - 1);
  // each phrase in its own place, so together they fill the chord
  const middle = tune.map((p) => p.steps.reduce((sum, s) => sum + s, 0) / p.steps.length);
  middle.forEach((m, i) => { score += Math.min(1.5, Math.abs(m - middle[(i + tune.length - 1) % tune.length]!) * 0.6); });
  // a figure of the first phrase comes back, there or moved
  const figure = (p: Phrase) => `${p.lengths.slice(0, 4).join()}|${p.steps.slice(1, 4).map((s, i) => s - p.steps[i]!).join()}`;
  if (tune.slice(1).some((p) => figure(p) === figure(tune[0]!))) score += 2.5;
  const span = top - Math.min(...tune.flatMap((p) => p.steps));
  return score + (span >= Math.min(OCTAVE, high - low) ? 1 : 0);
}

/** `AX-3 provisional:` the search: tunes begun, changes to each, and how willingly a worse one is kept at first and at last. */
const SEARCH = { starts: 4, changes: 9000, heat: 2.4, cold: 0.03, step: 50 } as const;

export interface RoundTune { readonly phrases: readonly Phrase[]; readonly score: number }

/** How many notes of a rhythm begin in its first bar. */
function notesInBar(rhythm: readonly number[]): number {
  let at = 0;
  return rhythm.filter((length) => (at += length) - length < BAR).length;
}

/** Makes a round tune by weighing every rule at once over the whole (simulated annealing); it stops every few changes, so a screen can make one between its frames. */
export function* tuneInSteps(ask: TuneRequest, random: Random): Generator<undefined, RoundTune> {
  const all = RHYTHMS.filter((r) => (ask.eighths || !r.includes(1)) && !(ask.lively && r.includes(BAR)));
  const ends = ask.lively ? all.filter((r) => r.length - notesInBar(r) >= 3) : all;
  const rhythms = (phrase: number) => (phrase === PHRASES - 1 ? ends : all);
  let best: RoundTune | null = null;
  for (let start = 0; start < SEARCH.starts; start++) {
    const ground = random.pick(GROUNDS);
    const worth = (tune: readonly Phrase[]) => tune.reduce((sum, p, i) => sum + alone(p, ground) + 1.1 * together(p, tune[(i + PHRASES - 1) % PHRASES]!), whole(tune, ask));
    let tune: Phrase[] = Array.from({ length: PHRASES }, (_, i) => { const lengths = random.pick(rhythms(i)); return { lengths, steps: lengths.map(() => random.int(ask.low, ask.high)) }; });
    let now = worth(tune);
    for (let k = 0; k < SEARCH.changes; k++) {
      if (k % SEARCH.step === 0) yield;
      const at = random.int(0, PHRASES - 1), steps = [...tune[at]!.steps];
      let { lengths } = tune[at]!;
      const kind = random.int(0, 99);
      if (kind < 8) {
        lengths = random.pick(rhythms(at));
        steps.splice(0, steps.length, ...lengths.map((_, i) => tune[at]!.steps[Math.min(i, tune[at]!.steps.length - 1)]!));
      } else for (let n = kind < 40 ? 2 : 1; n > 0; n--) {
        const i = random.int(0, steps.length - 1);
        steps[i] = random.chance(0.5) ? Math.min(ask.high, Math.max(ask.low, steps[i]! + (random.chance(0.5) ? 1 : -1))) : random.int(ask.low, ask.high);
      }
      const other = tune.map((p, i) => (i === at ? { lengths, steps } : p)), then = worth(other);
      const heat = SEARCH.heat * (1 - k / SEARCH.changes) ** 2 + SEARCH.cold;
      if (then < now && !random.chance(Math.exp((then - now) / heat))) continue;
      tune = other;
      now = then;
    }
    if (!best || now > best.score) best = { phrases: tune, score: now };
  }
  return best!;
}

/** The same in one go. */
export function makeTune(ask: TuneRequest, random: Random): RoundTune {
  const steps = tuneInSteps(ask, random);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
