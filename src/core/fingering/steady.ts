/**
 * The same bar, the same fingers (ft_1_30.AC15): a student learns a bar once, so when it comes back it is played as before.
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

/** The fingering all of `alike` take: of the bar with the most written fingers, and of those the one found most often, the first of equals. */
function commonFingers(alike: readonly PlayedBar[], slices: readonly FingerSlice[], found: FingeringResult): (Finger[] | null)[] {
  const read = alike.map((bar) => bar.slices.map((i) => found.fingers[i]!));
  const names = read.map((fingers) => JSON.stringify(fingers));
  const written = alike.map((bar) => bar.slices.reduce((sum, i) => sum + (slices[i]!.fixed?.filter((f) => f !== undefined).length ?? 0), 0));
  const often = names.map((name) => names.filter((n) => n === name).length);
  let best = 0;
  read.forEach((_, i) => {
    if (written[i]! > written[best]! || (written[i] === written[best] && often[i]! > often[best]!)) best = i;
  });
  return read[best]!;
}

/** `bestFingering` with bars that sound alike fingered alike; `bars` is the bar of each slice. */
export function steadyFingering(hand: FingerHand, slices: readonly FingerSlice[], bars: readonly number[]): FingeringResult {
  const found = bestFingering(hand, slices);
  const bySound = new Map<string, PlayedBar[]>();
  for (const bar of playedBars(slices, bars)) bySound.set(bar.sound, [...(bySound.get(bar.sound) ?? []), bar]);
  const guided = [...slices];
  let returns = false;
  for (const alike of bySound.values()) {
    if (alike.length < 2) continue;
    returns = true;
    const common = commonFingers(alike, slices, found);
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
