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

/**
 * Where a bar plays a figure and then the same figure again straight after (a broken chord struck twice), they all
 * take the fingers of the one with the most written numbers, else those found most often: `fingers` of the bar with that done.
 */
function steadyFigures(bar: PlayedBar, slices: readonly FingerSlice[], fingers: readonly (Finger[] | null)[]): (Finger[] | null)[] {
  const out = [...fingers];
  const sound = bar.slices.map((i) => `${slices[i]!.pitches.join('+')}${slices[i]!.tied?.some(Boolean) ? '~' : ''}`);
  const same = (a: number, b: number, size: number) => sound.slice(a, a + size).join(' ') === sound.slice(b, b + size).join(' ');
  for (let at = 0; at + 2 * FIGURE <= sound.length; ) {
    let size = FIGURE;
    while (at + 2 * size <= sound.length && !same(at, at + size, size)) size++;
    if (at + 2 * size > sound.length) {
      at++;
      continue;
    }
    let end = at + size;
    while (end + size <= sound.length && same(at, end, size)) end += size;
    const starts = Array.from({ length: (end - at) / size }, (_, n) => at + n * size);
    const written = (from: number) => bar.slices.slice(from, from + size).flatMap((i) => slices[i]!.fixed ?? []).filter((f) => f !== undefined).length;
    const taken = (from: number) => JSON.stringify(fingers.slice(from, from + size));
    const often = (from: number) => starts.filter((other) => taken(other) === taken(from)).length;
    const model = starts.reduce((best, from) => (written(from) - written(best) || often(from) - often(best)) > 0 ? from : best);
    // a figure the author fingered otherwise is meant to differ
    const kept = (from: number) => bar.slices.slice(from, from + size).every((i, k) => (slices[i]!.fixed ?? []).every((f, key) => f === undefined || f === fingers[model + k]?.[key]));
    for (const from of starts.filter(kept)) for (let k = 0; k < size; k++) out[from + k] = fingers[model + k]!;
    at = end;
  }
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
