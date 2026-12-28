/**
 * The same bar, the same fingers (ft_1_30.AC15): a student learns a bar once, so when it comes back it is played as before; so is
 * a figure struck again inside a bar.
 * The part is searched, the bars that sound alike are given one fingering, and the part is searched again with that
 * fingering preferred (`FingerSlice.before`): the notes at the bar's edge may still change where the way in or out asks for
 * it. Pure.
 */
import type { Finger, FingerHand } from './costs.ts';
import { bestFingering, fingeringCost, type FingeringResult, type FingerSlice } from './search.ts';

/** The slices of one bar, by index, and what is played there: two bars with one `sound` are the same music for the hand. */
interface PlayedBar {
  slices: number[];
  sound: string;
}

function playedBars(slices: readonly FingerSlice[], bars: readonly number[]): PlayedBar[] {
  const byBar = new Map<number, number[]>();
  bars.forEach((bar, i) => byBar.set(bar, [...(byBar.get(bar) ?? []), i]));
  return [...byBar.values()].map((own) => {
    const first = slices[own[0]!]!.start;
    return { slices: own, sound: own.map((i) => `${slices[i]!.pitches.join('+')}@${slices[i]!.start - first}${slices[i]!.tied?.some(Boolean) ? '~' : ''}`).join(' ') };
  });
}

/** The fingering all of `alike` take, and the bar it comes from: of the bar with the most written fingers, and of those the one found most often, the first of equals. */
function commonFingers(alike: readonly PlayedBar[], slices: readonly FingerSlice[], found: FingeringResult): { model: PlayedBar; usual: (Finger[] | null)[] } {
  const read = alike.map((bar) => bar.slices.map((i) => found.fingers[i]!));
  const names = read.map((fingers) => JSON.stringify(fingers));
  const written = alike.map((bar) => bar.slices.reduce((sum, i) => sum + (slices[i]!.fixed?.filter((f) => f !== undefined).length ?? 0), 0));
  const often = names.map((name) => names.filter((n) => n === name).length);
  let best = 0;
  read.forEach((_, i) => {
    if (written[i]! > written[best]! || (written[i] === written[best] && often[i]! > often[best]!)) best = i;
  });
  return { model: alike[best]!, usual: read[best]! };
}

/** The fewest notes or chords that make a figure: two swap places in any trill or Alberti bass, and may well change fingers there. */
const FIGURE = 3;

/** Slices `at` to `at + size * times` of a bar: the same figure of `size` slices, `times` in a row. */
interface Repeat {
  at: number;
  size: number;
  times: number;
}

/** The longest figure played again straight after within `from` to `to`, the first of equals; one that is itself a figure repeated counts as the short one, more often. */
function longestRepeat(sound: readonly string[], from: number, to: number): Repeat | null {
  const same = (a: number, b: number, size: number) => b + size <= to && sound.slice(a, a + size).every((s, k) => s === sound[b + k]);
  for (let longest = Math.floor((to - from) / 2); longest >= FIGURE; longest--) {
    for (let at = from; at + 2 * longest <= to; at++) {
      if (!same(at, at + longest, longest)) continue;
      let size = FIGURE;
      while (longest % size !== 0 || !same(at, at + size, longest)) size++;
      let times = 2;
      while (same(at, at + times * size, size)) times++;
      return { at, size, times };
    }
  }
  return null;
}

/**
 * Where a bar plays a figure and then the same figure again straight after (a broken chord struck twice), they all
 * take the fingers of the one with the most written numbers, else those found most often: `fingers` of the bar with that done.
 * The longest figure goes first, then those inside it and beside it.
 */
function steadyFigures(bar: PlayedBar, slices: readonly FingerSlice[], fingers: readonly (Finger[] | null)[]): (Finger[] | null)[] {
  const out = [...fingers];
  const sound = bar.slices.map((i) => `${slices[i]!.pitches.join('+')}${slices[i]!.tied?.some(Boolean) ? '~' : ''}`);
  const fixed = bar.slices.map((i) => slices[i]!.fixed ?? []);
  const steady = (from: number, to: number) => {
    const repeat = longestRepeat(sound, from, to);
    if (!repeat) return;
    const { at, size, times } = repeat;
    const starts = Array.from({ length: times }, (_, n) => at + n * size);
    const written = (start: number) => fixed.slice(start, start + size).flat().filter((f) => f !== undefined).length;
    const taken = (start: number) => JSON.stringify(fingers.slice(start, start + size));
    const often = (start: number) => starts.filter((other) => taken(other) === taken(start)).length;
    const model = starts.reduce((best, start) => ((written(start) - written(best) || often(start) - often(best)) > 0 ? start : best));
    steady(model, model + size);
    const unit = out.slice(model, model + size);
    // a figure the author fingered otherwise is meant to differ
    const kept = (start: number) => unit.every((own, k) => fixed[start + k]!.every((f, key) => f === undefined || f === own?.[key]));
    for (const start of starts.filter(kept)) out.splice(start, size, ...unit);
    steady(from, at);
    steady(at + size * times, to);
  };
  steady(0, sound.length);
  return out;
}

/** `bestFingering` with bars that sound alike fingered alike; `bars` is the bar of each slice. */
export function steadyFingering(hand: FingerHand, slices: readonly FingerSlice[], bars: readonly number[]): FingeringResult {
  const found = bestFingering(hand, slices);
  const bySound = new Map<string, PlayedBar[]>();
  for (const bar of playedBars(slices, bars)) bySound.set(bar.sound, [...(bySound.get(bar.sound) ?? []), bar]);
  const guided = [...slices];
  let returns = false;
  for (const alike of bySound.values()) {
    const { model, usual } = commonFingers(alike, slices, found);
    const common = steadyFigures(model, slices, usual);
    if (alike.length < 2 && common.every((f, k) => f === usual[k])) continue;
    returns = true;
    for (const bar of alike) {
      // a bar the author fingered otherwise is meant to differ
      if (bar.slices.some((i, k) => slices[i]!.fixed?.some((f, key) => f !== undefined && f !== common[k]?.[key]))) continue;
      bar.slices.forEach((i, k) => {
        const before = common[k];
        if (before) guided[i] = { ...slices[i]!, before };
      });
    }
  }
  if (!returns) return found;
  const { fingers } = bestFingering(hand, guided);
  return { fingers, ...fingeringCost(hand, slices, fingers) };
}
